// Generates the placeholder PWA icons (original, simple geometry) without
// external dependencies: a dark square with a diagonal pencil stroke.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0x16, 0x16, 0x1a];
const BODY = [0xf2, 0xc1, 0x4e];
const TIP = [0xec, 0xec, 0xf1];

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function pixel(x, y, size) {
  // Distance from the diagonal running bottom-left -> top-right.
  const u = x / size;
  const v = y / size;
  const along = (u + (1 - v)) / 2; // 0 at bottom-left, 1 at top-right
  const across = Math.abs(u - (1 - v)) / Math.SQRT2;
  const half = 0.07;
  if (along < 0.18 || along > 0.82) return BG;
  if (along < 0.3) {
    // Tapered tip at bottom-left.
    const w = half * ((along - 0.18) / 0.12);
    return across <= w ? TIP : BG;
  }
  return across <= half ? BODY : BG;
}

function png(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  let o = 0;
  for (let y = 0; y < size; y++) {
    raw[o++] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x, y, size);
      raw[o++] = r;
      raw[o++] = g;
      raw[o++] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [192, 512]) {
  writeFileSync(`public/pwa-${size}x${size}.png`, png(size));
}
console.log('Icons written to public/');
