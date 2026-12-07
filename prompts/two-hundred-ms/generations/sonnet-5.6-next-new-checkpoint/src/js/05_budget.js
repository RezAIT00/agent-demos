// ------------------------------------------------------------------ latency budget (single source of truth)
// Every hop of the real request, in order. `ms` is the hop's own latency, `km` its path length,
// `film` the film time (s) at which the hop completes on screen.
const C_KM_PER_MS = 299.792458;
const GROUP_INDEX = 1.4682; // single-mode fibre at 1550 nm
const US_PER_KM = (GROUP_INDEX / C_KM_PER_MS) * 1000; // 4.897 us per km
const fibreMs = (km) => Math.round(km * US_PER_KM) / 1000; // rounded to 1 us
const airMs = (km) => Math.round((km / C_KM_PER_MS) * 1000) / 1000;

const SRC = {
  glass: ['Corning SMF-28 Ultra datasheet: group index 1.4682 at 1550 nm (4.897 µs/km)', 'https://www.corning.com/media/worldwide/coc/documents/Fiber/product-information-sheets/PI-1424-AEN.pdf'],
  cable: ['Transatlantic Bilbao (Sopelana) – Virginia Beach system, 6,600 km, 8 fibre pairs', 'https://www.submarinenetworks.com/en/systems/trans-atlantic/marea/marea-cable-lands-in-spain'],
  touch: ['240 Hz touch controller: one frame 4.17 ms, plus filtering and bus transfer (about 2 ms)', 'https://versus.com/en/news/screen-refresh-rate-vs-touch-sampling'],
  app: ['Android input dispatch and app handling; Google WALT touch latency method and device figures', 'https://android-developers.googleblog.com/2016/04/a-new-method-to-measure-touch-and-audio.html'],
  nr: ['Rohde & Schwarz one-way latency on a public 5G network: under 7 ms downlink best case, about 18 ms uplink worst case', 'https://www.rfglobalnet.com/doc/g-nr-and-lte-latency-analysis-in-a-public-network-part-0001'],
  drx: ['3GPP connected-mode DRX short cycle: wait until the phone next listens (40 ms cycle assumed, average half)', 'https://arxiv.org/pdf/2204.00834'],
  light: ['Speed of light, 299,792 km/s', ''],
  core: ['Estimate: gNB processing, aggregation routers and mobile user-plane function', ''],
  term: ['Estimate: coherent transponder DSP and forward error correction', ''],
  vba: ['Fibre route estimate Virginia Beach – Richmond – Ashburn, about 400 km, plus routers', 'https://www.silicon.co.uk/press-release/windstream-wholesale-announces-enhancements-of-two-key-routes-elevating-connectivity-from-ashburn-to-virginia-beach'],
  lb: ['Google Cloud measurement: slightly over 1 ms to the nearest front end of an external application load balancer; 1 ms taken as its share (estimate)', 'https://docs.cloud.google.com/compute/docs/load-balancing/optimize-app-latency'],
  api: ['Estimate: session check, rate limit, spam checks and validation in the application tier', ''],
  tao: ['Facebook TAO (USENIX ATC 2013): average write latency 12.1 ms in the master region; the flash page program inside it is about 0.22 ms (Micron SLC)', 'https://www.usenix.org/system/files/conference/atc13/atc13-bronson.pdf'],
  fan: ['Fan-out to the author\'s open connection: measured commit-to-broadcast median of 27–32 ms in a pub/sub service, plus queueing', 'https://github.com/ebbjs/ebbjs/issues/583'],
  nyr: ['Ashburn – New York dark fibre route, 340 miles (547 km), plus routers', 'https://lightwaveonline.com/network-design/high-speed-networks/article/14033527/www.broadbandtechreport.com'],
  phone: ['Estimate: modem, network stack and app handling of the pushed message', ''],
  scan: ['120 Hz display: 8.33 ms per frame; wait for vsync, render, then scan out down to the heart\'s row', 'https://source.android.com/docs/core/graphics/multiple-refresh-rate'],
};

const HOPS = [
  { id: 'touch', name: 'Touch controller scan', ms: 6.25, km: 0, src: SRC.touch, film: 3.75, stage: 1 },
  { id: 'app', name: 'OS and app: build, encrypt, hand to modem', ms: 10.0, km: 0, src: SRC.app, film: 12.0, stage: 2 },
  { id: 'ul', name: '5G uplink: scheduling request, grant, transmit', ms: 11.0, km: 0, src: SRC.nr, film: 14.0, stage: 3 },
  { id: 'air1', name: 'Radio flight to the mast (300 m)', ms: airMs(0.3), km: 0.3, src: SRC.light, film: 17.2, stage: 3 },
  { id: 'backhaul', name: 'Backhaul and operator core (12 km)', ms: 1.8, km: 12, src: SRC.core, film: 19.3, stage: 4 },
  { id: 'toshore', name: 'Fibre to the landing station (20 km)', ms: 0.15, km: 20, src: SRC.glass, film: 19.75, stage: 4 },
  { id: 'termEs', name: 'Submarine terminal, Spain', ms: 0.05, km: 0, src: SRC.term, film: 20.0, stage: 4 },
  { id: 'sea', name: 'Atlantic seabed, 6,600 km of glass', ms: fibreMs(6600), km: 6600, src: SRC.cable, film: 33.75, stage: 5 },
  { id: 'termUs', name: 'Submarine terminal, Virginia Beach', ms: 0.05, km: 0, src: SRC.term, film: 34.25, stage: 6 },
  { id: 'inland', name: 'Fibre to northern Virginia (400 km)', ms: fibreMs(400) + 0.4, km: 400, src: SRC.vba, film: 37.0, stage: 6 },
  { id: 'lb', name: 'Load balancer', ms: 1.0, km: 0, src: SRC.lb, film: 38.3, stage: 7 },
  { id: 'api', name: 'Application server', ms: 15.0, km: 0, src: SRC.api, film: 40.5, stage: 7 },
  { id: 'db', name: 'Durable database write', ms: 12.1, km: 0, src: SRC.tao, film: 43.6, stage: 7 },
  { id: 'fan', name: 'Fan-out and push to the open connection', ms: 35.0, km: 0, src: SRC.fan, film: 45.0, stage: 8 },
  { id: 'toNy', name: 'Fibre to New York (547 km)', ms: fibreMs(547) + 0.4, km: 547, src: SRC.nyr, film: 46.0, stage: 8 },
  { id: 'nyCore', name: 'New York core and backhaul (15 km)', ms: 1.8, km: 15, src: SRC.core, film: 47.0, stage: 8 },
  { id: 'drx', name: 'Wait for the phone to listen (DRX)', ms: 20.0, km: 0, src: SRC.drx, film: 48.2, stage: 8 },
  { id: 'dl', name: '5G downlink scheduling and transmit', ms: 7.0, km: 0, src: SRC.nr, film: 49.2, stage: 8 },
  { id: 'air2', name: 'Radio flight to the apartment (200 m)', ms: airMs(0.2), km: 0.2, src: SRC.light, film: 49.6, stage: 8 },
  { id: 'rx', name: 'Phone: modem, OS and app', ms: 9.0, km: 0, src: SRC.phone, film: 51.0, stage: 9 },
  { id: 'scan', name: 'Render and display scan-out', ms: 13.4, km: 0, src: SRC.scan, film: 52.5, stage: 9 },
];
{
  let acc = 0;
  for (const h of HOPS) { h.start = Math.round(acc * 1000) / 1000; acc += h.ms; h.end = Math.round(acc * 1000) / 1000; }
}
const TOTAL_MS = HOPS[HOPS.length - 1].end;
const ROUTE_KM = HOPS.reduce((s, h) => s + h.km, 0);
const HOP = Object.fromEntries(HOPS.map((h) => [h.id, h]));

// Film seconds -> event milliseconds. Knots pin the counter exactly at every hop, plus the
// moments that happen inside a hop (tap, local red heart, encryption, seabed positions, flash write).
const SEA_KM = { slope: 60, abyss: 450, repeater: 480, ridge: 3300 };
const seaMs = (km) => Math.round((HOP.sea.start + km * US_PER_KM / 1000) * 1000) / 1000;
const TIME_KNOTS = (() => {
  const k = [[0, 0], [3.0, 0]];
  const inner = [
    [4.05, HOP.touch.end + 8.333], // the tapper's own heart turns red one frame after the touch registers
    [10.2, 15.9],                  // request encrypted
    [25.2, seaMs(SEA_KM.slope)],
    [27.0, seaMs(SEA_KM.abyss)],
    [29.0, seaMs(SEA_KM.repeater)],
    [31.5, seaMs(SEA_KM.ridge)],
    [42.2, HOP.db.start + 4.6],    // flash page program begins
    [43.1, HOP.db.start + 4.82],   // electrons trapped, count turns over
  ];
  for (const h of HOPS) k.push([h.film, h.end]);
  for (const p of inner) k.push(p);
  k.sort((a, b) => a[0] - b[0]);
  k.push([60, TOTAL_MS]);
  return k;
})();
const eventAt = pchip(TIME_KNOTS.map((k) => k[0]), TIME_KNOTS.map((k) => k[1]));

// The counter is checked against the budget on every load: it must read each hop's total on its frame.
for (const h of HOPS) {
  if (eventAt(h.film).toFixed(3) !== h.end.toFixed(3)) throw new Error(`counter disagrees with the budget at ${h.id}`);
}

// Film-time anchors used throughout the film
const T = {
  tap: 3.0, registered: 3.75, localRed: 4.05, pixelRed: HOP.scan.film,
  nandStart: 42.2, nandDone: 43.1,
};
