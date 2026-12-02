import { PowerId, RaceId, WorldPreset } from '../types';

export type UiIconId =
  | 'emblem'
  | 'play'
  | 'pause'
  | 'globe'
  | 'crown'
  | 'swords'
  | 'dove'
  | 'borders'
  | 'labels'
  | 'sun'
  | 'sunset'
  | 'moon'
  | 'cycle'
  | 'volume'
  | 'mute'
  | 'cameraReset'
  | 'close'
  | 'inspect'
  | 'brushCircle'
  | 'brushSquare'
  | 'brushScatter'
  | 'dice'
  | 'focus'
  | 'follow'
  | 'bolt'
  | 'sparkle'
  | 'users'
  | 'castle'
  | 'shield'
  | 'wood'
  | 'stone'
  | 'food'
  | 'gold'
  | 'skull'
  | 'heart'
  | 'flag'
  | 'scroll'
  | 'info'
  | 'battleCam'
  | 'streetView'
  | 'epicWar'
  | 'hudHide'
  | 'hudShow';

const POWER_ICONS: Record<PowerId, string> = {
  // ===== WORLD (10) =====
  raise: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 26L13 13L18 19L22 14L28 26H4Z" fill="#7c5c3e"/>
    <path d="M5 24L13 13L18 19L22 14L27 24H5Z" fill="#67b84c"/>
    <path d="M13 13L16 17H10L13 13Z" fill="#e2e8f0"/>
    <path d="M16 4L21 9H18V14H14V9H11L16 4Z" fill="#bef264" stroke="#365314" stroke-width="1.2" stroke-linejoin="round"/>
  </svg>`,

  lower: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M3 18H10L13 24H19L22 18H29V27H3V18Z" fill="#7c5c3e"/>
    <path d="M3 16H10L11 19H3V16Z" fill="#67b84c"/>
    <path d="M22 16H29V19H21L22 16Z" fill="#67b84c"/>
    <path d="M10.5 21H21.5L19.5 25H12.5L10.5 21Z" fill="#38bdf8"/>
    <path d="M16 17L11 12H14V6H18V12H21L16 17Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="1.2" stroke-linejoin="round"/>
  </svg>`,

  flatten: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="18" width="24" height="8" rx="1.5" fill="#7c5c3e"/>
    <rect x="4" y="16" width="24" height="4" rx="1" fill="#84cc16"/>
    <rect x="6" y="10" width="20" height="3.5" rx="1.5" fill="#cbd5e1" stroke="#475569" stroke-width="1"/>
    <path d="M10 6L12 9H8L10 6Z" fill="#f8fafc"/>
    <path d="M22 6L24 9H20L22 6Z" fill="#f8fafc"/>
    <path d="M16 13.5V16" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  vortex: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 5C22.5 5 27 9.5 27 16C27 21.5 22.8 26 17 26C12 26 8.5 22.5 8.5 17.8C8.5 13.8 11.5 11 15.3 11C18.5 11 20.8 13.2 20.8 16.2C20.8 18.6 18.8 20.2 16.5 20.2C14.8 20.2 13.6 19 13.6 17.5" stroke="#c084fc" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M16 8.5C11 8.5 6.8 12.2 6.2 17.5" stroke="#a855f7" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="3 3"/>
    <circle cx="16" cy="16.5" r="2.2" fill="#f0abfc"/>
  </svg>`,

  soil: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M5 14L16 8L27 14V22L16 28L5 22V14Z" fill="#7c5c3e"/>
    <path d="M16 19L27 14V22L16 28V19Z" fill="#5e432c"/>
    <path d="M5 14L16 8L27 14L16 19.5L5 14Z" fill="#4ade80"/>
    <path d="M10 12.5L11.5 9.5L13 12.5M18 13L19.5 10L21 13M14.5 15L16 12L17.5 15" stroke="#166534" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  sand: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 22C8 15 14 14 19 17C23 19.5 26 17 28 15V26H4V22Z" fill="#eab308"/>
    <path d="M4 20C9 15 15 16 20 19.5C24 22 26.5 20.5 28 19V26H4V20Z" fill="#fde047"/>
    <circle cx="10" cy="22" r="1" fill="#ca8a04"/>
    <circle cx="18" cy="23" r="1" fill="#ca8a04"/>
    <circle cx="24" cy="22" r="0.9" fill="#ca8a04"/>
    <circle cx="23" cy="9" r="3.5" fill="#fef08a"/>
  </svg>`,

  forest: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="14" y="19" width="4" height="8" rx="1" fill="#7c5032"/>
    <rect x="7" y="21" width="3" height="6" rx="0.8" fill="#6b442a"/>
    <rect x="22" y="21" width="3" height="6" rx="0.8" fill="#6b442a"/>
    <path d="M8.5 11L13.5 21H3.5L8.5 11Z" fill="#15803d"/>
    <path d="M23.5 12L28.5 21H18.5L23.5 12Z" fill="#166534"/>
    <path d="M16 4L23.5 14H19.5L24.5 20H7.5L12.5 14H8.5L16 4Z" fill="#22c55e"/>
    <path d="M16 4L20.5 11H11.5L16 4Z" fill="#4ade80"/>
  </svg>`,

  enchanted: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="14.2" y="18" width="3.6" height="9" rx="1" fill="#cbd5e1"/>
    <circle cx="16" cy="13" r="7" fill="#14b8a6"/>
    <circle cx="12" cy="14" r="4.5" fill="#2dd4bf"/>
    <circle cx="20" cy="14" r="4.5" fill="#0d9488"/>
    <path d="M16 5L17.2 8.2L20.4 9.4L17.2 10.6L16 13.8L14.8 10.6L11.6 9.4L14.8 8.2L16 5Z" fill="#fef08a"/>
    <circle cx="7" cy="9" r="1.4" fill="#99f6e4"/>
    <circle cx="25" cy="10" r="1.2" fill="#fde047"/>
  </svg>`,

  snow: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 4V28M5.6 10L26.4 22M26.4 10L5.6 22" stroke="#bae6fd" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M13 6.5L16 9L19 6.5M13 25.5L16 23L19 25.5" stroke="#f0f9ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M7.5 14L10.5 12.8L9.5 9.5M24.5 18L21.5 19.2L22.5 22.5" stroke="#f0f9ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="16" cy="16" r="3" fill="#ffffff"/>
  </svg>`,

  lava: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 26L11 11H21L28 26H4Z" fill="#57534e"/>
    <path d="M11 11L13.5 16L16 13L18.5 17L21 11H11Z" fill="#ff5a1f"/>
    <path d="M13 13C13 16 11.5 18 11.5 21C11.5 23 13 24 14 26H18.5C18.5 22.5 20.5 20 19.5 16.5L16 13L13 13Z" fill="#f97316"/>
    <path d="M14.5 13C14.5 15 15 17 16 20C17 17.5 17.5 15 17.5 13H14.5Z" fill="#fde047"/>
    <circle cx="13" cy="7.5" r="2" fill="#fb923c"/>
    <circle cx="18.5" cy="6" r="2.4" fill="#ef4444"/>
    <circle cx="16" cy="9" r="1.5" fill="#fde047"/>
  </svg>`,

  // ===== CIVS & CREATURES (8) =====
  spawn_human: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="11" y="6" width="10" height="9" rx="2.5" fill="#f0c29e"/>
    <path d="M11 8.5C11 6.5 12.8 5.5 16 5.5C19.2 5.5 21 6.5 21 8.5V10H11V8.5Z" fill="#92400e"/>
    <circle cx="14" cy="11.5" r="1" fill="#1e293b"/>
    <circle cx="18" cy="11.5" r="1" fill="#1e293b"/>
    <rect x="9.5" y="16" width="13" height="10" rx="2.5" fill="#3b82f6"/>
    <rect x="14.5" y="16" width="3" height="10" fill="#93c5fd"/>
    <rect x="11" y="25" width="4" height="3.5" rx="1" fill="#1e3a8a"/>
    <rect x="17" y="25" width="4" height="3.5" rx="1" fill="#1e3a8a"/>
  </svg>`,

  spawn_elf: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M7.5 10.5L11.5 9.5V13L7.5 10.5Z" fill="#f7dfc4"/>
    <path d="M24.5 10.5L20.5 9.5V13L24.5 10.5Z" fill="#f7dfc4"/>
    <rect x="11" y="6" width="10" height="9.5" rx="3" fill="#f7dfc4"/>
    <path d="M10.5 8.5C11 5.5 13 4.5 16 4.5C19 4.5 21 5.5 21.5 8.5L20 10H12L10.5 8.5Z" fill="#fde047"/>
    <circle cx="14" cy="11.5" r="1" fill="#065f46"/>
    <circle cx="18" cy="11.5" r="1" fill="#065f46"/>
    <path d="M10 16.5H22L20.5 26H11.5L10 16.5Z" fill="#10b981"/>
    <path d="M16 16.5L18.5 20.5L16 24.5L13.5 20.5L16 16.5Z" fill="#a7f3d0"/>
  </svg>`,

  spawn_orc: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="6" width="12" height="10" rx="2.5" fill="#699b44"/>
    <path d="M11 10H14.5M17.5 10H21" stroke="#1a2e05" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="13.5" cy="11.8" r="1" fill="#dc2626"/>
    <circle cx="18.5" cy="11.8" r="1" fill="#dc2626"/>
    <path d="M12.5 15.5L13.5 13L14.5 15.5H12.5Z" fill="#f8fafc"/>
    <path d="M17.5 15.5L18.5 13L19.5 15.5H17.5Z" fill="#f8fafc"/>
    <rect x="8.5" y="16.5" width="15" height="10" rx="2.5" fill="#991b1b"/>
    <path d="M9.5 18.5H22.5" stroke="#57534e" stroke-width="2"/>
    <circle cx="16" cy="22" r="2" fill="#f59e0b"/>
  </svg>`,

  spawn_dwarf: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M9.5 10C9.5 6.2 12.2 4.5 16 4.5C19.8 4.5 22.5 6.2 22.5 10H9.5Z" fill="#94a3b8"/>
    <rect x="14.5" y="4.5" width="3" height="5.5" fill="#f59e0b"/>
    <rect x="10.5" y="10" width="11" height="6" rx="1.5" fill="#e8b594"/>
    <circle cx="13.8" cy="12" r="1" fill="#1e293b"/>
    <circle cx="18.2" cy="12" r="1" fill="#1e293b"/>
    <path d="M10 14H22L20 22.5L16 25L12 22.5L10 14Z" fill="#d97706"/>
    <path d="M9 17H23V26.5H9V17Z" fill="#64748b" opacity="0.35"/>
    <rect x="9.5" y="23.5" width="13" height="3.5" rx="1" fill="#f59e0b"/>
  </svg>`,

  spawn_sheep: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="22" width="2.6" height="5.5" rx="1" fill="#334155"/>
    <rect x="19.4" y="22" width="2.6" height="5.5" rx="1" fill="#334155"/>
    <circle cx="12" cy="16" r="5" fill="#f8fafc"/>
    <circle cx="20" cy="16" r="5" fill="#f1f5f9"/>
    <circle cx="16" cy="13" r="5.5" fill="#ffffff"/>
    <circle cx="16" cy="18.5" r="5" fill="#f8fafc"/>
    <rect x="19.5" y="13" width="7.5" height="6.5" rx="2.5" fill="#475569"/>
    <circle cx="24" cy="15.5" r="0.9" fill="#ffffff"/>
    <ellipse cx="20" cy="14" rx="2" ry="1.2" fill="#334155"/>
  </svg>`,

  spawn_wolf: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 14L10 6L14 11H18L22 6L24 14L22 22L16 26L10 22L8 14Z" fill="#64748b"/>
    <path d="M10.5 14L11.5 9L14 12.5H18L20.5 9L21.5 14L16 24.5L10.5 14Z" fill="#94a3b8"/>
    <path d="M12.5 19L16 25L19.5 19H12.5Z" fill="#e2e8f0"/>
    <circle cx="13" cy="15.5" r="1.3" fill="#fde047"/>
    <circle cx="19" cy="15.5" r="1.3" fill="#fde047"/>
    <circle cx="16" cy="22" r="1.6" fill="#0f172a"/>
  </svg>`,

  spawn_dragon: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M3 12L11 10L13 18L6 19L3 12Z" fill="#991b1b"/>
    <path d="M29 12L21 10L19 18L26 19L29 12Z" fill="#991b1b"/>
    <path d="M11 7L13.5 11.5H18.5L21 7L20 13.5L16 26L12 13.5L11 7Z" fill="#dc2626"/>
    <path d="M13 11H19L18 19L16 21L14 19L13 11Z" fill="#ef4444"/>
    <circle cx="14.2" cy="14" r="1.2" fill="#fde047"/>
    <circle cx="17.8" cy="14" r="1.2" fill="#fde047"/>
    <path d="M14 23C14 25.5 16 28 16 28C16 28 18 25.5 18 23L16 21.5L14 23Z" fill="#fb923c"/>
  </svg>`,

  spawn_zombie: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10.5" y="6" width="11" height="10" rx="2.5" fill="#65a30d"/>
    <circle cx="13.8" cy="10.8" r="1.3" fill="#1a2e05"/>
    <circle cx="18.2" cy="10.8" r="1.3" fill="#fde047"/>
    <path d="M13.5 14H18.5" stroke="#1a2e05" stroke-width="1.5" stroke-linecap="round"/>
    <rect x="10" y="16.5" width="12" height="10" rx="2" fill="#4d7c0f"/>
    <path d="M10 18.5L5.5 17.5M22 18.5L26.5 17.5" stroke="#84cc16" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M13 21L15 23L19 20" stroke="#bef264" stroke-width="1.3" stroke-linecap="round"/>
  </svg>`,

  // ===== NATURE & WEATHER (6) =====
  rain: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 18H23.5C26 18 28 16.1 28 13.7C28 11.4 26.2 9.6 24 9.5C23.2 6.6 20.5 4.5 17.3 4.5C13.8 4.5 10.9 7 10.4 10.3C7.9 10.6 6 12.6 6 15C6 16.7 7.3 18 9 18Z" fill="#cbd5e1"/>
    <path d="M10 21.5L8.5 26M16 21.5L14.5 26M22 21.5L20.5 26" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,

  fire: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 4C16 4 24 10.5 24 18.2C24 23 20.4 27 16 27C11.6 27 8 23 8 18.2C8 14.5 10 11.2 12 9.5C11.8 12.2 13 13.2 13.8 13.2C13.2 9.5 16 4 16 4Z" fill="#ef4444"/>
    <path d="M16 11C16 11 21 15 21 19.5C21 22.8 18.8 25.5 16 25.5C13.2 25.5 11 22.8 11 19.5C11 16.5 14 13 16 11Z" fill="#f97316"/>
    <path d="M16 16.5C16 16.5 18.5 19 18.5 21.5C18.5 23.2 17.4 24.5 16 24.5C14.6 24.5 13.5 23.2 13.5 21.5C13.5 19.5 15 17.5 16 16.5Z" fill="#fde047"/>
  </svg>`,

  lightning: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M18.5 3L8 17.5H15.5L13 29L24.5 14H17L18.5 3Z" fill="#fde047" stroke="#f59e0b" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M17.2 7L11.5 15.5H16.5L15 23L21 15.5H16.2L17.2 7Z" fill="#fef9c3"/>
  </svg>`,

  tornado: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="16" cy="7.5" rx="10" ry="2.8" fill="#cbd5e1"/>
    <path d="M8 11.5H24M10 15.5H21.5M12 19.5H19.5M13.5 23.5H18M15 27H17" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="8" cy="18" r="1.2" fill="#94a3b8"/>
    <circle cx="24" cy="14" r="1.4" fill="#94a3b8"/>
  </svg>`,

  earthquake: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 17H11L13.5 25L16.5 12L19.5 22L22 17H28V27H4V17Z" fill="#78716c"/>
    <path d="M4 17H11L13.5 25L16.5 12L19.5 22L22 17H28" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M6 10L9 7M26 10L23 7M16 5V8" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  freeze: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 4L25 9.2V22.8L16 28L7 22.8V9.2L16 4Z" fill="#38bdf8" fill-opacity="0.25" stroke="#7dd3fc" stroke-width="1.8"/>
    <path d="M16 7V25M8.5 11.5L23.5 20.5M23.5 11.5L8.5 20.5" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"/>
    <circle cx="16" cy="16" r="2.6" fill="#ffffff"/>
  </svg>`,

  // ===== DESTRUCTION (5) =====
  bomb: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="14.5" cy="18.5" r="8.5" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/>
    <ellipse cx="11.5" cy="15.5" rx="2.5" ry="1.8" transform="rotate(-30 11.5 15.5)" fill="#94a3b8"/>
    <rect x="13" y="8.5" width="4.5" height="3" rx="1" fill="#475569"/>
    <path d="M16.5 8.5C18 6 20.5 6 22 7.5" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
    <path d="M23 5L24 7.5L26.5 7.5L24.5 9L25.2 11.5L23 10L20.8 11.5L21.5 9L19.5 7.5L22 7.5L23 5Z" fill="#f43f5e"/>
  </svg>`,

  meteor: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M27 5L14 14L18 18L27 5Z" fill="#fb923c"/>
    <path d="M25 4L10 13L19 22L28 7L25 4Z" fill="#f97316" opacity="0.65"/>
    <path d="M26 6L15 15L17 17L26 6Z" fill="#fde047"/>
    <circle cx="12.5" cy="19.5" r="6.8" fill="#57534e" stroke="#ea580c" stroke-width="1.6"/>
    <circle cx="10.5" cy="18" r="1.6" fill="#292524"/>
    <circle cx="14.5" cy="21.5" r="1.2" fill="#292524"/>
  </svg>`,

  nuke: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.5 26L14 16H18L19.5 26H12.5Z" fill="#f97316"/>
    <ellipse cx="16" cy="26" rx="9" ry="2.2" fill="#dc2626"/>
    <ellipse cx="16" cy="11.5" rx="10.5" ry="6" fill="#ef4444"/>
    <ellipse cx="16" cy="10.5" rx="8" ry="4.5" fill="#fb923c"/>
    <ellipse cx="16" cy="9.5" rx="4.5" ry="2.5" fill="#fef08a"/>
    <ellipse cx="16" cy="19.5" rx="5.5" ry="1.6" fill="#fde047" opacity="0.8"/>
  </svg>`,

  acid: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 4C16 4 8 13.5 8 19.5C8 24 11.6 27.5 16 27.5C20.4 27.5 24 24 24 19.5C24 13.5 16 4 16 4Z" fill="#84cc16"/>
    <path d="M16 8.5C16 8.5 11 15 11 19.5C11 22.3 13.2 24.5 16 24.5C18.8 24.5 21 22.3 21 19.5C21 15 16 8.5 16 8.5Z" fill="#bef264"/>
    <circle cx="13.5" cy="19" r="1.5" fill="#365314"/>
    <circle cx="18.5" cy="19" r="1.5" fill="#365314"/>
    <path d="M14.5 22.5H17.5" stroke="#365314" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,

  eraser: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 19L16 9L25 18L19 24H11L6 19Z" fill="#e879f9" stroke="#f5d0fe" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M11 14L20 23" stroke="#701a75" stroke-width="1.5"/>
    <path d="M6 25.5H26" stroke="#c084fc" stroke-width="2" stroke-linecap="round" stroke-dasharray="3 3"/>
  </svg>`,

  // ===== KINGDOMS & GOD HAND (6) =====
  inspect: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="14" cy="14" r="7.5" fill="#38bdf8" fill-opacity="0.22" stroke="#38bdf8" stroke-width="2.4"/>
    <path d="M19.8 19.8L26.5 26.5" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>
    <circle cx="14" cy="14" r="2.2" fill="#e0f2fe"/>
  </svg>`,

  magnet: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 7V16C8 20.4 11.6 24 16 24C20.4 24 24 20.4 24 16V7" stroke="#ec4899" stroke-width="4.5" stroke-linecap="butt"/>
    <rect x="5.75" y="5.5" width="4.5" height="4.5" rx="0.8" fill="#e2e8f0"/>
    <rect x="21.75" y="5.5" width="4.5" height="4.5" rx="0.8" fill="#e2e8f0"/>
    <path d="M16 4V8M12 11L16 14L20 11" stroke="#f9a8d4" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  blessing: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 3L19.2 12.2L28.5 15.5L19.2 18.8L16 28L12.8 18.8L3.5 15.5L12.8 12.2L16 3Z" fill="#facc15" stroke="#fef08a" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="16" cy="15.5" r="3" fill="#ffffff"/>
    <circle cx="7" cy="7" r="1.4" fill="#fde047"/>
    <circle cx="25" cy="24" r="1.4" fill="#fde047"/>
  </svg>`,

  madness: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="16" cy="16" r="10.5" fill="#86198f" stroke="#e879f9" stroke-width="1.8"/>
    <circle cx="12" cy="13.5" r="2.6" fill="#fae8ff"/>
    <circle cx="20" cy="13.5" r="2.6" fill="#fae8ff"/>
    <circle cx="12.6" cy="13.5" r="1.1" fill="#4a044e"/>
    <circle cx="19.4" cy="13.5" r="1.1" fill="#4a044e"/>
    <path d="M10.5 21L13 19L16 21.5L19 19L21.5 21" stroke="#f0abfc" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  spite: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M7 24L22 9M25 6L22 9M22 9L24 11M20 7L22 9" stroke="#f87171" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M25 24L10 9M7 6L10 9M10 9L8 11M12 7L10 9" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M6 21L11 26M26 21L21 26" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,

  friendship: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 19C9 14 13 13 17 14C18 10 21 8 25 9C24 12.5 22 14.5 20.5 16C22 19 20 23.5 14.5 24C10 24.4 7.5 22 6 19Z" fill="#ecfdf5" stroke="#34d399" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12 15C10.5 11.5 8 10 6 10.5C7 13 8.5 15 11 16.5" fill="#a7f3d0"/>
    <circle cx="21.5" cy="11.5" r="1" fill="#065f46"/>
    <path d="M25 10L27.5 11L25 12" fill="#f59e0b"/>
  </svg>`,
};

const UI_ICONS: Record<UiIconId, string> = {
  emblem: `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="32" height="32" rx="8" fill="url(#wbEmblemBg)"/>
    <defs>
      <linearGradient id="wbEmblemBg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
        <stop stop-color="#1d4ed8"/>
        <stop offset="1" stop-color="#0f766e"/>
      </linearGradient>
    </defs>
    <path d="M5 20L16 26L27 20V23.5L16 29L5 23.5V20Z" fill="#7c5c3e"/>
    <path d="M5 20L16 14L27 20L16 26L5 20Z" fill="#22c55e"/>
    <path d="M10 18.5L14.5 10.5L19 17L22 13L25 18.5H10Z" fill="#4ade80"/>
    <path d="M14.5 10.5L16.2 13.5H12.8L14.5 10.5Z" fill="#f8fafc"/>
    <circle cx="23.5" cy="8.5" r="3" fill="#facc15"/>
  </svg>`,

  play: `<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M7.5 5.25L18.5 12L7.5 18.75V5.25Z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9"/><path d="M3.6 9H20.4M3.6 15H20.4M12 3C9.5 6 8.5 9 8.5 12C8.5 15 9.5 18 12 21C14.5 18 15.5 15 15.5 12C15.5 9 14.5 6 12 3Z"/></svg>`,
  crown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M3 18L5 7L10 12L12 5L14 12L19 7L21 18H3Z" fill="currentColor" fill-opacity="0.22"/></svg>`,
  swords: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M14.5 17.5L3 6V3H6L17.5 14.5M13 19L19 13M16 16L20 20M19 21L21 19"/><path d="M14.5 6.5L18 3H21V6L17.5 9.5M5 14L9 18M7 17L4 20M3 19L5 21"/></svg>`,
  dove: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M4 15C7 11 10 10.5 13 11.5C14 8 16.5 6.5 19.5 7.5C19 10 17.5 11.5 16 13C17 15.5 15.5 18.5 11 19C7.5 19.3 5.5 17.5 4 15Z"/><path d="M19.5 8L21.5 9L19.5 10"/></svg>`,
  borders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M4 7L10 4L15 7L20 5V17L15 19L10 16L4 19V7Z"/><path d="M10 4V16M15 7V19" stroke-dasharray="2.5 2.5"/></svg>`,
  labels: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M4 6C4 4.9 4.9 4 6 4H18C19.1 4 20 4.9 20 6V14C20 15.1 19.1 16 18 16H11L7 20V16H6C4.9 16 4 15.1 4 14V6Z"/><path d="M8 9H16M8 12H13"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity="0.25"/><path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5M5.3 5.3L7.1 7.1M16.9 16.9L18.7 18.7M18.7 5.3L16.9 7.1M7.1 16.9L5.3 18.7"/></svg>`,
  sunset: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M12 4V7M5.5 8.5L7.3 10.3M18.5 8.5L16.7 10.3M3 16H21M6 20H18"/><path d="M7.5 16A4.5 4.5 0 0 1 16.5 16" fill="currentColor" fill-opacity="0.28"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5A6.8 6.8 0 0 0 20.5 14.5Z" fill="currentColor" fill-opacity="0.25"/></svg>`,
  cycle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="4.5"/><path d="M12 7.5A4.5 4.5 0 0 1 12 16.5Z" fill="currentColor" fill-opacity="0.35"/><path d="M12 2.5V4.5M12 19.5V21.5M2.5 12H4.5M19.5 12H21.5M5.6 5.6L7 7M17 17L18.4 18.4"/></svg>`,
  volume: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M11 5L6 9H3V15H6L11 19V5Z" fill="currentColor" fill-opacity="0.2"/><path d="M15.5 8.5A5 5 0 0 1 15.5 15.5M18.5 5.8A8.5 8.5 0 0 1 18.5 18.2"/></svg>`,
  mute: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M11 5L6 9H3V15H6L11 19V5Z"/><path d="M16 9L21 15M21 9L16 15"/></svg>`,
  cameraReset: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M4 12A8 8 0 1 1 6.3 17.7"/><path d="M4 7V12H9"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg"><path d="M6 6L18 18M18 6L6 18"/></svg>`,
  inspect: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15L20.5 20.5"/></svg>`,
  brushCircle: `<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="10" cy="10" r="6.5" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.22"/></svg>`,
  brushSquare: `<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3.8" y="3.8" width="12.4" height="12.4" rx="2" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.22"/></svg>`,
  brushScatter: `<svg viewBox="0 0 20 20" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><circle cx="6" cy="6.5" r="2"/><circle cx="13.5" cy="5.5" r="1.7"/><circle cx="10" cy="10.5" r="2.2"/><circle cx="5.5" cy="14" r="1.7"/><circle cx="14.5" cy="13.5" r="2"/></svg>`,
  dice: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/></svg>`,
  focus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="5"/><path d="M12 2.5V5.5M12 18.5V21.5M2.5 12H5.5M18.5 12H21.5"/></svg>`,
  follow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M2 12C4.5 7.5 8 5.5 12 5.5C16 5.5 19.5 7.5 22 12C19.5 16.5 16 18.5 12 18.5C8 18.5 4.5 16.5 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M13.5 2.5L5.5 13.5H11.5L10 21.5L18.5 10.5H12.5L13.5 2.5Z"/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L14.4 9.2L21.5 11.5L14.4 13.8L12 21L9.6 13.8L2.5 11.5L9.6 9.2L12 2Z"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><circle cx="9" cy="8.5" r="3"/><path d="M3.5 19C3.5 15.8 6 13.8 9 13.8C12 13.8 14.5 15.8 14.5 19"/><circle cx="16.5" cy="9.5" r="2.3"/><path d="M15.5 14C18 14.2 20.5 16 20.5 19"/></svg>`,
  castle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M4 20V8H7V10H10V6H14V10H17V8H20V20H4Z"/><path d="M10 20V15A2 2 0 0 1 14 15V20"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M12 3L19.5 6V11.5C19.5 16.2 16.3 19.8 12 21.5C7.7 19.8 4.5 16.2 4.5 11.5V6L12 3Z"/></svg>`,
  wood: `<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="7" width="14" height="6" rx="3" fill="#92400e"/><ellipse cx="15" cy="10" rx="2" ry="3" fill="#d97706"/></svg>`,
  stone: `<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 14L6 6L12 4.5L16.5 9L15 15.5H4V14Z" fill="#94a3b8"/><path d="M12 4.5L16.5 9L15 15.5L11 11L12 4.5Z" fill="#64748b"/></svg>`,
  food: `<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 17V5M10 13C7 13 6 10.5 6 8.5C8.5 8.5 10 10.5 10 13ZM10 11C13 11 14 8.5 14 6.5C11.5 6.5 10 8.5 10 11Z" stroke="#eab308" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  gold: `<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="10" cy="10" r="6.5" fill="#f59e0b" stroke="#fde047" stroke-width="1.5"/><circle cx="10" cy="10" r="3" fill="#fef08a"/></svg>`,
  skull: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M12 3C7.6 3 4 6.3 4 10.5C4 13.1 5.4 15.4 7.5 16.7V20H16.5V16.7C18.6 15.4 20 13.1 20 10.5C20 6.3 16.4 3 12 3Z"/><circle cx="9.2" cy="11" r="1.4" fill="currentColor"/><circle cx="14.8" cy="11" r="1.4" fill="currentColor"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 20.5L10.6 19.2C5.6 14.7 2.5 11.9 2.5 8.4C2.5 5.6 4.7 3.5 7.4 3.5C9 3.5 10.5 4.2 12 5.5C13.5 4.2 15 3.5 16.6 3.5C19.3 3.5 21.5 5.6 21.5 8.4C21.5 11.9 18.4 14.7 13.4 19.2L12 20.5Z"/></svg>`,
  flag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M5 21V4M5 4H18L15.5 9L18 14H5"/></svg>`,
  scroll: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M7 4H17C18.6 4 20 5.3 20 7V17C20 18.6 18.6 20 17 20H7C5.4 20 4 18.6 4 17V7C4 5.3 5.4 4 7 4Z"/><path d="M8 9H16M8 13H16M8 16.5H12.5"/></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9"/><path d="M12 11V16M12 8H12.01"/></svg>`,
  battleCam: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4H18.5A1.5 1.5 0 0 1 20 5.5V8M20 16V18.5A1.5 1.5 0 0 1 18.5 20H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M8.5 15.5L15.5 8.5M13.5 8.5H15.5V10.5M15.5 15.5L8.5 8.5M10.5 8.5H8.5V10.5"/></svg>`,
  streetView: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="6.5" r="2.5" fill="currentColor" fill-opacity="0.22"/><path d="M9.5 14V11.5A2.5 2.5 0 0 1 14.5 11.5V14"/><path d="M4.5 19.5L8.5 14H15.5L19.5 19.5"/><path d="M12 14V19.5" stroke-dasharray="2 2"/></svg>`,
  epicWar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M14.5 17.5L3.5 6.5V3.5H6.5L17.5 14.5M13 19L19 13M16 16L20 20"/><path d="M9.5 17.5L20.5 6.5V3.5H17.5L6.5 14.5M11 19L5 13M8 16L4 20"/><path d="M12 2.5L13 5L12 6.5L11 5L12 2.5Z" fill="currentColor" stroke="none"/></svg>`,
  hudHide: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M3 3L21 21"/><path d="M10.6 10.6A2.5 2.5 0 0 0 13.4 13.4"/><path d="M9.9 5.3A9.5 9.5 0 0 1 12 5C16.5 5 20 8 22 12C21.2 13.6 20.1 15 18.7 16.1"/><path d="M6.5 7.4C4.7 8.6 3.2 10.2 2 12C4 16 7.5 19 12 19C13.6 19 15.1 18.6 16.4 17.9"/></svg>`,
  hudShow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M2 12C4.5 7.5 8 5.5 12 5.5C16 5.5 19.5 7.5 22 12C19.5 16.5 16 18.5 12 18.5C8 18.5 4.5 16.5 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`,
};

export function getPowerIcon(id: PowerId): string {
  return POWER_ICONS[id];
}

export function getUiIcon(id: UiIconId): string {
  return UI_ICONS[id];
}

export function getRaceIcon(race: RaceId): string {
  switch (race) {
    case 'human':
      return POWER_ICONS.spawn_human;
    case 'elf':
      return POWER_ICONS.spawn_elf;
    case 'orc':
      return POWER_ICONS.spawn_orc;
    case 'dwarf':
      return POWER_ICONS.spawn_dwarf;
  }
}

export function getPresetPreviewSvg(preset: WorldPreset): string {
  switch (preset) {
    case 'continents':
      return `<svg viewBox="0 0 96 60" xmlns="http://www.w3.org/2000/svg">
        <rect width="96" height="60" rx="6" fill="#164e7a"/>
        <ellipse cx="28" cy="30" rx="20" ry="18" fill="#2a88b5"/>
        <ellipse cx="68" cy="31" rx="22" ry="19" fill="#2a88b5"/>
        <path d="M13 24C16 14 33 13 39 20C44 26 42 40 33 44C23 48 11 42 12 31Z" fill="#ead498"/>
        <path d="M15 24C18 16 32 16 37 22C41 27 39 38 32 42C24 45 14 40 14 30Z" fill="#67b84c"/>
        <path d="M19 23C22 19 30 20 31 27C32 33 25 36 20 33Z" fill="#45923d"/>
        <polygon points="24,25 27,20 30,25" fill="#cbd5e1"/>
        <path d="M51 21C58 12 78 14 84 24C88 33 81 46 69 47C57 48 48 39 50 28Z" fill="#ead498"/>
        <path d="M53 22C59 15 76 16 81 25C85 33 78 43 68 44C59 45 51 37 53 28Z" fill="#67b84c"/>
        <path d="M62 24C67 21 75 24 76 31C76 37 68 39 62 35Z" fill="#45923d"/>
        <polygon points="66,28 70,21 74,28" fill="#e2e8f0"/>
      </svg>`;

    case 'archipelago':
      return `<svg viewBox="0 0 96 60" xmlns="http://www.w3.org/2000/svg">
        <rect width="96" height="60" rx="6" fill="#164e7a"/>
        <circle cx="23" cy="20" r="13" fill="#2a88b5"/>
        <circle cx="52" cy="17" r="11" fill="#2a88b5"/>
        <circle cx="75" cy="26" r="13" fill="#2a88b5"/>
        <circle cx="35" cy="43" r="12" fill="#2a88b5"/>
        <circle cx="64" cy="44" r="10" fill="#2a88b5"/>
        <circle cx="23" cy="20" r="9" fill="#ead498"/><circle cx="23" cy="20" r="6.8" fill="#67b84c"/>
        <circle cx="52" cy="17" r="7.5" fill="#ead498"/><circle cx="52" cy="17" r="5.5" fill="#45923d"/>
        <circle cx="75" cy="26" r="9.5" fill="#ead498"/><circle cx="75" cy="26" r="7" fill="#67b84c"/>
        <circle cx="35" cy="43" r="8.5" fill="#ead498"/><circle cx="35" cy="43" r="6" fill="#3ed5a8"/>
        <circle cx="64" cy="44" r="6.5" fill="#ead498"/><circle cx="64" cy="44" r="4.5" fill="#67b84c"/>
      </svg>`;

    case 'twin_realms':
      return `<svg viewBox="0 0 96 60" xmlns="http://www.w3.org/2000/svg">
        <rect width="96" height="60" rx="6" fill="#164e7a"/>
        <ellipse cx="24" cy="30" rx="19" ry="20" fill="#2a88b5"/>
        <ellipse cx="72" cy="30" rx="19" ry="20" fill="#2a88b5"/>
        <rect x="35" y="23" width="26" height="14" rx="5" fill="#2a88b5"/>
        <rect x="35" y="26" width="26" height="8" rx="3" fill="#ead498"/>
        <rect x="36" y="27.5" width="24" height="5" rx="2" fill="#8d9299"/>
        <circle cx="24" cy="30" r="15" fill="#ead498"/>
        <circle cx="24" cy="30" r="12.5" fill="#67b84c"/>
        <circle cx="21" cy="26" r="5" fill="#45923d"/>
        <circle cx="72" cy="30" r="15" fill="#ead498"/>
        <circle cx="72" cy="30" r="12.5" fill="#b9b84a"/>
        <circle cx="75" cy="33" r="5" fill="#45923d"/>
      </svg>`;

    case 'ring_atoll':
      return `<svg viewBox="0 0 96 60" xmlns="http://www.w3.org/2000/svg">
        <rect width="96" height="60" rx="6" fill="#164e7a"/>
        <circle cx="48" cy="30" r="26" fill="#2a88b5"/>
        <circle cx="48" cy="30" r="22" fill="#ead498"/>
        <circle cx="48" cy="30" r="19" fill="#67b84c"/>
        <circle cx="48" cy="30" r="12" fill="#2a88b5"/>
        <circle cx="48" cy="30" r="9" fill="#164e7a"/>
        <circle cx="48" cy="30" r="5.5" fill="#6a6f78"/>
        <circle cx="48" cy="30" r="2.6" fill="#ff5a1f"/>
        <rect x="44" y="45" width="8" height="9" fill="#2a88b5"/>
      </svg>`;

    case 'sandbox':
      return `<svg viewBox="0 0 96 60" xmlns="http://www.w3.org/2000/svg">
        <rect width="96" height="60" rx="6" fill="#164e7a"/>
        <rect x="7" y="7" width="82" height="46" rx="10" fill="#2a88b5"/>
        <rect x="11" y="10" width="74" height="40" rx="8" fill="#ead498"/>
        <rect x="14" y="13" width="68" height="34" rx="6" fill="#67b84c"/>
        <circle cx="28" cy="24" r="5" fill="#45923d" opacity="0.65"/>
        <circle cx="68" cy="34" r="6" fill="#45923d" opacity="0.65"/>
        <circle cx="49" cy="29" r="3" fill="#84cc16" opacity="0.7"/>
      </svg>`;
  }
}
