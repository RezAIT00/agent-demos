// Inline stroke icons (24x24). currentColor, no external assets.
const S = (d) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  coin: S('<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><path d="M12 7.2l4.1 2.4v4.8L12 16.8l-4.1-2.4V9.6z"/>'),
  ore: S('<path d="M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3z"/><path d="M3.5 7.3L12 12l8.5-4.7M12 12v9.5"/>'),
  crystal: S('<path d="M12 2l5.5 6.5L12 22 6.5 8.5z"/><path d="M6.5 8.5h11M12 2v20M9 8.5L12 22l3-13.5"/>'),
  salvage: S('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3.3M12 18.2v3.3M2.5 12h3.3M18.2 12h3.3M5.3 5.3l2.3 2.3M16.4 16.4l2.3 2.3M18.7 5.3l-2.3 2.3M7.6 16.4l-2.3 2.3"/>'),
  data: S('<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M10 3.5v3.5M14 3.5v3.5M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/><rect x="10" y="10" width="4" height="4"/>'),
  hull: S('<path d="M4 4.5h16v9.5L12 20.5 4 14z"/><path d="M4 9.2h16M9.2 4.5v13.2M14.8 4.5v13.2"/>'),
  shield: S('<path d="M12 2.5l7.8 2.8v6.1c0 4.7-3.2 8.3-7.8 10.1-4.6-1.8-7.8-5.4-7.8-10.1V5.3z"/><path d="M12 7l4 2.3v4.2L12 15.8l-4-2.3V9.3z"/>'),
  engines: S('<path d="M8 3.5h8l2 8H6z"/><path d="M9 14.5l-1.2 6M12 14.5v7M15 14.5l1.2 6"/>'),
  weapons: S('<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>'),
  warp: S('<path d="M3 12h13.5M11.5 6.2l6.3 5.8-6.3 5.8"/><path d="M3 6.5h6M3 17.5h6"/>'),
  scanner: S('<circle cx="12" cy="12" r="1.8"/><path d="M7.8 7.8a6 6 0 000 8.4M16.2 7.8a6 6 0 010 8.4M4.8 4.8a10.2 10.2 0 000 14.4M19.2 4.8a10.2 10.2 0 010 14.4"/>'),
  cargo: S('<path d="M3 7.5l9-5 9 5v9l-9 5-9-5z"/><path d="M3 7.5l9 5 9-5M12 12.5v9"/>'),
  reactor: S('<path d="M13.5 2L5 13.5h6L10 22l9-11.8h-6z"/>'),
  frame: S('<path d="M12 2.5l8 4.5v10l-8 4.5-8-4.5V7z"/><path d="M12 7.5l4 2.3v4.4l-4 2.3-4-2.3V9.8z"/><path d="M12 2.5v5M12 16.5v5M4 7l4 2.8M20 7l-4 2.8M4 17l4-2.8M20 17l-4-2.8"/>'),
  lock: S('<rect x="5" y="10.5" width="14" height="10" rx="1.5"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>'),
  star: S('<path d="M12 3l2.3 6.2L21 10l-5 4.4 1.6 6.6L12 17.4 6.4 21 8 14.4 3 10l6.7-.8z"/>'),
};
