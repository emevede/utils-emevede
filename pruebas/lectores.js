// Dos lectores de QR independientes: jsQR (JavaScript) y ZXing-C++ (WebAssembly).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import jsQR from 'jsqr';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';

const wasm = readFileSync(createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm'));
prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) } });

/** Pinta la matriz como la vería una cámara: margen de 4 módulos y varios píxeles por módulo. */
export function pintar(m, px = 6) {
  const lado = (m.length + 8) * px, data = new Uint8ClampedArray(lado * lado * 4).fill(255);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    if (m[Math.floor(y / px) - 4]?.[Math.floor(x / px) - 4]) data.set([0, 0, 0], (y * lado + x) * 4);
  }
  return { data, width: lado, height: lado, colorSpace: 'srgb' };
}

export async function leerConLosDos(imagen) {
  const a = jsQR(imagen.data, imagen.width, imagen.height);
  const [b] = await readBarcodes(imagen, { formats: ['QRCode'] });
  return { jsqr: a && new TextDecoder().decode(new Uint8Array(a.binaryData)), jsqrTexto: a?.data ?? null, zxing: b?.text ?? null };
}
