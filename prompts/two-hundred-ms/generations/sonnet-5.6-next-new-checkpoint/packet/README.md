# The like, as bytes

The request the film follows, sealed as one TLS 1.3 application-data record. The page computes it in
JavaScript (src/js/06_packet.js); the ciphertext bytes below are the ones drawn as charge in the chip,
radio symbols and light in the fibre.

| file | contents |
| --- | --- |
| request.http | plaintext request (199 bytes) |
| key_iv.json | key, IV, nonce, additional data, tag |
| ciphertext.hex / .bin | 200 bytes of ciphertext |
| tls_record.hex | header + ciphertext + tag (221 bytes) |
| like_count.json | the count that turns over, 41,999 to 42,000 |
| verify.mjs | `node verify.mjs` decrypts the record |

Checked at build time against Node's AES-GCM: ciphertext and tag match, and the record decrypts to the request.
