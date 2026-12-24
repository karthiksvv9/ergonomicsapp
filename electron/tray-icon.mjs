import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function setPixel(rgba, size, x, y, alpha, r = 0, g = 0, b = 0) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= size || iy >= size) return;
  const idx = (iy * size + ix) * 4;
  const a = Math.max(0, Math.min(255, Math.round(alpha * 255)));
  if (a > rgba[idx + 3]) {
    rgba[idx] = r;
    rgba[idx + 1] = g;
    rgba[idx + 2] = b;
    rgba[idx + 3] = a;
  }
}

/**
 * Generates a crisp 36x36 (@2x for 18x18 Retina macOS menu bar) monochrome person-posture icon PNG.
 */
export function createTrayIconPngBuffer(size = 36) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      // Head circle centered at (cx, size * 0.29)
      const headDx = x - cx;
      const headDy = y - size * 0.28;
      const headDist = Math.hypot(headDx, headDy);
      const headR = size * 0.135;
      if (headDist <= headR + 0.8) {
        const alpha = Math.max(0, Math.min(1, headR + 0.8 - headDist));
        setPixel(rgba, size, x, y, alpha);
      }

      // Shoulders / upright arc centered at (cx, size * 0.82)
      const arcDx = (x - cx) / 1.05;
      const arcDy = y - size * 0.80;
      const arcDist = Math.hypot(arcDx, arcDy);
      const outerR = size * 0.34;
      const innerR = size * 0.21;
      if (y <= size * 0.82 && arcDist <= outerR + 0.8 && arcDist >= innerR - 0.8) {
        const edgeOuter = Math.max(0, Math.min(1, outerR + 0.8 - arcDist));
        const edgeInner = Math.max(0, Math.min(1, arcDist - (innerR - 0.8)));
        const yFade = y > size * 0.78 ? Math.max(0, (size * 0.82 - y) / (size * 0.04)) : 1;
        setPixel(rgba, size, x, y, Math.min(edgeOuter, edgeInner, yFade));
      }
    }
  }

  return encodeRgbaPng(size, size, rgba);
}
