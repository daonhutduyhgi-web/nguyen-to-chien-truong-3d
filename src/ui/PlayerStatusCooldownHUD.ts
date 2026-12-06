import { ELEMENT_CONFIGS } from '../constants';
import { ElementType, FighterStatsSnapshot, SkillKey } from '../types';

export type PlayerSide = 'p1' | 'p2';

const HUD_COOLDOWN_KEYS: SkillKey[] = ['Z', 'X', 'C', 'V', 'B', 'F'];

const P2_LOCAL_KEY_MAP: Record<SkillKey, string> = {
  BASIC: 'ENTER',
  Z: '1',
  X: '2',
  C: '3',
  V: '4',
  B: '5',
  F: '6',
};

export function getSkillIconSvg(key: SkillKey, colorHex: string, size = 20): string {
  switch (key) {
    case 'BASIC':
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M18.5 3.5L20.5 5.5L9.5 16.5L7.5 14.5L18.5 3.5Z" fill="${colorHex}" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M5.5 13.5L10.5 18.5" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>
          <path d="M3.5 20.5L7.5 16.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
      `;
    case 'Z':
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 12H18" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
          <path d="M13 6L21 12L13 18L15.5 12L13 6Z" fill="${colorHex}" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M3 8.5H8.5M4.5 15.5H9.5" stroke="${colorHex}" stroke-width="1.7" stroke-linecap="round"/>
        </svg>
      `;
    case 'X':
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.8L19.5 6V11.8C19.5 16.4 16.3 20.1 12 21.5C7.7 20.1 4.5 16.4 4.5 11.8V6L12 2.8Z" fill="${colorHex}38" stroke="${colorHex}" stroke-width="2" stroke-linejoin="round"/>
          <path d="M12 7V16.5M8.2 10.5H15.8" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round"/>
        </svg>
      `;
    case 'C':
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon points="12,3 15.5,19 8.5,19" fill="${colorHex}" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/>
          <polygon points="6,9 9,19 3.5,19" fill="${colorHex}b0" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
          <polygon points="18,9 20.5,19 15,19" fill="${colorHex}b0" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
          <line x1="2.5" y1="20.5" x2="21.5" y2="20.5" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      `;
    case 'V':
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.2" stroke="${colorHex}" stroke-width="1.9" stroke-dasharray="3 2"/>
          <polygon points="12,5.5 15.5,10 19,8.5 16.5,16 7.5,16 5,8.5 8.5,10" fill="${colorHex}55" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/>
          <circle cx="12" cy="12.2" r="2" fill="#ffffff"/>
        </svg>
      `;
    case 'B':
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="6.4" fill="${colorHex}" stroke="#ffffff" stroke-width="1.5"/>
          <ellipse cx="12" cy="12" rx="10.2" ry="4" transform="rotate(-24 12 12)" stroke="#fef08a" stroke-width="1.7"/>
          <circle cx="9.8" cy="9.8" r="1.7" fill="#ffffff" opacity="0.9"/>
        </svg>
      `;
    case 'F':
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 16.5C8.5 16 12.2 13.5 15.5 8.5L20 5L17.5 12.5C15.8 17 11.2 19.5 4 19.5V16.5Z" fill="${colorHex}" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M4 11.5H10.5M5.5 7.5H11" stroke="${colorHex}" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      `;
  }
}

export function getElementLogoSvg(elKey: ElementType, size = 14): string {
  switch (elKey) {
    case 'water':
      // Hệ Băng: Logo bông tuyết pha lê
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 3px rgba(56,189,248,0.6));">
        <path d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17" stroke="#bae6fd" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M9.6 4.4L12 6.8L14.4 4.4M9.6 19.6L12 17.2L14.4 19.6M4.7 10.3L7.4 9.3L6.6 6.5M19.3 13.7L16.6 14.7L17.4 17.5M19.3 10.3L16.6 9.3L17.4 6.5M4.7 13.7L7.4 14.7L6.6 17.5" stroke="#38bdf8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        <polygon points="12,8.8 14.8,12 12,15.2 9.2,12" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.2"/>
      </svg>`;
    case 'hydro':
      // Hệ Thủy: Giọt nước lam biếc & sóng triều
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 3px rgba(37,99,235,0.65));">
        <path d="M12 2.4C12 2.4 18.2 9.6 18.2 14.2C18.2 17.9 15.4 20.8 12 20.8C8.6 20.8 5.8 17.9 5.8 14.2C5.8 9.6 12 2.4 12 2.4Z" fill="#2563eb" stroke="#93c5fd" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M7.6 15.2C9.2 13.8 10.9 14.1 12.2 15.1C13.6 16.2 15.1 16.1 16.5 14.7" stroke="#e0f2fe" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="10.2" cy="11.2" r="1.35" fill="#bae6fd" opacity="0.9"/>
      </svg>`;
    case 'fire':
      // Hệ Hỏa: Ngọn lửa rực cháy
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 3px rgba(249,115,22,0.55));">
        <path d="M12.6 2.2C12.6 2.2 18.6 6.9 18.6 12.8C18.6 17.2 15.5 20.8 12 21.6C8.1 20.8 5.4 17.3 5.4 13.3C5.4 10.5 6.9 8.2 8.5 6.8C8.4 9 9.7 10.2 10.8 10.4C9.9 7.3 11.2 4.2 12.6 2.2Z" fill="#f97316" stroke="#fed7aa" stroke-width="1.35" stroke-linejoin="round"/>
        <path d="M12 11.2C12 11.2 15 13.5 15 16.3C15 18.3 13.6 19.9 12 20.3C10.4 19.9 9 18.3 9 16.3C9 14.2 10.6 12.5 12 11.2Z" fill="#fde047"/>
      </svg>`;
    case 'earth':
      // Hệ Thổ: Khối thạch sơn & tinh thể đá
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 3px rgba(217,119,6,0.45));">
        <polygon points="12,3 17.5,10 21,19.5 3,19.5 6.8,9.5" fill="#92400e" stroke="#f59e0b" stroke-width="1.4" stroke-linejoin="round"/>
        <polygon points="12,3 15.2,10.5 12,19.5 7.5,19.5 9.2,9.8" fill="#d97706"/>
        <path d="M12 3L12 19.5M8.8 12.5L12 15.5L15.4 12" stroke="#fde68a" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    case 'lightning':
      // Hệ Lôi: Tia sét vàng chói
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 3px rgba(250,204,21,0.65));">
        <polygon points="13.8,2 5.2,13.2 11.4,13.2 9.4,22 18.8,10.4 12.6,10.4" fill="#facc15" stroke="#fef9c3" stroke-width="1.3" stroke-linejoin="round"/>
      </svg>`;
    case 'wind':
      // Hệ Phong: Lốc gió xanh ngọc
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 3px rgba(52,211,153,0.55));">
        <path d="M3.5 9.5H15.2C17.2 9.5 18.6 8.1 18.6 6.3C18.6 4.6 17.2 3.3 15.4 3.3C13.8 3.3 12.6 4.3 12.4 5.7" stroke="#6ee7b7" stroke-width="2" stroke-linecap="round"/>
        <path d="M2.8 13.5H17.8C19.8 13.5 21.2 14.9 21.2 16.8C21.2 18.6 19.8 20 17.9 20C16.2 20 14.9 18.9 14.7 17.4" stroke="#10b981" stroke-width="2" stroke-linecap="round"/>
        <path d="M5 17.2H11.5" stroke="#a7f3d0" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    case 'wood':
      // Hệ Mộc: Lá cây sinh khí
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 3px rgba(74,222,128,0.5));">
        <path d="M19.8 4.2C11.5 4.2 5.4 8.5 5.4 15.6C5.4 17.1 5.9 18.4 6.6 19.4C13.7 19.4 19.8 13.8 19.8 4.2Z" fill="#16a34a" stroke="#86efac" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M4.2 20.5C7.6 17.1 12.1 12.6 17.2 7.2M10.5 14.2H14.5M12.6 12V8.8" stroke="#dcfce7" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`;
    case 'spirit':
      // Hệ Âm Dương: Bát quái Âm Dương
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 3px rgba(255,255,255,0.45));">
        <polygon points="12,1 19.8,4.2 23,12 19.8,19.8 12,23 4.2,19.8 1,12 4.2,4.2" fill="#0f172a" stroke="#f8fafc" stroke-width="1.4" stroke-linejoin="round"/>
        <line x1="10.2" y1="2.9" x2="13.8" y2="2.9" stroke="#f8fafc" stroke-width="1.15" stroke-linecap="round"/>
        <line x1="10.2" y1="21.1" x2="13.8" y2="21.1" stroke="#f8fafc" stroke-width="1.15" stroke-linecap="round"/>
        <line x1="2.9" y1="10.2" x2="2.9" y2="13.8" stroke="#f8fafc" stroke-width="1.15" stroke-linecap="round"/>
        <line x1="21.1" y1="10.2" x2="21.1" y2="13.8" stroke="#f8fafc" stroke-width="1.15" stroke-linecap="round"/>
        <line x1="5.2" y1="6.7" x2="7.2" y2="4.7" stroke="#f8fafc" stroke-width="1.1" stroke-linecap="round"/>
        <line x1="16.8" y1="4.7" x2="18.8" y2="6.7" stroke="#f8fafc" stroke-width="1.1" stroke-linecap="round"/>
        <line x1="5.2" y1="17.3" x2="7.2" y2="19.3" stroke="#f8fafc" stroke-width="1.1" stroke-linecap="round"/>
        <line x1="16.8" y1="19.3" x2="18.8" y2="17.3" stroke="#f8fafc" stroke-width="1.1" stroke-linecap="round"/>
        <circle cx="12" cy="12" r="6.3" fill="#ffffff" stroke="#e2e8f0" stroke-width="0.8"/>
        <path d="M12 5.7 A6.3 6.3 0 0 1 12 18.3 A3.15 3.15 0 0 1 12 12 A3.15 3.15 0 0 0 12 5.7 Z" fill="#09090b"/>
        <circle cx="12" cy="8.85" r="1.1" fill="#09090b"/>
        <circle cx="12" cy="15.15" r="1.1" fill="#ffffff"/>
      </svg>`;
    case 'void':
      // Hệ Vô: Lục Nhãn Gojo & Biểu tượng Vô Hạ Hạn
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;filter:drop-shadow(0 0 4px rgba(56,189,248,0.65));">
        <circle cx="12" cy="12" r="9.6" fill="#082f49" stroke="#38bdf8" stroke-width="1.6"/>
        <ellipse cx="12" cy="12" rx="6.6" ry="4.1" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="1.1"/>
        <circle cx="12" cy="12" r="2.7" fill="#0284c7"/>
        <circle cx="12" cy="12" r="1.2" fill="#0f172a"/>
        <circle cx="10.9" cy="10.9" r="0.85" fill="#ffffff"/>
      </svg>`;
  }
}

export function getBurnStatusSvg(size = 16): string {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12.5 2.2C12.5 2.2 18.2 6.8 18.2 12.7C18.2 16.9 15.3 20.5 11.8 21.2C8.1 20.5 5.6 17.2 5.6 13.3C5.6 10.6 7.1 8.4 8.5 7C8.4 9.1 9.6 10.2 10.6 10.3C9.9 7.3 11.2 4.3 12.5 2.2Z" fill="#f97316" stroke="#fed7aa" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M12 11.2C12 11.2 14.8 13.3 14.8 16.1C14.8 18 13.5 19.5 12 19.9C10.5 19.5 9.2 18 9.2 16.1C9.2 14.1 10.7 12.4 12 11.2Z" fill="#fef08a"/>
    </svg>
  `;
}

export function getFrozenStatusSvg(size = 16): string {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2.5V21.5M3.8 7.2L20.2 16.8M20.2 7.2L3.8 16.8" stroke="#e0f2fe" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M9.5 4.8L12 7.3L14.5 4.8M9.5 19.2L12 16.7L14.5 19.2M5.2 10.5L7.8 9.5L7.1 6.8M18.8 13.5L16.2 14.5L16.9 17.2M18.8 10.5L16.2 9.5L16.9 6.8M5.2 13.5L7.8 14.5L7.1 17.2" stroke="#38bdf8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      <polygon points="12,9.2 14.8,12 12,14.8 9.2,12" fill="#7dd3fc" stroke="#ffffff" stroke-width="1.1"/>
    </svg>
  `;
}

export function getSlowStatusSvg(size = 15): string {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="#7dd3fc" stroke-width="1.8" fill="rgba(56,189,248,0.18)"/>
      <path d="M12 7V16M8.5 12.8L12 16.5L15.5 12.8" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

export function getStunStatusSvg(size = 16): string {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-14 12 12)" stroke="#fde047" stroke-width="1.7"/>
      <polygon points="7.5,5.5 8.5,8.2 11.2,8.4 9,10.1 9.8,12.8 7.5,11.2 5.2,12.8 6,10.1 3.8,8.4 6.5,8.2" fill="#fef08a" stroke="#ffffff" stroke-width="0.9"/>
      <polygon points="17.5,10.5 18.2,12.4 20.2,12.6 18.7,13.9 19.2,15.8 17.5,14.7 15.8,15.8 16.3,13.9 14.8,12.6 16.8,12.4" fill="#fde047" stroke="#ffffff" stroke-width="0.8"/>
    </svg>
  `;
}

export function getTrapStatusSvg(size = 15): string {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <polygon points="5,19 8,8 12,5 16.5,8.5 19,19" fill="#d97706" stroke="#fde68a" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M9.5 19L11.8 11.5L14.5 19" stroke="#fef3c7" stroke-width="1.3" stroke-linejoin="round"/>
    </svg>
  `;
}

function getShieldStatusSvg(size = 15): string {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3L19 6.2V12C19 16.5 15.8 19.9 12 21.2C8.2 19.9 5 16.5 5 12V6.2L12 3Z" fill="#2563eb" stroke="#93c5fd" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>
  `;
}

function getKnockbackStatusSvg(): string {
  return `
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9H15.5C17.4 9 18.5 7.8 18.5 6.5C18.5 5.2 17.4 4.2 16 4.2C14.8 4.2 14 5 14 5.8" stroke="#e0f2fe" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M3 13H18.5M14.8 10L19 13L14.8 16" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M5 17H13.5C15 17 16 18 16 19.2C16 20.3 15 21 13.8 21" stroke="#bae6fd" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
  `;
}

function getMobilityStatusSvg(kind: 'fly' | 'skate' | 'armor'): string {
  if (kind === 'fly') {
    return `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3 15C8.5 14.5 13 11 17 5L21 4L18 11.5C15.5 16.5 10.5 18.5 3 18.5V15Z" fill="#fb923c" stroke="#fef08a" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>
    `;
  }
  if (kind === 'skate') {
    return `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 16H17.5C19.5 16 20.5 14.8 21 13.5M6 12H15M8 8H14" stroke="#67e8f9" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `;
  }
  return `
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3L19 6.5V12C19 16.5 15.8 19.8 12 21C8.2 19.8 5 16.5 5 12V6.5L12 3Z" fill="#d97706" stroke="#fde68a" stroke-width="1.5"/>
    </svg>
  `;
}

interface CooldownTileRefs {
  key: SkillKey;
  tile: HTMLDivElement;
  iconWrap: HTMLDivElement;
  keyTag: HTMLSpanElement;
  sweepEl: HTMLDivElement;
  timerEl: HTMLSpanElement;
  lastTimerText: string;
  lastDeg: number;
  lastActiveState: 'ready' | 'cooldown' | 'active';
}

interface PlayerSectionRefs {
  root: HTMLDivElement;
  statusRow: HTMLDivElement;
  cooldownSection: HTMLDivElement;
  cooldownGrid: HTMLDivElement;
  tiles: Map<SkillKey, CooldownTileRefs>;
  element: ElementType;
  useP2Keys: boolean;
  lastStatusSig: string;
  lastIsDummy: boolean;
}

export class PlayerStatusCooldownHUD {
  private sections = new Map<PlayerSide, PlayerSectionRefs>();

  public createPlayerSection(
    side: PlayerSide,
    initialElement: ElementType
  ): { statusRow: HTMLDivElement; cooldownRoot: HTMLDivElement } {
    const cooldownRoot = document.createElement('div');
    cooldownRoot.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-top:4px;';

    // Status effects strip positioned directly ABOVE the player/enemy health bar card
    const statusRow = document.createElement('div');
    statusRow.className =
      side === 'p2' ? 'hud-status-strip hud-status-strip-right' : 'hud-status-strip';

    // Compact active cooldowns strip
    const cooldownSection = document.createElement('div');
    cooldownSection.style.cssText = 'display:flex;flex-direction:column;gap:3px;';

    const cooldownGrid = document.createElement('div');
    cooldownGrid.style.cssText = 'display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;';

    const tiles = new Map<SkillKey, CooldownTileRefs>();
    const cfg = ELEMENT_CONFIGS[initialElement];

    for (const key of HUD_COOLDOWN_KEYS) {
      const tile = document.createElement('div');
      tile.style.cssText =
        'position:relative;height:30px;border-radius:6px;background:rgba(15,23,42,0.88);border:1px solid rgba(255,255,255,0.16);display:flex;align-items:center;justify-content:center;overflow:hidden;transition:border-color 0.14s ease, box-shadow 0.14s ease, background-color 0.14s ease;';

      const iconWrap = document.createElement('div');
      iconWrap.style.cssText =
        'display:flex;align-items:center;justify-content:center;pointer-events:none;transition:opacity 0.12s ease, transform 0.12s ease;';
      iconWrap.innerHTML = getSkillIconSvg(key, cfg.colorHex, 15);

      const keyTag = document.createElement('span');
      keyTag.className = 'font-display';
      keyTag.style.cssText =
        'position:absolute;top:1px;left:2px;font-size:8px;font-weight:800;line-height:1;color:#cbd5e1;text-shadow:0 1px 2px rgba(0,0,0,0.95);z-index:3;pointer-events:none;';
      keyTag.textContent = key;

      const sweepEl = document.createElement('div');
      sweepEl.style.cssText =
        'position:absolute;inset:0;display:none;pointer-events:none;z-index:2;';

      const timerEl = document.createElement('span');
      timerEl.className = 'tabular-nums font-display';
      timerEl.style.cssText =
        'position:absolute;inset:0;display:none;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#ffffff;text-shadow:0 1px 4px rgba(0,0,0,1), 0 0 8px rgba(0,0,0,0.95);z-index:4;pointer-events:none;';

      tile.append(iconWrap, keyTag, sweepEl, timerEl);
      cooldownGrid.appendChild(tile);

      tiles.set(key, {
        key,
        tile,
        iconWrap,
        keyTag,
        sweepEl,
        timerEl,
        lastTimerText: '',
        lastDeg: -1,
        lastActiveState: 'ready',
      });
    }

    cooldownSection.append(cooldownGrid);
    cooldownRoot.append(cooldownSection);

    const refs: PlayerSectionRefs = {
      root: cooldownRoot,
      statusRow,
      cooldownSection,
      cooldownGrid,
      tiles,
      element: initialElement,
      useP2Keys: false,
      lastStatusSig: '',
      lastIsDummy: false,
    };
    this.sections.set(side, refs);
    this.applyTilePalette(refs, initialElement, false);
    this.renderIdleStatus(statusRow);
    return { statusRow, cooldownRoot };
  }

  public configurePlayer(side: PlayerSide, element: ElementType, useP2Keys = false) {
    const refs = this.sections.get(side);
    if (!refs) return;
    if (refs.element === element && refs.useP2Keys === useP2Keys) return;
    refs.element = element;
    refs.useP2Keys = useP2Keys;
    this.applyTilePalette(refs, element, useP2Keys);
  }

  private applyTilePalette(refs: PlayerSectionRefs, element: ElementType, useP2Keys: boolean) {
    const cfg = ELEMENT_CONFIGS[element];
    refs.tiles.forEach((t, key) => {
      t.iconWrap.innerHTML = getSkillIconSvg(key, cfg.colorHex, 15);
      t.keyTag.textContent = useP2Keys ? P2_LOCAL_KEY_MAP[key] : key;
      t.tile.title = `${cfg.skills[key].name} (${cfg.skills[key].damageText})`;
      if (t.lastActiveState === 'ready') {
        t.tile.style.borderColor = `${cfg.colorHex}66`;
      }
    });
  }

  public updatePlayer(
    side: PlayerSide,
    snapshot: FighterStatsSnapshot,
    cooldowns: Record<string, number>,
    holdFActive: boolean,
    useP2Keys = false
  ) {
    const refs = this.sections.get(side);
    if (!refs) return;

    if (refs.element !== snapshot.element || refs.useP2Keys !== useP2Keys) {
      this.configurePlayer(side, snapshot.element, useP2Keys);
    }

    this.updateStatusRow(refs, snapshot);

    if (snapshot.isDummy !== refs.lastIsDummy) {
      refs.lastIsDummy = snapshot.isDummy;
      refs.cooldownSection.style.display = snapshot.isDummy ? 'none' : 'flex';
    }
    if (snapshot.isDummy) return;

    const cfg = ELEMENT_CONFIGS[snapshot.element];
    refs.tiles.forEach((t, key) => {
      const isActiveChannel =
        (key === 'F' && holdFActive) ||
        (key === 'C' && snapshot.element === 'lightning' && Boolean(snapshot.isChannelingLightningC)) ||
        (key === 'V' &&
          ((snapshot.element === 'fire' && Boolean(snapshot.isChannelingFireV)) ||
            (snapshot.element === 'lightning' && Boolean(snapshot.isChannelingLightningV))));
      if (
        key === 'F' ||
        (key === 'C' && snapshot.element === 'lightning') ||
        (key === 'V' && (snapshot.element === 'fire' || snapshot.element === 'lightning'))
      ) {
        const rem = cooldowns[key] ?? 0;
        if (isActiveChannel || rem <= 0.05) {
          const nextState = isActiveChannel ? 'active' : 'ready';
          if (t.lastActiveState !== nextState) {
            t.lastActiveState = nextState;
            t.lastTimerText = '';
            t.lastDeg = -1;
            t.sweepEl.style.display = 'none';
            t.timerEl.style.display = 'none';
            t.iconWrap.style.opacity = '1';
            if (isActiveChannel) {
              t.tile.style.borderColor = cfg.colorHex;
              t.tile.style.background = `${cfg.colorHex}2e`;
              t.tile.style.boxShadow = `0 0 12px ${cfg.colorHex}66`;
            } else {
              t.tile.style.borderColor = `${cfg.colorHex}66`;
              t.tile.style.background = 'rgba(15,23,42,0.88)';
              t.tile.style.boxShadow = 'none';
            }
          }
          return;
        }
      }

      const rem = cooldowns[key] ?? 0;
      const maxCd = Math.max(0.5, cfg.skills[key].cooldown || 1);

      if (rem > 0.05) {
        const timerText = rem < 1 ? rem.toFixed(1) : `${Math.ceil(rem)}`;
        const ratio = Math.min(1, Math.max(0, rem / maxCd));
        const deg = Math.round(ratio * 360);

        if (t.lastActiveState !== 'cooldown') {
          t.lastActiveState = 'cooldown';
          t.sweepEl.style.display = 'block';
          t.timerEl.style.display = 'flex';
          t.iconWrap.style.opacity = '0.32';
          t.tile.style.borderColor = 'rgba(148,163,184,0.34)';
          t.tile.style.background = 'rgba(2,6,23,0.92)';
          t.tile.style.boxShadow = 'none';
        }
        if (t.lastDeg !== deg) {
          t.lastDeg = deg;
          t.sweepEl.style.background = `conic-gradient(rgba(2,6,23,0.86) 0deg ${deg}deg, rgba(15,23,42,0.28) ${deg}deg 360deg)`;
        }
        if (t.lastTimerText !== timerText) {
          t.lastTimerText = timerText;
          t.timerEl.textContent = timerText;
        }
      } else if (t.lastActiveState !== 'ready') {
        t.lastActiveState = 'ready';
        t.lastTimerText = '';
        t.lastDeg = -1;
        t.sweepEl.style.display = 'none';
        t.timerEl.style.display = 'none';
        t.iconWrap.style.opacity = '1';
        t.tile.style.borderColor = `${cfg.colorHex}66`;
        t.tile.style.background = 'rgba(15,23,42,0.88)';
        t.tile.style.boxShadow = 'none';
      }
    });
  }

  private updateStatusRow(refs: PlayerSectionRefs, s: FighterStatsSnapshot) {
    const trapT = (s.trappedRemaining ?? 0) > 0.05 ? s.trappedRemaining!.toFixed(1) : '';
    const stunT = s.stunRemaining > 0.05 ? s.stunRemaining.toFixed(1) : '';
    const breakLockT = (s.blockBreakLockRemaining ?? 0) > 0.05 ? s.blockBreakLockRemaining!.toFixed(1) : '';
    const lagT = (s.comboEndLagRemaining ?? 0) > 0.05 ? s.comboEndLagRemaining!.toFixed(1) : '';
    const blockFlag = s.isBlocking ? '1' : '0';
    const kbFlag = s.isKnockedBack ? '1' : '0';
    const burnT = s.burnRemaining > 0.05 ? s.burnRemaining.toFixed(1) : '';
    const frostT = (s.frostRemaining ?? 0) > 0.05 ? s.frostRemaining!.toFixed(1) : '';
    const freezeT = s.frozenRemaining > 0.05 ? s.frozenRemaining.toFixed(1) : '';
    const slowT = s.slowRemaining > 0.05 ? s.slowRemaining.toFixed(1) : '';
    const slowPct = slowT && (s.slowFactor ?? 0) > 0.05 ? `${Math.round(s.slowFactor! * 100)}` : '';
    const windFlyT =
      s.element === 'wind' && s.isFlying && (s.windFlightRemaining ?? 0) > 0.05
        ? s.windFlightRemaining!.toFixed(1)
        : '';
    const fireFlyT =
      s.element === 'fire' && s.isFlying && (s.fireFlightRemaining ?? 0) > 0.05
        ? s.fireFlightRemaining!.toFixed(1)
        : '';
    const woodFlyT =
      s.element === 'wood' && s.isFlying && (s.woodFlightRemaining ?? 0) > 0.05
        ? s.woodFlightRemaining!.toFixed(1)
        : '';
    const spiritFlyT =
      s.element === 'spirit' && s.isFlying && (s.spiritFlightRemaining ?? 0) > 0.05
        ? s.spiritFlightRemaining!.toFixed(1)
        : '';
    const hydroFlyT =
      s.element === 'hydro' && s.isFlying && (s.hydroFlightRemaining ?? 0) > 0.05
        ? s.hydroFlightRemaining!.toFixed(1)
        : '';
    const voidFlyT =
      s.element === 'void' && s.isFlying && (s.voidFlightRemaining ?? 0) > 0.05
        ? s.voidFlightRemaining!.toFixed(1)
        : '';
    const armorFlag = s.isChargingArmor ? '1' : '0';
    const fireVFlag = s.element === 'fire' && s.isChannelingFireV ? '1' : '0';
    const lightCFlag = s.element === 'lightning' && s.isChannelingLightningC ? '1' : '0';
    const lightVFlag = s.element === 'lightning' && s.isChannelingLightningV ? '1' : '0';
    const lightCloakT =
      (s.lightningXCloakRemaining ?? 0) > 0.05 ? s.lightningXCloakRemaining!.toFixed(1) : '';
    const lightSpdT =
      (s.lightningSpeedBuffRemaining ?? 0) > 0.05 ? s.lightningSpeedBuffRemaining!.toFixed(1) : '';
    const sig = `${trapT}|${stunT}|${breakLockT}|${lagT}|${blockFlag}|${kbFlag}|${burnT}|${frostT}|${freezeT}|${slowT}:${slowPct}|${s.isFlying ? 1 : 0}|${windFlyT}|${fireFlyT}|${woodFlyT}|${spiritFlyT}|${hydroFlyT}|${voidFlyT}|${s.isSkating ? 1 : 0}|${armorFlag}|${fireVFlag}|${lightCFlag}|${lightVFlag}|${lightCloakT}|${lightSpdT}`;
    if (sig === refs.lastStatusSig) return;
    refs.lastStatusSig = sig;

    const parts = buildStatusPillsParts(s, false);

    if (parts.length === 0) {
      this.renderIdleStatus(refs.statusRow);
    } else {
      refs.statusRow.innerHTML = parts.join('');
    }
  }

  private renderIdleStatus(statusRow: HTMLDivElement) {
    statusRow.innerHTML = '';
  }
}

function buildStatusPillsParts(s: FighterStatsSnapshot, micro: boolean): string[] {
  const parts: string[] = [];
  const pad = micro ? '1px 5px' : '2px 7px';
  const fs = micro ? '9px' : '10px';
  const iconSize = micro ? 12 : 14;
  const cls = micro ? '' : 'hud-status-pill';
  const trapT = (s.trappedRemaining ?? 0) > 0.05 ? s.trappedRemaining!.toFixed(1) : '';
  const stunT = s.stunRemaining > 0.05 ? s.stunRemaining.toFixed(1) : '';
  const breakLockT = (s.blockBreakLockRemaining ?? 0) > 0.05 ? s.blockBreakLockRemaining!.toFixed(1) : '';
  const lagT = (s.comboEndLagRemaining ?? 0) > 0.05 ? s.comboEndLagRemaining!.toFixed(1) : '';
  const burnT = s.burnRemaining > 0.05 ? s.burnRemaining.toFixed(1) : '';
  const frostT = (s.frostRemaining ?? 0) > 0.05 ? s.frostRemaining!.toFixed(1) : '';
  const freezeT = s.frozenRemaining > 0.05 ? s.frozenRemaining.toFixed(1) : '';
  const slowT = s.slowRemaining > 0.05 ? s.slowRemaining.toFixed(1) : '';
  const slowPct = (s.slowFactor ?? 0) > 0.08 ? ` ${Math.round(s.slowFactor! * 100)}%` : '';
  const windFlyT =
    s.element === 'wind' && s.isFlying && (s.windFlightRemaining ?? 0) > 0.05
      ? s.windFlightRemaining!.toFixed(1)
      : '';
  const fireFlyT =
    s.element === 'fire' && s.isFlying && (s.fireFlightRemaining ?? 0) > 0.05
      ? s.fireFlightRemaining!.toFixed(1)
      : '';
  const woodFlyT =
    s.element === 'wood' && s.isFlying && (s.woodFlightRemaining ?? 0) > 0.05
      ? s.woodFlightRemaining!.toFixed(1)
      : '';
  const spiritFlyT =
    s.element === 'spirit' && s.isFlying && (s.spiritFlightRemaining ?? 0) > 0.05
      ? s.spiritFlightRemaining!.toFixed(1)
      : '';
  const hydroFlyT =
    s.element === 'hydro' && s.isFlying && (s.hydroFlightRemaining ?? 0) > 0.05
      ? s.hydroFlightRemaining!.toFixed(1)
      : '';
  const voidFlyT =
    s.element === 'void' && s.isFlying && (s.voidFlightRemaining ?? 0) > 0.05
      ? s.voidFlightRemaining!.toFixed(1)
      : '';

  if (freezeT) {
    parts.push(
      `<span class="${cls} hud-status-freeze" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(8,47,73,0.94);border:1px solid #38bdf8;color:#e0f2fe;font-size:${fs};font-weight:800;">${getFrozenStatusSvg(iconSize)} BĂNG ${freezeT}s</span>`
    );
  }
  if (frostT) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(12,74,110,0.92);border:1px solid #7dd3fc;color:#bae6fd;font-size:${fs};font-weight:800;">❄️ TÊ CÓNG ${frostT}s</span>`
    );
  }
  if (burnT) {
    parts.push(
      `<span class="${cls} hud-status-burn" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(124,29,18,0.92);border:1px solid #fb923c;color:#ffedd5;font-size:${fs};font-weight:800;">${getBurnStatusSvg(iconSize)} CHÁY ${burnT}s</span>`
    );
  }
  if (stunT) {
    parts.push(
      `<span class="${cls} hud-status-stun" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(113,63,18,0.94);border:1px solid #facc15;color:#fef9c3;font-size:${fs};font-weight:800;">${getStunStatusSvg(iconSize)} CHOÁNG ${stunT}s</span>`
    );
  }
  if (trapT) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(120,53,15,0.94);border:1px solid #f59e0b;color:#fef3c7;font-size:${fs};font-weight:800;">${getTrapStatusSvg(iconSize)} KHÓNG CHẾ ${trapT}s</span>`
    );
  }
  if (slowT) {
    parts.push(
      `<span class="${cls} hud-status-slow" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(15,23,42,0.92);border:1px solid rgba(125,211,252,0.75);color:#bae6fd;font-size:${fs};font-weight:800;">${getSlowStatusSvg(iconSize)} CHẬM${slowPct} ${slowT}s</span>`
    );
  }
  if (s.isBlocking) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(30,58,138,0.92);border:1px solid #60a5fa;color:#dbeafe;font-size:${fs};font-weight:800;">${getShieldStatusSvg(iconSize)} ĐỠ</span>`
    );
  }
  if (breakLockT) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(136,19,55,0.92);border:1px solid #fb7185;color:#ffe4e6;font-size:${fs};font-weight:800;">💔 VỠ ${breakLockT}s</span>`
    );
  }
  if (lagT) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(51,65,85,0.92);border:1px solid #94a3b8;color:#f1f5f9;font-size:${fs};font-weight:800;">⏱️ KHỰNG ${lagT}s</span>`
    );
  }
  if (s.isKnockedBack) {
    parts.push(
      `<span class="${cls} hud-status-knockback" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(15,23,42,0.92);border:1px solid #e2e8f0;color:#f8fafc;font-size:${fs};font-weight:800;">${micro ? '💨' : getKnockbackStatusSvg()} ĐẨY LÙI</span>`
    );
  }
  if (s.isFlying) {
    const isWind = s.element === 'wind';
    const isWood = s.element === 'wood';
    const isSpirit = s.element === 'spirit';
    const isHydro = s.element === 'hydro';
    const isVoid = s.element === 'void';
    const bg = isWood
      ? 'rgba(20,83,45,0.9)'
      : isWind
        ? 'rgba(6,78,59,0.88)'
        : isSpirit
          ? 'rgba(30,58,138,0.9)'
          : isHydro
            ? 'rgba(8,47,73,0.92)'
            : isVoid
              ? 'rgba(14,116,144,0.92)'
              : 'rgba(67,20,7,0.85)';
    const border = isWood
      ? 'rgba(74,222,128,0.8)'
      : isWind
        ? 'rgba(52,211,153,0.75)'
        : isSpirit
          ? 'rgba(59,130,246,0.85)'
          : isHydro
            ? 'rgba(56,189,248,0.88)'
            : isVoid
              ? 'rgba(125,211,252,0.92)'
              : 'rgba(251,146,60,0.65)';
    const color = isWood
      ? '#bbf7d0'
      : isWind
        ? '#a7f3d0'
        : isSpirit
          ? '#bfdbfe'
          : isHydro
            ? '#bae6fd'
            : isVoid
              ? '#e0f2fe'
              : '#fed7aa';
    const flyT = isWood
      ? woodFlyT
      : isWind
        ? windFlyT
        : isSpirit
          ? spiritFlyT
          : isHydro
            ? hydroFlyT
            : isVoid
              ? voidFlyT
              : fireFlyT;
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:${bg};border:1px solid ${border};color:${color};font-size:${fs};font-weight:700;">${isWood ? '🐉' : isSpirit ? '🔷' : isHydro ? '💧' : isVoid ? '♾️' : micro ? '🪽' : getMobilityStatusSvg('fly')} BAY${flyT ? ` ${flyT}s` : ''}</span>`
    );
  }
  if (s.isSkating) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(8,51,68,0.85);border:1px solid rgba(103,232,249,0.65);color:#cffafe;font-size:${fs};font-weight:700;">${micro ? '🧊' : getMobilityStatusSvg('skate')} LƯỚT</span>`
    );
  }
  if (s.isChargingArmor) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(69,26,3,0.85);border:1px solid rgba(245,158,11,0.7);color:#fde68a;font-size:${fs};font-weight:700;">${micro ? '🪨' : getMobilityStatusSvg('armor')} GIÁP ĐÁ</span>`
    );
  }
  if (s.element === 'fire' && s.isChannelingFireV) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(124,29,18,0.9);border:1px solid #fb923c;color:#fef08a;font-size:${fs};font-weight:800;">🔥 PHUN LỬA</span>`
    );
  }
  if ((s.lightningXCloakRemaining ?? 0) > 0.05) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(133,77,14,0.94);border:1px solid #facc15;color:#fef08a;font-size:${fs};font-weight:800;">⚡ LÔI GIÁP ${s.lightningXCloakRemaining!.toFixed(1)}s</span>`
    );
  }
  if ((s.lightningSpeedBuffRemaining ?? 0) > 0.05) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(113,63,18,0.92);border:1px solid #fde047;color:#fef9c3;font-size:${fs};font-weight:800;">⚡ +50% TỐC ${s.lightningSpeedBuffRemaining!.toFixed(1)}s</span>`
    );
  }
  if (s.element === 'lightning' && s.isChannelingLightningC) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(113,63,18,0.92);border:1px solid #fde047;color:#fef9c3;font-size:${fs};font-weight:800;">⚡ LÔI VŨ C</span>`
    );
  }
  if (s.element === 'lightning' && s.isChannelingLightningV) {
    parts.push(
      `<span class="${cls}" style="display:inline-flex;align-items:center;gap:3px;padding:${pad};border-radius:6px;background:rgba(113,63,18,0.92);border:1px solid #facc15;color:#fef08a;font-size:${fs};font-weight:800;">⚡ ĐẠI LÔI V</span>`
    );
  }

  return parts;
}

export function renderCompactPartyCardHtml(s: FighterStatsSnapshot): string {
  const pc = ELEMENT_CONFIGS[s.element];
  const pct = Math.max(0, Math.min(100, (s.hp / Math.max(1, s.maxHp)) * 100));
  const dead = s.hp <= 0;
  const statusPills = dead
    ? `<span style="padding:1px 5px;border-radius:5px;background:rgba(127,29,29,0.9);border:1px solid #ef4444;color:#fecaca;font-size:9px;font-weight:800;">💀 HẠ GỤC</span>`
    : buildStatusPillsParts(s, true).join('');

  const cooldownHtml = dead
    ? ''
    : `<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:2px;margin-top:3px;">
        ${HUD_COOLDOWN_KEYS.map((key) => {
          const rem = s.cooldowns?.[key] ?? 0;
          const activeChannel =
            (key === 'F' &&
              (s.isFlying ||
                s.isSkating ||
                s.isChargingArmor ||
                (s.element === 'lightning' && (s.lightningFCharges ?? 0) > 0) ||
                (s.element === 'void' && (s.voidFCharges ?? 0) > 0))) ||
            (key === 'C' && s.element === 'lightning' && Boolean(s.isChannelingLightningC)) ||
            (key === 'V' &&
              ((s.element === 'fire' && Boolean(s.isChannelingFireV)) ||
                (s.element === 'lightning' && Boolean(s.isChannelingLightningV))));
          const ready = activeChannel || rem <= 0.05;
          const label = activeChannel ? 'ON' : ready ? key : rem < 1 ? rem.toFixed(1) : `${Math.ceil(rem)}`;
          const bg = activeChannel
            ? `${pc.colorHex}36`
            : ready
              ? 'rgba(15,23,42,0.88)'
              : 'rgba(2,6,23,0.95)';
          const border = activeChannel
            ? pc.colorHex
            : ready
              ? `${pc.colorHex}66`
              : 'rgba(148,163,184,0.28)';
          const txtColor = activeChannel ? '#ffffff' : ready ? pc.colorHex : '#fbbf24';
          return `<div style="height:16px;border-radius:4px;background:${bg};border:1px solid ${border};display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:800;color:${txtColor};" class="tabular-nums font-display">${label}</div>`;
        }).join('')}
      </div>`;

  return `
    <div style="display:flex;flex-direction:column;gap:2px;">
      ${statusPills ? `<div style="display:flex;align-items:center;gap:3px;flex-wrap:wrap;">${statusPills}</div>` : ''}
      <div class="hud-panel" style="padding:5px 7px;border-radius:8px;opacity:${dead ? 0.56 : 1};border-color:${pc.colorHex}55;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;margin-bottom:3px;">
          <span style="display:inline-flex;align-items:center;gap:4px;min-width:0;font-size:10px;font-weight:700;color:${pc.colorHex};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${getElementLogoSvg(s.element, 11)}<span style="overflow:hidden;text-overflow:ellipsis;">${s.name} · ${pc.name}</span></span>
          <span class="tabular-nums font-display" style="font-size:10px;font-weight:800;color:${dead ? '#fb7185' : '#e2e8f0'};">${dead ? '0' : s.hp}/${s.maxHp}</span>
        </div>
        <div style="height:4px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;">
          <div style="height:100%;width:${pct}%;background:${pc.colorHex};transition:width 0.12s ease;"></div>
        </div>
        ${cooldownHtml}
      </div>
    </div>
  `;
}
