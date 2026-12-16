import { mkdir, cp } from 'node:fs/promises';
const root = 'public/leitor';
await mkdir(root, { recursive: true });
for (const [path, name] of [
  ['pdfjs-dist/legacy/build/pdf.min.mjs', 'pdf.mjs'],
  ['pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf.worker.mjs'],
  ['pdfjs-dist/standard_fonts', 'standard_fonts'],
  ['pdfjs-dist/wasm', 'wasm'],
  ['pdfjs-dist/LICENSE', 'pdf-license.txt'],
  ['tesseract.js/dist/tesseract.esm.min.js', 'ocr.js'],
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['tesseract.js/dist/worker.min.js.LICENSE.txt', 'worker.min.js.LICENSE.txt'],
  ['tesseract.js/LICENSE.md', 'ocr-license.txt'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'motor.wasm.js'],
  ['tesseract.js-core/LICENSE', 'motor-license.txt'],
  ['@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz', 'por.traineddata.gz'],
])
  await cp('node_modules/' + path, root + '/' + name, { recursive: true });
