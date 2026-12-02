/**
 * EmailController - SIO LAATS Formatos SEC
 * Endpoints diagnósticos para verificar configuración y permisos de Microsoft Graph Mail.Send.
 */

'use strict';

const EmailService = require('../services/EmailService');
const { EmailServiceError } = EmailService;

function handleEmailError(res, err, contextLabel) {
  console.error(`[${contextLabel}]`, err);
  const isKnown = err instanceof EmailServiceError || err?.name === 'EmailServiceError';
  const statusCode = isKnown && Number.isInteger(err.statusCode) ? err.statusCode : 500;
  const isProduction = process.env.NODE_ENV === 'production';

  return res.status(statusCode).json({
    success: false,
    code: err?.code || 'EMAIL_ERROR',
    message: isKnown || !isProduction
      ? err.message
      : 'Error al verificar el servicio de correo electrónico.',
    ...(isProduction || !err?.details ? {} : { details: err.details })
  });
}

class EmailController {
  static async apiStatus(_req, res) {
    try {
      return res.json({
        success: true,
        email: EmailService.getPublicStatus()
      });
    } catch (err) {
      return handleEmailError(res, err, 'EMAIL STATUS ERROR');
    }
  }

  static async apiTestConnection(_req, res) {
    try {
      const result = await EmailService.testConnection();
      return res.json({
        success: true,
        message: result.readyToSend
          ? 'Servicio de correo Microsoft Graph listo para enviar correos.'
          : 'Conexión a Entra ID verificada, pero falta configuración o permiso Mail.Send.',
        data: result
      });
    } catch (err) {
      return handleEmailError(res, err, 'EMAIL TEST ERROR');
    }
  }
}

module.exports = EmailController;
