/**
 * Controlador Frontend Independiente — DELTA: Control de Equipaje en Revisión AVSEC/SGDAIA Banda de Salida (Rayos X)
 * Referencia 1:1 Power Apps: ControlEquipajeAVSECD (scrDELTA.pa.yaml)
 * 100% compatible con Helmet CSP (sin scripts, estilos ni eventos inline) y protección anti-XSS.
 */
(function () {
  'use strict';

  let _state = null;
  let _erRows = [];
  let _nextUid = 1;
  let _firmaPad = null;

  function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function obtenerHoraActualHHMM() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function normalizarHora5(val) {
    if (!val) return '';
    const str = String(val).trim();
    const match = str.match(/([01]\d|2[0-3]):([0-5]\d)/);
    return match ? `${match[1]}:${match[2]}` : str;
  }

  function buildAgenteOptionsHtml(selectedVal) {
    const list = Array.isArray(_state?.usuariosSEC) ? _state.usuariosSEC : [];
    const current = String(selectedVal || '').trim();
    const opts = ['<option value="">Seleccione el agente</option>'];
    let matched = false;

    list.forEach((u) => {
      const val = String(u.usuario || '').trim();
      if (!val) return;
      const isSel = current !== '' && val.toUpperCase() === current.toUpperCase();
      if (isSel) matched = true;
      opts.push(`<option value="${escapeHtml(val)}"${isSel ? ' selected' : ''}>${escapeHtml(val)}</option>`);
    });

    if (current !== '' && !matched) {
      opts.push(`<option value="${escapeHtml(current)}" selected>${escapeHtml(current)}</option>`);
    }

    return opts.join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const rawJsonEl = document.getElementById('erInitialStateJson');
    if (!rawJsonEl) return;

    try {
      _state = JSON.parse(rawJsonEl.textContent || '{}');
    } catch (err) {
      console.error('[DL-ER INIT PARSE ERROR]', err);
      _state = {};
    }

    const normalizeErRows = (list) => (Array.isArray(list) ? list : []).map((d, idx) => ({
      uid: _nextUid++,
      DetalleControlERId: parseInt(d.DetalleControlERId, 10) || 0,
      Pasajero: String(d.Pasajero || '').trim(),
      Secuencia: d.Secuencia !== null && d.Secuencia !== undefined && String(d.Secuencia).trim() !== ''
        ? String(d.Secuencia).trim()
        : String(idx + 1),
      Colilla: d.Colilla !== null && d.Colilla !== undefined ? String(d.Colilla).trim() : '',
      Vuelo: String(_state.noVuelo || d.Vuelo || '').trim(),
      Destino: String(d.Destino || _state.destinoVuelo || '').trim(),
      HoraRevision: normalizarHora5(d.HoraRevision),
      AgenteAVSEC: String(d.AgenteAVSEC || '').trim(),
      AgenteSeguridad: String(d.AgenteSeguridad || '').trim()
    }));

    const initialDetalles = Array.isArray(_state.detalles) ? _state.detalles : [];
    _erRows = normalizeErRows(initialDetalles);
    const initialRowsBaseline = _erRows.map((r) => ({ ...r }));

    // Inicializar Canvas de Firma Digital
    const canvasEl = document.getElementById('erCanvasFirma');
    const sigBox = document.getElementById('erSignatureBox');
    if (canvasEl && typeof window.SioSignaturePad === 'function') {
      _firmaPad = new window.SioSignaturePad(canvasEl);
      const clearSigInvalid = () => {
        if (sigBox) {
          sigBox.classList.remove('is-invalid', 'sio-field-invalid');
        }
      };
      canvasEl.addEventListener('mousedown', clearSigInvalid);
      canvasEl.addEventListener('touchstart', clearSigInvalid, { passive: true });
    }

    const btnLimpiarFirma = document.getElementById('btnLimpiarFirmaER');
    if (btnLimpiarFirma && _firmaPad) {
      btnLimpiarFirma.addEventListener('click', () => {
        _firmaPad.clear();
        window.SioOfflineManager?.notifyStateChange?.();
      });
    }

    // Reloj en panel de captura rápida ("Ingrese los Datos")
    const btnRelojHora = document.getElementById('btnRelojHoraER');
    const inputHoraRev = document.getElementById('erInputHoraRevision');
    if (btnRelojHora && inputHoraRev) {
      btnRelojHora.addEventListener('click', () => {
        inputHoraRev.value = obtenerHoraActualHHMM();
        inputHoraRev.dispatchEvent(new Event('input', { bubbles: true }));
        window.SioOfflineManager?.notifyStateChange?.();
      });
    }

    // Bloqueo estricto en cliente de la Fecha del Itinerario (#erFecha)
    const fechaHeaderEl = document.getElementById('erFecha');
    if (fechaHeaderEl && _state.fecha) {
      fechaHeaderEl.value = _state.fecha;
      fechaHeaderEl.setAttribute('readonly', 'readonly');
      fechaHeaderEl.setAttribute('disabled', 'disabled');
      fechaHeaderEl.addEventListener('change', () => {
        fechaHeaderEl.value = _state.fecha;
      });
    }

    // Helpers de scroll fijo y foco sin salto (PC y Móvil al dar Enter / Sig.)
    let lastErPointerTarget = null;
    let lastErPointerTimestamp = 0;

    document.addEventListener('pointerdown', (e) => {
      lastErPointerTarget = e.target;
      lastErPointerTimestamp = Date.now();
    }, true);

    const focusNoScrollEr = (el) => {
      if (!el || typeof el.focus !== 'function') return;
      if (window.SioFormatValidator && typeof window.SioFormatValidator.focusWithoutScroll === 'function') {
        window.SioFormatValidator.focusWithoutScroll(el);
        return;
      }
      try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
    };

    const preserveScrollEr = (fn, lockedScroll = null) => {
      const pos = lockedScroll || { x: window.scrollX, y: window.scrollY };
      if (window.SioFormatValidator && typeof window.SioFormatValidator.preserveScroll === 'function') {
        return window.SioFormatValidator.preserveScroll(fn, pos);
      }
      const out = typeof fn === 'function' ? fn() : undefined;
      try {
        window.scrollTo({ left: pos.x, top: pos.y, behavior: 'instant' });
      } catch (_) {
        window.scrollTo(pos.x, pos.y);
      }
      window.requestAnimationFrame(() => window.scrollTo(pos.x, pos.y));
      return out;
    };

    // Botón: Agregar equipaje desde el panel "Ingrese los Datos:"
    const btnAgregarEquipaje = document.getElementById('btnAgregarEquipajeER');
    if (btnAgregarEquipaje) {
      btnAgregarEquipaje.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        agregarDesdePanelCaptura({ lockedScroll: { x: window.scrollX, y: window.scrollY } });
      });
    }

    // Avance rápido sin salto de scroll en campos del panel "Ingrese los Datos"
    const elSelectAgenteDL = document.getElementById('erInputAgenteSeguridad');
    const erCaptureChain = [
      document.getElementById('erInputPasajero'),
      document.getElementById('erInputColilla'),
      document.getElementById('erInputDestino'),
      document.getElementById('erInputHoraRevision'),
      document.getElementById('erInputAgenteAVSEC')
    ].filter((el) => el && !el.readOnly && !el.disabled);

    erCaptureChain.forEach((inpEl, idx) => {
      const isLastTextCapture = idx === erCaptureChain.length - 1;
      let localScroll = { x: window.scrollX, y: window.scrollY };
      const recordScroll = () => {
        localScroll = { x: window.scrollX, y: window.scrollY };
      };
      inpEl.addEventListener('focus', recordScroll);
      inpEl.addEventListener('input', recordScroll);
      window.addEventListener('scroll', () => {
        if (document.activeElement === inpEl) recordScroll();
      }, { passive: true });

      inpEl.addEventListener('keydown', (e) => {
        const isEnter = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13;
        const isNext = e.key === 'Next' || e.key === 'Go';
        if (!isEnter && !isNext) return;
        if (e.isComposing || e.keyCode === 229) return;

        const lockedScroll = { x: window.scrollX, y: window.scrollY };
        localScroll = lockedScroll;
        e.preventDefault();
        e.stopPropagation();

        if (isLastTextCapture) {
          if (elSelectAgenteDL && String(elSelectAgenteDL.value || '').trim() !== '') {
            agregarDesdePanelCaptura({ lockedScroll });
          } else {
            const comboInst = window.SioSearchableSelect?.getInstance?.(elSelectAgenteDL);
            const focusTarget = comboInst?.trigger || elSelectAgenteDL;
            preserveScrollEr(() => focusNoScrollEr(focusTarget), lockedScroll);
          }
        } else {
          const nextEl = erCaptureChain[idx + 1];
          preserveScrollEr(() => focusNoScrollEr(nextEl), lockedScroll);
        }
      });

      inpEl.addEventListener('blur', (e) => {
        const hadPointer = Boolean(lastErPointerTarget) && (Date.now() - lastErPointerTimestamp <= 450);
        if (!hadPointer && !e.relatedTarget) {
          const nextEl = erCaptureChain[idx + 1] || null;
          preserveScrollEr(() => {
            if (nextEl) focusNoScrollEr(nextEl);
          }, localScroll);
        }
      });
    });

    // Botón: Ver Datos Agregados
    const btnVerDatos = document.getElementById('btnVerDatosAgregadosER');
    if (btnVerDatos) {
      btnVerDatos.addEventListener('click', (e) => {
        e.preventDefault();
        const card = document.getElementById('erCardCuadricula');
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        const searchEl = document.getElementById('erBuscarPasajero');
        if (searchEl && _erRows.length > 0) {
          setTimeout(() => {
            focusNoScrollEr(searchEl);
          }, 300);
        }
      });
    }

    // Buscador en vivo de la cuadrícula
    const inputBuscar = document.getElementById('erBuscarPasajero');
    if (inputBuscar) {
      inputBuscar.addEventListener('input', () => {
        filtrarFilasDOM(inputBuscar.value);
      });
    }

    const btnLimpiarBusqueda = document.getElementById('btnLimpiarBusquedaER');
    if (btnLimpiarBusqueda && inputBuscar) {
      btnLimpiarBusqueda.addEventListener('click', () => {
        preserveScrollEr(() => {
          inputBuscar.value = '';
          filtrarFilasDOM('');
          focusNoScrollEr(inputBuscar);
        });
      });
    }

    // Delegación de eventos en la cuadrícula fluida (#erTbodyRegistros)
    const tbody = document.getElementById('erTbodyRegistros');
    if (tbody) {
      tbody.addEventListener('input', onGridInputChange);
      tbody.addEventListener('change', onGridInputChange);
      tbody.addEventListener('click', onGridButtonClick);
      tbody.addEventListener('keydown', (e) => {
        const isEnter = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13;
        const isNext = e.key === 'Next' || e.key === 'Go';
        if (!isEnter && !isNext) return;
        if (e.isComposing || e.keyCode === 229) return;
        const inp = e.target.closest('.er-cell-input');
        if (!inp || inp.readOnly || inp.disabled) return;

        const lockedScroll = { x: window.scrollX, y: window.scrollY };
        e.preventDefault();
        e.stopPropagation();

        const rowEl = inp.closest('tr[data-uid]');
        const editableCells = rowEl
          ? Array.from(rowEl.querySelectorAll('.er-cell-input')).filter((c) => !c.readOnly && !c.disabled)
          : [];
        const curIdx = editableCells.indexOf(inp);
        const nextCell = curIdx >= 0 && curIdx < editableCells.length - 1 ? editableCells[curIdx + 1] : inp;
        preserveScrollEr(() => focusNoScrollEr(nextCell), lockedScroll);
      });
    }

    // Botones de acción: Vista Preliminar y Guardar Definitivo
    const btnPreview = document.getElementById('btnVistaPreliminarER');
    if (btnPreview) {
      btnPreview.addEventListener('click', () => ejecutarGuardadoER(false));
    }

    const btnGuardar = document.getElementById('btnGuardarDefinitivoER');
    if (btnGuardar) {
      btnGuardar.addEventListener('click', () => ejecutarGuardadoER(true));
    }

    renderizarCuadricula();

    window.SioOfflineManager?.registerStateAdapter?.('format:er', {
      capture: () => ({
        detalles: _erRows.map(({ uid: _uid, ...rest }) => ({ ...rest }))
      }),
      restore: (saved) => {
        const list = Array.isArray(saved) ? saved : (Array.isArray(saved?.detalles) ? saved.detalles : null);
        if (!list) return;
        _erRows = normalizeErRows(list);
        renderizarCuadricula();
      },
      reset: () => {
        _erRows = normalizeErRows(initialRowsBaseline);
        renderizarCuadricula();
      },
      mapLegacyPatch: (patch) => (Array.isArray(patch?.detalles) ? { detalles: patch.detalles } : undefined)
    });
  });

  function renderizarCuadricula() {
    const tbody = document.getElementById('erTbodyRegistros');
    const recuentoEl = document.getElementById('erRecuentoTotal');
    const verDatosCountEl = document.getElementById('erVerDatosCount');
    const gridWrapper = document.getElementById('erGridWrapper');

    if (recuentoEl) recuentoEl.textContent = String(_erRows.length);
    if (verDatosCountEl) verDatosCountEl.textContent = String(_erRows.length);
    if (gridWrapper) gridWrapper.classList.remove('sio-grid-invalid');

    if (!tbody) return;

    if (_erRows.length === 0) {
      tbody.innerHTML = `
        <tr class="er-empty-row">
          <td colspan="9" class="er-empty-cell">
            <div class="cp-empty-dashed er-empty-card">
              <i class="fas fa-luggage-cart fa-2x er-empty-icon"></i>
              <div class="er-empty-title">No hay registros agregados aún</div>
              <div class="er-empty-hint">
                Complete los campos en <strong>"Ingrese los Datos:"</strong> y presione el botón <strong>"Agregar"</strong>.
              </div>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    const destinoLocked = Boolean(_state?.destinoVuelo);

    tbody.innerHTML = _erRows.map((r, idx) => {
      const num = idx + 1;
      const persistedBadge = r.DetalleControlERId > 0
        ? `<span class="er-persisted-dot" title="Sincronizado en SQL (#${escapeHtml(r.DetalleControlERId)})"></span>`
        : '';

      return `
        <tr data-row-index="${idx}" data-uid="${r.uid}" class="er-grid-row">
          <td class="er-td-num" data-label="No.">
            <div class="er-num-badge">
              ${persistedBadge}
              <span class="er-num-text"><span class="er-mobile-prefix">Pasajero #</span><span class="er-row-number">${num}</span></span>
            </div>
          </td>
          <td class="er-td-pasajero" data-label="Nombre del Pasajero *">
            <input
              type="text"
              class="form-control er-cell-input"
              data-field="Pasajero"
              maxlength="200"
              placeholder="Nombre del pasajero *"
              value="${escapeHtml(r.Pasajero)}"
              aria-label="Fila ${num} Nombre del Pasajero"
            >
          </td>
          <td class="er-td-colilla" data-label="Colilla *">
            <input
              type="number"
              class="form-control er-cell-input er-cell-center"
              data-field="Colilla"
              min="1"
              step="1"
              inputmode="numeric"
              placeholder="Colilla *"
              value="${escapeHtml(r.Colilla)}"
              aria-label="Fila ${num} No. de Colilla"
            >
          </td>
          <td class="er-td-vuelo" data-label="No. Vuelo">
            <input
              type="text"
              class="form-control er-cell-input er-cell-center er-cell-readonly"
              data-field="Vuelo"
              value="${escapeHtml(r.Vuelo || _state.noVuelo || '')}"
              readonly
              tabindex="-1"
              aria-label="Fila ${num} Vuelo"
            >
          </td>
          <td class="er-td-destino" data-label="Destino">
            <input
              type="text"
              class="form-control er-cell-input er-cell-center${destinoLocked ? ' er-cell-readonly' : ''}"
              data-field="Destino"
              maxlength="100"
              placeholder="${escapeHtml(_state.destinoVuelo || 'N/A')}"
              value="${escapeHtml(r.Destino || _state.destinoVuelo || '')}"
              ${destinoLocked ? 'readonly tabindex="-1"' : ''}
              aria-label="Fila ${num} Destino"
            >
          </td>
          <td class="er-td-hora" data-label="Hora de Revisión *">
            <div class="er-cell-time-group">
              <input
                type="time"
                class="form-control er-cell-input er-cell-center"
                data-field="HoraRevision"
                value="${escapeHtml(r.HoraRevision)}"
                aria-label="Fila ${num} Hora de Revisión"
              >
              <button
                type="button"
                class="cp-icon-btn clock btn-er-row-clock"
                data-uid="${r.uid}"
                title="Capturar hora actual (HH:mm)"
              >
                <i class="far fa-clock"></i>
              </button>
            </div>
          </td>
          <td class="er-td-avsec" data-label="Agente AVSEC *">
            <input
              type="text"
              class="form-control er-cell-input"
              data-field="AgenteAVSEC"
              maxlength="150"
              placeholder="Agente AVSEC *"
              value="${escapeHtml(r.AgenteAVSEC)}"
              aria-label="Fila ${num} Nombre Agente AVSEC"
            >
          </td>
          <td class="er-td-seguridad" data-label="Agente DL *">
            <select
              class="form-control er-cell-input"
              data-field="AgenteSeguridad"
              data-no-searchable="true"
              aria-label="Fila ${num} Agente de Seguridad DL"
            >${buildAgenteOptionsHtml(r.AgenteSeguridad)}</select>
          </td>
          <td class="er-td-accion" data-label="Acción">
            <button
              type="button"
              class="cp-icon-btn trash btn-er-row-delete"
              data-uid="${r.uid}"
              title="Retirar fila de la cuadrícula (Soft Delete al guardar)"
            >
              <i class="fas fa-trash-alt"></i>
              <span class="er-mobile-action-label">Retirar</span>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    const inputBuscar = document.getElementById('erBuscarPasajero');
    if (inputBuscar && inputBuscar.value.trim() !== '') {
      filtrarFilasDOM(inputBuscar.value);
    }
  }

  function onGridInputChange(e) {
    const input = e.target.closest('.er-cell-input[data-field]');
    if (!input) return;

    const rowEl = input.closest('tr[data-uid]');
    if (!rowEl) return;

    const uid = parseInt(rowEl.dataset.uid, 10);
    const field = input.dataset.field;
    const rowObj = _erRows.find((r) => r.uid === uid);
    if (!rowObj || !field) return;

    rowObj[field] = input.value;
    window.SioOfflineManager?.notifyStateChange?.();
  }

  function onGridButtonClick(e) {
    const clockBtn = e.target.closest('.btn-er-row-clock');
    if (clockBtn) {
      const uid = parseInt(clockBtn.dataset.uid, 10);
      const rowObj = _erRows.find((r) => r.uid === uid);
      const rowEl = clockBtn.closest('tr[data-uid]');
      const timeInput = rowEl ? rowEl.querySelector('[data-field="HoraRevision"]') : null;
      const nowStr = obtenerHoraActualHHMM();

      if (rowObj) rowObj.HoraRevision = nowStr;
      if (timeInput) {
        timeInput.value = nowStr;
        timeInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      window.SioOfflineManager?.notifyStateChange?.();
      return;
    }

    const delBtn = e.target.closest('.btn-er-row-delete');
    if (delBtn) {
      const uid = parseInt(delBtn.dataset.uid, 10);
      eliminarFilaCuadricula(uid);
    }
  }

  function agregarDesdePanelCaptura(opts = {}) {
    const silentIncomplete = Boolean(opts && opts.silentIncomplete);
    const lockedScroll = (opts && opts.lockedScroll) ? opts.lockedScroll : { x: window.scrollX, y: window.scrollY };
    const elPasajero = document.getElementById('erInputPasajero');
    const elColilla = document.getElementById('erInputColilla');
    const elDestino = document.getElementById('erInputDestino');
    const elHora = document.getElementById('erInputHoraRevision');
    const elAvsec = document.getElementById('erInputAgenteAVSEC');
    const elSeguridad = document.getElementById('erInputAgenteSeguridad');

    const validator = window.SioFormatValidator;
    const quickRules = [
      { field: 'Pasajero', label: 'Nombre del Pasajero', el: elPasajero, required: true, type: 'string', maxLength: 200 },
      { field: 'Colilla', label: 'Colilla', el: elColilla, required: true, type: 'integer', min: 1 },
      { field: 'Destino', label: 'Destino', el: elDestino, required: false, type: 'string', maxLength: 100 },
      { field: 'HoraRevision', label: 'Hora de Inicio', el: elHora, required: true, type: 'time' },
      { field: 'AgenteAVSEC', label: 'Nombre Agente que realiza inspección', el: elAvsec, required: true, type: 'string', maxLength: 150 },
      { field: 'AgenteSeguridad', label: 'Agente de seguridad DL durante la inspección', el: elSeguridad, required: true, type: 'string', maxLength: 150 }
    ];

    const panelErrors = [];
    quickRules.forEach((rule) => {
      if (rule.el) {
        rule.el.classList.remove('is-invalid', 'sio-field-invalid');
        const comboInst = window.SioSearchableSelect?.getInstance?.(rule.el);
        if (comboInst?.trigger) {
          comboInst.trigger.classList.remove('is-invalid', 'sio-field-invalid');
        }
      }
      const val = rule.el ? rule.el.value : '';
      const check = validator.validateSingleValue(val, rule);
      if (!check.valid) {
        validator.markElementInvalid(rule.el, null);
        const comboInst = window.SioSearchableSelect?.getInstance?.(rule.el);
        if (comboInst?.trigger) {
          comboInst.trigger.classList.add('is-invalid', 'sio-field-invalid');
        }
        panelErrors.push({
          scope: 'header',
          row: null,
          field: rule.field,
          label: rule.label,
          reason: check.reason,
          message: `${rule.label}: ${check.reason}`,
          element: rule.el
        });
      }
    });

    if (panelErrors.length > 0) {
      if (silentIncomplete) {
        if (validator && typeof validator.lockScrollPosition === 'function') {
          validator.lockScrollPosition(lockedScroll.x, lockedScroll.y);
        }
        return false;
      }
      validator.notifyValidationErrors(panelErrors, 'Datos del Equipaje Incompletos');
      return false;
    }

    const commitErRow = () => {
      _erRows.push({
        uid: _nextUid++,
        DetalleControlERId: 0,
        Pasajero: String(elPasajero.value || '').trim(),
        Secuencia: String(_erRows.length + 1),
        Colilla: String(elColilla.value || '').trim(),
        Vuelo: String(_state.noVuelo || '').trim(),
        Destino: String(elDestino?.value || _state.destinoVuelo || '').trim(),
        HoraRevision: normalizarHora5(elHora.value),
        AgenteAVSEC: String(elAvsec.value || '').trim(),
        AgenteSeguridad: String(elSeguridad?.value || '').trim()
      });

      // Reset 1:1 Power Apps (ControlEquipajeAVSECD)
      elPasajero.value = '';
      elColilla.value = '';
      if (elDestino && !elDestino.readOnly) elDestino.value = '';
      elHora.value = '';
      elAvsec.value = '';
      if (elSeguridad) {
        elSeguridad.value = '';
        window.SioSearchableSelect?.getInstance?.(elSeguridad)?.syncFromSelect?.();
      }

      renderizarCuadricula();
      window.SioOfflineManager?.notifyStateChange?.();

      const focusPasajero = () => {
        if (validator && typeof validator.focusWithoutScroll === 'function') {
          validator.focusWithoutScroll(elPasajero);
        } else {
          try { elPasajero.focus({ preventScroll: true }); } catch (_) { elPasajero.focus(); }
        }
      };
      focusPasajero();
      window.setTimeout(focusPasajero, 0);

      if (typeof window.Swal !== 'undefined') {
        window.Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'Pasajero agregado a la lista',
          showConfirmButton: false,
          timer: 1600,
          timerProgressBar: true
        });
      }
    };

    if (validator && typeof validator.preserveScroll === 'function') {
      validator.preserveScroll(commitErRow, lockedScroll);
    } else {
      commitErRow();
      try {
        window.scrollTo({ left: lockedScroll.x, top: lockedScroll.y, behavior: 'instant' });
      } catch (_) {
        window.scrollTo(lockedScroll.x, lockedScroll.y);
      }
    }
    return true;
  }

  function eliminarFilaCuadricula(uid) {
    const idx = _erRows.findIndex((r) => r.uid === uid);
    if (idx === -1) return;

    const row = _erRows[idx];
    const esFilaVacia = !row.Pasajero && !row.Colilla && !row.AgenteAVSEC && row.DetalleControlERId === 0;

    if (esFilaVacia) {
      _erRows.splice(idx, 1);
      renderizarCuadricula();
      window.SioOfflineManager?.notifyStateChange?.();
      return;
    }

    Swal.fire({
      icon: 'question',
      title: `¿Retirar Fila #${idx + 1}?`,
      html: `Se retirará el equipaje de <strong>${escapeHtml(row.Pasajero || 'Sin nombre')}</strong> (Colilla: <strong>${escapeHtml(row.Colilla || 'S/N')}</strong>).${row.DetalleControlERId > 0 ? '<br><small class="er-softdelete-note">El registro persistido se marcará con Soft Delete (EstaEliminado = 1) al guardar el formato.</small>' : ''}`,
      showCancelButton: true,
      confirmButtonColor: '#DC2626',
      cancelButtonColor: '#64748B',
      confirmButtonText: 'Sí, retirar fila',
      cancelButtonText: 'Cancelar'
    }).then((res) => {
      if (res.isConfirmed) {
        _erRows.splice(idx, 1);
        renderizarCuadricula();
        window.SioOfflineManager?.notifyStateChange?.(true);
      }
    });
  }

  function filtrarFilasDOM(termino = '') {
    const q = String(termino || '').trim().toLowerCase();
    const tbody = document.getElementById('erTbodyRegistros');
    if (!tbody) return;

    const existingNoMatch = tbody.querySelector('tr.er-no-match-row');
    if (existingNoMatch) existingNoMatch.remove();

    const rows = tbody.querySelectorAll('tr[data-uid]');
    let visibleCount = 0;
    rows.forEach((tr) => {
      if (!q) {
        tr.classList.remove('er-row-hidden');
        visibleCount++;
        return;
      }
      const uid = parseInt(tr.dataset.uid, 10);
      const r = _erRows.find((item) => item.uid === uid);
      if (!r) return;

      const haystack = [
        r.Pasajero,
        r.Colilla,
        r.Vuelo,
        r.Destino,
        r.HoraRevision,
        r.AgenteAVSEC,
        r.AgenteSeguridad
      ].join(' ').toLowerCase();

      const matched = haystack.includes(q);
      tr.classList.toggle('er-row-hidden', !matched);
      if (matched) visibleCount++;
    });

    if (q && rows.length > 0 && visibleCount === 0) {
      const noMatchTr = document.createElement('tr');
      noMatchTr.className = 'er-empty-row er-no-match-row';
      noMatchTr.innerHTML = `
        <td colspan="9" class="er-empty-cell">
          <div class="cp-empty-dashed er-empty-card">
            <i class="fas fa-search fa-lg er-empty-icon"></i>
            <div class="er-empty-title">Sin resultados para "${escapeHtml(termino)}"</div>
            <div class="er-empty-hint">Presione el botón de reinicio para ver todos los registros agregados.</div>
          </div>
        </td>
      `;
      tbody.appendChild(noMatchTr);
    }
  }

  function sincronizarDOMHaciaModelo() {
    const tbody = document.getElementById('erTbodyRegistros');
    if (!tbody) return;

    const trs = tbody.querySelectorAll('tr[data-uid]');
    trs.forEach((tr) => {
      const uid = parseInt(tr.dataset.uid, 10);
      const rowObj = _erRows.find((r) => r.uid === uid);
      if (!rowObj) return;

      tr.querySelectorAll('.er-cell-input[data-field]').forEach((inp) => {
        const f = inp.dataset.field;
        if (f) rowObj[f] = inp.value;
      });
    });
  }

  async function ejecutarGuardadoER(guardarDefinitivo = true) {
    const inputBuscar = document.getElementById('erBuscarPasajero');
    if (inputBuscar && inputBuscar.value.trim() !== '') {
      inputBuscar.value = '';
      filtrarFilasDOM('');
    }

    sincronizarDOMHaciaModelo();

    const formEl = document.getElementById('formCapturaER');
    const fechaEl = document.getElementById('erFecha');
    const obsEl = document.getElementById('erObservaciones');
    const sigBox = document.getElementById('erSignatureBox');
    const gridWrapper = document.getElementById('erGridWrapper');
    const tbody = document.getElementById('erTbodyRegistros');
    const rowElements = tbody ? Array.from(tbody.querySelectorAll('tr[data-row-index]')) : [];
    const inputPasajeroQuick = document.getElementById('erInputPasajero');

    const encIdInput = document.getElementById('erEncabezadoId');
    const encabezadoIdActual = encIdInput && encIdInput.value ? parseInt(encIdInput.value, 10) : (_state.encabezadoId || null);
    const esNuevoActual = !encabezadoIdActual || encabezadoIdActual <= 0;

    if (guardarDefinitivo && window.SioFormatValidator) {
      const headerRules = [
        {
          field: 'fecha',
          label: 'Fecha de Inspección',
          element: fechaEl,
          required: true,
          type: 'date',
          requiredMessage: 'es obligatoria.'
        },
        {
          field: 'observaciones',
          label: 'Observaciones',
          element: obsEl,
          required: false,
          type: 'string',
          maxLength: 2000
        }
      ];

      if (esNuevoActual) {
        headerRules.push({
          field: 'firmaBase64',
          label: 'Firma Digital de Seguridad',
          element: sigBox,
          highlightElement: sigBox,
          required: true,
          type: 'string',
          getValue: () => (_firmaPad && !_firmaPad.isEmpty() ? _firmaPad.toDataURL() : ''),
          requiredMessage: 'debe ser trazada en el recuadro de firma antes de guardar.'
        });
      }

      const rowRules = [
        { field: 'Pasajero', label: 'Nombre del Pasajero', required: true, type: 'string', maxLength: 200 },
        { field: 'Colilla', label: 'No. de Colilla', required: true, type: 'integer', min: 1 },
        { field: 'Destino', label: 'Destino', required: false, type: 'string', maxLength: 100 },
        { field: 'HoraRevision', label: 'Hora de Revisión', required: true, type: 'time' },
        { field: 'AgenteAVSEC', label: 'Nombre Agente que realiza inspección', required: true, type: 'string', maxLength: 150 },
        { field: 'AgenteSeguridad', label: 'Agente de seguridad DL durante la inspección', required: true, type: 'string', maxLength: 150 }
      ];

      const checkResult = window.SioFormatValidator.validateFluidGridFormat({
        root: formEl,
        headerRules,
        gridContainer: gridWrapper,
        rowElements,
        rowRules,
        minRows: 1,
        emptyRowsMessage: 'Debe registrar al menos un (1) equipaje revisado en la cuadrícula antes de guardar el formato.',
        emptyRowsFocusElement: inputPasajeroQuick
      });

      if (!checkResult.valid) {
        window.SioFormatValidator.notifyValidationErrors(
          checkResult.errors,
          'Validación Obligatoria — Control de Equipaje AVSEC (DELTA)'
        );
        return;
      }
    }

    const firmaBase64 = (_firmaPad && !_firmaPad.isEmpty()) ? _firmaPad.toDataURL() : '';
    const fechaFijaItinerario = _state.fecha || (fechaEl ? fechaEl.value : '');
    if (fechaEl && fechaFijaItinerario) {
      fechaEl.value = fechaFijaItinerario;
    }

    let previewWin = null;
    if (!guardarDefinitivo) {
      previewWin = window.open('', '_blank');
      if (previewWin) {
        try {
          previewWin.document.title = 'Generando Vista Preliminar...';
        } catch (_) {}
      }
    }

    const payload = {
      formatoId: _state.formatoId || 'dl-er',
      itinerarioId: parseInt(_state.itinerarioId, 10),
      encabezadoId: encabezadoIdActual,
      guardar: guardarDefinitivo,
      datos: {
        erPayload: {
          fecha: fechaFijaItinerario,
          observaciones: obsEl ? obsEl.value.trim() : '',
          firmaBase64,
          agente: _state.agenteActual || '',
          registros: _erRows.map((r, idx) => ({
            DetalleControlERId: parseInt(r.DetalleControlERId, 10) || 0,
            Pasajero: String(r.Pasajero || '').trim(),
            Secuencia: String(idx + 1),
            Colilla: String(r.Colilla || '').trim(),
            Vuelo: String(_state.noVuelo || r.Vuelo || '').trim(),
            Destino: String(r.Destino || _state.destinoVuelo || '').trim() || 'N/A',
            HoraRevision: normalizarHora5(r.HoraRevision),
            AgenteAVSEC: String(r.AgenteAVSEC || '').trim(),
            AgenteSeguridad: String(r.AgenteSeguridad || '').trim()
          }))
        }
      }
    };

    if (typeof window.mostrarPantallaCarga === 'function') {
      window.mostrarPantallaCarga(
        guardarDefinitivo ? 'Guardando Formato en Azure SQL...' : 'Generando Vista Preliminar...',
        guardarDefinitivo
          ? 'Ejecutando transacción parametrizada en tablas de ControlER (DELTA)...'
          : 'Preparando documento oficial de DELTA...'
      );
    }

    try {
      const response = await fetch('/api/formatos/procesar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (typeof window.ocultarPantallaCarga === 'function') {
        window.ocultarPantallaCarga();
      }

      if (!response.ok || !result.success) {
        if (previewWin && !previewWin.closed) previewWin.close();
        if (Array.isArray(result.errors) && result.errors.length > 0 && window.SioFormatValidator) {
          window.SioFormatValidator.applyBackendErrors(result.errors, {
            root: formEl,
            headerElementMap: {
              fecha: fechaEl,
              observaciones: obsEl,
              firmaBase64: sigBox
            },
            rowSelector: 'tr[data-row-index]',
            gridContainer: gridWrapper
          });
          return;
        }

        Swal.fire({
          icon: 'error',
          title: 'No se pudo guardar el formato',
          text: result.message || 'Verifique los campos obligatorios e intente nuevamente.',
          confirmButtonColor: '#DC2626'
        });
        return;
      }

      if (!guardarDefinitivo) {
        if (result.previewUrl) {
          if (previewWin && !previewWin.closed) {
            previewWin.location.href = result.previewUrl;
            previewWin.focus();
          } else {
            window.location.href = result.previewUrl;
          }
        } else if (previewWin && !previewWin.closed) {
          previewWin.close();
        }
        return;
      }

      if (result.encabezadoId) {
        _state.encabezadoId = result.encabezadoId;
        _state.esNuevo = false;
        if (encIdInput) encIdInput.value = String(result.encabezadoId);

        const badgeEl = document.getElementById('erBadgeEstadoEncabezado');
        if (badgeEl) {
          badgeEl.textContent = `REGISTRO CARGADO #${result.encabezadoId}`;
        }
      }
      if (result.firmasRepo) {
        window.SioSignatureRepoClient?.applyRepoState?.(result.firmasRepo);
      }

      if (Array.isArray(result.detalles)) {
        result.detalles.forEach((det, idx) => {
          if (_erRows[idx] && det.DetalleControlERId) {
            _erRows[idx].DetalleControlERId = det.DetalleControlERId;
          }
        });
        renderizarCuadricula();
      }

      await Swal.fire({
        icon: 'success',
        title: '¡Formato Guardado Exitosamente!',
        text: result.mensaje || 'El formato ha sido registrado en Azure SQL.',
        timer: 1100,
        showConfirmButton: false
      });

      if (result.previewUrl) {
        window.location.href = result.previewUrl;
      }
    } catch (err) {
      if (previewWin && !previewWin.closed) previewWin.close();
      if (typeof window.ocultarPantallaCarga === 'function') {
        window.ocultarPantallaCarga();
      }
      console.error('[GUARDAR CONTROL DL-ER ERROR]', err);
      Swal.fire({
        icon: 'error',
        title: 'Error de Comunicación',
        text: 'No fue posible conectar con el servidor para procesar el formato.',
        confirmButtonColor: '#DC2626'
      });
    }
  }
})();
