import * as THREE from 'three';
import { PVE_DIFFICULTIES, SIEGE_ROLE_CONFIGS, SiegeRoleConfig } from '../constants';
import { PveDifficulty, SiegeSoldierRole } from '../types';
import { FighterRig } from './FighterRig';

interface SoldierSharedGeoCache {
  head: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  surcoat: THREE.BufferGeometry;
  belt: THREE.BufferGeometry;
  chestCore: THREE.BufferGeometry;
  pauldron: THREE.BufferGeometry;
  limb: THREE.BufferGeometry;
  boot: THREE.BufferGeometry;
  cape: THREE.BufferGeometry;
  helmDome: THREE.BufferGeometry;
  helmVisor: THREE.BufferGeometry;
  helmCheek: THREE.BufferGeometry;
  helmPlume: THREE.BufferGeometry;
  swordBlade: THREE.BufferGeometry;
  swordGuard: THREE.BufferGeometry;
  shieldBody: THREE.BufferGeometry;
  kiteShield: THREE.BufferGeometry;
  crossbowLimb: THREE.BufferGeometry;
  quiver: THREE.BufferGeometry;
  arrowShaft: THREE.BufferGeometry;
  staffShaft: THREE.BufferGeometry;
  staffOrb: THREE.BufferGeometry;
  lanceShaft: THREE.BufferGeometry;
  lanceCone: THREE.BufferGeometry;
  lancePennant: THREE.BufferGeometry;
  horseBody: THREE.BufferGeometry;
  horseCaparison: THREE.BufferGeometry;
  horseChestPlate: THREE.BufferGeometry;
  horseNeck: THREE.BufferGeometry;
  horseHead: THREE.BufferGeometry;
  horseSnout: THREE.BufferGeometry;
  horseEar: THREE.BufferGeometry;
  horseMane: THREE.BufferGeometry;
  horseTail: THREE.BufferGeometry;
  horseLeg: THREE.BufferGeometry;
  horseHoof: THREE.BufferGeometry;
  saddle: THREE.BufferGeometry;
  hpBg: THREE.BufferGeometry;
  hpFill: THREE.BufferGeometry;
}

let _geoCache: SoldierSharedGeoCache | null = null;
function getSoldierGeo(): SoldierSharedGeoCache {
  if (_geoCache) return _geoCache;
  _geoCache = {
    head: new THREE.SphereGeometry(0.21, 12, 10),
    torso: new THREE.BoxGeometry(0.54, 0.68, 0.34),
    surcoat: new THREE.BoxGeometry(0.5, 0.42, 0.36),
    belt: new THREE.BoxGeometry(0.58, 0.11, 0.38),
    chestCore: new THREE.OctahedronGeometry(0.095, 0),
    pauldron: new THREE.SphereGeometry(0.19, 10, 8),
    limb: new THREE.CylinderGeometry(0.095, 0.08, 0.6, 8),
    boot: new THREE.BoxGeometry(0.15, 0.14, 0.24),
    cape: new THREE.PlaneGeometry(0.6, 0.96, 1, 3),
    helmDome: new THREE.SphereGeometry(0.245, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
    helmVisor: new THREE.BoxGeometry(0.29, 0.13, 0.14),
    helmCheek: new THREE.BoxGeometry(0.08, 0.2, 0.24),
    helmPlume: new THREE.BoxGeometry(0.085, 0.28, 0.38),
    swordBlade: new THREE.BoxGeometry(0.068, 0.96, 0.14),
    swordGuard: new THREE.BoxGeometry(0.32, 0.065, 0.09),
    shieldBody: new THREE.BoxGeometry(0.12, 1.06, 0.68),
    kiteShield: new THREE.BoxGeometry(0.1, 0.78, 0.52),
    crossbowLimb: new THREE.TorusGeometry(0.3, 0.036, 6, 14, Math.PI),
    quiver: new THREE.CylinderGeometry(0.085, 0.065, 0.48, 8),
    arrowShaft: new THREE.CylinderGeometry(0.014, 0.014, 0.22, 5),
    staffShaft: new THREE.CylinderGeometry(0.036, 0.042, 1.48, 8),
    staffOrb: new THREE.OctahedronGeometry(0.165, 0),
    lanceShaft: new THREE.CylinderGeometry(0.032, 0.045, 2.35, 8),
    lanceCone: new THREE.ConeGeometry(0.085, 0.44, 8),
    lancePennant: new THREE.PlaneGeometry(0.38, 0.22),
    horseBody: new THREE.CylinderGeometry(0.38, 0.36, 1.32, 12),
    horseCaparison: new THREE.BoxGeometry(0.84, 0.64, 1.36),
    horseChestPlate: new THREE.SphereGeometry(0.39, 10, 8),
    horseNeck: new THREE.CylinderGeometry(0.16, 0.24, 0.68, 10),
    horseHead: new THREE.BoxGeometry(0.24, 0.26, 0.46),
    horseSnout: new THREE.BoxGeometry(0.18, 0.18, 0.28),
    horseEar: new THREE.ConeGeometry(0.045, 0.15, 5),
    horseMane: new THREE.BoxGeometry(0.08, 0.64, 0.22),
    horseTail: new THREE.ConeGeometry(0.11, 0.78, 7),
    horseLeg: new THREE.CylinderGeometry(0.09, 0.068, 0.74, 8),
    horseHoof: new THREE.CylinderGeometry(0.075, 0.088, 0.11, 8),
    saddle: new THREE.BoxGeometry(0.56, 0.14, 0.58),
    hpBg: new THREE.PlaneGeometry(0.96, 0.13),
    hpFill: new THREE.PlaneGeometry(0.9, 0.082),
  };
  return _geoCache;
}

let _hpBarBgTexture: THREE.CanvasTexture | null = null;
function getHpBarBgTexture(): THREE.CanvasTexture {
  if (_hpBarBgTexture) return _hpBarBgTexture;
  const w = 128;
  const h = 24;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(8, 13, 24, 0.88)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  // Subtle 25-HP ticks (4 segments for 100 HP)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  for (const frac of [0.25, 0.5, 0.75]) {
    ctx.fillRect(Math.round(w * frac) - 1, 3, 2, h - 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _hpBarBgTexture = tex;
  return tex;
}

export class SiegeSoldierRig extends FighterRig {
  public readonly role: SiegeSoldierRole;
  public readonly roleCfg: SiegeRoleConfig;
  public difficulty: PveDifficulty = 'normal';

  public attackCooldownTimer = 0.5;
  public aggroTargetId: string | null = null;
  public aggroTimer = 0;
  public laneOffsetX = 0;
  public defeatElapsed = 0;

  private soldierRoot = new THREE.Group();
  private riderRoot = new THREE.Group();
  private soldierLeftArmPivot = new THREE.Group();
  private soldierRightArmPivot = new THREE.Group();
  private soldierLeftLegPivot = new THREE.Group();
  private soldierRightLegPivot = new THREE.Group();
  private soldierTorsoGroup = new THREE.Group();
  private soldierHeadGroup = new THREE.Group();
  private capeMesh: THREE.Mesh | null = null;

  // Mounted warhorse pivots (for 'cavalry')
  private horseGroup: THREE.Group | null = null;
  private horseHeadGroup: THREE.Group | null = null;
  private horseTailMesh: THREE.Mesh | null = null;
  private horseLegFL: THREE.Group | null = null;
  private horseLegFR: THREE.Group | null = null;
  private horseLegBL: THREE.Group | null = null;
  private horseLegBR: THREE.Group | null = null;

  private overheadHpGroup = new THREE.Group();
  private overheadHpFill!: THREE.Mesh;
  private overheadHpMat!: THREE.MeshBasicMaterial;
  private chestCoreMat!: THREE.MeshStandardMaterial;
  private outfitTrimMat!: THREE.MeshStandardMaterial;
  private baseRoleColorHex = 0xef4444;
  private baseTrimColorHex = 0xdc2626;

  private animElapsed = Math.random() * 6;
  private swingDuration = 0.35;
  private swingRemaining = 0;

  constructor(
    id: string,
    role: SiegeSoldierRole,
    difficulty: PveDifficulty = 'normal',
    isSoftwareGl = false
  ) {
    const cfg = SIEGE_ROLE_CONFIGS[role];
    super(id, cfg.name, cfg.mappedElement, false, isSoftwareGl, true);
    this.role = role;
    this.roleCfg = cfg;
    this.difficulty = difficulty;
    this.passiveRegenEnabled = false;

    this.radius = cfg.radius;
    this.height = cfg.height;
    this.stunHaloHeightOffset = cfg.height + 0.35;

    this.buildVisualRig();
    this.applyDifficultyScaling(difficulty);
  }

  public applyDifficultyScaling(difficulty: PveDifficulty) {
    this.difficulty = difficulty;
    const diff = PVE_DIFFICULTIES[difficulty];
    // Keep 100 HP baseline cleanly intact on Easy/Normal, with moderate scaling on Hard/Very Hard
    const hpMult =
      difficulty === 'hard' ? 1.2 : difficulty === 'very_hard' ? 1.4 : 1.0;
    this.maxHp = Math.round(this.roleCfg.baseHp * hpMult);
    this.hp = this.maxHp;
    this.attackCooldownTimer = 0.35 + Math.random() * 0.45 * diff.bossCooldownScale;
  }

  public getDifficultyDmgMult(): number {
    if (this.difficulty === 'easy') return 0.82;
    if (this.difficulty === 'hard') return 1.2;
    if (this.difficulty === 'very_hard') return 1.38;
    return 1.0;
  }

  public triggerSoldierAttack(duration = 0.34) {
    this.swingDuration = duration;
    this.swingRemaining = duration;
    this.triggerAnim('attack_c1', duration, 'right');
  }

  protected override buildVisualRig() {
    super.buildVisualRig();

    const scale = this.roleCfg.scale;
    const isCavalry = this.role === 'cavalry';
    if (isCavalry) {
      this.shadowPlane.scale.set(scale * 1.12, scale * 1.85, 1);
    } else {
      this.shadowPlane.scale.setScalar(scale * 0.96);
    }
    this.auraRing.scale.setScalar(isCavalry ? scale * 1.35 : scale);

    const roleHex =
      this.role === 'commander'
        ? 0xef4444
        : this.role === 'cavalry'
          ? 0x2563eb
          : this.role === 'archer'
            ? 0x22c55e
            : this.role === 'mage'
              ? 0xa855f7
              : this.role === 'shield'
                ? 0xf59e0b
                : 0xdc2626;
    this.baseRoleColorHex = roleHex;

    this.auraRing.material.color.setHex(roleHex);
    this.auraRing.material.opacity = this.role === 'commander' ? 0.55 : isCavalry ? 0.42 : 0.28;
    this.iceCageGroup.scale.setScalar(scale * (isCavalry ? 1.25 : 0.95));
    this.stunHaloGroup.scale.setScalar(scale * (isCavalry ? 1.15 : 0.95));

    this.bodyPivot.clear();
    this.materialsToFlash = [];
    this.originalEmissives = [];
    this.soldierRoot = new THREE.Group();
    this.soldierRoot.scale.setScalar(scale);
    this.bodyPivot.add(this.soldierRoot);

    const g = getSoldierGeo();

    // Anime knight role palette
    const armorColor =
      this.role === 'commander'
        ? 0x450a0a
        : isCavalry
          ? 0xcbd5e1 // gleaming silver-steel plate for heroic blue cavalry
          : this.role === 'shield'
            ? 0x475569
            : this.role === 'archer'
              ? 0x166534 // rich forest green
              : this.role === 'mage'
                ? 0x2e1065
                : 0x94a3b8; // bright knight steel

    const surcoatColor =
      this.role === 'commander'
        ? 0x991b1b
        : isCavalry
          ? 0x1d4ed8 // deep royal heroic blue
          : this.role === 'archer'
            ? 0x22c55e // vibrant green tunic
            : this.role === 'mage'
              ? 0x6b21a8
              : this.role === 'shield'
                ? 0xb45309
                : 0xb91c1c; // crimson knight tunic

    const trimColor =
      this.role === 'commander'
        ? 0xfbbf24
        : isCavalry
          ? 0xfacc15 // royal gold trim on blue knight
          : this.role === 'shield'
            ? 0xf59e0b
            : this.role === 'archer'
              ? 0x4ade80 // emerald green trim
              : this.role === 'mage'
                ? 0xc084fc
                : 0xef4444;
    this.baseTrimColorHex = trimColor;

    const visorColor =
      this.role === 'commander'
        ? 0xfef08a
        : isCavalry
          ? 0x60a5fa
          : this.role === 'archer'
            ? 0x4ade80
            : this.role === 'mage'
              ? 0xe879f9
              : this.role === 'shield'
                ? 0xfbbf24
                : 0xf87171;

    const armorMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: armorColor,
        roughness: isCavalry ? 0.34 : 0.44,
        metalness: isCavalry ? 0.68 : 0.56,
      })
    );
    const surcoatMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: surcoatColor,
        roughness: 0.62,
        metalness: 0.16,
      })
    );
    this.outfitTrimMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: trimColor,
        emissive: trimColor,
        emissiveIntensity: 0.18,
        roughness: 0.32,
        metalness: 0.76,
      })
    );
    const darkMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.72,
        metalness: 0.3,
      })
    );
    const glowMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: visorColor,
        emissive: visorColor,
        emissiveIntensity: 1.0,
        roughness: 0.22,
      })
    );
    this.chestCoreMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: roleHex,
        emissive: roleHex,
        emissiveIntensity: 1.05,
        roughness: 0.2,
        metalness: 0.35,
      })
    );

    this.riderRoot = new THREE.Group();
    if (isCavalry) {
      this.buildWarhorse(g, trimColor);
      // Seat knight rider snugly in saddle
      this.riderRoot.position.set(0, 0.86, 0.04);
      this.riderRoot.scale.setScalar(0.9);
    } else {
      this.horseGroup = null;
      this.horseHeadGroup = null;
      this.horseTailMesh = null;
      this.horseLegFL = null;
      this.horseLegFR = null;
      this.horseLegBL = null;
      this.horseLegBR = null;
    }
    this.soldierRoot.add(this.riderRoot);

    // Legs (pivoted at hip y = 0.64)
    this.soldierLeftLegPivot = new THREE.Group();
    this.soldierLeftLegPivot.position.set(-0.14, 0.64, 0);
    const lLeg = new THREE.Mesh(g.limb, darkMat);
    lLeg.position.y = -0.3;
    const lGreave = new THREE.Mesh(g.limb, armorMat);
    lGreave.position.y = -0.34;
    lGreave.scale.set(1.12, 0.56, 1.12);
    const lBoot = new THREE.Mesh(g.boot, darkMat);
    lBoot.position.set(0, -0.58, -0.04);
    this.soldierLeftLegPivot.add(lLeg, lGreave, lBoot);

    this.soldierRightLegPivot = new THREE.Group();
    this.soldierRightLegPivot.position.set(0.14, 0.64, 0);
    const rLeg = new THREE.Mesh(g.limb, darkMat);
    rLeg.position.y = -0.3;
    const rGreave = new THREE.Mesh(g.limb, armorMat);
    rGreave.position.y = -0.34;
    rGreave.scale.set(1.12, 0.56, 1.12);
    const rBoot = new THREE.Mesh(g.boot, darkMat);
    rBoot.position.set(0, -0.58, -0.04);
    this.soldierRightLegPivot.add(rLeg, rGreave, rBoot);

    if (isCavalry) {
      // Straddle pose over saddle
      this.soldierLeftLegPivot.rotation.z = -0.36;
      this.soldierRightLegPivot.rotation.z = 0.36;
      this.soldierLeftLegPivot.rotation.x = -0.22;
      this.soldierRightLegPivot.rotation.x = -0.22;
    }
    this.riderRoot.add(this.soldierLeftLegPivot, this.soldierRightLegPivot);

    // Torso: Cuirass + Anime Surcoat Tunic + Belt + Chest HP Core Sigil
    this.soldierTorsoGroup = new THREE.Group();
    this.soldierTorsoGroup.position.set(0, 1.02, 0);

    const chest = new THREE.Mesh(g.torso, armorMat);
    chest.castShadow = (this.role === 'commander' || isCavalry) && !this.isSoftwareGl;
    this.soldierTorsoGroup.add(chest);

    const surcoat = new THREE.Mesh(g.surcoat, surcoatMat);
    surcoat.position.y = -0.14;
    this.soldierTorsoGroup.add(surcoat);

    const belt = new THREE.Mesh(g.belt, this.outfitTrimMat);
    belt.position.y = -0.24;
    this.soldierTorsoGroup.add(belt);

    // Chest armor HP core gem (reflects HP on outfit!)
    const chestCore = new THREE.Mesh(g.chestCore, this.chestCoreMat);
    chestCore.position.set(0, 0.12, -0.19);
    chestCore.scale.set(1.0, 1.25, 0.55);
    this.soldierTorsoGroup.add(chestCore);

    // Cape on back (+Z)
    const capeColor =
      this.role === 'commander'
        ? 0x991b1b
        : isCavalry
          ? 0x1e40af
          : this.role === 'archer'
            ? 0x15803d
            : this.role === 'mage'
              ? 0x4c1d95
              : 0x7f1d1d;
    const capeMat = new THREE.MeshStandardMaterial({
      color: capeColor,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    this.capeMesh = new THREE.Mesh(g.cape, capeMat);
    this.capeMesh.position.set(0, -0.08, 0.21);
    this.capeMesh.rotation.x = isCavalry ? 0.34 : 0.14;
    this.soldierTorsoGroup.add(this.capeMesh);

    // Archer quiver packed with emerald-fletched arrows
    if (this.role === 'archer') {
      const quiver = new THREE.Mesh(g.quiver, darkMat);
      quiver.position.set(0.18, 0.08, 0.23);
      quiver.rotation.z = -0.35;
      quiver.rotation.x = 0.18;
      this.soldierTorsoGroup.add(quiver);
      for (let a = -1; a <= 1; a++) {
        const shaft = new THREE.Mesh(g.arrowShaft, glowMat);
        shaft.position.set(0.18 + a * 0.032, 0.32, 0.25);
        shaft.rotation.z = -0.35;
        this.soldierTorsoGroup.add(shaft);
      }
    }

    // Layered Knight Pauldrons with colored trim rim
    for (const sx of [-0.35, 0.35]) {
      const pauldron = new THREE.Mesh(
        g.pauldron,
        this.role === 'shield' || this.role === 'commander' || isCavalry ? this.outfitTrimMat : armorMat
      );
      pauldron.position.set(sx, 0.27, 0);
      pauldron.scale.set(
        this.role === 'commander' || this.role === 'shield' ? 1.28 : 1.08,
        0.92,
        1.12
      );
      const pauldronRim = new THREE.Mesh(g.pauldron, surcoatMat);
      pauldronRim.position.set(sx * 1.04, 0.21, 0);
      pauldronRim.scale.set(0.88, 0.55, 0.92);
      this.soldierTorsoGroup.add(pauldron, pauldronRim);
    }
    this.riderRoot.add(this.soldierTorsoGroup);

    // Anime Knight Head & Visored Helmet
    this.soldierHeadGroup = new THREE.Group();
    this.soldierHeadGroup.position.set(0, 1.56, 0);
    const headMesh = new THREE.Mesh(g.head, darkMat);
    const helm = new THREE.Mesh(g.helmDome, isCavalry ? armorMat : this.role === 'archer' ? surcoatMat : armorMat);
    helm.position.y = 0.03;

    const visor = new THREE.Mesh(g.helmVisor, isCavalry || this.role === 'commander' ? this.outfitTrimMat : armorMat);
    visor.position.set(0, -0.02, -0.17);
    const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.1), glowMat);
    eyeSlit.position.set(0, -0.01, -0.2);

    this.soldierHeadGroup.add(headMesh, helm, visor, eyeSlit);
    for (const sx of [-0.19, 0.19]) {
      const cheek = new THREE.Mesh(g.helmCheek, armorMat);
      cheek.position.set(sx, -0.06, -0.04);
      this.soldierHeadGroup.add(cheek);
    }

    if (this.role === 'swordsman' || this.role === 'commander' || isCavalry || this.role === 'archer') {
      const plumeMat = isCavalry || this.role === 'archer' ? glowMat : surcoatMat;
      const plume = new THREE.Mesh(g.helmPlume, plumeMat);
      plume.position.set(0, 0.3, 0.04);
      plume.rotation.x = -0.22;
      this.soldierHeadGroup.add(plume);
    }
    if (this.role === 'commander' || isCavalry) {
      for (const sx of [-0.21, 0.21]) {
        const wing = new THREE.Mesh(
          new THREE.ConeGeometry(0.052, 0.32, 6),
          isCavalry ? glowMat : this.outfitTrimMat
        );
        wing.position.set(sx, 0.22, 0.02);
        wing.rotation.z = sx > 0 ? -0.52 : 0.52;
        wing.rotation.x = -0.25;
        this.soldierHeadGroup.add(wing);
      }
    }
    this.riderRoot.add(this.soldierHeadGroup);

    // Left Arm + Shield (Tower Shield for shield, Royal Kite Shield for cavalry)
    this.soldierLeftArmPivot = new THREE.Group();
    this.soldierLeftArmPivot.position.set(-0.36, 1.28, 0);
    const lArm = new THREE.Mesh(g.limb, armorMat);
    lArm.position.y = -0.25;
    lArm.scale.set(0.84, 0.88, 0.84);
    this.soldierLeftArmPivot.add(lArm);

    if (this.role === 'shield') {
      const shield = new THREE.Mesh(g.shieldBody, armorMat);
      shield.position.set(-0.14, -0.28, -0.22);
      const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.14), this.outfitTrimMat);
      shieldRim.position.set(-0.15, -0.28, -0.22);
      this.soldierLeftArmPivot.add(shield, shieldRim);
      this.soldierLeftArmPivot.rotation.x = -0.45;
    } else if (isCavalry) {
      const kite = new THREE.Mesh(g.kiteShield, surcoatMat);
      kite.position.set(-0.14, -0.24, -0.22);
      const kiteRim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.1), this.outfitTrimMat);
      kiteRim.position.set(-0.15, -0.24, -0.22);
      this.soldierLeftArmPivot.add(kite, kiteRim);
      this.soldierLeftArmPivot.rotation.x = -0.52;
    }
    this.riderRoot.add(this.soldierLeftArmPivot);

    // Right Arm + Role Weapon
    this.soldierRightArmPivot = new THREE.Group();
    this.soldierRightArmPivot.position.set(0.36, 1.28, 0);
    const rArm = new THREE.Mesh(g.limb, armorMat);
    rArm.position.y = -0.25;
    rArm.scale.set(0.84, 0.88, 0.84);
    this.soldierRightArmPivot.add(rArm);

    if (this.role === 'swordsman' || this.role === 'commander' || this.role === 'shield') {
      const bladeLen = this.role === 'commander' ? 1.32 : this.role === 'shield' ? 0.74 : 1.02;
      const guard = new THREE.Mesh(g.swordGuard, this.outfitTrimMat);
      guard.position.set(0, -0.52, -0.18);
      const blade = new THREE.Mesh(
        g.swordBlade,
        this.role === 'commander' ? glowMat : armorMat
      );
      blade.scale.set(1, bladeLen, 1);
      blade.position.set(0, -0.52 - 0.44 * bladeLen, -0.35);
      blade.rotation.x = -0.55;
      this.soldierRightArmPivot.add(guard, blade);
    } else if (this.role === 'archer') {
      const bow = new THREE.Mesh(g.crossbowLimb, glowMat);
      bow.position.set(0, -0.46, -0.32);
      bow.rotation.x = Math.PI / 2;
      bow.rotation.z = Math.PI / 2;
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.58), darkMat);
      stock.position.set(0, -0.46, -0.28);
      const loadedBolt = new THREE.Mesh(g.arrowShaft, glowMat);
      loadedBolt.rotation.x = Math.PI / 2;
      loadedBolt.position.set(0, -0.41, -0.42);
      this.soldierRightArmPivot.add(bow, stock, loadedBolt);
      this.soldierRightArmPivot.rotation.x = -1.25;
    } else if (this.role === 'mage') {
      const staff = new THREE.Mesh(g.staffShaft, darkMat);
      staff.position.set(0, -0.15, -0.26);
      staff.rotation.x = 0.28;
      const orb = new THREE.Mesh(g.staffOrb, glowMat);
      orb.position.set(0, 0.58, -0.46);
      this.soldierRightArmPivot.add(staff, orb);
    } else if (isCavalry) {
      // Heroic Royal-Blue Cavalry Jousting Lance + Blue Pennant
      const lanceGroup = new THREE.Group();
      lanceGroup.position.set(0.06, -0.42, -0.28);
      lanceGroup.rotation.x = -Math.PI * 0.44;
      const shaft = new THREE.Mesh(g.lanceShaft, armorMat);
      shaft.position.y = 0.52;
      const tip = new THREE.Mesh(g.lanceCone, glowMat);
      tip.position.y = 1.88;
      const handGuard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 8), this.outfitTrimMat);
      handGuard.position.y = -0.12;
      const pennant = new THREE.Mesh(
        g.lancePennant,
        new THREE.MeshStandardMaterial({
          color: 0x2563eb,
          emissive: 0x1d4ed8,
          emissiveIntensity: 0.35,
          side: THREE.DoubleSide,
          roughness: 0.65,
        })
      );
      pennant.position.set(0, 1.48, 0.2);
      pennant.rotation.y = Math.PI / 2;
      lanceGroup.add(shaft, tip, handGuard, pennant);
      this.soldierRightArmPivot.add(lanceGroup);
      this.soldierRightArmPivot.rotation.x = -0.18;
    }
    this.riderRoot.add(this.soldierRightArmPivot);

    // Always-visible 100 HP overhead gauge with 25%-HP ticks matching knight role color
    this.overheadHpGroup = new THREE.Group();
    this.overheadHpGroup.position.set(0, this.roleCfg.height + 0.34, 0);
    this.overheadHpGroup.visible = true;
    const bgMesh = new THREE.Mesh(
      g.hpBg,
      new THREE.MeshBasicMaterial({
        map: getHpBarBgTexture(),
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.overheadHpMat = new THREE.MeshBasicMaterial({
      color: roleHex,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.overheadHpFill = new THREE.Mesh(g.hpFill, this.overheadHpMat);
    this.overheadHpFill.position.z = 0.006;
    this.overheadHpGroup.add(bgMesh, this.overheadHpFill);
    this.add(this.overheadHpGroup);
  }

  private buildWarhorse(g: SoldierSharedGeoCache, trimColor: number) {
    const horseGroup = new THREE.Group();
    this.horseGroup = horseGroup;

    // Heroic royal-blue warhorse barding + gleaming white/silver steed coat
    const coatMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0, // noble white-silver charger
        roughness: 0.62,
        metalness: 0.14,
      })
    );
    const bardingBlueMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8, // heroic royal blue
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.22,
        roughness: 0.48,
        metalness: 0.32,
      })
    );
    const steelBlueMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        roughness: 0.3,
        metalness: 0.78,
      })
    );
    const goldMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: trimColor,
        roughness: 0.34,
        metalness: 0.82,
      })
    );
    const maneMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.72,
      })
    );
    const horseEyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Muscular horse torso barrel (aligned along Z, forward = -Z)
    const barrel = new THREE.Mesh(g.horseBody, coatMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.94, 0.04);
    barrel.castShadow = !this.isSoftwareGl;
    horseGroup.add(barrel);

    // Royal blue caparison blanket draped over horse back & flanks
    const caparison = new THREE.Mesh(g.horseCaparison, bardingBlueMat);
    caparison.position.set(0, 0.9, 0.05);
    const caparisonGold = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 1.38), goldMat);
    caparisonGold.position.set(0, 0.61, 0.05);
    horseGroup.add(caparison, caparisonGold);

    // Armored horse chest & rump curves
    const chest = new THREE.Mesh(g.horseChestPlate, steelBlueMat);
    chest.position.set(0, 0.96, -0.58);
    chest.scale.set(0.96, 1.0, 0.92);
    const rump = new THREE.Mesh(g.horseChestPlate, coatMat);
    rump.position.set(0, 0.95, 0.56);
    rump.scale.set(0.95, 0.96, 0.95);
    const saddle = new THREE.Mesh(g.saddle, goldMat);
    saddle.position.set(0, 1.28, 0.04);
    horseGroup.add(chest, rump, saddle);

    // Neck + Head Group (angled proudly forward toward -Z)
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 1.14, -0.58);
    const neck = new THREE.Mesh(g.horseNeck, coatMat);
    neck.position.set(0, 0.25, -0.14);
    neck.rotation.x = 0.55;
    const mane = new THREE.Mesh(g.horseMane, maneMat);
    mane.position.set(0, 0.3, -0.02);
    mane.rotation.x = 0.55;
    neckPivot.add(neck, mane);

    const head = new THREE.Mesh(g.horseHead, coatMat);
    head.position.set(0, 0.54, -0.34);
    head.rotation.x = 0.32;
    const chamfron = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.42), steelBlueMat);
    chamfron.position.set(0, 0.61, -0.36);
    chamfron.rotation.x = 0.32;
    const snout = new THREE.Mesh(g.horseSnout, coatMat);
    snout.position.set(0, 0.42, -0.58);
    snout.rotation.x = 0.35;
    neckPivot.add(head, chamfron, snout);

    for (const sx of [-0.09, 0.09]) {
      const ear = new THREE.Mesh(g.horseEar, coatMat);
      ear.position.set(sx, 0.72, -0.22);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.06), horseEyeMat);
      eye.position.set(sx * 1.28, 0.56, -0.44);
      neckPivot.add(ear, eye);
    }
    this.horseHeadGroup = neckPivot;
    horseGroup.add(neckPivot);

    // Flowing silver tail
    const tail = new THREE.Mesh(g.horseTail, maneMat);
    tail.position.set(0, 0.88, 0.94);
    tail.rotation.x = -0.62;
    this.horseTailMesh = tail;
    horseGroup.add(tail);

    // 4 Articulated Legs
    const makeHorseLeg = (lx: number, lz: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.72, lz);
      const legMesh = new THREE.Mesh(g.horseLeg, coatMat);
      legMesh.position.y = -0.34;
      const greave = new THREE.Mesh(g.horseLeg, steelBlueMat);
      greave.position.y = -0.22;
      greave.scale.set(1.14, 0.5, 1.14);
      const hoof = new THREE.Mesh(g.horseHoof, goldMat);
      hoof.position.y = -0.68;
      pivot.add(legMesh, greave, hoof);
      horseGroup.add(pivot);
      return pivot;
    };
    this.horseLegFL = makeHorseLeg(-0.23, -0.5);
    this.horseLegFR = makeHorseLeg(0.23, -0.5);
    this.horseLegBL = makeHorseLeg(-0.23, 0.52);
    this.horseLegBR = makeHorseLeg(0.23, 0.52);

    this.soldierRoot.add(horseGroup);
  }

  public override applyDamage(
    amount: number,
    sourceId: string,
    isHeavy = false,
    hitWorldDir?: THREE.Vector3
  ): number {
    let adjusted = amount;
    if (
      this.role === 'shield' &&
      !isHeavy &&
      this.stunRemaining <= 0 &&
      this.frozenRemaining <= 0 &&
      this.trappedRemaining <= 0 &&
      amount > 0
    ) {
      adjusted = Math.max(0.5, Math.round(amount * 0.7 * 10) / 10);
    }

    if (sourceId && sourceId !== this.fighterId) {
      this.aggroTargetId = sourceId;
      this.aggroTimer = 4.2;
    }

    return super.applyDamage(adjusted, sourceId, isHeavy, hitWorldDir);
  }

  public override applyKnockback(dir: THREE.Vector3, impulse: number, liftVy = 0) {
    const scale =
      this.role === 'commander'
        ? 0.45
        : this.role === 'cavalry'
          ? 0.52
          : this.role === 'shield'
            ? 0.6
            : 0.92;
    super.applyKnockback(dir, impulse * scale, liftVy * scale);
  }

  public override getMoveSpeed(): number {
    if (
      this.frozenRemaining > 0 ||
      this.stunRemaining > 0 ||
      this.trappedRemaining > 0 ||
      this.hp <= 0
    ) {
      return 0;
    }
    let spd = this.roleCfg.moveSpeed;
    if (this.difficulty === 'hard') spd *= 1.08;
    if (this.difficulty === 'very_hard') spd *= 1.18;
    if (this.slowRemaining > 0) spd *= 1 - this.slowFactor;
    return spd;
  }

  public getWeaponOriginWorld(out: THREE.Vector3): THREE.Vector3 {
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const yOff = this.role === 'cavalry' ? 1.85 : 1.28 * this.roleCfg.scale;
    const reach = this.role === 'cavalry' ? 1.15 : 0.72;
    return out.set(
      this.position.x + fwdX * reach,
      this.position.y + yOff,
      this.position.z + fwdZ * reach
    );
  }

  public faceOverheadBarTowardCamera(cameraPos: THREE.Vector3) {
    if (!this.overheadHpGroup.visible) return;
    this.overheadHpGroup.lookAt(cameraPos);
  }

  protected override updateVisualPose(dt: number) {
    if (this.hp <= 0) {
      this.defeatElapsed += dt;
      this.overheadHpGroup.visible = false;
      this.auraRing.visible = false;
      this.iceCageGroup.visible = false;
      this.stunHaloGroup.visible = false;
      const sinkT = Math.min(1, this.defeatElapsed / 0.55);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(0, Math.PI * 0.46, sinkT);
      this.bodyPivot.position.y = -sinkT * 0.55;
      return;
    }

    const hpRatio = Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
    // Always display 100-HP bar cleanly and reflect HP directly on chest sigil & armor trim
    this.overheadHpGroup.visible = true;
    const fillScale = Math.max(0.02, hpRatio);
    this.overheadHpFill.scale.x = fillScale;
    this.overheadHpFill.position.x = -0.45 * (1 - fillScale);

    if (hpRatio > 0.55) {
      this.overheadHpMat.color.setHex(this.baseRoleColorHex);
      if (this.hitFlashTimer <= 0) {
        this.chestCoreMat.color.setHex(this.baseRoleColorHex);
        this.chestCoreMat.emissive.setHex(this.baseRoleColorHex);
        this.chestCoreMat.emissiveIntensity = 0.55 + hpRatio * 0.75;
        this.outfitTrimMat.emissive.setHex(this.baseTrimColorHex);
        this.outfitTrimMat.emissiveIntensity = 0.14 + hpRatio * 0.16;
      }
    } else if (hpRatio > 0.28) {
      this.overheadHpMat.color.setHex(0xf59e0b);
      if (this.hitFlashTimer <= 0) {
        this.chestCoreMat.color.setHex(0xf59e0b);
        this.chestCoreMat.emissive.setHex(0xf59e0b);
        this.chestCoreMat.emissiveIntensity = 0.75;
        this.outfitTrimMat.emissive.setHex(0xf59e0b);
        this.outfitTrimMat.emissiveIntensity = 0.25;
      }
    } else {
      const pulse = 0.65 + Math.abs(Math.sin(this.animElapsed * 9.5)) * 0.6;
      this.overheadHpMat.color.setHex(0xef4444);
      if (this.hitFlashTimer <= 0) {
        this.chestCoreMat.color.setHex(0xef4444);
        this.chestCoreMat.emissive.setHex(0xef4444);
        this.chestCoreMat.emissiveIntensity = pulse;
        this.outfitTrimMat.emissive.setHex(0xef4444);
        this.outfitTrimMat.emissiveIntensity = 0.35 * pulse;
      }
    }

    if (this.frozenRemaining > 0) {
      return;
    }

    this.animElapsed += dt;
    if (this.animLockRemaining > 0) {
      this.animLockRemaining = Math.max(0, this.animLockRemaining - dt);
      if (this.animLockRemaining <= 0) {
        this.animState = 'idle';
      }
    }
    if (this.swingRemaining > 0) {
      this.swingRemaining = Math.max(0, this.swingRemaining - dt);
    }

    if (this.hydroBubbleTrapRemaining > 0) {
      const f = this.animElapsed * 5.2;
      this.soldierLeftArmPivot.rotation.x = -1.6 + Math.sin(f) * 0.65;
      this.soldierRightArmPivot.rotation.x = -1.6 + Math.cos(f * 1.1) * 0.65;
      this.soldierLeftLegPivot.rotation.x = Math.sin(f * 1.2) * 0.45;
      this.soldierRightLegPivot.rotation.x = -Math.sin(f * 1.2) * 0.45;
      this.bodyPivot.rotation.z = Math.sin(f * 0.7) * 0.14;
      return;
    }

    if (this.stunRemaining > 0 || this.trappedRemaining > 0) {
      this.bodyPivot.rotation.z = Math.sin(this.animElapsed * 7) * 0.12;
      this.bodyPivot.rotation.x = 0.16;
      return;
    }

    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(
      this.bodyPivot.rotation.z,
      this.hitRecoilRoll * 0.75,
      10 * dt
    );
    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(
      this.bodyPivot.rotation.x,
      this.hitRecoilPitch * 0.75,
      10 * dt
    );

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const moving = speed > 0.55;

    if (this.role === 'cavalry' && this.horseGroup) {
      const gallop = this.animElapsed * (moving ? 13.5 : 2.6);
      const legAmp = moving ? 0.68 : 0.04;
      if (this.horseLegFL) this.horseLegFL.rotation.x = Math.sin(gallop) * legAmp;
      if (this.horseLegFR) this.horseLegFR.rotation.x = Math.sin(gallop + 0.55) * legAmp;
      if (this.horseLegBL) this.horseLegBL.rotation.x = -Math.sin(gallop + 0.2) * legAmp;
      if (this.horseLegBR) this.horseLegBR.rotation.x = -Math.sin(gallop + 0.75) * legAmp;

      // Subtle horse gallop pitch & bounce
      this.horseGroup.position.y = moving ? Math.abs(Math.sin(gallop)) * 0.12 : 0;
      this.horseGroup.rotation.x = moving ? Math.sin(gallop + 1.1) * 0.065 : 0;
      this.riderRoot.position.y = 0.86 + (moving ? Math.abs(Math.sin(gallop)) * 0.13 : 0);
      if (this.horseHeadGroup) {
        this.horseHeadGroup.rotation.x = moving ? Math.sin(gallop) * 0.12 : Math.sin(gallop) * 0.04;
      }
      if (this.horseTailMesh) {
        this.horseTailMesh.rotation.x = -0.62 - (moving ? 0.25 + Math.sin(gallop * 1.2) * 0.15 : Math.sin(gallop) * 0.05);
      }
      if (this.capeMesh) {
        this.capeMesh.rotation.x = 0.34 + (moving ? 0.28 + Math.sin(gallop) * 0.12 : Math.sin(gallop) * 0.04);
      }

      if (this.swingRemaining > 0) {
        const p = 1 - this.swingRemaining / Math.max(0.05, this.swingDuration);
        // Lance thrust forward
        this.soldierRightArmPivot.rotation.x = -0.25 - Math.sin(p * Math.PI) * 0.65;
        this.soldierRightArmPivot.position.z = -Math.sin(p * Math.PI) * 0.28;
      } else {
        this.soldierRightArmPivot.rotation.x = -0.18 + (moving ? Math.sin(gallop) * 0.08 : 0);
        this.soldierRightArmPivot.position.z = 0;
      }
      return;
    }

    const stride = this.animElapsed * (moving ? 9.5 : 2.2);
    const legAmp = moving ? 0.58 : 0.04;

    this.soldierLeftLegPivot.rotation.x = Math.sin(stride) * legAmp;
    this.soldierRightLegPivot.rotation.x = -Math.sin(stride) * legAmp;

    if (this.capeMesh) {
      this.capeMesh.rotation.x = 0.14 + (moving ? 0.22 + Math.sin(stride) * 0.08 : Math.sin(stride) * 0.03);
    }

    if (this.role === 'shield') {
      this.soldierLeftArmPivot.rotation.x = -0.45 + (moving ? Math.cos(stride) * 0.08 : 0);
    } else {
      this.soldierLeftArmPivot.rotation.x = moving ? -Math.sin(stride) * 0.45 : Math.sin(stride) * 0.06;
    }

    if (this.swingRemaining > 0) {
      const p = 1 - this.swingRemaining / Math.max(0.05, this.swingDuration);
      if (this.role === 'archer') {
        this.soldierRightArmPivot.rotation.x = -1.35 + Math.sin(p * Math.PI) * 0.25;
      } else if (this.role === 'mage') {
        this.soldierRightArmPivot.rotation.x = -1.75 * Math.sin(p * Math.PI);
      } else {
        this.soldierRightArmPivot.rotation.x = -2.1 + p * 2.4;
      }
    } else if (this.role === 'archer') {
      this.soldierRightArmPivot.rotation.x = -1.25 + (moving ? Math.sin(stride) * 0.12 : 0);
    } else {
      this.soldierRightArmPivot.rotation.x = moving ? Math.sin(stride) * 0.45 : -0.15 + Math.sin(stride) * 0.05;
    }
  }
}
