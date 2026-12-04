/* Encoder QR minimal (mode byte, koreksi error M, versi 1–40). Tanpa dependensi.
   Dipakai untuk menampilkan kode QRIS di jendela pembayaran. */
(function (root) {
  'use strict';
  var ECC = [-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28];
  var BLK = [-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49];

  function rawModules(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
    return r;
  }
  function dataCodewords(v) { return Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v]; }

  function mul(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }
  function divisor(d) {
    var r = []; for (var i = 0; i < d - 1; i++) r.push(0); r.push(1);
    var root = 1;
    for (i = 0; i < d; i++) { for (var j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 2); }
    return r;
  }
  function remainder(data, div) {
    var r = div.map(function () { return 0; });
    data.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= mul(c, f); }); });
    return r;
  }
  function utf8(s) {
    var out = [], e = unescape(encodeURIComponent(s));
    for (var i = 0; i < e.length; i++) out.push(e.charCodeAt(i));
    return out;
  }
  function bit(x, i) { return ((x >>> i) & 1) !== 0; }

  function encode(text) {
    var bytes = utf8(text), ver, cap;
    for (ver = 1; ver <= 40; ver++) {
      cap = dataCodewords(ver) * 8;
      if (4 + (ver <= 9 ? 8 : 16) + bytes.length * 8 <= cap) break;
    }
    if (ver > 40) throw new Error('Data terlalu panjang untuk QR');

    // bit data
    var bits = [];
    function push(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(4, 4); push(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(function (b) { push(b, 8); });
    push(0, Math.min(4, cap - bits.length));
    while (bits.length % 8) bits.push(0);
    for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) push(pad, 8);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; data.push(b); }

    // blok + ECC + interleave
    var nb = BLK[ver], eb = ECC[ver], raw = Math.floor(rawModules(ver) / 8);
    var shortBlocks = nb - raw % nb, shortLen = Math.floor(raw / nb);
    var div = divisor(eb), blocks = [], off = 0;
    for (i = 0; i < nb; i++) {
      var len = shortLen - eb + (i < shortBlocks ? 0 : 1);
      var d = data.slice(off, off + len); off += len;
      var ec = remainder(d, div);
      if (i < shortBlocks) d.push(0);
      blocks.push(d.concat(ec));
    }
    var all = [];
    for (i = 0; i < blocks[0].length; i++) blocks.forEach(function (bl, j) { if (i !== shortLen - eb || j >= shortBlocks) all.push(bl[i]); });

    // matriks
    var size = ver * 4 + 17, mod = [], fn = [];
    for (i = 0; i < size; i++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function setFn(x, y, v) { mod[y][x] = v; fn[y][x] = true; }
    for (i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
    function finder(x, y) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) setFn(xx, yy, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var pos = [];
    if (ver > 1) {
      var n = Math.floor(ver / 7) + 2, step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
      pos = [6]; for (var p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
    }
    for (i = 0; i < pos.length; i++) for (var j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setFn(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    function formatBits(mask) {
      var d = (0 << 3) | mask, r = d;                       // ECC M = 0
      for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var bt = ((d << 10) | r) ^ 0x5412;
      for (q = 0; q <= 5; q++) setFn(8, q, bit(bt, q));
      setFn(8, 7, bit(bt, 6)); setFn(8, 8, bit(bt, 7)); setFn(7, 8, bit(bt, 8));
      for (q = 9; q < 15; q++) setFn(14 - q, 8, bit(bt, q));
      for (q = 0; q < 8; q++) setFn(size - 1 - q, 8, bit(bt, q));
      for (q = 8; q < 15; q++) setFn(8, size - 15 + q, bit(bt, q));
      setFn(8, size - 8, true);
    }
    formatBits(0);
    if (ver >= 7) {
      var rm = ver; for (i = 0; i < 12; i++) rm = (rm << 1) ^ ((rm >>> 11) * 0x1F25);
      var vb = (ver << 12) | rm;
      for (i = 0; i < 18; i++) { var c = bit(vb, i), a = size - 11 + i % 3, bb = Math.floor(i / 3); setFn(a, bb, c); setFn(bb, a, c); }
    }
    // isi data zigzag
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
        var x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!fn[y][x] && idx < all.length * 8) { mod[y][x] = bit(all[idx >>> 3], 7 - (idx & 7)); idx++; }
      }
    }
    function mask(m) {
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
        var inv;
        switch (m) {
          case 0: inv = (x + y) % 2 === 0; break;
          case 1: inv = y % 2 === 0; break;
          case 2: inv = x % 3 === 0; break;
          case 3: inv = (x + y) % 3 === 0; break;
          case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
          case 5: inv = x * y % 2 + x * y % 3 === 0; break;
          case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break;
          default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0;
        }
        if (!fn[y][x] && inv) mod[y][x] = !mod[y][x];
      }
    }
    function hist(run, h) { if (h[0] === 0) run += size; h.pop(); h.unshift(run); }
    function pats(h) {
      var n = h[1], core = n > 0 && h[2] === n && h[3] === n * 3 && h[4] === n && h[5] === n;
      return (core && h[0] >= n * 4 && h[6] >= n ? 1 : 0) + (core && h[6] >= n * 4 && h[0] >= n ? 1 : 0);
    }
    function line(get) {
      var res = 0;
      for (var a = 0; a < size; a++) {
        var color = false, run = 0, h = [0, 0, 0, 0, 0, 0, 0];
        for (var b = 0; b < size; b++) {
          if (get(a, b) === color) { run++; if (run === 5) res += 3; else if (run > 5) res++; }
          else { hist(run, h); if (!color) res += pats(h) * 40; color = get(a, b); run = 1; }
        }
        if (color) { hist(run, h); run = 0; }
        run += size; hist(run, h); res += pats(h) * 40;
      }
      return res;
    }
    function penalty() {
      var res = line(function (a, b) { return mod[a][b]; }) + line(function (a, b) { return mod[b][a]; });
      for (var y = 0; y < size - 1; y++) for (var x = 0; x < size - 1; x++) {
        var c = mod[y][x]; if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) res += 3;
      }
      var dark = 0; mod.forEach(function (r) { r.forEach(function (v) { if (v) dark++; }); });
      var total = size * size; res += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
      return res;
    }
    var best = 0, bestP = Infinity;
    for (var m = 0; m < 8; m++) {
      mask(m); formatBits(m); var pen = penalty(); if (pen < bestP) { bestP = pen; best = m; } mask(m);
    }
    mask(best); formatBits(best);
    return mod;
  }

  function svg(text, border) {
    var m = encode(text), n = m.length, b = border == null ? 2 : border, d = '';
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (!m[y][x]) continue;
        var s = x; while (x + 1 < n && m[y][x + 1]) x++;
        d += 'M' + (s + b) + ' ' + (y + b) + 'h' + (x - s + 1) + 'v1h-' + (x - s + 1) + 'z';
      }
    }
    var t = n + b * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" shape-rendering="crispEdges" role="img" aria-label="Kode QRIS"><rect width="' + t + '" height="' + t + '" fill="#fff"/><path d="' + d + '" fill="#0b0b0b"/></svg>';
  }

  var api = { matrix: encode, svg: svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QR = api;
})(this);
