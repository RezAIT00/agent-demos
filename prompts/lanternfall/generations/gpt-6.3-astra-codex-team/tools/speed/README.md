# Binary frame transfer

The original HTTP Uint8Array POST took 421 ms per unencoded frame in a run of 18 frames in Edge on this workstation. An immutable Blob wrapping exactly the same RGBA bytes avoids sending the raw array through the browser's network debugging events. The production serial transport in ../transport/stream.mjs uses this one-line change.

The final renderer imports frames from ./speed/frames.mjs and uses encode and probe from ./transport/stream.mjs. Every 32 frames the harness drains pending requests and explicitly collects completed transfers. A long sequence would otherwise exceed the browser Blob allocation limit. The default transfer queue holds up to three immutable POSTs. Node writes sequentially in the requested order, even when frames arrive out of order. It acknowledges each only after the sink accepts the bytes. Set cfg.queueDepth from 1 to 5 to tune memory and concurrency. Each 1620 × 2025 RGBA frame is 13,122,000 bytes, with copies on both sides of the connection.

## Checks

From the project root, run `node tools/speed/bench.mjs` for both transports. Each run uses the shared GPU lock, final dimensions, stand-ins for all roles, 24 frames with a discard sink, and 24 more through the actual production encode function with its default preset. The temporary movie is removed after probing. Set environment variable N to choose a longer sequence.

Run `node tools/speed/verify.mjs` to compare SHA-256 of 19 browser readbacks with the matching received buffers for each transport. The test reports any differences across repeated or independently rendered frames. It also injects a sink failure into the parallel transfer, so an HTTP 500 message is expected at the end.

The first 24-frame comparison measured 27.0 fps discard and 22.2 fps encoded with serial Blob uploads. The parallel queue measured 34.4 and 25.0 fps respectively. These measurements include encoder drain and probe, excluding browser startup. Other agents share this workstation. Expect the detailed film to be limited mainly by GPU drawing time.

Both Blob transports passed all 19 byte comparisons including the loop. In an earlier benchmark one stand-in image differed between separate Edge launches. The transport check uses the original bytes from each specific render to avoid confusing renderer variation with transfer corruption.
