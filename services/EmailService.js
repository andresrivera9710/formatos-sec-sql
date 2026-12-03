/**
 * EmailService - SIO LAATS Formatos SEC
 * Servicio corporativo y reutilizable de envío de correos electrónicos vía Microsoft Graph API v1.0.
 *
 * Autenticación Server-to-Server (OAuth 2.0 Client Credentials) contra Microsoft Entra ID,
 * reutilizando las mismas credenciales de aplicación que SharePointService:
 *   - AZURE_TENANT_ID / AZURE_CLIENT_ID / AZURE_CLIENT_SECRET
 *   - Recurso Microsoft Graph: 00000003-0000-0000-c000-000000000000
 *   - Permiso de Aplicación requerido: Mail.Send (b633e1c5-b582-4048-a93e-9f11b44c7e96)
 *   - Buzón remitente Exchange Online: EMAIL_SENDER (ej. notificaciones@laats.net)
 *
 * Resiliencia garantizada: ningún fallo de red, permisos o configuración de correo
 * puede interrumpir ni revertir la persistencia en Azure SQL ni en IndexedDB.
 */

'use strict';

const GRAPH_RESOURCE_APP_ID = '00000003-0000-0000-c000-000000000000';
const GRAPH_MAIL_SEND_PERMISSION_ID = 'b633e1c5-b582-4048-a93e-9f11b44c7e96';
const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0';
const TOKEN_REFRESH_BUFFER_MS = 120 * 1000;
const REQUEST_TIMEOUT_MS = 20000;

const DEFAULT_EMAIL_SENDER = 'secpwr@laats.net';
const DEFAULT_MECD_TO = 'jefaturacco@laats.net;operacionesgua1@laats.net';
const DEFAULT_MECD_CC = 'rubengonzalez@laats.net';
const DEFAULT_MECD_BCC = '';

const PdfGeneratorService = require('./PdfGeneratorService');

let _tokenCache = null;
let _tokenInFlight = null;

class EmailServiceError extends Error {
  constructor(message, { statusCode = 500, code = 'EMAIL_ERROR', graphStatus = null, details = null } = {}) {
    super(message);
    this.name = 'EmailServiceError';
    this.statusCode = statusCode;
    this.code = code;
    this.graphStatus = graphStatus;
    this.details = details;
  }
}

class EmailService {
  static get Constants() {
    return {
      GRAPH_RESOURCE_APP_ID,
      GRAPH_MAIL_SEND_PERMISSION_ID,
      GRAPH_BASE_URL,
      DEFAULT_EMAIL_SENDER,
      DEFAULT_MECD_TO,
      DEFAULT_MECD_CC,
      DEFAULT_MECD_BCC
    };
  }

  static clearCaches() {
    _tokenCache = null;
    _tokenInFlight = null;
  }

  static escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  static parseRecipientList(input, fallback = '') {
    const raw = Array.isArray(input)
      ? input.join(',')
      : String(input || fallback || '');
    const seen = new Set();
    const out = [];
    for (const piece of raw.split(/[;,]/)) {
      const addr = String(piece || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) continue;
      const key = addr.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(addr);
    }
    return out;
  }

  static getConfig() {
    const enabledRaw = String(process.env.EMAIL_ENABLED ?? 'true').trim().toLowerCase();
    const enabled = enabledRaw !== 'false' && enabledRaw !== '0' && enabledRaw !== 'no';

    const tenantId = String(process.env.EMAIL_TENANT_ID || process.env.AZURE_TENANT_ID || '').trim();
    const clientId = String(process.env.EMAIL_CLIENT_ID || process.env.AZURE_CLIENT_ID || '').trim();
    const clientSecret = String(process.env.EMAIL_CLIENT_SECRET || process.env.AZURE_CLIENT_SECRET || '').trim();
    const sender = String(process.env.EMAIL_SENDER || process.env.GRAPH_MAIL_SENDER || DEFAULT_EMAIL_SENDER).trim();

    const defaultToList = EmailService.parseRecipientList(DEFAULT_MECD_TO);
    const defaultCcList = EmailService.parseRecipientList(DEFAULT_MECD_CC);
    const mecdTo = EmailService.parseRecipientList(process.env.MECD_EMAIL_TO, DEFAULT_MECD_TO);
    const mecdCc = EmailService.parseRecipientList(process.env.MECD_EMAIL_CC, DEFAULT_MECD_CC);
    const ccLowerSet = new Set((mecdCc.length > 0 ? mecdCc : defaultCcList).map(a => a.toLowerCase()));
    const mecdBcc = EmailService.parseRecipientList(process.env.MECD_EMAIL_BCC, DEFAULT_MECD_BCC)
      .filter(a => !ccLowerSet.has(a.toLowerCase()));

    const hasEntraCredentials = Boolean(tenantId && clientId && clientSecret);
    const hasSender = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender);

    return {
      provider: 'microsoft-graph',
      enabled,
      tenantId,
      clientId,
      clientSecret,
      sender,
      mecdTo: mecdTo.length > 0 ? mecdTo : defaultToList,
      mecdCc: mecdCc.length > 0 ? mecdCc : defaultCcList,
      mecdBcc,
      hasEntraCredentials,
      hasSender,
      configured: Boolean(enabled && hasEntraCredentials && hasSender)
    };
  }

  static getPublicStatus() {
    const cfg = EmailService.getConfig();
    return {
      provider: cfg.provider,
      enabled: cfg.enabled,
      configured: cfg.configured,
      hasEntraCredentials: cfg.hasEntraCredentials,
      hasSender: cfg.hasSender,
      sender: cfg.sender || null,
      mecdRecipients: {
        to: cfg.mecdTo,
        cc: cfg.mecdCc,
        bcc: cfg.mecdBcc
      },
      requiredGraphPermission: {
        resourceAppId: GRAPH_RESOURCE_APP_ID,
        permissionName: 'Mail.Send',
        permissionId: GRAPH_MAIL_SEND_PERMISSION_ID,
        type: 'Application'
      },
      tokenCached: Boolean(_tokenCache && _tokenCache.expiresAt > Date.now() + TOKEN_REFRESH_BUFFER_MS),
      tokenRoles: Array.isArray(_tokenCache?.roles) ? _tokenCache.roles : null,
      hasMailSendRole: Array.isArray(_tokenCache?.roles)
        ? _tokenCache.roles.includes('Mail.Send')
        : null
    };
  }

  static decodeJwtRoles(accessToken) {
    try {
      const parts = String(accessToken || '').split('.');
      if (parts.length < 2) return [];
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      return Array.isArray(payload?.roles) ? payload.roles : [];
    } catch (_) {
      return [];
    }
  }

  static async _fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await fetch(url, {
        ...options,
        ...(controller ? { signal: controller.signal } : {})
      });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new EmailServiceError(`Tiempo de espera agotado al contactar Microsoft Graph (${timeoutMs}ms).`, {
          statusCode: 504,
          code: 'EMAIL_GRAPH_TIMEOUT'
        });
      }
      throw new EmailServiceError(`Error de red al contactar Microsoft Graph: ${err.message}`, {
        statusCode: 502,
        code: 'EMAIL_NETWORK_ERROR'
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * Obtiene y cachea el token OAuth 2.0 Client Credentials para Microsoft Graph.
   */
  static async getAccessToken({ forceRefresh = false } = {}) {
    const cfg = EmailService.getConfig();
    if (!cfg.enabled) {
      throw new EmailServiceError('El envío de correo electrónico está deshabilitado (EMAIL_ENABLED=false).', {
        statusCode: 503,
        code: 'EMAIL_DISABLED'
      });
    }
    if (!cfg.hasEntraCredentials) {
      throw new EmailServiceError(
        'Faltan credenciales de Microsoft Entra ID (AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET).',
        { statusCode: 503, code: 'EMAIL_MISSING_CREDENTIALS' }
      );
    }

    const now = Date.now();
    if (!forceRefresh && _tokenCache && _tokenCache.expiresAt > now + TOKEN_REFRESH_BUFFER_MS) {
      return _tokenCache;
    }
    if (_tokenInFlight) {
      return _tokenInFlight;
    }

    _tokenInFlight = (async () => {
      const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(cfg.tenantId)}/oauth2/v2.0/token`;
      const body = new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        scope: 'https://graph.microsoft.com/.default'
      });

      const res = await EmailService._fetchWithTimeout(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString()
      });

      const text = await res.text();
      let json = {};
      try { json = text ? JSON.parse(text) : {}; } catch (_) { json = { raw: text }; }

      if (!res.ok || !json.access_token) {
        throw new EmailServiceError(
          `No se pudo obtener token OAuth2 de Entra ID para EmailService (HTTP ${res.status}): ${json.error_description || json.error || 'Error desconocido'}`,
          { statusCode: 502, code: 'EMAIL_AUTH_FAILED', graphStatus: res.status }
        );
      }

      const expiresInSec = parseInt(json.expires_in, 10) || 3599;
      const roles = EmailService.decodeJwtRoles(json.access_token);
      _tokenCache = {
        accessToken: json.access_token,
        expiresAt: Date.now() + expiresInSec * 1000,
        roles
      };
      return _tokenCache;
    })();

    try {
      return await _tokenInFlight;
    } finally {
      _tokenInFlight = null;
    }
  }

  /**
   * Verifica la conectividad con Entra ID, presencia del rol Mail.Send y configuración del buzón remitente.
   */
  static async testConnection() {
    const cfg = EmailService.getConfig();
    const tokenInfo = await EmailService.getAccessToken({ forceRefresh: true });
    const hasMailSend = tokenInfo.roles.includes('Mail.Send');

    return {
      provider: cfg.provider,
      enabled: cfg.enabled,
      sender: cfg.sender || null,
      hasSender: cfg.hasSender,
      tokenObtained: true,
      roles: tokenInfo.roles,
      hasMailSendPermission: hasMailSend,
      readyToSend: Boolean(cfg.enabled && cfg.hasSender && hasMailSend),
      requiredSetup: !hasMailSend || !cfg.hasSender
        ? {
            missingMailSendPermission: !hasMailSend,
            missingEmailSenderEnv: !cfg.hasSender,
            graphPermissionId: GRAPH_MAIL_SEND_PERMISSION_ID,
            hint: !hasMailSend
              ? 'Agregue el permiso de aplicación Mail.Send (Microsoft Graph) y otorgue Consentimiento de Administrador en Microsoft Entra ID.'
              : 'Configure la variable EMAIL_SENDER con un buzón corporativo válido de Exchange Online (ej. notificaciones@laats.net).'
          }
        : null
    };
  }

  /**
   * Envía un correo genérico vía Microsoft Graph API v1.0 (/users/{sender}/sendMail).
   */
  static async sendMail({
    to = [],
    cc = [],
    bcc = [],
    subject = '',
    htmlBody = '',
    attachments = [],
    saveToSentItems = true
  } = {}) {
    const cfg = EmailService.getConfig();
    if (!cfg.enabled) {
      throw new EmailServiceError('Envío de correo deshabilitado (EMAIL_ENABLED=false).', {
        statusCode: 503,
        code: 'EMAIL_DISABLED'
      });
    }
    if (!cfg.hasSender) {
      throw new EmailServiceError(
        'Variable EMAIL_SENDER no configurada. Defina un buzón corporativo válido de Exchange Online en .env / App Service.',
        { statusCode: 503, code: 'EMAIL_MISSING_SENDER' }
      );
    }

    const toList = EmailService.parseRecipientList(to);
    const ccList = EmailService.parseRecipientList(cc);
    const bccList = EmailService.parseRecipientList(bcc);
    if (toList.length === 0) {
      throw new EmailServiceError('Debe especificar al menos un destinatario válido en "to".', {
        statusCode: 400,
        code: 'EMAIL_INVALID_RECIPIENT'
      });
    }

    const tokenInfo = await EmailService.getAccessToken();
    if (Array.isArray(tokenInfo.roles) && tokenInfo.roles.length > 0 && !tokenInfo.roles.includes('Mail.Send')) {
      throw new EmailServiceError(
        'La aplicación de Microsoft Entra ID no posee el permiso de aplicación "Mail.Send" (b633e1c5-b582-4048-a93e-9f11b44c7e96) con consentimiento de administrador.',
        {
          statusCode: 403,
          code: 'EMAIL_MISSING_MAIL_SEND_PERMISSION',
          details: { grantedRoles: tokenInfo.roles }
        }
      );
    }

    const graphAttachments = (Array.isArray(attachments) ? attachments : []).map((att) => {
      const contentBytes = Buffer.isBuffer(att.content)
        ? att.content.toString('base64')
        : Buffer.from(String(att.content || ''), 'utf8').toString('base64');
      return {
        '@odata.type': '#microsoft.graph.fileAttachment',
        name: String(att.name || 'adjunto.html'),
        contentType: String(att.contentType || 'text/html; charset=utf-8'),
        contentBytes
      };
    });

    const payload = {
      message: {
        subject: String(subject || '').trim() || 'Notificación Operativa — SIO LAATS Formatos SEC',
        body: {
          contentType: 'HTML',
          content: String(htmlBody || '')
        },
        toRecipients: toList.map(address => ({ emailAddress: { address } })),
        ...(ccList.length > 0
          ? { ccRecipients: ccList.map(address => ({ emailAddress: { address } })) }
          : {}),
        ...(bccList.length > 0
          ? { bccRecipients: bccList.map(address => ({ emailAddress: { address } })) }
          : {}),
        ...(graphAttachments.length > 0 ? { attachments: graphAttachments } : {})
      },
      saveToSentItems: Boolean(saveToSentItems)
    };

    const sendUrl = `${GRAPH_BASE_URL}/users/${encodeURIComponent(cfg.sender)}/sendMail`;
    const res = await EmailService._fetchWithTimeout(sendUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenInfo.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (res.status === 202 || res.ok) {
      return {
        sent: true,
        provider: cfg.provider,
        sender: cfg.sender,
        to: toList,
        cc: ccList,
        bcc: bccList,
        subject: payload.message.subject,
        attachmentsCount: graphAttachments.length,
        sentAt: new Date().toISOString()
      };
    }

    const errText = await res.text().catch(() => '');
    let errJson = null;
    try { errJson = errText ? JSON.parse(errText) : null; } catch (_) {}
    const graphMsg = errJson?.error?.message || errText || `HTTP ${res.status}`;
    const graphCode = errJson?.error?.code || 'GRAPH_SENDMAIL_ERROR';

    throw new EmailServiceError(`Microsoft Graph sendMail falló (${res.status} / ${graphCode}): ${graphMsg}`, {
      statusCode: res.status >= 400 && res.status < 600 ? res.status : 502,
      code: graphCode,
      graphStatus: res.status,
      details: errJson?.error || null
    });
  }

  /**
   * Construye el asunto/cuerpo solicitado, convierte el documento oficial .html a .pdf
   * y despacha el reporte de "Equipajes en mal estado y carga dañada" (amx-mecd) adjuntando el PDF.
   *
   * Nunca lanza excepción hacia el controlador: devuelve un resultado estructurado y deja traza en consola.
   */
  static async sendMecdReportEmail({
    vuelo = {},
    encabezadoId = null,
    fileName = '',
    htmlContent = '',
    vars = {},
    ccoNombre = '',
    agenteNombre = '',
    supervisorNombre = '',
    usuarioRegistro = ''
  } = {}) {
    const cfg = EmailService.getConfig();
    const aerolinea = String(vuelo?.operador || 'AEROMEXICO').trim();
    const noVuelo = String(vuelo?.novuelo || 'N/A').trim();
    const matricula = String(vuelo?.Matricula || 'PENDIENTE').trim();
    const correlativo = String(vuelo?.nocorrelativo || vuelo?.itinerarioId || 'N/A').trim();
    const fechaRaw = vuelo?.FechaItinerado
      ? String(vuelo.FechaItinerado instanceof Date ? vuelo.FechaItinerado.toISOString() : vuelo.FechaItinerado).trim().substring(0, 10)
      : new Date().toISOString().substring(0, 10);

    const safeHtmlFileName = String(fileName || `MECD_${noVuelo}_${fechaRaw}_${encabezadoId || 'DOC'}.html`).trim();
    const safePdfFileName = PdfGeneratorService.toPdfFileName(safeHtmlFileName);
    const subject = `Equipaje dañado en aeromexico vuelo ${noVuelo}`;

    const esc = EmailService.escapeHtml;
    const htmlBody = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"></head>
<body style="font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; background: #f8fafc; margin: 0; padding: 20px;">
  <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
    <div style="background: #0f2744; color: #ffffff; padding: 18px 24px;">
      <div style="font-size: 12px; letter-spacing: 0.8px; text-transform: uppercase; opacity: 0.85;">SIO LAATS · Seguridad Aeroportuaria (SEC)</div>
      <h2 style="margin: 6px 0 0; font-size: 18px; font-weight: 700;">${esc(subject)}</h2>
    </div>
    <div style="padding: 20px 24px; font-size: 14px; line-height: 1.55;">
      <p style="margin-top: 0;">Se adjunta el documento emitido en la operación del vuelo</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600; width: 38%;">Aerolínea / Cliente</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;">${esc(aerolinea)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600;">No. de Vuelo</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;"><strong>${esc(noVuelo)}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600;">Fecha de Operación</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;">${esc(fechaRaw)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600;">Matrícula Aeronave</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;">${esc(matricula)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600;">No. Correlativo / Registro ID</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;">#${esc(correlativo)} / ID #${esc(encabezadoId || 'N/A')}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600;">Representante CCO</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;">${esc(ccoNombre || 'N/A')}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600;">Agente de Seguridad LAATS</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;">${esc(agenteNombre || 'N/A')}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600;">Supervisor de Seguridad LAATS</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;">${esc(supervisorNombre || 'N/A')}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; background: #f1f5f9; font-weight: 600;">Archivo Adjunto (PDF)</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;"><code>${esc(safePdfFileName)}</code></td>
        </tr>
      </table>
      <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
        Correo generado automáticamente por SIO Formatos SEC (Usuario: ${esc(usuarioRegistro || 'Sistema')}). Por favor no responder a este buzón automático.
      </p>
    </div>
  </div>
</body>
</html>`;

    try {
      if (!htmlContent || !String(htmlContent).trim()) {
        return {
          sent: false,
          skipped: true,
          code: 'EMAIL_EMPTY_HTML',
          reason: 'No se generó contenido HTML oficial para convertir a PDF.',
          to: cfg.mecdTo,
          cc: cfg.mecdCc,
          bcc: cfg.mecdBcc,
          fileName: safePdfFileName
        };
      }

      const pdfResult = await PdfGeneratorService.convertHtmlToPdf({
        htmlContent,
        formatoId: 'amx-mecd',
        vars,
        fileName: safeHtmlFileName
      });

      const sendResult = await EmailService.sendMail({
        to: cfg.mecdTo,
        cc: cfg.mecdCc,
        bcc: cfg.mecdBcc,
        subject,
        htmlBody,
        attachments: [
          {
            name: pdfResult.fileName,
            contentType: 'application/pdf',
            content: pdfResult.buffer
          }
        ]
      });

      const ccLabel = sendResult.cc.length > 0 ? ` (CC: ${sendResult.cc.join(', ')})` : '';
      const bccLabel = sendResult.bcc.length > 0 ? ` (CCO: ${sendResult.bcc.join(', ')})` : '';
      console.log(
        `\x1b[32m✔ [EMAIL MECD OK]\x1b[0m Registro #${encabezadoId} (${noVuelo}) enviado desde ${cfg.sender} a ${sendResult.to.join(', ')}${ccLabel}${bccLabel} | PDF (${pdfResult.engine}, ${(pdfResult.sizeBytes / 1024).toFixed(1)} KB): ${pdfResult.fileName}`
      );

      return {
        ...sendResult,
        skipped: false,
        fileName: pdfResult.fileName,
        pdfEngine: pdfResult.engine,
        pdfSizeBytes: pdfResult.sizeBytes
      };
    } catch (err) {
      const code = err?.code || 'EMAIL_SEND_FAILED';
      console.error(
        `\x1b[33m⚠ [EMAIL MECD ERROR]\x1b[0m No se pudo enviar el correo para MECD #${encabezadoId} (${noVuelo}) [${code}]: ${err.message}`
      );
      return {
        sent: false,
        skipped: false,
        code,
        error: err.message,
        to: cfg.mecdTo,
        cc: cfg.mecdCc,
        bcc: cfg.mecdBcc,
        fileName: safePdfFileName
      };
    }
  }
}

EmailService.EmailServiceError = EmailServiceError;
module.exports = EmailService;
