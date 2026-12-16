import { maxPDF, maxPages, maxChars } from '../shared/condominio';
import type { Worker as ReaderWorker } from 'tesseract.js';
export async function readPDF(file: File, progress: (msg: string) => void) {
  if (!file?.name.toLowerCase().endsWith('.pdf') || file.size < 6 || file.size > maxPDF)
    throw new Error('Escolha um PDF de até 10 MB.');
  if ((await file.slice(0, 5).text()) !== '%PDF-') throw new Error('O arquivo não é um PDF válido.');
  const root = location.origin + '/leitor/';
  const load = (path: string) => import(/* @vite-ignore */ root + path);
  progress('Abrindo o documento…');
  const pdf: typeof import('pdfjs-dist') = await load('pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = root + 'pdf.worker.mjs';
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    standardFontDataUrl: root + 'standard_fonts/',
    wasmUrl: root + 'wasm/',
    maxImageSize: 25000000,
  });
  let worker: ReaderWorker | undefined,
    scanned = false,
    total = 0;
  const pages: string[] = [];
  try {
    const doc = await task.promise;
    if (doc.numPages > maxPages) throw new Error('Divida o arquivo em partes de até 150 páginas.');
    for (let i = 1; i <= doc.numPages; i++) {
      progress('Lendo página ' + i + ' de ' + doc.numPages + '…');
      const page = await doc.getPage(i);
      const data = await page.getTextContent();
      const raw = data.items
        .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
        .join('');
      let text = raw
        .replace(/-\s*\n\s*/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (text.length < 32) {
        progress('Reconhecendo texto na página ' + i + ' de ' + doc.numPages + '…');
        if (!worker) {
          const engine = (await load('ocr.js')).default as typeof import('tesseract.js');
          worker = await engine.createWorker('por', engine.OEM.LSTM_ONLY, {
            workerPath: root + 'worker.min.js',
            workerBlobURL: false,
            corePath: root + 'motor.wasm.js',
            langPath: root.slice(0, -1),
            cacheMethod: 'none',
            gzip: true,
          });
        }
        const viewport1 = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: Math.min(3, 1900 / Math.max(viewport1.height, viewport1.width)),
        });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const output = await worker.recognize(canvas);
        canvas.width = 0;
        canvas.height = 0;
        const ocr = output.data.text.replace(/\s+/g, ' ').trim();
        if (ocr.length > text.length && output.data.confidence >= 40) text = ocr;
        scanned = true;
      }
      page.cleanup();
      text = text.replace(/\0/g, '').trim();
      if (text.length < 6) text = '';
      pages.push(text);
      total += text.length;
      if (total > maxChars)
        throw new Error('Este arquivo ultrapassa 400 mil caracteres. Divida o PDF em partes menores.');
    }
    if (!total)
      throw new Error(
        'Nenhuma página legível. Tente uma cópia com texto selecionável ou uma digitalização mais nítida.',
      );
    return { pages, scanned };
  } catch (e) {
    if (e instanceof Error && e.name === 'PasswordException')
      throw new Error('Use uma cópia do contrato sem senha.');
    if (e instanceof Error && e.name === 'InvalidPDFException')
      throw new Error('Não foi possível ler o PDF. Confira o arquivo.');
    throw e;
  } finally {
    await worker?.terminate();
    await task.destroy();
  }
}
