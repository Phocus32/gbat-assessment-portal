"use strict";

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function png(size) {
  const w = size;
  const h = size;
  const raw = Buffer.alloc((w + 1) * h);
  const bg = [20, 84, 62, 255]; // #14543e
  const fg = [236, 253, 245, 255];
  const accent = [52, 211, 153, 255];
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = y * (w + 1) + 1 + x * 4;
      const nx = x / w;
      const ny = y / h;
      const cx = nx - 0.5;
      const cy = ny - 0.5;
      const d = Math.sqrt(cx * cx + cy * cy);
      let c = bg;
      // rounded square-ish glow
      if (d < 0.46) c = bg;
      // book/connection mark
      const inCircle = d < 0.28;
      const inRing = d > 0.22 && d < 0.28;
      const bar1 = Math.abs(nx - 0.38) < 0.045 && ny > 0.34 && ny < 0.66;
      const bar2 = Math.abs(nx - 0.5) < 0.045 && ny > 0.30 && ny < 0.70;
      const bar3 = Math.abs(nx - 0.62) < 0.045 && ny > 0.34 && ny < 0.66;
      const arc = ny > 0.58 && ny < 0.66 && nx > 0.33 && nx < 0.67;
      if (inCircle) c = [16, 72, 53, 255];
      if (inRing || bar1 || bar2 || bar3 || arc) c = fg;
      if (d > 0.18 && d < 0.21 && nx > 0.56 && ny < 0.44) c = accent;
      raw[i] = c[0];
      raw[i + 1] = c[1];
      raw[i + 2] = c[2];
      raw[i + 3] = c[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

for (const size of [192, 512]) {
  const out = path.join(__dirname, "..", "public", `icon-${size}.png`);
  fs.writeFileSync(out, png(size));
  console.log("wrote", out);
}
