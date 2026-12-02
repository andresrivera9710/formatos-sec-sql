/**
 * PdfGeneratorService - SIO LAATS Formatos SEC
 * Conversor profesional y universal de documentos HTML oficiales a PDF (Buffer).
 *
 * Estrategia dual resiliente (funciona tanto en Windows local como en Azure App Service Linux):
 *  1. Motor Primario (Chromium/Edge Headless): si existe un binario de Chrome/Edge/Chromium
 *     local o configurado vía CHROME_PATH, renderiza el .html oficial 100% pixel-perfect a PDF.
 *  2. Motor Universal Pure-JS (PDFKit): siempre disponible sin dependencias nativas ni librerías
 *     del SO (ideal para contenedores Linux de Azure App Service como sio.laats.net), generando
 *     un PDF vectorial A4 fiel 1:1 al formato oficial con logotipo y firmas digitales embebidas.
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const PDFDocument = require('pdfkit');

const HEADLESS_TIMEOUT_MS = 20000;
const BLANK_SIG_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

class PdfGeneratorService {
  /**
   * Convierte un nombre de archivo .html en su equivalente .pdf sanitizado.
   */
  static toPdfFileName(fileName = '') {
    const raw = String(fileName || 'documento.pdf').trim();
    if (/\.pdf$/i.test(raw)) return raw;
    if (/\.html?$/i.test(raw)) return raw.replace(/\.html?$/i, '.pdf');
    return `${raw}.pdf`;
  }

  /**
   * Localiza un binario de Chrome/Edge/Chromium disponible en el sistema (si existe).
   */
  static findChromiumExecutable() {
    const explicit = String(process.env.CHROME_PATH || process.env.CHROMIUM_PATH || '').trim();
    if (explicit && fs.existsSync(explicit)) {
      return explicit;
    }

    const candidates = process.platform === 'win32'
      ? [
          path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
          path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
          path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
          path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
          path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe')
        ]
      : [
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/google-chrome',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/microsoft-edge'
        ];

    for (const binPath of candidates) {
      if (binPath && fs.existsSync(binPath)) {
        return binPath;
      }
    }
    return null;
  }

  /**
   * Convierte HTML a PDF usando Chrome/Edge Headless en directorio temporal aislado.
   */
  static renderWithChromiumHeadless(htmlContent, chromePath) {
    return new Promise((resolve, reject) => {
      const uid = crypto.randomBytes(8).toString('hex');
      const workDir = path.join(os.tmpdir(), `sio-pdf-${uid}`);
      const htmlPath = path.join(workDir, 'documento.html');
      const pdfPath = path.join(workDir, 'documento.pdf');
      const userDataDir = path.join(workDir, 'profile');

      const cleanup = () => {
        try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (_) {}
      };

      try {
        fs.mkdirSync(workDir, { recursive: true });
        fs.writeFileSync(htmlPath, String(htmlContent || ''), 'utf8');
      } catch (err) {
        cleanup();
        return reject(err);
      }

      const fileUrl = `file://${htmlPath.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '/$1:')}`;
      const args = [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-extensions',
        '--no-pdf-header-footer',
        `--user-data-dir=${userDataDir}`,
        `--print-to-pdf=${pdfPath}`,
        fileUrl
      ];

      execFile(chromePath, args, { timeout: HEADLESS_TIMEOUT_MS, windowsHide: true }, (err) => {
        try {
          if (err) {
            cleanup();
            return reject(err);
          }
          if (!fs.existsSync(pdfPath)) {
            cleanup();
            return reject(new Error('Chromium Headless finalizó sin generar el archivo PDF.'));
          }
          const pdfBuffer = fs.readFileSync(pdfPath);
          cleanup();
          if (!pdfBuffer || pdfBuffer.length < 100 || pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
            return reject(new Error('El archivo generado por Chromium Headless no es un PDF válido.'));
          }
          return resolve(pdfBuffer);
        } catch (readErr) {
          cleanup();
          return reject(readErr);
        }
      });
    });
  }

  /**
   * Decodifica entidades HTML básicas a texto plano para PDFKit.
   */
  static decodeHtmlText(raw = '') {
    return String(raw || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Extrae filas de celdas <td> desde un bloque HTML de filas <tr>...</tr>.
   */
  static parseHtmlTableRows(rowsHtml = '') {
    const rows = [];
    const trMatches = String(rowsHtml || '').match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
    for (const tr of trMatches) {
      const cells = [];
      const tdMatches = tr.match(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi) || [];
      for (const td of tdMatches) {
        cells.push(PdfGeneratorService.decodeHtmlText(td));
      }
      if (cells.length > 0) rows.push(cells);
    }
    return rows;
  }

  /**
   * Decodifica un data URL de imagen (PNG/JPEG) a Buffer para incrustar en PDFKit.
   */
  static decodeImageDataUrl(dataUrl = '') {
    const raw = String(dataUrl || '').trim();
    if (!raw || raw === BLANK_SIG_IMG) return null;
    const m = raw.match(/^data:image\/(?:png|jpeg|jpg);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!m) return null;
    try {
      const buf = Buffer.from(m[1].replace(/\s+/g, ''), 'base64');
      return buf.length >= 40 ? buf : null;
    } catch (_) {
      return null;
    }
  }

  /**
   * Extrae el logotipo Aeroméxico desde el HTML renderizado o desde public/images/.
   */
  static resolveAeromexicoLogoBuffer(htmlContent = '') {
    const m = String(htmlContent || '').match(/src=["'](data:image\/(?:png|jpeg|jpg);base64,[^"']+)["']/i);
    if (m) {
      const buf = PdfGeneratorService.decodeImageDataUrl(m[1]);
      if (buf) return buf;
    }
    const candidates = [
      path.join(__dirname, '..', 'public', 'images', 'Logo_Aeromexico.jpg'),
      path.join(__dirname, '..', 'public', 'images', 'Logo_Aeromexico.jpeg'),
      path.join(__dirname, '..', 'public', 'images', 'Logo_Aeromexico.png')
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        try { return fs.readFileSync(p); } catch (_) {}
      }
    }
    return null;
  }

  /**
   * Genera un PDF vectorial A4 1:1 para el formato "Equipajes en mal estado y carga dañada" (amx-mecd)
   * usando PDFKit puro en memoria (cero dependencias nativas del sistema operativo).
   */
  static renderMecdPdfWithPdfKit({ htmlContent = '', vars = {} } = {}) {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margin: 32,
          info: {
            Title: 'EQUIPAJES EN MAL ESTADO — AEROMEXICO',
            Author: 'SIO LAATS Formatos SEC'
          }
        });

        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        const pageW = doc.page.width;
        const margin = 32;
        const contentW = pageW - margin * 2;
        let y = margin;

        // 1. Encabezado con Logotipo Aeroméxico
        const logoBuf = PdfGeneratorService.resolveAeromexicoLogoBuffer(htmlContent);
        if (logoBuf) {
          try {
            doc.image(logoBuf, margin, y, { fit: [180, 42] });
          } catch (_) {}
        }
        y += 46;

        // 2. Título Principal
        doc.font('Helvetica-Bold').fontSize(13).fillColor('#000000')
          .text('EQUIPAJES EN MAL ESTADO', margin, y, { width: contentW, align: 'center' });
        y += 20;

        const drawCell = (x, cy, w, h, text, opts = {}) => {
          const {
            fill = null,
            bold = false,
            fontSize = 8.5,
            align = 'center'
          } = opts;
          if (fill) {
            doc.save().fillColor(fill).rect(x, cy, w, h).fill().restore();
          }
          doc.lineWidth(0.7).strokeColor('#000000').rect(x, cy, w, h).stroke();
          doc.font(bold ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(fontSize)
            .fillColor('#000000')
            .text(String(text ?? ''), x + 4, cy + Math.max(2, (h - fontSize - 2) / 2), {
              width: Math.max(10, w - 8),
              height: h - 2,
              align,
              ellipsis: true
            });
        };

        const ensureSpace = (neededH) => {
          if (y + neededH > doc.page.height - margin) {
            doc.addPage();
            y = margin;
          }
        };

        // 3. Tabla 1: FECHA y VUELO
        const w15 = contentW * 0.15;
        const w35 = contentW * 0.35;
        drawCell(margin, y, w15, 18, 'FECHA', { fill: '#f0f0f0', bold: true, align: 'left' });
        drawCell(margin + w15, y, w35, 18, vars.Fecha || '', { bold: true });
        drawCell(margin + w15 + w35, y, w15, 18, 'VUELO', { fill: '#f0f0f0', bold: true, align: 'left' });
        drawCell(margin + w15 * 2 + w35, y, w35, 18, vars.NoVuelo || '', { bold: true });
        y += 18;

        // 4. Tabla 2: REVISIONES AVSEC
        drawCell(margin, y, contentW, 18, 'REVISIONES AVSEC', { fill: '#f0f0f0', bold: true, fontSize: 9.5 });
        y += 18;
        const w25 = contentW * 0.25;
        drawCell(margin, y, w25, 15, 'CONTROL', { fill: '#e0e0e0', bold: true, fontSize: 8 });
        drawCell(margin + w25, y, w25, 15, 'COLILLA', { fill: '#e0e0e0', bold: true, fontSize: 8 });
        drawCell(margin + w25 * 2, y, w25, 15, 'CONTROL', { fill: '#e0e0e0', bold: true, fontSize: 8 });
        drawCell(margin + w25 * 3, y, w25, 15, 'COLILLA', { fill: '#e0e0e0', bold: true, fontSize: 8 });
        y += 15;

        const revRows = PdfGeneratorService.parseHtmlTableRows(vars.TablaRevision || '');
        const revCount = Math.max(9, revRows.length);
        const rowH = 15;
        for (let i = 0; i < revCount; i++) {
          ensureSpace(rowH);
          const r = revRows[i] || ['', '', '', ''];
          drawCell(margin, y, w25, rowH, r[0] || '', { fontSize: 8 });
          drawCell(margin + w25, y, w25, rowH, r[1] || '', { fontSize: 8 });
          drawCell(margin + w25 * 2, y, w25, rowH, r[2] || '', { fontSize: 8 });
          drawCell(margin + w25 * 3, y, w25, rowH, r[3] || '', { fontSize: 8 });
          y += rowH;
        }

        // 5. Tabla 3: EQUIPAJE EN MAL ESTADO — MALETA CON FIRMA
        ensureSpace(34);
        drawCell(margin, y, contentW, 18, 'EQUIPAJE EN MAL ESTADO', { fill: '#f0f0f0', bold: true, fontSize: 9.5 });
        y += 18;
        drawCell(margin, y, contentW, 16, 'MALETA CON FIRMA (desde Mostrador)', { fill: '#f9f9f9', bold: true, fontSize: 8.5 });
        y += 16;

        const colWidths = [contentW * 0.30, contentW * 0.25, contentW * 0.20, contentW * 0.25];
        const colHeaders = ['PASAJERO', 'COLILLA', 'CONTROL', 'DESTINO'];
        let cx = margin;
        for (let c = 0; c < 4; c++) {
          drawCell(cx, y, colWidths[c], 15, colHeaders[c], { fill: '#e0e0e0', bold: true, fontSize: 8 });
          cx += colWidths[c];
        }
        y += 15;

        const cfRows = PdfGeneratorService.parseHtmlTableRows(vars.TablaConFirma || '');
        const cfCount = Math.max(12, cfRows.length);
        for (let i = 0; i < cfCount; i++) {
          ensureSpace(rowH);
          const r = cfRows[i] || ['', '', '', ''];
          cx = margin;
          for (let c = 0; c < 4; c++) {
            drawCell(cx, y, colWidths[c], rowH, r[c] || '', { fontSize: 8 });
            cx += colWidths[c];
          }
          y += rowH;
        }

        // 6. Tabla 4: DAÑADA EN TOBOGAN (Al bajar de Mostrador)
        ensureSpace(18 + rowH * 5);
        drawCell(margin, y, contentW, 18, 'DAÑADA EN TOBOGAN (Al bajar de Mostrador)', { fill: '#f0f0f0', bold: true, fontSize: 9.5 });
        y += 18;
        const sfRows = PdfGeneratorService.parseHtmlTableRows(vars.TablaSinFirma || '');
        const sfCount = Math.max(5, sfRows.length);
        for (let i = 0; i < sfCount; i++) {
          ensureSpace(rowH);
          const r = sfRows[i] || ['', '', '', ''];
          cx = margin;
          for (let c = 0; c < 4; c++) {
            drawCell(cx, y, colWidths[c], rowH, r[c] || '', { fontSize: 8 });
            cx += colWidths[c];
          }
          y += rowH;
        }

        // 7. Bloque de 3 Firmas Digitales (idéntico al HTML oficial)
        ensureSpace(155);
        y = Math.max(y + 14, doc.page.height - margin - 148);
        const halfW = contentW / 2;

        const drawSignatureBox = (boxX, boxY, boxW, imgDataUrl, name, title) => {
          const padX = 24;
          const innerW = boxW - padX * 2;
          const sigBuf = PdfGeneratorService.decodeImageDataUrl(imgDataUrl);
          if (sigBuf) {
            try {
              doc.image(sigBuf, boxX + padX + (innerW - 120) / 2, boxY, {
                fit: [120, 38],
                align: 'center',
                valign: 'bottom'
              });
            } catch (_) {}
          }
          const lineY = boxY + 41;
          doc.lineWidth(1).strokeColor('#000000')
            .moveTo(boxX + padX, lineY)
            .lineTo(boxX + boxW - padX, lineY)
            .stroke();
          doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000')
            .text(String(name || '').toUpperCase(), boxX + padX, lineY + 3, {
              width: innerW,
              align: 'center',
              ellipsis: true
            });
          doc.font('Helvetica').fontSize(7.5).fillColor('#333333')
            .text(title, boxX + padX, lineY + 14, {
              width: innerW,
              align: 'center'
            });
        };

        // Fila 1 de firmas: derecha -> AGENTE DE SECURITY, LAATS
        drawSignatureBox(margin + halfW, y, halfW, vars.FirmaAgente, vars.NombreAgente, 'AGENTE DE SECURITY, LAATS');
        // Fila 2 de firmas: izquierda -> FIRMA CCO, derecha -> SUPERVISOR SECURITY LAATS
        const yRow2 = y + 72;
        drawSignatureBox(margin, yRow2, halfW, vars.FirmaCCO, vars.NombreCCO, 'FIRMA CCO');
        drawSignatureBox(margin + halfW, yRow2, halfW, vars.FirmaSupervisor, vars.NombreSupervisor, 'SUPERVISOR SECURITY LAATS');

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Fallback genérico PDFKit para cualquier otro documento HTML.
   */
  static renderGenericHtmlWithPdfKit(htmlContent = '', title = 'Documento Oficial SIO LAATS') {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ size: 'A4', margin: 40 });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        doc.font('Helvetica-Bold').fontSize(14).text(title, { align: 'center' });
        doc.moveDown();
        const plain = PdfGeneratorService.decodeHtmlText(
          String(htmlContent || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ')
        );
        doc.font('Helvetica').fontSize(10).text(plain || 'Documento emitido por SIO LAATS Formatos SEC.');
        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Convierte el HTML oficial a PDF (Buffer) utilizando Chromium Headless si está disponible
   * o el motor vectorial puro PDFKit (garantizado en Azure App Service Linux).
   */
  static async convertHtmlToPdf({
    htmlContent = '',
    formatoId = '',
    vars = {},
    fileName = 'documento.html',
    preferHeadless = true
  } = {}) {
    const pdfFileName = PdfGeneratorService.toPdfFileName(fileName);
    const forcePdfKit = String(process.env.PDF_ENGINE || '').trim().toLowerCase() === 'pdfkit';

    if (preferHeadless && !forcePdfKit) {
      const chromePath = PdfGeneratorService.findChromiumExecutable();
      if (chromePath) {
        try {
          const buffer = await PdfGeneratorService.renderWithChromiumHeadless(htmlContent, chromePath);
          return {
            buffer,
            fileName: pdfFileName,
            engine: 'chromium-headless',
            sizeBytes: buffer.length
          };
        } catch (err) {
          console.warn(`[PDF GENERATOR WARN] Chromium Headless falló (${err.message}); aplicando respaldo PDFKit.`);
        }
      }
    }

    const buffer = String(formatoId || '').toLowerCase() === 'amx-mecd'
      ? await PdfGeneratorService.renderMecdPdfWithPdfKit({ htmlContent, vars })
      : await PdfGeneratorService.renderGenericHtmlWithPdfKit(htmlContent, pdfFileName);

    return {
      buffer,
      fileName: pdfFileName,
      engine: 'pdfkit',
      sizeBytes: buffer.length
    };
  }
}

module.exports = PdfGeneratorService;
