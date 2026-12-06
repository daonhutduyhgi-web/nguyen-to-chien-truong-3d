import * as THREE from 'three';
import * as xb from 'xrblocks';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundFX } from './audio/SoundFX';
import { SacredBeastCombat } from './boss/SacredBeastCombat';
import { SacredBeastRig } from './boss/SacredBeastRig';
import { AbilitySystem, DamageImpactRequest } from './combat/AbilitySystem';
import { AIController } from './combat/AIController';
import { effectPool } from './combat/EffectPool';
import { ParticleSystem } from './combat/ParticleSystem';
import { SiegeSystem } from './combat/SiegeSystem';
import {
  ARENA_RADIUS,
  ARENA_THEMES,
  ELEMENT_CONFIGS,
  ELEMENT_ORDER,
  MAX_HP,
  PVE_DIFFICULTIES,
  SIEGE_GATE_Z,
  SKILL_ORDER,
} from './constants';
import { FighterRig } from './entities/FighterRig';
import { SiegeSoldierRig } from './entities/SiegeSoldierRig';
import { SpiritOniRig } from './entities/SpiritOniRig';
import {
  BossHealedPayload,
  BossRevivedPayload,
  BossSkillPayload,
  BossStatePayload,
  CombatRegenPayload,
  extractRoomCode,
  LanClient,
  LanMatchEndedData,
  LanMatchStartedData,
  RemoteDamageAppliedPayload,
  RemoteSkillPayload,
  RemoteStatePayload,
} from './net/LanClient';
import { detectSoftwareWebGL } from './render/ProceduralTextures';
import {
  ArenaTheme,
  ElementType,
  FighterTeamRole,
  GamePhase,
  MatchEndSummary,
  PlatformMode,
  PlayerSlotId,
  SkillKey,
} from './types';
import { GameHUD, LobbySelection } from './ui/GameHUD';
import { ArenaEnvironment } from './world/ArenaEnvironment';

const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _targetPt = new THREE.Vector3();
const _p2Move = new THREE.Vector3();
const _p2Aim = new THREE.Vector3();
const _p2Target = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _remoteTargetPos = new THREE.Vector3();
const _steerPt = new THREE.Vector3();
const _centerNdc = new THREE.Vector2(0, 0);
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

const P2_NUMBER_SKILL_MAP: Record<string, SkillKey> = {
  Digit1: 'Z',
  Numpad1: 'Z',
  Digit2: 'X',
  Numpad2: 'X',
  Digit3: 'C',
  Numpad3: 'C',
  Digit4: 'V',
  Numpad4: 'V',
  Digit5: 'B',
  Numpad5: 'B',
};

export class GameManager extends xb.Script {
  private isSoftwareGl = false;
  private sound = new SoundFX();
  private particles!: ParticleSystem;
  private arena!: ArenaEnvironment;
  private abilities!: AbilitySystem;
  private beastCombat!: SacredBeastCombat;
  private siege!: SiegeSystem;
  private aiBots: { fighter: FighterRig; controller: AIController }[] = [];
  private hud!: GameHUD;
  private lan!: LanClient;

  private p1!: FighterRig;
  private p2!: FighterRig;
  private fighters: FighterRig[] = [];

  private platformMode: PlatformMode = this.detectDefaultPlatformMode();
  private lowDetailMode = this.detectDefaultLowDetailMode();
  private playerName = this.detectDefaultPlayerName();
  private savedEnvMap: THREE.Texture | null = null;
  private selection: LobbySelection = {
    element: 'water',
    opponentElement: 'fire',
    pvpSlotElements: ['fire', 'wind', 'earth'],
    pvpSlotRoles: ['enemy', 'enemy', 'enemy'],
    bossAllyElements: ['fire', 'wind', 'earth'],
    mode: 'pve',
    pvpType: 'ai',
    pvpPlayerCount: 2,
    theme: 'colosseum',
    pveDifficulty: 'normal',
    pveSubMode: 'waves',
    bossId: 'qinglong',
    bossPartyMode: 'ai_party',
    bossPlayerCount: 1,
    siegePlayerCount: 1,
    siegeAllyElements: ['fire', 'wind'],
    platformMode: this.platformMode,
    lowDetailMode: this.lowDetailMode,
    playerName: this.playerName,
  };

  private phase: GamePhase = 'lobby';
  private pveWave = 1;
  private hitstopTimer = 0;
  private cameraShake = 0;
  private camYaw = 0;
  private camPitch = 0.28;
  private lobbyAngle = 0;

  // Shift Lock & Target Lock state
  private shiftLock = false;
  private targetLock = false;
  private lockedTarget: FighterRig | null = null;
  private targetLockRing!: THREE.Mesh;
  private wasPointerLocked = false;
  private lastPointerPos: { x: number; y: number } | null = null;

  // Input tracking
  private heldKeys = new Set<string>();
  private peMoveVec = new THREE.Vector2(0, 0);
  private peHoldF = false;
  private peHoldZ = false;
  private peHoldX = false;
  private peHoldC = false;
  private peHoldB = false;
  private peHoldV = false;
  private peHoldBlock = false;
  private peCamManualCooldown = 0;
  private peWindSteerPos = new THREE.Vector3();
  private wasPeControllingWindB = false;
  private localFireVAim = new THREE.Vector3(0, 0, -1);
  private localLightningCAim = new THREE.Vector3(0, 0, -1);
  private localLightningVAim = new THREE.Vector3(0, 0, -1);
  private localVoidCXSteer = new THREE.Vector3(0, 0, -1);
  private isDraggingCam = false;
  private pointerDownPos = { x: 0, y: 0 };
  private pointerMoved = false;
  private mouseNdc = new THREE.Vector2(0, 0);
  private hasMousePos = false;
  private mouseRaycaster = new THREE.Raycaster();

  // LAN sync state
  private lanSlot: PlayerSlotId = 'p1';
  private lanHostSlot: PlayerSlotId = 'p1';
  private lanRoomMode: 'pvp' | 'boss' = 'pvp';
  private lanSendTimer = 0;
  private bossSendTimer = 0;
  private lanFighters = new Map<PlayerSlotId, FighterRig>();
  private remoteInterp = new Map<
    PlayerSlotId,
    {
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      yaw: number;
      hasState: boolean;
      wasSpinning: boolean;
      windBHold: boolean;
      windBSteer: THREE.Vector3;
      fireVHold: boolean;
      fireVAim: THREE.Vector3;
      lightningCHold: boolean;
      lightningCAim: THREE.Vector3;
      lightningVHold: boolean;
      lightningVAim: THREE.Vector3;
      voidCXActive: boolean;
      voidCXSteer: THREE.Vector3;
    }
  >();
  private bossRemotePos = new THREE.Vector3(0, 0, -10.5);
  private bossRemoteVel = new THREE.Vector3();
  private bossRemoteYaw = Math.PI;
  private bossRemoteHasState = false;

  private rendererCanvas: HTMLCanvasElement | null = null;
  private readonly handleWebGLContextLost = (event: Event) => {
    event.preventDefault();
  };
  private readonly handleWebGLContextRestored = () => {
    this.syncRendererPerformance();
  };

  public init() {
    const renderer = xb.core.renderer as THREE.WebGLRenderer;
    const scene = xb.core.scene;
    const camera = xb.core.camera;

    this.isSoftwareGl = detectSoftwareWebGL(renderer.getContext());
    this.rendererCanvas = renderer.domElement;
    this.rendererCanvas.addEventListener('webglcontextlost', this.handleWebGLContextLost, false);
    this.rendererCanvas.addEventListener('webglcontextrestored', this.handleWebGLContextRestored, false);

    // Configure studio PBR renderer
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    if (!this.isSoftwareGl) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        this.savedEnvMap = pmrem.fromScene(roomEnv, 0.04).texture;
        roomEnv.dispose();
        pmrem.dispose();
      } catch {
        this.savedEnvMap = null;
        scene.environment = null;
      }
    } else {
      this.savedEnvMap = null;
      scene.environment = null;
    }
    this.syncRendererPerformance();

    camera.fov = 58;
    camera.near = 0.2;
    camera.far = 260;
    camera.updateProjectionMatrix();

    const maxAniso = renderer.capabilities?.getMaxAnisotropy?.() ?? 4;

    this.arena = new ArenaEnvironment(this.isSoftwareGl, maxAniso);
    this.add(this.arena);

    this.particles = new ParticleSystem();
    this.add(this.particles);

    this.abilities = new AbilitySystem(
      this.particles,
      this.sound,
      (ev) => this.hud?.spawnPopup(ev),
      (shake, hitstopMs) => {
        this.cameraShake = Math.max(this.cameraShake, shake);
        this.hitstopTimer = Math.max(this.hitstopTimer, hitstopMs / 1000);
      }
    );
    this.abilities.isSoftwareGl = this.isSoftwareGl;
    this.abilities.onDamageDealt = (sourceId, amount) => this.creditDamageDealt(sourceId, amount);
    this.abilities.onSelfHeal = (caster, amount) => {
      if (this.isLanMode() && caster === this.getLocalFighter() && amount > 0) {
        this.lan.sendPlayerHeal(amount);
      }
    };
    this.abilities.damageInterceptor = (req) => this.handleAbilityImpact(req);
    this.abilities.onSummonAdded = (summon) => {
      this.add(summon);
      this.bindFighterCallbacks(summon);
      if (!this.fighters.includes(summon)) {
        this.fighters.push(summon);
      }
    };
    this.abilities.onSummonRemoved = (summon) => {
      this.fighters = this.fighters.filter((f) => f !== summon);
      this.remove(summon);
      if (this.lockedTarget === summon) {
        this.lockedTarget = null;
      }
    };
    this.add(this.abilities);
    effectPool.attachLightRoot(this);

    this.beastCombat = new SacredBeastCombat(
      this.particles,
      this.sound,
      this.abilities,
      this.arena,
      (ev) => this.hud?.spawnPopup(ev),
      (shake, hitstopMs) => {
        this.cameraShake = Math.max(this.cameraShake, shake);
        this.hitstopTimer = Math.max(this.hitstopTimer, hitstopMs / 1000);
      }
    );
    this.add(this.beastCombat);

    this.siege = new SiegeSystem(
      this.particles,
      this.sound,
      (ev) => this.hud?.spawnPopup(ev),
      this.isSoftwareGl
    );
    this.add(this.siege);

    // Create fighters
    this.p1 = new FighterRig('p1', 'Bạn', this.selection.element, false, this.isSoftwareGl);
    this.p2 = new FighterRig('p2', 'Đối Thủ', this.selection.opponentElement, false, this.isSoftwareGl);
    this.p2.visible = false;
    this.bindFighterCallbacks(this.p1);
    this.bindFighterCallbacks(this.p2);
    this.add(this.p1, this.p2);
    this.fighters = [this.p1, this.p2];

    const lockRingGeo = new THREE.RingGeometry(0.75, 1.02, 32);
    lockRingGeo.rotateX(-Math.PI / 2);
    const lockRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.targetLockRing = new THREE.Mesh(lockRingGeo, lockRingMat);
    this.targetLockRing.castShadow = false;
    this.targetLockRing.receiveShadow = false;
    this.targetLockRing.visible = false;
    this.add(this.targetLockRing);

    this.initLanClient();

    const root = document.getElementById('root') ?? document.body;
    this.hud = new GameHUD(root, this.selection, {
      onSelectElement: (el) => {
        this.selection.element = el;
        this.p1.setElement(el);
        this.sound.unlock();
        this.syncArenaElementalLighting();
        if (this.isLanMode() && this.lan.roomCode) {
          this.lan.updateElement(el);
        }
      },
      onSelectOpponentElement: (el) => {
        this.selection.opponentElement = el;
        this.selection.pvpSlotElements[0] = el;
        this.syncArenaElementalLighting();
      },
      onSelectPvpSlotElement: (slotIndex, el) => {
        this.selection.pvpSlotElements[slotIndex] = el;
        if (slotIndex === 0) {
          this.selection.opponentElement = el;
          this.syncArenaElementalLighting();
        }
      },
      onSelectPvpSlotRole: (slotIndex, role) => {
        this.selection.pvpSlotRoles[slotIndex] = role;
      },
      onSelectBossAllyElement: (slotIndex, el) => {
        this.selection.bossAllyElements[slotIndex] = el;
      },
      onSelectTheme: (theme) => {
        this.selection.theme = theme;
        this.arena.applyTheme(theme);
        this.arena.setSiegeFortressMode(this.selection.mode === 'siege');
        this.abilities.centerPillarRadius = this.arena.getCenterPillarRadius();
        if (this.phase === 'lobby') {
          const lobbyZ =
            this.selection.mode === 'siege' ? 10.2 : theme === 'sky_sanctum' ? 7.4 : 0;
          this.p1.position.set(0, 0, lobbyZ);
        }
        this.hud.setAtmosphereLabel(
          this.arena.getAtmosphereLabel(),
          this.arena.isElementalLightingEnabled()
        );
        if (this.isLanMode() && this.lan.roomCode) {
          this.lan.updateTheme(theme);
        }
      },
      onSelectMode: (mode) => {
        this.selection.mode = mode;
        this.arena.setSiegeFortressMode(mode === 'siege');
        this.abilities.centerPillarRadius = this.arena.getCenterPillarRadius();
        if (this.phase === 'lobby') {
          const lobbyZ =
            mode === 'siege' ? 10.2 : this.selection.theme === 'sky_sanctum' ? 7.4 : 0;
          this.p1.position.set(0, 0, lobbyZ);
        }
        this.syncArenaElementalLighting();
        this.syncHostRoomModeIfNeeded();
        if (this.isLanMode()) this.ensureOnlineLobbySync();
      },
      onSelectPvpType: (pvpType) => {
        this.selection.pvpType = pvpType;
        this.syncArenaElementalLighting();
        this.syncHostRoomModeIfNeeded();
        if (this.isLanMode()) this.ensureOnlineLobbySync();
      },
      onSelectPvpPlayerCount: (count) => {
        this.selection.pvpPlayerCount = count;
      },
      onSelectPveDifficulty: (difficulty) => {
        this.selection.pveDifficulty = difficulty;
        if (this.lan.roomCode && this.lanSlot === this.lanHostSlot) {
          this.lan.updateRoomConfig({ pveDifficulty: difficulty });
        }
      },
      onSelectPveSubMode: (subMode) => {
        this.selection.pveSubMode = subMode;
        this.syncArenaElementalLighting();
        this.syncHostRoomModeIfNeeded();
        if (this.isLanMode()) this.ensureOnlineLobbySync();
      },
      onSelectBoss: (beastId) => {
        this.selection.bossId = beastId;
        this.syncArenaElementalLighting();
        if (this.lan.roomCode && this.lanSlot === this.lanHostSlot) {
          this.lan.updateRoomConfig({ bossId: beastId });
        }
      },
      onSelectBossPartyMode: (partyMode) => {
        this.selection.bossPartyMode = partyMode;
        this.syncHostRoomModeIfNeeded();
        if (this.isLanMode()) this.ensureOnlineLobbySync();
      },
      onSelectBossPlayerCount: (count) => {
        this.selection.bossPlayerCount = count;
      },
      onSelectSiegePlayerCount: (count) => {
        this.selection.siegePlayerCount = count;
      },
      onSelectSiegeAllyElement: (slotIndex, el) => {
        this.selection.siegeAllyElements[slotIndex] = el;
      },
      onPlayerNameChange: (name) => {
        const cleaned = name.trim().slice(0, 16) || 'Đấu Sĩ';
        this.playerName = cleaned;
        this.selection.playerName = cleaned;
        try {
          window.localStorage?.setItem('ntct_player_name', cleaned);
        } catch {
          // Ignore storage failures
        }
        if (this.lan.roomCode) {
          this.lan.updateName(cleaned);
        }
      },
      onLanCreateRoom: (isPublic) => {
        const isBoss = this.selection.mode === 'pve' && this.selection.pveSubMode === 'boss';
        this.hud.setLanBusy(true, '⏳ Đang tạo phòng Online...');
        void this.lan
          .createRoom(this.selection.element, this.selection.theme, {
            roomMode: isBoss ? 'boss' : 'pvp',
            bossId: this.selection.bossId,
            pveDifficulty: this.selection.pveDifficulty,
            name: this.playerName,
            isPublic,
          })
          .catch((err) => this.hud.setLanError((err as Error).message))
          .finally(() => this.hud.setLanBusy(false));
      },
      onLanQuickJoin: () => {
        const isBoss = this.selection.mode === 'pve' && this.selection.pveSubMode === 'boss';
        this.hud.setLanBusy(true, '⚡ Đang tìm phòng Online...');
        void this.lan
          .quickJoin(this.selection.element, this.selection.theme, {
            roomMode: isBoss ? 'boss' : 'pvp',
            bossId: this.selection.bossId,
            pveDifficulty: this.selection.pveDifficulty,
            name: this.playerName,
          })
          .catch((err) => this.hud.setLanError((err as Error).message))
          .finally(() => this.hud.setLanBusy(false));
      },
      onLanRefreshRooms: () => {
        this.ensureOnlineLobbySync();
      },
      onLanTogglePublic: (isPublic) => {
        if (this.lan.roomCode && this.lanSlot === this.lanHostSlot) {
          this.lan.updateRoomConfig({ isPublic });
        }
      },
      onLanJoinRoom: (code) => {
        const cleanedCode = extractRoomCode(code);
        if (!cleanedCode || cleanedCode.length < 4) {
          this.hud.setLanError('Vui lòng nhập đúng mã phòng 4 ký tự (VD: AB12) hoặc dán link mời.');
          return;
        }
        this.hud.setLanBusy(true, `⏳ Đang vào phòng ${cleanedCode}...`);
        void this.lan
          .joinRoom(code, this.selection.element, this.playerName)
          .catch((err) => this.hud.setLanError((err as Error).message))
          .finally(() => this.hud.setLanBusy(false));
      },
      onLanLeaveRoom: () => {
        this.lan.leaveRoom();
        this.hud.setLanBusy(false);
        this.hud.setLanNotice('');
        this.hud.setLanError('');
        this.hud.setLanState(null, null);
        this.ensureOnlineLobbySync();
      },
      onStartGame: () => {
        if (this.isLanMode()) {
          this.lan.startMatch();
        } else {
          this.startMatch();
        }
      },
      onResumeGame: () => this.resumeGame(),
      onRestartGame: () => {
        if (this.isLanMode()) {
          if (this.lan.roomCode) this.lan.startMatch();
          else this.returnToLobby();
        } else {
          this.startMatch();
        }
      },
      onReturnLobby: () => this.returnToLobby(),
      onTogglePause: () => this.togglePause(),
      onToggleMute: () => {
        this.sound.muted = !this.sound.muted;
        return this.sound.muted;
      },
      onToggleElementalLighting: () => {
        const next = !this.arena.isElementalLightingEnabled();
        this.arena.setElementalLightingEnabled(next);
        this.hud.setAtmosphereLabel(this.arena.getAtmosphereLabel(), next);
        return next;
      },
      onTriggerSkillClick: (key) => this.handleLocalSkillTrigger(key),
      onTestResetCooldowns: () => this.resetTestCooldowns(),
      onPlatformToggle: (mode) => this.applyPlatformMode(mode, true),
      onToggleLowDetail: () => {
        this.applyLowDetailMode(!this.lowDetailMode, true);
        return this.lowDetailMode;
      },
      onPeMove: (x, y) => this.peMoveVec.set(x, y),
      onPeCameraDelta: (dx, dy) => {
        if (!this.targetLock) {
          this.camYaw -= dx * 0.0055;
        }
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, -0.18, 0.92);
        this.peCamManualCooldown = 0.75;
      },
      onPeRecenterCamera: () => this.recenterCameraToEnemy(),
      onPeBasic: () => {
        this.sound.unlock();
        this.handleLocalSkillTrigger('BASIC');
      },
      onPeJump: () => {
        if (this.phase !== 'playing') return;
        this.sound.unlock();
        this.tryDoubleJump(this.getLocalFighter());
      },
      onPeSkillPress: (key) => {
        if (this.phase !== 'playing') return;
        this.sound.unlock();
        if (key === 'F') {
          const local = this.getLocalFighter();
          if (local.element === 'water') {
            const waterMask = this.getP1WaterHeldMask();
            if (this.abilities.checkWaterZVBFTrigger(local, 'F', waterMask)) {
              this.handleLocalSkillTrigger('F', 'water_zvbf_castle');
            } else if (this.abilities.checkWaterXFShieldTrigger(local, 'F', waterMask)) {
              this.handleLocalSkillTrigger('F', 'water_xf_front_shields');
            } else if (this.abilities.canCastWaterSpiralStairs(local)) {
              this.peHoldF = true;
              this.handleLocalSkillTrigger('F');
            } else {
              this.peHoldF = true;
            }
          } else if (local.element === 'lightning' || local.element === 'void') {
            this.peHoldF = true;
            this.handleLocalSkillTrigger('F');
          } else if (
            local.element === 'wind' ||
            local.element === 'earth' ||
            local.element === 'wood' ||
            local.element === 'spirit' ||
            local.element === 'hydro'
          ) {
            this.handleLocalSkillTrigger('F');
          } else {
            this.peHoldF = true;
          }
        } else {
          if (key === 'Z') this.peHoldZ = true;
          if (key === 'X') this.peHoldX = true;
          if (key === 'C') this.peHoldC = true;
          if (key === 'B') this.peHoldB = true;
          if (key === 'V') this.peHoldV = true;
          this.handleLocalSkillTrigger(key);
        }
      },
      onPeSkillRelease: (key) => {
        if (key === 'F') this.peHoldF = false;
        if (key === 'Z') this.peHoldZ = false;
        if (key === 'X') this.peHoldX = false;
        if (key === 'C') this.peHoldC = false;
        if (key === 'B') this.peHoldB = false;
        if (key === 'V') this.peHoldV = false;
      },
      onPeShiftLock: () => {
        if (!this.isLocal2P()) {
          this.setShiftLock(!this.shiftLock);
        }
      },
      onPeBlockChange: (blocking) => {
        if (blocking) this.sound.unlock();
        this.peHoldBlock = blocking;
      },
      onToggleTargetLock: () => this.toggleTargetLock(),
    });

    this.applyPlatformMode(this.platformMode, false);
    this.applyLowDetailMode(this.lowDetailMode, false);

    void this.lan.fetchLanIps().then((ips) => this.hud.setLanIps(ips));

    this.setupLobbyPose();
    this.syncArenaElementalLighting(true);
    this.bindInputs();

    const rawRoomParam = new URLSearchParams(window.location.search).get('room');
    const roomCodeParam = rawRoomParam ? extractRoomCode(rawRoomParam) : '';
    if (roomCodeParam) {
      this.selection.mode = 'pvp';
      this.selection.pvpType = 'lan';
      this.hud.syncLobbySelectionUI();
      this.syncArenaElementalLighting(true);
      this.hud.setLanBusy(true, `⏳ Đang tự động vào phòng ${roomCodeParam}...`);
      void this.lan
        .joinRoom(roomCodeParam, this.selection.element, this.playerName)
        .catch((err) => {
          this.hud.setLanError((err as Error).message);
          this.ensureOnlineLobbySync();
        })
        .finally(() => {
          this.hud.setLanBusy(false);
        });
    } else {
      this.ensureOnlineLobbySync();
    }

    if (!this.isSoftwareGl && this.platformMode !== 'pe') {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Ignore eager shader precompile failures
      }
    }
  }

  private syncHostRoomModeIfNeeded() {
    if (!this.lan.roomCode || this.lanSlot !== this.lanHostSlot || !this.isLanMode()) return;
    const wantRoomMode: 'pvp' | 'boss' =
      this.selection.mode === 'pve' && this.selection.pveSubMode === 'boss' ? 'boss' : 'pvp';
    if (wantRoomMode !== this.lanRoomMode) {
      this.lan.updateRoomConfig({
        roomMode: wantRoomMode,
        bossId: this.selection.bossId,
        pveDifficulty: this.selection.pveDifficulty,
      });
    }
  }

  private ensureOnlineLobbySync() {
    void this.lan
      .connect()
      .then(() => this.lan.requestRooms())
      .catch(() => {
        void this.lan.requestRooms();
      });
  }

  private initLanClient() {
    this.lan = new LanClient({
      onConnected: () => {
        this.hud?.setLanError('');
        if (this.phase === 'lobby' && this.isLanMode()) {
          void this.lan.requestRooms();
        }
      },
      onReconnecting: (code) => {
        if (this.phase === 'lobby') {
          this.hud?.setLanNotice(`🔄 Đang kết nối lại phòng ${code}...`);
        }
      },
      onRoomExpired: (message) => {
        this.hud?.setLanBusy(false);
        this.hud?.setLanState(null, null);
        if (this.phase === 'ended') {
          this.setupLobbyPose();
        }
        this.hud?.setLanError(message);
      },
      onDisconnected: () => {
        this.hud?.setLanBusy(false);
        this.hud?.setLanState(null, null);
        if (this.isLanMode() && this.phase === 'playing') {
          this.phase = 'ended';
          this.setShiftLock(false);
          this.setTargetLock(false);
          this.hud.setPhase(
            'ended',
            'MẤT KẾT NỐI ONLINE',
            'Kết nối đến máy chủ chơi Online đã bị ngắt.'
          );
        }
      },
      onConnectionChange: (connected) => {
        this.hud?.setOnlineConnected(connected);
      },
      onRoomsUpdated: (rooms) => {
        this.hud?.setPublicRooms(rooms);
      },
      onJoined: (_code, slot) => {
        this.lanSlot = slot;
        this.hud?.setLanBusy(false);
        this.hud?.setLanNotice('');
        this.hud?.setLanError('');
      },
      onRoomInfo: (info) => {
        this.lanHostSlot = info.hostSlot;
        this.lanRoomMode = info.roomMode;
        const validTheme: ArenaTheme =
          info.theme && info.theme in ARENA_THEMES ? info.theme : 'colosseum';
        if (validTheme !== this.selection.theme) {
          this.selection.theme = validTheme;
          this.arena.applyTheme(validTheme);
          this.abilities.centerPillarRadius = this.arena.getCenterPillarRadius();
          if (this.phase === 'lobby') {
            this.p1.position.set(0, 0, validTheme === 'sky_sanctum' ? 7.4 : 0);
          }
        }
        this.selection.bossId = info.bossId;
        this.selection.pveDifficulty = info.pveDifficulty;
        if (info.roomMode === 'boss') {
          this.selection.mode = 'pve';
          this.selection.pveSubMode = 'boss';
          this.selection.bossPartyMode = 'lan_coop';
        } else {
          this.selection.mode = 'pvp';
          this.selection.pvpType = 'lan';
        }
        this.hud?.setLanState(this.lan.slot, info);
        if (this.phase === 'lobby') {
          this.hud?.syncLobbySelectionUI();
          this.syncArenaElementalLighting();
        }
      },
      onPeerLeft: (leftSlot) => {
        const leftFighter = this.lanFighters.get(leftSlot);
        if (leftFighter) {
          this.lanFighters.delete(leftSlot);
          this.remoteInterp.delete(leftSlot);
          this.fighters = this.fighters.filter((f) => f !== leftFighter);
          this.remove(leftFighter);
        }
      },
      onError: (msg) => {
        this.hud?.setLanBusy(false);
        if (this.phase === 'ended') {
          this.setupLobbyPose();
        }
        this.hud?.setLanError(msg);
      },
      onMatchStarted: (data) => {
        this.startLanMatch(data);
      },
      onReturnLobby: () => {
        this.setupLobbyPose();
      },
      onRemoteState: (payload) => this.applyRemoteState(payload),
      onRemoteSkill: (payload) => this.applyRemoteSkill(payload),
      onBossState: (payload) => this.applyBossState(payload),
      onBossSkill: (payload) => this.applyRemoteBossSkill(payload),
      onBossRevived: (payload) => this.applyBossRevived(payload),
      onBossHealed: (payload) => this.applyBossHealed(payload),
      onCombatApplied: (payload) => this.applyServerCombat(payload),
      onCombatRegen: (payload) => this.applyCombatRegen(payload),
      onMatchEnded: (data) => this.handleLanMatchEnded(data),
    });
  }

  private bindFighterCallbacks(fighter: FighterRig) {
    fighter.onFloorImpact = (pos, impactSpeed, knockedBack) => {
      const shake = knockedBack
        ? Math.min(0.55, 0.28 + impactSpeed * 0.018)
        : Math.min(0.24, 0.1 + Math.max(0, impactSpeed - 8) * 0.015);
      this.cameraShake = Math.max(this.cameraShake, shake);
      this.particles.spawnImpactDistortionWave(
        pos.clone().setY(0.08),
        knockedBack ? 2.7 : 1.65,
        new THREE.Vector3(0, 1, 0),
        0.36
      );
      this.particles.spawnBurst(
        pos.clone().setY(0.12),
        knockedBack ? 18 : 8,
        0xe2e8f0,
        4.5,
        0.38,
        6
      );
      this.sound.playFloorSlam(knockedBack);
    };
    fighter.onEarthDiveLand = (pos) => {
      this.abilities.triggerEarthDiveLanding(fighter, pos, this.fighters);
    };
  }

  private creditDamageDealt(sourceId: string, amount: number) {
    if (amount <= 0) return;
    const resolvedId = this.abilities.getSummonOwnerId(sourceId);
    const attacker = this.fighters.find((f) => f.fighterId === resolvedId);
    if (attacker) {
      attacker.totalDamageDealt = Math.round((attacker.totalDamageDealt + amount) * 10) / 10;
    }
  }

  private isLocal2P(): boolean {
    return this.selection.mode === 'pvp' && this.selection.pvpType === 'local_p2';
  }

  private isLanMode(): boolean {
    return (
      (this.selection.mode === 'pvp' && this.selection.pvpType === 'lan') ||
      (this.selection.mode === 'pve' &&
        this.selection.pveSubMode === 'boss' &&
        this.selection.bossPartyMode === 'lan_coop')
    );
  }

  private isLanBossCoop(): boolean {
    return this.isLanMode() && this.lanRoomMode === 'boss';
  }

  private isLanBossHost(): boolean {
    return this.isLanBossCoop() && this.lanSlot === this.lanHostSlot;
  }

  private getLocalFighter(): FighterRig {
    if (this.isLanMode()) {
      return this.lanFighters.get(this.lanSlot) ?? this.p1;
    }
    return this.p1;
  }

  private getRemoteFighter(): FighterRig {
    if (this.isLanBossCoop() && this.p2 instanceof SacredBeastRig) {
      return this.p2;
    }
    const local = this.getLocalFighter();
    return this.pickClosestHostile(local) ?? this.p2;
  }

  private pickClosestHostile(caster: FighterRig): FighterRig | null {
    let bestAlive: FighterRig | null = null;
    let bestAliveDist = Infinity;
    let fallback: FighterRig | null = null;

    for (const f of this.fighters) {
      if (f === caster || !this.abilities.canHarm(caster.fighterId, f)) continue;
      if (!fallback) fallback = f;
      if (f.hp <= 0) continue;
      const d = caster.position.distanceToSquared(f.position);
      if (d < bestAliveDist) {
        bestAliveDist = d;
        bestAlive = f;
      }
    }
    return bestAlive ?? fallback;
  }

  private clearExtraFighters() {
    for (const f of this.fighters) {
      if (f !== this.p1) {
        this.remove(f);
      }
    }
    this.aiBots = [];
    this.lanFighters.clear();
    this.remoteInterp.clear();
    this.fighters = [this.p1];
  }

  private ensureLocalP1Rig() {
    if (this.p1.fighterId !== 'p1') {
      this.remove(this.p1);
      this.p1 = new FighterRig('p1', 'Bạn', this.selection.element, false, this.isSoftwareGl);
      this.bindFighterCallbacks(this.p1);
      this.add(this.p1);
      this.fighters = [this.p1];
    }
  }

  private setupLobbyPose() {
    this.phase = 'lobby';
    this.setShiftLock(false);
    this.abilities.friendlyFireDisabled = false;
    this.abilities.teamIds.clear();
    this.abilities.clearAll();
    this.beastCombat?.clearAll();
    this.siege?.clearAll();
    this.hud.clearPopups();
    this.clearExtraFighters();
    this.ensureLocalP1Rig();
    this.p1.displayName = 'Bạn';
    this.p1.passiveRegenEnabled = true;
    this.p1.setElement(this.selection.element);
    this.arena.setSiegeFortressMode(this.selection.mode === 'siege');
    const lobbyZ =
      this.selection.mode === 'siege'
        ? 10.2
        : this.selection.theme === 'sky_sanctum'
          ? 7.4
          : 0;
    this.p1.resetForMatch(new THREE.Vector3(0, 0, lobbyZ), 0);
    this.abilities.centerPillarRadius = this.arena.getCenterPillarRadius();
    this.p1.visible = true;
    if (this.p2 && this.p2 !== this.p1) {
      this.p2.visible = false;
    }
    this.syncArenaElementalLighting();
    this.hud.setPhase('lobby');
  }

  private syncArenaElementalLighting(immediate = false) {
    if (!this.arena) return;
    let primary = this.selection.element;
    let secondary: ElementType | null = null;

    if (this.phase === 'playing' || this.phase === 'paused') {
      const local = this.getLocalFighter();
      const opp = this.isLanMode() ? this.getRemoteFighter() : this.p2;
      primary = local.element;
      secondary = opp && !opp.isDummy && opp !== local ? opp.element : null;
    } else if (this.selection.mode === 'pvp' && this.selection.pvpType !== 'lan') {
      secondary = this.selection.opponentElement;
    }

    const bossId =
      this.phase === 'playing' || this.phase === 'paused'
        ? this.p2 instanceof SacredBeastRig
          ? this.p2.beastId
          : null
        : this.selection.mode === 'pve' && this.selection.pveSubMode === 'boss'
          ? this.selection.bossId
          : null;

    this.arena.setElementalContext(primary, secondary, immediate);
    this.arena.setBossAtmosphere(bossId, immediate);
    this.hud?.setAtmosphereLabel(
      this.arena.getAtmosphereLabel(),
      this.arena.isElementalLightingEnabled()
    );
  }

  private startMatch() {
    if (this.lan.roomCode) {
      this.lan.leaveRoom();
      this.hud.setLanState(null, null);
    }
    this.sound.unlock();
    this.setShiftLock(false);
    this.setTargetLock(false);
    this.peHoldZ = false;
    this.peHoldX = false;
    this.peHoldC = false;
    this.peHoldV = false;
    this.peHoldB = false;
    this.peHoldF = false;
    this.abilities.clearAll();
    this.beastCombat.clearAll();
    this.siege.clearAll();
    this.particles.clearAll();
    this.hud.clearPopups();
    this.clearExtraFighters();
    this.arena.setSiegeFortressMode(this.selection.mode === 'siege');
    this.abilities.centerPillarRadius = this.arena.getCenterPillarRadius();
    this.hitstopTimer = 0;
    this.cameraShake = 0;
    this.pveWave = 1;
    this.phase = 'playing';
    this.camYaw = 0;
    this.camPitch = 0.26;

    this.ensureLocalP1Rig();
    this.p1.passiveRegenEnabled = true;
    this.p1.setElement(this.selection.element);
    if (this.isLocal2P()) {
      // Side-view arena: P1 left facing right, P2 right facing left
      this.p1.displayName = 'Người Chơi 1';
      this.p1.resetForMatch(new THREE.Vector3(-8, 0, 0), -Math.PI / 2);
    } else if (this.selection.mode === 'siege') {
      this.p1.displayName = 'Bạn';
      this.p1.resetForMatch(new THREE.Vector3(0, 0, 11.2), 0);
    } else {
      this.p1.displayName = 'Bạn';
      this.p1.resetForMatch(new THREE.Vector3(0, 0, 9), 0);
    }
    this.p1.visible = true;

    this.setupOpponentForCurrentMode();
    if (this.platformMode === 'pe' && !this.isLocal2P()) {
      this.setShiftLock(true);
    }
    this.hud.setPhase('playing', '', '', this.isLocal2P());
  }

  private startLanMatch(data: LanMatchStartedData) {
    this.sound.unlock();
    this.setShiftLock(false);
    this.setTargetLock(false);
    this.peHoldZ = false;
    this.peHoldX = false;
    this.peHoldC = false;
    this.peHoldV = false;
    this.peHoldB = false;
    this.peHoldF = false;
    this.abilities.clearAll();
    this.beastCombat.clearAll();
    this.siege.clearAll();
    this.particles.clearAll();
    this.hud.clearPopups();
    this.hitstopTimer = 0;
    this.cameraShake = 0;

    for (const f of this.fighters) {
      this.remove(f);
    }
    this.fighters = [];
    this.aiBots = [];
    this.lanFighters.clear();
    this.remoteInterp.clear();

    this.lanRoomMode = data.roomMode;
    this.lanHostSlot = data.hostSlot;
    this.lanSlot = this.lan.slot ?? 'p1';
    const validTheme: ArenaTheme =
      data.theme && data.theme in ARENA_THEMES ? data.theme : 'colosseum';
    this.selection.theme = validTheme;
    this.selection.bossId = data.bossId;
    this.selection.pveDifficulty = data.pveDifficulty;
    if (data.roomMode === 'boss') {
      this.selection.mode = 'pve';
      this.selection.pveSubMode = 'boss';
      this.selection.bossPartyMode = 'lan_coop';
    } else {
      this.selection.mode = 'pvp';
      this.selection.pvpType = 'lan';
    }
    this.arena.applyTheme(validTheme);
    this.arena.setSiegeFortressMode(false);
    this.abilities.centerPillarRadius = this.arena.getCenterPillarRadius();

    this.phase = 'playing';
    this.camPitch = 0.26;
    this.abilities.friendlyFireDisabled = data.roomMode === 'boss';

    const count = Math.max(1, data.players.length);
    const radius = 9.0;
    data.players.forEach((p, idx) => {
      const isMe = p.slot === this.lanSlot;
      const fighterName = p.name
        ? isMe
          ? `${p.name} (Bạn)`
          : p.name
        : isMe
          ? `Bạn (${p.slot.toUpperCase()})`
          : `Đấu Sĩ ${p.slot.toUpperCase()}`;
      const rig = new FighterRig(
        p.slot,
        fighterName,
        p.element,
        false,
        this.isSoftwareGl
      );
      rig.passiveRegenEnabled = false;
      this.bindFighterCallbacks(rig);
      this.add(rig);

      let spawnX = 0;
      let spawnZ = 9;
      let spawnYaw = 0;
      if (data.roomMode === 'boss') {
        const spread = 3.6;
        spawnX = (idx - (count - 1) * 0.5) * spread;
        spawnZ = 8.8;
        spawnYaw = Math.atan2(spawnX, spawnZ + 10.5);
      } else {
        const theta = (idx * Math.PI * 2) / count;
        spawnX = Math.sin(theta) * radius;
        spawnZ = Math.cos(theta) * radius;
        spawnYaw = theta;
      }

      rig.resetForMatch(new THREE.Vector3(spawnX, 0, spawnZ), spawnYaw);
      rig.maxHp = p.maxHp;
      rig.hp = p.hp;
      this.lanFighters.set(p.slot, rig);
      this.fighters.push(rig);

      if (isMe) {
        this.camYaw = spawnYaw;
      } else {
        this.remoteInterp.set(p.slot, {
          pos: rig.position.clone(),
          vel: new THREE.Vector3(),
          yaw: rig.yaw,
          hasState: true,
          wasSpinning: false,
          windBHold: false,
          windBSteer: new THREE.Vector3(),
          fireVHold: false,
          fireVAim: new THREE.Vector3(0, 0, -1),
          lightningCHold: false,
          lightningCAim: new THREE.Vector3(0, 0, -1),
          lightningVHold: false,
          lightningVAim: new THREE.Vector3(0, 0, -1),
          voidCXActive: false,
          voidCXSteer: new THREE.Vector3(0, 0, -1),
        });
      }
    });

    this.p1 = this.lanFighters.get(this.lanSlot) ?? this.fighters[0];

    if (data.roomMode === 'boss') {
      const boss = new SacredBeastRig(data.bossId, data.pveDifficulty, this.isSoftwareGl);
      boss.passiveRegenEnabled = false;
      this.p2 = boss;
      this.add(boss);
      boss.resetForMatch(new THREE.Vector3(0, 0, -10.5), Math.PI);
      boss.maxHp = data.bossMaxHp;
      boss.hp = data.bossMaxHp;
      this.bindFighterCallbacks(boss);
      this.fighters.push(boss);

      this.beastCombat.remoteVisualOnly = !this.isLanBossHost();
      this.beastCombat.resetForBoss(boss);
      // Server owns Zhuque Niết Bàn & relays boss:revived to all clients
      boss.onBossNirvanaRevive = null;
      this.beastCombat.onBossSkillCast = (ev) => {
        if (this.isLanBossHost()) this.lan.sendBossSkill(ev);
      };
      this.beastCombat.onBossHeal = (amount) => {
        if (this.isLanBossHost()) this.lan.sendBossHeal(amount);
      };
      this.bossRemotePos.copy(boss.position);
      this.bossRemoteVel.set(0, 0, 0);
      this.bossRemoteYaw = boss.yaw;
      this.bossRemoteHasState = true;
    } else {
      this.beastCombat.remoteVisualOnly = false;
      this.beastCombat.onBossSkillCast = null;
      this.beastCombat.onBossHeal = null;
      this.p2 = this.fighters.find((f) => f !== this.p1) ?? this.p1;
    }

    const local = this.getLocalFighter();
    this.syncArenaElementalLighting();
    const banner =
      data.roomMode === 'boss'
        ? `THẦN THÚ ONLINE (${this.lan.roomCode}) — ${count} Đấu sĩ vs ${(this.p2 as SacredBeastRig).beastDef.name}`
        : `PvP ONLINE (${this.lan.roomCode}) — ${count} Người (${this.lanSlot.toUpperCase()})`;
    this.hud.configureSkillBar(local.element, false, banner);
    if (this.platformMode === 'pe') {
      this.setShiftLock(true);
    }
    this.hud.setPhase('playing', '', '', false);
  }

  private pickDistinctElement(exclude: ElementType[], index: number): ElementType {
    const pool = ELEMENT_ORDER.filter((e) => !exclude.includes(e));
    if (pool.length > 0) return pool[index % pool.length];
    return ELEMENT_ORDER[index % ELEMENT_ORDER.length];
  }

  private setupOpponentForCurrentMode() {
    this.beastCombat.clearAll();
    this.beastCombat.remoteVisualOnly = false;
    this.beastCombat.onBossSkillCast = null;
    this.beastCombat.onBossHeal = null;
    this.siege.clearAll();
    this.clearExtraFighters();

    this.abilities.teamIds.clear();

    if (this.selection.mode === 'test') {
      this.abilities.friendlyFireDisabled = false;
      this.p2 = new FighterRig('dummy', 'Hình Nhân Bất Tử', 'earth', true, this.isSoftwareGl);
      this.p2.passiveRegenEnabled = false;
      this.add(this.p2);
      this.p2.resetForMatch(new THREE.Vector3(0, 0, -6), Math.PI);
      this.bindFighterCallbacks(this.p2);
      this.fighters = [this.p1, this.p2];
      this.hud.configureSkillBar(this.selection.element, false, 'MAP TEST CHIÊU — Hình Nhân Bất Tử');
    } else if (this.selection.mode === 'pvp') {
      this.abilities.friendlyFireDisabled = false;
      const isLocal = this.selection.pvpType === 'local_p2';
      if (isLocal) {
        this.p2 = new FighterRig(
          'p2',
          'Người Chơi 2',
          this.selection.opponentElement,
          false,
          this.isSoftwareGl
        );
        this.p2.passiveRegenEnabled = true;
        this.add(this.p2);
        this.p2.resetForMatch(new THREE.Vector3(8, 0, 0), Math.PI / 2);
        this.bindFighterCallbacks(this.p2);
        this.fighters = [this.p1, this.p2];
        this.hud.configureSkillBar(
          this.selection.element,
          true,
          'ĐẤU TRƯỜNG PvP (2 NGƯỜI CÙNG MÁY)'
        );
      } else {
        const count = this.selection.pvpPlayerCount;
        const radius = 9.0;
        const roles: FighterTeamRole[] = [];
        for (let i = 1; i < count; i++) {
          roles.push(count >= 3 ? this.selection.pvpSlotRoles[i - 1] : 'enemy');
        }
        if (roles.length > 0 && !roles.some((r) => r === 'enemy')) {
          roles[roles.length - 1] = 'enemy';
        }
        const hasAllies = roles.some((r) => r === 'ally');

        this.abilities.teamIds.set(this.p1.fighterId, 'team_ally');
        const alliesList: FighterRig[] = [this.p1];
        const enemiesList: FighterRig[] = [];

        for (let i = 1; i < count; i++) {
          const slotIdx = i - 1;
          const el =
            i === 1 && count === 2
              ? this.selection.opponentElement
              : this.selection.pvpSlotElements[slotIdx];
          const role = roles[slotIdx];
          const name =
            role === 'ally'
              ? `Đồng Đội ${i + 1}`
              : count > 2
                ? `Đối Thủ AI ${i}`
                : 'Đấu Sĩ PvP';

          const bot = new FighterRig(`p${i + 1}`, name, el, false, this.isSoftwareGl);
          bot.passiveRegenEnabled = true;
          this.bindFighterCallbacks(bot);
          this.add(bot);
          this.abilities.teamIds.set(
            bot.fighterId,
            role === 'ally' ? 'team_ally' : `ffa_${bot.fighterId}`
          );

          const ctrl = new AIController();
          ctrl.reset(1.08 + i * 0.08, this.selection.pveDifficulty);
          this.aiBots.push({ fighter: bot, controller: ctrl });
          this.fighters.push(bot);
          if (role === 'ally') {
            alliesList.push(bot);
          } else {
            enemiesList.push(bot);
          }
        }

        if (hasAllies) {
          alliesList.forEach((f, idx) => {
            const x = (idx - (alliesList.length - 1) * 0.5) * 4.2;
            const z = 8.5;
            f.resetForMatch(new THREE.Vector3(x, 0, z), 0);
          });
          this.camYaw = 0;
          enemiesList.forEach((f, idx) => {
            const x = (idx - (enemiesList.length - 1) * 0.5) * 4.6;
            const z = -8.5;
            f.resetForMatch(new THREE.Vector3(x, 0, z), Math.PI);
          });
        } else {
          for (let i = 1; i < count; i++) {
            const theta = (i * Math.PI * 2) / count;
            this.fighters[i].resetForMatch(
              new THREE.Vector3(Math.sin(theta) * radius, 0, Math.cos(theta) * radius),
              theta
            );
          }
        }

        this.p2 = enemiesList[0] ?? this.fighters[1];
        const diffName = PVE_DIFFICULTIES[this.selection.pveDifficulty].name;
        const bannerText = hasAllies
          ? `ĐẤU TRƯỜNG PvP ${count} NGƯỜI (ĐỘI ${alliesList.length}v${enemiesList.length}) — AI ${diffName}`
          : count > 2
            ? `ĐẤU TRƯỜNG PvP ${count} NGƯỜI (HỖN CHIẾN) — AI ${diffName}`
            : `ĐẤU TRƯỜNG PvP 1v1 — AI ${diffName}`;
        this.hud.configureSkillBar(this.selection.element, false, bannerText);
      }
    } else if (this.selection.pveSubMode === 'boss') {
      // PvE Tứ Đại Thần Thú Boss Mode (1-4 Players offline AI party)
      this.abilities.friendlyFireDisabled = true;
      this.abilities.teamIds.set('boss', 'team_boss');
      this.abilities.teamIds.set(this.p1.fighterId, 'team_ally');
      const partyCount = this.selection.bossPlayerCount;
      const boss = new SacredBeastRig(
        this.selection.bossId,
        this.selection.pveDifficulty,
        this.isSoftwareGl
      );
      boss.passiveRegenEnabled = false;
      this.p2 = boss;
      this.add(this.p2);
      this.p2.resetForMatch(new THREE.Vector3(0, 0, -10.5), Math.PI);
      this.bindFighterCallbacks(this.p2);
      this.beastCombat.resetForBoss(boss);
      this.fighters.push(this.p2);

      // Reposition P1 and spawn 0..3 allied AI fighters in front arc facing boss
      for (let i = 0; i < partyCount; i++) {
        const x = (i - (partyCount - 1) * 0.5) * 3.8;
        const z = 8.8;
        const yaw = Math.atan2(x, z + 10.5);
        if (i === 0) {
          this.p1.resetForMatch(new THREE.Vector3(x, 0, z), yaw);
          this.camYaw = yaw;
        } else {
          const allyEl = this.selection.bossAllyElements[i - 1];
          const ally = new FighterRig(
            `p${i + 1}`,
            `Đồng Đội ${i + 1}`,
            allyEl,
            false,
            this.isSoftwareGl
          );
          ally.passiveRegenEnabled = true;
          this.bindFighterCallbacks(ally);
          this.add(ally);
          this.abilities.teamIds.set(ally.fighterId, 'team_ally');
          ally.resetForMatch(new THREE.Vector3(x, 0, z), yaw);
          const ctrl = new AIController();
          ctrl.reset(1.12, this.selection.pveDifficulty);
          this.aiBots.push({ fighter: ally, controller: ctrl });
          this.fighters.push(ally);
        }
      }

      const diffName = PVE_DIFFICULTIES[this.selection.pveDifficulty].name;
      this.hud.configureSkillBar(
        this.selection.element,
        false,
        `THẦN THÚ (${partyCount} Người) — ${boss.beastDef.name.toUpperCase()} (${diffName})`
      );
    } else if (this.selection.mode === 'siege') {
      // Castle Defense (Thủ Thành): Defend Castle Gate against 5 waves
      this.abilities.friendlyFireDisabled = true;
      this.abilities.teamIds.set(this.p1.fighterId, 'team_ally');
      const defenderCount = this.selection.siegePlayerCount;
      for (let i = 0; i < defenderCount; i++) {
        const x = (i - (defenderCount - 1) * 0.5) * 3.8;
        const z = 11.2;
        if (i === 0) {
          this.p1.resetForMatch(new THREE.Vector3(x, 0, z), 0);
          this.camYaw = 0;
        } else {
          const allyEl = this.selection.siegeAllyElements[i - 1];
          const ally = new FighterRig(
            `p${i + 1}`,
            `Vệ Binh ${i + 1}`,
            allyEl,
            false,
            this.isSoftwareGl
          );
          ally.passiveRegenEnabled = true;
          this.bindFighterCallbacks(ally);
          this.add(ally);
          this.abilities.teamIds.set(ally.fighterId, 'team_ally');
          ally.resetForMatch(new THREE.Vector3(x, 0, z), 0);
          const ctrl = new AIController();
          ctrl.reset(1.15, this.selection.pveDifficulty);
          this.aiBots.push({ fighter: ally, controller: ctrl });
          this.fighters.push(ally);
        }
      }

      const addSiegeSoldier = (soldier: SiegeSoldierRig) => {
        this.add(soldier);
        this.bindFighterCallbacks(soldier);
        this.abilities.teamIds.set(soldier.fighterId, 'team_siege');
        this.fighters.push(soldier);
      };
      this.siege.startNewSiege(this.selection.pveDifficulty, addSiegeSoldier);
      this.arena.setSiegeGateState(1, 0, 0);
      this.p2 = this.siege.soldiers[0] ?? this.p1;
      const diffName = PVE_DIFFICULTIES[this.selection.pveDifficulty].name;
      this.hud.configureSkillBar(
        this.selection.element,
        false,
        `THỦ THÀNH — ĐỢT 1/${this.siege.maxWaves} (${diffName})`
      );
    } else {
      // PvE Wave Mode
      this.abilities.friendlyFireDisabled = false;
      const oppEl = this.pickPveElementForWave(this.pveWave);
      const isBoss = this.pveWave >= 3;
      const diffCfg = PVE_DIFFICULTIES[this.selection.pveDifficulty];
      this.p2 = new FighterRig(
        'npc',
        isBoss ? `Thủ Lĩnh Sóng ${this.pveWave}` : `Hộ Vệ Sóng ${this.pveWave}`,
        oppEl,
        false,
        this.isSoftwareGl
      );
      this.p2.passiveRegenEnabled = true;
      this.p2.maxHp = Math.round((isBoss ? MAX_HP + 50 : MAX_HP) * diffCfg.bossHpMult);
      this.add(this.p2);
      this.p2.resetForMatch(new THREE.Vector3(0, 0, -9), Math.PI);
      this.bindFighterCallbacks(this.p2);
      const ctrl = new AIController();
      ctrl.reset(0.85 + (this.pveWave - 1) * 0.22, this.selection.pveDifficulty);
      this.aiBots.push({ fighter: this.p2, controller: ctrl });
      this.fighters = [this.p1, this.p2];
      this.hud.configureSkillBar(
        this.selection.element,
        false,
        `PvE SÓNG ${this.pveWave} — Độ khó: ${diffCfg.name}`
      );
    }
    this.syncArenaElementalLighting();
  }

  private pickPveElementForWave(wave: number): ElementType {
    const others = ELEMENT_ORDER.filter((e) => e !== this.selection.element);
    return others[(wave - 1) % others.length];
  }

  private detectDefaultPlatformMode(): PlatformMode {
    try {
      const saved = window.localStorage?.getItem('ntct_platform_mode');
      if (saved === 'pc' || saved === 'pe') return saved;
    } catch {
      // Ignore storage failures
    }
    const isCoarse =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)')?.matches || navigator.maxTouchPoints > 0);
    if (isCoarse && (window.innerWidth <= 1280 || Math.min(window.innerWidth, window.innerHeight) <= 900)) {
      return 'pe';
    }
    return 'pc';
  }

  private detectDefaultLowDetailMode(): boolean {
    try {
      return window.localStorage?.getItem('ntct_low_detail') === '1';
    } catch {
      return false;
    }
  }

  private detectDefaultPlayerName(): string {
    try {
      const saved = window.localStorage?.getItem('ntct_player_name');
      const cleaned = saved?.trim().slice(0, 16);
      if (cleaned) return cleaned;
    } catch {
      // Ignore storage failures
    }
    return 'Đấu Sĩ';
  }

  private syncRendererPerformance() {
    const isMobilePerf = this.platformMode === 'pe';
    const isLow = this.lowDetailMode;
    const disableHeavy = isLow || isMobilePerf || this.isSoftwareGl;

    const renderer = xb.core.renderer as THREE.WebGLRenderer | undefined;
    if (renderer) {
      const targetRatio = isLow
        ? this.isSoftwareGl
          ? 0.72
          : 0.75
        : this.isSoftwareGl
          ? 1
          : isMobilePerf
            ? Math.min(window.devicePixelRatio, 1.0)
            : Math.min(window.devicePixelRatio, 2);
      renderer.setPixelRatio(targetRatio);
      renderer.shadowMap.enabled = !disableHeavy;
      renderer.shadowMap.autoUpdate = !disableHeavy;
      if (!disableHeavy) {
        renderer.shadowMap.needsUpdate = true;
      }
    }

    const scene = xb.core.scene;
    if (scene) {
      scene.environment = disableHeavy ? null : this.savedEnvMap;
    }

    if (this.particles) {
      this.particles.lowDetail = isLow || isMobilePerf;
      this.particles.performanceScale = isLow ? 0.25 : isMobilePerf ? 0.45 : 1.0;
    }

    this.arena?.setMobileOptimized(isMobilePerf);
    this.arena?.setLowDetail(isLow);
  }

  private applyLowDetailMode(enabled: boolean, persist: boolean) {
    this.lowDetailMode = enabled;
    this.selection.lowDetailMode = enabled;
    if (persist) {
      try {
        window.localStorage?.setItem('ntct_low_detail', enabled ? '1' : '0');
      } catch {
        // Ignore storage failures
      }
    }

    this.syncRendererPerformance();
    this.hud?.setLowDetailMode(enabled);
  }

  private recenterCameraToEnemy() {
    if (this.phase !== 'playing' || this.isLocal2P()) return;
    const local = this.getLocalFighter();
    const target = this.pickClosestHostile(local) ?? this.p2;
    if (!target || target === local) return;
    const dx = local.position.x - target.position.x;
    const dz = local.position.z - target.position.z;
    if (dx * dx + dz * dz < 0.01) return;
    this.camYaw = Math.atan2(dx, dz);
    this.camPitch = 0.24;
    this.peCamManualCooldown = 0;
  }

  private applyPlatformMode(mode: PlatformMode, persist: boolean) {
    this.platformMode = mode;
    this.selection.platformMode = mode;
    if (persist) {
      try {
        window.localStorage?.setItem('ntct_platform_mode', mode);
      } catch {
        // Ignore storage failures
      }
    }

    this.syncRendererPerformance();
    if (mode === 'pe') {
      if (this.phase === 'playing' && !this.isLocal2P()) {
        this.setShiftLock(true);
      } else {
        this.setShiftLock(this.shiftLock);
      }
    } else {
      this.peMoveVec.set(0, 0);
      this.peHoldF = false;
      this.peHoldZ = false;
      this.peHoldX = false;
      this.peHoldC = false;
      this.peHoldB = false;
      this.peHoldV = false;
      this.peHoldBlock = false;
      this.hud?.setPeWindBHint(false);
    }
    this.hud?.setPlatformMode(mode);
  }

  private setTargetLock(active: boolean) {
    if (this.isLocal2P() || this.phase !== 'playing') active = false;
    if (!active) {
      this.targetLock = false;
      this.lockedTarget = null;
      if (this.targetLockRing) this.targetLockRing.visible = false;
      this.hud?.setTargetLock(false);
      return;
    }
    const local = this.getLocalFighter();
    const cand = this.pickClosestHostile(local);
    if (!cand || cand.hp <= 0) {
      this.targetLock = false;
      this.lockedTarget = null;
      if (this.targetLockRing) this.targetLockRing.visible = false;
      this.hud?.setTargetLock(false);
      return;
    }
    this.targetLock = true;
    this.lockedTarget = cand;
    const name = cand instanceof SacredBeastRig ? cand.beastDef.name : cand.displayName;
    this.hud?.setTargetLock(true, name);
  }

  private toggleTargetLock() {
    if (this.phase !== 'playing' || this.isLocal2P()) return;
    this.sound.unlock();
    this.setTargetLock(!this.targetLock);
  }

  private setShiftLock(active: boolean) {
    if (this.isLocal2P()) active = false;
    this.shiftLock = active;
    this.hud?.setShiftLock(active);

    if (this.platformMode === 'pe') {
      try {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
      } catch {
        // Ignore
      }
      this.wasPointerLocked = false;
      return;
    }

    const canvas = xb.core.renderer?.domElement;
    if (active) {
      try {
        if (canvas && document.pointerLockElement !== canvas) {
          const maybePromise = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {
              // Graceful fallback in restricted iframes
            });
          }
        }
      } catch {
        // Fallback camera rotation works without pointer lock
      }
    } else {
      try {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
      } catch {
        // Ignore
      }
      this.wasPointerLocked = false;
    }
  }

  private handlePointerLockChange = () => {
    const canvas = xb.core.renderer?.domElement;
    if (document.pointerLockElement === canvas) {
      this.wasPointerLocked = true;
    } else if (this.wasPointerLocked) {
      this.wasPointerLocked = false;
      if (this.shiftLock) {
        this.shiftLock = false;
        this.hud?.setShiftLock(false);
      }
    }
  };

  private togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.setShiftLock(false);
      this.heldKeys.clear();
      this.peMoveVec.set(0, 0);
      this.peHoldF = false;
      this.peHoldZ = false;
      this.peHoldX = false;
      this.peHoldC = false;
      this.peHoldB = false;
      this.peHoldV = false;
      this.peHoldBlock = false;
      this.hud.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.resumeGame();
    }
  }

  private resumeGame() {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.hud.setPhase('playing', '', '', this.isLocal2P());
    }
  }

  private returnToLobby() {
    this.heldKeys.clear();
    this.peMoveVec.set(0, 0);
    this.peHoldF = false;
    this.peHoldZ = false;
    this.peHoldX = false;
    this.peHoldC = false;
    this.peHoldB = false;
    this.peHoldV = false;
    this.peHoldBlock = false;
    this.setTargetLock(false);
    if (this.isLanMode() && this.lan.roomCode) {
      this.lan.returnLobby();
    }
    this.setupLobbyPose();
  }

  private bindInputs() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private onWindowBlur = () => {
    this.heldKeys.clear();
    this.peMoveVec.set(0, 0);
    this.peHoldF = false;
    this.peHoldZ = false;
    this.peHoldX = false;
    this.peHoldC = false;
    this.peHoldB = false;
    this.peHoldV = false;
    this.peHoldBlock = false;
    this.isDraggingCam = false;
    this.lastPointerPos = null;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing' || this.platformMode === 'pe') return;
    if ((e.target as HTMLElement)?.closest('.hud-interactive')) return;
    this.sound.unlock();

    // In Local 2P, Left Player uses J and Right Player uses Enter (no mouse click basic attack)
    if (this.isLocal2P()) return;

    if (this.shiftLock && e.button === 0) {
      this.handleLocalSkillTrigger('BASIC');
      return;
    }

    this.isDraggingCam = true;
    this.pointerMoved = false;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.phase !== 'playing' || this.platformMode === 'pe') return;

    const locked = Boolean(document.pointerLockElement);
    if (locked || this.shiftLock) {
      this.mouseNdc.set(0, 0);
    } else if (window.innerWidth > 0 && window.innerHeight > 0) {
      this.mouseNdc.set(
        (e.clientX / window.innerWidth) * 2 - 1,
        -(e.clientY / window.innerHeight) * 2 + 1
      );
      this.hasMousePos = true;
    }

    if (this.isLocal2P()) return;

    if (locked || this.shiftLock || this.isDraggingCam) {
      let dx = e.movementX;
      let dy = e.movementY;
      if (!locked && dx === 0 && dy === 0 && this.lastPointerPos) {
        dx = e.clientX - this.lastPointerPos.x;
        dy = e.clientY - this.lastPointerPos.y;
      }
      this.lastPointerPos = { x: e.clientX, y: e.clientY };

      if (Math.abs(e.clientX - this.pointerDownPos.x) > 5 || Math.abs(e.clientY - this.pointerDownPos.y) > 5) {
        this.pointerMoved = true;
      }
      if (!this.targetLock) {
        this.camYaw -= dx * 0.0045;
      }
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0035, -0.18, 0.92);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    this.lastPointerPos = null;
    if (this.phase !== 'playing' || this.isLocal2P() || this.platformMode === 'pe') {
      this.isDraggingCam = false;
      return;
    }
    const wasClick = !this.pointerMoved && e.button === 0 && !this.shiftLock;
    this.isDraggingCam = false;
    if (wasClick && !(e.target as HTMLElement)?.closest('.hud-interactive')) {
      this.handleLocalSkillTrigger('BASIC');
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;

    if (code === 'Escape') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'Enter' && this.phase === 'lobby') {
      if (!this.isLanMode()) {
        this.startMatch();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'Space' || code.startsWith('Arrow')) {
      e.preventDefault();
    }

    const isRepeat = this.heldKeys.has(code);
    this.heldKeys.add(code);

    if (isRepeat) return;
    this.sound.unlock();

    // Shift Lock & Target Lock toggles (all modes except fixed-camera Local 2P)
    if ((code === 'ShiftLeft' || code === 'ShiftRight') && !this.isLocal2P()) {
      this.setShiftLock(!this.shiftLock);
      return;
    }
    if (code === 'KeyT' && !this.isLocal2P()) {
      this.toggleTargetLock();
      return;
    }

    const localFighter = this.getLocalFighter();

    // Local Player 1 (or Solo / LAN Local Player) controls
    if (code === 'KeyJ') this.handleLocalSkillTrigger('BASIC');
    else if (code === 'KeyZ') this.handleLocalSkillTrigger('Z');
    else if (code === 'KeyX') this.handleLocalSkillTrigger('X');
    else if (code === 'KeyC') this.handleLocalSkillTrigger('C');
    else if (code === 'KeyV') this.handleLocalSkillTrigger('V');
    else if (code === 'KeyB') this.handleLocalSkillTrigger('B');
    else if (code === 'KeyF') {
      if (localFighter.element === 'water') {
        const waterMask = this.getP1WaterHeldMask();
        if (this.abilities.checkWaterZVBFTrigger(localFighter, 'F', waterMask)) {
          this.handleLocalSkillTrigger('F', 'water_zvbf_castle');
        } else if (this.abilities.checkWaterXFShieldTrigger(localFighter, 'F', waterMask)) {
          this.handleLocalSkillTrigger('F', 'water_xf_front_shields');
        } else if (this.abilities.canCastWaterSpiralStairs(localFighter)) {
          this.handleLocalSkillTrigger('F');
        }
      } else if (
        localFighter.element === 'wind' ||
        localFighter.element === 'earth' ||
        localFighter.element === 'lightning' ||
        localFighter.element === 'wood' ||
        localFighter.element === 'spirit' ||
        localFighter.element === 'hydro' ||
        localFighter.element === 'void'
      ) {
        this.handleLocalSkillTrigger('F');
      }
    } else if (code === 'Space') {
      this.tryDoubleJump(localFighter);
    } else if (code === 'KeyR' && this.selection.mode === 'test') {
      this.resetTestCooldowns();
    }

    // Local Player 2 (Right side): Arrows move, Enter = Basic Attack, 1..6 = Z,X,C,V,B,F
    if (this.isLocal2P()) {
      if (code === 'Enter' || code === 'NumpadEnter') {
        this.handleP2SkillTrigger('BASIC');
      } else if (P2_NUMBER_SKILL_MAP[code]) {
        this.handleP2SkillTrigger(P2_NUMBER_SKILL_MAP[code]);
      } else if (code === 'Digit6' || code === 'Numpad6') {
        if (this.p2.element === 'water') {
          const p2Mask = this.getP2WaterHeldMask();
          if (this.abilities.checkWaterZVBFTrigger(this.p2, 'F', p2Mask)) {
            this.handleP2SkillTrigger('F', 'water_zvbf_castle');
          } else if (this.abilities.checkWaterXFShieldTrigger(this.p2, 'F', p2Mask)) {
            this.handleP2SkillTrigger('F', 'water_xf_front_shields');
          } else if (this.abilities.canCastWaterSpiralStairs(this.p2)) {
            this.handleP2SkillTrigger('F');
          }
        } else if (
          this.p2.element === 'wind' ||
          this.p2.element === 'earth' ||
          this.p2.element === 'lightning' ||
          this.p2.element === 'wood' ||
          this.p2.element === 'spirit' ||
          this.p2.element === 'hydro' ||
          this.p2.element === 'void'
        ) {
          this.handleP2SkillTrigger('F');
        }
      } else if (code === 'Numpad0' || code === 'ShiftRight' || code === 'Slash') {
        this.tryDoubleJump(this.p2);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private tryDoubleJump(fighter: FighterRig) {
    if (
      fighter.isFlying ||
      fighter.isControllingWindB ||
      fighter.isControllingWoodGolem ||
      fighter.frozenRemaining > 0 ||
      fighter.stunRemaining > 0 ||
      fighter.trappedRemaining > 0 ||
      fighter.isBlocking ||
      fighter.hp <= 0
    ) {
      return;
    }

    if (fighter.position.y <= fighter.supportFloorY + 0.06) {
      fighter.velocity.y = 10.6;
      fighter.jumpCount = 1;
      this.sound.playJump(fighter.element, false);
    } else if (fighter.jumpCount < 2) {
      fighter.velocity.y = 10.2;
      fighter.jumpCount = 2;
      this.sound.playJump(fighter.element, true);
      this.particles.spawnShockwave(
        fighter.position.clone().setY(Math.max(0.08, fighter.position.y)),
        1.5,
        ELEMENT_CONFIGS[fighter.element].accentColor,
        0.28
      );
      if (fighter.element === 'fire') {
        fighter.triggerDoubleJumpSpin();
      }
    }
  }

  private resetTestCooldowns() {
    if (this.phase !== 'playing' || this.selection.mode !== 'test') return;
    const local = this.getLocalFighter();
    for (const key of SKILL_ORDER) {
      local.cooldowns[key] = 0;
    }
    local.comboEndLagRemaining = 0;
    local.blockBreakLockRemaining = 0;
    local.earthFChainCount = 0;
    local.earthFRecastTimer = 0;
    local.lightningFCharges = 0;
    local.lightningFRecastTimer = 0;
    local.voidFCharges = 0;
    local.voidFRecastTimer = 0;
    local.lightningSpeedBuffRemaining = 0;
    local.lightningXCloakRemaining = 0;
    this.sound.unlock();
    this.sound.playJump(local.element, true);
    this.hud.spawnPopup({
      worldPos: local.position.clone().add(new THREE.Vector3(0, 2.2, 0)),
      text: '⚡ HỦY HỒI CHIÊU',
      color: '#38bdf8',
      scale: 1.0,
    });
  }

  private computeAimFor(
    caster: FighterRig,
    enemy: FighterRig,
    outDir: THREE.Vector3,
    outTargetPt: THREE.Vector3,
    skillKey?: SkillKey
  ) {
    if (this.isLocal2P()) {
      // Fixed horizontal arena view: aim accurately toward the opposing player
      outTargetPt.copy(enemy.position).add(new THREE.Vector3(0, 1.05, 0));
      outDir.subVectors(outTargetPt, caster.position.clone().add(new THREE.Vector3(0, 1.25, 0)));
      if (outDir.lengthSq() < 0.001) caster.getForwardVector(outDir);
      outDir.normalize();
      return;
    }

    const local = this.getLocalFighter();
    if (caster === local) {
      if (
        this.targetLock &&
        this.lockedTarget &&
        this.lockedTarget.hp > 0 &&
        this.abilities.canHarm(caster.fighterId, this.lockedTarget)
      ) {
        const tgt = this.lockedTarget;
        outTargetPt.set(tgt.position.x, tgt.position.y + tgt.height * 0.55, tgt.position.z);
        outDir.subVectors(outTargetPt, caster.position.clone().add(new THREE.Vector3(0, 1.25, 0)));
        if (outDir.lengthSq() < 0.001) caster.getForwardVector(outDir);
        outDir.normalize();
        return;
      }
      const camera = xb.core.camera;
      if (caster.element === 'void' && skillKey === 'F') {
        const useCenter =
          this.platformMode === 'pe' ||
          this.shiftLock ||
          Boolean(document.pointerLockElement) ||
          !this.hasMousePos;
        if (!useCenter) {
          this.computeMouseSteerPoint3D(caster, outTargetPt);
          outDir.subVectors(outTargetPt, caster.position);
          if (outDir.lengthSq() < 0.001) caster.getForwardVector(outDir);
          outDir.normalize();
        } else {
          camera.getWorldDirection(outDir);
          outTargetPt.copy(caster.position).addScaledVector(outDir, 12);
        }
        return;
      }
      camera.getWorldDirection(outDir);
      outTargetPt.copy(camera.position).addScaledVector(outDir, 22);

      const toEnemy = new THREE.Vector3().subVectors(enemy.position, caster.position);
      const flatToEnemy = toEnemy.clone().setY(0).normalize();
      const flatAim = outDir.clone().setY(0).normalize();
      const allowAssist =
        caster.element !== 'earth' || skillKey === 'Z' || skillKey === 'V';
      const dotThreshold =
        this.platformMode === 'pe'
          ? caster.element === 'earth'
            ? 0.52
            : 0.56
          : caster.element === 'earth'
            ? 0.72
            : 0.78;
      if (allowAssist && enemy.hp > 0 && flatToEnemy.dot(flatAim) > dotThreshold) {
        outTargetPt.copy(enemy.position).add(new THREE.Vector3(0, 1.0, 0));
        outDir.subVectors(outTargetPt, caster.position.clone().add(new THREE.Vector3(0, 1.25, 0))).normalize();
      } else if (outDir.y < -0.05) {
        const t = -camera.position.y / outDir.y;
        if (t > 1 && t < 35) {
          outTargetPt.copy(camera.position).addScaledVector(outDir, t);
        }
        if (caster.element === 'earth') {
          outDir.subVectors(outTargetPt, caster.position.clone().add(new THREE.Vector3(0, 1.25, 0))).normalize();
        }
      } else if (caster.element === 'earth') {
        outDir.subVectors(outTargetPt, caster.position.clone().add(new THREE.Vector3(0, 1.25, 0))).normalize();
      }
    } else {
      outTargetPt.copy(enemy.position).add(new THREE.Vector3(0, 1.0, 0));
      outDir.subVectors(outTargetPt, caster.position.clone().add(new THREE.Vector3(0, 1.25, 0))).normalize();
    }
  }

  private computeMouseSteerPoint(outPoint: THREE.Vector3) {
    const camera = xb.core.camera;
    const useCenter =
      this.platformMode === 'pe' ||
      this.shiftLock ||
      Boolean(document.pointerLockElement) ||
      !this.hasMousePos;
    this.mouseRaycaster.setFromCamera(useCenter ? _centerNdc : this.mouseNdc, camera);
    const hit = this.mouseRaycaster.ray.intersectPlane(_groundPlane, outPoint);
    if (!hit || outPoint.distanceTo(camera.position) > 90) {
      outPoint
        .copy(this.mouseRaycaster.ray.origin)
        .addScaledVector(this.mouseRaycaster.ray.direction, 22);
      outPoint.y = 0;
    }
    const maxR = ARENA_RADIUS - 2.2;
    const dist = Math.hypot(outPoint.x, outPoint.z);
    if (dist > maxR) {
      outPoint.x = (outPoint.x / dist) * maxR;
      outPoint.z = (outPoint.z / dist) * maxR;
    }
  }

  private computeMouseSteerPoint3D(fighter: FighterRig, outPoint: THREE.Vector3) {
    if (this.isLocal2P()) {
      if (_moveDir.lengthSq() > 0.01) {
        outPoint.copy(fighter.position).addScaledVector(_moveDir, 12);
        outPoint.y = THREE.MathUtils.clamp(fighter.position.y, 0.45, 9.5);
      } else {
        fighter.getForwardVector(outPoint).multiplyScalar(12).add(fighter.position);
        outPoint.y = fighter.position.y;
      }
      return;
    }
    const camera = xb.core.camera;
    const useCenter =
      this.platformMode === 'pe' ||
      this.shiftLock ||
      Boolean(document.pointerLockElement) ||
      !this.hasMousePos;
    this.mouseRaycaster.setFromCamera(useCenter ? _centerNdc : this.mouseNdc, camera);
    _groundPlane.constant = -fighter.position.y;
    const hit = this.mouseRaycaster.ray.intersectPlane(_groundPlane, outPoint);
    _groundPlane.constant = 0;
    if (!hit || outPoint.distanceTo(camera.position) > 60) {
      const distAhead = camera.position.distanceTo(fighter.position) + 12;
      outPoint
        .copy(this.mouseRaycaster.ray.origin)
        .addScaledVector(this.mouseRaycaster.ray.direction, distAhead);
    }
    if (Math.hypot(outPoint.x - fighter.position.x, outPoint.z - fighter.position.z) < 1.5) {
      const flatRay = new THREE.Vector3(
        this.mouseRaycaster.ray.direction.x,
        0,
        this.mouseRaycaster.ray.direction.z
      );
      if (flatRay.lengthSq() > 0.001) flatRay.normalize();
      else fighter.getForwardVector(flatRay);
      outPoint.x = fighter.position.x + flatRay.x * 12;
      outPoint.z = fighter.position.z + flatRay.z * 12;
    }
    const maxR = ARENA_RADIUS - 1.5;
    const dist = Math.hypot(outPoint.x, outPoint.z);
    if (dist > maxR) {
      outPoint.x = (outPoint.x / dist) * maxR;
      outPoint.z = (outPoint.z / dist) * maxR;
    }
    if (!useCenter) {
      outPoint.y = THREE.MathUtils.clamp(fighter.position.y + this.mouseNdc.y * 4.8, 0.45, 9.5);
    } else {
      const camDir = camera.getWorldDirection(new THREE.Vector3());
      outPoint.y = THREE.MathUtils.clamp(
        fighter.position.y + (camDir.y + 0.14) * 12.0,
        0.45,
        9.5
      );
    }
  }

  private computeVoidMouseAim3D(
    caster: FighterRig,
    outDir: THREE.Vector3,
    outTargetPt: THREE.Vector3
  ) {
    const muzzle = new THREE.Vector3(
      caster.position.x,
      caster.position.y + 1.32,
      caster.position.z
    );
    if (this.isLocal2P()) {
      caster.getForwardVector(outDir);
      outDir.y = 0;
      if (outDir.lengthSq() < 0.001) outDir.set(0, 0, -1);
      outDir.normalize();
      outTargetPt.copy(muzzle).addScaledVector(outDir, 22);
      return;
    }

    const camera = xb.core.camera;
    const useCenter =
      this.platformMode === 'pe' ||
      this.shiftLock ||
      Boolean(document.pointerLockElement) ||
      !this.hasMousePos;
    this.mouseRaycaster.setFromCamera(useCenter ? _centerNdc : this.mouseNdc, camera);
    const ray = this.mouseRaycaster.ray;

    // 1. Snap onto any active C+X Blue orb owned by caster near the mouse ray
    let bestSnapDist = Infinity;
    let snappedOrbPos: THREE.Vector3 | null = null;
    for (const cx of this.abilities.voidCXOrbs) {
      if (cx.ownerId !== caster.fighterId) continue;
      if (cx.phase !== 'control' && cx.phase !== 'linger') continue;
      const along = cx.pos.clone().sub(ray.origin).dot(ray.direction);
      if (along < 0.5) continue;
      const rayDist = ray.distanceToPoint(cx.pos);
      if (rayDist <= 2.35 && rayDist < bestSnapDist) {
        bestSnapDist = rayDist;
        snappedOrbPos = cx.pos;
      }
    }
    if (snappedOrbPos) {
      outTargetPt.copy(snappedOrbPos);
      outDir.subVectors(outTargetPt, muzzle);
      if (outDir.lengthSq() < 0.001) caster.getForwardVector(outDir);
      outDir.normalize();
      return;
    }

    // 2. Snap onto any hostile fighter directly under the mouse ray
    let bestEnemyRayDist = Infinity;
    let snappedEnemyPt: THREE.Vector3 | null = null;
    for (const f of this.fighters) {
      if (f === caster || f.hp <= 0 || !this.abilities.canHarm(caster.fighterId, f)) continue;
      const center = new THREE.Vector3(f.position.x, f.position.y + f.height * 0.52, f.position.z);
      const along = center.clone().sub(ray.origin).dot(ray.direction);
      if (along < 0.5) continue;
      const rayDist = ray.distanceToPoint(center);
      if (rayDist <= 1.45 + f.radius && rayDist < bestEnemyRayDist) {
        bestEnemyRayDist = rayDist;
        snappedEnemyPt = center;
      }
    }
    if (snappedEnemyPt) {
      outTargetPt.copy(snappedEnemyPt);
      outDir.subVectors(outTargetPt, muzzle);
      if (outDir.lengthSq() < 0.001) caster.getForwardVector(outDir);
      outDir.normalize();
      return;
    }

    // 3. Shoot along the mouse ray (intersecting chest plane when looking downward)
    const aimHeight = caster.position.y + 1.15;
    _groundPlane.constant = -aimHeight;
    const hit = ray.intersectPlane(_groundPlane, outTargetPt);
    _groundPlane.constant = 0;

    if (!hit || outTargetPt.distanceTo(ray.origin) > 75 || ray.direction.y > -0.025) {
      outTargetPt.copy(ray.origin).addScaledVector(ray.direction, 32);
      outTargetPt.y = Math.max(0.45, outTargetPt.y);
    }

    // Prevent aiming straight backward into the camera if cursor is right behind caster
    const toTarget = outTargetPt.clone().sub(muzzle);
    if (toTarget.lengthSq() < 0.8) {
      const flatRay = new THREE.Vector3(ray.direction.x, 0, ray.direction.z);
      if (flatRay.lengthSq() > 0.001) flatRay.normalize();
      else caster.getForwardVector(flatRay);
      outTargetPt.copy(muzzle).addScaledVector(flatRay, 22);
    }

    outDir.subVectors(outTargetPt, muzzle);
    if (outDir.lengthSq() < 0.001) caster.getForwardVector(outDir);
    outDir.normalize();
  }

  private getP1WaterHeldMask() {
    return {
      Z: this.heldKeys.has('KeyZ') || this.peHoldZ,
      X: this.heldKeys.has('KeyX') || this.peHoldX,
      C: this.heldKeys.has('KeyC') || this.peHoldC,
      V: this.heldKeys.has('KeyV') || this.peHoldV,
      B: this.heldKeys.has('KeyB') || this.peHoldB,
      F: this.heldKeys.has('KeyF') || this.peHoldF,
    };
  }

  private getP2WaterHeldMask() {
    return {
      Z: this.heldKeys.has('Digit1') || this.heldKeys.has('Numpad1'),
      X: this.heldKeys.has('Digit2') || this.heldKeys.has('Numpad2'),
      C: this.heldKeys.has('Digit3') || this.heldKeys.has('Numpad3'),
      V: this.heldKeys.has('Digit4') || this.heldKeys.has('Numpad4'),
      B: this.heldKeys.has('Digit5') || this.heldKeys.has('Numpad5'),
      F: this.heldKeys.has('Digit6') || this.heldKeys.has('Numpad6'),
    };
  }

  private handleLocalSkillTrigger(
    key: SkillKey,
    forcedComboMode?:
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
      | 'void_zc_combo'
  ) {
    if (this.phase !== 'playing') return;
    const local = this.getLocalFighter();
    if (local.hp <= 0) return;
    const enemy =
      this.targetLock && this.lockedTarget && this.lockedTarget.hp > 0
        ? this.lockedTarget
        : (this.pickClosestHostile(local) ?? this.p2);
    this.computeAimFor(local, enemy, _aimDir, _targetPt, key);
    let comboMode:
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
      | 'void_zc_combo'
      | undefined = forcedComboMode;
    if (local.element === 'water') {
      const heldMask = this.getP1WaterHeldMask();
      if (
        !comboMode &&
        (key === 'Z' || key === 'C' || key === 'V' || key === 'B') &&
        this.abilities.checkWaterXZCVBTrigger(local, key, heldMask)
      ) {
        comboMode = 'water_xzcvb_phoenix';
      } else if (
        !comboMode &&
        (key === 'Z' || key === 'V' || key === 'B' || key === 'F') &&
        this.abilities.checkWaterZVBFTrigger(local, key, heldMask)
      ) {
        comboMode = 'water_zvbf_castle';
      } else if (
        !comboMode &&
        (key === 'X' || key === 'F') &&
        this.abilities.checkWaterXFShieldTrigger(local, key, heldMask)
      ) {
        comboMode = 'water_xf_front_shields';
      } else if (!comboMode && (key === 'Z' || key === 'V')) {
        const otherKey: 'Z' | 'V' = key === 'Z' ? 'V' : 'Z';
        if (this.abilities.hasPendingWaterCast(local, otherKey)) {
          comboMode = 'zv_barrage';
        }
      }
      if (
        !comboMode &&
        (key === 'Z' || key === 'C') &&
        this.abilities.checkWaterZCClonesTrigger(local, key, heldMask)
      ) {
        comboMode = 'water_zc_clones';
      }
    } else if (!comboMode && local.element === 'fire' && (key === 'Z' || key === 'C')) {
      const otherKey: 'Z' | 'C' = key === 'Z' ? 'C' : 'Z';
      if (this.abilities.hasPendingFireCast(local, otherKey)) {
        comboMode = 'fire_zc_barrage';
      }
    } else if (!comboMode && local.element === 'lightning' && (key === 'Z' || key === 'X' || key === 'F')) {
      const heldMask = {
        Z: this.heldKeys.has('KeyZ') || this.peHoldZ,
        X: this.heldKeys.has('KeyX') || this.peHoldX,
        F: this.heldKeys.has('KeyF') || this.peHoldF,
      };
      if ((key === 'Z' || key === 'F') && this.abilities.checkLightningZFTrigger(local, key, heldMask)) {
        comboMode = 'lightning_zf_throw';
      } else if ((key === 'X' || key === 'F') && this.abilities.checkLightningXFTrigger(local, key, heldMask)) {
        comboMode = 'lightning_xf_glide';
      }
    } else if (!comboMode && local.element === 'wood' && (key === 'C' || key === 'B')) {
      const heldMask = {
        C: this.heldKeys.has('KeyC') || this.peHoldC,
        B: this.heldKeys.has('KeyB') || this.peHoldB,
      };
      if (this.abilities.checkWoodCBTrigger(local, key, heldMask)) {
        comboMode = 'wood_cb_buddha';
      }
    } else if (!comboMode && local.element === 'spirit' && (key === 'V' || key === 'C' || key === 'B')) {
      const heldMask = {
        V: this.heldKeys.has('KeyV') || this.peHoldV,
        C: this.heldKeys.has('KeyC') || this.peHoldC,
        B: this.heldKeys.has('KeyB') || this.peHoldB,
      };
      if ((key === 'B' || key === 'C') && this.abilities.checkSpiritBCTrigger(local, key, heldMask)) {
        comboMode = 'spirit_bc_dragon';
      } else if ((key === 'V' || key === 'C') && this.abilities.checkSpiritVCTrigger(local, key, heldMask)) {
        comboMode = 'spirit_vc_oni';
      }
    } else if (
      !comboMode &&
      local.element === 'void' &&
      (key === 'Z' || key === 'X' || key === 'C' || key === 'V' || key === 'B' || key === 'F')
    ) {
      this.abilities.noteVoidChordKeyPress(local, key);
      const heldMask = {
        Z: this.heldKeys.has('KeyZ') || this.peHoldZ,
        X: this.heldKeys.has('KeyX') || this.peHoldX,
        C: this.heldKeys.has('KeyC') || this.peHoldC,
        V: this.heldKeys.has('KeyV') || this.peHoldV,
        B: this.heldKeys.has('KeyB') || this.peHoldB,
        F: this.heldKeys.has('KeyF') || this.peHoldF,
      };
      if (
        (key === 'X' || key === 'C' || key === 'V' || key === 'B') &&
        this.abilities.checkVoidDomainTrigger(local, key, heldMask)
      ) {
        comboMode = 'void_domain_cast';
      } else if (
        (key === 'C' || key === 'V' || key === 'B' || key === 'F') &&
        this.abilities.checkVoidCVBFTrigger(local, key, heldMask)
      ) {
        comboMode = 'void_cvbf_cast';
      } else if (
        (key === 'Z' || key === 'X' || key === 'F') &&
        this.abilities.checkVoidZXFTrigger(local, key, heldMask)
      ) {
        comboMode = 'void_zxf_rct';
      } else if ((key === 'Z' || key === 'C') && this.abilities.checkVoidZCTrigger(local, key, heldMask)) {
        comboMode = 'void_zc_combo';
      } else if ((key === 'C' || key === 'F') && this.abilities.checkVoidCFTrigger(local, key, heldMask)) {
        comboMode = 'void_cf_sweep';
      } else if ((key === 'C' || key === 'X') && this.abilities.checkVoidCXTrigger(local, key, heldMask)) {
        comboMode = 'void_cx_orb';
      } else if ((key === 'V' || key === 'F') && this.abilities.checkVoidVFTrigger(local, key, heldMask)) {
        comboMode = 'void_vf_backflip';
      } else if ((key === 'V' || key === 'X') && this.abilities.checkVoidVXTrigger(local, key, heldMask)) {
        comboMode = 'void_vx_beam';
      } else if ((key === 'X' || key === 'F') && this.abilities.checkVoidXFTrigger(local, key, heldMask)) {
        comboMode = 'void_xf_flight';
      }
    }
    if (comboMode === 'void_vx_beam' && local.element === 'void') {
      this.computeVoidMouseAim3D(local, _aimDir, _targetPt);
    }
    const prevStep = local.comboStep;
    const fired = this.abilities.tryCast(
      local,
      key,
      _aimDir,
      _targetPt,
      this.fighters,
      undefined,
      comboMode
    );
    if (fired && this.isLanMode()) {
      this.lan.sendSkill({
        key,
        comboStep: key === 'BASIC' ? (prevStep % 4) + 1 : undefined,
        comboMode,
        aimDir: [_aimDir.x, _aimDir.y, _aimDir.z],
        targetPoint: [_targetPt.x, _targetPt.y, _targetPt.z],
        pos: [local.position.x, local.position.y, local.position.z],
        yaw: local.yaw,
      });
    }
  }

  private handleP2SkillTrigger(
    key: SkillKey,
    forcedComboMode?:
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
      | 'void_zc_combo'
  ) {
    if (this.phase !== 'playing') return;
    this.computeAimFor(this.p2, this.p1, _p2Aim, _p2Target, key);
    let comboMode:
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
      | 'void_zc_combo'
      | undefined = forcedComboMode;
    if (this.p2.element === 'water') {
      const heldMask = this.getP2WaterHeldMask();
      if (
        !comboMode &&
        (key === 'Z' || key === 'C' || key === 'V' || key === 'B') &&
        this.abilities.checkWaterXZCVBTrigger(this.p2, key, heldMask)
      ) {
        comboMode = 'water_xzcvb_phoenix';
      } else if (
        !comboMode &&
        (key === 'Z' || key === 'V' || key === 'B' || key === 'F') &&
        this.abilities.checkWaterZVBFTrigger(this.p2, key, heldMask)
      ) {
        comboMode = 'water_zvbf_castle';
      } else if (
        !comboMode &&
        (key === 'X' || key === 'F') &&
        this.abilities.checkWaterXFShieldTrigger(this.p2, key, heldMask)
      ) {
        comboMode = 'water_xf_front_shields';
      } else if (!comboMode && (key === 'Z' || key === 'V')) {
        const otherKey: 'Z' | 'V' = key === 'Z' ? 'V' : 'Z';
        if (this.abilities.hasPendingWaterCast(this.p2, otherKey)) {
          comboMode = 'zv_barrage';
        }
      }
      if (
        !comboMode &&
        (key === 'Z' || key === 'C') &&
        this.abilities.checkWaterZCClonesTrigger(this.p2, key, heldMask)
      ) {
        comboMode = 'water_zc_clones';
      }
    } else if (!comboMode && this.p2.element === 'fire' && (key === 'Z' || key === 'C')) {
      const otherKey: 'Z' | 'C' = key === 'Z' ? 'C' : 'Z';
      if (this.abilities.hasPendingFireCast(this.p2, otherKey)) {
        comboMode = 'fire_zc_barrage';
      }
    } else if (!comboMode && this.p2.element === 'lightning' && (key === 'Z' || key === 'X' || key === 'F')) {
      const heldMask = {
        Z: this.heldKeys.has('Digit1') || this.heldKeys.has('Numpad1'),
        X: this.heldKeys.has('Digit2') || this.heldKeys.has('Numpad2'),
        F: this.heldKeys.has('Digit6') || this.heldKeys.has('Numpad6'),
      };
      if ((key === 'Z' || key === 'F') && this.abilities.checkLightningZFTrigger(this.p2, key, heldMask)) {
        comboMode = 'lightning_zf_throw';
      } else if ((key === 'X' || key === 'F') && this.abilities.checkLightningXFTrigger(this.p2, key, heldMask)) {
        comboMode = 'lightning_xf_glide';
      }
    } else if (!comboMode && this.p2.element === 'wood' && (key === 'C' || key === 'B')) {
      const heldMask = {
        C: this.heldKeys.has('Digit3') || this.heldKeys.has('Numpad3'),
        B: this.heldKeys.has('Digit5') || this.heldKeys.has('Numpad5'),
      };
      if (this.abilities.checkWoodCBTrigger(this.p2, key, heldMask)) {
        comboMode = 'wood_cb_buddha';
      }
    } else if (!comboMode && this.p2.element === 'spirit' && (key === 'V' || key === 'C' || key === 'B')) {
      const heldMask = {
        V: this.heldKeys.has('Digit4') || this.heldKeys.has('Numpad4'),
        C: this.heldKeys.has('Digit3') || this.heldKeys.has('Numpad3'),
        B: this.heldKeys.has('Digit5') || this.heldKeys.has('Numpad5'),
      };
      if ((key === 'B' || key === 'C') && this.abilities.checkSpiritBCTrigger(this.p2, key, heldMask)) {
        comboMode = 'spirit_bc_dragon';
      } else if ((key === 'V' || key === 'C') && this.abilities.checkSpiritVCTrigger(this.p2, key, heldMask)) {
        comboMode = 'spirit_vc_oni';
      }
    } else if (
      !comboMode &&
      this.p2.element === 'void' &&
      (key === 'Z' || key === 'X' || key === 'C' || key === 'V' || key === 'B' || key === 'F')
    ) {
      this.abilities.noteVoidChordKeyPress(this.p2, key);
      const heldMask = {
        Z: this.heldKeys.has('Digit1') || this.heldKeys.has('Numpad1'),
        X: this.heldKeys.has('Digit2') || this.heldKeys.has('Numpad2'),
        C: this.heldKeys.has('Digit3') || this.heldKeys.has('Numpad3'),
        V: this.heldKeys.has('Digit4') || this.heldKeys.has('Numpad4'),
        B: this.heldKeys.has('Digit5') || this.heldKeys.has('Numpad5'),
        F: this.heldKeys.has('Digit6') || this.heldKeys.has('Numpad6'),
      };
      if (
        (key === 'X' || key === 'C' || key === 'V' || key === 'B') &&
        this.abilities.checkVoidDomainTrigger(this.p2, key, heldMask)
      ) {
        comboMode = 'void_domain_cast';
      } else if (
        (key === 'C' || key === 'V' || key === 'B' || key === 'F') &&
        this.abilities.checkVoidCVBFTrigger(this.p2, key, heldMask)
      ) {
        comboMode = 'void_cvbf_cast';
      } else if (
        (key === 'Z' || key === 'X' || key === 'F') &&
        this.abilities.checkVoidZXFTrigger(this.p2, key, heldMask)
      ) {
        comboMode = 'void_zxf_rct';
      } else if ((key === 'Z' || key === 'C') && this.abilities.checkVoidZCTrigger(this.p2, key, heldMask)) {
        comboMode = 'void_zc_combo';
      } else if ((key === 'C' || key === 'F') && this.abilities.checkVoidCFTrigger(this.p2, key, heldMask)) {
        comboMode = 'void_cf_sweep';
      } else if ((key === 'C' || key === 'X') && this.abilities.checkVoidCXTrigger(this.p2, key, heldMask)) {
        comboMode = 'void_cx_orb';
      } else if ((key === 'V' || key === 'F') && this.abilities.checkVoidVFTrigger(this.p2, key, heldMask)) {
        comboMode = 'void_vf_backflip';
      } else if ((key === 'V' || key === 'X') && this.abilities.checkVoidVXTrigger(this.p2, key, heldMask)) {
        comboMode = 'void_vx_beam';
      } else if ((key === 'X' || key === 'F') && this.abilities.checkVoidXFTrigger(this.p2, key, heldMask)) {
        comboMode = 'void_xf_flight';
      }
    }
    this.abilities.tryCast(this.p2, key, _p2Aim, _p2Target, this.fighters, undefined, comboMode);
  }

  private handleAbilityImpact(req: DamageImpactRequest): boolean {
    if (!this.isLanMode()) return false;
    if (req.target.isTemporarySummon) {
      return false;
    }
    const local = this.getLocalFighter();
    const resolvedOwner = this.abilities.getSummonOwnerId(req.sourceId);
    const shouldSend =
      resolvedOwner === local.fighterId ||
      (this.isLanBossHost() && resolvedOwner === 'boss');
    if (shouldSend) {
      const targetSlot =
        req.target.fighterId === 'boss'
          ? 'boss'
          : (req.target.fighterId as PlayerSlotId);
      this.lan.sendDamage({
        targetSlot,
        sourceSlot: req.sourceId === 'boss' ? 'boss' : local.fighterId as PlayerSlotId,
        amount: req.amount,
        element: req.element,
        isHeavy: req.isHeavy,
        hitDir: req.hitDir ? [req.hitDir.x, req.hitDir.y, req.hitDir.z] : undefined,
        freezeDuration: req.freezeDuration,
        stunDuration: req.stunDuration,
        trappedDuration: req.trappedDuration,
        slowFactor: req.slowFactor,
        slowDuration: req.slowDuration,
        burnDps: req.burnDps,
        burnDuration: req.burnDuration,
        frostDps: req.frostDps,
        frostDuration: req.frostDuration,
        piercesAllDefense: req.piercesAllDefense,
        knockback: req.knockback,
        popupText: req.popupText,
      });
    }
    return true;
  }

  private applyRemoteState(payload: RemoteStatePayload) {
    if (!this.isLanMode() || this.phase !== 'playing') return;
    if (payload.slot === this.lanSlot) return;
    const remote = this.lanFighters.get(payload.slot);
    if (!remote) return;

    let interp = this.remoteInterp.get(payload.slot);
    if (!interp) {
      interp = {
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        yaw: payload.yaw,
        hasState: true,
        wasSpinning: false,
        windBHold: false,
        windBSteer: new THREE.Vector3(),
        fireVHold: false,
        fireVAim: new THREE.Vector3(0, 0, -1),
        lightningCHold: false,
        lightningCAim: new THREE.Vector3(0, 0, -1),
        lightningVHold: false,
        lightningVAim: new THREE.Vector3(0, 0, -1),
        voidCXActive: false,
        voidCXSteer: new THREE.Vector3(0, 0, -1),
      };
      this.remoteInterp.set(payload.slot, interp);
    }
    interp.pos.set(payload.pos[0], payload.pos[1], payload.pos[2]);
    interp.vel.set(payload.vel[0], payload.vel[1], payload.vel[2]);
    interp.yaw = payload.yaw;
    interp.hasState = true;
    interp.windBHold = Boolean(payload.windBHold);
    if (payload.windBSteer) {
      interp.windBSteer.set(payload.windBSteer[0], payload.windBSteer[1], payload.windBSteer[2]);
    }
    interp.fireVHold = Boolean(payload.fireVHold);
    if (payload.fireVAim) {
      interp.fireVAim.set(payload.fireVAim[0], payload.fireVAim[1], payload.fireVAim[2]);
    }
    interp.lightningCHold = Boolean(payload.lightningCHold);
    if (payload.lightningCAim) {
      interp.lightningCAim.set(payload.lightningCAim[0], payload.lightningCAim[1], payload.lightningCAim[2]);
    }
    interp.lightningVHold = Boolean(payload.lightningVHold);
    if (payload.lightningVAim) {
      interp.lightningVAim.set(payload.lightningVAim[0], payload.lightningVAim[1], payload.lightningVAim[2]);
    }
    interp.voidCXActive = Boolean(payload.voidCXActive);
    if (payload.voidCXSteer) {
      interp.voidCXSteer.set(payload.voidCXSteer[0], payload.voidCXSteer[1], payload.voidCXSteer[2]);
    }

    if (remote.element === 'lightning') {
      remote.lightningXCloakRemaining = payload.lightningXCloak ? 0.45 : 0;
    }
    if (remote.element === 'wind') {
      if (payload.isFlying && !remote.isFlying) {
        remote.windFlightRemaining = 10.0;
      } else if (!payload.isFlying) {
        remote.windFlightRemaining = 0;
      }
    }
    if (remote.element === 'wood') {
      if (payload.isFlying && !remote.isFlying) {
        remote.woodFlightRemaining = 10.0;
      } else if (!payload.isFlying) {
        remote.woodFlightRemaining = 0;
      }
      remote.woodDragonRiding = Boolean(payload.isFlying);
    }
    if (remote.element === 'spirit') {
      if (payload.isFlying && !remote.isFlying) {
        remote.spiritFlightRemaining = 10.0;
      } else if (!payload.isFlying) {
        remote.spiritFlightRemaining = 0;
      }
    }
    if (remote.element === 'hydro') {
      if (payload.isFlying && !remote.isFlying) {
        remote.hydroFlightRemaining = 10.0;
      } else if (!payload.isFlying) {
        remote.hydroFlightRemaining = 0;
      }
    }
    if (remote.element === 'void') {
      if (payload.isFlying && !remote.isFlying) {
        remote.voidFlightRemaining = 10.0;
      } else if (!payload.isFlying) {
        remote.voidFlightRemaining = 0;
      }
    }
    remote.isFlying = payload.isFlying;
    remote.isSkating = payload.isSkating;
    remote.isChargingArmor = payload.isChargingArmor;
    remote.isBlocking = Boolean(payload.isBlocking);
    if (payload.pos[1] > 0.12 && !payload.isFlying && !payload.isSkating && !payload.jumpSpinActive) {
      remote.jumpCount = 1;
    } else if (payload.pos[1] <= 0.06) {
      remote.jumpCount = 0;
    }
    if (payload.jumpSpinActive && !interp.wasSpinning) {
      remote.triggerDoubleJumpSpin();
    }
    interp.wasSpinning = payload.jumpSpinActive;
  }

  private applyRemoteSkill(payload: RemoteSkillPayload) {
    if (!this.isLanMode() || this.phase !== 'playing') return;
    if (payload.slot === this.lanSlot) return;
    const remote = this.lanFighters.get(payload.slot);
    if (!remote) return;

    remote.position.set(payload.pos[0], payload.pos[1], payload.pos[2]);
    remote.yaw = payload.yaw;
    _aimDir.set(payload.aimDir[0], payload.aimDir[1], payload.aimDir[2]).normalize();
    _targetPt.set(payload.targetPoint[0], payload.targetPoint[1], payload.targetPoint[2]);

    const interp = this.remoteInterp.get(payload.slot);
    if (interp) {
      interp.pos.copy(remote.position);
      interp.yaw = payload.yaw;
      if (remote.element === 'fire' && payload.key === 'V') {
        interp.fireVHold = true;
        interp.fireVAim.copy(_aimDir);
      } else if (remote.element === 'lightning' && payload.key === 'C') {
        interp.lightningCHold = true;
        interp.lightningCAim.copy(_aimDir);
      } else if (remote.element === 'lightning' && payload.key === 'V') {
        interp.lightningVHold = true;
        interp.lightningVAim.copy(_aimDir);
      }
    }

    if (remote.element === 'water') {
      this.abilities.noteWaterChordKeyPress(remote, payload.key);
      if (payload.comboMode === 'water_xzcvb_phoenix') {
        remote.cooldowns.Z = 0;
        remote.cooldowns.C = 0;
        remote.cooldowns.V = 0;
        remote.cooldowns.B = 0;
      } else if (payload.comboMode === 'water_zvbf_castle') {
        remote.cooldowns.Z = 0;
        remote.cooldowns.V = 0;
        remote.cooldowns.B = 0;
        remote.cooldowns.F = 0;
      } else if (payload.comboMode === 'water_zc_clones') {
        remote.cooldowns.Z = 0;
        remote.cooldowns.C = 0;
      } else if (payload.comboMode === 'water_xf_front_shields') {
        remote.cooldowns.X = 0;
        remote.cooldowns.F = 0;
      }
    } else if (remote.element === 'lightning') {
      this.abilities.noteLightningChordKeyPress(remote, payload.key);
      if (payload.comboMode === 'lightning_zf_throw') {
        remote.cooldowns.Z = 0;
        remote.cooldowns.F = 0;
      } else if (payload.comboMode === 'lightning_xf_glide') {
        remote.cooldowns.X = 0;
        remote.cooldowns.F = 0;
      }
    } else if (remote.element === 'wood') {
      this.abilities.noteWoodChordKeyPress(remote, payload.key);
      if (payload.comboMode === 'wood_cb_buddha') {
        remote.cooldowns.C = 0;
        remote.cooldowns.B = 0;
      }
    } else if (remote.element === 'spirit') {
      this.abilities.noteSpiritChordKeyPress(remote, payload.key);
      if (payload.comboMode === 'spirit_vc_oni') {
        remote.cooldowns.V = 0;
        remote.cooldowns.C = 0;
      } else if (payload.comboMode === 'spirit_bc_dragon') {
        remote.cooldowns.B = 0;
        remote.cooldowns.C = 0;
      }
    } else if (remote.element === 'void') {
      this.abilities.noteVoidChordKeyPress(remote, payload.key);
      if (payload.comboMode === 'void_xf_flight') {
        remote.cooldowns.X = 0;
        remote.cooldowns.F = 0;
      } else if (payload.comboMode === 'void_cf_sweep') {
        remote.cooldowns.C = 0;
        remote.cooldowns.F = 0;
      } else if (payload.comboMode === 'void_cx_orb') {
        remote.cooldowns.C = 0;
        remote.cooldowns.X = 0;
      } else if (payload.comboMode === 'void_vf_backflip') {
        remote.cooldowns.V = 0;
        remote.cooldowns.F = 0;
      } else if (payload.comboMode === 'void_vx_beam') {
        remote.cooldowns.V = 0;
        remote.cooldowns.X = 0;
      } else if (payload.comboMode === 'void_domain_cast') {
        remote.cooldowns.X = 0;
        remote.cooldowns.C = 0;
        remote.cooldowns.V = 0;
        remote.cooldowns.B = 0;
      } else if (payload.comboMode === 'void_cvbf_cast') {
        remote.cooldowns.C = 0;
        remote.cooldowns.V = 0;
        remote.cooldowns.B = 0;
        remote.cooldowns.F = 0;
      } else if (payload.comboMode === 'void_zxf_rct') {
        remote.cooldowns.Z = 0;
        remote.cooldowns.X = 0;
        remote.cooldowns.F = 0;
      } else if (payload.comboMode === 'void_zc_combo') {
        remote.cooldowns.Z = 0;
        remote.cooldowns.C = 0;
      }
    }

    this.abilities.tryCast(
      remote,
      payload.key,
      _aimDir,
      _targetPt,
      this.fighters,
      payload.comboStep,
      payload.comboMode
    );
  }

  private applyBossState(payload: BossStatePayload) {
    if (!this.isLanBossCoop() || this.isLanBossHost() || this.phase !== 'playing') return;
    if (!(this.p2 instanceof SacredBeastRig)) return;
    const boss = this.p2;

    this.bossRemotePos.set(payload.pos[0], payload.pos[1], payload.pos[2]);
    this.bossRemoteVel.set(payload.vel[0], payload.vel[1], payload.vel[2]);
    this.bossRemoteYaw = payload.yaw;
    this.bossRemoteHasState = true;

    boss.maxHp = payload.maxHp;
    boss.hp = payload.hp;
    boss.isDefending = payload.isDefending;
    boss.defendReduction = payload.defendReduction;
    boss.revivedOnce = payload.revivedOnce;
    if (payload.bossPhase > boss.bossPhase) {
      boss.bossPhase = payload.bossPhase;
      boss.onBossPhaseChange?.(payload.bossPhase);
    }
    if (payload.telegraphLabel) {
      if (boss.telegraphLabel !== payload.telegraphLabel || boss.telegraphTimer <= 0) {
        const tp = new THREE.Vector3(
          payload.telegraphTarget[0],
          payload.telegraphTarget[1],
          payload.telegraphTarget[2]
        );
        boss.startTelegraph(payload.telegraphLabel, 1.0, tp);
      }
      boss.telegraphDuration = 1.0;
      boss.telegraphTimer = Math.max(0.05, 1.0 - payload.telegraphProgress);
    } else if (boss.telegraphTimer > 0) {
      boss.clearTelegraph();
    }
  }

  private applyRemoteBossSkill(payload: BossSkillPayload) {
    if (!this.isLanBossCoop() || this.isLanBossHost() || this.phase !== 'playing') return;
    if (!(this.p2 instanceof SacredBeastRig)) return;
    this.beastCombat.executeRemoteBossSkill(this.p2, this.fighters, payload);
  }

  private applyBossRevived(payload: BossRevivedPayload) {
    if (!this.isLanBossCoop() || !(this.p2 instanceof SacredBeastRig)) return;
    const boss = this.p2;
    boss.revivedOnce = true;
    boss.maxHp = payload.bossMaxHp;
    boss.hp = payload.bossHp;
    boss.frozenRemaining = 0;
    boss.stunRemaining = 0;
    boss.knockbackRemaining = 0;
    boss.burnEffect = null;
    boss.triggerBeastAnim('revive', 0.9);
    this.beastCombat.triggerChuTuocNirvanaExplosion(boss);
  }

  private applyBossHealed(payload: BossHealedPayload) {
    if (!this.isLanBossCoop() || !(this.p2 instanceof SacredBeastRig)) return;
    const boss = this.p2;
    boss.maxHp = payload.bossMaxHp;
    boss.hp = payload.bossHp;
    if (!this.isLanBossHost()) {
      this.hud.spawnPopup({
        worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.3, 0)),
        text: `+${payload.amount} HP`,
        color: '#4ade80',
        scale: 1.35,
      });
    }
  }

  private applyCombatRegen(payload: CombatRegenPayload) {
    if (!this.isLanMode()) return;
    for (const u of payload.updates) {
      const f = this.lanFighters.get(u.slot);
      if (f && f.hp > 0) {
        f.hp = u.hp;
      }
    }
  }

  private applyServerCombat(payload: RemoteDamageAppliedPayload) {
    if (!this.isLanMode()) return;
    const target =
      payload.targetSlot === 'boss'
        ? this.p2
        : this.lanFighters.get(payload.targetSlot);
    if (!target) return;

    const hitDir = payload.hitDir
      ? new THREE.Vector3(payload.hitDir[0], payload.hitDir[1], payload.hitDir[2])
      : undefined;

    this.abilities.executeImpactLocally({
      target,
      sourceId: payload.sourceSlot,
      amount: payload.amount,
      element: payload.element,
      isHeavy: payload.isHeavy,
      hitDir,
      freezeDuration: payload.freezeDuration,
      stunDuration: payload.stunDuration,
      trappedDuration: payload.trappedDuration,
      slowFactor: payload.slowFactor,
      slowDuration: payload.slowDuration,
      burnDps: payload.burnDps,
      burnDuration: payload.burnDuration,
      frostDps: payload.frostDps,
      frostDuration: payload.frostDuration,
      piercesAllDefense: payload.piercesAllDefense,
      knockback: payload.knockback,
      popupText: payload.popupText,
    });

    if (payload.element === 'water' && payload.isHeavy && payload.amount === 10) {
      target.velocity.y = 7.0;
    } else if (payload.element === 'water' && payload.amount === 20) {
      target.velocity.y = 7.2;
    }

    target.hp = payload.hp;
    if (payload.maxHp) target.maxHp = payload.maxHp;
  }

  private handleLanMatchEnded(data: LanMatchEndedData) {
    if (!this.isLanMode()) return;
    this.phase = 'ended';
    this.setShiftLock(false);
    this.setTargetLock(false);

    const participants = data.players.map((p) => {
      const rig = this.lanFighters.get(p.slot);
      return {
        name: rig?.displayName ?? p.slot.toUpperCase(),
        element: p.element,
        damageDealt: Math.max(p.damageDealt, rig?.totalDamageDealt ?? 0),
        hp: p.hp,
        maxHp: p.maxHp,
      };
    });

    if (this.isLanBossCoop() && this.p2 instanceof SacredBeastRig) {
      const boss = this.p2;
      const bossDmg = Math.max(data.bossDamageDealt ?? 0, boss.totalDamageDealt);
      participants.push({
        name: boss.beastDef.name,
        element: boss.element,
        damageDealt: bossDmg,
        hp: Math.max(0, Math.ceil(boss.hp)),
        maxHp: boss.maxHp,
      });

      const won = data.winnerSlot === 'players';
      this.sound.playVictory(won);
      const topPlayer = [...participants]
        .filter((pt) => pt.name !== boss.beastDef.name)
        .sort((a, b) => b.damageDealt - a.damageDealt)[0];

      const summary: MatchEndSummary = {
        won,
        title: won ? 'CHIẾN THẮNG THẦN THÚ!' : 'THẤT BẠI!',
        subtitle: won
          ? `Đội ${data.players.length} người chơi đã hạ gục ${boss.beastDef.name}!`
          : `Toàn đội đã bị ${boss.beastDef.name} đánh bại.`,
        winnerName: won ? (topPlayer?.name ?? 'Đội Chiến Thắng') : boss.beastDef.name,
        winnerElement: won ? (topPlayer?.element ?? this.getLocalFighter().element) : boss.element,
        winnerDamageDealt: won
          ? (topPlayer?.damageDealt ?? 0)
          : bossDmg,
        loserName: won ? boss.beastDef.name : (topPlayer?.name ?? 'Đội Người Chơi'),
        loserElement: won ? boss.element : (topPlayer?.element ?? this.getLocalFighter().element),
        loserDamageDealt: won ? bossDmg : (topPlayer?.damageDealt ?? 0),
        participants,
        showPlayAgain: this.lanSlot === this.lanHostSlot,
      };
      this.hud.setPhase('ended', summary.title, summary.subtitle, false, summary);
      return;
    }

    const won = data.winnerSlot === this.lanSlot;
    this.sound.playVictory(won);
    const winSlot = data.winnerSlot as PlayerSlotId;
    const winnerP = data.players.find((p) => p.slot === winSlot) ?? data.players[0];
    const winnerRig = this.lanFighters.get(winSlot);
    const winnerDmg = Math.max(winnerP?.damageDealt ?? 0, winnerRig?.totalDamageDealt ?? 0);
    const localP = data.players.find((p) => p.slot === this.lanSlot);
    const localRig = this.getLocalFighter();
    const runnerUp = [...participants]
      .filter((pt) => pt.name !== (winnerRig?.displayName ?? winSlot.toUpperCase()))
      .sort((a, b) => b.damageDealt - a.damageDealt)[0];

    const summary: MatchEndSummary = {
      won,
      title: won ? 'CHIẾN THẮNG!' : 'THẤT BẠI!',
      subtitle: won
        ? 'Bạn là người sống sót cuối cùng trên đấu trường Online!'
        : `${winnerRig?.displayName ?? winSlot.toUpperCase()} (${ELEMENT_CONFIGS[winnerP.element].name}) đã giành chiến thắng.`,
      winnerName: winnerRig?.displayName ?? winSlot.toUpperCase(),
      winnerElement: winnerP.element,
      winnerDamageDealt: winnerDmg,
      loserName: won ? runnerUp?.name : localRig.displayName,
      loserElement: won ? runnerUp?.element : localRig.element,
      loserDamageDealt: won
        ? runnerUp?.damageDealt
        : Math.max(localP?.damageDealt ?? 0, localRig.totalDamageDealt),
      participants,
      showPlayAgain: this.lanSlot === this.lanHostSlot,
    };
    this.hud.setPhase('ended', summary.title, summary.subtitle, false, summary);
  }

  public update() {
    const rawDt = xb.getDeltaTime();
    const dt = Math.min(rawDt, 0.05);
    if (dt <= 0) return;

    const camera = xb.core.camera;

    if (this.phase === 'lobby') {
      this.lobbyAngle += dt * 0.25;
      this.p1.updateFighter(dt, this.particles, () => {});
      this.arena.updateBeastEnvironment(dt, this.particles);
      this.particles.update(dt);

      const camR = this.selection.theme === 'sky_sanctum' ? 4.5 : 5.4;
      const anchorX = this.p1.position.x;
      const anchorZ = this.p1.position.z;
      _camGoal.set(
        anchorX + Math.sin(this.lobbyAngle) * camR,
        2.25,
        anchorZ + Math.cos(this.lobbyAngle) * camR
      );
      if (this.selection.mode === 'siege' && _camGoal.z > SIEGE_GATE_Z - 0.5) {
        _camGoal.z = SIEGE_GATE_Z - 0.5;
      }
      camera.position.lerp(_camGoal, 1 - Math.exp(-5 * dt));
      camera.lookAt(anchorX, 1.15, anchorZ);
      return;
    }

    if (this.phase === 'paused' || this.phase === 'ended') {
      this.hud.updatePopups(dt, camera);
      return;
    }

    // Hitstop freeze-frame on heavy C/V/B impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt, camera);
      this.hud.updatePopups(dt, camera);
      return;
    }

    const localFighter = this.getLocalFighter();
    const remoteFighter = this.getRemoteFighter();

    // Update Target Lock validation & 3D ground ring indicator
    if (this.targetLock) {
      if (
        !this.lockedTarget ||
        this.lockedTarget.hp <= 0 ||
        !this.abilities.canHarm(localFighter.fighterId, this.lockedTarget)
      ) {
        const nextTarget = this.pickClosestHostile(localFighter);
        if (nextTarget && nextTarget.hp > 0) {
          this.lockedTarget = nextTarget;
          const name =
            nextTarget instanceof SacredBeastRig ? nextTarget.beastDef.name : nextTarget.displayName;
          this.hud?.setTargetLock(true, name);
        } else {
          this.setTargetLock(false);
        }
      }
      if (this.targetLock && this.lockedTarget && this.targetLockRing) {
        const tgt = this.lockedTarget;
        this.targetLockRing.visible = true;
        this.targetLockRing.position.set(tgt.position.x, tgt.position.y + 0.08, tgt.position.z);
        const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.1;
        const baseScale = tgt instanceof SacredBeastRig ? 1.85 : 1.0;
        this.targetLockRing.scale.setScalar(baseScale * pulse);
      } else if (this.targetLockRing) {
        this.targetLockRing.visible = false;
      }
    } else if (this.targetLockRing && this.targetLockRing.visible) {
      this.targetLockRing.visible = false;
    }

    // 1. Update Local Player movement & hold-F / hold-Fire-V skill (skip if dead)
    if (localFighter.hp > 0) {
      this.updateLocalPlayerInput(localFighter, dt);
    } else if (localFighter.element === 'fire') {
      this.abilities.updateFireVBreath(localFighter, false, this.localFireVAim, this.fighters, dt);
    } else if (localFighter.element === 'lightning') {
      this.abilities.updateLightningCBarrage(localFighter, false, this.localLightningCAim, this.fighters, dt);
      this.abilities.updateLightningVBeam(localFighter, false, this.localLightningVAim, this.fighters, dt);
    }

    // 2. Update Opponents / Teammates / Sacred Beast Boss / LAN Remote Players
    if (this.isLanMode()) {
      for (const [slot, remote] of this.lanFighters.entries()) {
        if (slot === this.lanSlot) continue;
        const interp = this.remoteInterp.get(slot);
        if (interp) {
          this.updateLanRemoteInterpolation(remote, interp, dt);
          if (remote.element === 'wind') {
            this.abilities.updateWindBControl(remote, interp.windBHold, interp.windBSteer, dt);
          } else if (remote.element === 'fire') {
            this.abilities.updateFireVBreath(remote, interp.fireVHold, interp.fireVAim, this.fighters, dt);
          } else if (remote.element === 'lightning') {
            this.abilities.updateLightningCBarrage(
              remote,
              interp.lightningCHold,
              interp.lightningCAim,
              this.fighters,
              dt
            );
            this.abilities.updateLightningVBeam(
              remote,
              interp.lightningVHold,
              interp.lightningVAim,
              this.fighters,
              dt
            );
          } else if (remote.element === 'void' && interp.voidCXActive) {
            this.abilities.updateVoidCXSteer(remote, interp.voidCXSteer);
          }
        }
      }

      if (this.isLanBossCoop() && this.p2 instanceof SacredBeastRig) {
        const boss = this.p2;
        if (this.isLanBossHost()) {
          const bossTarget = this.beastCombat.pickClosestAliveTarget(
            boss.position,
            this.fighters,
            localFighter
          );
          this.beastCombat.update(boss, bossTarget, this.fighters, dt);
          this.bossSendTimer += dt;
          if (this.bossSendTimer >= 0.045) {
            this.bossSendTimer = 0;
            const teleProg =
              boss.telegraphDuration > 0 && boss.telegraphTimer > 0
                ? Math.min(1, Math.max(0, 1 - boss.telegraphTimer / boss.telegraphDuration))
                : 0;
            this.lan.sendBossState({
              pos: [boss.position.x, boss.position.y, boss.position.z],
              vel: [boss.velocity.x, boss.velocity.y, boss.velocity.z],
              yaw: boss.yaw,
              hp: boss.hp,
              maxHp: boss.maxHp,
              bossPhase: boss.bossPhase,
              isDefending: boss.isDefending,
              defendReduction: boss.defendReduction,
              revivedOnce: boss.revivedOnce,
              telegraphLabel: boss.telegraphTimer > 0 ? boss.telegraphLabel : '',
              telegraphProgress: teleProg,
              telegraphTarget: [bossTarget.position.x, bossTarget.position.y, bossTarget.position.z],
            });
          }
        } else {
          if (this.bossRemoteHasState) {
            const k = 1 - Math.exp(-15 * dt);
            boss.position.lerp(this.bossRemotePos, k);
            boss.velocity.lerp(this.bossRemoteVel, k);
            boss.yaw = lerpAngle(boss.yaw, this.bossRemoteYaw, k);
          }
          this.beastCombat.updateRemoteVisuals(boss, this.fighters, dt);
        }
      }

      this.lanSendTimer += dt;
      if (this.lanSendTimer >= 0.04) {
        this.lanSendTimer = 0;
        if (localFighter.isControllingWindB) {
          if (this.platformMode === 'pe') {
            _steerPt.copy(this.peWindSteerPos);
          } else {
            this.computeMouseSteerPoint(_steerPt);
          }
        }
        this.lan.sendState({
          pos: [localFighter.position.x, localFighter.position.y, localFighter.position.z],
          vel: [localFighter.velocity.x, localFighter.velocity.y, localFighter.velocity.z],
          yaw: localFighter.yaw,
          animState: localFighter.animState,
          isFlying: localFighter.isFlying,
          isSkating: localFighter.isSkating,
          isChargingArmor: localFighter.isChargingArmor,
          isBlocking: localFighter.isBlocking,
          jumpSpinActive: localFighter.jumpSpinTimer > 0,
          element: localFighter.element,
          windBHold: localFighter.isControllingWindB,
          windBSteer: localFighter.isControllingWindB
            ? [_steerPt.x, _steerPt.y, _steerPt.z]
            : undefined,
          fireVHold: localFighter.isChannelingFireV,
          fireVAim: localFighter.isChannelingFireV
            ? [this.localFireVAim.x, this.localFireVAim.y, this.localFireVAim.z]
            : undefined,
          lightningXCloak: localFighter.lightningXCloakRemaining > 0,
          lightningCHold: localFighter.isChannelingLightningC,
          lightningCAim: localFighter.isChannelingLightningC
            ? [this.localLightningCAim.x, this.localLightningCAim.y, this.localLightningCAim.z]
            : undefined,
          lightningVHold: localFighter.isChannelingLightningV,
          lightningVAim: localFighter.isChannelingLightningV
            ? [this.localLightningVAim.x, this.localLightningVAim.y, this.localLightningVAim.z]
            : undefined,
          voidCXActive: localFighter.isControllingVoidCX,
          voidCXSteer: localFighter.isControllingVoidCX
            ? [this.localVoidCXSteer.x, this.localVoidCXSteer.y, this.localVoidCXSteer.z]
            : undefined,
        });
      }
    } else if (this.isLocal2P()) {
      this.updatePlayer2LocalInput(dt);
    } else {
      if (this.p2 instanceof SacredBeastRig && this.p2.hp > 0) {
        const bossTarget = this.beastCombat.pickClosestAliveTarget(
          this.p2.position,
          this.fighters,
          this.p1
        );
        this.beastCombat.update(this.p2, bossTarget, this.fighters, dt);
      }
      const pillarR = this.arena.getCenterPillarRadius();
      for (const bot of this.aiBots) {
        if (bot.fighter.hp <= 0) continue;
        const target = this.pickClosestHostile(bot.fighter) ?? this.p1;
        bot.controller.update(bot.fighter, target, this.fighters, this.abilities, dt);
        if (pillarR > 0 && bot.fighter.position.y < 60) {
          const bx = bot.fighter.position.x;
          const bz = bot.fighter.position.z;
          const bDist = Math.hypot(bx, bz);
          if (bDist < pillarR + bot.fighter.radius + 1.45 && bDist > 0.01) {
            const nx = bx / bDist;
            const nz = bz / bDist;
            const inward = -(bot.fighter.velocity.x * nx + bot.fighter.velocity.z * nz);
            if (inward > 0.5) {
              const tx = -nz;
              const tz = nx;
              const side = tx * (target.position.x - bx) + tz * (target.position.z - bz) >= 0 ? 1 : -1;
              bot.fighter.velocity.x += tx * side * inward * 0.9;
              bot.fighter.velocity.z += tz * side * inward * 0.9;
            }
          }
        }
      }
    }

    // 2b. Update Siege Waves, Soldier AI & Castle Gate
    if (this.siege.active) {
      const defenders = this.fighters.filter(
        (f) => !(f instanceof SiegeSoldierRig) && this.abilities.isAlly(this.p1.fighterId, f.fighterId)
      );
      const prevWave = this.siege.wave;
      this.siege.updateSiege(
        dt,
        defenders,
        this.abilities,
        camera.position,
        (soldier) => {
          this.add(soldier);
          this.bindFighterCallbacks(soldier);
          this.abilities.teamIds.set(soldier.fighterId, 'team_siege');
          this.fighters.push(soldier);
          if (this.p2.hp <= 0 || !this.fighters.includes(this.p2)) {
            this.p2 = soldier;
          }
        },
        (soldier) => {
          this.fighters = this.fighters.filter((f) => f !== soldier);
          this.remove(soldier);
          this.abilities.teamIds.delete(soldier.fighterId);
          if (this.lockedTarget === soldier) {
            this.lockedTarget = null;
          }
          if (this.p2 === soldier) {
            this.p2 = this.siege.soldiers.find((x) => x.hp > 0) ?? this.p2;
          }
        },
        (nextWave) => {
          for (const d of defenders) {
            if (d.hp <= 0 || d.isTemporarySummon) continue;
            d.hp = Math.min(d.maxHp, d.hp + 80);
            this.hud.spawnPopup({
              worldPos: d.position.clone().add(new THREE.Vector3(0, 2.4, 0)),
              text: `+80 HP (Đợt ${nextWave})`,
              color: '#4ade80',
              scale: 1.15,
            });
          }
          const diffName = PVE_DIFFICULTIES[this.selection.pveDifficulty].name;
          this.hud.setMatchBanner(
            `THỦ THÀNH — SẮP TỚI ĐỢT ${nextWave}/${this.siege.maxWaves} (${diffName})`
          );
        }
      );
      if (this.siege.wave !== prevWave) {
        const diffName = PVE_DIFFICULTIES[this.selection.pveDifficulty].name;
        this.hud.setMatchBanner(
          `THỦ THÀNH — ĐỢT ${this.siege.wave}/${this.siege.maxWaves} (${diffName})`
        );
      }
      this.arena.setSiegeGateState(
        this.siege.gateHp / Math.max(1, this.siege.gateMaxHp),
        this.siege.gateShakeTimer,
        this.siege.gateHitFlashTimer
      );
    }

    // 3. Update Fighters & Burn/Frost DoTs
    for (const f of this.fighters) {
      f.supportFloorY = this.abilities.getSupportFloorY(f);
      f.updateFighter(
        dt,
        this.particles,
        (burnDmg, sourceId) => {
          if (f.hp <= 0) return;
          if (this.isLanMode()) {
            const canSend =
              sourceId === localFighter.fighterId ||
              (this.isLanBossHost() && sourceId === 'boss');
            if (canSend) {
              this.lan.sendDamage({
                targetSlot: f.fighterId === 'boss' ? 'boss' : (f.fighterId as PlayerSlotId),
                sourceSlot: sourceId === 'boss' ? 'boss' : (localFighter.fighterId as PlayerSlotId),
                amount: burnDmg,
                element: 'fire',
                isHeavy: false,
                freezeDuration: 0,
                burnDps: 0,
                burnDuration: 0,
                knockback: 0,
              });
            }
            return;
          }
          const actual = f.applyDamage(burnDmg, sourceId, false);
          this.creditDamageDealt(sourceId, actual);
          this.sound.playBurnTick();
          this.hud.spawnPopup({
            worldPos: f.position.clone().add(new THREE.Vector3(0, 2.15, 0)),
            text: `-${actual} 🔥`,
            color: '#fb923c',
            scale: 0.9,
          });
        },
        (frostDmg, sourceId) => {
          if (f.hp <= 0) return;
          if (this.isLanMode()) {
            const canSend =
              sourceId === localFighter.fighterId ||
              (this.isLanBossHost() && sourceId === 'boss');
            if (canSend) {
              this.lan.sendDamage({
                targetSlot: f.fighterId === 'boss' ? 'boss' : (f.fighterId as PlayerSlotId),
                sourceSlot: sourceId === 'boss' ? 'boss' : (localFighter.fighterId as PlayerSlotId),
                amount: frostDmg,
                element: 'water',
                isHeavy: false,
                freezeDuration: 0,
                burnDps: 0,
                burnDuration: 0,
                knockback: 0,
              });
            }
            return;
          }
          const actual = f.applyDamage(frostDmg, sourceId, false);
          this.creditDamageDealt(sourceId, actual);
          this.sound.playFreeze();
          this.hud.spawnPopup({
            worldPos: f.position.clone().add(new THREE.Vector3(0, 2.15, 0)),
            text: `-${actual} ❄️`,
            color: '#7dd3fc',
            scale: 0.92,
          });
        }
      );
      if (
        this.siege.active &&
        !(f instanceof SiegeSoldierRig) &&
        this.abilities.isAlly(this.p1.fighterId, f.fighterId) &&
        f.position.z > SIEGE_GATE_Z + 0.35
      ) {
        f.position.z = SIEGE_GATE_Z + 0.35;
        if (f.velocity.z > 0) f.velocity.z = 0;
      }
    }

    // Fighter-to-fighter body separation (all pairs)
    for (let i = 0; i < this.fighters.length; i++) {
      const a = this.fighters[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < this.fighters.length; j++) {
        const b = this.fighters[j];
        if (b.hp <= 0) continue;
        const sep = _moveDir.subVectors(a.position, b.position);
        const flatDist = Math.hypot(sep.x, sep.z);
        const minDist = a.radius + b.radius;
        const maxSepY = a instanceof SacredBeastRig || b instanceof SacredBeastRig ? 2.5 : 1.6;
        if (
          flatDist < minDist &&
          Math.abs(a.position.y - b.position.y) < maxSepY &&
          flatDist > 0.001
        ) {
          const push = (minDist - flatDist) * 0.5;
          const nx = sep.x / flatDist;
          const nz = sep.z / flatDist;
          if (!this.isLanMode()) {
            if (!a.isDummy) {
              a.position.x += nx * push;
              a.position.z += nz * push;
            }
            if (!b.isDummy) {
              b.position.x -= nx * push;
              b.position.z -= nz * push;
            }
          } else {
            if (a === localFighter || (this.isLanBossHost() && a instanceof SacredBeastRig)) {
              a.position.x += nx * push;
              a.position.z += nz * push;
            }
            if (b === localFighter || (this.isLanBossHost() && b instanceof SacredBeastRig)) {
              b.position.x -= nx * push;
              b.position.z -= nz * push;
            }
          }
        }
      }
    }

    // Fighter-to-center-pillar collision (sky_sanctum)
    const centerPillarR = this.arena.getCenterPillarRadius();
    if (centerPillarR > 0) {
      for (const f of this.fighters) {
        if (f.hp <= 0 || f.isDummy || f.position.y >= 60) continue;
        if (
          this.isLanMode() &&
          f !== localFighter &&
          !(this.isLanBossHost() && f instanceof SacredBeastRig)
        ) {
          continue;
        }
        const minR = centerPillarR + f.radius;
        const dist = Math.hypot(f.position.x, f.position.z);
        if (dist < minR) {
          const nx = dist > 0.001 ? f.position.x / dist : 0;
          const nz = dist > 0.001 ? f.position.z / dist : 1;
          f.position.x = nx * minR;
          f.position.z = nz * minR;
          const radialVel = f.velocity.x * nx + f.velocity.z * nz;
          if (radialVel < 0) {
            f.velocity.x -= radialVel * nx;
            f.velocity.z -= radialVel * nz;
          }
        }
      }
    }

    // 4. Update Abilities, Beast Environment & Particles
    this.abilities.siegeActive = this.siege.active;
    this.abilities.isTestMode = this.selection.mode === 'test';
    this.abilities.updateAbilities(dt, this.fighters, localFighter.fighterId);
    this.arena.updateBeastEnvironment(dt, this.particles);
    this.particles.update(dt);

    // 5. Camera & HUD
    this.peCamManualCooldown = Math.max(0, this.peCamManualCooldown - dt);
    this.hud.setPeWindBHint(this.platformMode === 'pe' && localFighter.isControllingWindB);
    this.updateCamera(dt, camera);
    for (const f of this.fighters) {
      if (f instanceof SpiritOniRig) {
        f.faceOverheadBarTowardCamera(camera.position);
      }
    }
    this.hud.updatePopups(dt, camera);
    const oppFighter = this.isLanMode()
      ? remoteFighter
      : this.siege.active
        ? this.targetLock && this.lockedTarget && this.lockedTarget.hp > 0
          ? this.lockedTarget
          : (this.pickClosestHostile(localFighter) ?? this.p2)
        : this.p2;
    const p1HoldF =
      localFighter.isFlying ||
      localFighter.isSkating ||
      localFighter.isSpiralGliding ||
      localFighter.isChargingArmor ||
      localFighter.earthPillarAirborne ||
      localFighter.earthDiveActive ||
      (localFighter.element === 'lightning' && (localFighter.lightningFCharges ?? 0) > 0) ||
      (localFighter.element === 'void' && (localFighter.voidFCharges ?? 0) > 0);
    const p2HoldF =
      oppFighter.isFlying ||
      oppFighter.isSkating ||
      oppFighter.isSpiralGliding ||
      oppFighter.isChargingArmor ||
      oppFighter.earthPillarAirborne ||
      oppFighter.earthDiveActive ||
      (oppFighter.element === 'lightning' && (oppFighter.lightningFCharges ?? 0) > 0) ||
      (oppFighter.element === 'void' && (oppFighter.voidFCharges ?? 0) > 0);
    const bossSnapshot =
      this.p2 instanceof SacredBeastRig ? this.p2.getBossHudSnapshot() : null;
    const siegeSnapshot = this.siege.active ? this.siege.getHudSnapshot() : null;
    const playerRoster = this.siege.active
      ? this.fighters
          .filter(
            (f) =>
              !(f instanceof SiegeSoldierRig) &&
              !f.isTemporarySummon &&
              this.abilities.isAlly(localFighter.fighterId, f.fighterId)
          )
          .map((f) => ({
            ...f.getSnapshot(),
            isAlly: true,
          }))
      : this.fighters.length > 2 || this.isLanBossCoop()
        ? this.fighters
            .filter((f) => !(f instanceof SacredBeastRig) && !f.isDummy && !f.isTemporarySummon)
            .map((f) => ({
              ...f.getSnapshot(),
              isAlly: this.abilities.isAlly(localFighter.fighterId, f.fighterId),
            }))
        : [];

    this.hud.updateCombatHUD(
      localFighter.getSnapshot(),
      oppFighter.getSnapshot(),
      localFighter.cooldowns,
      p1HoldF,
      oppFighter.cooldowns,
      p2HoldF,
      bossSnapshot,
      playerRoster,
      siegeSnapshot
    );

    // 6. Check Win/Loss conditions (non-LAN; LAN win/loss is authoritative from server.ts)
    if (!this.isLanMode()) {
      this.checkMatchEnd();
    }
  }

  private updateLanRemoteInterpolation(
    remote: FighterRig,
    interp: { pos: THREE.Vector3; vel: THREE.Vector3; yaw: number; hasState: boolean },
    dt: number
  ) {
    if (!interp.hasState) return;
    _remoteTargetPos.copy(interp.pos);
    const k = 1 - Math.exp(-16 * dt);
    remote.position.lerp(_remoteTargetPos, k);
    remote.velocity.lerp(interp.vel, k);
    remote.yaw = lerpAngle(remote.yaw, interp.yaw, k);
  }

  private updateLocalPlayerInput(fighter: FighterRig, dt: number) {
    const usesTapF =
      fighter.element === 'wind' ||
      fighter.element === 'earth' ||
      fighter.element === 'lightning' ||
      fighter.element === 'wood' ||
      fighter.element === 'spirit' ||
      fighter.element === 'hydro';
    const canMoveBase =
      fighter.frozenRemaining <= 0 &&
      fighter.stunRemaining <= 0 &&
      fighter.trappedRemaining <= 0 &&
      fighter.knockbackRemaining <= 0;
    const canBlockBase =
      fighter.frozenRemaining <= 0 &&
      fighter.stunRemaining <= 0 &&
      fighter.trappedRemaining <= 0 &&
      fighter.blockBreakLockRemaining <= 0 &&
      fighter.hp > 0;
    const wantBlock = this.heldKeys.has('KeyE') || this.peHoldBlock;

    if (this.isLocal2P()) {
      // Side-view fixed camera: W = into arena (-Z), S = toward camera (+Z), A = left (-X), D = right (+X)
      _moveDir.set(0, 0, 0);
      if (this.heldKeys.has('KeyW')) _moveDir.z -= 1;
      if (this.heldKeys.has('KeyS')) _moveDir.z += 1;
      if (this.heldKeys.has('KeyD')) _moveDir.x += 1;
      if (this.heldKeys.has('KeyA')) _moveDir.x -= 1;
      if (this.peMoveVec.lengthSq() > 0.01) {
        _moveDir.x += this.peMoveVec.x;
        _moveDir.z -= this.peMoveVec.y;
      }
      const moveLen = _moveDir.length();
      if (moveLen > 1) _moveDir.divideScalar(moveLen);

      const rawHoldingF = !usesTapF && (this.heldKeys.has('KeyF') || this.peHoldF);
      const holdingF =
        fighter.stunRemaining <= 0 &&
        fighter.frozenRemaining <= 0 &&
        fighter.trappedRemaining <= 0 &&
        !fighter.isBlocking &&
        rawHoldingF;
      let vert = 0;
      if (this.heldKeys.has('Space')) vert += 1;
      if (this.heldKeys.has('ControlLeft')) vert -= 1;

      this.computeAimFor(fighter, this.p2, _aimDir, _targetPt);
      const holdingB = fighter.element === 'wind' && (this.heldKeys.has('KeyB') || this.peHoldB);
      const holdingFireV = fighter.element === 'fire' && (this.heldKeys.has('KeyV') || this.peHoldV);
      const holdingLightningC =
        fighter.element === 'lightning' && (this.heldKeys.has('KeyC') || this.peHoldC);
      const holdingLightningV =
        fighter.element === 'lightning' && (this.heldKeys.has('KeyV') || this.peHoldV);
      this.computeMouseSteerPoint(_steerPt);
      this.abilities.updateWindBControl(fighter, holdingB, _steerPt, dt);
      if (fighter.element === 'fire') {
        this.localFireVAim.copy(_aimDir);
        this.abilities.updateFireVBreath(fighter, holdingFireV, _aimDir, this.fighters, dt);
      } else if (fighter.element === 'lightning') {
        this.localLightningCAim.copy(_aimDir);
        this.localLightningVAim.copy(_aimDir);
        this.computeMouseSteerPoint3D(fighter, _steerPt);
        this.abilities.updateLightningXFInput(fighter, _moveDir, vert, _aimDir, _steerPt);
        this.abilities.updateLightningCBarrage(fighter, holdingLightningC, _aimDir, this.fighters, dt);
        this.abilities.updateLightningVBeam(fighter, holdingLightningV, _aimDir, this.fighters, dt);
      } else if (fighter.element === 'water') {
        this.abilities.updateWaterZVBFAim(fighter, _targetPt, _aimDir);
        this.computeMouseSteerPoint3D(fighter, _steerPt);
        this.abilities.updateWaterSpiralSlideInput(fighter, holdingF, _steerPt);
      } else if (fighter.element === 'void') {
        this.localVoidCXSteer.copy(_aimDir);
        this.abilities.updateVoidCXSteer(fighter, this.localVoidCXSteer);
      }
      this.abilities.updateHoldSkillF(
        fighter,
        holdingF &&
          !fighter.isControllingWindB &&
          !fighter.isChannelingFireV &&
          !fighter.isChannelingLightningV,
        _moveDir,
        vert,
        _aimDir,
        dt
      );

      const isFActive =
        fighter.isFlying ||
        fighter.isSkating ||
        fighter.isSpiralGliding ||
        fighter.isChargingArmor ||
        fighter.earthPillarAirborne ||
        fighter.earthDiveActive;
      const isHoldFMovement =
        fighter.isFlying ||
        fighter.isSkating ||
        fighter.isSpiralGliding ||
        fighter.isChargingArmor ||
        fighter.isControllingWindB;
      fighter.isBlocking =
        canBlockBase &&
        wantBlock &&
        !isFActive &&
        !fighter.isControllingWindB &&
        !fighter.isChannelingFireV &&
        !fighter.isChannelingLightningC &&
        !fighter.isChannelingLightningV;

      if (!isHoldFMovement && canMoveBase && fighter.animState !== 'lightning_zf_grab') {
        const spd = fighter.getMoveSpeed() * Math.min(1, moveLen);
        if (moveLen > 0.01) {
          const dirX = _moveDir.x / moveLen;
          const dirZ = _moveDir.z / moveLen;
          fighter.velocity.x = THREE.MathUtils.lerp(fighter.velocity.x, dirX * spd, 12 * dt);
          fighter.velocity.z = THREE.MathUtils.lerp(fighter.velocity.z, dirZ * spd, 12 * dt);
          if (fighter.animLockRemaining <= 0) {
            fighter.yaw = lerpAngle(fighter.yaw, Math.atan2(-dirX, -dirZ), 14 * dt);
          }
        }
      }
      return;
    }

    // 3rd-person orbit camera (or Shift Lock) — KeyE is strictly cross-arm block
    if (this.heldKeys.has('KeyQ')) this.camYaw += 2.1 * dt;

    _fwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    _moveDir.set(0, 0, 0);
    if (this.heldKeys.has('KeyW')) _moveDir.add(_fwd);
    if (this.heldKeys.has('KeyS')) _moveDir.sub(_fwd);
    if (this.heldKeys.has('KeyD')) _moveDir.add(_right);
    if (this.heldKeys.has('KeyA')) _moveDir.sub(_right);
    if (this.peMoveVec.lengthSq() > 0.01) {
      _moveDir.addScaledVector(_right, this.peMoveVec.x);
      _moveDir.addScaledVector(_fwd, this.peMoveVec.y);
    }
    const moveLen = _moveDir.length();
    if (moveLen > 1) _moveDir.divideScalar(moveLen);

    const rawHoldingF = !usesTapF && (this.heldKeys.has('KeyF') || this.peHoldF);
    const holdingF =
      fighter.stunRemaining <= 0 &&
      fighter.frozenRemaining <= 0 &&
      fighter.trappedRemaining <= 0 &&
      !fighter.isBlocking &&
      rawHoldingF;
    let vert = 0;
    if (this.heldKeys.has('Space')) vert += 1;
    if (this.heldKeys.has('ControlLeft')) vert -= 1;

    const enemy =
      this.targetLock && this.lockedTarget && this.lockedTarget.hp > 0
        ? this.lockedTarget
        : (this.pickClosestHostile(fighter) ?? this.p2);
    this.computeAimFor(fighter, enemy, _aimDir, _targetPt);
    const holdingB = fighter.element === 'wind' && (this.heldKeys.has('KeyB') || this.peHoldB);
    const holdingFireV = fighter.element === 'fire' && (this.heldKeys.has('KeyV') || this.peHoldV);
    const holdingLightningC =
      fighter.element === 'lightning' && (this.heldKeys.has('KeyC') || this.peHoldC);
    const holdingLightningV =
      fighter.element === 'lightning' && (this.heldKeys.has('KeyV') || this.peHoldV);
    if (this.platformMode === 'pe' && fighter.element === 'wind') {
      if (holdingB) {
        if (!this.wasPeControllingWindB) {
          if (enemy && enemy.hp > 0) {
            this.peWindSteerPos.set(enemy.position.x, 0, enemy.position.z);
          } else {
            this.computeMouseSteerPoint(this.peWindSteerPos);
          }
        }
        if (this.peMoveVec.lengthSq() > 0.04) {
          this.peWindSteerPos.addScaledVector(_right, this.peMoveVec.x * 16 * dt);
          this.peWindSteerPos.addScaledVector(_fwd, this.peMoveVec.y * 16 * dt);
          this.peWindSteerPos.y = 0;
          const maxR = ARENA_RADIUS - 2.2;
          const dist = Math.hypot(this.peWindSteerPos.x, this.peWindSteerPos.z);
          if (dist > maxR) {
            this.peWindSteerPos.x = (this.peWindSteerPos.x / dist) * maxR;
            this.peWindSteerPos.z = (this.peWindSteerPos.z / dist) * maxR;
          }
        }
        _steerPt.copy(this.peWindSteerPos);
      } else {
        this.computeMouseSteerPoint(_steerPt);
      }
      this.abilities.updateWindBControl(fighter, holdingB, _steerPt, dt);
      this.wasPeControllingWindB = fighter.isControllingWindB;
    } else {
      this.computeMouseSteerPoint(_steerPt);
      this.abilities.updateWindBControl(fighter, holdingB, _steerPt, dt);
      this.wasPeControllingWindB = false;
    }
    if (fighter.element === 'fire') {
      this.localFireVAim.copy(_aimDir);
      this.abilities.updateFireVBreath(fighter, holdingFireV, _aimDir, this.fighters, dt);
    } else if (fighter.element === 'lightning') {
      this.localLightningCAim.copy(_aimDir);
      this.localLightningVAim.copy(_aimDir);
      this.computeMouseSteerPoint3D(fighter, _steerPt);
      this.abilities.updateLightningXFInput(fighter, _moveDir, vert, _aimDir, _steerPt);
      this.abilities.updateLightningCBarrage(fighter, holdingLightningC, _aimDir, this.fighters, dt);
      this.abilities.updateLightningVBeam(fighter, holdingLightningV, _aimDir, this.fighters, dt);
    } else if (fighter.element === 'water') {
      this.abilities.updateWaterZVBFAim(fighter, _targetPt, _aimDir);
      this.computeMouseSteerPoint3D(fighter, _steerPt);
      this.abilities.updateWaterSpiralSlideInput(fighter, holdingF, _steerPt);
    } else if (fighter.element === 'void') {
      const useCenter =
        this.targetLock && this.lockedTarget && this.lockedTarget.hp > 0
          ? true
          : this.platformMode === 'pe' ||
            this.shiftLock ||
            Boolean(document.pointerLockElement) ||
            !this.hasMousePos;
      if (!useCenter) {
        this.computeMouseSteerPoint3D(fighter, _steerPt);
        this.localVoidCXSteer.subVectors(_steerPt, fighter.position);
        if (this.localVoidCXSteer.lengthSq() > 0.0001) this.localVoidCXSteer.normalize();
        else this.localVoidCXSteer.copy(_aimDir);
      } else {
        this.localVoidCXSteer.copy(_aimDir);
      }
      this.abilities.updateVoidCXSteer(fighter, this.localVoidCXSteer);
    }
    this.abilities.updateHoldSkillF(
      fighter,
      holdingF &&
        !fighter.isControllingWindB &&
        !fighter.isChannelingFireV &&
        !fighter.isChannelingLightningV,
      _moveDir,
      vert,
      _aimDir,
      dt
    );

    const isFActive =
      fighter.isFlying ||
      fighter.isSkating ||
      fighter.isSpiralGliding ||
      fighter.isChargingArmor ||
      fighter.earthPillarAirborne ||
      fighter.earthDiveActive;
    const isHoldFMovement =
      fighter.isFlying ||
      fighter.isSkating ||
      fighter.isSpiralGliding ||
      fighter.isChargingArmor ||
      fighter.isControllingWindB;
    fighter.isBlocking =
      canBlockBase &&
      wantBlock &&
      !isFActive &&
      !fighter.isControllingWindB &&
      !fighter.isChannelingFireV &&
      !fighter.isChannelingLightningC &&
      !fighter.isChannelingLightningV;

    if (
      !isHoldFMovement &&
      canMoveBase &&
      fighter.animState !== 'lightning_zf_grab' &&
      fighter.animState !== 'void_domain_pose' &&
      fighter.animState !== 'void_cvbf_cast' &&
      fighter.animState !== 'void_zc_combo'
    ) {
      const spd = fighter.getMoveSpeed() * Math.min(1, moveLen);
      if (moveLen > 0.01) {
        const dirX = _moveDir.x / moveLen;
        const dirZ = _moveDir.z / moveLen;
        fighter.velocity.x = THREE.MathUtils.lerp(fighter.velocity.x, dirX * spd, 12 * dt);
        fighter.velocity.z = THREE.MathUtils.lerp(fighter.velocity.z, dirZ * spd, 12 * dt);
      }
    }

    if (
      canMoveBase &&
      !fighter.isControllingWindB &&
      fighter.animState !== 'lightning_zf_grab' &&
      fighter.animState !== 'void_cf_charge' &&
      fighter.animState !== 'void_cf_sweep' &&
      fighter.animState !== 'void_cx_charge' &&
      fighter.animState !== 'void_vf_flip' &&
      fighter.animState !== 'void_vx_cast' &&
      fighter.animState !== 'void_domain_pose' &&
      fighter.animState !== 'void_cvbf_cast' &&
      fighter.animState !== 'void_zc_combo'
    ) {
      if (this.targetLock && this.lockedTarget && this.lockedTarget.hp > 0) {
        const lockYaw = Math.atan2(
          fighter.position.x - this.lockedTarget.position.x,
          fighter.position.z - this.lockedTarget.position.z
        );
        fighter.yaw = lerpAngle(fighter.yaw, lockYaw, 18 * dt);
      } else if (
        this.shiftLock &&
        (!isHoldFMovement ||
          fighter.element === 'wind' ||
          fighter.element === 'earth' ||
          fighter.element === 'wood' ||
          fighter.element === 'spirit' ||
          fighter.element === 'hydro' ||
          fighter.element === 'void')
      ) {
        // Shift Lock: character consistently faces camera forward crosshair
        fighter.yaw = this.camYaw;
      } else if (!isHoldFMovement && moveLen > 0.01 && fighter.animLockRemaining <= 0) {
        const dirX = _moveDir.x / moveLen;
        const dirZ = _moveDir.z / moveLen;
        const targetYaw = Math.atan2(-dirX, -dirZ);
        fighter.yaw = lerpAngle(fighter.yaw, targetYaw, 14 * dt);
      }
    }
  }

  private updatePlayer2LocalInput(dt: number) {
    _p2Move.set(0, 0, 0);
    if (this.heldKeys.has('ArrowUp')) _p2Move.z -= 1;
    if (this.heldKeys.has('ArrowDown')) _p2Move.z += 1;
    if (this.heldKeys.has('ArrowRight')) _p2Move.x += 1;
    if (this.heldKeys.has('ArrowLeft')) _p2Move.x -= 1;
    if (_p2Move.lengthSq() > 0.001) _p2Move.normalize();

    const p2UsesTapF =
      this.p2.element === 'wind' ||
      this.p2.element === 'earth' ||
      this.p2.element === 'lightning' ||
      this.p2.element === 'wood' ||
      this.p2.element === 'spirit' ||
      this.p2.element === 'hydro';
    const rawHoldingF = !p2UsesTapF && (this.heldKeys.has('Digit6') || this.heldKeys.has('Numpad6'));
    const holdingF =
      this.p2.stunRemaining <= 0 &&
      this.p2.frozenRemaining <= 0 &&
      this.p2.trappedRemaining <= 0 &&
      !this.p2.isBlocking &&
      rawHoldingF;
    this.computeAimFor(this.p2, this.p1, _p2Aim, _p2Target);
    const p2HoldingB =
      this.p2.element === 'wind' &&
      (this.heldKeys.has('Digit5') || this.heldKeys.has('Numpad5'));
    const p2HoldingFireV =
      this.p2.element === 'fire' &&
      (this.heldKeys.has('Digit4') || this.heldKeys.has('Numpad4'));
    const p2HoldingLightningC =
      this.p2.element === 'lightning' &&
      (this.heldKeys.has('Digit3') || this.heldKeys.has('Numpad3'));
    const p2HoldingLightningV =
      this.p2.element === 'lightning' &&
      (this.heldKeys.has('Digit4') || this.heldKeys.has('Numpad4'));
    this.abilities.updateWindBControl(this.p2, p2HoldingB, _p2Target, dt);
    if (this.p2.element === 'fire') {
      this.abilities.updateFireVBreath(this.p2, p2HoldingFireV, _p2Aim, this.fighters, dt);
    } else if (this.p2.element === 'lightning') {
      this.abilities.updateLightningCBarrage(this.p2, p2HoldingLightningC, _p2Aim, this.fighters, dt);
      this.abilities.updateLightningVBeam(this.p2, p2HoldingLightningV, _p2Aim, this.fighters, dt);
    } else if (this.p2.element === 'water') {
      this.abilities.updateWaterZVBFAim(this.p2, _p2Target, _p2Aim);
      const p2Steer = _p2Move.lengthSq() > 0.01
        ? this.p2.position.clone().addScaledVector(_p2Move, 12).setY(this.p2.position.y)
        : _p2Target;
      this.abilities.updateWaterSpiralSlideInput(this.p2, holdingF, p2Steer);
    } else if (this.p2.element === 'void') {
      this.abilities.updateVoidCXSteer(this.p2, _p2Aim);
    }
    this.abilities.updateHoldSkillF(
      this.p2,
      holdingF &&
        !this.p2.isControllingWindB &&
        !this.p2.isChannelingFireV &&
        !this.p2.isChannelingLightningV,
      _p2Move,
      0.5,
      _p2Aim,
      dt
    );

    const isFActive =
      this.p2.isFlying ||
      this.p2.isSkating ||
      this.p2.isSpiralGliding ||
      this.p2.isChargingArmor ||
      this.p2.earthPillarAirborne ||
      this.p2.earthDiveActive;
    const isP2HoldFMovement =
      this.p2.isFlying ||
      this.p2.isSkating ||
      this.p2.isSpiralGliding ||
      this.p2.isChargingArmor ||
      this.p2.isControllingWindB;
    const canP2Block =
      this.p2.frozenRemaining <= 0 &&
      this.p2.stunRemaining <= 0 &&
      this.p2.trappedRemaining <= 0 &&
      this.p2.blockBreakLockRemaining <= 0 &&
      this.p2.hp > 0;
    const p2WantBlock =
      this.heldKeys.has('Digit0') || this.heldKeys.has('NumpadDecimal');
    this.p2.isBlocking =
      canP2Block &&
      p2WantBlock &&
      !isFActive &&
      !this.p2.isControllingWindB &&
      !this.p2.isChannelingFireV &&
      !this.p2.isChannelingLightningC &&
      !this.p2.isChannelingLightningV;

    if (
      !isP2HoldFMovement &&
      this.p2.frozenRemaining <= 0 &&
      this.p2.stunRemaining <= 0 &&
      this.p2.trappedRemaining <= 0 &&
      this.p2.knockbackRemaining <= 0
    ) {
      const spd = this.p2.getMoveSpeed();
      if (_p2Move.lengthSq() > 0.001) {
        this.p2.velocity.x = THREE.MathUtils.lerp(this.p2.velocity.x, _p2Move.x * spd, 12 * dt);
        this.p2.velocity.z = THREE.MathUtils.lerp(this.p2.velocity.z, _p2Move.z * spd, 12 * dt);
        if (this.p2.animLockRemaining <= 0) {
          this.p2.yaw = lerpAngle(this.p2.yaw, Math.atan2(-_p2Move.x, -_p2Move.z), 14 * dt);
        }
      }
    }
  }

  private updateCamera(dt: number, camera: THREE.PerspectiveCamera) {
    if (this.isLocal2P()) {
      // Fixed side-view camera framing the entire Colosseum arena
      const midX = (this.p1.position.x + this.p2.position.x) * 0.5;
      _camGoal.set(midX * 0.22, 13.0, 29.5);
      const k = 1 - Math.exp(-8 * dt);
      camera.position.lerp(_camGoal, k);

      if (this.cameraShake > 0.005) {
        camera.position.x += (Math.random() - 0.5) * this.cameraShake;
        camera.position.y += (Math.random() - 0.5) * this.cameraShake;
        this.cameraShake *= Math.exp(-10 * dt);
      } else {
        this.cameraShake = 0;
      }

      _camTarget.set(midX * 0.18, 1.6, 0);
      camera.lookAt(_camTarget);
      return;
    }

    const localFocus = this.getLocalFighter();
    const focus =
      localFocus.hp > 0
        ? localFocus
        : this.fighters.find((f) => f.hp > 0 && !(f instanceof SacredBeastRig)) ?? localFocus;

    if (
      this.targetLock &&
      this.lockedTarget &&
      this.lockedTarget.hp > 0 &&
      !focus.isControllingWindB
    ) {
      const dx = focus.position.x - this.lockedTarget.position.x;
      const dz = focus.position.z - this.lockedTarget.position.z;
      if (dx * dx + dz * dz > 0.16) {
        const desiredYaw = Math.atan2(dx, dz);
        this.camYaw = lerpAngle(this.camYaw, desiredYaw, 1 - Math.exp(-14 * dt));
      }
    } else if (
      this.platformMode === 'pe' &&
      this.shiftLock &&
      this.peCamManualCooldown <= 0
    ) {
      const target = this.pickClosestHostile(focus) ?? this.p2;
      if (target && target !== focus && target.hp > 0 && !focus.isControllingWindB) {
        const dx = focus.position.x - target.position.x;
        const dz = focus.position.z - target.position.z;
        if (dx * dx + dz * dz > 0.25) {
          const desiredYaw = Math.atan2(dx, dz);
          this.camYaw = lerpAngle(this.camYaw, desiredYaw, 1 - Math.exp(-4.2 * dt));
        }
      }
    }

    const camDist = focus.isControllingWoodGolem ? 11.2 : 7.4;
    const camHeight = focus.isControllingWoodGolem ? 2.15 : 2.45;
    const horizDist = Math.cos(this.camPitch) * camDist;
    const vertOffset = Math.sin(this.camPitch) * camDist + camHeight;

    _camGoal.set(
      focus.position.x + Math.sin(this.camYaw) * horizDist,
      Math.max(0.8, focus.position.y + vertOffset),
      focus.position.z + Math.cos(this.camYaw) * horizDist
    );

    // Keep camera inside sky dome bounds & clear of central pillar / Castle Gate
    const maxCamR = ARENA_RADIUS + 9;
    const dCam = Math.hypot(_camGoal.x, _camGoal.z);
    if (dCam > maxCamR) {
      _camGoal.x = (_camGoal.x / dCam) * maxCamR;
      _camGoal.z = (_camGoal.z / dCam) * maxCamR;
    }

    if (this.siege.active && _camGoal.z > SIEGE_GATE_Z - 0.35 && Math.abs(_camGoal.x) < 16) {
      const excessZ = _camGoal.z - (SIEGE_GATE_Z - 0.35);
      _camGoal.z = SIEGE_GATE_Z - 0.35;
      _camGoal.y = Math.min(10.5, _camGoal.y + excessZ * 0.28);
    }

    const pillarR = this.arena.getCenterPillarRadius();
    if (pillarR > 0) {
      const safePillarR = pillarR + 0.65;
      const camFromCenter = Math.hypot(_camGoal.x, _camGoal.z);
      if (camFromCenter < safePillarR) {
        const nx = camFromCenter > 0.001 ? _camGoal.x / camFromCenter : Math.sin(this.camYaw);
        const nz = camFromCenter > 0.001 ? _camGoal.z / camFromCenter : Math.cos(this.camYaw);
        _camGoal.x = nx * safePillarR;
        _camGoal.z = nz * safePillarR;
      }

      const segDx = _camGoal.x - focus.position.x;
      const segDz = _camGoal.z - focus.position.z;
      const segLenSq = segDx * segDx + segDz * segDz;
      if (segLenSq > 0.05) {
        const t = THREE.MathUtils.clamp(
          -(focus.position.x * segDx + focus.position.z * segDz) / segLenSq,
          0,
          1
        );
        if (t > 0.08 && t < 0.96) {
          const cx = focus.position.x + segDx * t;
          const cz = focus.position.z + segDz * t;
          const closestDist = Math.hypot(cx, cz);
          const blockR = pillarR + 0.45;
          if (closestDist < blockR) {
            let sideX: number;
            let sideZ: number;
            if (closestDist > 0.05) {
              sideX = cx / closestDist;
              sideZ = cz / closestDist;
            } else {
              const segLen = Math.sqrt(segLenSq);
              sideX = -segDz / segLen;
              sideZ = segDx / segLen;
            }
            const push = (blockR - closestDist) * 1.35;
            _camGoal.x += sideX * push;
            _camGoal.z += sideZ * push;
          }
        }
      }
    }

    const k = 1 - Math.exp(-11 * dt);
    camera.position.lerp(_camGoal, k);

    if (this.cameraShake > 0.005) {
      camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      camera.position.y += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake *= Math.exp(-10 * dt);
    } else {
      this.cameraShake = 0;
    }

    _camTarget.set(
      focus.position.x,
      focus.isControllingWoodGolem ? Math.max(2.6, focus.position.y - 1.15) : focus.position.y + 1.55,
      focus.position.z
    );
    camera.lookAt(_camTarget);
  }

  private buildOfflineParticipantsSummary() {
    return this.fighters
      .filter((f) => !f.isDummy && !f.isTemporarySummon)
      .map((f) => ({
        name: f instanceof SacredBeastRig ? f.beastDef.name : f.displayName,
        element: f.element,
        damageDealt: f.totalDamageDealt,
        hp: f.hp,
        maxHp: f.maxHp,
      }));
  }

  private checkMatchEnd() {
    if (this.selection.mode === 'test') return;

    if (this.selection.mode === 'siege' && this.siege.active) {
      const defenders = this.fighters.filter(
        (f) =>
          !(f instanceof SiegeSoldierRig) &&
          !f.isTemporarySummon &&
          this.abilities.isAlly(this.p1.fighterId, f.fighterId)
      );
      const aliveDefenders = defenders.filter((f) => f.hp > 0);
      const diffName = PVE_DIFFICULTIES[this.selection.pveDifficulty].name;
      const participants = defenders.map((f) => ({
        name: f.displayName,
        element: f.element,
        damageDealt: f.totalDamageDealt,
        hp: f.hp,
        maxHp: f.maxHp,
      }));
      const topDefender =
        [...defenders].sort((a, b) => b.totalDamageDealt - a.totalDamageDealt)[0] ?? this.p1;

      if (this.siege.allWavesCleared) {
        this.phase = 'ended';
        this.setShiftLock(false);
        this.setTargetLock(false);
        this.sound.playVictory(true);
        const summary: MatchEndSummary = {
          won: true,
          title: 'BẢO VỆ CỔNG THÀNH THÀNH CÔNG!',
          subtitle: `Đã đẩy lùi toàn bộ ${this.siege.maxWaves} đợt quân tập kích (${diffName}) · Cổng Thành còn ${Math.ceil(this.siege.gateHp)}/${this.siege.gateMaxHp} HP!`,
          winnerName: topDefender.displayName,
          winnerElement: topDefender.element,
          winnerDamageDealt: topDefender.totalDamageDealt,
          loserName: 'Quân Tập Kích (5 Đợt)',
          loserElement: 'fire',
          loserDamageDealt: Math.max(0, Math.round(this.siege.gateMaxHp - this.siege.gateHp)),
          participants: defenders.length > 1 ? participants : undefined,
          showPlayAgain: true,
        };
        this.hud.setPhase('ended', summary.title, summary.subtitle, false, summary);
        return;
      }

      if (this.siege.gateHp <= 0 || aliveDefenders.length === 0) {
        this.phase = 'ended';
        this.setShiftLock(false);
        this.setTargetLock(false);
        this.sound.playVictory(false);
        const gateBroken = this.siege.gateHp <= 0;
        const summary: MatchEndSummary = {
          won: false,
          title: gateBroken ? 'CỔNG THÀNH ĐÃ THẤT THỦ!' : 'ĐỘI THỦ THÀNH ĐÃ GỤC NGÃ!',
          subtitle: gateBroken
            ? `Quân tập kích đã phá vỡ Cổng Thành ở Đợt ${this.siege.wave}/${this.siege.maxWaves} (${diffName}).`
            : `Toàn bộ vệ binh đã gục ngã ở Đợt ${this.siege.wave}/${this.siege.maxWaves} (${diffName}).`,
          winnerName: `Quân Tập Kích (Đợt ${this.siege.wave})`,
          winnerElement: 'fire',
          winnerDamageDealt: Math.max(0, Math.round(this.siege.gateMaxHp - this.siege.gateHp)),
          loserName: topDefender.displayName,
          loserElement: topDefender.element,
          loserDamageDealt: topDefender.totalDamageDealt,
          participants: defenders.length > 1 ? participants : undefined,
          showPlayAgain: true,
        };
        this.hud.setPhase('ended', summary.title, summary.subtitle, false, summary);
      }
      return;
    }

    if (this.p2 instanceof SacredBeastRig) {
      const boss = this.p2;
      const party = this.fighters.filter((f) => f !== boss && !f.isTemporarySummon);
      const alivePlayers = party.filter((f) => f.hp > 0);

      if (boss.hp <= 0) {
        this.phase = 'ended';
        this.setShiftLock(false);
        this.setTargetLock(false);
        this.sound.playVictory(true);
        const diffName = PVE_DIFFICULTIES[this.selection.pveDifficulty].name;
        const participants = this.buildOfflineParticipantsSummary();
        const topPlayer = [...party].sort((a, b) => b.totalDamageDealt - a.totalDamageDealt)[0] ?? this.p1;
        const summary: MatchEndSummary = {
          won: true,
          title: 'CHIẾN THẮNG THẦN THÚ!',
          subtitle:
            party.length > 1
              ? `Đội ${party.length} đấu sĩ đã hạ gục ${boss.beastDef.name} (${boss.beastDef.elementLabel}) ở độ khó ${diffName}!`
              : `Bạn đã hạ gục ${boss.beastDef.name} (${boss.beastDef.elementLabel}) ở độ khó ${diffName}!`,
          winnerName: topPlayer.displayName,
          winnerElement: topPlayer.element,
          winnerDamageDealt: topPlayer.totalDamageDealt,
          loserName: boss.beastDef.name,
          loserElement: boss.element,
          loserDamageDealt: boss.totalDamageDealt,
          participants: party.length > 1 ? participants : undefined,
          showPlayAgain: true,
        };
        this.hud.setPhase('ended', summary.title, summary.subtitle, false, summary);
        return;
      }

      if (alivePlayers.length === 0) {
        this.phase = 'ended';
        this.setShiftLock(false);
        this.setTargetLock(false);
        this.sound.playVictory(false);
        const participants = this.buildOfflineParticipantsSummary();
        const summary: MatchEndSummary = {
          won: false,
          title: 'THẤT BẠI!',
          subtitle:
            party.length > 1
              ? `Cả ${party.length} đấu sĩ đã bị hạ gục bởi ${boss.beastDef.name}.`
              : `${this.p1.displayName} đã bị hạ gục bởi ${boss.beastDef.name}.`,
          winnerName: boss.beastDef.name,
          winnerElement: boss.element,
          winnerDamageDealt: boss.totalDamageDealt,
          loserName: this.p1.displayName,
          loserElement: this.p1.element,
          loserDamageDealt: this.p1.totalDamageDealt,
          participants: party.length > 1 ? participants : undefined,
          showPlayAgain: true,
        };
        this.hud.setPhase('ended', summary.title, summary.subtitle, false, summary);
      }
      return;
    }

    const alive = this.fighters.filter((f) => f.hp > 0 && !f.isTemporarySummon);
    const alliedAlive = alive.filter((f) => this.abilities.isAlly(this.p1.fighterId, f.fighterId));
    if (alliedAlive.length === 0) {
      this.phase = 'ended';
      this.setShiftLock(false);
      this.setTargetLock(false);
      const isLocal = this.isLocal2P();
      this.sound.playVictory(isLocal);
      const killer =
        alive.sort((a, b) => b.totalDamageDealt - a.totalDamageDealt)[0] ?? this.p2;
      const summary: MatchEndSummary = {
        won: isLocal,
        title: isLocal ? 'NGƯỜI CHƠI 2 CHIẾN THẮNG!' : 'THẤT BẠI!',
        subtitle: `${this.p1.displayName} đã bị hạ gục bởi ${killer.displayName} (${ELEMENT_CONFIGS[killer.element].name}).`,
        winnerName: killer.displayName,
        winnerElement: killer.element,
        winnerDamageDealt: killer.totalDamageDealt,
        loserName: this.p1.displayName,
        loserElement: this.p1.element,
        loserDamageDealt: this.p1.totalDamageDealt,
        participants: this.fighters.length > 2 ? this.buildOfflineParticipantsSummary() : undefined,
        showPlayAgain: true,
      };
      this.hud.setPhase('ended', summary.title, summary.subtitle, false, summary);
      return;
    }

    const enemiesAlive = alive.filter((f) => f !== this.p1 && this.abilities.canHarm(this.p1.fighterId, f));
    if (enemiesAlive.length === 0) {
      if (this.selection.mode === 'pve' && this.pveWave < 3) {
        this.pveWave++;
        this.sound.playVictory(true);
        // Heal player +100 HP between PvE waves!
        this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 100);
        this.hud.spawnPopup({
          worldPos: this.p1.position.clone().add(new THREE.Vector3(0, 2.5, 0)),
          text: `+100 HP (Sóng ${this.pveWave})`,
          color: '#4ade80',
          scale: 1.25,
        });
        this.abilities.clearAll();
        this.setupOpponentForCurrentMode();
      } else {
        this.phase = 'ended';
        this.setShiftLock(false);
        this.setTargetLock(false);
        this.sound.playVictory(true);
        const isLocal = this.isLocal2P();
        const msg =
          this.selection.mode === 'pve'
            ? `Bạn đã chinh phục toàn bộ 3 Sóng Hộ Vệ Nguyên Tố (${PVE_DIFFICULTIES[this.selection.pveDifficulty].name})!`
            : this.fighters.length > 2
              ? `Bạn đã hạ gục toàn bộ ${this.fighters.length - 1} đấu sĩ AI trên đấu trường!`
              : `Chiến thắng áp đảo trước ${this.p2.displayName}!`;
        const summary: MatchEndSummary = {
          won: true,
          title: isLocal ? 'NGƯỜI CHƠI 1 CHIẾN THẮNG!' : 'CHIẾN THẮNG!',
          subtitle: msg,
          winnerName: this.p1.displayName,
          winnerElement: this.p1.element,
          winnerDamageDealt: this.p1.totalDamageDealt,
          loserName: this.p2.displayName,
          loserElement: this.p2.element,
          loserDamageDealt: this.p2.totalDamageDealt,
          participants: this.fighters.length > 2 ? this.buildOfflineParticipantsSummary() : undefined,
          showPlayAgain: true,
        };
        this.hud.setPhase('ended', summary.title, summary.subtitle, false, summary);
      }
    }
  }

  public dispose() {
    if (this.rendererCanvas) {
      this.rendererCanvas.removeEventListener('webglcontextlost', this.handleWebGLContextLost);
      this.rendererCanvas.removeEventListener('webglcontextrestored', this.handleWebGLContextRestored);
      this.rendererCanvas = null;
    }
    if (this.savedEnvMap) {
      this.savedEnvMap.dispose();
      this.savedEnvMap = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    if (this.targetLockRing) {
      this.targetLockRing.geometry.dispose();
      (this.targetLockRing.material as THREE.Material).dispose();
    }
    this.lan.dispose();
    this.particles.dispose();
    effectPool.disposeAll();
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}