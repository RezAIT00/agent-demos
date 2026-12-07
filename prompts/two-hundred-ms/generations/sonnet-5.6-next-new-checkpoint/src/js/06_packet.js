// ------------------------------------------------------------------ the real request, encrypted
// A like as an HTTPS request, sealed as one TLS 1.3 application-data record with AES-128-GCM.
// Key, IV and sequence number are fixed so the film is deterministic.
const PACKET = (() => {
  const hex = (s) => Uint8Array.from(s.match(/../g).map((h) => parseInt(h, 16)));
  const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  const body = '{"post":"7c21e9a04b","liked":true}';
  const request =
    'POST /v1/posts/7c21e9a04b/like HTTP/1.1\r\n' +
    'Host: api.social.example\r\n' +
    'Authorization: Bearer 9f2c4e61b0a84d57a1e3\r\n' +
    'Content-Type: application/json\r\n' +
    'Content-Length: ' + body.length + '\r\n' +
    '\r\n' + body;
  const key = hex('6a1f3c8e2b9d4705e8c1a94f0d72b536');
  const iv = hex('c4d9e0715a2f8b6c3e90a1d2');
  const seq = 7;

  // --- AES-128 block cipher ---
  const SBOX = new Uint8Array(256);
  {
    let p = 1, q = 1;
    do {
      p = p ^ (p << 1) ^ (p & 0x80 ? 0x1b : 0); p &= 0xff;
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff; if (q & 0x80) q ^= 0x09;
      const x = q ^ ((q << 1) | (q >> 7)) ^ ((q << 2) | (q >> 6)) ^ ((q << 3) | (q >> 5)) ^ ((q << 4) | (q >> 4));
      SBOX[p] = (x ^ 0x63) & 0xff;
    } while (p !== 1);
    SBOX[0] = 0x63;
  }
  const xt = (a) => ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff;
  const expand = (k) => {
    const w = new Uint8Array(176); w.set(k);
    let rcon = 1;
    for (let i = 16; i < 176; i += 4) {
      let t = [w[i - 4], w[i - 3], w[i - 2], w[i - 1]];
      if (i % 16 === 0) { t = [SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]]; rcon = xt(rcon); }
      for (let j = 0; j < 4; j++) w[i + j] = w[i - 16 + j] ^ t[j];
    }
    return w;
  };
  const rk = expand(key);
  const roundStates = []; // first block's state after each round, drawn inside the chip
  const encBlock = (input, record) => {
    const s = new Uint8Array(16);
    for (let i = 0; i < 16; i++) s[i] = input[i] ^ rk[i];
    for (let round = 1; round <= 10; round++) {
      for (let i = 0; i < 16; i++) s[i] = SBOX[s[i]];
      const t = s.slice();
      for (let r = 1; r < 4; r++) for (let c = 0; c < 4; c++) s[r + 4 * c] = t[r + 4 * ((c + r) % 4)];
      if (round < 10) for (let c = 0; c < 4; c++) {
        const a0 = s[4 * c], a1 = s[4 * c + 1], a2 = s[4 * c + 2], a3 = s[4 * c + 3];
        s[4 * c] = xt(a0) ^ xt(a1) ^ a1 ^ a2 ^ a3;
        s[4 * c + 1] = a0 ^ xt(a1) ^ xt(a2) ^ a2 ^ a3;
        s[4 * c + 2] = a0 ^ a1 ^ xt(a2) ^ xt(a3) ^ a3;
        s[4 * c + 3] = xt(a0) ^ a0 ^ a1 ^ a2 ^ xt(a3);
      }
      for (let i = 0; i < 16; i++) s[i] ^= rk[16 * round + i];
      if (record) record.push(s.slice());
    }
    return s;
  };

  // --- GCM ---
  const H = encBlock(new Uint8Array(16));
  const toBig = (b) => b.reduce((n, x) => (n << 8n) | BigInt(x), 0n);
  const Hb = toBig(H);
  const gmul = (x, y) => {
    let z = 0n, v = y;
    const R = 0xe1n << 120n;
    for (let i = 127n; i >= 0n; i--) {
      if ((x >> i) & 1n) z ^= v;
      v = v & 1n ? (v >> 1n) ^ R : v >> 1n;
    }
    return z;
  };
  const ghash = (aad, ct) => {
    let y = 0n;
    const feed = (data) => {
      for (let i = 0; i < data.length; i += 16) {
        const blk = new Uint8Array(16); blk.set(data.subarray(i, i + 16));
        y = gmul(y ^ toBig(blk), Hb);
      }
    };
    feed(aad); feed(ct);
    y = gmul(y ^ ((BigInt(aad.length * 8) << 64n) | BigInt(ct.length * 8)), Hb);
    return y;
  };
  const seal = (nonce, plain, aad) => {
    const counter = new Uint8Array(16); counter.set(nonce); counter[15] = 1;
    const tagMask = encBlock(counter);
    const ct = new Uint8Array(plain.length);
    for (let off = 0, c = 2; off < plain.length; off += 16, c++) {
      const cb = counter.slice(); cb[12] = (c >>> 24) & 255; cb[13] = (c >>> 16) & 255; cb[14] = (c >>> 8) & 255; cb[15] = c & 255;
      const ks = encBlock(cb, off === 0 ? roundStates : null);
      for (let i = 0; i < 16 && off + i < plain.length; i++) ct[off + i] = plain[off + i] ^ ks[i];
    }
    const g = ghash(aad, ct);
    const tag = new Uint8Array(16);
    for (let i = 0; i < 16; i++) tag[i] = Number((g >> BigInt(120 - 8 * i)) & 0xffn) ^ tagMask[i];
    return { ct, tag };
  };

  // TLS 1.3 record: inner plaintext = content || type(0x17); AAD = record header; nonce = iv XOR seq
  const enc = new TextEncoder();
  const content = enc.encode(request);
  const inner = new Uint8Array(content.length + 1); inner.set(content); inner[content.length] = 0x17;
  const len = inner.length + 16;
  const header = Uint8Array.of(0x17, 0x03, 0x03, len >> 8, len & 255);
  const nonce = iv.slice();
  for (let i = 0; i < 8; i++) nonce[11 - i] ^= Number((BigInt(seq) >> BigInt(8 * i)) & 0xffn);
  const { ct, tag } = seal(nonce, inner, header);
  const record = new Uint8Array(5 + ct.length + 16);
  record.set(header); record.set(ct, 5); record.set(tag, 5 + ct.length);

  // The like count as stored: 32-bit big-endian, before and after
  return {
    request, key, iv, seq, nonce, header, inner, ciphertext: ct, tag, record, roundStates,
    countBefore: 41999, countAfter: 42000,
    hex: { key: toHex(key), iv: toHex(iv), nonce: toHex(nonce), header: toHex(header), ciphertext: toHex(ct), tag: toHex(tag), record: toHex(record) },
  };
})();
