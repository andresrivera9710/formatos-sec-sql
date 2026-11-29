/**
 * Controlador Frontend Independiente — DELTA: Control de Equipajes en Compartimentos (dl-cec)
 * Referencia 1:1 Power Apps: ControlEquipajeCompartimientoDL (scrDELTA.pa.yaml)
 * 100% compatible con Helmet CSP (sin scripts, estilos ni eventos inline) y validación estricta de 2 capas.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const form = document.getElementById('formCapturaCEC');
  if (!form) return;

  const Validator = window.SioFormatValidator;

  const nowHHMM = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  // Referencias del DOM
  const inputFormatoId = document.getElementById('cecFormatoId');
  const inputItinerarioId = document.getElementById('cecItinerarioId');
  const inputEncabezadoId = document.getElementById('cecEncabezadoId');
  const inputFecha = document.getElementById('cecFecha');
  const inputHoraInicio = document.getElementById('cecHoraInicio');
  const inputCompartimiento = document.getElementById('cecCompartimiento');
  const inputCompAbierto = document.getElementById('cecCompAbierto');
  const inputCompCerrado = document.getElementById('cecCompCerrado');
  const selectSupervisor = document.getElementById('cecSupervisor');
  const inputAgente = document.getElementById('cecAgente');

  const inputNombreOirsa = document.getElementById('cecNombreOirsa');
  const inputTiaOirsa = document.getElementById('cecTiaOirsa');
  const inputPilotoComb = document.getElementById('cecPilotoCombustible');
  const inputTiaPilotoComb = document.getElementById('cecTiaPilotoCombustible');
  const inputAyudanteComb = document.getElementById('cecAyudanteCombustible');
  const inputTiaAyudanteComb = document.getElementById('cecTiaAyudanteCombustible');
  const inputNoUnidadComb = document.getElementById('cecNoUnidadCombustible');
  const inputCombEntrada = document.getElementById('cecCombustibleEntrada');
  const inputCombSalida = document.getElementById('cecCombustibleSalida');

  const inputPilotoCoc = document.getElementById('cecPilotoCocinas');
  const inputTiaPilotoCoc = document.getElementById('cecTiaPilotoCocinas');
  const inputAyudanteCoc = document.getElementById('cecAyudanteCocinas');
  const inputTiaAyudanteCoc = document.getElementById('cecTiaAyudanteCocinas');
  const inputNoUnidadCoc = document.getElementById('cecNoUnidadCocinas');
  const inputCocEntrada = document.getElementById('cecCocinasEntrada');
  const inputCocSalida = document.getElementById('cecCocinasSalida');

  const inputOperadoresRampa = document.getElementById('cecOperadoresRampa');

  const inputDesembarqueInicio = document.getElementById('cecDesembarqueInicio');
  const inputDesembarqueFinal = document.getElementById('cecDesembarqueFinal');
  const inputEquipaje = document.getElementById('cecEquipaje');
  const inputCarruajes = document.getElementById('cecCarruajes');
  const inputCarga = document.getElementById('cecCarga');

  const inputEmbarqueInicio = document.getElementById('cecEmbarqueInicio');
  const inputEmbarqueFinal = document.getElementById('cecEmbarqueFinal');
  const inputEqMostrador = document.getElementById('cecEquipajeMostrador');
  const inputEqPuerta = document.getElementById('cecEquipajePuerta');
  const inputCargaEmb = document.getElementById('cecCargaEmbarqueDelta');

  const totalDesEqEl = document.getElementById('cecDeltaDesEqTotal');
  const totalDesCargaEl = document.getElementById('cecDeltaDesCargaTotal');
  const totalEmbEqEl = document.getElementById('cecTotalEmbarqueCount');
  const totalEmbCargaEl = document.getElementById('cecDeltaEmbCargaTotal');

  const inputObservaciones = document.getElementById('cecObservaciones');
  const btnVistaPreliminar = document.getElementById('btnVistaPreliminarCEC');
  const btnGuardarDefinitivo = document.getElementById('btnGuardarDefinitivoCEC');

  // Botones de reloj rápidos
  form.querySelectorAll('button[data-clock-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-clock-target');
      const targetInput = document.getElementById(targetId);
      if (targetInput) {
        targetInput.value = nowHHMM();
        targetInput.dispatchEvent(new Event('input', { bubbles: true }));
        window.SioOfflineManager?.notifyStateChange?.();
      }
    });
  });

  function updateDeltaTotals() {
    const eqM = parseInt(inputEqMostrador?.value || '0', 10) || 0;
    const eqP = parseInt(inputEqPuerta?.value || '0', 10) || 0;
    const cgE = parseInt(inputCargaEmb?.value || '0', 10) || 0;
    if (totalEmbEqEl) totalEmbEqEl.textContent = String(eqM + eqP);
    if (totalEmbCargaEl) totalEmbCargaEl.textContent = String(cgE);

    const desEq = (parseInt(inputEquipaje?.value || '0', 10) || 0) + (parseInt(inputCarruajes?.value || '0', 10) || 0);
    const desCg = parseInt(inputCarga?.value || '0', 10) || 0;
    if (totalDesEqEl) totalDesEqEl.textContent = String(desEq);
    if (totalDesCargaEl) totalDesCargaEl.textContent = String(desCg);
  }

  [inputEquipaje, inputCarruajes, inputCarga, inputEqMostrador, inputEqPuerta, inputCargaEmb].forEach((el) => {
    el?.addEventListener('input', updateDeltaTotals);
    el?.addEventListener('change', updateDeltaTotals);
  });
  updateDeltaTotals();

  window.SioOfflineManager?.registerStateAdapter?.('format:cec', {
    capture: () => ({ delta: true }),
    restore: () => {
      window.setTimeout(updateDeltaTotals, 0);
    },
    reset: () => {
      window.setTimeout(updateDeltaTotals, 0);
    }
  });

  function parseOptionalInt(el) {
    const v = String(el?.value ?? '').trim();
    if (v === '') return null;
    const n = parseInt(v, 10);
    return Number.isNaN(n) ? null : n;
  }

  function recopilarPayload(guardarDefinitivo) {
    const supOpt = selectSupervisor?.options?.[selectSupervisor.selectedIndex];
    const supervisorNombre = supOpt ? (supOpt.getAttribute('data-usuario') || supOpt.textContent || '').trim() : '';
    const agenteNombre = String(inputAgente?.getAttribute('data-usuario') || inputAgente?.value || '').trim();

    return {
      formatoId: inputFormatoId?.value || 'dl-cec',
      itinerarioId: parseInt(inputItinerarioId?.value || '0', 10),
      encabezadoId: inputEncabezadoId?.value ? parseInt(inputEncabezadoId.value, 10) : null,
      guardar: Boolean(guardarDefinitivo),
      datos: {
        fecha: String(inputFecha?.value || '').trim(),
        horaInicio: String(inputHoraInicio?.value || '').trim(),
        compartimiento: parseOptionalInt(inputCompartimiento),
        compAbierto: String(inputCompAbierto?.value || '').trim(),
        compCerrado: String(inputCompCerrado?.value || '').trim(),
        supervisorLoginId: selectSupervisor?.value ? parseInt(selectSupervisor.value, 10) : null,
        supervisorNombre,
        agenteLoginId: null,
        agenteNombre,
        agente: agenteNombre,
        embarqueInicio: String(inputEmbarqueInicio?.value || '').trim(),
        embarqueFinal: String(inputEmbarqueFinal?.value || '').trim(),
        desembarqueInicio: String(inputDesembarqueInicio?.value || '').trim(),
        desembarqueFinal: String(inputDesembarqueFinal?.value || '').trim(),
        equipaje: parseOptionalInt(inputEquipaje),
        carruajes: parseOptionalInt(inputCarruajes),
        correos: 0,
        carga: parseOptionalInt(inputCarga),
        cargaEmbarqueDelta: parseOptionalInt(inputCargaEmb),
        equipajeMostrador: parseOptionalInt(inputEqMostrador),
        equipajePuerta: parseOptionalInt(inputEqPuerta),
        cantidadSinEtiqueta: 0,
        cantidadConEtiqueta: 0,
        nombreOirsa: String(inputNombreOirsa?.value || '').trim(),
        tiaOirsa: String(inputTiaOirsa?.value || '').trim(),
        pilotoCombustible: String(inputPilotoComb?.value || '').trim(),
        tiaPilotoCombustible: String(inputTiaPilotoComb?.value || '').trim(),
        ayudanteCombustible: String(inputAyudanteComb?.value || '').trim(),
        tiaAyudanteCombustible: String(inputTiaAyudanteComb?.value || '').trim(),
        noUnidadCombustible: String(inputNoUnidadComb?.value || '').trim(),
        combustibleEntrada: String(inputCombEntrada?.value || '').trim(),
        combustibleSalida: String(inputCombSalida?.value || '').trim(),
        pilotoCocinas: String(inputPilotoCoc?.value || '').trim(),
        tiaPilotoCocinas: String(inputTiaPilotoCoc?.value || '').trim(),
        ayudanteCocinas: String(inputAyudanteCoc?.value || '').trim(),
        tiaAyudanteCocinas: String(inputTiaAyudanteCoc?.value || '').trim(),
        noUnidadCocinas: String(inputNoUnidadCoc?.value || '').trim(),
        cocinasEntrada: String(inputCocEntrada?.value || '').trim(),
        cocinasSalida: String(inputCocSalida?.value || '').trim(),
        operadoresRampa: String(inputOperadoresRampa?.value || '').trim(),
        observaciones: String(inputObservaciones?.value || '').trim(),
        detalles: []
      }
    };
  }

  function validarFormularioFrontend() {
    Validator?.clearValidationErrors(form);
    const errors = [];

    if (!String(inputFecha?.value || '').trim()) {
      Validator?.markElementInvalid(inputFecha);
      errors.push({ rowNumber: null, label: 'Fecha', message: 'La Fecha es obligatoria.', element: inputFecha });
    }
    if (!String(inputHoraInicio?.value || '').trim()) {
      Validator?.markElementInvalid(inputHoraInicio);
      errors.push({ rowNumber: null, label: 'Hora (Inicia Puesto)', message: 'La Hora (Inicia Puesto) es obligatoria.', element: inputHoraInicio });
    }
    if (!String(selectSupervisor?.value || '').trim()) {
      Validator?.markElementInvalid(selectSupervisor);
      errors.push({ rowNumber: null, label: 'Supervisor', message: 'Debe seleccionar el Supervisor.', element: selectSupervisor });
    }
    if (!String(inputAgente?.value || '').trim()) {
      Validator?.markElementInvalid(inputAgente);
      errors.push({ rowNumber: null, label: 'Agente', message: 'El nombre del Agente es obligatorio.', element: inputAgente });
    }
    if (String(inputCompartimiento?.value ?? '').trim() === '') {
      Validator?.markElementInvalid(inputCompartimiento);
      errors.push({ rowNumber: null, label: 'CompartimientoNo', message: 'El Número de Compartimento es obligatorio.', element: inputCompartimiento });
    }
    if (!String(inputCompAbierto?.value || '').trim()) {
      Validator?.markElementInvalid(inputCompAbierto);
      errors.push({ rowNumber: null, label: 'COMP. Abierto', message: 'La hora de COMP. Abierto es obligatoria.', element: inputCompAbierto });
    }
    if (!String(inputCompCerrado?.value || '').trim()) {
      Validator?.markElementInvalid(inputCompCerrado);
      errors.push({ rowNumber: null, label: 'COMP. Cerrado', message: 'La hora de COMP. Cerrado es obligatoria.', element: inputCompCerrado });
    }

    const numericFieldsDelta = [
      { el: inputTiaOirsa, label: 'TIA (OIRSA)' },
      { el: inputTiaPilotoComb, label: 'TIA (Piloto Combustible)' },
      { el: inputTiaAyudanteComb, label: 'TIA (Ayudante Combustible)' },
      { el: inputNoUnidadComb, label: 'No. Unidad (Combustible)' },
      { el: inputTiaPilotoCoc, label: 'TIA (Piloto Cocinas)' },
      { el: inputTiaAyudanteCoc, label: 'TIA (Ayudante Cocinas)' },
      { el: inputNoUnidadCoc, label: 'No. Unidad (Cocinas)' },
      { el: inputEquipaje, label: 'Desembarque — Equipajes' },
      { el: inputCarruajes, label: 'Desembarque — Carruajes' },
      { el: inputCarga, label: 'Desembarque — Carga' },
      { el: inputEqMostrador, label: 'Embarque — Equipaje Mostrador' },
      { el: inputEqPuerta, label: 'Embarque — Equipaje Por Puerta' },
      { el: inputCargaEmb, label: 'Embarque — Carga' }
    ];
    numericFieldsDelta.forEach(({ el, label }) => {
      const val = String(el?.value || '').trim();
      if (val !== '' && !/^\d+$/.test(val)) {
        Validator?.markElementInvalid(el);
        errors.push({
          rowNumber: null,
          label,
          message: `El campo ${label} debe contener únicamente dígitos numéricos (0-9).`,
          element: el
        });
      }
    });

    if (errors.length > 0) {
      Validator?.focusAndAlert({
        title: 'Campos obligatorios pendientes en Compartimentos (DELTA)',
        errors
      });
      return false;
    }
    return true;
  }

  async function enviarFormato(guardarDefinitivo) {
    if (guardarDefinitivo && !validarFormularioFrontend()) {
      return;
    }

    const payload = recopilarPayload(guardarDefinitivo);

    let previewWin = null;
    if (!guardarDefinitivo) {
      previewWin = window.open('', '_blank');
      if (previewWin) {
        try { previewWin.document.title = 'Generando Vista Preliminar...'; } catch (_) {}
      }
    }

    try {
      Swal.fire({
        title: guardarDefinitivo ? 'Guardando Formato...' : 'Generando Vista Preliminar...',
        text: guardarDefinitivo
          ? 'Procesando información en Azure SQL (DELTA)'
          : 'Preparando documento oficial de DELTA...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      const res = await fetch('/api/formatos/guardar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        if (previewWin && !previewWin.closed) previewWin.close();
        Swal.close();
        if (Validator && Array.isArray(json.errors) && json.errors.length > 0) {
          Validator.applyBackendErrors(json.errors, {
            root: form,
            headerElementMap: {
              fecha: inputFecha,
              horaInicio: inputHoraInicio,
              compartimiento: inputCompartimiento,
              compartimientoNo: inputCompartimiento,
              compAbierto: inputCompAbierto,
              compCerrado: inputCompCerrado,
              supervisor: selectSupervisor,
              supervisorLoginId: selectSupervisor,
              agente: inputAgente,
              tiaOirsa: inputTiaOirsa,
              tiaPilotoCombustible: inputTiaPilotoComb,
              tiaAyudanteCombustible: inputTiaAyudanteComb,
              noUnidadCombustible: inputNoUnidadComb,
              tiaPilotoCocinas: inputTiaPilotoCoc,
              tiaAyudanteCocinas: inputTiaAyudanteCoc,
              noUnidadCocinas: inputNoUnidadCoc,
              equipajeMostrador: inputEqMostrador,
              equipajePuerta: inputEqPuerta,
              cargaEmbarqueDelta: inputCargaEmb
            }
          });
          return;
        }
        Swal.fire({
          icon: 'error',
          title: 'Error de Validación',
          text: json.message || 'No se pudo procesar el formato.',
          confirmButtonColor: '#DC2626'
        });
        return;
      }

      if (!guardarDefinitivo) {
        Swal.close();
        if (json.previewUrl) {
          if (previewWin && !previewWin.closed) {
            previewWin.location.href = json.previewUrl;
            previewWin.focus();
          } else {
            window.location.href = json.previewUrl;
          }
        } else if (previewWin && !previewWin.closed) {
          previewWin.close();
        }
        return;
      }

      if (json.encabezadoId && inputEncabezadoId) {
        inputEncabezadoId.value = String(json.encabezadoId);
      }

      await Swal.fire({
        icon: 'success',
        title: '¡Formato Guardado!',
        text: json.mensaje || json.message || 'Control de Equipajes en Compartimentos (DELTA) guardado correctamente.',
        timer: 1100,
        showConfirmButton: false
      });

      if (json.previewUrl) {
        window.location.href = json.previewUrl;
      } else if (json.encabezadoId) {
        window.location.href = `/formatos/${encodeURIComponent(payload.formatoId)}?encabezadoId=${json.encabezadoId}`;
      }
    } catch (err) {
      if (previewWin && !previewWin.closed) previewWin.close();
      console.error('[DL-CEC SAVE ERROR]', err);
      Swal.fire({
        icon: 'error',
        title: 'Error de Red',
        text: 'No se pudo conectar con el servidor.',
        confirmButtonColor: '#DC2626'
      });
    }
  }

  if (btnVistaPreliminar) {
    btnVistaPreliminar.addEventListener('click', () => enviarFormato(false));
  }
  if (btnGuardarDefinitivo) {
    btnGuardarDefinitivo.addEventListener('click', () => enviarFormato(true));
  }

  // Scroll fijo sin saltos en Personal, DESEMBARQUE y EMBARQUE DELTA al presionar Enter / Sig.
  const cecFastFields = [
    inputNombreOirsa,
    inputTiaOirsa,
    inputPilotoComb,
    inputTiaPilotoComb,
    inputAyudanteComb,
    inputTiaAyudanteComb,
    inputNoUnidadComb,
    inputCombEntrada,
    inputCombSalida,
    inputPilotoCoc,
    inputTiaPilotoCoc,
    inputAyudanteCoc,
    inputTiaAyudanteCoc,
    inputNoUnidadCoc,
    inputCocEntrada,
    inputCocSalida,
    inputDesembarqueInicio,
    inputEquipaje,
    inputCarruajes,
    inputCarga,
    inputDesembarqueFinal,
    inputEmbarqueInicio,
    inputEqMostrador,
    inputEqPuerta,
    inputCargaEmb,
    inputEmbarqueFinal
  ].filter(Boolean);

  let lastCecPointerTimestamp = 0;
  let lastCecPointerTarget = null;
  document.addEventListener('pointerdown', (e) => {
    lastCecPointerTarget = e.target;
    lastCecPointerTimestamp = Date.now();
  }, true);

  const focusNoScrollCec = (el) => {
    if (!el || typeof el.focus !== 'function') return;
    if (Validator && typeof Validator.focusWithoutScroll === 'function') {
      Validator.focusWithoutScroll(el);
      return;
    }
    try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
  };

  const preserveScrollCec = (fn, lockedScroll = null) => {
    const pos = lockedScroll || { x: window.scrollX, y: window.scrollY };
    if (Validator && typeof Validator.preserveScroll === 'function') {
      return Validator.preserveScroll(fn, pos);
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

  cecFastFields.forEach((fieldEl, idx) => {
    let fieldScroll = { x: window.scrollX, y: window.scrollY };
    const recordFieldScroll = () => {
      fieldScroll = { x: window.scrollX, y: window.scrollY };
    };
    fieldEl.addEventListener('focus', recordFieldScroll);
    fieldEl.addEventListener('input', recordFieldScroll);
    window.addEventListener('scroll', () => {
      if (document.activeElement === fieldEl) recordFieldScroll();
    }, { passive: true });

    fieldEl.addEventListener('keydown', (e) => {
      const isEnter = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13;
      const isNext = e.key === 'Next' || e.key === 'Go';
      if (!isEnter && !isNext) return;
      if (e.isComposing || e.keyCode === 229) return;

      const lockedScroll = { x: window.scrollX, y: window.scrollY };
      fieldScroll = lockedScroll;
      e.preventDefault();
      e.stopPropagation();

      const nextEl = cecFastFields[idx + 1] || fieldEl;
      preserveScrollCec(() => focusNoScrollCec(nextEl), lockedScroll);
    });

    fieldEl.addEventListener('blur', (e) => {
      const hadPointer = Boolean(lastCecPointerTarget) && (Date.now() - lastCecPointerTimestamp <= 450);
      if (!hadPointer) {
        const targetAfterBlur = e.relatedTarget;
        const nextEl = cecFastFields[idx + 1] || null;
        preserveScrollCec(() => {
          if (!targetAfterBlur && nextEl) {
            focusNoScrollCec(nextEl);
          }
        }, fieldScroll);
      }
    });
  });
});
