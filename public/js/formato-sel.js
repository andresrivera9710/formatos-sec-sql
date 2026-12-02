/**
 * formato-sel.js — Sequence of Events Log (SequenceOfEventsD / dl-sel - DELTA)
 * Estándar LAATS — 100% compatible con Helmet CSP y validación estricta de 2 capas.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const form = document.getElementById('formCapturaSEL');
  const stateEl = document.getElementById('selInitialStateJson');
  if (!form || !stateEl) return;

  const Validator = window.SioFormatValidator;
  let initialState = {};
  try {
    initialState = JSON.parse(stateEl.textContent || '{}');
  } catch (err) {
    console.error('[SEL INIT PARSE ERROR]', err);
  }

  const formatoId = document.getElementById('selFormatoId')?.value || initialState.formatoId || 'dl-sel';
  const itinerarioId = parseInt(document.getElementById('selItinerarioId')?.value || initialState.itinerarioId, 10) || 0;
  let encabezadoId = parseInt(document.getElementById('selEncabezadoId')?.value || initialState.encabezadoId, 10) || 0;

  let padSup = null;
  if (typeof window.SioSignaturePad === 'function') {
    const cSup = document.getElementById('selCanvasFirmaSupervisor');
    if (cSup) padSup = new window.SioSignaturePad(cSup);
  }
  document.getElementById('btnLimpiarFirmaSEL')?.addEventListener('click', () => {
    padSup?.clear();
    window.SioOfflineManager?.notifyStateChange?.();
  });

  function getNowHHMM() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  form.querySelectorAll('[data-sel-clock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-sel-clock'));
      if (target) {
        target.value = getNowHHMM();
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
        window.SioOfflineManager?.notifyStateChange?.();
      }
    });
  });

  form.addEventListener('keydown', (e) => {
    const isEnter = (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13 || e.key === 'Next' || e.key === 'Go')
      && !e.isComposing && e.keyCode !== 229;
    if (!isEnter || e.target?.tagName !== 'INPUT') return;
    const inputs = Array.from(form.querySelectorAll('input.form-control:not([readonly]):not([disabled]):not([type="hidden"])'));
    const idx = inputs.indexOf(e.target);
    if (idx === -1) return;
    const lockedPos = { x: window.scrollX, y: window.scrollY };
    e.preventDefault();
    e.stopPropagation();
    const next = inputs[idx + 1];
    if (next) {
      if (Validator?.preserveScroll) {
        Validator.preserveScroll(() => Validator.focusWithoutScroll?.(next), lockedPos);
      } else {
        try { next.focus({ preventScroll: true }); } catch (_) { next.focus(); }
      }
    } else if (Validator?.lockScrollPosition) {
      Validator.lockScrollPosition(lockedPos.x, lockedPos.y);
    }
  });

  const val = (id) => String(document.getElementById(id)?.value || '').trim();

  function recopilarPayload() {
    const supSelect = document.getElementById('selSupervisor');
    const supOpt = supSelect?.options?.[supSelect.selectedIndex];
    const supervisorNombre = supOpt && supSelect.value
      ? (supOpt.getAttribute('data-usuario') || supOpt.textContent || '').trim()
      : '';

    const remarksBase = val('selObservaciones');
    const receiverName = val('selReceiverName');
    const observacionesFinal = receiverName
      ? `${remarksBase ? `${remarksBase} -- ` : ''}NAME AND SIGNATURE OF RECEIVER (OPTIONAL): ${receiverName}`
      : remarksBase;

    return {
      fecha: val('selFecha').substring(0, 10),
      aircraftArrived: val('selAircraftArrived'),
      aircraftArrivedTime: val('selAircraftArrivedTime'),
      guard: val('selGuard'),
      supervisorLoginId: supSelect?.value ? parseInt(supSelect.value, 10) : '',
      supervisorNombre,
      horaCierreFila: val('selHoraCierreFila'),
      cantidadPasajerosFila: val('selCantidadPasajerosFila'),
      horaChequeadoFila: val('selHoraChequeadoFila'),
      primerEqRevisada: val('selPrimerEqRevisada'),
      ultimoEqRevisado: val('selUltimoEqRevisado'),
      primerEqPuerta: val('selPrimerEqPuerta'),
      ultimoEqPuerta: val('selUltimoEqPuerta'),
      cantidadPasajerosEmbarque: val('selCantidadPasajerosEmbarque'),
      horaInicioEmbarque: val('selHoraInicioEmbarque'),
      horaUltimoAbandona: val('selHoraUltimoAbandona'),
      horaDescargaEqCarga: val('selHoraDescargaEqCarga'),
      horaInicioEqCarga: val('selHoraInicioEqCarga'),
      horaPuertasCerradasCar: val('selHoraPuertasCerradasCar'),
      horaPuertasCerradasCab: val('selHoraPuertasCerradasCab'),
      horaInicioRodajeNave: val('selHoraInicioRodajeNave'),
      observaciones: observacionesFinal,
      receiverName,
      firmaSupervisor: (padSup && !padSup.isEmpty()) ? padSup.toDataURL() : ''
    };
  }

  const FIELD_MAP = {
    aircraftArrivedTime: 'selAircraftArrivedTime',
    guard: 'selGuard',
    supervisorLoginId: 'selSupervisor',
    horaCierreFila: 'selHoraCierreFila',
    cantidadPasajerosFila: 'selCantidadPasajerosFila',
    horaChequeadoFila: 'selHoraChequeadoFila',
    primerEqRevisada: 'selPrimerEqRevisada',
    ultimoEqRevisado: 'selUltimoEqRevisado',
    primerEqPuerta: 'selPrimerEqPuerta',
    ultimoEqPuerta: 'selUltimoEqPuerta',
    cantidadPasajerosEmbarque: 'selCantidadPasajerosEmbarque',
    horaInicioEmbarque: 'selHoraInicioEmbarque',
    horaUltimoAbandona: 'selHoraUltimoAbandona',
    horaDescargaEqCarga: 'selHoraDescargaEqCarga',
    horaInicioEqCarga: 'selHoraInicioEqCarga',
    horaPuertasCerradasCar: 'selHoraPuertasCerradasCar',
    horaPuertasCerradasCab: 'selHoraPuertasCerradasCab',
    horaInicioRodajeNave: 'selHoraInicioRodajeNave'
  };

  function validarFrontend() {
    if (!Validator) return true;
    const supEl = document.getElementById('selSupervisor');
    const headerRules = [
      { field: 'aircraftArrivedTime', label: 'Arrival Time (TIME)', element: document.getElementById('selAircraftArrivedTime'), required: true, type: 'time' },
      { field: 'horaCierreFila', label: '1. Passenger line closed', element: document.getElementById('selHoraCierreFila'), required: true, type: 'time' },
      { field: 'cantidadPasajerosFila', label: '2. Number of passengers in line', element: document.getElementById('selCantidadPasajerosFila'), required: true, type: 'integer', min: 0 },
      { field: 'horaChequeadoFila', label: '3. Last passenger in line checked in', element: document.getElementById('selHoraChequeadoFila'), required: true, type: 'time' },
      { field: 'primerEqRevisada', label: '4a. First bags sniffed', element: document.getElementById('selPrimerEqRevisada'), required: true, type: 'time' },
      { field: 'ultimoEqRevisado', label: '4b. Last bags sniffed', element: document.getElementById('selUltimoEqRevisado'), required: true, type: 'time' },
      { field: 'primerEqPuerta', label: '5a. First bags arrive at gate', element: document.getElementById('selPrimerEqPuerta'), required: true, type: 'time' },
      { field: 'ultimoEqPuerta', label: '5b. Last bags arrive at gate', element: document.getElementById('selUltimoEqPuerta'), required: true, type: 'time' },
      { field: 'cantidadPasajerosEmbarque', label: '6. Passengers arrived at boarding gate', element: document.getElementById('selCantidadPasajerosEmbarque'), required: true, type: 'string', maxLength: 50 },
      { field: 'horaInicioEmbarque', label: '7. Passengers commence boarding', element: document.getElementById('selHoraInicioEmbarque'), required: true, type: 'time' },
      { field: 'horaUltimoAbandona', label: '8. Last passenger leaves gate', element: document.getElementById('selHoraUltimoAbandona'), required: true, type: 'time' },
      { field: 'horaDescargaEqCarga', label: '9. Unloading baggage and cargo complete', element: document.getElementById('selHoraDescargaEqCarga'), required: true, type: 'time' },
      { field: 'horaInicioEqCarga', label: '10. Baggage and cargo loading begins', element: document.getElementById('selHoraInicioEqCarga'), required: true, type: 'time' },
      { field: 'horaPuertasCerradasCar', label: '11. Aircraft cargo doors closed', element: document.getElementById('selHoraPuertasCerradasCar'), required: true, type: 'time' },
      { field: 'horaPuertasCerradasCab', label: '12. Aircraft cabin doors closed', element: document.getElementById('selHoraPuertasCerradasCab'), required: true, type: 'time' },
      { field: 'horaInicioRodajeNave', label: '13. Aircraft begins taxi', element: document.getElementById('selHoraInicioRodajeNave'), required: true, type: 'time' },
      { field: 'supervisorLoginId', label: 'Supervisor (SIGNATURE OF SUPERVISOR)', element: supEl, required: true, type: 'integer', min: 1 }
    ];

    const res = Validator.validateFluidGridFormat({
      root: form,
      headerRules,
      rowElements: [],
      rowRules: [],
      minRows: 0
    });

    if (!res.valid) {
      Validator.notifyValidationErrors(res.errors, 'Validación Obligatoria — Sequence of Events Log');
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

    const selPayload = recopilarPayload();
    try {
      if (typeof mostrarPantallaCarga === 'function') {
        mostrarPantallaCarga(
          guardar ? 'Guardando Sequence of Events Log...' : 'Generando Vista Preliminar...',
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
          datos: { selPayload }
        })
      });
      const json = await res.json();
      if (typeof ocultarPantallaCarga === 'function') ocultarPantallaCarga();

      if (!res.ok || !json.success) {
        if (previewWin && !previewWin.closed) previewWin.close();
        if (Validator && Array.isArray(json.errors) && json.errors.length > 0) {
          const headerElementMap = {};
          Object.keys(FIELD_MAP).forEach((k) => {
            headerElementMap[k] = document.getElementById(FIELD_MAP[k]);
          });
          Validator.applyBackendErrors(json.errors, { root: form, headerElementMap });
          return;
        }
        Swal.fire({ icon: 'error', title: 'Error de Validación', text: json.message || 'No se pudo procesar Sequence of Events Log.', confirmButtonColor: '#DC2626' });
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
        const encInput = document.getElementById('selEncabezadoId');
        if (encInput) encInput.value = String(encabezadoId);
      }
      if (json.firmasRepo) {
        window.SioSignatureRepoClient?.applyRepoState?.(json.firmasRepo);
      }

      await Swal.fire({
        icon: 'success',
        title: '¡Guardado Exitoso!',
        text: json.mensaje || 'Sequence of Events Log guardado correctamente.',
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

  document.getElementById('btnVistaPreliminarSEL')?.addEventListener('click', () => enviarFormato(false));
  document.getElementById('btnGuardarDefinitivoSEL')?.addEventListener('click', () => enviarFormato(true));

  const initialGuardVal = val('selGuard');
  const initialReceiverVal = val('selReceiverName');

  window.SioOfflineManager?.registerStateAdapter?.('format:sel', {
    capture: () => ({
      guard: val('selGuard'),
      receiverName: val('selReceiverName')
    }),
    restore: (saved) => {
      if (!saved || typeof saved !== 'object') return;
      const guardEl = document.getElementById('selGuard');
      const recEl = document.getElementById('selReceiverName');
      if (guardEl && typeof saved.guard === 'string') guardEl.value = saved.guard;
      if (recEl && typeof saved.receiverName === 'string') recEl.value = saved.receiverName;
    },
    reset: () => {
      const guardEl = document.getElementById('selGuard');
      const recEl = document.getElementById('selReceiverName');
      if (guardEl) guardEl.value = initialGuardVal;
      if (recEl) recEl.value = initialReceiverVal;
    }
  });
});
