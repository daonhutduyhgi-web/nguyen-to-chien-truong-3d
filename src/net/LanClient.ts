import {
  ArenaTheme,
  BeastSkillKey,
  ElementType,
  LanRoomInfo,
  OnlineRoomSummary,
  PlayerSlotId,
  PveDifficulty,
  SacredBeastId,
  SkillKey,
} from '../types';

export interface RemoteStatePayload {
  slot: PlayerSlotId;
  pos: [number, number, number];
  vel: [number, number, number];
  yaw: number;
  animState: string;
  isFlying: boolean;
  isSkating: boolean;
  isChargingArmor: boolean;
  isBlocking?: boolean;
  windBHold?: boolean;
  windBSteer?: [number, number, number];
  fireVHold?: boolean;
  fireVAim?: [number, number, number];
  lightningCHold?: boolean;
  lightningCAim?: [number, number, number];
  lightningVHold?: boolean;
  lightningVAim?: [number, number, number];
  lightningXCloak?: boolean;
  voidCXActive?: boolean;
  voidCXSteer?: [number, number, number];
  jumpSpinActive: boolean;
  element: ElementType;
}

export interface RemoteSkillPayload {
  slot: PlayerSlotId;
  key: SkillKey;
  comboStep?: number;
  comboMode?:
    | 'zv_barrage'
    | 'fire_zc_barrage'
    | 'water_zc_clones'
    | 'water_xf_front_shields'
    | 'water_zvbf_castle'
    | 'water_xzcvb_phoenix'
    | 'lightning_zf_throw'
    | 'lightning_xf_glide'
    | 'wood_cb_buddha'
    | 'spirit_vc_oni'
    | 'spirit_bc_dragon'
    | 'void_xf_flight'
    | 'void_cf_sweep'
    | 'void_cx_orb'
    | 'void_vf_backflip'
    | 'void_vx_beam'
    | 'void_domain_cast'
    | 'void_cvbf_cast'
    | 'void_zxf_rct'
    | 'void_zc_combo';
  aimDir: [number, number, number];
  targetPoint: [number, number, number];
  pos: [number, number, number];
  yaw: number;
}

export interface RemoteDamageAppliedPayload {
  targetSlot: PlayerSlotId | 'boss';
  hp: number;
  maxHp?: number;
  amount: number;
  sourceSlot: PlayerSlotId | 'boss';
  element: ElementType;
  isHeavy: boolean;
  hitDir?: [number, number, number];
  freezeDuration: number;
  burnDps: number;
  burnDuration: number;
  frostDps?: number;
  frostDuration?: number;
  piercesAllDefense?: boolean;
  knockback: number;
  stunDuration?: number;
  trappedDuration?: number;
  slowFactor?: number;
  slowDuration?: number;
  popupText?: string;
}

export interface BossStatePayload {
  pos: [number, number, number];
  vel: [number, number, number];
  yaw: number;
  hp: number;
  maxHp: number;
  bossPhase: 1 | 2 | 3;
  isDefending: boolean;
  defendReduction: number;
  revivedOnce: boolean;
  telegraphLabel: string;
  telegraphProgress: number;
  telegraphTarget: [number, number, number];
}

export interface BossSkillPayload {
  skillKey: BeastSkillKey;
  comboStep?: number;
  targetPos: [number, number, number];
  targetId: string;
  isTelegraphStart?: boolean;
  telegraphSec?: number;
  telegraphLabel?: string;
}

export interface CombatRegenPayload {
  updates: { slot: PlayerSlotId; hp: number }[];
}

export interface BossRevivedPayload {
  bossHp: number;
  bossMaxHp: number;
}

export interface BossHealedPayload {
  bossHp: number;
  bossMaxHp: number;
  amount: number;
}

export interface LanMatchStartedData {
  theme: ArenaTheme;
  roomMode: 'pvp' | 'boss';
  bossId: SacredBeastId;
  pveDifficulty: PveDifficulty;
  hostSlot: PlayerSlotId;
  bossMaxHp: number;
  players: { slot: PlayerSlotId; name?: string; element: ElementType; hp: number; maxHp: number }[];
}

export interface LanMatchEndedData {
  winnerSlot: PlayerSlotId | 'players' | 'boss';
  players: { slot: PlayerSlotId; name?: string; element: ElementType; hp: number; maxHp: number; damageDealt: number }[];
  bossDamageDealt?: number;
}

export interface LanCallbacks {
  onConnected: () => void;
  onDisconnected: () => void;
  onReconnecting?: (code: string) => void;
  onConnectionChange?: (connected: boolean) => void;
  onRoomsUpdated?: (rooms: OnlineRoomSummary[]) => void;
  onJoined: (code: string, slot: PlayerSlotId, rejoined?: boolean) => void;
  onRoomInfo: (info: LanRoomInfo) => void;
  onPeerLeft: (slot: PlayerSlotId) => void;
  onError: (message: string) => void;
  onRoomExpired?: (message: string) => void;
  onMatchStarted: (data: LanMatchStartedData) => void;
  onReturnLobby: () => void;
  onRemoteState: (payload: RemoteStatePayload) => void;
  onRemoteSkill: (payload: RemoteSkillPayload) => void;
  onBossState: (payload: BossStatePayload) => void;
  onBossSkill: (payload: BossSkillPayload) => void;
  onBossRevived: (payload: BossRevivedPayload) => void;
  onBossHealed: (payload: BossHealedPayload) => void;
  onCombatApplied: (payload: RemoteDamageAppliedPayload) => void;
  onCombatRegen: (payload: CombatRegenPayload) => void;
  onMatchEnded: (data: LanMatchEndedData) => void;
}

export function isAiStudioDevHost(): boolean {
  return typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-');
}

export function getPublicAppOrigin(): string {
  if (typeof window === 'undefined') return '';
  const { protocol, host, hostname } = window.location;
  if (hostname.startsWith('ais-dev-')) {
    return `${protocol}//${host.replace(/^ais-dev-/, 'ais-pre-')}`;
  }
  return `${protocol}//${host}`;
}

export function extractRoomCode(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('?')) {
      const url = new URL(
        trimmed.startsWith('http') ? trimmed : `https://dummy.local/${trimmed.replace(/^\/+/, '')}`
      );
      const fromParam = url.searchParams.get('room');
      if (fromParam) return fromParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    }
  } catch {
    // Fallback to regex parsing
  }
  const urlParamMatch = trimmed.match(/room=([A-Za-z0-9]{4,6})/i);
  if (urlParamMatch) return urlParamMatch[1].toUpperCase();

  // Direct code entry (e.g. "AB12", "a b 1 2", "#AB12", "AB-12")
  const compact = trimmed.replace(/[\s#-]+/g, '');
  if (/^[A-Za-z0-9]{4,6}$/.test(compact)) {
    return compact.toUpperCase();
  }

  // Pasted message text (e.g. "Mã phòng: AB12", "Vào phòng XY34 nhé")
  const tokenRegex = /(?:^|[^A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF])([A-Za-z0-9]{4,6})(?=$|[^A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF])/g;
  const candidates: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(trimmed)) !== null) {
    const tok = m[1].toUpperCase();
    if (tok === 'ROOM' || tok === 'CODE' || tok === 'HTTP' || tok === 'HTTPS' || tok === 'LINK' || tok === 'JOIN') {
      continue;
    }
    candidates.push(tok);
  }
  if (candidates.length > 0) {
    // Prefer 4-char token or token with digits (matches server room codes like AB12 / K9M2)
    const best =
      candidates.find((t) => t.length === 4 && /\d/.test(t)) ??
      candidates.find((t) => t.length === 4) ??
      candidates[candidates.length - 1];
    return best;
  }

  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function parseSlot(val: unknown): PlayerSlotId {
  if (val === 'p2' || val === 'p3' || val === 'p4') return val;
  return 'p1';
}

function getOrCreateTabClientId(): string {
  const fallback = () =>
    `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  if (typeof window === 'undefined') return fallback();
  try {
    const key = 'ntct_client_id';
    let existing = window.sessionStorage?.getItem(key);
    if (!existing) {
      existing =
        typeof window.crypto?.randomUUID === 'function'
          ? window.crypto.randomUUID().replace(/-/g, '')
          : fallback();
      window.sessionStorage?.setItem(key, existing);
    }
    return existing;
  } catch {
    return fallback();
  }
}

const RECONNECT_DELAYS_MS = [450, 1000, 2000, 3500, 5000, 7000];

export class LanClient {
  private ws: WebSocket | null = null;
  private connectingPromise: Promise<void> | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private disposed = false;
  private cb: LanCallbacks;
  private readonly clientId: string;
  private desiredRoomCode = '';
  private lastJoinMeta: { element: ElementType; name?: string } | null = null;
  private pendingRoomAck: {
    resolve: () => void;
    reject: (err: Error) => void;
    timer: number;
  } | null = null;

  public roomCode = '';
  public slot: PlayerSlotId | null = null;
  public connected = false;

  constructor(cb: LanCallbacks) {
    this.cb = cb;
    this.clientId = getOrCreateTabClientId();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleWakeEvent);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', this.handleWakeEvent);
      window.addEventListener('online', this.handleWakeEvent);
    }
  }

  private handleWakeEvent = () => {
    if (this.disposed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      if (this.desiredRoomCode) {
        this.clearReconnectTimer();
        void this.connect().catch(() => {
          this.scheduleReconnect();
        });
      }
    } else if (this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: 'net:ping' });
      if (this.desiredRoomCode && !this.roomCode) {
        this.sendRejoin();
      }
    }
  };

  private startKeepalive() {
    this.stopKeepalive();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'net:ping' });
    }, 20000);
  }

  private stopKeepalive() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private settlePendingAck(ok: boolean, errorMessage?: string) {
    if (!this.pendingRoomAck) return;
    const pending = this.pendingRoomAck;
    this.pendingRoomAck = null;
    window.clearTimeout(pending.timer);
    if (ok) pending.resolve();
    else pending.reject(new Error(errorMessage || 'Thao tác phòng Online thất bại.'));
  }

  private waitForRoomAck(timeoutMs = 8500): Promise<void> {
    this.settlePendingAck(false, 'Đã hủy yêu cầu phòng trước đó.');
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        if (this.pendingRoomAck?.timer === timer) {
          this.pendingRoomAck = null;
          reject(new Error('Máy chủ không phản hồi kịp thời. Vui lòng thử lại!'));
        }
      }, timeoutMs);
      this.pendingRoomAck = { resolve, reject, timer };
    });
  }

  private sendRejoin() {
    if (!this.desiredRoomCode) return;
    this.send({
      type: 'room:rejoin',
      code: this.desiredRoomCode,
      clientId: this.clientId,
      element: this.lastJoinMeta?.element,
      name: this.lastJoinMeta?.name,
    });
  }

  private scheduleReconnect() {
    if (this.disposed || !this.desiredRoomCode) return;
    if (this.reconnectTimer !== null) return;
    if (this.reconnectAttempts >= RECONNECT_DELAYS_MS.length) {
      const lostCode = this.desiredRoomCode;
      this.desiredRoomCode = '';
      this.roomCode = '';
      this.slot = null;
      this.reconnectAttempts = 0;
      this.cb.onRoomExpired?.(`Mất kết nối tới phòng ${lostCode}. Vui lòng vào lại phòng.`);
      this.cb.onDisconnected();
      return;
    }
    const delay = RECONNECT_DELAYS_MS[this.reconnectAttempts++];
    this.cb.onReconnecting?.(this.desiredRoomCode);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.disposed || !this.desiredRoomCode) return;
      void this.connect().catch(() => {
        this.scheduleReconnect();
      });
    }, delay);
  }

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (this.connectingPromise) {
      return this.connectingPromise;
    }
    if (this.ws) {
      const oldWs = this.ws;
      this.ws = null;
      try {
        oldWs.close();
      } catch {
        // Ignore close error
      }
    }

    this.connectingPromise = new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      let settled = false;
      const connectTimeout = window.setTimeout(() => {
        if (this.ws !== ws || settled) return;
        settled = true;
        this.connectingPromise = null;
        this.ws = null;
        try {
          ws.close();
        } catch {
          // Ignore close failure
        }
        this.cb.onConnectionChange?.(false);
        reject(new Error('Kết nối máy chủ Online quá thời gian (9s). Vui lòng thử lại!'));
      }, 9000);

      ws.onopen = () => {
        if (this.ws !== ws || settled) return;
        window.clearTimeout(connectTimeout);
        this.connected = true;
        this.connectingPromise = null;
        this.reconnectAttempts = 0;
        this.clearReconnectTimer();
        settled = true;
        this.startKeepalive();
        this.cb.onConnectionChange?.(true);
        this.cb.onConnected();
        if (this.desiredRoomCode) {
          this.sendRejoin();
        }
        resolve();
      };

      ws.onerror = () => {
        if (this.ws !== ws) return;
        window.clearTimeout(connectTimeout);
        this.connectingPromise = null;
        if (!settled) {
          settled = true;
          this.cb.onConnectionChange?.(false);
          reject(new Error('Không thể kết nối máy chủ Online WebSocket.'));
        }
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.ws = null;
        window.clearTimeout(connectTimeout);
        this.stopKeepalive();
        this.connectingPromise = null;
        const wasSettled = settled;
        settled = true;
        this.connected = false;
        this.cb.onConnectionChange?.(false);

        if (!wasSettled) {
          reject(new Error('Kết nối WebSocket bị đóng trước khi hoàn tất.'));
        }

        if (!this.disposed && this.desiredRoomCode) {
          this.scheduleReconnect();
          return;
        }

        this.roomCode = '';
        this.slot = null;
        this.settlePendingAck(false, 'Kết nối máy chủ bị ngắt.');
        this.cb.onDisconnected();
      };

      ws.onmessage = (event) => {
        if (this.ws !== ws) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        this.handleMessage(msg);
      };
    });

    return this.connectingPromise;
  }

  public async connectWithRetry(retries = 1): Promise<void> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        await this.connect();
        return;
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((r) => window.setTimeout(r, 700));
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Không thể kết nối máy chủ Online.');
  }

  private handleMessage(msg: Record<string, unknown>) {
    const type = String(msg.type ?? '');
    if (type === 'net:pong') {
      return;
    } else if (type === 'rooms:updated') {
      this.cb.onRoomsUpdated?.((msg.rooms as OnlineRoomSummary[]) ?? []);
    } else if (type === 'room:joined') {
      this.roomCode = String(msg.code ?? '');
      this.desiredRoomCode = this.roomCode;
      this.slot = parseSlot(msg.slot);
      this.settlePendingAck(true);
      this.cb.onJoined(this.roomCode, this.slot, Boolean(msg.rejoined));
    } else if (type === 'room:info') {
      this.cb.onRoomInfo(msg as unknown as LanRoomInfo);
    } else if (type === 'room:peer_left') {
      this.cb.onPeerLeft(parseSlot(msg.slot));
    } else if (type === 'room:expired') {
      const message = String(msg.message ?? 'Phòng đã hết hạn hoặc không còn tồn tại.');
      this.desiredRoomCode = '';
      this.roomCode = '';
      this.slot = null;
      this.clearReconnectTimer();
      this.settlePendingAck(false, message);
      this.cb.onRoomExpired?.(message);
      this.cb.onDisconnected();
    } else if (type === 'room:error') {
      const message = String(msg.message ?? 'Lỗi phòng chơi Online');
      this.settlePendingAck(false, message);
      this.cb.onError(message);
    } else if (type === 'match:started') {
      this.cb.onMatchStarted(msg as unknown as LanMatchStartedData);
    } else if (type === 'match:lobby') {
      this.cb.onReturnLobby();
    } else if (type === 'player:state') {
      this.cb.onRemoteState(msg as unknown as RemoteStatePayload);
    } else if (type === 'player:skill') {
      this.cb.onRemoteSkill(msg as unknown as RemoteSkillPayload);
    } else if (type === 'boss:state') {
      this.cb.onBossState(msg as unknown as BossStatePayload);
    } else if (type === 'boss:skill') {
      this.cb.onBossSkill(msg as unknown as BossSkillPayload);
    } else if (type === 'boss:revived') {
      this.cb.onBossRevived(msg as unknown as BossRevivedPayload);
    } else if (type === 'boss:healed') {
      this.cb.onBossHealed(msg as unknown as BossHealedPayload);
    } else if (type === 'combat:applied') {
      this.cb.onCombatApplied(msg as unknown as RemoteDamageAppliedPayload);
    } else if (type === 'combat:regen') {
      this.cb.onCombatRegen(msg as unknown as CombatRegenPayload);
    } else if (type === 'match:ended') {
      this.cb.onMatchEnded(msg as unknown as LanMatchEndedData);
    }
  }

  public send(payload: Record<string, unknown>) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(payload));
  }

  public async requestRooms(): Promise<OnlineRoomSummary[]> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: 'rooms:list' });
    }
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) return [];
      const data = (await res.json()) as { rooms?: OnlineRoomSummary[] };
      const list = data.rooms ?? [];
      this.cb.onRoomsUpdated?.(list);
      return list;
    } catch {
      return [];
    }
  }

  public async createRoom(
    element: ElementType,
    theme: ArenaTheme,
    config?: {
      roomMode?: 'pvp' | 'boss';
      bossId?: SacredBeastId;
      pveDifficulty?: PveDifficulty;
      name?: string;
      isPublic?: boolean;
    }
  ) {
    this.lastJoinMeta = { element, name: config?.name };
    this.desiredRoomCode = '';
    this.clearReconnectTimer();
    await this.connectWithRetry(1);
    const ack = this.waitForRoomAck();
    this.send({
      type: 'room:create',
      clientId: this.clientId,
      element,
      theme,
      roomMode: config?.roomMode ?? 'pvp',
      bossId: config?.bossId ?? 'qinglong',
      pveDifficulty: config?.pveDifficulty ?? 'normal',
      name: config?.name,
      isPublic: config?.isPublic ?? true,
    });
    await ack;
  }

  public async quickJoin(
    element: ElementType,
    theme: ArenaTheme,
    config?: {
      roomMode?: 'pvp' | 'boss';
      bossId?: SacredBeastId;
      pveDifficulty?: PveDifficulty;
      name?: string;
    }
  ) {
    this.lastJoinMeta = { element, name: config?.name };
    this.desiredRoomCode = '';
    this.clearReconnectTimer();
    await this.connectWithRetry(1);
    const ack = this.waitForRoomAck();
    this.send({
      type: 'room:quick_join',
      clientId: this.clientId,
      element,
      theme,
      roomMode: config?.roomMode ?? 'pvp',
      bossId: config?.bossId ?? 'qinglong',
      pveDifficulty: config?.pveDifficulty ?? 'normal',
      name: config?.name,
    });
    await ack;
  }

  public async joinRoom(codeOrUrl: string, element: ElementType, name?: string) {
    const code = extractRoomCode(codeOrUrl);
    if (!code || code.length < 4) {
      throw new Error('Mã phòng không hợp lệ (cần mã 4 ký tự hoặc link mời).');
    }
    this.lastJoinMeta = { element, name };
    this.desiredRoomCode = '';
    this.clearReconnectTimer();
    await this.connectWithRetry(1);
    const ack = this.waitForRoomAck();
    this.send({ type: 'room:join', code, clientId: this.clientId, element, name });
    await ack;
  }

  public leaveRoom() {
    this.desiredRoomCode = '';
    this.clearReconnectTimer();
    this.settlePendingAck(false, 'Đã rời phòng.');
    this.send({ type: 'room:leave' });
    this.roomCode = '';
    this.slot = null;
  }

  public updateName(name: string) {
    if (this.lastJoinMeta) this.lastJoinMeta.name = name;
    if (!this.roomCode) return;
    this.send({ type: 'room:name', name });
  }

  public updateElement(element: ElementType) {
    if (this.lastJoinMeta) this.lastJoinMeta.element = element;
    if (!this.roomCode) return;
    this.send({ type: 'room:element', element });
  }

  public updateTheme(theme: ArenaTheme) {
    if (!this.roomCode) return;
    this.send({ type: 'room:theme', theme });
  }

  public updateRoomConfig(config: {
    roomMode?: 'pvp' | 'boss';
    bossId?: SacredBeastId;
    pveDifficulty?: PveDifficulty;
    theme?: ArenaTheme;
    isPublic?: boolean;
  }) {
    if (!this.roomCode) return;
    this.send({ type: 'room:config', ...config });
  }

  public startMatch() {
    this.send({ type: 'match:start' });
  }

  public returnLobby() {
    this.send({ type: 'match:return_lobby' });
  }

  public sendState(payload: Omit<RemoteStatePayload, 'slot'>) {
    this.send({ type: 'player:state', ...payload });
  }

  public sendSkill(payload: Omit<RemoteSkillPayload, 'slot'>) {
    this.send({ type: 'player:skill', ...payload });
  }

  public sendBossState(payload: BossStatePayload) {
    this.send({ type: 'boss:state', ...payload });
  }

  public sendBossSkill(payload: BossSkillPayload) {
    this.send({ type: 'boss:skill', ...payload });
  }

  public sendBossHeal(amount: number) {
    this.send({ type: 'boss:heal', amount });
  }

  public sendPlayerHeal(amount: number) {
    this.send({ type: 'combat:heal', amount });
  }

  public sendDamage(payload: Omit<RemoteDamageAppliedPayload, 'sourceSlot' | 'hp' | 'maxHp'> & { sourceSlot?: PlayerSlotId | 'boss' }) {
    this.send({ type: 'combat:damage', ...payload });
  }

  public async fetchLanIps(): Promise<string[]> {
    try {
      const res = await fetch('/api/lan-info');
      if (!res.ok) return [];
      const data = (await res.json()) as { addresses?: string[] };
      return data.addresses ?? [];
    } catch {
      return [];
    }
  }

  public dispose() {
    this.disposed = true;
    this.desiredRoomCode = '';
    this.clearReconnectTimer();
    this.stopKeepalive();
    this.settlePendingAck(false, 'Client disposed.');
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleWakeEvent);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', this.handleWakeEvent);
      window.removeEventListener('online', this.handleWakeEvent);
    }
    if (this.ws) {
      const oldWs = this.ws;
      this.ws = null;
      try {
        oldWs.close();
      } catch {
        // Ignore close error
      }
    }
  }
}
