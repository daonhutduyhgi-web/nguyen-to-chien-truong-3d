import * as THREE from 'three';
import {
  ARENA_THEMES,
  ELEMENT_CONFIGS,
  ELEMENT_ORDER,
  PVE_DIFFICULTIES,
  PVE_DIFFICULTY_ORDER,
  SACRED_BEAST_ORDER,
  SACRED_BEASTS,
  SKILL_ORDER,
} from '../constants';
import {
  ArenaTheme,
  BossHudSnapshot,
  BossPartyMode,
  DamagePopupEvent,
  ElementType,
  FighterStatsSnapshot,
  FighterTeamRole,
  GameMode,
  GamePhase,
  LanRoomInfo,
  MatchEndSummary,
  OnlineRoomSummary,
  PlatformMode,
  PlayerSlotId,
  PveDifficulty,
  PveSubMode,
  PvpOpponentType,
  SacredBeastId,
  SiegeHudSnapshot,
  SkillKey,
} from '../types';
import { getPublicAppOrigin, isAiStudioDevHost } from '../net/LanClient';
import {
  getBurnStatusSvg,
  getElementLogoSvg,
  getFrozenStatusSvg,
  getSkillIconSvg,
  getSlowStatusSvg,
  getStunStatusSvg,
  getTrapStatusSvg,
  PlayerStatusCooldownHUD,
  renderCompactPartyCardHtml,
} from './PlayerStatusCooldownHUD';

interface FloatingPopup {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  age: number;
  life: number;
  baseScale: number;
}

function getElementSwatchHtml(elKey: ElementType, size = 14): string {
  return getElementLogoSvg(elKey, size);
}

export interface LobbySelection {
  element: ElementType;
  opponentElement: ElementType;
  pvpSlotElements: [ElementType, ElementType, ElementType];
  pvpSlotRoles: [FighterTeamRole, FighterTeamRole, FighterTeamRole];
  bossAllyElements: [ElementType, ElementType, ElementType];
  mode: GameMode;
  pvpType: PvpOpponentType;
  pvpPlayerCount: 2 | 3 | 4;
  theme: ArenaTheme;
  pveDifficulty: PveDifficulty;
  pveSubMode: PveSubMode;
  bossId: SacredBeastId;
  bossPartyMode: BossPartyMode;
  bossPlayerCount: 1 | 2 | 3 | 4;
  siegePlayerCount: 1 | 2 | 3;
  siegeAllyElements: [ElementType, ElementType];
  platformMode: PlatformMode;
  lowDetailMode: boolean;
  playerName: string;
}

export interface HUDCallbacks {
  onSelectElement: (el: ElementType) => void;
  onSelectOpponentElement: (el: ElementType) => void;
  onSelectPvpSlotElement: (slotIndex: 0 | 1 | 2, el: ElementType) => void;
  onSelectPvpSlotRole: (slotIndex: 0 | 1 | 2, role: FighterTeamRole) => void;
  onSelectBossAllyElement: (slotIndex: 0 | 1 | 2, el: ElementType) => void;
  onSelectTheme: (theme: ArenaTheme) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectPvpType: (pvpType: PvpOpponentType) => void;
  onSelectPvpPlayerCount: (count: 2 | 3 | 4) => void;
  onSelectPveDifficulty: (difficulty: PveDifficulty) => void;
  onSelectPveSubMode: (subMode: PveSubMode) => void;
  onSelectBoss: (beastId: SacredBeastId) => void;
  onSelectBossPartyMode: (partyMode: BossPartyMode) => void;
  onSelectBossPlayerCount: (count: 1 | 2 | 3 | 4) => void;
  onSelectSiegePlayerCount: (count: 1 | 2 | 3) => void;
  onSelectSiegeAllyElement: (slotIndex: 0 | 1, el: ElementType) => void;
  onPlayerNameChange: (name: string) => void;
  onLanCreateRoom: (isPublic: boolean) => void;
  onLanQuickJoin: () => void;
  onLanRefreshRooms: () => void;
  onLanTogglePublic: (isPublic: boolean) => void;
  onLanJoinRoom: (code: string) => void;
  onLanLeaveRoom: () => void;
  onStartGame: () => void;
  onResumeGame: () => void;
  onRestartGame: () => void;
  onReturnLobby: () => void;
  onTogglePause: () => void;
  onToggleMute: () => boolean;
  onToggleElementalLighting: () => boolean;
  onToggleLowDetail: () => boolean;
  onTriggerSkillClick: (key: SkillKey) => void;
  onTestResetCooldowns: () => void;
  onPlatformToggle: (mode: PlatformMode) => void;
  onPeMove: (x: number, y: number) => void;
  onPeCameraDelta: (dx: number, dy: number) => void;
  onPeBasic: () => void;
  onPeJump: () => void;
  onPeSkillPress: (key: SkillKey) => void;
  onPeSkillRelease: (key: SkillKey) => void;
  onPeShiftLock: () => void;
  onPeRecenterCamera: () => void;
  onPeBlockChange: (blocking: boolean) => void;
  onToggleTargetLock: () => void;
}

const _projVec = new THREE.Vector3();

export class GameHUD {
  private root: HTMLElement;
  private cb: HUDCallbacks;
  private selection: LobbySelection;

  private lobbyEl!: HTMLDivElement;
  private hudEl!: HTMLDivElement;
  private modalEl!: HTMLDivElement;
  private popupLayer!: HTMLDivElement;
  private crosshairEl!: HTMLDivElement;

  // Lobby dynamic refs
  private elementBtns = new Map<ElementType, HTMLButtonElement>();
  private modeBtns = new Map<GameMode, HTMLButtonElement>();
  private themeBtns = new Map<ArenaTheme, HTMLButtonElement>();
  private envRowEl!: HTMLDivElement;
  private siegeMapNoticeEl!: HTMLDivElement;
  private pvpSubRow!: HTMLDivElement;
  private pvpTypeBtns = new Map<PvpOpponentType, HTMLButtonElement>();
  private pvpCountRow!: HTMLDivElement;
  private pvpCountBtns = new Map<2 | 3 | 4, HTMLButtonElement>();
  private pveSubRow!: HTMLDivElement;
  private pveSubBtns = new Map<PveSubMode, HTMLButtonElement>();
  private difficultySection!: HTMLDivElement;
  private difficultyBtns = new Map<PveDifficulty, HTMLButtonElement>();
  private difficultyDescEl!: HTMLDivElement;
  private bossSelectPanel!: HTMLDivElement;
  private bossBtns = new Map<SacredBeastId, HTMLButtonElement>();
  private bossPreviewBox!: HTMLDivElement;
  private bossPartyPanel!: HTMLDivElement;
  private bossPartyModeBtns = new Map<BossPartyMode, HTMLButtonElement>();
  private bossCountRow!: HTMLDivElement;
  private bossCountBtns = new Map<1 | 2 | 3 | 4, HTMLButtonElement>();
  private bossAllySection!: HTMLDivElement;
  private bossAllyRows: {
    row: HTMLDivElement;
    elBtns: Map<ElementType, HTMLButtonElement>;
  }[] = [];
  private siegePartyPanel!: HTMLDivElement;
  private siegeCountBtns = new Map<1 | 2 | 3, HTMLButtonElement>();
  private siegeAllySection!: HTMLDivElement;
  private siegeAllyRows: {
    row: HTMLDivElement;
    elBtns: Map<ElementType, HTMLButtonElement>;
  }[] = [];
  private oppElementRow!: HTMLDivElement;
  private oppElementLabelEl!: HTMLDivElement;
  private oppElementBtns = new Map<ElementType, HTMLButtonElement>();
  private pvpSlotsSection!: HTMLDivElement;
  private pvpSlotRows: {
    row: HTMLDivElement;
    roleBtn: HTMLButtonElement;
    elBtns: Map<ElementType, HTMLButtonElement>;
  }[] = [];
  private lanPanel!: HTMLDivElement;
  private lanActionsRow!: HTMLDivElement;
  private lanJoinInput!: HTMLInputElement;
  private lanStatusBox!: HTMLDivElement;
  private lanStatusText!: HTMLDivElement;
  private lanUrlHint!: HTMLDivElement;
  private lanNoticeEl!: HTMLDivElement;
  private lanErrorEl!: HTMLDivElement;
  private onlineServerBadgeEl!: HTMLSpanElement;
  private onlineNameInput!: HTMLInputElement;
  private onlineQuickJoinBtn!: HTMLButtonElement;
  private onlineCreateRoomBtn!: HTMLButtonElement;
  private onlineJoinRoomBtn!: HTMLButtonElement;
  private onlinePublicToggleBtn!: HTMLButtonElement;
  private onlineRoomListEl!: HTMLDivElement;
  private onlineCopyLinkBtn!: HTMLButtonElement;
  private onlineHostVisibilityBtn!: HTMLButtonElement;
  private startBtn!: HTMLButtonElement;
  private heroTitleEl!: HTMLDivElement;
  private heroWeaponEl!: HTMLDivElement;
  private heroSummaryEl!: HTMLDivElement;
  private skillPreviewList!: HTMLDivElement;
  private atmosphereLabelEl!: HTMLDivElement;
  private elementalLightingBtn!: HTMLButtonElement;
  private lobbyPlatformBtn!: HTMLButtonElement;
  private lobbyLowDetailBtn!: HTMLButtonElement;

  // Online / Multiplayer state mirrored for UI
  private lanSlot: PlayerSlotId | null = null;
  private lanRoomInfo: LanRoomInfo | null = null;
  private lanIps: string[] = [];
  private onlinePublicRooms: OnlineRoomSummary[] = [];
  private onlineConnected = false;
  private createRoomIsPublic = true;
  private copyResetTimer: number | null = null;

  // In-game HUD refs
  private p1NameEl!: HTMLSpanElement;
  private p1HpFill!: HTMLDivElement;
  private p1HpText!: HTMLSpanElement;
  private pveLeftPartyEl!: HTMLDivElement;

  private p2Card!: HTMLDivElement;
  private p2NameEl!: HTMLSpanElement;
  private p2HpFill!: HTMLDivElement;
  private p2HpText!: HTMLSpanElement;
  private dummyStatsEl!: HTMLDivElement;
  private pvpRightPartyEl!: HTMLDivElement;
  private partyRosterEl!: HTMLDivElement;
  private lastLeftPartyHtml = '';
  private lastRightPartyHtml = '';

  // Boss HUD refs
  private bossCard!: HTMLDivElement;
  private bossNameEl!: HTMLSpanElement;
  private bossMetaEl!: HTMLSpanElement;
  private bossPhaseBadgeEl!: HTMLSpanElement;
  private bossHpTextEl!: HTMLSpanElement;
  private bossHpFillEl!: HTMLDivElement;
  private bossStatusRowEl!: HTMLDivElement;
  private bossSkillsRowEl!: HTMLDivElement;
  private bossTelegraphBanner!: HTMLDivElement;
  private bossTelegraphTitleEl!: HTMLDivElement;
  private bossTelegraphFillEl!: HTMLDivElement;

  // Siege Gate & Wave HUD refs
  private siegeHudBar!: HTMLDivElement;
  private siegeWaveBadgeEl!: HTMLSpanElement;
  private siegeRemainingEl!: HTMLSpanElement;
  private siegeGateHpTextEl!: HTMLSpanElement;
  private siegeGateHpFillEl!: HTMLDivElement;
  private siegeWaveSubEl!: HTMLDivElement;

  private p1StatusRowEl!: HTMLDivElement;
  private p2StatusRowEl!: HTMLDivElement;
  private playerStatusCooldownHud = new PlayerStatusCooldownHUD();
  private isLocal2pActive = false;
  private lastP1HeaderSig = '';
  private lastP2HeaderSig = '';

  private matchBannerEl!: HTMLDivElement;
  private shiftLockBadgeEl!: HTMLDivElement;
  private targetLockBadgeEl!: HTMLDivElement;
  private targetLockBtn!: HTMLButtonElement;
  private hudThemeBtns = new Map<ArenaTheme, HTMLButtonElement>();
  private testResetCdBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private hudPlatformBtn!: HTMLButtonElement;
  private hudLowDetailBtn!: HTMLButtonElement;
  private p2ControlsHint!: HTMLDivElement;

  // Blox Fruits-style Damage Counter refs & state
  private dmgCounterBox!: HTMLDivElement;
  private dmgCounterHitsEl!: HTMLSpanElement;
  private dmgCounterValueEl!: HTMLDivElement;
  private dmgCounterFillEl!: HTMLDivElement;
  private dmgCounterDpsEl!: HTMLSpanElement;
  private dmgCounterTotalEl!: HTMLSpanElement;
  private lastTrackedTotalDamage = 0;
  private comboDamage = 0;
  private displayedComboDamage = 0;
  private comboHits = 0;
  private comboElapsed = 0;
  private comboIdleTime = 0;
  private lastDamageTickMs = 0;
  private lastPopAnimMs = 0;
  private readonly comboResetWindowSec = 5.5;

  // PE Mobile / Touch controls overlay refs
  private platformMode: PlatformMode = 'pc';
  private lowDetailMode = false;
  private currentPhase: GamePhase = 'lobby';
  private lastHideCrosshair = false;
  private peOverlayEl!: HTMLDivElement;
  private peShiftBtn!: HTMLButtonElement;
  private peTargetLockBtn!: HTMLButtonElement;
  private peBlockBtn!: HTMLButtonElement;
  private peWindBHintEl!: HTMLDivElement;
  private peSkillBtns = new Map<
    SkillKey,
    {
      btn: HTMLButtonElement;
      iconEl: HTMLDivElement;
      labelEl: HTMLSpanElement;
      cdOverlay: HTMLDivElement;
      cdText: HTMLSpanElement;
    }
  >();

  private skillSlotEls = new Map<
    SkillKey,
    {
      btn: HTMLButtonElement;
      keyCap: HTMLSpanElement;
      iconEl: HTMLDivElement;
      cdOverlay: HTMLDivElement;
      cdText: HTMLSpanElement;
      nameEl: HTMLSpanElement;
    }
  >();

  // Modal refs
  private modalBoxEl!: HTMLDivElement;
  private modalTitleEl!: HTMLHeadingElement;
  private modalSubEl!: HTMLParagraphElement;
  private modalVictoryCardEl!: HTMLDivElement;
  private modalResumeBtn!: HTMLButtonElement;
  private modalRestartBtn!: HTMLButtonElement;
  private modalPlatformBtn!: HTMLButtonElement;
  private modalLowDetailBtn!: HTMLButtonElement;

  private popups: FloatingPopup[] = [];

  constructor(root: HTMLElement, initial: LobbySelection, cb: HUDCallbacks) {
    this.root = root;
    this.selection = {
      ...initial,
      pvpSlotElements: [...initial.pvpSlotElements] as [ElementType, ElementType, ElementType],
      pvpSlotRoles: [...initial.pvpSlotRoles] as [FighterTeamRole, FighterTeamRole, FighterTeamRole],
      bossAllyElements: [...initial.bossAllyElements] as [ElementType, ElementType, ElementType],
      siegeAllyElements: [...initial.siegeAllyElements] as [ElementType, ElementType],
    };
    this.platformMode = initial.platformMode;
    this.lowDetailMode = initial.lowDetailMode;
    this.cb = cb;
    this.buildDOM();
    this.syncLobbySelectionUI();
    this.setPlatformMode(this.platformMode);
    this.setLowDetailMode(this.lowDetailMode);
    this.setPhase('lobby');
  }

  private buildDOM() {
    this.root.innerHTML = '';

    // Popup layer for floating -HP numbers
    this.popupLayer = document.createElement('div');
    this.popupLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:35;';
    this.root.appendChild(this.popupLayer);

    // Aiming Crosshair
    this.crosshairEl = document.createElement('div');
    this.crosshairEl.style.cssText =
      'position:fixed;left:50%;top:46%;transform:translate(-50%,-50%);width:24px;height:24px;pointer-events:none;z-index:25;display:none;';
    this.crosshairEl.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8" stroke="rgba(255,255,255,0.72)" stroke-width="1.6"/>
        <circle cx="12" cy="12" r="2.2" fill="#ffffff"/>
      </svg>
    `;
    this.root.appendChild(this.crosshairEl);

    this.buildLobby();
    this.buildInGameHUD();
    this.buildPeOverlay();
    this.buildModal();
  }

  private buildLobby() {
    this.lobbyEl = document.createElement('div');
    this.lobbyEl.className = 'lobby-root-wrap';
    this.lobbyEl.style.cssText =
      'position:fixed;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:20px 26px;pointer-events:none;z-index:30;';

    // Top Header (Title Lockup over open sky)
    const topBar = document.createElement('div');
    topBar.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;';

    const titleLockup = document.createElement('div');
    titleLockup.style.cssText = 'pointer-events:none;max-width:520px;';
    titleLockup.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
          <polygon points="21,2 38,12 38,30 21,40 4,30 4,12" stroke="#38bdf8" stroke-width="2.2" fill="rgba(14,165,233,0.16)"/>
          <polygon points="21,8 31,21 21,34 11,21" stroke="#fbbf24" stroke-width="2" fill="rgba(245,158,11,0.2)"/>
          <circle cx="21" cy="21" r="3.5" fill="#ffffff"/>
        </svg>
        <div>
          <div class="font-display" style="font-size:24px;font-weight:800;letter-spacing:0.04em;text-shadow:0 3px 16px rgba(0,0,0,0.85);">
            NGUYÊN TỐ CHIẾN TRƯỜNG
          </div>
          <div style="font-size:13px;color:#cbd5e1;text-shadow:0 2px 8px rgba(0,0,0,0.9);">
            Đấu trường 3D 8 Hệ: Băng · Thủy · Hỏa · Thổ · Lôi · Phong · Mộc · Âm Dương — 300 HP
          </div>
        </div>
      </div>
    `;
    topBar.appendChild(titleLockup);

    // Environment quick pills top-right in lobby + PC/PE Switcher
    const envCard = document.createElement('div');
    envCard.className = 'hud-panel hud-interactive';
    envCard.style.cssText = 'border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;';
    const envHeaderRow = document.createElement('div');
    envHeaderRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;';
    const envLabel = document.createElement('div');
    envLabel.style.cssText = 'font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;';
    envLabel.textContent = 'Môi trường đấu trường';

    this.lobbyPlatformBtn = document.createElement('button');
    this.lobbyPlatformBtn.className = 'btn-game pe-platform-badge';
    this.lobbyPlatformBtn.title = 'Đổi giao diện điều khiển PC (Chuột/Phím) hoặc PE (Cảm ứng)';
    this.lobbyPlatformBtn.onclick = () => {
      this.cb.onPlatformToggle(this.platformMode === 'pc' ? 'pe' : 'pc');
    };
    envHeaderRow.append(envLabel, this.lobbyPlatformBtn);
    envCard.appendChild(envHeaderRow);

    const envRow = document.createElement('div');
    envRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
    this.envRowEl = envRow;
    (Object.keys(ARENA_THEMES) as ArenaTheme[]).forEach((tKey) => {
      const tCfg = ARENA_THEMES[tKey];
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:6px 10px;border-radius:9px;font-size:12px;font-weight:600;';
      btn.textContent = tCfg.name;
      btn.onclick = () => {
        this.selection.theme = tKey;
        this.cb.onSelectTheme(tKey);
        this.syncLobbySelectionUI();
      };
      this.themeBtns.set(tKey, btn);
      envRow.appendChild(btn);
    });
    envCard.appendChild(envRow);

    this.siegeMapNoticeEl = document.createElement('div');
    this.siegeMapNoticeEl.style.cssText =
      'display:none;padding:7px 10px;border-radius:9px;border:1px solid rgba(56,189,248,0.45);background:rgba(14,165,233,0.16);font-size:12px;font-weight:700;color:#e0f2fe;';
    this.siegeMapNoticeEl.textContent = '🏰 Bản đồ riêng Thủ Thành · Cổng Thành Anime (Đường đất nâu & Thảo nguyên)';
    envCard.appendChild(this.siegeMapNoticeEl);

    const lightingMetaRow = document.createElement('div');
    lightingMetaRow.style.cssText =
      'display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:2px;flex-wrap:wrap;';
    this.atmosphereLabelEl = document.createElement('div');
    this.atmosphereLabelEl.style.cssText = 'font-size:11px;color:#cbd5e1;font-weight:600;';
    this.atmosphereLabelEl.textContent = 'Thời khắc: Băng · Đêm Trăng Băng';

    const lightingBtnsGroup = document.createElement('div');
    lightingBtnsGroup.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

    this.lobbyLowDetailBtn = document.createElement('button');
    this.lobbyLowDetailBtn.className = 'btn-game pe-only';
    this.lobbyLowDetailBtn.style.cssText =
      'padding:4px 9px;border-radius:7px;font-size:11px;font-weight:700;white-space:nowrap;';
    this.lobbyLowDetailBtn.title = 'Giảm đổ bóng, hiệu ứng phụ và độ phân giải để điện thoại mượt hơn';
    this.lobbyLowDetailBtn.onclick = () => {
      const next = this.cb.onToggleLowDetail();
      this.setLowDetailMode(next);
    };

    this.elementalLightingBtn = document.createElement('button');
    this.elementalLightingBtn.className = 'btn-game';
    this.elementalLightingBtn.style.cssText =
      'padding:4px 9px;border-radius:7px;font-size:11px;font-weight:700;border-color:#38bdf8;background:rgba(14,165,233,0.22);white-space:nowrap;';
    this.elementalLightingBtn.textContent = 'Ánh sáng Hệ: Bật';
    this.elementalLightingBtn.onclick = () => {
      this.cb.onToggleElementalLighting();
    };
    lightingBtnsGroup.append(this.lobbyLowDetailBtn, this.elementalLightingBtn);
    lightingMetaRow.append(this.atmosphereLabelEl, lightingBtnsGroup);
    envCard.appendChild(lightingMetaRow);

    topBar.appendChild(envCard);
    this.lobbyEl.appendChild(topBar);

    // Bottom Split: Left Hero Info + Skills | Right Mode & Start CTA (leaves center 3D hero showcase clean!)
    const bottomRow = document.createElement('div');
    bottomRow.className = 'lobby-main-grid';
    bottomRow.style.cssText =
      'display:flex;justify-content:space-between;align-items:flex-end;gap:18px;flex-wrap:wrap;';

    // Left Card: Element picker + Skill kit preview
    const leftPanel = document.createElement('div');
    leftPanel.className = 'hud-panel hud-interactive lobby-panel-col';
    leftPanel.style.cssText =
      'width:min(440px, 94vw);border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;';

    const elTabs = document.createElement('div');
    elTabs.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;';
    ELEMENT_ORDER.forEach((elKey) => {
      const cfg = ELEMENT_CONFIGS[elKey];
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText =
        'padding:7px 4px;border-radius:10px;font-size:12px;font-weight:700;display:flex;flex-direction:column;align-items:center;gap:3px;';
      btn.innerHTML = `${getElementSwatchHtml(elKey, 18)}<span>${cfg.name}</span>`;
      btn.onclick = () => {
        this.selection.element = elKey;
        this.cb.onSelectElement(elKey);
        this.syncLobbySelectionUI();
      };
      this.elementBtns.set(elKey, btn);
      elTabs.appendChild(btn);
    });
    leftPanel.appendChild(elTabs);

    const heroHeader = document.createElement('div');
    heroHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;gap:8px;';
    this.heroTitleEl = document.createElement('div');
    this.heroTitleEl.className = 'font-display';
    this.heroTitleEl.style.cssText = 'font-size:16px;font-weight:700;';
    this.heroWeaponEl = document.createElement('div');
    this.heroWeaponEl.style.cssText = 'font-size:12px;color:#cbd5e1;font-weight:600;';
    heroHeader.append(this.heroTitleEl, this.heroWeaponEl);
    leftPanel.appendChild(heroHeader);

    this.heroSummaryEl = document.createElement('div');
    this.heroSummaryEl.style.cssText = 'font-size:12px;color:#94a3b8;line-height:1.4;';
    leftPanel.appendChild(this.heroSummaryEl);

    this.skillPreviewList = document.createElement('div');
    this.skillPreviewList.className = 'thin-scroll lobby-skills-list';
    this.skillPreviewList.style.cssText =
      'max-height:165px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;padding-right:4px;';
    leftPanel.appendChild(this.skillPreviewList);

    bottomRow.appendChild(leftPanel);

    // Right Card: Mode + PvE Difficulty & Sacred Beasts + Opponent + Start CTA
    const rightPanel = document.createElement('div');
    rightPanel.className = 'hud-panel hud-interactive thin-scroll lobby-panel-col';
    rightPanel.style.cssText =
      'width:min(400px, 94vw);max-height:76vh;overflow-y:auto;border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;';

    const modeLabel = document.createElement('div');
    modeLabel.style.cssText = 'font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;';
    modeLabel.textContent = 'Chế độ chơi';
    rightPanel.appendChild(modeLabel);

    const modeRow = document.createElement('div');
    modeRow.style.cssText = 'display:grid;grid-template-columns:repeat(2,1fr);gap:6px;';
    const modes: { id: GameMode; label: string; sub: string }[] = [
      { id: 'pve', label: 'PvE NPC', sub: 'Sóng & Thần Thú' },
      { id: 'siege', label: '🏰 Thủ Thành', sub: '5 Đợt Tập Kích' },
      { id: 'pvp', label: 'PvP Đấu Sĩ', sub: '2–4 Người' },
      { id: 'test', label: 'Test Chiêu', sub: 'Hình nhân ∞' },
    ];
    modes.forEach((m) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:8px 6px;border-radius:10px;text-align:center;';
      btn.innerHTML = `<div style="font-size:12px;font-weight:700;">${m.label}</div><div style="font-size:10px;color:#94a3b8;">${m.sub}</div>`;
      btn.onclick = () => {
        this.selection.mode = m.id;
        this.cb.onSelectMode(m.id);
        this.syncLobbySelectionUI();
      };
      this.modeBtns.set(m.id, btn);
      modeRow.appendChild(btn);
    });
    rightPanel.appendChild(modeRow);

    // PvE Sub-mode selector (Waves vs Tứ Đại Thần Thú)
    this.pveSubRow = document.createElement('div');
    this.pveSubRow.style.cssText = 'display:grid;grid-template-columns:repeat(2,1fr);gap:6px;';
    (
      [
        { id: 'waves', label: 'Đấu Sóng NPC', sub: '3 Sóng Hộ Vệ' },
        { id: 'boss', label: 'Tứ Đại Thần Thú', sub: 'Đấu Boss Huyền Thoại' },
      ] as { id: PveSubMode; label: string; sub: string }[]
    ).forEach((sub) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:7px 6px;border-radius:9px;text-align:center;';
      btn.innerHTML = `<div style="font-size:12px;font-weight:700;">${sub.label}</div><div style="font-size:10px;color:#94a3b8;">${sub.sub}</div>`;
      btn.onclick = () => {
        this.selection.pveSubMode = sub.id;
        this.cb.onSelectPveSubMode(sub.id);
        this.syncLobbySelectionUI();
      };
      this.pveSubBtns.set(sub.id, btn);
      this.pveSubRow.appendChild(btn);
    });
    rightPanel.appendChild(this.pveSubRow);

    // Difficulty tier selector (Dễ / Bình Thường / Khó / Siêu Khó)
    this.difficultySection = document.createElement('div');
    this.difficultySection.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
    const diffLabel = document.createElement('div');
    diffLabel.style.cssText = 'font-size:11px;color:#94a3b8;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;';
    diffLabel.textContent = 'Độ thông minh AI / Độ khó';
    this.difficultySection.appendChild(diffLabel);

    const diffGrid = document.createElement('div');
    diffGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;';
    PVE_DIFFICULTY_ORDER.forEach((dKey) => {
      const dCfg = PVE_DIFFICULTIES[dKey];
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:6px 4px;border-radius:8px;font-size:11px;font-weight:700;';
      btn.textContent = dCfg.name;
      btn.onclick = () => {
        this.selection.pveDifficulty = dKey;
        this.cb.onSelectPveDifficulty(dKey);
        this.syncLobbySelectionUI();
      };
      this.difficultyBtns.set(dKey, btn);
      diffGrid.appendChild(btn);
    });
    this.difficultyDescEl = document.createElement('div');
    this.difficultyDescEl.style.cssText = 'font-size:11px;color:#cbd5e1;line-height:1.3;';
    this.difficultySection.append(diffGrid, this.difficultyDescEl);
    rightPanel.appendChild(this.difficultySection);

    // Sacred Beasts Selector Panel (Thanh Long, Bạch Hổ, Chu Tước, Huyền Vũ)
    this.bossSelectPanel = document.createElement('div');
    this.bossSelectPanel.style.cssText = 'display:none;flex-direction:column;gap:6px;';
    const bossTitle = document.createElement('div');
    bossTitle.style.cssText = 'font-size:11px;color:#fde047;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;';
    bossTitle.textContent = 'Chọn Thần Thú Khiêu Chiến';
    this.bossSelectPanel.appendChild(bossTitle);

    const bossGrid = document.createElement('div');
    bossGrid.style.cssText = 'display:grid;grid-template-columns:repeat(2,1fr);gap:6px;';
    SACRED_BEAST_ORDER.forEach((bId) => {
      const b = SACRED_BEASTS[bId];
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:7px 8px;border-radius:9px;text-align:left;display:flex;align-items:center;gap:7px;';
      btn.innerHTML = `
        <span style="width:10px;height:10px;border-radius:50%;background:${b.colorHex};flex-shrink:0;"></span>
        <div style="min-width:0;">
          <div style="font-size:12px;font-weight:800;color:#f8fafc;">${b.name}</div>
          <div style="font-size:10px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${b.elementLabel}</div>
        </div>
      `;
      btn.onclick = () => {
        this.selection.bossId = bId;
        this.cb.onSelectBoss(bId);
        this.syncLobbySelectionUI();
      };
      this.bossBtns.set(bId, btn);
      bossGrid.appendChild(btn);
    });
    this.bossPreviewBox = document.createElement('div');
    this.bossPreviewBox.style.cssText =
      'padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.84);border:1px solid rgba(255,255,255,0.12);font-size:11px;line-height:1.38;color:#cbd5e1;';
    this.bossSelectPanel.append(bossGrid, this.bossPreviewBox);

    // 1-4 Players Participation for Tứ Đại Thần Thú (Offline AI Party or LAN Co-op)
    this.bossPartyPanel = document.createElement('div');
    this.bossPartyPanel.style.cssText = 'display:flex;flex-direction:column;gap:5px;padding-top:2px;';
    const bossPartyTitle = document.createElement('div');
    bossPartyTitle.style.cssText =
      'font-size:11px;color:#38bdf8;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;';
    bossPartyTitle.textContent = 'Tham gia đánh Thần Thú (1–4 Người)';
    this.bossPartyPanel.appendChild(bossPartyTitle);

    const bossPartyModeRow = document.createElement('div');
    bossPartyModeRow.style.cssText = 'display:grid;grid-template-columns:repeat(2,1fr);gap:6px;';
    (
      [
        { id: 'ai_party', label: 'Solo / Đồng Đội AI' },
        { id: 'lan_coop', label: 'Chơi Online (Mọi Mạng)' },
      ] as { id: BossPartyMode; label: string }[]
    ).forEach((pm) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:6px 6px;border-radius:8px;font-size:11px;font-weight:700;';
      btn.textContent = pm.label;
      btn.onclick = () => {
        this.selection.bossPartyMode = pm.id;
        this.cb.onSelectBossPartyMode(pm.id);
        this.syncLobbySelectionUI();
      };
      this.bossPartyModeBtns.set(pm.id, btn);
      bossPartyModeRow.appendChild(btn);
    });
    this.bossPartyPanel.appendChild(bossPartyModeRow);

    this.bossCountRow = document.createElement('div');
    this.bossCountRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;';
    ([1, 2, 3, 4] as const).forEach((cnt) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:5px 4px;border-radius:7px;font-size:11px;font-weight:700;';
      btn.textContent = cnt === 1 ? '1 Người' : `${cnt} Người`;
      btn.onclick = () => {
        this.selection.bossPlayerCount = cnt;
        this.cb.onSelectBossPlayerCount(cnt);
        this.syncLobbySelectionUI();
      };
      this.bossCountBtns.set(cnt, btn);
      this.bossCountRow.appendChild(btn);
    });
    this.bossPartyPanel.appendChild(this.bossCountRow);

    // Boss AI Teammate Element Pickers (when 2-4 players)
    this.bossAllySection = document.createElement('div');
    this.bossAllySection.style.cssText =
      'display:none;flex-direction:column;gap:5px;margin-top:3px;padding:7px 8px;border-radius:9px;background:rgba(15,23,42,0.72);border:1px solid rgba(56,189,248,0.24);';
    const bossAllyHeader = document.createElement('div');
    bossAllyHeader.style.cssText = 'font-size:10.5px;color:#7dd3fc;font-weight:700;';
    bossAllyHeader.textContent = 'Chọn hệ Đồng Đội AI (tự do):';
    this.bossAllySection.appendChild(bossAllyHeader);

    this.bossAllyRows = [];
    ([0, 1, 2] as const).forEach((slotIdx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
      const lbl = document.createElement('div');
      lbl.style.cssText = 'font-size:10.5px;color:#e2e8f0;font-weight:700;';
      lbl.textContent = `Đồng Đội ${slotIdx + 2}:`;
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;';
      const elBtns = new Map<ElementType, HTMLButtonElement>();
      ELEMENT_ORDER.forEach((elKey) => {
        const cfg = ELEMENT_CONFIGS[elKey];
        const btn = document.createElement('button');
        btn.className = 'btn-game';
        btn.style.cssText =
          'padding:4px 2px;border-radius:7px;font-size:10.5px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:3px;';
        btn.innerHTML = `${getElementSwatchHtml(elKey, 13)}<span>${cfg.name}</span>`;
        btn.onclick = () => {
          this.selection.bossAllyElements[slotIdx] = elKey;
          this.cb.onSelectBossAllyElement(slotIdx, elKey);
          this.syncLobbySelectionUI();
        };
        elBtns.set(elKey, btn);
        grid.appendChild(btn);
      });
      row.append(lbl, grid);
      this.bossAllySection.appendChild(row);
      this.bossAllyRows.push({ row, elBtns });
    });

    this.bossPartyPanel.appendChild(this.bossAllySection);
    this.bossSelectPanel.appendChild(this.bossPartyPanel);
    rightPanel.appendChild(this.bossSelectPanel);

    // Siege Castle Defense Options Panel
    this.siegePartyPanel = document.createElement('div');
    this.siegePartyPanel.style.cssText =
      'display:none;flex-direction:column;gap:6px;padding:8px 9px;border-radius:10px;background:rgba(15,23,42,0.78);border:1px solid rgba(56,189,248,0.34);';
    const siegeInfoTitle = document.createElement('div');
    siegeInfoTitle.style.cssText =
      'font-size:11px;color:#38bdf8;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;';
    siegeInfoTitle.textContent = '🏰 Chế Độ Thủ Thành (5 Đợt Quân Tập Kích)';
    const siegeInfoDesc = document.createElement('div');
    siegeInfoDesc.style.cssText = 'font-size:11px;color:#cbd5e1;line-height:1.38;';
    siegeInfoDesc.textContent =
      'Bảo vệ Cổng Thành (1.200 HP) trước 5 đợt Kiếm sĩ, Cung thủ, Khiên, Pháp sư & Tướng Quân. Có thể thủ một mình hoặc gọi thêm Vệ Binh AI!';

    const siegeCountLabel = document.createElement('div');
    siegeCountLabel.style.cssText = 'font-size:10.5px;color:#94a3b8;font-weight:700;';
    siegeCountLabel.textContent = 'Đội hình thủ thành:';

    const siegeCountGrid = document.createElement('div');
    siegeCountGrid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:5px;';
    ([1, 2, 3] as const).forEach((cnt) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:5px 4px;border-radius:7px;font-size:11px;font-weight:700;';
      btn.textContent = cnt === 1 ? '1 Người (Solo)' : `${cnt} Người (+AI)`;
      btn.onclick = () => {
        this.selection.siegePlayerCount = cnt;
        this.cb.onSelectSiegePlayerCount(cnt);
        this.syncLobbySelectionUI();
      };
      this.siegeCountBtns.set(cnt, btn);
      siegeCountGrid.appendChild(btn);
    });

    this.siegeAllySection = document.createElement('div');
    this.siegeAllySection.style.cssText = 'display:none;flex-direction:column;gap:5px;padding-top:3px;';
    this.siegeAllyRows = [];
    ([0, 1] as const).forEach((slotIdx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
      const lbl = document.createElement('div');
      lbl.style.cssText = 'font-size:10.5px;color:#e2e8f0;font-weight:700;';
      lbl.textContent = `Vệ Binh AI ${slotIdx + 2}:`;
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;';
      const elBtns = new Map<ElementType, HTMLButtonElement>();
      ELEMENT_ORDER.forEach((elKey) => {
        const cfg = ELEMENT_CONFIGS[elKey];
        const btn = document.createElement('button');
        btn.className = 'btn-game';
        btn.style.cssText =
          'padding:4px 2px;border-radius:7px;font-size:10.5px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:3px;';
        btn.innerHTML = `${getElementSwatchHtml(elKey, 13)}<span>${cfg.name}</span>`;
        btn.onclick = () => {
          this.selection.siegeAllyElements[slotIdx] = elKey;
          this.cb.onSelectSiegeAllyElement(slotIdx, elKey);
          this.syncLobbySelectionUI();
        };
        elBtns.set(elKey, btn);
        grid.appendChild(btn);
      });
      row.append(lbl, grid);
      this.siegeAllySection.appendChild(row);
      this.siegeAllyRows.push({ row, elBtns });
    });

    this.siegePartyPanel.append(
      siegeInfoTitle,
      siegeInfoDesc,
      siegeCountLabel,
      siegeCountGrid,
      this.siegeAllySection
    );
    rightPanel.appendChild(this.siegePartyPanel);

    // PvP sub-selector (AI vs Local 2P vs Online Global 2-4 Players)
    this.pvpSubRow = document.createElement('div');
    this.pvpSubRow.style.cssText = 'display:none;grid-template-columns:repeat(3,1fr);gap:6px;';
    (
      [
        { id: 'ai', label: 'Đấu với AI' },
        { id: 'local_p2', label: '2 Người (Cùng Máy)' },
        { id: 'lan', label: 'Chơi Online (Mọi Mạng)' },
      ] as { id: PvpOpponentType; label: string }[]
    ).forEach((pt) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:6px 5px;border-radius:8px;font-size:11px;font-weight:600;line-height:1.25;';
      btn.textContent = pt.label;
      btn.onclick = () => {
        this.selection.pvpType = pt.id;
        this.cb.onSelectPvpType(pt.id);
        this.syncLobbySelectionUI();
      };
      this.pvpTypeBtns.set(pt.id, btn);
      this.pvpSubRow.appendChild(btn);
    });
    rightPanel.appendChild(this.pvpSubRow);

    // PvP AI Player Count selector (2, 3, or 4 fighters)
    this.pvpCountRow = document.createElement('div');
    this.pvpCountRow.style.cssText = 'display:none;flex-direction:column;gap:5px;';
    const pvpCntLbl = document.createElement('div');
    pvpCntLbl.style.cssText = 'font-size:11px;color:#94a3b8;font-weight:600;';
    pvpCntLbl.textContent = 'Số lượng đấu sĩ hỗn chiến (tối đa 4 người):';
    const pvpCntGrid = document.createElement('div');
    pvpCntGrid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:5px;';
    ([2, 3, 4] as const).forEach((cnt) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText = 'padding:5px 4px;border-radius:7px;font-size:11px;font-weight:700;';
      btn.textContent = `${cnt} Đấu sĩ`;
      btn.onclick = () => {
        this.selection.pvpPlayerCount = cnt;
        if (cnt >= 3) {
          const activeLimit = cnt - 1;
          const hasEnemy = this.selection.pvpSlotRoles
            .slice(0, activeLimit)
            .some((r) => r === 'enemy');
          if (!hasEnemy) {
            const resetIdx = (activeLimit - 1) as 0 | 1 | 2;
            this.selection.pvpSlotRoles[resetIdx] = 'enemy';
            this.cb.onSelectPvpSlotRole(resetIdx, 'enemy');
          }
        }
        this.cb.onSelectPvpPlayerCount(cnt);
        this.syncLobbySelectionUI();
      };
      this.pvpCountBtns.set(cnt, btn);
      pvpCntGrid.appendChild(btn);
    });
    this.pvpCountRow.append(pvpCntLbl, pvpCntGrid);
    rightPanel.appendChild(this.pvpCountRow);

    // Opponent Element selector (for AI / Local 2P PvP)
    this.oppElementRow = document.createElement('div');
    this.oppElementRow.style.cssText = 'display:none;flex-direction:column;gap:5px;';
    this.oppElementLabelEl = document.createElement('div');
    this.oppElementLabelEl.style.cssText = 'font-size:11px;color:#94a3b8;font-weight:600;';
    this.oppElementLabelEl.textContent = 'Nguyên tố đối thủ:';
    this.oppElementRow.appendChild(this.oppElementLabelEl);
    const oppGrid = document.createElement('div');
    oppGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;';
    ELEMENT_ORDER.forEach((elKey) => {
      const cfg = ELEMENT_CONFIGS[elKey];
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText =
        'padding:5px 2px;border-radius:8px;font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:4px;';
      btn.innerHTML = `${getElementSwatchHtml(elKey, 13)}<span>${cfg.name}</span>`;
      btn.onclick = () => {
        this.selection.opponentElement = elKey;
        this.selection.pvpSlotElements[0] = elKey;
        this.cb.onSelectOpponentElement(elKey);
        this.syncLobbySelectionUI();
      };
      this.oppElementBtns.set(elKey, btn);
      oppGrid.appendChild(btn);
    });
    this.oppElementRow.appendChild(oppGrid);
    rightPanel.appendChild(this.oppElementRow);

    // Multi-fighter (3-4 players) Role + Element Picker for PvP AI
    this.pvpSlotsSection = document.createElement('div');
    this.pvpSlotsSection.style.cssText =
      'display:none;flex-direction:column;gap:6px;padding:7px 8px;border-radius:9px;background:rgba(15,23,42,0.72);border:1px solid rgba(168,85,247,0.28);';
    const pvpSlotsTitle = document.createElement('div');
    pvpSlotsTitle.style.cssText = 'font-size:10.5px;color:#d8b4fe;font-weight:700;';
    pvpSlotsTitle.textContent = 'Chọn Đồng Đội / Đối Phương & Hệ tự do:';
    this.pvpSlotsSection.appendChild(pvpSlotsTitle);

    this.pvpSlotRows = [];
    ([0, 1, 2] as const).forEach((slotIdx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
      const topLine = document.createElement('div');
      topLine.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;';
      const lbl = document.createElement('span');
      lbl.style.cssText = 'font-size:10.5px;color:#e2e8f0;font-weight:700;';
      lbl.textContent = `Đấu Sĩ ${slotIdx + 2}`;

      const roleBtn = document.createElement('button');
      roleBtn.className = 'btn-game';
      roleBtn.style.cssText = 'padding:2px 8px;border-radius:6px;font-size:10px;font-weight:800;';
      roleBtn.title = 'Đổi vai trò giữa Đối Thủ và Đồng Đội';
      roleBtn.onclick = () => {
        const nextRole: FighterTeamRole =
          this.selection.pvpSlotRoles[slotIdx] === 'ally' ? 'enemy' : 'ally';
        this.selection.pvpSlotRoles[slotIdx] = nextRole;
        this.cb.onSelectPvpSlotRole(slotIdx, nextRole);

        if (nextRole === 'ally' && this.selection.pvpPlayerCount >= 3) {
          const activeLimit = this.selection.pvpPlayerCount - 1;
          const hasEnemy = this.selection.pvpSlotRoles
            .slice(0, activeLimit)
            .some((r) => r === 'enemy');
          if (!hasEnemy) {
            const fallbackIdx = ((slotIdx + 1) % activeLimit) as 0 | 1 | 2;
            this.selection.pvpSlotRoles[fallbackIdx] = 'enemy';
            this.cb.onSelectPvpSlotRole(fallbackIdx, 'enemy');
          }
        }
        this.syncLobbySelectionUI();
      };
      topLine.append(lbl, roleBtn);

      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;';
      const elBtns = new Map<ElementType, HTMLButtonElement>();
      ELEMENT_ORDER.forEach((elKey) => {
        const cfg = ELEMENT_CONFIGS[elKey];
        const btn = document.createElement('button');
        btn.className = 'btn-game';
        btn.style.cssText =
          'padding:4px 2px;border-radius:7px;font-size:10.5px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:3px;';
        btn.innerHTML = `${getElementSwatchHtml(elKey, 13)}<span>${cfg.name}</span>`;
        btn.onclick = () => {
          this.selection.pvpSlotElements[slotIdx] = elKey;
          if (slotIdx === 0) {
            this.selection.opponentElement = elKey;
          }
          this.cb.onSelectPvpSlotElement(slotIdx, elKey);
          this.syncLobbySelectionUI();
        };
        elBtns.set(elKey, btn);
        grid.appendChild(btn);
      });

      row.append(topLine, grid);
      this.pvpSlotsSection.appendChild(row);
      this.pvpSlotRows.push({ row, roleBtn, elBtns });
    });
    rightPanel.appendChild(this.pvpSlotsSection);

    // Online Cross-Network Room Panel (works across different Wi-Fi / 4G / 5G)
    this.lanPanel = document.createElement('div');
    this.lanPanel.style.cssText =
      'display:none;flex-direction:column;gap:7px;padding:9px 10px;border-radius:10px;background:rgba(15,23,42,0.82);border:1px solid rgba(56,189,248,0.34);';

    const onlineHeader = document.createElement('div');
    onlineHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;';
    const onlineTitle = document.createElement('div');
    onlineTitle.style.cssText = 'font-size:11px;font-weight:800;color:#38bdf8;letter-spacing:0.03em;';
    onlineTitle.textContent = '🌐 CHƠI ONLINE (KHÁC WI-FI VẪN VÀO ĐƯỢC)';
    this.onlineServerBadgeEl = document.createElement('span');
    this.onlineServerBadgeEl.style.cssText =
      'font-size:10px;font-weight:700;padding:2px 6px;border-radius:999px;background:rgba(15,23,42,0.9);border:1px solid rgba(148,163,184,0.35);color:#94a3b8;white-space:nowrap;';
    this.onlineServerBadgeEl.textContent = '○ Đang kết nối...';
    onlineHeader.append(onlineTitle, this.onlineServerBadgeEl);

    let devNoticeBox: HTMLDivElement | null = null;
    if (isAiStudioDevHost()) {
      const publicOrigin = getPublicAppOrigin();
      devNoticeBox = document.createElement('div');
      devNoticeBox.style.cssText =
        'display:flex;flex-direction:column;gap:5px;padding:7px 9px;border-radius:8px;background:rgba(245,158,11,0.16);border:1px solid rgba(251,191,36,0.55);font-size:10.5px;line-height:1.38;color:#fef3c7;';
      const devMsg = document.createElement('div');
      devMsg.innerHTML =
        '<strong>⚠️ Link Dev riêng (ais-dev):</strong> Bản Dev và Bản Công Khai (ais-pre) là <strong>2 máy chủ riêng</strong> nên <strong>không vào chung mã phòng của nhau được</strong>. Muốn chơi cùng bạn bè, cả 2 hãy mở cùng <strong>Bản Công Khai</strong> bên dưới rồi mới tạo/nhập mã:';
      const devBtnRow = document.createElement('div');
      devBtnRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;';
      const openPublicLink = document.createElement('a');
      openPublicLink.href = publicOrigin;
      openPublicLink.target = '_blank';
      openPublicLink.rel = 'noopener noreferrer';
      openPublicLink.className = 'btn-game';
      openPublicLink.style.cssText =
        'padding:4px 9px;border-radius:6px;font-size:10.5px;font-weight:800;text-decoration:none;border-color:#4ade80;background:rgba(34,197,94,0.25);color:#dcfce7;display:inline-flex;align-items:center;gap:4px;';
      openPublicLink.textContent = '🌐 Mở Bản Công Khai (ais-pre)';

      const copyPublicBtn = document.createElement('button');
      copyPublicBtn.className = 'btn-game';
      copyPublicBtn.style.cssText =
        'padding:4px 8px;border-radius:6px;font-size:10.5px;font-weight:700;border-color:#fbbf24;color:#fef08a;';
      copyPublicBtn.textContent = '📋 Chép Link Công Khai';
      copyPublicBtn.onclick = () => {
        this.copyTextToClipboard(publicOrigin, () => {
          copyPublicBtn.textContent = '✓ Đã chép!';
          window.setTimeout(() => {
            copyPublicBtn.textContent = '📋 Chép Link Công Khai';
          }, 1800);
        });
      };

      devBtnRow.append(openPublicLink, copyPublicBtn);
      devNoticeBox.append(devMsg, devBtnRow);
    }

    const nameRow = document.createElement('div');
    nameRow.style.cssText = 'display:flex;align-items:center;gap:6px;';
    const nameLbl = document.createElement('span');
    nameLbl.style.cssText = 'font-size:11px;color:#cbd5e1;font-weight:600;white-space:nowrap;';
    nameLbl.textContent = 'Tên bạn:';
    this.onlineNameInput = document.createElement('input');
    this.onlineNameInput.type = 'text';
    this.onlineNameInput.maxLength = 16;
    this.onlineNameInput.value = this.selection.playerName || 'Đấu Sĩ';
    this.onlineNameInput.placeholder = 'Nhập tên hiển thị...';
    this.onlineNameInput.style.cssText =
      'flex:1;min-width:0;padding:5px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(2,6,23,0.75);color:#f8fafc;font-size:12px;font-weight:600;outline:none;';
    this.onlineNameInput.onkeydown = (e) => e.stopPropagation();
    this.onlineNameInput.onchange = () => {
      const cleaned = this.onlineNameInput.value.trim().slice(0, 16) || 'Đấu Sĩ';
      this.onlineNameInput.value = cleaned;
      this.selection.playerName = cleaned;
      this.cb.onPlayerNameChange(cleaned);
    };
    nameRow.append(nameLbl, this.onlineNameInput);

    this.lanNoticeEl = document.createElement('div');
    this.lanNoticeEl.style.cssText =
      'display:none;padding:5px 8px;border-radius:7px;background:rgba(14,165,233,0.16);border:1px solid rgba(56,189,248,0.4);font-size:11px;color:#bae6fd;font-weight:600;line-height:1.35;';

    this.lanErrorEl = document.createElement('div');
    this.lanErrorEl.style.cssText =
      'display:none;padding:5px 8px;border-radius:7px;background:rgba(244,63,94,0.18);border:1px solid rgba(251,113,133,0.5);font-size:11px;color:#fecdd3;font-weight:700;line-height:1.35;';

    this.lanActionsRow = document.createElement('div');
    this.lanActionsRow.style.cssText = 'display:flex;flex-direction:column;gap:6px;';

    const topActionRow = document.createElement('div');
    topActionRow.style.cssText = 'display:grid;grid-template-columns:1.15fr 1fr auto;gap:5px;';

    const quickJoinBtn = document.createElement('button');
    this.onlineQuickJoinBtn = quickJoinBtn;
    quickJoinBtn.className = 'btn-game';
    quickJoinBtn.style.cssText =
      'padding:7px 8px;border-radius:8px;font-size:11px;font-weight:800;background:linear-gradient(135deg,rgba(168,85,247,0.42),rgba(14,165,233,0.42));border-color:#a855f7;color:#f8fafc;';
    quickJoinBtn.textContent = '⚡ Ghép Nhanh';
    quickJoinBtn.title = 'Tự động vào phòng công khai đang chờ hoặc tạo phòng mới';
    quickJoinBtn.onclick = () => {
      this.setLanError('');
      this.cb.onLanQuickJoin();
    };

    const createRoomBtn = document.createElement('button');
    this.onlineCreateRoomBtn = createRoomBtn;
    createRoomBtn.className = 'btn-game';
    createRoomBtn.style.cssText =
      'padding:7px 8px;border-radius:8px;font-size:11px;font-weight:700;background:rgba(14,165,233,0.28);border-color:#38bdf8;';
    createRoomBtn.textContent = '+ Tạo Phòng';
    createRoomBtn.onclick = () => {
      this.setLanError('');
      this.cb.onLanCreateRoom(this.createRoomIsPublic);
    };

    this.onlinePublicToggleBtn = document.createElement('button');
    this.onlinePublicToggleBtn.className = 'btn-game';
    this.onlinePublicToggleBtn.style.cssText =
      'padding:7px 7px;border-radius:8px;font-size:10px;font-weight:700;border-color:#22c55e;background:rgba(34,197,94,0.2);color:#bbf7d0;white-space:nowrap;';
    this.onlinePublicToggleBtn.textContent = '🌐 Mở';
    this.onlinePublicToggleBtn.title = 'Chọn phòng Công khai (ai cũng thấy) hoặc Riêng tư (chỉ vào bằng mã/link)';
    this.onlinePublicToggleBtn.onclick = () => {
      this.createRoomIsPublic = !this.createRoomIsPublic;
      this.onlinePublicToggleBtn.textContent = this.createRoomIsPublic ? '🌐 Mở' : '🔒 Kín';
      this.onlinePublicToggleBtn.style.borderColor = this.createRoomIsPublic ? '#22c55e' : '#f59e0b';
      this.onlinePublicToggleBtn.style.background = this.createRoomIsPublic
        ? 'rgba(34,197,94,0.2)'
        : 'rgba(245,158,11,0.2)';
      this.onlinePublicToggleBtn.style.color = this.createRoomIsPublic ? '#bbf7d0' : '#fde68a';
    };

    topActionRow.append(quickJoinBtn, createRoomBtn, this.onlinePublicToggleBtn);

    const joinRow = document.createElement('div');
    joinRow.style.cssText = 'display:flex;gap:6px;';
    this.lanJoinInput = document.createElement('input');
    this.lanJoinInput.type = 'text';
    this.lanJoinInput.maxLength = 140;
    this.lanJoinInput.placeholder = 'Nhập mã (VD: AB12) hoặc dán link mời...';
    this.lanJoinInput.style.cssText =
      'flex:1;min-width:0;padding:6px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:rgba(2,6,23,0.75);color:#fff;font-size:11px;font-weight:600;outline:none;';
    this.lanJoinInput.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        this.setLanError('');
        this.cb.onLanJoinRoom(this.lanJoinInput.value);
      }
    };

    const joinRoomBtn = document.createElement('button');
    this.onlineJoinRoomBtn = joinRoomBtn;
    joinRoomBtn.className = 'btn-game';
    joinRoomBtn.style.cssText = 'padding:6px 11px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap;';
    joinRoomBtn.textContent = 'Vào Phòng';
    joinRoomBtn.onclick = () => {
      this.setLanError('');
      this.cb.onLanJoinRoom(this.lanJoinInput.value);
    };
    joinRow.append(this.lanJoinInput, joinRoomBtn);

    const roomsSection = document.createElement('div');
    roomsSection.style.cssText =
      'display:flex;flex-direction:column;gap:4px;padding-top:4px;border-top:1px solid rgba(255,255,255,0.08);';
    const roomsHeader = document.createElement('div');
    roomsHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
    const roomsTitle = document.createElement('span');
    roomsTitle.style.cssText = 'font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.05em;';
    roomsTitle.textContent = 'Phòng Online Đang Mở';
    const refreshRoomsBtn = document.createElement('button');
    refreshRoomsBtn.className = 'btn-game';
    refreshRoomsBtn.style.cssText = 'padding:2px 7px;border-radius:6px;font-size:10px;font-weight:700;';
    refreshRoomsBtn.textContent = '↻ Làm mới';
    refreshRoomsBtn.onclick = () => this.cb.onLanRefreshRooms();
    roomsHeader.append(roomsTitle, refreshRoomsBtn);

    this.onlineRoomListEl = document.createElement('div');
    this.onlineRoomListEl.className = 'thin-scroll';
    this.onlineRoomListEl.style.cssText =
      'max-height:110px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;';
    roomsSection.append(roomsHeader, this.onlineRoomListEl);

    this.lanActionsRow.append(topActionRow, joinRow);

    this.lanStatusBox = document.createElement('div');
    this.lanStatusBox.style.cssText = 'display:none;flex-direction:column;gap:6px;';
    this.lanStatusText = document.createElement('div');
    this.lanStatusText.style.cssText = 'font-size:12px;color:#e2e8f0;line-height:1.4;';

    const roomBtnsRow = document.createElement('div');
    roomBtnsRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;';

    this.onlineCopyLinkBtn = document.createElement('button');
    this.onlineCopyLinkBtn.className = 'btn-game';
    this.onlineCopyLinkBtn.style.cssText =
      'padding:5px 9px;border-radius:7px;font-size:11px;font-weight:700;border-color:#38bdf8;background:rgba(14,165,233,0.22);color:#e0f2fe;';
    this.onlineCopyLinkBtn.textContent = '🔗 Sao chép Link Mời';
    this.onlineCopyLinkBtn.onclick = () => this.copyInviteLink();

    this.onlineHostVisibilityBtn = document.createElement('button');
    this.onlineHostVisibilityBtn.className = 'btn-game';
    this.onlineHostVisibilityBtn.style.cssText =
      'display:none;padding:5px 8px;border-radius:7px;font-size:10px;font-weight:700;';
    this.onlineHostVisibilityBtn.onclick = () => {
      if (!this.lanRoomInfo) return;
      this.cb.onLanTogglePublic(this.lanRoomInfo.isPublic === false);
    };

    const leaveRoomBtn = document.createElement('button');
    leaveRoomBtn.className = 'btn-game';
    leaveRoomBtn.style.cssText = 'padding:5px 8px;border-radius:7px;font-size:11px;font-weight:600;margin-left:auto;';
    leaveRoomBtn.textContent = 'Rời phòng';
    leaveRoomBtn.onclick = () => this.cb.onLanLeaveRoom();

    roomBtnsRow.append(this.onlineCopyLinkBtn, this.onlineHostVisibilityBtn, leaveRoomBtn);
    this.lanStatusBox.append(this.lanStatusText, roomBtnsRow);

    this.lanUrlHint = document.createElement('div');
    this.lanUrlHint.style.cssText = 'font-size:10px;color:#94a3b8;line-height:1.35;';

    this.lanPanel.append(onlineHeader);
    if (devNoticeBox) {
      this.lanPanel.append(devNoticeBox);
    }
    this.lanPanel.append(
      nameRow,
      this.lanActionsRow,
      this.lanStatusBox,
      this.lanNoticeEl,
      this.lanErrorEl,
      roomsSection,
      this.lanUrlHint
    );
    rightPanel.appendChild(this.lanPanel);

    this.startBtn = document.createElement('button');
    this.startBtn.className = 'btn-game font-display';
    this.startBtn.style.cssText =
      'padding:13px 16px;border-radius:12px;font-size:15px;font-weight:800;letter-spacing:0.05em;background:linear-gradient(135deg,#0ea5e9,#6366f1);border-color:rgba(255,255,255,0.4);box-shadow:0 8px 24px rgba(14,165,233,0.35);';
    this.startBtn.textContent = 'BẮT ĐẦU CHIẾN ĐẤU';
    this.startBtn.onclick = () => this.cb.onStartGame();
    rightPanel.appendChild(this.startBtn);

    const hintLine = document.createElement('div');
    hintLine.className = 'pc-only';
    hintLine.style.cssText = 'font-size:11px;color:#94a3b8;text-align:center;line-height:1.4;';
    hintLine.textContent =
      'WASD Di chuyển · Shift Khóa Tâm · E Đỡ Đòn · Space Nhảy x2 · Click/J Đánh · Z X C V B F Chiêu';
    rightPanel.appendChild(hintLine);

    bottomRow.appendChild(rightPanel);
    this.lobbyEl.appendChild(bottomRow);
    this.root.appendChild(this.lobbyEl);
  }

  private buildInGameHUD() {
    this.hudEl = document.createElement('div');
    this.hudEl.style.cssText =
      'position:fixed;inset:0;display:none;flex-direction:column;justify-content:space-between;padding:10px 14px;pointer-events:none;z-index:28;';

    // Top row: P1 Bar (+ left-stacked PvE teammates) | Center Controls & Env Switcher | P2 / Dummy / Boss Bar (+ right-stacked PvP rivals)
    const topRow = document.createElement('div');
    topRow.className = 'hud-top-row';
    topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:10px;';

    const p1Cluster = document.createElement('div');
    p1Cluster.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;gap:5px;';

    // P1 Status & Cooldown Cluster
    const p1Card = document.createElement('div');
    p1Card.className = 'hud-panel hud-fighter-card';
    p1Card.style.cssText = 'width:min(268px, 28vw);border-radius:10px;padding:7px 9px;';
    const p1Header = document.createElement('div');
    p1Header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;';
    this.p1NameEl = document.createElement('span');
    this.p1NameEl.style.cssText = 'font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    this.p1HpText = document.createElement('span');
    this.p1HpText.className = 'tabular-nums font-display';
    this.p1HpText.style.cssText = 'font-size:11px;font-weight:700;color:#e2e8f0;white-space:nowrap;';
    p1Header.append(this.p1NameEl, this.p1HpText);

    const p1BarBg = document.createElement('div');
    p1BarBg.style.cssText = 'height:7px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;';
    this.p1HpFill = document.createElement('div');
    this.p1HpFill.style.cssText = 'height:100%;width:100%;background:#38bdf8;transition:width 0.12s ease;';
    p1BarBg.appendChild(this.p1HpFill);

    const p1HudParts = this.playerStatusCooldownHud.createPlayerSection('p1', this.selection.element);
    this.p1StatusRowEl = p1HudParts.statusRow;
    p1Card.append(p1Header, p1BarBg, p1HudParts.cooldownRoot);

    this.pveLeftPartyEl = document.createElement('div');
    this.pveLeftPartyEl.style.cssText =
      'display:none;flex-direction:column;gap:4px;width:min(212px, 26vw);pointer-events:none;';

    p1Cluster.append(this.p1StatusRowEl, p1Card, this.pveLeftPartyEl);
    topRow.appendChild(p1Cluster);

    // Center Banner + Live Environment Switcher + Quick Actions
    const centerCluster = document.createElement('div');
    centerCluster.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;';

    this.matchBannerEl = document.createElement('div');
    this.matchBannerEl.className = 'hud-panel font-display pe-hide-short-landscape';
    this.matchBannerEl.style.cssText =
      'padding:4px 11px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.04em;';

    this.shiftLockBadgeEl = document.createElement('div');
    this.shiftLockBadgeEl.className = 'hud-panel font-display pc-only';
    this.shiftLockBadgeEl.style.cssText =
      'display:none;padding:2px 9px;border-radius:999px;font-size:10px;font-weight:700;color:#38bdf8;border-color:rgba(56,189,248,0.55);letter-spacing:0.04em;';
    this.shiftLockBadgeEl.textContent = '⊕ SHIFT LOCK: ĐÃ KHÓA TÂM (Nhấn Shift để mở)';

    this.targetLockBadgeEl = document.createElement('div');
    this.targetLockBadgeEl.className = 'hud-panel font-display';
    this.targetLockBadgeEl.style.cssText =
      'display:none;padding:2px 10px;border-radius:999px;font-size:10px;font-weight:800;color:#fbbf24;border-color:rgba(251,191,36,0.65);background:rgba(120,53,15,0.45);letter-spacing:0.04em;';
    this.targetLockBadgeEl.textContent = '🎯 ĐANG KHÓA MỤC TIÊU';

    const topTools = document.createElement('div');
    topTools.className = 'hud-panel hud-interactive';
    topTools.style.cssText =
      'padding:3px 5px;border-radius:9px;display:flex;align-items:center;gap:3px;flex-wrap:wrap;justify-content:center;';

    (Object.keys(ARENA_THEMES) as ArenaTheme[]).forEach((tKey) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game pc-only';
      btn.style.cssText = 'padding:3px 6px;border-radius:6px;font-size:10px;font-weight:600;';
      btn.textContent = ARENA_THEMES[tKey].name.replace('Đấu Trường ', '').replace('Thung Lũng ', '');
      btn.onclick = () => {
        this.selection.theme = tKey;
        this.cb.onSelectTheme(tKey);
        this.syncHudThemeUI();
      };
      this.hudThemeBtns.set(tKey, btn);
      topTools.appendChild(btn);
    });

    this.targetLockBtn = document.createElement('button');
    this.targetLockBtn.className = 'btn-game pc-only font-display';
    this.targetLockBtn.style.cssText =
      'padding:3px 8px;border-radius:6px;font-size:10px;font-weight:800;border-color:rgba(251,191,36,0.45);color:#fde68a;';
    this.targetLockBtn.title = 'Khóa mục tiêu vào đối phương — nhân vật & camera luôn nhìn về địch (Phím T)';
    this.targetLockBtn.textContent = '🎯 Khóa Địch [T]';
    this.targetLockBtn.onclick = () => this.cb.onToggleTargetLock();

    this.testResetCdBtn = document.createElement('button');
    this.testResetCdBtn.className = 'btn-game font-display';
    this.testResetCdBtn.style.cssText =
      'display:none;align-items:center;gap:3px;padding:3px 8px;border-radius:6px;font-size:10px;font-weight:800;border-color:#38bdf8;background:rgba(14,165,233,0.28);color:#e0f2fe;';
    this.testResetCdBtn.title = 'Đặt lại toàn bộ hồi chiêu về 0 (Phím R)';
    this.testResetCdBtn.textContent = '⚡ Hủy Hồi Chiêu';
    this.testResetCdBtn.onclick = () => this.cb.onTestResetCooldowns();

    this.hudLowDetailBtn = document.createElement('button');
    this.hudLowDetailBtn.className = 'btn-game pe-only';
    this.hudLowDetailBtn.style.cssText =
      'padding:3px 7px;border-radius:6px;font-size:10px;font-weight:800;';
    this.hudLowDetailBtn.title = 'Bật/Tắt chế độ Giảm Chi Tiết để chơi mượt trên điện thoại';
    this.hudLowDetailBtn.onclick = () => {
      const next = this.cb.onToggleLowDetail();
      this.setLowDetailMode(next);
    };

    this.hudPlatformBtn = document.createElement('button');
    this.hudPlatformBtn.className = 'btn-game pe-platform-badge';
    this.hudPlatformBtn.style.cssText = 'padding:3px 7px;border-radius:6px;font-size:10px;font-weight:700;';
    this.hudPlatformBtn.onclick = () => {
      this.cb.onPlatformToggle(this.platformMode === 'pc' ? 'pe' : 'pc');
    };

    this.muteBtn = document.createElement('button');
    this.muteBtn.className = 'btn-game';
    this.muteBtn.style.cssText = 'padding:3px 7px;border-radius:6px;font-size:10px;font-weight:700;';
    this.muteBtn.textContent = '🔊 Âm';
    this.muteBtn.onclick = () => {
      const muted = this.cb.onToggleMute();
      this.muteBtn.textContent = muted ? '🔇 Tắt' : '🔊 Âm';
    };

    const pauseBtn = document.createElement('button');
    pauseBtn.className = 'btn-game';
    pauseBtn.style.cssText = 'padding:3px 8px;border-radius:6px;font-size:10px;font-weight:700;';
    pauseBtn.textContent = '⏸ Menu';
    pauseBtn.onclick = () => this.cb.onTogglePause();

    this.bossTelegraphBanner = document.createElement('div');
    this.bossTelegraphBanner.className = 'hud-panel';
    this.bossTelegraphBanner.style.cssText =
      'display:none;flex-direction:column;gap:4px;padding:6px 12px;border-radius:9px;border:1.5px solid #ef4444;background:rgba(127,29,29,0.88);min-width:220px;';
    this.bossTelegraphTitleEl = document.createElement('div');
    this.bossTelegraphTitleEl.className = 'font-display';
    this.bossTelegraphTitleEl.style.cssText =
      'font-size:11px;font-weight:900;color:#fef08a;text-align:center;letter-spacing:0.04em;';
    const teleTrack = document.createElement('div');
    teleTrack.style.cssText = 'height:5px;border-radius:999px;background:rgba(0,0,0,0.45);overflow:hidden;';
    this.bossTelegraphFillEl = document.createElement('div');
    this.bossTelegraphFillEl.style.cssText = 'height:100%;width:0%;background:#facc15;';
    teleTrack.appendChild(this.bossTelegraphFillEl);
    this.bossTelegraphBanner.append(this.bossTelegraphTitleEl, teleTrack);

    this.siegeHudBar = document.createElement('div');
    this.siegeHudBar.className = 'hud-panel siege-hud-bar';

    const siegeTopLine = document.createElement('div');
    siegeTopLine.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;';
    const siegeTitleGroup = document.createElement('div');
    siegeTitleGroup.style.cssText = 'display:flex;align-items:center;gap:6px;';
    const siegeGateTitle = document.createElement('span');
    siegeGateTitle.className = 'font-display';
    siegeGateTitle.style.cssText = 'font-size:11px;font-weight:900;color:#bae6fd;letter-spacing:0.04em;';
    siegeGateTitle.textContent = '🏰 CỔNG THÀNH';
    this.siegeWaveBadgeEl = document.createElement('span');
    this.siegeWaveBadgeEl.className = 'font-display';
    this.siegeWaveBadgeEl.style.cssText =
      'font-size:10px;font-weight:800;padding:1px 6px;border-radius:6px;background:rgba(14,165,233,0.28);border:1px solid rgba(56,189,248,0.5);color:#e0f2fe;';
    siegeTitleGroup.append(siegeGateTitle, this.siegeWaveBadgeEl);

    const siegeMetaGroup = document.createElement('div');
    siegeMetaGroup.style.cssText = 'display:flex;align-items:center;gap:8px;';
    this.siegeRemainingEl = document.createElement('span');
    this.siegeRemainingEl.className = 'tabular-nums font-display';
    this.siegeRemainingEl.style.cssText = 'font-size:10.5px;font-weight:800;color:#fde047;';
    this.siegeGateHpTextEl = document.createElement('span');
    this.siegeGateHpTextEl.className = 'tabular-nums font-display';
    this.siegeGateHpTextEl.style.cssText = 'font-size:11px;font-weight:800;color:#f8fafc;';
    siegeMetaGroup.append(this.siegeRemainingEl, this.siegeGateHpTextEl);
    siegeTopLine.append(siegeTitleGroup, siegeMetaGroup);

    const siegeHpBg = document.createElement('div');
    siegeHpBg.style.cssText =
      'height:7px;border-radius:999px;background:rgba(255,255,255,0.14);overflow:hidden;';
    this.siegeGateHpFillEl = document.createElement('div');
    this.siegeGateHpFillEl.style.cssText =
      'height:100%;width:100%;background:#38bdf8;transition:width 0.12s ease, background-color 0.2s ease;';
    siegeHpBg.appendChild(this.siegeGateHpFillEl);

    this.siegeWaveSubEl = document.createElement('div');
    this.siegeWaveSubEl.style.cssText =
      'font-size:10px;font-weight:700;color:#cbd5e1;text-align:center;letter-spacing:0.02em;';

    this.siegeHudBar.append(siegeTopLine, siegeHpBg, this.siegeWaveSubEl);

    topTools.append(
      this.targetLockBtn,
      this.testResetCdBtn,
      this.hudLowDetailBtn,
      this.hudPlatformBtn,
      this.muteBtn,
      pauseBtn
    );
    centerCluster.append(
      this.matchBannerEl,
      topTools,
      this.siegeHudBar,
      this.shiftLockBadgeEl,
      this.targetLockBadgeEl,
      this.bossTelegraphBanner
    );
    topRow.appendChild(centerCluster);

    // Top-Right Cluster: P2 / Dummy / Boss + additional PvP fighters stacked cleanly on right edge
    const p2Cluster = document.createElement('div');
    p2Cluster.style.cssText = 'display:flex;flex-direction:column;align-items:flex-end;gap:5px;';

    // P2 / Dummy Status & Cooldown Cluster
    this.p2Card = document.createElement('div');
    this.p2Card.className = 'hud-panel hud-fighter-card';
    this.p2Card.style.cssText = 'width:min(268px, 28vw);border-radius:10px;padding:7px 9px;';
    const p2Header = document.createElement('div');
    p2Header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;';
    this.p2NameEl = document.createElement('span');
    this.p2NameEl.style.cssText = 'font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    this.p2HpText = document.createElement('span');
    this.p2HpText.className = 'tabular-nums font-display';
    this.p2HpText.style.cssText = 'font-size:11px;font-weight:700;color:#fca5a5;white-space:nowrap;';
    p2Header.append(this.p2NameEl, this.p2HpText);

    const p2BarBg = document.createElement('div');
    p2BarBg.style.cssText = 'height:7px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;';
    this.p2HpFill = document.createElement('div');
    this.p2HpFill.style.cssText = 'height:100%;width:100%;background:#fb7185;transition:width 0.12s ease;';
    p2BarBg.appendChild(this.p2HpFill);

    const p2HudParts = this.playerStatusCooldownHud.createPlayerSection(
      'p2',
      this.selection.opponentElement
    );
    this.p2StatusRowEl = p2HudParts.statusRow;

    this.dummyStatsEl = document.createElement('div');
    this.dummyStatsEl.className = 'tabular-nums';
    this.dummyStatsEl.style.cssText = 'display:none;font-size:10px;color:#fde68a;margin-top:3px;font-weight:600;';

    this.p2Card.append(p2Header, p2BarBg, p2HudParts.cooldownRoot, this.dummyStatsEl);

    // Dedicated Sacred Beast Boss HUD Card (Top-Right when fighting Tứ Đại Thần Thú)
    this.bossCard = document.createElement('div');
    this.bossCard.className = 'hud-panel hud-boss-bar';
    this.bossCard.style.cssText =
      'display:none;width:min(308px, 32vw);border-radius:11px;padding:7px 10px;border:1.5px solid rgba(250,204,21,0.45);flex-direction:column;gap:4px;';
    const bossTop = document.createElement('div');
    bossTop.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:6px;';
    const bossIdentity = document.createElement('div');
    this.bossNameEl = document.createElement('span');
    this.bossNameEl.className = 'font-display';
    this.bossNameEl.style.cssText = 'font-size:13px;font-weight:900;display:block;';
    this.bossMetaEl = document.createElement('span');
    this.bossMetaEl.style.cssText = 'font-size:10px;color:#cbd5e1;font-weight:600;';
    bossIdentity.append(this.bossNameEl, this.bossMetaEl);

    const bossRightMeta = document.createElement('div');
    bossRightMeta.style.cssText = 'text-align:right;';
    this.bossPhaseBadgeEl = document.createElement('span');
    this.bossPhaseBadgeEl.className = 'font-display';
    this.bossPhaseBadgeEl.style.cssText =
      'display:inline-block;font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,0.12);color:#fef08a;';
    this.bossHpTextEl = document.createElement('span');
    this.bossHpTextEl.className = 'tabular-nums font-display';
    this.bossHpTextEl.style.cssText = 'display:block;font-size:11px;font-weight:800;color:#f8fafc;margin-top:2px;';
    bossRightMeta.append(this.bossPhaseBadgeEl, this.bossHpTextEl);
    bossTop.append(bossIdentity, bossRightMeta);

    const bossHpBg = document.createElement('div');
    bossHpBg.style.cssText = 'height:8px;border-radius:999px;background:rgba(255,255,255,0.14);overflow:hidden;';
    this.bossHpFillEl = document.createElement('div');
    this.bossHpFillEl.style.cssText = 'height:100%;width:100%;background:#22c55e;transition:width 0.12s ease;';
    bossHpBg.appendChild(this.bossHpFillEl);

    this.bossStatusRowEl = document.createElement('div');
    this.bossStatusRowEl.className = 'hud-status-strip hud-status-strip-right';
    this.bossStatusRowEl.style.display = 'none';

    this.bossSkillsRowEl = document.createElement('div');
    this.bossSkillsRowEl.style.cssText = 'display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px;';

    this.bossCard.append(bossTop, bossHpBg, this.bossSkillsRowEl);

    this.pvpRightPartyEl = document.createElement('div');
    this.pvpRightPartyEl.style.cssText =
      'display:none;flex-direction:column;gap:4px;width:min(212px, 26vw);pointer-events:none;';

    p2Cluster.append(this.p2StatusRowEl, this.p2Card, this.bossStatusRowEl, this.bossCard, this.pvpRightPartyEl);
    topRow.appendChild(p2Cluster);

    this.partyRosterEl = document.createElement('div');
    this.partyRosterEl.style.cssText = 'display:none;';

    const topSection = document.createElement('div');
    topSection.style.cssText = 'display:flex;flex-direction:column;';
    topSection.append(topRow, this.partyRosterEl);
    this.hudEl.appendChild(topSection);

    // Bottom Skill Bar + Optional P2 hint (compact PC dock)
    const bottomDock = document.createElement('div');
    bottomDock.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;';

    this.p2ControlsHint = document.createElement('div');
    this.p2ControlsHint.className = 'hud-panel pc-only';
    this.p2ControlsHint.style.cssText =
      'display:none;padding:4px 11px;border-radius:999px;font-size:10px;color:#e2e8f0;';
    this.p2ControlsHint.textContent =
      'P1 (Trái): WASD + E Đỡ + J Đánh + Z X C V B F + Space Nhảy x2  |  P2 (Phải): ↑↓←→ + 0/. Đỡ + Enter Đánh + 1(Z) 2(X) 3(C) 4(V) 5(B) 6(F giữ)';

    const skillBar = document.createElement('div');
    skillBar.className = 'hud-panel hud-interactive pc-only';
    skillBar.style.cssText =
      'display:flex;gap:5px;padding:5px 8px;border-radius:11px;flex-wrap:wrap;justify-content:center;';

    SKILL_ORDER.forEach((key) => {
      const btn = document.createElement('button');
      btn.className = 'btn-game';
      btn.style.cssText =
        'position:relative;width:66px;height:58px;border-radius:8px;padding:4px 3px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;overflow:hidden;';

      const keyCap = document.createElement('span');
      keyCap.className = 'font-display';
      keyCap.style.cssText =
        'font-size:9px;font-weight:800;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,0.12);';
      keyCap.textContent = key === 'BASIC' ? 'CLICK/J' : key;

      const iconEl = document.createElement('div');
      iconEl.style.cssText = 'display:flex;align-items:center;justify-content:center;pointer-events:none;';
      iconEl.innerHTML = getSkillIconSvg(key, ELEMENT_CONFIGS[this.selection.element].colorHex, 17);

      const nameEl = document.createElement('span');
      nameEl.style.cssText =
        'font-size:9px;font-weight:600;line-height:1.1;text-align:center;color:#e2e8f0;max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';

      const cdOverlay = document.createElement('div');
      cdOverlay.style.cssText =
        'position:absolute;inset:0;background:rgba(3,7,18,0.8);display:none;align-items:center;justify-content:center;pointer-events:none;';
      const cdText = document.createElement('span');
      cdText.className = 'tabular-nums font-display';
      cdText.style.cssText = 'font-size:14px;font-weight:800;color:#ffffff;';
      cdOverlay.appendChild(cdText);

      btn.append(keyCap, iconEl, nameEl, cdOverlay);
      if (key === 'C' || key === 'V' || key === 'B' || key === 'F') {
        let holdPtr: number | null = null;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          holdPtr = e.pointerId;
          btn.setPointerCapture?.(e.pointerId);
          this.cb.onPeSkillPress(key);
        });
        const releaseHold = (e: PointerEvent) => {
          if (holdPtr !== null && e.pointerId !== holdPtr) return;
          holdPtr = null;
          this.cb.onPeSkillRelease(key);
        };
        btn.addEventListener('pointerup', releaseHold);
        btn.addEventListener('pointercancel', releaseHold);
        btn.addEventListener('lostpointercapture', releaseHold);
      } else {
        btn.onclick = () => this.cb.onTriggerSkillClick(key);
      }
      this.skillSlotEls.set(key, { btn, keyCap, iconEl, cdOverlay, cdText, nameEl });
      skillBar.appendChild(btn);
    });

    bottomDock.append(this.p2ControlsHint, skillBar);

    // Blox Fruits-style Damage Counter (mid-left edge)
    this.dmgCounterBox = document.createElement('div');
    this.dmgCounterBox.className = 'hud-panel dmg-counter-box is-idle';

    const dmgHeader = document.createElement('div');
    dmgHeader.className = 'dmg-counter-header';
    const dmgTitle = document.createElement('span');
    dmgTitle.className = 'dmg-counter-title font-display';
    dmgTitle.textContent = 'Sát Thương';
    this.dmgCounterHitsEl = document.createElement('span');
    this.dmgCounterHitsEl.className = 'dmg-counter-hits tabular-nums font-display';
    dmgHeader.append(dmgTitle, this.dmgCounterHitsEl);

    this.dmgCounterValueEl = document.createElement('div');
    this.dmgCounterValueEl.className = 'dmg-counter-value tabular-nums font-display';
    this.dmgCounterValueEl.textContent = '0';

    const dmgTrack = document.createElement('div');
    dmgTrack.className = 'dmg-counter-track';
    this.dmgCounterFillEl = document.createElement('div');
    this.dmgCounterFillEl.className = 'dmg-counter-fill';
    dmgTrack.appendChild(this.dmgCounterFillEl);

    const dmgMeta = document.createElement('div');
    dmgMeta.className = 'dmg-counter-meta tabular-nums';
    this.dmgCounterDpsEl = document.createElement('span');
    this.dmgCounterDpsEl.textContent = 'Chờ đòn';
    this.dmgCounterTotalEl = document.createElement('span');
    this.dmgCounterTotalEl.textContent = 'Tổng: 0';
    dmgMeta.append(this.dmgCounterDpsEl, this.dmgCounterTotalEl);

    this.dmgCounterBox.append(dmgHeader, this.dmgCounterValueEl, dmgTrack, dmgMeta);

    this.hudEl.append(this.dmgCounterBox, bottomDock);
    this.root.appendChild(this.hudEl);
  }

  private buildPeOverlay() {
    this.peOverlayEl = document.createElement('div');
    this.peOverlayEl.className = 'pe-touch-overlay pe-only';
    this.peOverlayEl.style.display = 'none';

    // 1. Full-Arena Empty-Space Camera Look Pad (sits underneath joystick & buttons)
    const camPad = document.createElement('div');
    camPad.className = 'pe-cam-pad hud-interactive';
    let camPointerId: number | null = null;
    let camLastX = 0;
    let camLastY = 0;

    camPad.addEventListener('pointerdown', (e) => {
      if (camPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      camPointerId = e.pointerId;
      camLastX = e.clientX;
      camLastY = e.clientY;
      camPad.setPointerCapture?.(e.pointerId);
    });
    camPad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== camPointerId) return;
      e.preventDefault();
      const dx = e.clientX - camLastX;
      const dy = e.clientY - camLastY;
      camLastX = e.clientX;
      camLastY = e.clientY;
      this.cb.onPeCameraDelta(dx, dy);
    });
    const endCamDrag = (e: PointerEvent) => {
      if (e.pointerId !== camPointerId) return;
      camPointerId = null;
    };
    camPad.addEventListener('pointerup', endCamDrag);
    camPad.addEventListener('pointercancel', endCamDrag);
    camPad.addEventListener('lostpointercapture', endCamDrag);
    this.peOverlayEl.appendChild(camPad);

    // 2. Left Virtual Movement Joystick (with deadzone & sprint feedback)
    const joyBase = document.createElement('div');
    joyBase.className = 'pe-joystick-base hud-interactive';
    const joyKnob = document.createElement('div');
    joyKnob.className = 'pe-joystick-knob';
    joyBase.appendChild(joyKnob);

    let joyPointerId: number | null = null;
    const updateJoystick = (clientX: number, clientY: number) => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = Math.max(28, rect.width * 0.36);
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR && dist > 0.001) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      const norm = Math.min(1, dist / maxR);
      if (norm < 0.13) {
        joyBase.classList.remove('is-sprint');
        this.cb.onPeMove(0, 0);
      } else {
        joyBase.classList.toggle('is-sprint', norm > 0.78);
        // +X = right, +Y = forward (up on screen = negative screen dy)
        this.cb.onPeMove(dx / maxR, -dy / maxR);
      }
    };
    const resetJoystick = (e: PointerEvent) => {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null;
      joyBase.classList.remove('is-sprint');
      joyKnob.style.transform = 'translate(0px, 0px)';
      this.cb.onPeMove(0, 0);
    };

    joyBase.addEventListener('pointerdown', (e) => {
      if (joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      joyPointerId = e.pointerId;
      joyBase.setPointerCapture?.(e.pointerId);
      updateJoystick(e.clientX, e.clientY);
    });
    joyBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      e.preventDefault();
      updateJoystick(e.clientX, e.clientY);
    });
    joyBase.addEventListener('pointerup', resetJoystick);
    joyBase.addEventListener('pointercancel', resetJoystick);
    joyBase.addEventListener('lostpointercapture', resetJoystick);
    this.peOverlayEl.appendChild(joyBase);

    // 2b. Left Landscape Quick-Utility Pills above Joystick (Target Lock + Snap Camera to Enemy + Fullscreen Landscape)
    const leftUtils = document.createElement('div');
    leftUtils.className = 'pe-left-utils';

    this.peTargetLockBtn = document.createElement('button');
    this.peTargetLockBtn.className = 'pe-util-pill hud-interactive';
    this.peTargetLockBtn.innerHTML = '<span>🎯</span><span>Khóa Địch</span>';
    this.peTargetLockBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.peTargetLockBtn.classList.add('is-pressed');
      this.cb.onToggleTargetLock();
    });
    const relTargetLock = () => this.peTargetLockBtn.classList.remove('is-pressed');
    this.peTargetLockBtn.addEventListener('pointerup', relTargetLock);
    this.peTargetLockBtn.addEventListener('pointercancel', relTargetLock);

    const recenterBtn = document.createElement('button');
    recenterBtn.className = 'pe-util-pill hud-interactive';
    recenterBtn.innerHTML = '<span>🧭</span><span>Canh Địch</span>';
    recenterBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      recenterBtn.classList.add('is-pressed');
      this.cb.onPeRecenterCamera();
    });
    const relRecenter = () => recenterBtn.classList.remove('is-pressed');
    recenterBtn.addEventListener('pointerup', relRecenter);
    recenterBtn.addEventListener('pointercancel', relRecenter);

    const fullBtn = document.createElement('button');
    fullBtn.className = 'pe-util-pill hud-interactive';
    fullBtn.innerHTML = '<span>⛶</span><span>Ngang</span>';
    fullBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      fullBtn.classList.add('is-pressed');
      void (async () => {
        try {
          if (!document.fullscreenElement) {
            await document.documentElement.requestFullscreen?.();
            const ori = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
            await ori?.lock?.('landscape');
          } else {
            await document.exitFullscreen?.();
          }
        } catch {
          // Ignore browser restrictions in embedded frames
        }
      })();
    });
    const relFull = () => fullBtn.classList.remove('is-pressed');
    fullBtn.addEventListener('pointerup', relFull);
    fullBtn.addEventListener('pointercancel', relFull);

    leftUtils.append(this.peTargetLockBtn, recenterBtn, fullBtn);
    this.peOverlayEl.appendChild(leftUtils);

    // Wind B steering hint pill on PE
    this.peWindBHintEl = document.createElement('div');
    this.peWindBHintEl.className = 'pe-windb-hint';
    this.peWindBHintEl.textContent = '🌪️ Giữ B + Kéo Joystick trái để lái lốc xoáy';
    this.peOverlayEl.appendChild(this.peWindBHintEl);

    // 3. Bottom-Right Multi-Touch Combat Cluster (Landscape-ergonomic side-by-side skill grid + 2x2 action arc)
    const rightDock = document.createElement('div');
    rightDock.className = 'pe-right-dock';

    const skillRow = document.createElement('div');
    skillRow.className = 'pe-skill-grid';

    const skillKeys = SKILL_ORDER.filter((k) => k !== 'BASIC');
    const cfg = ELEMENT_CONFIGS[this.selection.element];
    skillKeys.forEach((key) => {
      const btn = document.createElement('button');
      btn.className = 'pe-skill-btn hud-interactive';
      btn.style.borderColor = `${cfg.colorHex}88`;

      const keyCap = document.createElement('span');
      keyCap.className = 'font-display';
      keyCap.style.cssText =
        'position:absolute;top:2px;left:3px;font-size:8px;font-weight:800;color:#cbd5e1;pointer-events:none;';
      keyCap.textContent = key;

      const iconEl = document.createElement('div');
      iconEl.style.cssText = 'display:flex;align-items:center;justify-content:center;pointer-events:none;margin-top:1px;';
      iconEl.innerHTML = getSkillIconSvg(key, cfg.colorHex, 14);

      const labelEl = document.createElement('span');
      labelEl.style.cssText =
        'font-size:6.8px;font-weight:700;color:#e2e8f0;max-width:34px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none;';
      labelEl.textContent = cfg.skills[key].name.split(' ')[0];

      const cdOverlay = document.createElement('div');
      cdOverlay.className = 'pe-btn-cd';
      cdOverlay.style.display = 'none';
      const cdText = document.createElement('span');
      cdOverlay.appendChild(cdText);

      btn.append(keyCap, iconEl, labelEl, cdOverlay);

      let activePtr: number | null = null;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        activePtr = e.pointerId;
        btn.setPointerCapture?.(e.pointerId);
        btn.classList.add('is-pressed');
        this.cb.onPeSkillPress(key);
      });
      const release = (e: PointerEvent) => {
        if (activePtr !== null && e.pointerId !== activePtr) return;
        activePtr = null;
        btn.classList.remove('is-pressed');
        this.cb.onPeSkillRelease(key);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);

      this.peSkillBtns.set(key, { btn, iconEl, labelEl, cdOverlay, cdText });
      skillRow.appendChild(btn);
    });

    const actionRow = document.createElement('div');
    actionRow.className = 'pe-action-row';

    this.peShiftBtn = document.createElement('button');
    this.peShiftBtn.className = 'pe-action-btn pe-btn-shift hud-interactive';
    this.peShiftBtn.innerHTML = '<span class="pe-act-ico">⊕</span><span>KHÓA</span>';
    this.peShiftBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.peShiftBtn.classList.add('is-pressed');
      this.cb.onPeShiftLock();
    });
    const releaseShift = () => this.peShiftBtn.classList.remove('is-pressed');
    this.peShiftBtn.addEventListener('pointerup', releaseShift);
    this.peShiftBtn.addEventListener('pointercancel', releaseShift);

    this.peBlockBtn = document.createElement('button');
    this.peBlockBtn.className = 'pe-action-btn pe-btn-block hud-interactive';
    this.peBlockBtn.innerHTML = '<span class="pe-act-ico">🛡️</span><span>ĐỠ</span>';
    let blockPtr: number | null = null;
    this.peBlockBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      blockPtr = e.pointerId;
      this.peBlockBtn.setPointerCapture?.(e.pointerId);
      this.peBlockBtn.classList.add('is-pressed');
      this.cb.onPeBlockChange(true);
    });
    const releaseBlock = (e: PointerEvent) => {
      if (blockPtr !== null && e.pointerId !== blockPtr) return;
      blockPtr = null;
      this.peBlockBtn.classList.remove('is-pressed');
      this.cb.onPeBlockChange(false);
    };
    this.peBlockBtn.addEventListener('pointerup', releaseBlock);
    this.peBlockBtn.addEventListener('pointercancel', releaseBlock);
    this.peBlockBtn.addEventListener('lostpointercapture', releaseBlock);

    const jumpBtn = document.createElement('button');
    jumpBtn.className = 'pe-action-btn pe-btn-jump hud-interactive';
    jumpBtn.innerHTML = '<span class="pe-act-ico">⤒</span><span>NHẢY</span>';
    jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      jumpBtn.classList.add('is-pressed');
      this.cb.onPeJump();
    });
    const releaseJump = () => jumpBtn.classList.remove('is-pressed');
    jumpBtn.addEventListener('pointerup', releaseJump);
    jumpBtn.addEventListener('pointercancel', releaseJump);

    const basicBtn = document.createElement('button');
    basicBtn.className = 'pe-action-btn pe-btn-basic hud-interactive';
    basicBtn.innerHTML = '<span class="pe-act-ico">⚔️</span><span>ĐÁNH</span>';
    basicBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      basicBtn.classList.add('is-pressed');
      this.cb.onPeBasic();
    });
    const releaseBasic = () => basicBtn.classList.remove('is-pressed');
    basicBtn.addEventListener('pointerup', releaseBasic);
    basicBtn.addEventListener('pointercancel', releaseBasic);

    actionRow.append(this.peShiftBtn, this.peBlockBtn, jumpBtn, basicBtn);
    rightDock.append(skillRow, actionRow);
    this.peOverlayEl.appendChild(rightDock);
    this.root.appendChild(this.peOverlayEl);
  }

  private buildModal() {
    this.modalEl = document.createElement('div');
    this.modalEl.style.cssText =
      'position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(4,8,16,0.82);pointer-events:auto;z-index:50;';

    this.modalBoxEl = document.createElement('div');
    this.modalBoxEl.className = 'hud-panel';
    this.modalBoxEl.style.cssText =
      'width:min(480px,92vw);border-radius:20px;padding:26px;text-align:center;display:flex;flex-direction:column;gap:14px;';

    this.modalTitleEl = document.createElement('h2');
    this.modalTitleEl.className = 'font-display';
    this.modalTitleEl.style.cssText = 'margin:0;font-size:28px;font-weight:900;letter-spacing:0.04em;';

    this.modalSubEl = document.createElement('p');
    this.modalSubEl.style.cssText = 'margin:0;font-size:14px;color:#cbd5e1;line-height:1.5;';

    this.modalVictoryCardEl = document.createElement('div');
    this.modalVictoryCardEl.style.cssText =
      'display:none;flex-direction:column;gap:12px;padding:16px;border-radius:14px;background:rgba(15,23,42,0.86);border:1px solid rgba(255,255,255,0.14);text-align:left;';

    const btnCol = document.createElement('div');
    btnCol.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:4px;';

    this.modalResumeBtn = document.createElement('button');
    this.modalResumeBtn.className = 'btn-game font-display';
    this.modalResumeBtn.style.cssText =
      'padding:11px;border-radius:10px;font-size:13px;font-weight:700;background:linear-gradient(135deg,#0ea5e9,#6366f1);';
    this.modalResumeBtn.textContent = 'TIẾP TỤC';
    this.modalResumeBtn.onclick = () => this.cb.onResumeGame();

    this.modalPlatformBtn = document.createElement('button');
    this.modalPlatformBtn.className = 'btn-game font-display';
    this.modalPlatformBtn.style.cssText =
      'padding:10px;border-radius:10px;font-size:12px;font-weight:700;border-color:rgba(56,189,248,0.45);';
    this.modalPlatformBtn.onclick = () => {
      this.cb.onPlatformToggle(this.platformMode === 'pc' ? 'pe' : 'pc');
    };

    this.modalLowDetailBtn = document.createElement('button');
    this.modalLowDetailBtn.className = 'btn-game font-display pe-only';
    this.modalLowDetailBtn.style.cssText =
      'padding:10px;border-radius:10px;font-size:12px;font-weight:700;';
    this.modalLowDetailBtn.onclick = () => {
      const next = this.cb.onToggleLowDetail();
      this.setLowDetailMode(next);
    };

    this.modalRestartBtn = document.createElement('button');
    this.modalRestartBtn.className = 'btn-game font-display';
    this.modalRestartBtn.style.cssText =
      'padding:12px;border-radius:10px;font-size:14px;font-weight:800;letter-spacing:0.04em;background:linear-gradient(135deg,#10b981,#0284c7);';
    this.modalRestartBtn.textContent = 'CHƠI LẠI';
    this.modalRestartBtn.onclick = () => this.cb.onRestartGame();

    const lobbyBtn = document.createElement('button');
    lobbyBtn.className = 'btn-game font-display';
    lobbyBtn.style.cssText = 'padding:11px;border-radius:10px;font-size:13px;font-weight:700;';
    lobbyBtn.textContent = 'CHỌN NHÂN VẬT / MAP';
    lobbyBtn.onclick = () => this.cb.onReturnLobby();

    btnCol.append(
      this.modalResumeBtn,
      this.modalLowDetailBtn,
      this.modalPlatformBtn,
      this.modalRestartBtn,
      lobbyBtn
    );
    this.modalBoxEl.append(this.modalTitleEl, this.modalSubEl, this.modalVictoryCardEl, btnCol);
    this.modalEl.appendChild(this.modalBoxEl);
    this.root.appendChild(this.modalEl);
  }

  public syncLobbySelectionUI() {
    const cfg = ELEMENT_CONFIGS[this.selection.element];

    this.elementBtns.forEach((btn, key) => {
      const active = key === this.selection.element;
      const c = ELEMENT_CONFIGS[key].colorHex;
      btn.style.borderColor = active ? c : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(30,41,59,0.98)' : 'rgba(15,23,42,0.85)';
      btn.style.boxShadow = active ? `0 0 14px ${c}44` : 'none';
    });

    this.modeBtns.forEach((btn, key) => {
      const active = key === this.selection.mode;
      btn.style.borderColor = active ? '#38bdf8' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(14,165,233,0.25)' : 'rgba(15,23,42,0.85)';
    });

    this.themeBtns.forEach((btn, key) => {
      const active = key === this.selection.theme;
      btn.style.borderColor = active ? '#fbbf24' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(245,158,11,0.22)' : 'rgba(15,23,42,0.85)';
    });

    const isPve = this.selection.mode === 'pve';
    const isSiege = this.selection.mode === 'siege';
    const isPvp = this.selection.mode === 'pvp';

    this.envRowEl.style.display = isSiege ? 'none' : 'flex';
    this.siegeMapNoticeEl.style.display = isSiege ? 'block' : 'none';
    const isBossMode = isPve && this.selection.pveSubMode === 'boss';
    const isLan =
      (isPvp && this.selection.pvpType === 'lan') ||
      (isBossMode && this.selection.bossPartyMode === 'lan_coop');
    const showDifficulty = isPve || isSiege || (isPvp && this.selection.pvpType === 'ai');

    const isMultiPvpAi = isPvp && this.selection.pvpType === 'ai' && this.selection.pvpPlayerCount >= 3;
    const showSingleOppPicker =
      isPvp && (this.selection.pvpType === 'local_p2' || (this.selection.pvpType === 'ai' && this.selection.pvpPlayerCount === 2));

    this.pveSubRow.style.display = isPve ? 'grid' : 'none';
    this.difficultySection.style.display = showDifficulty ? 'flex' : 'none';
    this.bossSelectPanel.style.display = isBossMode ? 'flex' : 'none';
    this.bossCountRow.style.display =
      isBossMode && this.selection.bossPartyMode === 'ai_party' ? 'grid' : 'none';
    this.bossAllySection.style.display =
      isBossMode && this.selection.bossPartyMode === 'ai_party' && this.selection.bossPlayerCount >= 2
        ? 'flex'
        : 'none';
    this.siegePartyPanel.style.display = isSiege ? 'flex' : 'none';
    this.siegeAllySection.style.display =
      isSiege && this.selection.siegePlayerCount >= 2 ? 'flex' : 'none';
    this.pvpSubRow.style.display = isPvp ? 'grid' : 'none';
    this.pvpCountRow.style.display = isPvp && this.selection.pvpType === 'ai' ? 'flex' : 'none';
    this.oppElementRow.style.display = showSingleOppPicker ? 'flex' : 'none';
    this.pvpSlotsSection.style.display = isMultiPvpAi ? 'flex' : 'none';
    this.oppElementLabelEl.textContent = 'Nguyên tố đối thủ:';
    this.lanPanel.style.display = isLan ? 'flex' : 'none';

    this.siegeCountBtns.forEach((btn, cnt) => {
      const active = cnt === this.selection.siegePlayerCount;
      btn.style.borderColor = active ? '#38bdf8' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(14,165,233,0.24)' : 'rgba(15,23,42,0.85)';
    });

    this.siegeAllyRows.forEach((entry, idx) => {
      entry.row.style.display = idx < this.selection.siegePlayerCount - 1 ? 'flex' : 'none';
      const chosen = this.selection.siegeAllyElements[idx];
      entry.elBtns.forEach((btn, key) => {
        const active = key === chosen;
        const c = ELEMENT_CONFIGS[key].colorHex;
        btn.style.borderColor = active ? c : 'rgba(255,255,255,0.14)';
        btn.style.background = active ? 'rgba(30,41,59,0.98)' : 'rgba(15,23,42,0.82)';
        btn.style.boxShadow = active ? `0 0 8px ${c}44` : 'none';
      });
    });

    this.pveSubBtns.forEach((btn, key) => {
      const active = key === this.selection.pveSubMode;
      btn.style.borderColor = active ? '#fbbf24' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(245,158,11,0.24)' : 'rgba(15,23,42,0.85)';
    });

    const dCfg = PVE_DIFFICULTIES[this.selection.pveDifficulty];
    this.difficultyBtns.forEach((btn, key) => {
      const active = key === this.selection.pveDifficulty;
      const color =
        key === 'easy'
          ? '#4ade80'
          : key === 'normal'
            ? '#38bdf8'
            : key === 'hard'
              ? '#fb923c'
              : '#ef4444';
      btn.style.borderColor = active ? color : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(30,41,59,0.96)' : 'rgba(15,23,42,0.85)';
      btn.style.color = active ? color : '#e2e8f0';
    });
    this.difficultyDescEl.textContent = `Cấp AI ${dCfg.level}: ${dCfg.shortDesc}`;

    this.bossBtns.forEach((btn, key) => {
      const active = key === this.selection.bossId;
      const c = SACRED_BEASTS[key].colorHex;
      btn.style.borderColor = active ? c : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(30,41,59,0.96)' : 'rgba(15,23,42,0.85)';
      btn.style.boxShadow = active ? `0 0 12px ${c}44` : 'none';
    });

    this.bossPartyModeBtns.forEach((btn, key) => {
      const active = key === this.selection.bossPartyMode;
      btn.style.borderColor = active ? '#38bdf8' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(14,165,233,0.24)' : 'rgba(15,23,42,0.85)';
    });

    this.bossCountBtns.forEach((btn, cnt) => {
      const active = cnt === this.selection.bossPlayerCount;
      btn.style.borderColor = active ? '#4ade80' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(34,197,94,0.22)' : 'rgba(15,23,42,0.85)';
    });

    this.bossAllyRows.forEach((entry, idx) => {
      entry.row.style.display = idx < this.selection.bossPlayerCount - 1 ? 'flex' : 'none';
      const chosen = this.selection.bossAllyElements[idx];
      entry.elBtns.forEach((btn, key) => {
        const active = key === chosen;
        const c = ELEMENT_CONFIGS[key].colorHex;
        btn.style.borderColor = active ? c : 'rgba(255,255,255,0.14)';
        btn.style.background = active ? 'rgba(30,41,59,0.98)' : 'rgba(15,23,42,0.82)';
        btn.style.boxShadow = active ? `0 0 8px ${c}44` : 'none';
      });
    });

    const bDef = SACRED_BEASTS[this.selection.bossId];
    const scaledHp = Math.round(bDef.baseHp * dCfg.bossHpMult);
    this.bossPreviewBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
        <strong style="color:${bDef.colorHex};font-size:12px;">${bDef.title}</strong>
        <span class="tabular-nums" style="color:#fde047;font-weight:800;">${scaledHp} HP</span>
      </div>
      <div style="color:#94a3b8;margin-bottom:4px;">Môi trường: <span style="color:#e2e8f0;font-weight:600;">${bDef.envName}</span></div>
      <div style="color:#cbd5e1;margin-bottom:4px;">${bDef.summary}</div>
      <div style="color:#94a3b8;font-size:10px;">Combo 4 đòn: ${bDef.combos.map((c) => c.name).join(' → ')}</div>
    `;

    this.pvpTypeBtns.forEach((btn, key) => {
      const active = key === this.selection.pvpType;
      btn.style.borderColor = active ? '#a855f7' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(168,85,247,0.24)' : 'rgba(15,23,42,0.85)';
    });

    this.pvpCountBtns.forEach((btn, cnt) => {
      const active = cnt === this.selection.pvpPlayerCount;
      btn.style.borderColor = active ? '#c084fc' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(168,85,247,0.24)' : 'rgba(15,23,42,0.85)';
    });

    this.oppElementBtns.forEach((btn, key) => {
      const active = key === this.selection.opponentElement;
      const c = ELEMENT_CONFIGS[key].colorHex;
      btn.style.borderColor = active ? c : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(30,41,59,0.98)' : 'rgba(15,23,42,0.85)';
    });

    this.pvpSlotRows.forEach((entry, idx) => {
      entry.row.style.display = idx < this.selection.pvpPlayerCount - 1 ? 'flex' : 'none';
      const role = this.selection.pvpSlotRoles[idx];
      const isAlly = role === 'ally';
      entry.roleBtn.textContent = isAlly ? '🛡️ Đồng Đội' : '⚔️ Đối Thủ';
      entry.roleBtn.style.borderColor = isAlly ? '#38bdf8' : '#fb7185';
      entry.roleBtn.style.background = isAlly
        ? 'rgba(14,165,233,0.24)'
        : 'rgba(244,63,94,0.2)';
      entry.roleBtn.style.color = isAlly ? '#bae6fd' : '#fecdd3';

      const chosen = this.selection.pvpSlotElements[idx];
      entry.elBtns.forEach((btn, key) => {
        const active = key === chosen;
        const c = ELEMENT_CONFIGS[key].colorHex;
        btn.style.borderColor = active ? c : 'rgba(255,255,255,0.14)';
        btn.style.background = active ? 'rgba(30,41,59,0.98)' : 'rgba(15,23,42,0.82)';
        btn.style.boxShadow = active ? `0 0 8px ${c}44` : 'none';
      });
    });

    this.syncLanUI();

    this.heroTitleEl.textContent = `Hệ ${cfg.name} — ${cfg.title}`;
    this.heroTitleEl.style.color = cfg.colorHex;
    this.heroWeaponEl.textContent = `Vũ khí: ${cfg.weaponName}`;
    this.heroSummaryEl.textContent = cfg.summary;

    this.skillPreviewList.innerHTML = '';
    SKILL_ORDER.forEach((k) => {
      const s = cfg.skills[k];
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:5px 8px;border-radius:8px;background:rgba(255,255,255,0.04);';
      row.innerHTML = `
        <div style="display:flex;gap:7px;align-items:flex-start;">
          <span class="font-display" style="min-width:26px;text-align:center;font-size:11px;font-weight:800;padding:2px 5px;border-radius:5px;background:${cfg.colorHex}28;color:${cfg.colorHex};">${k === 'BASIC' ? 'ĐÁNH' : k}</span>
          <div>
            <div style="font-size:12px;font-weight:700;color:#f1f5f9;">${s.name}</div>
            <div style="font-size:11px;color:#94a3b8;line-height:1.3;">${s.shortDesc}</div>
          </div>
        </div>
        <span style="font-size:10px;font-weight:700;color:#fde68a;white-space:nowrap;">${s.damageText}</span>
      `;
      this.skillPreviewList.appendChild(row);
    });
  }

  public setLanIps(ips: string[]) {
    this.lanIps = ips;
    this.syncLanUI();
  }

  public setOnlineConnected(connected: boolean) {
    this.onlineConnected = connected;
    if (this.onlineServerBadgeEl) {
      this.onlineServerBadgeEl.textContent = connected ? '● Máy chủ sẵn sàng' : '○ Đang kết nối...';
      this.onlineServerBadgeEl.style.color = connected ? '#4ade80' : '#fbbf24';
      this.onlineServerBadgeEl.style.borderColor = connected
        ? 'rgba(74,222,128,0.45)'
        : 'rgba(251,191,36,0.4)';
    }
  }

  public setPublicRooms(rooms: OnlineRoomSummary[]) {
    this.onlinePublicRooms = rooms;
    this.renderPublicRoomsList();
  }

  private renderPublicRoomsList() {
    if (!this.onlineRoomListEl) return;
    this.onlineRoomListEl.innerHTML = '';
    if (this.onlinePublicRooms.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:11px;color:#64748b;padding:6px 4px;line-height:1.35;';
      empty.textContent =
        'Chưa có phòng công khai nào đang mở. Bấm ⚡ Ghép Nhanh hoặc + Tạo Phòng rồi gửi Link Mời!';
      this.onlineRoomListEl.appendChild(empty);
      return;
    }

    for (const r of this.onlinePublicRooms) {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 7px;border-radius:7px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);';

      const info = document.createElement('div');
      info.style.cssText = 'min-width:0;display:flex;flex-direction:column;gap:1px;';
      const modeTag =
        r.roomMode === 'boss'
          ? `🐉 ${SACRED_BEASTS[r.bossId]?.name ?? 'Thần Thú'}`
          : '⚔️ PvP';
      const topLine = document.createElement('div');
      topLine.style.cssText = 'font-size:11px;font-weight:700;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      topLine.innerHTML = `<span style="color:#38bdf8;">${r.code}</span> · ${modeTag} · <span style="color:#fde047;">${r.playerCount}/${r.maxPlayers}</span>`;
      const subLine = document.createElement('div');
      subLine.style.cssText = 'font-size:10px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      subLine.textContent = `Chủ phòng: ${r.hostName || 'Đấu Sĩ'}`;
      info.append(topLine, subLine);

      const joinBtn = document.createElement('button');
      joinBtn.className = 'btn-game';
      joinBtn.style.cssText =
        'padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;border-color:#38bdf8;background:rgba(14,165,233,0.22);color:#e0f2fe;flex-shrink:0;';
      joinBtn.textContent = 'Vào';
      joinBtn.onclick = () => {
        this.setLanError('');
        this.cb.onLanJoinRoom(r.code);
      };

      row.append(info, joinBtn);
      this.onlineRoomListEl.appendChild(row);
    }
  }

  private copyTextToClipboard(text: string, onDone: () => void) {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(text)
        .then(onDone)
        .catch(() => {
          this.fallbackCopy(text);
          onDone();
        });
    } else {
      this.fallbackCopy(text);
      onDone();
    }
  }

  private copyInviteLink() {
    if (!this.lanRoomInfo) return;
    // Always copy the origin of the current server hosting this room!
    // (ais-dev and ais-pre run isolated server memory, so sending an ais-pre link
    // for a room created on ais-dev would fail with "Không tìm thấy phòng".)
    const currentOrigin = window.location.origin;
    const url = new URL(`${currentOrigin}/`);
    url.searchParams.set('room', this.lanRoomInfo.code);
    const inviteUrl = url.toString();

    const markCopied = () => {
      if (this.copyResetTimer !== null) window.clearTimeout(this.copyResetTimer);
      this.onlineCopyLinkBtn.textContent = '✓ Đã chép link mời!';
      this.onlineCopyLinkBtn.style.borderColor = '#4ade80';
      this.onlineCopyLinkBtn.style.background = 'rgba(34,197,94,0.25)';
      if (isAiStudioDevHost()) {
        this.setLanNotice(
          `Đã chép link phòng ${this.lanRoomInfo?.code} trên bản Dev (ais-dev). Lưu ý: chỉ mở được trên cùng bản ais-dev này — muốn chơi với bạn khác mạng, hãy bấm "Mở Bản Công Khai (ais-pre)" và tạo phòng ở đó!`
        );
      } else {
        this.setLanNotice(
          `Đã chép link mời phòng ${this.lanRoomInfo?.code}! Gửi link hoặc mã ${this.lanRoomInfo?.code} cho bạn bè.`
        );
      }
      this.copyResetTimer = window.setTimeout(() => {
        this.onlineCopyLinkBtn.textContent = '🔗 Sao chép Link Mời';
        this.onlineCopyLinkBtn.style.borderColor = '#38bdf8';
        this.onlineCopyLinkBtn.style.background = 'rgba(14,165,233,0.22)';
      }, 2400);
    };

    this.copyTextToClipboard(inviteUrl, markCopied);
  }

  private fallbackCopy(text: string) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // Ignore copy failure
    }
    document.body.removeChild(ta);
  }

  public setLanState(slot: PlayerSlotId | null, info: LanRoomInfo | null) {
    this.lanSlot = slot;
    this.lanRoomInfo = info;
    if (info) {
      this.setLanBusy(false);
      this.selection.theme = info.theme;
      if (info.roomMode === 'boss') {
        this.selection.mode = 'pve';
        this.selection.pveSubMode = 'boss';
        this.selection.bossPartyMode = 'lan_coop';
        this.selection.bossId = info.bossId;
        this.selection.pveDifficulty = info.pveDifficulty;
      } else {
        this.selection.mode = 'pvp';
        this.selection.pvpType = 'lan';
      }
      this.themeBtns.forEach((btn, key) => {
        const active = key === info.theme;
        btn.style.borderColor = active ? '#fbbf24' : 'rgba(255,255,255,0.16)';
        btn.style.background = active ? 'rgba(245,158,11,0.22)' : 'rgba(15,23,42,0.85)';
      });
    }
    this.syncLanUI();
  }

  public setLanBusy(busy: boolean, noticeMsg?: string) {
    if (this.onlineQuickJoinBtn) {
      this.onlineQuickJoinBtn.disabled = busy;
      this.onlineQuickJoinBtn.style.opacity = busy ? '0.6' : '1';
    }
    if (this.onlineCreateRoomBtn) {
      this.onlineCreateRoomBtn.disabled = busy;
      this.onlineCreateRoomBtn.style.opacity = busy ? '0.6' : '1';
    }
    if (this.onlineJoinRoomBtn) {
      this.onlineJoinRoomBtn.disabled = busy;
      this.onlineJoinRoomBtn.style.opacity = busy ? '0.6' : '1';
    }
    if (noticeMsg !== undefined) {
      this.setLanNotice(noticeMsg);
    }
  }

  public setLanNotice(msg: string) {
    if (!this.lanNoticeEl) return;
    if (!msg) {
      this.lanNoticeEl.style.display = 'none';
      this.lanNoticeEl.textContent = '';
    } else {
      this.lanNoticeEl.style.display = 'block';
      this.lanNoticeEl.textContent = msg;
    }
  }

  public setLanError(msg: string) {
    if (!msg) {
      this.lanErrorEl.style.display = 'none';
      this.lanErrorEl.textContent = '';
    } else {
      this.setLanNotice('');
      this.lanErrorEl.style.display = 'block';
      this.lanErrorEl.textContent = msg;
    }
  }

  private isLanSelected(): boolean {
    const isPvpLan = this.selection.mode === 'pvp' && this.selection.pvpType === 'lan';
    const isBossLan =
      this.selection.mode === 'pve' &&
      this.selection.pveSubMode === 'boss' &&
      this.selection.bossPartyMode === 'lan_coop';
    return isPvpLan || isBossLan;
  }

  private syncLanUI() {
    const isLan = this.isLanSelected();
    if (!isLan) {
      this.startBtn.disabled = false;
      this.startBtn.style.opacity = '1';
      this.startBtn.textContent = 'BẮT ĐẦU CHIẾN ĐẤU';
      return;
    }

    const hostName = window.location.hostname;
    const isLocalhost = hostName === 'localhost' || hostName === '127.0.0.1';
    if (isLocalhost && this.lanIps.length > 0) {
      this.lanUrlHint.textContent = `Đang chạy nội bộ (LAN cùng Wi-Fi: http://${this.lanIps[0]}:3000). Để bạn bè khác Wi-Fi/4G cùng vào, hãy mở link web công khai của ứng dụng.`;
    } else if (isAiStudioDevHost()) {
      this.lanUrlHint.textContent =
        'Đang chạy ở Link Dev (ais-dev): chỉ 2 tab cùng mở link ais-dev này mới vào chung phòng được. Để bạn bè vào bằng mã/link, hãy dùng Bản Công Khai (ais-pre).';
    } else {
      this.lanUrlHint.textContent =
        'Phòng được giữ 90 giây nếu bạn chuyển sang Zalo/Messenger để gửi mã. Bạn bè chỉ cần nhập mã 4 ký tự hoặc bấm Link Mời.';
    }

    if (!this.lanRoomInfo || !this.lanSlot) {
      this.lanActionsRow.style.display = 'flex';
      this.lanStatusBox.style.display = 'none';
      this.renderPublicRoomsList();
      this.startBtn.disabled = true;
      this.startBtn.style.opacity = '0.55';
      this.startBtn.textContent = 'HÃY GHÉP NHANH HOẶC VÀO PHÒNG ONLINE';
      return;
    }

    this.lanActionsRow.style.display = 'none';
    this.lanStatusBox.style.display = 'flex';

    const occupied = this.lanRoomInfo.players.filter((p) => p.connected);
    const activeConnected = occupied.filter((p) => !p.reconnecting);
    const reconnectingList = occupied.filter((p) => p.reconnecting);
    const isHost = this.lanSlot === this.lanRoomInfo.hostSlot;
    const isPublic = this.lanRoomInfo.isPublic !== false;
    const modeText =
      this.lanRoomInfo.roomMode === 'boss'
        ? `Thần Thú: ${SACRED_BEASTS[this.lanRoomInfo.bossId]?.name ?? ''} (${PVE_DIFFICULTIES[this.lanRoomInfo.pveDifficulty]?.name ?? ''})`
        : 'PvP Hỗn Chiến (2–4 Người)';

    if (this.onlineHostVisibilityBtn) {
      this.onlineHostVisibilityBtn.style.display = isHost ? 'inline-block' : 'none';
      this.onlineHostVisibilityBtn.textContent = isPublic ? '🌐 Công khai' : '🔒 Riêng tư';
      this.onlineHostVisibilityBtn.style.borderColor = isPublic ? '#22c55e' : '#f59e0b';
      this.onlineHostVisibilityBtn.style.background = isPublic
        ? 'rgba(34,197,94,0.18)'
        : 'rgba(245,158,11,0.18)';
      this.onlineHostVisibilityBtn.style.color = isPublic ? '#bbf7d0' : '#fde68a';
    }

    const slotsHtml = this.lanRoomInfo.players
      .map((p) => {
        if (!p.connected) {
          return `<span style="padding:2px 6px;border-radius:6px;background:rgba(255,255,255,0.05);color:#64748b;font-size:10px;">${p.slot.toUpperCase()}: Trống</span>`;
        }
        const elCfg = ELEMENT_CONFIGS[p.element];
        const isMe = p.slot === this.lanSlot;
        const isH = p.slot === this.lanRoomInfo!.hostSlot;
        const label = p.name ? `${p.name} · ${elCfg.name}` : `${p.slot.toUpperCase()}: ${elCfg.name}`;
        if (p.reconnecting) {
          return `<span style="padding:2px 6px;border-radius:6px;background:rgba(245,158,11,0.18);border:1px solid rgba(251,191,36,0.55);color:#fde68a;font-size:10px;font-weight:700;">${label}${isH ? ' ★' : ''} (Chờ vào lại...)</span>`;
        }
        return `<span style="padding:2px 6px;border-radius:6px;background:${elCfg.colorHex}22;border:1px solid ${elCfg.colorHex}66;color:${elCfg.colorHex};font-size:10px;font-weight:700;">${label}${isMe ? ' (Bạn)' : ''}${isH ? ' ★' : ''}</span>`;
      })
      .join(' ');

    this.lanStatusText.innerHTML = `
      <div>Mã phòng: <strong style="color:#38bdf8;font-size:14px;letter-spacing:0.08em;">${this.lanRoomInfo.code}</strong> · ${occupied.length}/4 người · <span style="color:${isPublic ? '#4ade80' : '#fbbf24'};">${isPublic ? 'Công khai' : 'Riêng tư'}</span> · <span style="color:#fde047;">${modeText}</span></div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${slotsHtml}</div>
    `;

    const minNeeded = this.lanRoomInfo.roomMode === 'pvp' ? 2 : 1;
    const ready = activeConnected.length >= minNeeded;
    if (isHost) {
      this.startBtn.disabled = !ready;
      this.startBtn.style.opacity = ready ? '1' : '0.55';
      if (ready) {
        this.startBtn.textContent = `BẮT ĐẦU TRẬN ONLINE (${activeConnected.length} NGƯỜI)`;
      } else if (reconnectingList.length > 0) {
        this.startBtn.textContent = 'ĐỢI NGƯỜI CHƠI KẾT NỐI LẠI...';
      } else {
        this.startBtn.textContent = 'CHỜ THÊM NGƯỜI VÀO PHÒNG...';
      }
    } else {
      this.startBtn.disabled = true;
      this.startBtn.style.opacity = '0.65';
      this.startBtn.textContent = ready
        ? `CHỜ CHỦ PHÒNG (${this.lanRoomInfo.hostSlot.toUpperCase()}) BẮT ĐẦU...`
        : 'ĐÃ VÀO PHÒNG ONLINE';
    }
  }

  public syncHudThemeUI() {
    this.hudThemeBtns.forEach((btn, key) => {
      const active = key === this.selection.theme;
      btn.style.borderColor = active ? '#fbbf24' : 'rgba(255,255,255,0.16)';
      btn.style.background = active ? 'rgba(245,158,11,0.25)' : 'rgba(18,27,45,0.9)';
    });
  }

  public setAtmosphereLabel(label: string, enabled: boolean) {
    if (this.atmosphereLabelEl) {
      this.atmosphereLabelEl.textContent = `Thời khắc: ${label}`;
    }
    if (this.elementalLightingBtn) {
      this.elementalLightingBtn.textContent = enabled ? 'Ánh sáng Hệ: Bật' : 'Ánh sáng Hệ: Tắt';
      this.elementalLightingBtn.style.borderColor = enabled
        ? '#38bdf8'
        : 'rgba(255,255,255,0.18)';
      this.elementalLightingBtn.style.background = enabled
        ? 'rgba(14,165,233,0.22)'
        : 'rgba(15,23,42,0.85)';
    }
  }

  public setPlatformMode(mode: PlatformMode) {
    this.platformMode = mode;
    this.selection.platformMode = mode;
    document.body.classList.toggle('mode-pe', mode === 'pe');
    document.body.classList.toggle('mode-pc', mode === 'pc');

    if (this.lobbyPlatformBtn) {
      this.lobbyPlatformBtn.textContent =
        mode === 'pe' ? '📱 PE (Cảm ứng) · Đổi sang PC' : '🖥️ PC (Phím/Chuột) · Đổi sang PE';
      this.lobbyPlatformBtn.style.borderColor = mode === 'pe' ? '#4ade80' : '#38bdf8';
      this.lobbyPlatformBtn.style.background =
        mode === 'pe' ? 'rgba(20,83,45,0.88)' : 'rgba(14,30,54,0.92)';
    }
    if (this.hudPlatformBtn) {
      this.hudPlatformBtn.textContent = mode === 'pe' ? '📱 PE' : '🖥️ PC';
      this.hudPlatformBtn.style.borderColor = mode === 'pe' ? '#4ade80' : '#38bdf8';
      this.hudPlatformBtn.style.background =
        mode === 'pe' ? 'rgba(20,83,45,0.88)' : 'rgba(14,30,54,0.92)';
    }
    if (this.modalPlatformBtn) {
      this.modalPlatformBtn.textContent =
        mode === 'pe'
          ? '📱 ĐANG DÙNG CHẾ ĐỘ PE (CẢM ỨNG) — CHUYỂN SANG PC'
          : '🖥️ ĐANG DÙNG CHẾ ĐỘ PC (PHÍM/CHUỘT) — CHUYỂN SANG PE';
    }
    if (this.peOverlayEl) {
      this.peOverlayEl.style.display =
        this.currentPhase === 'playing' && mode === 'pe' ? 'block' : 'none';
    }
    if (this.crosshairEl) {
      this.crosshairEl.style.display =
        this.currentPhase === 'playing' && !this.lastHideCrosshair ? 'block' : 'none';
    }
  }

  public setLowDetailMode(enabled: boolean) {
    this.lowDetailMode = enabled;
    this.selection.lowDetailMode = enabled;
    if (this.lobbyLowDetailBtn) {
      this.lobbyLowDetailBtn.textContent = enabled ? '⚡ Giảm Lag: Bật' : '🪶 Giảm Chi Tiết: Tắt';
      this.lobbyLowDetailBtn.style.borderColor = enabled ? '#22c55e' : 'rgba(255,255,255,0.22)';
      this.lobbyLowDetailBtn.style.background = enabled
        ? 'rgba(21,128,61,0.42)'
        : 'rgba(15,23,42,0.85)';
      this.lobbyLowDetailBtn.style.color = enabled ? '#dcfce7' : '#e2e8f0';
    }
    if (this.hudLowDetailBtn) {
      this.hudLowDetailBtn.textContent = enabled ? '⚡ Nhẹ: Bật' : '🪶 Giảm Lag';
      this.hudLowDetailBtn.style.borderColor = enabled ? '#22c55e' : 'rgba(255,255,255,0.22)';
      this.hudLowDetailBtn.style.background = enabled
        ? 'rgba(21,128,61,0.52)'
        : 'rgba(18,27,45,0.9)';
      this.hudLowDetailBtn.style.color = enabled ? '#dcfce7' : '#f4f7ff';
    }
    if (this.modalLowDetailBtn) {
      this.modalLowDetailBtn.textContent = enabled
        ? '⚡ GIẢM CHI TIẾT / GIẢM LAG: ĐANG BẬT'
        : '🪶 ĐỒ HỌA ĐẦY ĐỦ — BẬT GIẢM CHI TIẾT (ĐIỆN THOẠI)';
      this.modalLowDetailBtn.style.borderColor = enabled ? '#22c55e' : 'rgba(255,255,255,0.28)';
      this.modalLowDetailBtn.style.background = enabled
        ? 'rgba(21,128,61,0.46)'
        : 'rgba(18,27,45,0.9)';
    }
  }

  public setPeWindBHint(active: boolean) {
    if (this.peWindBHintEl) {
      this.peWindBHintEl.style.display =
        active && this.platformMode === 'pe' && this.currentPhase === 'playing' ? 'block' : 'none';
    }
    const bBtn = this.peSkillBtns.get('B')?.btn;
    if (bBtn) {
      bBtn.style.boxShadow = active
        ? '0 0 16px rgba(56,189,248,0.85)'
        : '0 4px 14px rgba(0,0,0,0.48)';
    }
  }

  public setTargetLock(active: boolean, targetName = '') {
    if (this.targetLockBadgeEl) {
      this.targetLockBadgeEl.style.display = active ? 'block' : 'none';
      this.targetLockBadgeEl.textContent = targetName
        ? `🎯 ĐANG KHÓA MỤC TIÊU: ${targetName}`
        : '🎯 ĐANG KHÓA MỤC TIÊU';
    }
    if (this.targetLockBtn) {
      this.targetLockBtn.style.borderColor = active ? '#fbbf24' : 'rgba(251,191,36,0.45)';
      this.targetLockBtn.style.background = active ? 'rgba(245,158,11,0.38)' : '';
      this.targetLockBtn.style.color = active ? '#ffffff' : '#fde68a';
      this.targetLockBtn.style.boxShadow = active ? '0 0 12px rgba(251,191,36,0.55)' : 'none';
      this.targetLockBtn.textContent = active ? '🎯 Đang Khóa [T]' : '🎯 Khóa Địch [T]';
    }
    if (this.peTargetLockBtn) {
      this.peTargetLockBtn.style.borderColor = active ? '#fbbf24' : 'rgba(255,255,255,0.22)';
      this.peTargetLockBtn.style.background = active ? 'rgba(245,158,11,0.48)' : '';
      this.peTargetLockBtn.style.boxShadow = active ? '0 0 14px rgba(251,191,36,0.65)' : 'none';
      this.peTargetLockBtn.innerHTML = active
        ? '<span>🎯</span><span style="color:#fef08a;">Đang Khóa</span>'
        : '<span>🎯</span><span>Khóa Địch</span>';
    }
  }

  public setShiftLock(active: boolean) {
    this.shiftLockBadgeEl.style.display = active ? 'block' : 'none';
    if (this.peShiftBtn) {
      this.peShiftBtn.style.borderColor = active ? '#38bdf8' : 'rgba(255,255,255,0.34)';
      this.peShiftBtn.style.background = active ? 'rgba(14,165,233,0.45)' : 'rgba(12,20,36,0.82)';
      this.peShiftBtn.style.boxShadow = active ? '0 0 14px rgba(56,189,248,0.65)' : '0 6px 18px rgba(0,0,0,0.5)';
      this.peShiftBtn.innerHTML = active
        ? '<span style="font-size:13px;color:#38bdf8;">⊕</span><span style="color:#bae6fd;">TỰ NGẮM</span>'
        : '<span style="font-size:13px;">⊕</span><span>KHÓA</span>';
    }
    this.crosshairEl.innerHTML = active
      ? `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8.5" stroke="#38bdf8" stroke-width="2"/>
        <line x1="12" y1="1" x2="12" y2="6" stroke="#38bdf8" stroke-width="1.8"/>
        <line x1="12" y1="18" x2="12" y2="23" stroke="#38bdf8" stroke-width="1.8"/>
        <line x1="1" y1="12" x2="6" y2="12" stroke="#38bdf8" stroke-width="1.8"/>
        <line x1="18" y1="12" x2="23" y2="12" stroke="#38bdf8" stroke-width="1.8"/>
        <circle cx="12" cy="12" r="2.4" fill="#fbbf24"/>
      </svg>
    `
      : `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8" stroke="rgba(255,255,255,0.72)" stroke-width="1.6"/>
        <circle cx="12" cy="12" r="2.2" fill="#ffffff"/>
      </svg>
    `;
  }

  public setPhase(
    phase: GamePhase,
    modalTitle = '',
    modalSub = '',
    hideCrosshair = false,
    matchSummary?: MatchEndSummary
  ) {
    this.currentPhase = phase;
    this.lastHideCrosshair = hideCrosshair;
    this.lobbyEl.style.display = phase === 'lobby' ? 'flex' : 'none';
    this.hudEl.style.display = phase === 'playing' || phase === 'paused' ? 'flex' : 'none';
    if (phase === 'lobby') {
      this.resetDamageCounter();
      if (this.siegeHudBar) {
        this.siegeHudBar.style.display = 'none';
        this.siegeHudBar.classList.remove('is-alert');
      }
    }
    this.crosshairEl.style.display = phase === 'playing' && !hideCrosshair ? 'block' : 'none';
    if (this.peOverlayEl) {
      this.peOverlayEl.style.display =
        phase === 'playing' && this.platformMode === 'pe' ? 'block' : 'none';
    }
    if (this.peWindBHintEl && phase !== 'playing') {
      this.peWindBHintEl.style.display = 'none';
    }
    this.modalEl.style.display = phase === 'paused' || phase === 'ended' ? 'flex' : 'none';

    if (phase === 'paused') {
      this.modalBoxEl.style.borderColor = 'rgba(255,255,255,0.16)';
      this.modalBoxEl.style.boxShadow = '0 22px 60px rgba(0,0,0,0.6)';
      this.modalTitleEl.textContent = 'TẠM DỪNG';
      this.modalTitleEl.style.color = '#38bdf8';
      this.modalSubEl.textContent = 'Trận đấu đang tạm dừng. Bạn có thể tiếp tục hoặc đổi hệ nguyên tố.';
      this.modalVictoryCardEl.style.display = 'none';
      this.modalResumeBtn.style.display = 'block';
      this.modalLowDetailBtn.style.display = 'block';
      this.modalPlatformBtn.style.display = 'block';
      this.modalRestartBtn.style.display = 'block';
      this.modalRestartBtn.textContent = 'ĐẤU LẠI';
    } else if (phase === 'ended') {
      this.modalResumeBtn.style.display = 'none';
      this.modalLowDetailBtn.style.display = 'none';
      this.modalPlatformBtn.style.display = 'none';
      if (matchSummary) {
        const wCfg = ELEMENT_CONFIGS[matchSummary.winnerElement];
        const lCfg = matchSummary.loserElement ? ELEMENT_CONFIGS[matchSummary.loserElement] : null;
        this.modalBoxEl.style.borderColor = `${wCfg.colorHex}66`;
        this.modalBoxEl.style.boxShadow = `0 22px 70px rgba(0,0,0,0.72), 0 0 36px ${wCfg.colorHex}26`;
        this.modalTitleEl.textContent = matchSummary.title;
        this.modalTitleEl.style.color = matchSummary.won ? '#4ade80' : '#fb7185';
        this.modalSubEl.textContent = matchSummary.subtitle;

        this.modalVictoryCardEl.style.display = 'flex';
        this.modalVictoryCardEl.style.borderColor = `${wCfg.colorHex}55`;
        this.modalVictoryCardEl.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#94a3b8;">Nhân vật chiến thắng</div>
              <div class="font-display" style="font-size:18px;font-weight:800;color:${wCfg.colorHex};margin-top:2px;">
                ${matchSummary.winnerName} · Hệ ${wCfg.name}
              </div>
              <div style="font-size:12px;color:#e2e8f0;margin-top:2px;">${wCfg.title} · ${wCfg.weaponName}</div>
            </div>
            <div style="min-width:56px;height:56px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;background:${wCfg.colorHex}22;border:1.5px solid ${wCfg.colorHex};color:${wCfg.colorHex};font-weight:900;font-size:10px;" class="font-display">
              ${getElementLogoSvg(matchSummary.winnerElement, 26)}
              <span>${wCfg.name.toUpperCase()}</span>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:${matchSummary.loserName ? '1fr 1fr' : '1fr'};gap:8px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);">
            <div style="padding:10px;border-radius:10px;background:rgba(255,255,255,0.05);">
              <div style="font-size:11px;color:#94a3b8;">Tổng sát thương gây ra</div>
              <div class="font-display" style="font-size:22px;font-weight:900;color:#fde047;font-variant-numeric:tabular-nums;margin-top:2px;">
                ${matchSummary.winnerDamageDealt} HP
              </div>
            </div>
            ${
              matchSummary.loserName && lCfg
                ? `<div style="padding:10px;border-radius:10px;background:rgba(255,255,255,0.03);">
                    <div style="font-size:11px;color:#94a3b8;">${matchSummary.loserName} (${lCfg.name})</div>
                    <div class="font-display" style="font-size:18px;font-weight:800;color:#cbd5e1;font-variant-numeric:tabular-nums;margin-top:4px;">
                      ${matchSummary.loserDamageDealt ?? 0} HP
                    </div>
                  </div>`
                : ''
            }
          </div>
          ${
            matchSummary.participants && matchSummary.participants.length > 0
              ? `<div style="display:flex;flex-direction:column;gap:5px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);">
                  <div style="font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.06em;">Bảng thành tích đấu sĩ</div>
                  ${matchSummary.participants
                    .map((pt) => {
                      const pc = ELEMENT_CONFIGS[pt.element];
                      return `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 8px;border-radius:7px;background:rgba(255,255,255,0.04);font-size:11px;">
                        <span style="font-weight:700;color:${pc.colorHex};">${pt.name} (${pc.name})</span>
                        <span class="tabular-nums" style="color:#cbd5e1;">HP: ${Math.max(0, Math.ceil(pt.hp))}/${pt.maxHp} · ST: <strong style="color:#fde047;">${pt.damageDealt}</strong></span>
                      </div>`;
                    })
                    .join('')}
                </div>`
              : ''
          }
        `;
        this.modalRestartBtn.style.display = matchSummary.showPlayAgain === false ? 'none' : 'block';
        this.modalRestartBtn.textContent = 'CHƠI LẠI';
      } else {
        this.modalBoxEl.style.borderColor = 'rgba(255,255,255,0.16)';
        this.modalBoxEl.style.boxShadow = '0 22px 60px rgba(0,0,0,0.6)';
        this.modalTitleEl.textContent = modalTitle;
        this.modalTitleEl.style.color = modalTitle.includes('THẮNG') ? '#4ade80' : '#fb7185';
        this.modalSubEl.textContent = modalSub;
        this.modalVictoryCardEl.style.display = 'none';
        this.modalRestartBtn.style.display = 'block';
        this.modalRestartBtn.textContent = 'CHƠI LẠI';
      }
    }
  }

  public configureSkillBar(element: ElementType, showP2Hint: boolean, bannerText: string) {
    const cfg = ELEMENT_CONFIGS[element];
    this.isLocal2pActive = showP2Hint;
    this.playerStatusCooldownHud.configurePlayer('p1', element, false);
    SKILL_ORDER.forEach((key) => {
      const slot = this.skillSlotEls.get(key);
      if (slot) {
        slot.nameEl.textContent = cfg.skills[key].name;
        slot.iconEl.innerHTML = getSkillIconSvg(key, cfg.colorHex, 17);
        slot.btn.style.borderColor = `${cfg.colorHex}55`;
        if (key === 'BASIC') {
          slot.keyCap.textContent = showP2Hint ? 'J' : 'CLICK/J';
        }
      }
      const peSlot = this.peSkillBtns.get(key);
      if (peSlot) {
        peSlot.btn.style.borderColor = `${cfg.colorHex}88`;
        peSlot.iconEl.innerHTML = getSkillIconSvg(key, cfg.colorHex, 16);
        peSlot.labelEl.textContent = cfg.skills[key].name.split(' ')[0];
      }
    });
    if (this.testResetCdBtn) {
      this.testResetCdBtn.style.display = this.selection.mode === 'test' ? 'inline-flex' : 'none';
    }
    if (this.targetLockBtn) {
      this.targetLockBtn.style.display = showP2Hint ? 'none' : '';
    }
    this.p2ControlsHint.style.display = showP2Hint ? 'block' : 'none';
    this.matchBannerEl.textContent = bannerText;
    this.lastLeftPartyHtml = '';
    this.lastRightPartyHtml = '';
    this.resetDamageCounter();
    this.syncHudThemeUI();
  }

  public setMatchBanner(text: string) {
    if (this.matchBannerEl) {
      this.matchBannerEl.textContent = text;
    }
  }

  public updateCombatHUD(
    p1: FighterStatsSnapshot,
    p2: FighterStatsSnapshot,
    p1Cooldowns: Record<string, number>,
    holdFActive: boolean,
    p2Cooldowns: Record<string, number> = {},
    p2HoldFActive = false,
    bossSnapshot: BossHudSnapshot | null = null,
    extraParticipants: FighterStatsSnapshot[] = [],
    siegeSnapshot: SiegeHudSnapshot | null = null
  ) {
    const c1 = ELEMENT_CONFIGS[p1.element];
    const p1HeaderSig = `${p1.name}:${p1.element}`;
    if (p1HeaderSig !== this.lastP1HeaderSig) {
      this.lastP1HeaderSig = p1HeaderSig;
      this.p1NameEl.style.display = 'inline-flex';
      this.p1NameEl.style.alignItems = 'center';
      this.p1NameEl.style.gap = '5px';
      this.p1NameEl.style.minWidth = '0';
      this.p1NameEl.innerHTML = `${getElementLogoSvg(p1.element, 14)}<span style="overflow:hidden;text-overflow:ellipsis;">${p1.name} (${c1.name})</span>`;
    }
    this.p1NameEl.style.color = c1.colorHex;
    this.p1HpText.textContent = `${p1.hp} / ${p1.maxHp} HP`;
    this.p1HpFill.style.width = `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`;
    this.p1HpFill.style.background = c1.colorHex;
    this.playerStatusCooldownHud.updatePlayer('p1', p1, p1Cooldowns, holdFActive, false);
    this.updateDamageCounter(p1, c1.colorHex);

    if (this.peBlockBtn) {
      const brokenLock = (p1.blockBreakLockRemaining ?? 0) > 0.05;
      this.peBlockBtn.style.opacity = brokenLock ? '0.42' : '1';
      this.peBlockBtn.style.borderColor = p1.isBlocking
        ? '#38bdf8'
        : brokenLock
          ? '#ef4444'
          : '#94a3b8';
      this.peBlockBtn.style.boxShadow = p1.isBlocking
        ? '0 0 14px rgba(56,189,248,0.65)'
        : '0 4px 14px rgba(0,0,0,0.48)';
    }

    if (bossSnapshot && bossSnapshot.active) {
      this.p2StatusRowEl.style.display = 'none';
      this.p2Card.style.display = 'none';
      this.bossStatusRowEl.style.display = 'flex';
      this.bossCard.style.display = 'flex';
      this.updateBossCard(bossSnapshot);
    } else {
      this.p2StatusRowEl.style.display = 'flex';
      this.p2Card.style.display = 'block';
      this.bossStatusRowEl.style.display = 'none';
      this.bossCard.style.display = 'none';
      this.bossTelegraphBanner.style.display = 'none';

      const c2 = ELEMENT_CONFIGS[p2.element];
      const p2HeaderSig = `${p2.isDummy ? 'D' : 'F'}:${p2.name}:${p2.element}`;
      if (p2HeaderSig !== this.lastP2HeaderSig) {
        this.lastP2HeaderSig = p2HeaderSig;
        if (p2.isDummy) {
          this.p2NameEl.textContent = `${p2.name}`;
        } else {
          this.p2NameEl.style.display = 'inline-flex';
          this.p2NameEl.style.alignItems = 'center';
          this.p2NameEl.style.gap = '5px';
          this.p2NameEl.style.minWidth = '0';
          this.p2NameEl.innerHTML = `${getElementLogoSvg(p2.element, 14)}<span style="overflow:hidden;text-overflow:ellipsis;">${p2.name} (${c2.name})</span>`;
        }
      }
      this.p2NameEl.style.color = p2.isDummy ? '#fde047' : c2.colorHex;
      this.p2HpText.textContent = p2.isDummy ? `∞ (${p2.hp}/${p2.maxHp})` : `${p2.hp} / ${p2.maxHp} HP`;
      this.p2HpFill.style.width = `${Math.max(0, (p2.hp / p2.maxHp) * 100)}%`;
      this.p2HpFill.style.background = p2.isDummy ? '#f59e0b' : c2.colorHex;
      this.playerStatusCooldownHud.updatePlayer(
        'p2',
        p2,
        p2Cooldowns,
        p2HoldFActive,
        this.isLocal2pActive
      );

      if (p2.isDummy) {
        this.dummyStatsEl.style.display = 'block';
        this.dummyStatsEl.textContent = `Tổng ST: ${p2.totalDamageTaken} HP · DPS: ${p2.recentDps}/s`;
      } else {
        this.dummyStatsEl.style.display = 'none';
      }
    }

    if (siegeSnapshot && siegeSnapshot.active && this.siegeHudBar) {
      this.siegeHudBar.style.display = 'flex';
      this.siegeHudBar.classList.toggle('is-alert', siegeSnapshot.gateUnderAttack);
      this.siegeWaveBadgeEl.textContent = `ĐỢT ${siegeSnapshot.wave}/${siegeSnapshot.maxWaves}`;
      this.siegeRemainingEl.textContent =
        siegeSnapshot.interWaveTimer > 0
          ? `⏳ Đợt kế ${siegeSnapshot.interWaveTimer.toFixed(1)}s`
          : `⚔️ Còn ${siegeSnapshot.enemiesRemaining}/${siegeSnapshot.enemiesTotal}`;
      this.siegeGateHpTextEl.textContent = `${siegeSnapshot.gateHp} / ${siegeSnapshot.gateMaxHp} HP`;
      const ratio = Math.max(0, Math.min(1, siegeSnapshot.gateHp / Math.max(1, siegeSnapshot.gateMaxHp)));
      this.siegeGateHpFillEl.style.width = `${(ratio * 100).toFixed(1)}%`;
      this.siegeGateHpFillEl.style.background =
        ratio > 0.55 ? '#38bdf8' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
      this.siegeWaveSubEl.textContent = siegeSnapshot.gateUnderAttack
        ? `🔥 Cổng thành đang bị tấn công! · ${siegeSnapshot.waveLabel}`
        : siegeSnapshot.interWaveTimer > 0
          ? `🛡️ Đã đẩy lùi Đợt ${siegeSnapshot.wave}! Hồi +120 HP Cổng Thành...`
          : siegeSnapshot.waveLabel;
      this.siegeWaveSubEl.style.color = siegeSnapshot.gateUnderAttack
        ? '#fca5a5'
        : siegeSnapshot.interWaveTimer > 0
          ? '#86efac'
          : '#cbd5e1';
    } else if (this.siegeHudBar) {
      this.siegeHudBar.style.display = 'none';
      this.siegeHudBar.classList.remove('is-alert');
    }

    const isBossMode = Boolean(bossSnapshot && bossSnapshot.active);
    this.partyRosterEl.style.display = 'none';
    if (isBossMode) {
      this.pvpRightPartyEl.style.display = 'none';
      const teammates = extraParticipants.filter((pt) => pt.id !== p1.id);
      if (teammates.length > 0) {
        this.pveLeftPartyEl.style.display = 'flex';
        const html = teammates.map(renderCompactPartyCardHtml).join('');
        if (html !== this.lastLeftPartyHtml) {
          this.lastLeftPartyHtml = html;
          this.pveLeftPartyEl.innerHTML = html;
        }
      } else {
        this.pveLeftPartyEl.style.display = 'none';
      }
    } else {
      const otherFighters = extraParticipants.filter((pt) => pt.id !== p1.id && pt.id !== p2.id);
      const allies = otherFighters.filter((pt) => Boolean(pt.isAlly));
      const rivals = otherFighters.filter((pt) => !pt.isAlly);

      if (allies.length > 0) {
        this.pveLeftPartyEl.style.display = 'flex';
        const html = allies.map(renderCompactPartyCardHtml).join('');
        if (html !== this.lastLeftPartyHtml) {
          this.lastLeftPartyHtml = html;
          this.pveLeftPartyEl.innerHTML = html;
        }
      } else {
        this.pveLeftPartyEl.style.display = 'none';
      }

      if (rivals.length > 0) {
        this.pvpRightPartyEl.style.display = 'flex';
        const html = rivals.map(renderCompactPartyCardHtml).join('');
        if (html !== this.lastRightPartyHtml) {
          this.lastRightPartyHtml = html;
          this.pvpRightPartyEl.innerHTML = html;
        }
      } else {
        this.pvpRightPartyEl.style.display = 'none';
      }
    }

    SKILL_ORDER.forEach((key) => {
      const slot = this.skillSlotEls.get(key);
      const peSlot = this.peSkillBtns.get(key);
      const rem = p1Cooldowns[key] ?? 0;

      const isHoldSkill =
        key === 'F' ||
        (key === 'C' && p1.element === 'lightning') ||
        (key === 'V' && (p1.element === 'fire' || p1.element === 'lightning'));
      const isHoldActive =
        (key === 'F' && holdFActive) ||
        (key === 'C' && p1.element === 'lightning' && Boolean(p1.isChannelingLightningC)) ||
        (key === 'V' &&
          ((p1.element === 'fire' && Boolean(p1.isChannelingFireV)) ||
            (p1.element === 'lightning' && Boolean(p1.isChannelingLightningV))));

      if (key === 'F' && (p1.element === 'lightning' || p1.element === 'void')) {
        const charges =
          p1.element === 'void' ? (p1.voidFCharges ?? 0) : (p1.lightningFCharges ?? 0);
        const label = charges > 0 && rem <= 0.05 ? `Còn ${charges} lần` : c1.skills.F.name;
        if (slot) slot.nameEl.textContent = label;
        if (peSlot) peSlot.labelEl.textContent = charges > 0 && rem <= 0.05 ? `x${charges}` : c1.skills.F.name;
      }

      if (isHoldSkill) {
        if (!isHoldActive && rem > 0.05) {
          const t = rem < 1 ? rem.toFixed(1) : `${Math.ceil(rem)}`;
          if (slot) {
            slot.cdOverlay.style.display = 'flex';
            slot.cdText.textContent = t;
            slot.btn.style.boxShadow = 'none';
            slot.btn.style.borderColor = `${c1.colorHex}55`;
          }
          if (peSlot) {
            peSlot.cdOverlay.style.display = 'flex';
            peSlot.cdText.textContent = t;
            peSlot.btn.style.boxShadow = '0 4px 14px rgba(0,0,0,0.48)';
            peSlot.btn.style.borderColor = `${c1.colorHex}88`;
          }
        } else {
          if (slot) {
            slot.cdOverlay.style.display = 'none';
            slot.btn.style.boxShadow = isHoldActive ? `0 0 16px ${c1.colorHex}` : 'none';
            slot.btn.style.borderColor = isHoldActive ? c1.colorHex : `${c1.colorHex}55`;
          }
          if (peSlot) {
            peSlot.cdOverlay.style.display = 'none';
            peSlot.btn.style.boxShadow = isHoldActive ? `0 0 14px ${c1.colorHex}` : '0 4px 14px rgba(0,0,0,0.48)';
            peSlot.btn.style.borderColor = isHoldActive ? c1.colorHex : `${c1.colorHex}88`;
          }
        }
        return;
      }

      if (rem > 0.05) {
        const t = rem < 1 ? rem.toFixed(1) : `${Math.ceil(rem)}`;
        if (slot) {
          slot.cdOverlay.style.display = 'flex';
          slot.cdText.textContent = t;
        }
        if (peSlot) {
          peSlot.cdOverlay.style.display = 'flex';
          peSlot.cdText.textContent = t;
        }
      } else {
        if (slot) {
          slot.cdOverlay.style.display = 'none';
          slot.btn.style.boxShadow = 'none';
          slot.btn.style.borderColor = `${c1.colorHex}55`;
        }
        if (peSlot) {
          peSlot.cdOverlay.style.display = 'none';
          peSlot.btn.style.boxShadow = '0 2px 8px rgba(0,0,0,0.24)';
          peSlot.btn.style.borderColor = `${c1.colorHex}88`;
        }
      }
    });
  }

  private formatDamageNumber(value: number): string {
    const rounded = Math.round(value * 10) / 10;
    if (Math.abs(rounded - Math.round(rounded)) < 0.05) {
      return Math.round(rounded).toLocaleString('en-US');
    }
    return rounded.toLocaleString('en-US', { maximumFractionDigits: 1 });
  }

  public resetDamageCounter() {
    this.lastTrackedTotalDamage = 0;
    this.comboDamage = 0;
    this.displayedComboDamage = 0;
    this.comboHits = 0;
    this.comboElapsed = 0;
    this.comboIdleTime = 0;
    this.lastDamageTickMs = 0;
    this.lastPopAnimMs = 0;
    if (!this.dmgCounterBox) return;
    this.dmgCounterBox.classList.add('is-idle');
    this.dmgCounterBox.classList.remove('is-active');
    this.dmgCounterBox.style.borderColor = 'rgba(255, 255, 255, 0.14)';
    this.dmgCounterBox.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.5)';
    this.dmgCounterHitsEl.style.display = 'none';
    this.dmgCounterValueEl.textContent = '0';
    this.dmgCounterValueEl.style.color = '#e2e8f0';
    this.dmgCounterValueEl.classList.remove('is-pop');
    this.dmgCounterFillEl.style.width = '0%';
    this.dmgCounterDpsEl.textContent = 'Chờ đòn';
    this.dmgCounterTotalEl.textContent = 'Tổng: 0';
  }

  private updateDamageCounter(p1: FighterStatsSnapshot, colorHex: string) {
    if (!this.dmgCounterBox) return;
    const now = performance.now();
    const dt =
      this.lastDamageTickMs > 0
        ? Math.min(0.1, Math.max(0, (now - this.lastDamageTickMs) / 1000))
        : 0;
    this.lastDamageTickMs = now;

    if (p1.totalDamageDealt < this.lastTrackedTotalDamage - 0.01) {
      this.comboDamage = 0;
      this.displayedComboDamage = 0;
      this.comboHits = 0;
      this.comboElapsed = 0;
      this.comboIdleTime = 0;
      this.lastTrackedTotalDamage = p1.totalDamageDealt;
    }

    const delta = p1.totalDamageDealt - this.lastTrackedTotalDamage;
    if (delta > 0.04) {
      this.lastTrackedTotalDamage = p1.totalDamageDealt;
      if (this.comboDamage <= 0.01) {
        this.comboElapsed = 0;
        this.comboHits = 0;
      }
      this.comboDamage = Math.round((this.comboDamage + delta) * 10) / 10;
      this.comboHits += 1;
      this.comboIdleTime = 0;
      this.comboElapsed += dt;

      if (now - this.lastPopAnimMs >= 45) {
        this.lastPopAnimMs = now;
        this.dmgCounterValueEl.classList.remove('is-pop');
        void this.dmgCounterValueEl.offsetWidth;
        this.dmgCounterValueEl.classList.add('is-pop');
      }
    } else if (this.comboDamage > 0) {
      this.comboIdleTime += dt;
      this.comboElapsed += dt;
      if (this.comboIdleTime >= this.comboResetWindowSec) {
        this.comboDamage = 0;
        this.displayedComboDamage = 0;
        this.comboHits = 0;
        this.comboElapsed = 0;
        this.comboIdleTime = 0;
      }
    }

    if (this.comboDamage > 0) {
      const diff = this.comboDamage - this.displayedComboDamage;
      if (Math.abs(diff) < 0.25) {
        this.displayedComboDamage = this.comboDamage;
      } else {
        this.displayedComboDamage += diff * Math.min(1, Math.max(0.2, dt * 22));
      }

      const pct = Math.max(
        0,
        Math.min(100, (1 - this.comboIdleTime / this.comboResetWindowSec) * 100)
      );
      const dps = this.comboDamage / Math.max(0.65, this.comboElapsed);

      this.dmgCounterBox.classList.add('is-active');
      this.dmgCounterBox.classList.remove('is-idle');
      this.dmgCounterBox.style.borderColor = `${colorHex}aa`;
      this.dmgCounterBox.style.boxShadow = `0 10px 28px rgba(0, 0, 0, 0.58), 0 0 18px ${colorHex}36`;
      this.dmgCounterHitsEl.style.display = 'inline-block';
      this.dmgCounterHitsEl.textContent = `${this.comboHits} đòn`;
      this.dmgCounterValueEl.textContent = this.formatDamageNumber(this.displayedComboDamage);
      this.dmgCounterValueEl.style.color = '#fde047';
      this.dmgCounterFillEl.style.width = `${pct.toFixed(1)}%`;
      this.dmgCounterFillEl.style.background = `linear-gradient(90deg, ${colorHex}, #fde047)`;
      this.dmgCounterDpsEl.textContent = `${this.formatDamageNumber(dps)} DPS`;
    } else {
      this.dmgCounterBox.classList.add('is-idle');
      this.dmgCounterBox.classList.remove('is-active');
      this.dmgCounterBox.style.borderColor = 'rgba(255, 255, 255, 0.14)';
      this.dmgCounterBox.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.45)';
      this.dmgCounterHitsEl.style.display = 'none';
      this.dmgCounterValueEl.textContent = '0';
      this.dmgCounterValueEl.style.color = '#e2e8f0';
      this.dmgCounterFillEl.style.width = '0%';
      this.dmgCounterDpsEl.textContent = 'Chờ đòn';
    }

    this.dmgCounterTotalEl.textContent = `Tổng: ${this.formatDamageNumber(p1.totalDamageDealt)}`;
  }

  private updateBossCard(b: BossHudSnapshot) {
    const def = SACRED_BEASTS[b.id];
    this.bossCard.style.borderColor = b.isEnraged ? '#ef4444' : `${b.colorHex}88`;
    this.bossNameEl.textContent = b.name;
    this.bossNameEl.style.color = b.colorHex;
    this.bossMetaEl.textContent = `${b.elementLabel} · Cấp ${b.level} (${b.difficultyName})`;

    this.bossPhaseBadgeEl.textContent =
      b.phase === 3
        ? '🔥 CUỒNG NỘ (<20%)'
        : b.phase === 2
          ? '⚡ GIAI ĐOẠN 2 (<50%)'
          : 'GIAI ĐOẠN 1';
    this.bossPhaseBadgeEl.style.background =
      b.phase === 3
        ? 'rgba(220,38,38,0.85)'
        : b.phase === 2
          ? 'rgba(217,119,6,0.75)'
          : 'rgba(255,255,255,0.12)';

    this.bossHpTextEl.textContent = `${b.hp} / ${b.maxHp} HP`;
    this.bossHpFillEl.style.width = `${Math.max(0, (b.hp / Math.max(1, b.maxHp)) * 100)}%`;
    this.bossHpFillEl.style.background = b.isEnraged
      ? 'linear-gradient(90deg,#ef4444,#f97316)'
      : b.colorHex;

    // Status pills mounted ABOVE Boss health bar
    const badges: string[] = [];
    if (b.isDefending) {
      badges.push(
        `<span class="hud-status-pill" style="background:rgba(14,165,233,0.9);border:1px solid #38bdf8;color:#e0f2fe;">🛡️ HỘ THỂ -${Math.round(b.defendReduction * 100)}%</span>`
      );
    }
    if (b.id === 'zhuque') {
      badges.push(
        b.revivedOnce
          ? `<span class="hud-status-pill" style="background:rgba(51,65,85,0.88);border:1px solid #64748b;color:#cbd5e1;font-weight:700;">✓ Đã Niết Bàn</span>`
          : `<span class="hud-status-pill" style="background:rgba(124,45,18,0.88);border:1px solid #f97316;color:#fed7aa;">🔥 Niết Bàn Sẵn Sàng</span>`
      );
    }
    if (b.frozenRemaining > 0.05) {
      badges.push(
        `<span class="hud-status-pill hud-status-freeze" style="background:rgba(8,47,73,0.94);border:1px solid #38bdf8;color:#e0f2fe;">${getFrozenStatusSvg(14)} BĂNG ${b.frozenRemaining.toFixed(1)}s</span>`
      );
    }
    if (b.burnRemaining > 0.05) {
      badges.push(
        `<span class="hud-status-pill hud-status-burn" style="background:rgba(124,29,18,0.92);border:1px solid #fb923c;color:#ffedd5;">${getBurnStatusSvg(14)} CHÁY ${b.burnRemaining.toFixed(1)}s</span>`
      );
    }
    if (b.stunRemaining > 0.05) {
      badges.push(
        `<span class="hud-status-pill hud-status-stun" style="background:rgba(113,63,18,0.94);border:1px solid #facc15;color:#fef9c3;">${getStunStatusSvg(14)} CHOÁNG ${b.stunRemaining.toFixed(1)}s</span>`
      );
    }
    if ((b.trappedRemaining ?? 0) > 0.05) {
      badges.push(
        `<span class="hud-status-pill" style="background:rgba(120,53,15,0.94);border:1px solid #f59e0b;color:#fef3c7;">${getTrapStatusSvg(14)} KHÓNG CHẾ ${b.trappedRemaining!.toFixed(1)}s</span>`
      );
    }
    if (b.slowRemaining > 0.05) {
      const slowPct = (b.slowFactor ?? 0) > 0.08 ? ` ${Math.round(b.slowFactor! * 100)}%` : '';
      badges.push(
        `<span class="hud-status-pill hud-status-slow" style="background:rgba(15,23,42,0.92);border:1px solid rgba(125,211,252,0.75);color:#bae6fd;">${getSlowStatusSvg(14)} CHẬM${slowPct} ${b.slowRemaining.toFixed(1)}s</span>`
      );
    }
    this.bossStatusRowEl.innerHTML = badges.join('');

    // Boss 5 skills pills
    this.bossSkillsRowEl.innerHTML = def.skills
      .map((s) => {
        const rem = b.cooldowns[s.key] ?? 0;
        const ready = rem <= 0.05;
        return `
          <div style="padding:3px 4px;border-radius:6px;background:${ready ? `${b.colorHex}22` : 'rgba(15,23,42,0.88)'};border:1px solid ${ready ? `${b.colorHex}66` : 'rgba(255,255,255,0.12)'};text-align:center;">
            <div style="font-size:9px;font-weight:700;color:${ready ? '#f8fafc' : '#94a3b8'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${s.name}">${s.name}</div>
            <div class="tabular-nums font-display" style="font-size:10px;font-weight:800;color:${ready ? b.colorHex : '#fbbf24'};">${ready ? 'SẴN' : `${Math.ceil(rem)}s`}</div>
          </div>
        `;
      })
      .join('');

    // Telegraph banner
    if (b.telegraphLabel) {
      this.bossTelegraphBanner.style.display = 'flex';
      this.bossTelegraphTitleEl.textContent = `⚠️ THẦN THÚ TỤ CHIÊU: ${b.telegraphLabel.toUpperCase()}`;
      this.bossTelegraphFillEl.style.width = `${Math.round(b.telegraphProgress * 100)}%`;
    } else {
      this.bossTelegraphBanner.style.display = 'none';
    }
  }

  public spawnPopup(ev: DamagePopupEvent) {
    const el = document.createElement('div');
    el.className = 'dmg-popup';
    el.textContent = ev.text;
    el.style.color = ev.color;
    el.style.fontSize = `${Math.round(22 * (ev.scale ?? 1))}px`;
    this.popupLayer.appendChild(el);
    this.popups.push({
      el,
      worldPos: ev.worldPos.clone(),
      age: 0,
      life: 1.05,
      baseScale: ev.scale ?? 1,
    });
  }

  public updatePopups(dt: number, camera: THREE.Camera) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += dt;
      if (p.age >= p.life) {
        p.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      p.worldPos.y += dt * 1.15;
      _projVec.copy(p.worldPos).project(camera);
      if (_projVec.z > 1) {
        p.el.style.display = 'none';
        continue;
      }
      p.el.style.display = 'block';
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;
      const t = p.age / p.life;
      const popScale = t < 0.15 ? 0.6 + (t / 0.15) * 0.65 : 1.25 - (t - 0.15) * 0.35;
      p.el.style.left = `${sx}px`;
      p.el.style.top = `${sy}px`;
      p.el.style.opacity = `${t > 0.65 ? Math.max(0, (1 - t) / 0.35) : 1}`;
      p.el.style.transform = `translate(-50%,-50%) scale(${popScale.toFixed(2)})`;
    }
  }

  public clearPopups() {
    for (const p of this.popups) p.el.remove();
    this.popups = [];
  }
}
