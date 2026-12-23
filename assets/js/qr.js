/* ==========================================================================
   FSDAQR — small, dependency-free QR Code generator (Model 2, Byte mode,
   Error Correction Level L, versions 1–6, mask 0). No CDN needed: works offline
   and inside sandboxed previews.
   ========================================================================== */
(function (root) {
  'use strict';

  // version -> [data codewords, EC codewords per block, number of blocks]
  const TABLE = {
    1: [19, 7, 1],
    2: [34, 10, 1],
    3: [55, 15, 1],
    4: [80, 20, 1],
    5: [108, 26, 1],
    6: [136, 18, 2]
  };
  const ALIGNMENT = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34]
  };

  // GF(256) with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, degree) {
    const gen = rsGenerator(degree);
    const result = data.concat(new Array(degree).fill(0));
    for (let i = 0; i < data.length; i++) {
      const factor = result[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j++) {
          result[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return result.slice(data.length);
  }

  function encodeMatrix(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text || '')));
    let version = 0;
    for (let v = 1; v <= 6; v++) {
      // 4-bit mode + 8-bit character count = 12 bits
      if (bytes.length <= TABLE[v][0] - 2) { version = v; break; }
    }
    if (!version) throw new Error('QR text too long (max ~130 bytes)');
    const [dataCap, ecLen, numBlocks] = TABLE[version];

    const bits = [];
    const push = (value, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    };
    push(0b0100, 4);            // Byte mode
    push(bytes.length, 8);      // Character count (versions 1-9)
    bytes.forEach(b => push(b, 8));
    push(0, Math.min(4, dataCap * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      data.push(byte);
    }
    let pad = 0xEC;
    while (data.length < dataCap) {
      data.push(pad);
      pad = pad === 0xEC ? 0x11 : 0xEC;
    }

    // Split into blocks + Reed-Solomon EC + interleave
    const numShort = numBlocks - (dataCap % numBlocks);
    const shortLen = Math.floor(dataCap / numBlocks);
    const blocks = [];
    let offset = 0;
    for (let i = 0; i < numBlocks; i++) {
      const len = shortLen + (i < numShort ? 0 : 1);
      const part = data.slice(offset, offset + len);
      offset += len;
      blocks.push({ data: part, ec: rsRemainder(part, ecLen) });
    }
    const codewords = [];
    const maxData = shortLen + (numShort < numBlocks ? 1 : 0);
    for (let i = 0; i < maxData; i++) {
      for (const b of blocks) if (i < b.data.length) codewords.push(b.data[i]);
    }
    for (let i = 0; i < ecLen; i++) {
      for (const b of blocks) codewords.push(b.ec[i]);
    }

    // Build function-module map
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));
    const setFunc = (x, y, dark) => {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      modules[y][x] = !!dark;
      isFunc[y][x] = true;
    };
    const drawFinder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunc(cx + dx, cy + dy, dist !== 2 && dist !== 4);
        }
      }
    };
    drawFinder(3, 3);
    drawFinder(size - 4, 3);
    drawFinder(3, size - 4);

    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setFunc(i, 6, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(6, i, i % 2 === 0);
    }

    const centers = ALIGNMENT[version];
    for (const cy of centers) {
      for (const cx of centers) {
        if ((cx <= 8 && cy <= 8) || (cx >= size - 9 && cy <= 8) || (cx <= 8 && cy >= size - 9)) continue;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            setFunc(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
          }
        }
      }
    }

    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setFunc(i, 8, false);
      if (!isFunc[i][8]) setFunc(8, i, false);
    }
    for (let i = size - 8; i < size; i++) {
      if (!isFunc[8][i]) setFunc(i, 8, false);
      if (!isFunc[i][8]) setFunc(8, i, false);
    }

    // Place codewords, zig-zag from bottom-right
    let bitIndex = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const y = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          if (!isFunc[y][x]) {
            let dark = false;
            if (bitIndex < codewords.length * 8) {
              dark = ((codewords[bitIndex >> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
            }
            bitIndex++;
            if ((x + y) % 2 === 0) dark = !dark; // mask 0
            modules[y][x] = dark;
          }
        }
      }
      upward = !upward;
    }

    // Format information (EC level L = 01, mask = 0)
    const dataFmt = (1 << 3) | 0;
    let rem = dataFmt;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const fmt = ((dataFmt << 10) | rem) ^ 0x5412;
    const bit = i => ((fmt >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) setFunc(8, i, bit(i));
    setFunc(8, 7, bit(6));
    setFunc(8, 8, bit(7));
    setFunc(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setFunc(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setFunc(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setFunc(8, size - 15 + i, bit(i));
    setFunc(8, size - 8, true);

    return { size, modules };
  }

  function svg(text, opts) {
    const o = Object.assign({ size: 180, dark: '#0f2320', light: '#ffffff', margin: 2 }, opts || {});
    const qr = encodeMatrix(text);
    const total = qr.size + o.margin * 2;
    let path = '';
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        if (qr.modules[y][x]) path += `M${x + o.margin},${y + o.margin}h1v1h-1z`;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${o.size}" height="${o.size}" shape-rendering="crispEdges" role="img" aria-label="QR code for ${String(text).replace(/[&<>"]/g, '')}">
  <rect width="${total}" height="${total}" fill="${o.light}"/>
  <path d="${path}" fill="${o.dark}"/>
</svg>`;
  }

  root.FSDAQR = { matrix: encodeMatrix, svg };
})(typeof window !== 'undefined' ? window : globalThis);
