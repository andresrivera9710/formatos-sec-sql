/**
 * formato-sp.js — Selected Passenger (SelectedPassengerD / dl-sp - DELTA)
 * Estándar LAATS — 100% compatible con Helmet CSP y validación estricta de 2 capas.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const form = document.getElementById('formCapturaSP');
  const stateEl = document.getElementById('spInitialStateJson');
  if (!form || !stateEl) return;

  const Validator = window.SioFormatValidator;
  let initialState = {};
  try {
    initialState = JSON.parse(stateEl.textContent || '{}');
  } catch (err) {
    console.error('[SP INIT PARSE ERROR]', err);
  }

  const esc = (val) => {
    if (Validator && typeof Validator.escapeHtml === 'function') return Validator.escapeHtml(val);
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const formatoId = document.getElementById('spFormatoId')?.value || initialState.formatoId || 'dl-sp';
  const itinerarioId = parseInt(document.getElementById('spItinerarioId')?.value || initialState.itinerarioId, 10) || 0;
  let encabezadoId = parseInt(document.getElementById('spEncabezadoId')?.value || initialState.encabezadoId, 10) || 0;

  const SELECTION_OPTIONS = [
    { id: 1, label: 'R Random', code: 'R' },
    { id: 2, label: 'S Selected', code: 'S' },
    { id: 3, label: 'I Interview', code: 'I' }
  ];

  const usuariosSECList = Array.isArray(initialState.usuariosSEC) ? initialState.usuariosSEC : [];

  const normalizeSpRegistros = (list) => (Array.isArray(list) ? list : []).map((r, idx) => ({
    No: idx + 1,
    DetalleSPId: parseInt(r.DetalleSPId, 10) || 0,
    Apellido: String(r.Apellido || '').trim(),
    Nombre: String(r.Nombre || '').trim(),
    SeleccionSPId: String(parseInt(r.SeleccionSPId, 10) || 1),
    Asiento: String(r.Asiento || '').trim(),
    BCN: r.BCN !== undefined && r.BCN !== null ? String(r.BCN) : '0',
    NombreAgente: String(r.NombreAgente || initialState.agenteActual || '').trim(),
    ...(r.FirmaScreener ? { FirmaScreener: String(r.FirmaScreener) } : {})
  }));

  let registros = normalizeSpRegistros(initialState.registros);
  const initialRegistrosBaseline = registros.map((r) => ({ ...r }));

  const inputFecha = document.getElementById('spFecha');
  const selectSupervisor = document.getElementById('spSupervisor');
  const inputApellido = document.getElementById('spInputApellido');
  const inputNombre = document.getElementById('spInputNombre');
  const selectSeleccion = document.getElementById('spInputSeleccion');
  const inputAsiento = document.getElementById('spInputAsiento');
  const inputBCN = document.getElementById('spInputBCN');
  const inputScreener = document.getElementById('spInputScreener');
  const inputBuscar = document.getElementById('spBuscarPasajero');
  const tbody = document.getElementById('spTbodyRegistros');

  const badgeR = document.getElementById('spTotalRandomBadge');
  const badgeS = document.getElementById('spTotalSelectedBadge');
  const badgeI = document.getElementById('spTotalInterviewBadge');
  const badgeTotal = document.getElementById('spTotalGeneralBadge');

  function notifyOfflineChange() {
    window.SioOfflineManager?.notifyStateChange?.();
  }

  function isEnterKey(e) {
    return (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13 || e.key === 'Next' || e.key === 'Go')
      && !e.isComposing
      && e.keyCode !== 229;
  }

  function focusNoScroll(el) {
    if (!el) return;
    if (Validator?.focusWithoutScroll) Validator.focusWithoutScroll(el);
    else {
      try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
    }
  }

  function runWithLockedScroll(fn, lockedPos = null) {
    if (Validator?.preserveScroll) return Validator.preserveScroll(fn, lockedPos);
    return fn();
  }

  let padScreener = null;
  const canvasScreener = document.getElementById('spCanvasFirmaScreener');
  if (canvasScreener && typeof window.SioSignaturePad === 'function') {
    padScreener = new window.SioSignaturePad(canvasScreener);
    document.getElementById('btnLimpiarFirmaScreenerSP')?.addEventListener('click', () => {
      padScreener.clear();
      notifyOfflineChange();
    });
  }

  function actualizarTotales() {
    let rCount = 0;
    let sCount = 0;
    let iCount = 0;
    registros.forEach((row) => {
      const idNum = parseInt(row.SeleccionSPId, 10) || 1;
      if (idNum === 1) rCount += 1;
      else if (idNum === 2) sCount += 1;
      else if (idNum === 3) iCount += 1;
    });
    if (badgeR) badgeR.textContent = String(rCount);
    if (badgeS) badgeS.textContent = String(sCount);
    if (badgeI) badgeI.textContent = String(iCount);
    if (badgeTotal) badgeTotal.textContent = String(rCount + sCount + iCount);
  }

  function buildSelOptions(selectedVal) {
    return SELECTION_OPTIONS.map((opt) => {
      const sel = String(opt.id) === String(selectedVal) ? 'selected' : '';
      return `<option value="${opt.id}" ${sel}>${esc(opt.label)}</option>`;
    }).join('');
  }

  function buildScreenerOptions(selectedVal) {
    const curr = String(selectedVal || '').trim();
    const opts = ['<option value="">Seleccione el agente</option>'];
    let matched = false;
    usuariosSECList.forEach((u) => {
      const val = String(u.usuario || '').trim();
      if (!val) return;
      const isSel = curr !== '' && val.toUpperCase() === curr.toUpperCase();
      if (isSel) matched = true;
      opts.push(`<option value="${esc(val)}"${isSel ? ' selected' : ''}>${esc(val)}</option>`);
    });
    if (curr !== '' && !matched) {
      opts.push(`<option value="${esc(curr)}" selected>${esc(curr)}</option>`);
    }
    return opts.join('');
  }

  function filtrarTablaDOM(termino = '') {
    const q = String(termino || '').trim().toLowerCase();
    if (!tbody) return;
    tbody.querySelectorAll('tr[data-row-index]').forEach((tr) => {
      if (!q) {
        tr.classList.remove('er-row-hidden');
        return;
      }
      const idx = parseInt(tr.dataset.rowIndex, 10);
      const r = registros[idx];
      if (!r) return;
      const selObj = SELECTION_OPTIONS.find((o) => String(o.id) === String(r.SeleccionSPId));
      const haystack = [r.Apellido, r.Nombre, selObj?.label || '', r.Asiento, r.BCN, r.NombreAgente].join(' ').toLowerCase();
      tr.classList.toggle('er-row-hidden', !haystack.includes(q));
    });
  }

  function renderTabla() {
    actualizarTotales();
    if (!tbody) return;
    if (registros.length === 0) {
      tbody.innerHTML = `
        <tr class="er-empty-row">
          <td colspan="8" class="dl-empty-cell">
            No hay pasajeros registrados. Use el panel superior o inserte una fila en blanco.
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = registros.map((r, idx) => `
      <tr data-row-index="${idx}" class="er-grid-row">
        <td class="dl-td-num" data-label="No.">
          <span class="dl-num-badge"><span class="dl-mobile-prefix">Pasajero #</span>${idx + 1}</span>
        </td>
        <td data-label="Last Name (Apellido) *">
          <input type="text" class="form-control er-cell-input" data-field="Apellido" maxlength="150" value="${esc(r.Apellido)}" placeholder="Apellido *">
        </td>
        <td data-label="First Name (Nombre) *">
          <input type="text" class="form-control er-cell-input" data-field="Nombre" maxlength="150" value="${esc(r.Nombre)}" placeholder="Nombre *">
        </td>
        <td data-label="Selection *">
          <select class="form-control er-cell-input" data-field="SeleccionSPId" data-no-searchable="true">${buildSelOptions(r.SeleccionSPId)}</select>
        </td>
        <td data-label="Seat No. *">
          <input type="text" class="form-control er-cell-input er-cell-center" data-field="Asiento" maxlength="20" value="${esc(r.Asiento)}" placeholder="Seat *">
        </td>
        <td data-label="BCN *">
          <input type="number" class="form-control er-cell-input er-cell-center" data-field="BCN" min="0" step="1" inputmode="numeric" value="${esc(r.BCN)}" placeholder="BCN *">
        </td>
        <td class="dl-td-full" data-label="Screener Name *">
          <select class="form-control er-cell-input" data-field="NombreAgente" data-no-searchable="true">${buildScreenerOptions(r.NombreAgente)}</select>
        </td>
        <td class="dl-td-action" data-label="Acción">
          <button type="button" class="btn btn-danger dl-del-btn btn-sp-del" data-idx="${idx}" title="Retirar">
            <i class="fas fa-trash-alt"></i><span class="dl-mobile-action-label"> Retirar</span>
          </button>
        </td>
      </tr>
    `).join('');

    if (inputBuscar && inputBuscar.value.trim() !== '') {
      filtrarTablaDOM(inputBuscar.value);
    }
  }

  function agregarRegistroSP(lockedPos = null) {
    Validator?.clearValidationErrors(form);
    const rules = [
      { field: 'Apellido', label: 'APELLIDO', el: inputApellido, required: true, type: 'string', maxLength: 150 },
      { field: 'Nombre', label: 'NOMBRE', el: inputNombre, required: true, type: 'string', maxLength: 150 },
      { field: 'SeleccionSPId', label: 'SELECTION', el: selectSeleccion, required: true, type: 'integer', min: 1, max: 3 },
      { field: 'Asiento', label: 'SEAT No', el: inputAsiento, required: true, type: 'string', maxLength: 20 },
      { field: 'BCN', label: 'BCN', el: inputBCN, required: true, type: 'integer', min: 0 },
      { field: 'NombreAgente', label: 'SCREENER NAME', el: inputScreener, required: true, type: 'string', maxLength: 150 }
    ];
    const errs = [];
    rules.forEach((rule) => {
      const chk = Validator.validateSingleValue(rule.el ? rule.el.value : '', rule);
      if (!chk.valid) {
        Validator.markElementInvalid(rule.el);
        errs.push({ scope: 'header', row: null, field: rule.field, label: rule.label, reason: chk.reason, message: `${rule.label}: ${chk.reason}`, element: rule.el });
      }
    });
    if (errs.length > 0) {
      Validator.notifyValidationErrors(errs, 'Datos Incompletos — Selected Passenger');
      return;
    }

    runWithLockedScroll(() => {
      const firmaScreenerActual = (padScreener && !padScreener.isEmpty()) ? padScreener.toDataURL() : '';
      registros.push({
        No: registros.length + 1,
        DetalleSPId: 0,
        Apellido: String(inputApellido.value || '').trim(),
        Nombre: String(inputNombre.value || '').trim(),
        SeleccionSPId: String(selectSeleccion.value || '1'),
        Asiento: String(inputAsiento.value || '').trim(),
        BCN: String(inputBCN.value || '0').trim(),
        NombreAgente: String(inputScreener.value || '').trim(),
        FirmaScreener: firmaScreenerActual
      });

      inputApellido.value = '';
      inputNombre.value = '';
      inputAsiento.value = '';
      inputBCN.value = '';
      renderTabla();
      notifyOfflineChange();
      focusNoScroll(inputApellido);
    }, lockedPos);
  }

  document.getElementById('btnAgregarRegistroSP')?.addEventListener('click', (e) => {
    e.preventDefault();
    agregarRegistroSP({ x: window.scrollX, y: window.scrollY });
  });

  const spQuickChain = [
    [inputApellido, inputNombre],
    [inputNombre, inputAsiento],
    [inputAsiento, inputBCN]
  ];
  spQuickChain.forEach(([curr, next]) => {
    curr?.addEventListener('keydown', (e) => {
      if (!isEnterKey(e)) return;
      const lockedPos = { x: window.scrollX, y: window.scrollY };
      e.preventDefault();
      e.stopPropagation();
      runWithLockedScroll(() => focusNoScroll(next), lockedPos);
    });
  });

  inputBCN?.addEventListener('keydown', (e) => {
    if (!isEnterKey(e)) return;
    const lockedPos = { x: window.scrollX, y: window.scrollY };
    e.preventDefault();
    e.stopPropagation();
    if (inputScreener && String(inputScreener.value || '').trim() !== '') {
      agregarRegistroSP(lockedPos);
    } else {
      const comboInst = window.SioSearchableSelect?.getInstance?.(inputScreener);
      runWithLockedScroll(() => focusNoScroll(comboInst?.trigger || inputScreener), lockedPos);
    }
  });

  inputBuscar?.addEventListener('input', () => filtrarTablaDOM(inputBuscar.value));
  document.getElementById('btnLimpiarBusquedaSP')?.addEventListener('click', () => {
    if (inputBuscar) {
      inputBuscar.value = '';
      filtrarTablaDOM('');
      focusNoScroll(inputBuscar);
    }
  });

  document.getElementById('btnAgregarFilaVaciaSP')?.addEventListener('click', () => {
    runWithLockedScroll(() => {
      registros.push({
        No: registros.length + 1,
        DetalleSPId: 0,
        Apellido: '',
        Nombre: '',
        SeleccionSPId: '1',
        Asiento: '',
        BCN: '0',
        NombreAgente: String(initialState.agenteActual || '').trim()
      });
      renderTabla();
      notifyOfflineChange();
    });
  });

  tbody?.addEventListener('input', (e) => {
    const tr = e.target.closest('tr[data-row-index]');
    if (!tr) return;
    const idx = parseInt(tr.dataset.rowIndex, 10);
    const field = e.target.getAttribute('data-field');
    if (registros[idx] && field) {
      registros[idx][field] = e.target.value;
      notifyOfflineChange();
    }
  });

  tbody?.addEventListener('change', (e) => {
    const tr = e.target.closest('tr[data-row-index]');
    if (!tr) return;
    const idx = parseInt(tr.dataset.rowIndex, 10);
    const field = e.target.getAttribute('data-field');
    if (registros[idx] && field) {
      registros[idx][field] = e.target.value;
      if (field === 'SeleccionSPId') actualizarTotales();
      notifyOfflineChange();
    }
  });

  tbody?.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-sp-del');
    if (!btn) return;
    const idx = parseInt(btn.dataset.idx, 10);
    if (Number.isInteger(idx) && registros[idx]) {
      runWithLockedScroll(() => {
        registros.splice(idx, 1);
        renderTabla();
        notifyOfflineChange();
      });
    }
  });

  function recopilarPayload() {
    const supOpt = selectSupervisor?.options?.[selectSupervisor.selectedIndex];
    const supervisorNombre = supOpt && selectSupervisor.value
      ? (supOpt.getAttribute('data-usuario') || supOpt.textContent || '').trim()
      : '';

    const firmaScreener = (padScreener && !padScreener.isEmpty()) ? padScreener.toDataURL() : '';
    return {
      fecha: String(inputFecha?.value || '').trim().substring(0, 10),
      supervisorLoginId: selectSupervisor?.value ? parseInt(selectSupervisor.value, 10) : '',
      supervisorNombre,
      firmaScreener,
      registros: registros.map((r) => {
        const selObj = SELECTION_OPTIONS.find((o) => String(o.id) === String(r.SeleccionSPId)) || SELECTION_OPTIONS[0];
        return {
          DetalleSPId: r.DetalleSPId || 0,
          Apellido: String(r.Apellido || '').trim(),
          Nombre: String(r.Nombre || '').trim(),
          SeleccionSPId: selObj.id,
          SelectionCode: selObj.code,
          SelectionLabel: selObj.label,
          Asiento: String(r.Asiento || '').trim(),
          BCN: String(r.BCN ?? '0').trim(),
          NombreAgente: String(r.NombreAgente || '').trim(),
          FirmaScreener: String(r.FirmaScreener || firmaScreener || '').trim()
        };
      })
    };
  }

  function validarFrontend() {
    if (!Validator) return true;
    if (inputBuscar && inputBuscar.value.trim() !== '') {
      inputBuscar.value = '';
      filtrarTablaDOM('');
    }
    const rowElements = Array.from(tbody?.querySelectorAll('tr[data-row-index]') || []);
    const res = Validator.validateFluidGridFormat({
      root: form,
      headerRules: [
        { field: 'fecha', label: 'DATE', element: inputFecha, required: true, type: 'date' },
        { field: 'supervisorLoginId', label: 'SUPERVISOR LAATS', element: selectSupervisor, required: true, type: 'integer', min: 1 }
      ],
      gridContainer: document.getElementById('spGridWrapper'),
      rowElements,
      rowRules: [
        { field: 'Apellido', label: 'APELLIDO', required: true, type: 'string', maxLength: 150 },
        { field: 'Nombre', label: 'NOMBRE', required: true, type: 'string', maxLength: 150 },
        { field: 'SeleccionSPId', label: 'SELECTION', required: true, type: 'integer', min: 1, max: 3 },
        { field: 'Asiento', label: 'SEAT No', required: true, type: 'string', maxLength: 20 },
        { field: 'BCN', label: 'BCN', required: true, type: 'integer', min: 0 },
        { field: 'NombreAgente', label: 'SCREENER NAME', required: true, type: 'string', maxLength: 150 }
      ],
      minRows: 1,
      emptyRowsMessage: 'Debe registrar al menos un (1) pasajero seleccionado antes de guardar.',
      emptyRowsFocusElement: inputApellido
    });
    if (!res.valid) {
      Validator.notifyValidationErrors(res.errors, 'Validación Obligatoria — Selected Passenger');
      return false;
    }
    return true;
  }

  async function enviarFormato(guardar) {
    if (guardar && !validarFrontend()) return;

    let previewWin = null;
    if (!guardar) {
      previewWin = window.open('', '_blank');
      if (previewWin) {
        try { previewWin.document.title = 'Generando Vista Preliminar...'; } catch (_) { }
      }
    }

    const spPayload = recopilarPayload();
    try {
      if (typeof mostrarPantallaCarga === 'function') {
        mostrarPantallaCarga(
          guardar ? 'Guardando Selected Passenger...' : 'Generando Vista Preliminar...',
          'Procesando información en Azure SQL...'
        );
      }

      const res = await fetch('/api/formatos/procesar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          formatoId,
          itinerarioId,
          encabezadoId: encabezadoId || null,
          guardar,
          datos: { spPayload }
        })
      });
      const json = await res.json();
      if (typeof ocultarPantallaCarga === 'function') ocultarPantallaCarga();

      if (!res.ok || !json.success) {
        if (previewWin && !previewWin.closed) previewWin.close();
        if (Validator && Array.isArray(json.errors) && json.errors.length > 0) {
          Validator.applyBackendErrors(json.errors, {
            root: form,
            headerElementMap: {
              fecha: inputFecha,
              supervisorLoginId: selectSupervisor
            },
            gridContainer: document.getElementById('spGridWrapper')
          });
          return;
        }
        Swal.fire({ icon: 'error', title: 'Error de Validación', text: json.message || 'No se pudo procesar Selected Passenger.', confirmButtonColor: '#DC2626' });
        return;
      }

      if (!guardar) {
        if (json.previewUrl) {
          if (previewWin && !previewWin.closed) {
            previewWin.location.href = json.previewUrl;
            previewWin.focus();
          } else {
            window.open(json.previewUrl, '_blank', 'noopener,noreferrer');
          }
        }
        return;
      }

      if (json.encabezadoId) {
        encabezadoId = parseInt(json.encabezadoId, 10) || encabezadoId;
        const encInput = document.getElementById('spEncabezadoId');
        if (encInput) encInput.value = String(encabezadoId);
      }
      if (json.firmasRepo) {
        window.SioSignatureRepoClient?.applyRepoState?.(json.firmasRepo);
      }

      await Swal.fire({
        icon: 'success',
        title: '¡Guardado Exitoso!',
        text: json.mensaje || 'Selected Passenger guardado correctamente.',
        timer: 1100,
        showConfirmButton: false
      });
      if (json.previewUrl) {
        window.location.href = json.previewUrl;
      } else {
        window.location.href = '/formatos';
      }
    } catch (err) {
      if (previewWin && !previewWin.closed) previewWin.close();
      if (typeof ocultarPantallaCarga === 'function') ocultarPantallaCarga();
      Swal.fire({ icon: 'error', title: 'Error de Red', text: 'No se pudo comunicar con el servidor.', confirmButtonColor: '#DC2626' });
    }
  }

  document.getElementById('btnVistaPreliminarSP')?.addEventListener('click', () => enviarFormato(false));
  document.getElementById('btnGuardarDefinitivoSP')?.addEventListener('click', () => enviarFormato(true));

  renderTabla();

  window.SioOfflineManager?.registerStateAdapter?.('format:sp', {
    capture: () => ({
      registros: registros.map((r) => ({ ...r }))
    }),
    restore: (saved) => {
      const list = Array.isArray(saved) ? saved : (Array.isArray(saved?.registros) ? saved.registros : null);
      if (!list) return;
      registros = normalizeSpRegistros(list);
      renderTabla();
    },
    reset: () => {
      registros = initialRegistrosBaseline.map((r) => ({ ...r }));
      renderTabla();
    },
    mapLegacyPatch: (patch) => (Array.isArray(patch?.registros) ? { registros: patch.registros } : undefined)
  });
});
