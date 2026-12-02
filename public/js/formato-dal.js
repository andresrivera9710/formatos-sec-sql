/**
 * formato-dal.js — Daily Activity Log (DailyActivityLOGD / dl-dal - DELTA)
 * Estándar LAATS — 100% compatible con Helmet CSP y validación estricta de 2 capas.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const form = document.getElementById('formCapturaDAL');
  const stateEl = document.getElementById('dalInitialStateJson');
  if (!form || !stateEl) return;

  const Validator = window.SioFormatValidator;
  let initialState = {};
  try {
    initialState = JSON.parse(stateEl.textContent || '{}');
  } catch (err) {
    console.error('[DAL INIT PARSE ERROR]', err);
  }

  const formatoId = document.getElementById('dalFormatoId')?.value || initialState.formatoId || 'dl-dal';
  const itinerarioId = parseInt(document.getElementById('dalItinerarioId')?.value || initialState.itinerarioId, 10) || 0;
  let encabezadoId = parseInt(document.getElementById('dalEncabezadoId')?.value || initialState.encabezadoId, 10) || 0;

  let padGuardSup = null;
  let padDLAgent = null;
  if (typeof window.SioSignaturePad === 'function') {
    const cSup = document.getElementById('dalCanvasFirmaGuardSup');
    const cDl = document.getElementById('dalCanvasFirmaDLAgent');
    if (cSup) padGuardSup = new window.SioSignaturePad(cSup);
    if (cDl) padDLAgent = new window.SioSignaturePad(cDl);
  }
  document.getElementById('btnLimpiarFirmaGuardSupDAL')?.addEventListener('click', () => {
    padGuardSup?.clear();
    window.SioOfflineManager?.notifyStateChange?.();
  });
  document.getElementById('btnLimpiarFirmaDLAgentDAL')?.addEventListener('click', () => {
    padDLAgent?.clear();
    window.SioOfflineManager?.notifyStateChange?.();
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
  const intVal = (id) => parseInt(val(id) || '0', 10) || 0;

  function recopilarPayload() {
    const supSelect = document.getElementById('dalSupervisor');
    const supOpt = supSelect?.options?.[supSelect.selectedIndex];
    const supervisorNombre = supOpt && supSelect.value
      ? (supOpt.getAttribute('data-usuario') || supOpt.textContent || '').trim()
      : '';

    const s1 = val('dalScreener1');
    const s2 = val('dalScreener2');
    const s3 = val('dalScreener3');
    const sSup = val('dalScreenerSup');
    const evaluadores = [s1, s2, s3, sSup].filter(Boolean).join(', ');
    const nombreGuardia = val('dalNombreGuardia');
    const nombreGuardia2 = val('dalNombreGuardia2');
    const bagsEscortedSig = val('dalBagsEscortedSig') || val('dalNombreGuardiaEscolta');
    const nombreGuardia3 = val('dalNombreGuardia3');
    const cargoCheckedSig = val('dalCargoCheckedSig') || nombreGuardia3;
    const nombreAgentes = val('dalNombreAgentes');
    const nombreGuardiaEscolta = val('dalNombreGuardiaEscolta');

    const missingCount = val('dalPasajerosPerdieronVuelo') || '0';
    const missingNames = val('dalNombresPasajerosPerdieron');
    const pasajerosPerdieronPersist = missingNames
      ? `${missingCount} - ${missingNames}`
      : missingCount;

    return {
      fecha: val('dalFecha').substring(0, 10),
      route: val('dalRoute'),
      revisadoXRay: val('dalRevisadoXRay') === 'YES',
      cantidadEqFisicos: intVal('dalCantidadEqFisicos'),
      screener1: s1,
      screener2: s2,
      screener3: s3,
      screenerSup: sSup,
      evaluadores,
      bolsasIngresadas: val('dalBolsasIngresadas') === 'YES',
      cantidadEq: intVal('dalCantidadEq'),
      nombreGuardia,
      cantidadEqGuardia: intVal('dalCantidadEqGuardia'),
      cantidadMaletas: intVal('dalCantidadMaletas'),
      nombreGuardia2,
      bagsEscortedSig,
      cantidadPiezasManifiesto: intVal('dalCantidadPiezasManifiesto'),
      nombreGuardia3,
      cargoCheckedSig,
      nombreAgentes,
      cargoEscortedBakSig: nombreAgentes,
      nombreGuardiaEscolta,
      cargoEscortedAircraftSig: nombreGuardiaEscolta,
      cantidadPasajerosTransito: intVal('dalPasajerosTransito'),
      cantidadPasajerosSalientes: intVal('dalPasajerosSalientes'),
      pasajerosPerdieronVuelo: pasajerosPerdieronPersist,
      missingCount,
      nombresPasajerosPerdieron: missingNames,
      cantidadPiezasAceptadas: intVal('dalPiezasAceptadas'),
      cantidadPiezasCargadas: intVal('dalPiezasCargadas'),
      cantidadEqFacturados: intVal('dalEqFacturados'),
      cantidadEqCargadas: intVal('dalEqCargadas'),
      cantidadEqRetirados: intVal('dalEqRetirados'),
      eqCoincidePasajero: val('dalEqCoincidePasajero') === 'YES',
      supervisorLoginId: supSelect?.value ? parseInt(supSelect.value, 10) : 1,
      supervisorNombre,
      nombreAgenteDelta: val('dalNombreAgenteDelta'),
      guardSig1: nombreGuardia,
      guardSig3: nombreGuardia3,
      firmaGuardSup: (padGuardSup && !padGuardSup.isEmpty()) ? padGuardSup.toDataURL() : '',
      firmaDLAgent: (padDLAgent && !padDLAgent.isEmpty()) ? padDLAgent.toDataURL() : ''
    };
  }

  function validarFrontend() {
    if (!Validator) return true;
    const res = Validator.validateFluidGridFormat({
      root: form,
      headerRules: [
        {
          field: 'evaluadores',
          label: 'Screener 1 (Screeners / Q1)',
          element: document.getElementById('dalScreener1'),
          required: true,
          type: 'string',
          getValue: () => [val('dalScreener1'), val('dalScreener2'), val('dalScreener3')].filter(Boolean).join(', '),
          requiredMessage: 'Debe ingresar al menos un Screener.'
        },
        { field: 'nombreGuardia', label: 'GUARD SIGNATURE (Ticket Counter)', element: document.getElementById('dalNombreGuardia'), required: true, type: 'string', maxLength: 150 },
        { field: 'nombreGuardia2', label: 'GUARD SIGNATURE (Make-Up Area)', element: document.getElementById('dalNombreGuardia2'), required: true, type: 'string', maxLength: 150 },
        { field: 'nombreGuardia3', label: 'GUARD SIGNATURE (Forward BIN)', element: document.getElementById('dalNombreGuardia3'), required: true, type: 'string', maxLength: 150 },
        { field: 'nombreAgentes', label: 'Cargo escorted to BAK make-up area', element: document.getElementById('dalNombreAgentes'), required: true, type: 'string', maxLength: 250 },
        { field: 'nombreGuardiaEscolta', label: 'Cargo escorted to aircraft', element: document.getElementById('dalNombreGuardiaEscolta'), required: true, type: 'string', maxLength: 150 },
        { field: 'supervisorLoginId', label: 'GUARD SUP. SIGNATURE', element: document.getElementById('dalSupervisor'), required: true, type: 'integer', min: 1 },
        { field: 'nombreAgenteDelta', label: 'DL. AGENT', element: document.getElementById('dalNombreAgenteDelta'), required: true, type: 'string', maxLength: 150 }
      ],
      rowElements: [],
      rowRules: [],
      minRows: 0
    });

    if (!res.valid) {
      Validator.notifyValidationErrors(res.errors, 'Validación Obligatoria — Daily Activity Log');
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

    const dalPayload = recopilarPayload();
    try {
      if (typeof mostrarPantallaCarga === 'function') {
        mostrarPantallaCarga(
          guardar ? 'Guardando Daily Activity Log...' : 'Generando Vista Preliminar...',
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
          datos: { dalPayload }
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
              evaluadores: document.getElementById('dalScreener1'),
              nombreGuardia: document.getElementById('dalNombreGuardia'),
              nombreGuardia2: document.getElementById('dalNombreGuardia2'),
              nombreGuardia3: document.getElementById('dalNombreGuardia3'),
              nombreAgentes: document.getElementById('dalNombreAgentes'),
              nombreGuardiaEscolta: document.getElementById('dalNombreGuardiaEscolta'),
              supervisorLoginId: document.getElementById('dalSupervisor'),
              nombreAgenteDelta: document.getElementById('dalNombreAgenteDelta')
            }
          });
          return;
        }
        Swal.fire({ icon: 'error', title: 'Error de Validación', text: json.message || 'No se pudo procesar Daily Activity Log.', confirmButtonColor: '#DC2626' });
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
        const encInput = document.getElementById('dalEncabezadoId');
        if (encInput) encInput.value = String(encabezadoId);
      }
      if (json.firmasRepo) {
        window.SioSignatureRepoClient?.applyRepoState?.(json.firmasRepo);
      }

      await Swal.fire({
        icon: 'success',
        title: '¡Guardado Exitoso!',
        text: json.mensaje || 'Daily Activity Log guardado correctamente.',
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

  document.getElementById('btnVistaPreliminarDAL')?.addEventListener('click', () => enviarFormato(false));
  document.getElementById('btnGuardarDefinitivoDAL')?.addEventListener('click', () => enviarFormato(true));

  const initialScreenerSup = val('dalScreenerSup');
  const initialNombreGuardia = val('dalNombreGuardia');
  const initialMissingNames = val('dalNombresPasajerosPerdieron');

  window.SioOfflineManager?.registerStateAdapter?.('format:dal', {
    capture: () => ({
      screenerSup: val('dalScreenerSup'),
      nombreGuardia: val('dalNombreGuardia'),
      nombresPasajerosPerdieron: val('dalNombresPasajerosPerdieron')
    }),
    restore: (saved) => {
      if (!saved || typeof saved !== 'object') return;
      const supEl = document.getElementById('dalScreenerSup');
      const guardEl = document.getElementById('dalNombreGuardia');
      const missEl = document.getElementById('dalNombresPasajerosPerdieron');
      if (supEl && typeof saved.screenerSup === 'string') supEl.value = saved.screenerSup;
      if (guardEl && typeof saved.nombreGuardia === 'string') guardEl.value = saved.nombreGuardia;
      if (missEl && typeof saved.nombresPasajerosPerdieron === 'string') missEl.value = saved.nombresPasajerosPerdieron;
    },
    reset: () => {
      const supEl = document.getElementById('dalScreenerSup');
      const guardEl = document.getElementById('dalNombreGuardia');
      const missEl = document.getElementById('dalNombresPasajerosPerdieron');
      if (supEl) supEl.value = initialScreenerSup;
      if (guardEl) guardEl.value = initialNombreGuardia;
      if (missEl) missEl.value = initialMissingNames;
    }
  });
});
