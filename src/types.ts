import * as THREE from 'three';

export type ElementType = 'water' | 'hydro' | 'fire' | 'earth' | 'lightning' | 'wind' | 'wood' | 'spirit' | 'void';

export type PlatformMode = 'pc' | 'pe';

export type GameMode = 'pve' | 'pvp' | 'siege' | 'test';

export type SiegeSoldierRole = 'swordsman' | 'archer' | 'shield' | 'mage' | 'cavalry' | 'commander';

export interface SiegeHudSnapshot {
  active: boolean;
  wave: number;
  maxWaves: number;
  waveLabel: string;
  enemiesRemaining: number;
  enemiesTotal: number;
  gateHp: number;
  gateMaxHp: number;
  interWaveTimer: number;
  gateUnderAttack: boolean;
}

export type PvpOpponentType = 'ai' | 'local_p2' | 'lan';

export type ArenaTheme = 'colosseum' | 'aquaring' | 'sky_sanctum' | 'valley_end' | 'clean_arena';

export type PlayerSlotId = 'p1' | 'p2' | 'p3' | 'p4';

export type FighterTeamRole = 'enemy' | 'ally';

export type BossPartyMode = 'ai_party' | 'lan_coop';

export type SkillKey = 'BASIC' | 'Z' | 'X' | 'C' | 'V' | 'B' | 'F';

export type GamePhase = 'lobby' | 'playing' | 'paused' | 'ended';

export type AnimState =
  | 'idle'
  | 'move'
  | 'attack'
  | 'attack_c1'
  | 'attack_c2'
  | 'attack_c3'
  | 'attack_c4'
  | 'jump'
  | 'jump_spin'
  | 'charge_hand'
  | 'charge_wrist'
  | 'wind_two_hands_sky'
  | 'wind_one_hand_sky'
  | 'wind_b_control'
  | 'earth_z_charge'
  | 'earth_c_kick'
  | 'earth_v_grab'
  | 'earth_b_slam'
  | 'earth_f_rise'
  | 'earth_f_dive'
  | 'lightning_z_swipe'
  | 'lightning_c_channel'
  | 'lightning_v_channel'
  | 'lightning_f_dash'
  | 'lightning_zf_grab'
  | 'lightning_b_stand'
  | 'lightning_xf_glide'
  | 'wood_clap_seal'
  | 'wood_dragon_summon'
  | 'wood_buddha_ult'
  | 'wood_golem_ride'
  | 'spirit_oni_summon'
  | 'void_z_kick'
  | 'void_z_barrage'
  | 'void_v_charge'
  | 'void_v_release'
  | 'void_b_merge'
  | 'void_f_blink'
  | 'void_cf_charge'
  | 'void_cf_sweep'
  | 'void_cx_charge'
  | 'void_vf_flip'
  | 'void_vx_cast'
  | 'void_xf_flight'
  | 'void_domain_pose'
  | 'void_cvbf_cast'
  | 'void_zc_combo'
  | 'castZ'
  | 'castZ_left'
  | 'castX'
  | 'castC_stomp'
  | 'castC_spread'
  | 'castV_kneel'
  | 'castV_dragon'
  | 'castB_sky'
  | 'skate'
  | 'fly'
  | 'block'
  | 'hit'
  | 'stun'
  | 'hydro_bubble_struggle'
  | 'knockback'
  | 'frozen'
  | 'defeat';

export interface LanPlayerEntry {
  slot: PlayerSlotId;
  name?: string;
  element: ElementType;
  connected: boolean;
  reconnecting?: boolean;
}

export interface LanRoomInfo {
  code: string;
  theme: ArenaTheme;
  phase: 'lobby' | 'playing' | 'ended';
  roomMode: 'pvp' | 'boss';
  bossId: SacredBeastId;
  pveDifficulty: PveDifficulty;
  hostSlot: PlayerSlotId;
  isPublic?: boolean;
  players: LanPlayerEntry[];
}

export interface OnlineRoomSummary {
  code: string;
  roomMode: 'pvp' | 'boss';
  bossId: SacredBeastId;
  pveDifficulty: PveDifficulty;
  theme: ArenaTheme;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  players: { slot: PlayerSlotId; name: string; element: ElementType }[];
}

export interface SkillDefinition {
  key: SkillKey;
  name: string;
  shortDesc: string;
  cooldown: number; // seconds (0 for hold skills / basic uses attack speed)
  damageText: string;
  isHold?: boolean;
}

export interface ElementConfig {
  id: ElementType;
  name: string;
  title: string;
  colorHex: string;
  primaryColor: number;
  secondaryColor: number;
  emissiveColor: number;
  accentColor: number;
  weaponName: string;
  summary: string;
  skills: Record<SkillKey, SkillDefinition>;
}

export interface ArenaThemeConfig {
  id: ArenaTheme;
  name: string;
  subtitle: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  floorPrimary: string;
  floorSecondary: string;
  runeColor: string;
  pillarColor: number;
  accentGlow: number;
}

export interface ElementLightingProfile {
  element: ElementType;
  label: string;
  timeOfDayName: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunDir: [number, number, number];
  sunColor: number;
  sunSize: number;
  starIntensity: number;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  rimLightColor: number;
  rimIntensity: number;
  floorTint: number;
  stoneTint: number;
  accentColor: number;
  particleFlow: 'down' | 'up' | 'drift' | 'swirl';
  hasLightningFlash?: boolean;
}

export interface BurnEffect {
  remaining: number;
  tickTimer: number;
  dps: number;
  sourceId: string;
}

export interface DamagePopupEvent {
  worldPos: THREE.Vector3;
  text: string;
  color: string;
  scale?: number;
}

export interface FighterStatsSnapshot {
  id: string;
  name: string;
  element: ElementType;
  isAlly?: boolean;
  hp: number;
  maxHp: number;
  isDummy: boolean;
  frozenRemaining: number;
  stunRemaining: number;
  trappedRemaining?: number;
  isKnockedBack?: boolean;
  burnRemaining: number;
  frostRemaining?: number;
  slowRemaining: number;
  slowFactor?: number;
  isFlying: boolean;
  windFlightRemaining?: number;
  fireFlightRemaining?: number;
  woodFlightRemaining?: number;
  spiritFlightRemaining?: number;
  hydroFlightRemaining?: number;
  voidFlightRemaining?: number;
  isSkating: boolean;
  isChargingArmor?: boolean;
  isBlocking?: boolean;
  isChannelingFireV?: boolean;
  isChannelingLightningC?: boolean;
  isChannelingLightningV?: boolean;
  lightningXCloakRemaining?: number;
  lightningSpeedBuffRemaining?: number;
  lightningFCharges?: number;
  voidFCharges?: number;
  blockBreakLockRemaining?: number;
  comboEndLagRemaining?: number;
  totalDamageTaken: number;
  totalDamageDealt: number;
  recentDps: number;
  cooldowns?: Record<string, number>;
}

export interface MatchEndSummary {
  won: boolean;
  title: string;
  subtitle: string;
  winnerName: string;
  winnerElement: ElementType;
  winnerDamageDealt: number;
  loserName?: string;
  loserElement?: ElementType;
  loserDamageDealt?: number;
  participants?: {
    name: string;
    element: ElementType;
    damageDealt: number;
    hp: number;
    maxHp: number;
  }[];
  showPlayAgain?: boolean;
}

export type PveDifficulty = 'easy' | 'normal' | 'hard' | 'very_hard';

export type PveSubMode = 'waves' | 'boss';

export type SacredBeastId = 'qinglong' | 'baihu' | 'zhuque' | 'xuanwu';

export type BeastSkillKey = 'BASIC' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5';

export interface DifficultyConfig {
  id: PveDifficulty;
  name: string;
  shortDesc: string;
  level: number;
  reactionInterval: number;
  aggression: number;
  dodgeChance: number;
  defenseChance: number;
  counterChance: number;
  comboFollowupChance: number;
  leadAimFactor: number;
  bossHpMult: number;
  bossDmgMult: number;
  bossCooldownScale: number;
}

export interface BeastComboStepDef {
  name: string;
  desc: string;
  damage: number;
}

export interface BeastSkillDef {
  key: Exclude<BeastSkillKey, 'BASIC'>;
  name: string;
  shortDesc: string;
  cooldown: number;
  damageText: string;
  isDefense?: boolean;
  isPassiveRevive?: boolean;
  telegraphSec?: number;
}

export interface BeastDef {
  id: SacredBeastId;
  name: string;
  elementLabel: string;
  mappedElement: ElementType;
  title: string;
  colorHex: string;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  baseHp: number;
  moveSpeed: number;
  summary: string;
  envName: string;
  envDesc: string;
  combos: [BeastComboStepDef, BeastComboStepDef, BeastComboStepDef, BeastComboStepDef];
  skills: BeastSkillDef[];
}

export interface BossHudSnapshot {
  active: boolean;
  id: SacredBeastId;
  name: string;
  elementLabel: string;
  difficultyName: string;
  level: number;
  hp: number;
  maxHp: number;
  colorHex: string;
  phase: 1 | 2 | 3;
  isDefending: boolean;
  defendReduction: number;
  isEnraged: boolean;
  telegraphLabel: string;
  telegraphProgress: number;
  revivedOnce: boolean;
  frozenRemaining: number;
  stunRemaining: number;
  trappedRemaining?: number;
  burnRemaining: number;
  slowRemaining: number;
  slowFactor?: number;
  cooldowns: Record<string, number>;
}

