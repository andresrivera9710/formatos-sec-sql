/**
 * formato-cll.js — Cargo Loading Log (CargoLoadingLOGD / dl-cll - DELTA)
 * Estándar LAATS — 100% compatible con Helmet CSP y validación estricta de 2 capas.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const form = document.getElementById('formCapturaCLL');
  const stateEl = document.getElementById('cllInitialStateJson');
  if (!form || !stateEl) return;

  const Validator = window.SioFormatValidator;
  let initialState = {};
  try {
    initialState = JSON.parse(stateEl.textContent || '{}');
  } catch (err) {
    console.error('[CLL INIT PARSE ERROR]', err);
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

  const formatoId = document.getElementById('cllFormatoId')?.value || initialState.formatoId || 'dl-cll';
  const itinerarioId = parseInt(document.getElementById('cllItinerarioId')?.value || initialState.itinerarioId, 10) || 0;
  let encabezadoId = parseInt(document.getElementById('cllEncabezadoId')?.value || initialState.encabezadoId, 10) || 0;

  const normalizeCllRegistros = (list) => (Array.isArray(list) ? list : []).map((r, idx) => ({
    No: idx + 1,
    DetalleCLLId: parseInt(r.DetalleCLLId, 10) || 0,
    Guia: String(r.Guia || '').trim(),
    Contenido: String(r.Contenido || '').trim(),
    Piezas: r.Piezas !== undefined && r.Piezas !== '' ? String(r.Piezas) : '',
    BIN: String(r.BIN || '').trim()
  }));

  let registros = normalizeCllRegistros(initialState.registros);
  const initialRegistrosBaseline = registros.map((r) => ({ ...r }));

  const inputFecha = document.getElementById('cllFecha');
  const inputStation = document.getElementById('cllStation');
  const inputAgSeg = document.getElementById('cllAgenteSeguridad');
  const inputAgDelta = document.getElementById('cllAgenteDelta');
  const inputAgTIA = document.getElementById('cllAgenteTIA');
  const inputTiaLD = document.getElementById('cllTiaLD');

  const inputGuia = document.getElementById('cllInputGuia');
  const inputContenido = document.getElementById('cllInputContenido');
  const inputPiezas = document.getElementById('cllInputPiezas');
  const inputBIN = document.getElementById('cllInputBIN');
  const inputBuscar = document.getElementById('cllBuscarGuia');
  const tbody = document.getElementById('cllTbodyRegistros');
  const badgeGuias = document.getElementById('cllTotalGuiasBadge');
  const badgePiezas = document.getElementById('cllTotalPiezasBadge');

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

  let padSec = null;
  let padLd = null;
  if (typeof window.SioSignaturePad === 'function') {
    const cSec = document.getElementById('cllCanvasFirmaSecurity');
    const cLd = document.getElementById('cllCanvasFirmaLD');
    if (cSec) padSec = new window.SioSignaturePad(cSec);
    if (cLd) padLd = new window.SioSignaturePad(cLd);
  }
  document.getElementById('btnLimpiarFirmaSecCLL')?.addEventListener('click', () => {
    padSec?.clear();
    notifyOfflineChange();
  });
  document.getElementById('btnLimpiarFirmaLdCLL')?.addEventListener('click', () => {
    padLd?.clear();
    notifyOfflineChange();
  });

  function actualizarContadores() {
    if (badgeGuias) badgeGuias.textContent = String(registros.length);
    const sumPiezas = registros.reduce((acc, r) => acc + (parseInt(r.Piezas, 10) || 0), 0);
    if (badgePiezas) badgePiezas.textContent = String(sumPiezas);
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
      const haystack = [r.Guia, r.Contenido, r.Piezas, r.BIN].join(' ').toLowerCase();
      tr.classList.toggle('er-row-hidden', !haystack.includes(q));
    });
  }

  function renderTabla() {
    actualizarContadores();
    if (!tbody) return;
    if (registros.length === 0) {
      tbody.innerHTML = `
        <tr class="er-empty-row">
          <td colspan="6" class="dl-empty-cell">
            No hay guías de carga registradas. Use el panel superior o inserte una fila en blanco.
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = registros.map((r, idx) => `
      <tr data-row-index="${idx}" class="er-grid-row">
        <td class="dl-td-num" data-label="No.">
          <span class="dl-num-badge"><span class="dl-mobile-prefix">Guía #</span>${idx + 1}</span>
        </td>
        <td class="dl-td-full" data-label="Airway Bill # *">
          <input type="text" class="form-control er-cell-input" data-field="Guia" maxlength="100" value="${esc(r.Guia)}" placeholder="Airway Bill # *">
        </td>
        <td class="dl-td-full" data-label="Contents *">
          <input type="text" class="form-control er-cell-input" data-field="Contenido" maxlength="200" value="${esc(r.Contenido)}" placeholder="Contents *">
        </td>
        <td data-label="# Pieces *">
          <input type="number" class="form-control er-cell-input er-cell-center" data-field="Piezas" min="1" step="1" inputmode="numeric" value="${esc(r.Piezas)}" placeholder="Piezas *">
        </td>
        <td data-label="Loaded BIN # *">
          <input type="text" class="form-control er-cell-input er-cell-center" data-field="BIN" maxlength="50" value="${esc(r.BIN)}" placeholder="BIN # *">
        </td>
        <td class="dl-td-action" data-label="Acción">
          <button type="button" class="btn btn-danger dl-del-btn btn-cll-del" data-idx="${idx}" title="Retirar">
            <i class="fas fa-trash-alt"></i><span class="dl-mobile-action-label"> Retirar</span>
          </button>
        </td>
      </tr>
    `).join('');

    if (inputBuscar && inputBuscar.value.trim() !== '') {
      filtrarTablaDOM(inputBuscar.value);
    }
  }

  function agregarRegistroCLL(lockedPos = null) {
    Validator?.clearValidationErrors(form);
    const rules = [
      { field: 'Guia', label: 'AIRWAY BILL #', el: inputGuia, required: true, type: 'string', maxLength: 100 },
      { field: 'Contenido', label: 'CONTENTS', el: inputContenido, required: true, type: 'string', maxLength: 200 },
      { field: 'Piezas', label: '# PIECES', el: inputPiezas, required: true, type: 'integer', min: 1 },
      { field: 'BIN', label: 'LOADED BIN #', el: inputBIN, required: true, type: 'string', maxLength: 50 }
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
      Validator.notifyValidationErrors(errs, 'Datos Incompletos — Cargo Loading Log');
      return;
    }

    runWithLockedScroll(() => {
      registros.push({
        No: registros.length + 1,
        DetalleCLLId: 0,
        Guia: String(inputGuia.value || '').trim(),
        Contenido: String(inputContenido.value || '').trim(),
        Piezas: String(inputPiezas.value || '').trim(),
        BIN: String(inputBIN.value || '').trim()
      });

      inputGuia.value = '';
      inputContenido.value = '';
      inputPiezas.value = '';
      inputBIN.value = '';
      renderTabla();
      notifyOfflineChange();
      focusNoScroll(inputGuia);
    }, lockedPos);
  }

  document.getElementById('btnAgregarRegistroCLL')?.addEventListener('click', (e) => {
    e.preventDefault();
    agregarRegistroCLL({ x: window.scrollX, y: window.scrollY });
  });

  [
    [inputGuia, inputContenido],
    [inputContenido, inputPiezas],
    [inputPiezas, inputBIN]
  ].forEach(([curr, next]) => {
    curr?.addEventListener('keydown', (e) => {
      if (!isEnterKey(e)) return;
      if (curr.tagName === 'TEXTAREA' && e.shiftKey) return;
      const lockedPos = { x: window.scrollX, y: window.scrollY };
      e.preventDefault();
      e.stopPropagation();
      runWithLockedScroll(() => focusNoScroll(next), lockedPos);
    });
  });

  inputBIN?.addEventListener('keydown', (e) => {
    if (!isEnterKey(e)) return;
    const lockedPos = { x: window.scrollX, y: window.scrollY };
    e.preventDefault();
    e.stopPropagation();
    agregarRegistroCLL(lockedPos);
  });

  inputBuscar?.addEventListener('input', () => filtrarTablaDOM(inputBuscar.value));
  document.getElementById('btnLimpiarBusquedaCLL')?.addEventListener('click', () => {
    if (inputBuscar) {
      inputBuscar.value = '';
      filtrarTablaDOM('');
      focusNoScroll(inputBuscar);
    }
  });

  document.getElementById('btnAgregarFilaVaciaCLL')?.addEventListener('click', () => {
    runWithLockedScroll(() => {
      registros.push({ No: registros.length + 1, DetalleCLLId: 0, Guia: '', Contenido: '', Piezas: '', BIN: '' });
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
      if (field === 'Piezas') actualizarContadores();
      notifyOfflineChange();
    }
  });

  tbody?.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-cll-del');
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
    const tiaSec = String(inputAgTIA?.value || '').trim();
    const tiaLd = String(inputTiaLD?.value || '').trim();
    const agenteDeltaBase = String(inputAgDelta?.value || '').trim();
    const agenteDeltaPersist = (agenteDeltaBase && tiaLd && !agenteDeltaBase.includes(','))
      ? `${agenteDeltaBase}, ${tiaLd}`
      : agenteDeltaBase;

    return {
      fecha: String(inputFecha?.value || '').trim().substring(0, 10),
      station: String(inputStation?.value || 'GUA').trim() || 'GUA',
      agenteSeguridad: String(inputAgSeg?.value || '').trim(),
      agenteDelta: agenteDeltaPersist,
      agenteTIA: tiaSec,
      tiaSecurity: tiaSec,
      tiaLD: tiaLd,
      firmaSecurity: (padSec && !padSec.isEmpty()) ? padSec.toDataURL() : '',
      firmaLD: (padLd && !padLd.isEmpty()) ? padLd.toDataURL() : '',
      registros: registros.map((r) => ({
        DetalleCLLId: r.DetalleCLLId || 0,
        Guia: String(r.Guia || '').trim(),
        Contenido: String(r.Contenido || '').trim(),
        Piezas: String(r.Piezas || '').trim(),
        BIN: String(r.BIN || '').trim()
      }))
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
        { field: 'agenteSeguridad', label: 'SECURITY AGENT', element: inputAgSeg, required: true, type: 'string', maxLength: 150 },
        { field: 'agenteDelta', label: 'Agente de DELTA (L.D.)', element: inputAgDelta, required: true, type: 'string', maxLength: 150 },
        { field: 'agenteTIA', label: 'TIA SECURITY AGENT', element: inputAgTIA, required: true, type: 'string', maxLength: 100, pattern: /^\d+$/, patternMessage: 'debe contener únicamente dígitos numéricos (0-9).' },
        { field: 'tiaLD', label: 'TIA L.D.', element: inputTiaLD, required: false, type: 'string', maxLength: 100, pattern: /^\d+$/, patternMessage: 'debe contener únicamente dígitos numéricos (0-9).' }
      ],
      gridContainer: document.getElementById('cllGridWrapper'),
      rowElements,
      rowRules: [
        { field: 'Guia', label: 'AIRWAY BILL #', required: true, type: 'string', maxLength: 100 },
        { field: 'Contenido', label: 'CONTENTS', required: true, type: 'string', maxLength: 200 },
        { field: 'Piezas', label: '# PIECES', required: true, type: 'integer', min: 1 },
        { field: 'BIN', label: 'LOADED BIN #', required: true, type: 'string', maxLength: 50 }
      ],
      minRows: 1,
      emptyRowsMessage: 'Debe registrar al menos una (1) guía de carga en Cargo Loading Log antes de guardar.',
      emptyRowsFocusElement: inputGuia
    });
    if (!res.valid) {
      Validator.notifyValidationErrors(res.errors, 'Validación Obligatoria — Cargo Loading Log');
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
        try { previewWin.document.title = 'Generando Vista Preliminar...'; } catch (_) {}
      }
    }

    const cllPayload = recopilarPayload();
    try {
      if (typeof mostrarPantallaCarga === 'function') {
        mostrarPantallaCarga(
          guardar ? 'Guardando Cargo Loading Log...' : 'Generando Vista Preliminar...',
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
          datos: { cllPayload }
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
              agenteSeguridad: inputAgSeg,
              agenteDelta: inputAgDelta,
              agenteTIA: inputAgTIA,
              tiaLD: inputTiaLD
            },
            gridContainer: document.getElementById('cllGridWrapper')
          });
          return;
        }
        Swal.fire({ icon: 'error', title: 'Error de Validación', text: json.message || 'No se pudo procesar Cargo Loading Log.', confirmButtonColor: '#DC2626' });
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
        const encInput = document.getElementById('cllEncabezadoId');
        if (encInput) encInput.value = String(encabezadoId);
      }
      if (json.firmasRepo) {
        window.SioSignatureRepoClient?.applyRepoState?.(json.firmasRepo);
      }

      await Swal.fire({
        icon: 'success',
        title: '¡Guardado Exitoso!',
        text: json.mensaje || 'Cargo Loading Log guardado correctamente.',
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

  document.getElementById('btnVistaPreliminarCLL')?.addEventListener('click', () => enviarFormato(false));
  document.getElementById('btnGuardarDefinitivoCLL')?.addEventListener('click', () => enviarFormato(true));

  renderTabla();

  window.SioOfflineManager?.registerStateAdapter?.('format:cll', {
    capture: () => ({
      registros: registros.map((r) => ({ ...r }))
    }),
    restore: (saved) => {
      const list = Array.isArray(saved) ? saved : (Array.isArray(saved?.registros) ? saved.registros : null);
      if (!list) return;
      registros = normalizeCllRegistros(list);
      renderTabla();
    },
    reset: () => {
      registros = initialRegistrosBaseline.map((r) => ({ ...r }));
      renderTabla();
    },
    mapLegacyPatch: (patch) => (Array.isArray(patch?.registros) ? { registros: patch.registros } : undefined)
  });
});
