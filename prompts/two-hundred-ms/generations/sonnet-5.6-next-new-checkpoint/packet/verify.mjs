// Decrypts tls_record.hex with key_iv.json using Node's built-in AES-GCM:  node verify.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
const here = new URL('.', import.meta.url);
const k = JSON.parse(fs.readFileSync(new URL('key_iv.json', here)));
const rec = Buffer.from(fs.readFileSync(new URL('tls_record.hex', here), 'utf8').replace(/\s/g, ''), 'hex');
const d = crypto.createDecipheriv('aes-128-gcm', Buffer.from(k.key_hex, 'hex'), Buffer.from(k.nonce_hex, 'hex'));
d.setAAD(rec.subarray(0, 5));
d.setAuthTag(rec.subarray(-16));
const inner = Buffer.concat([d.update(rec.subarray(5, -16)), d.final()]);
console.log(inner.subarray(0, -1).toString('utf8'));
console.log('authentic; content type 0x' + inner[inner.length - 1].toString(16));
