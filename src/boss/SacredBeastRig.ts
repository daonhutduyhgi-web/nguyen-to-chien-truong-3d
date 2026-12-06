import * as THREE from 'three';
import { PVE_DIFFICULTIES, SACRED_BEASTS } from '../constants';
import { FighterRig } from '../entities/FighterRig';
import {
  BeastDef,
  BossHudSnapshot,
  PveDifficulty,
  SacredBeastId,
} from '../types';

const _fwdTmp = new THREE.Vector3();

export class SacredBeastRig extends FighterRig {
  public readonly beastId: SacredBeastId;
  public readonly beastDef: BeastDef;
  public difficulty: PveDifficulty = 'normal';
  public bossLevel = 45;
  public bossPhase: 1 | 2 | 3 = 1;

  // Boss defensive, dodge, revive & telegraph state
  public isDefending = false;
  public defendTimer = 0;
  public defendReduction = 0.6;
  public dodgeTimer = 0;
  public revivedOnce = false;
  public telegraphLabel = '';
  public telegraphTimer = 0;
  public telegraphDuration = 0;
  public activeSkillAnim: 'idle' | 'combo' | 'skill' | 'roar' | 'dive' | 'defend' | 'revive' = 'idle';
  public activeSkillAnimTimer = 0;
  public activeComboIndex = 1;

  // Callbacks to GameManager / SacredBeastCombat
  public onBossDefenseCounter: ((attackerId: string) => void) | null = null;
  public onBossPhaseChange: ((newPhase: 1 | 2 | 3) => void) | null = null;
  public onBossNirvanaRevive: (() => void) | null = null;

  // Animated 3D anatomical sub-parts
  private beastRoot = new THREE.Group();
  private beastSegments: THREE.Group[] = [];
  private beastHead = new THREE.Group();
  private beastTailSegments: THREE.Group[] = [];
  private beastLegs: THREE.Group[] = [];
  private beastLeftWing = new THREE.Group();
  private beastRightWing = new THREE.Group();
  private serpentGroup = new THREE.Group();
  private serpentHead = new THREE.Group();
  private serpentNeckSegments: THREE.Group[] = [];
  private shellRunes: THREE.Mesh[] = [];

  // Shared Boss VFX overlays
  private defenseShieldGroup = new THREE.Group();
  private defenseShieldMat!: THREE.MeshPhysicalMaterial;
  private enrageAuraGroup = new THREE.Group();
  private enrageRingMat!: THREE.MeshBasicMaterial;
  private telegraphRing!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private telegraphFill!: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;

  private animElapsed = 0;

  constructor(
    beastId: SacredBeastId,
    difficulty: PveDifficulty = 'normal',
    isSoftwareGl = false
  ) {
    const def = SACRED_BEASTS[beastId];
    super('boss', def.name, def.mappedElement, false, isSoftwareGl, true);
    this.beastId = beastId;
    this.beastDef = def;
    this.radius = beastId === 'xuanwu' ? 1.85 : 1.55;
    this.height = beastId === 'zhuque' ? 3.5 : 3.1;
    this.stunHaloHeightOffset = beastId === 'zhuque' ? 3.9 : 3.55;

    this.cooldowns = {
      BASIC: 0,
      S1: 1.4,
      S2: 2.5,
      S3: 4.0,
      S4: 3.2,
      S5: 5.5,
    };

    this.buildVisualRig();
    this.setDifficulty(difficulty);
  }

  public setDifficulty(difficulty: PveDifficulty) {
    this.difficulty = difficulty;
    const diffCfg = PVE_DIFFICULTIES[difficulty];
    this.bossLevel = diffCfg.level;
    this.maxHp = Math.round(this.beastDef.baseHp * diffCfg.bossHpMult);
    this.hp = this.maxHp;
    this.bossPhase = 1;
    this.revivedOnce = false;
  }

  public getDmgMultiplier(): number {
    const diffMult = PVE_DIFFICULTIES[this.difficulty].bossDmgMult;
    const phaseMult = this.bossPhase === 3 ? 1.25 : this.bossPhase === 2 ? 1.1 : 1.0;
    return diffMult * phaseMult;
  }

  public getCooldownScale(): number {
    const diffScale = PVE_DIFFICULTIES[this.difficulty].bossCooldownScale;
    const enrageScale = this.bossPhase === 3 ? 0.78 : this.bossPhase === 2 ? 0.9 : 1.0;
    return diffScale * enrageScale;
  }

  public resetForMatch(pos: THREE.Vector3, yaw: number) {
    super.resetForMatch(pos, yaw);
    this.setDifficulty(this.difficulty);
    this.bossPhase = 1;
    this.isDefending = false;
    this.defendTimer = 0;
    this.dodgeTimer = 0;
    this.revivedOnce = false;
    this.telegraphLabel = '';
    this.telegraphTimer = 0;
    this.telegraphDuration = 0;
    this.activeSkillAnim = 'idle';
    this.activeSkillAnimTimer = 0;
    this.cooldowns = {
      BASIC: 0,
      S1: 1.2,
      S2: 2.4,
      S3: 3.6,
      S4: 3.0,
      S5: 5.2,
    };
    this.defenseShieldGroup.visible = false;
    this.enrageAuraGroup.visible = false;
    this.telegraphRing.visible = false;
    this.telegraphFill.visible = false;
  }

  public startDefense(duration: number, reduction: number) {
    this.isDefending = true;
    this.defendTimer = duration;
    this.defendReduction = reduction;
    this.activeSkillAnim = 'defend';
    this.activeSkillAnimTimer = Math.min(duration, 1.0);
  }

  public startTelegraph(label: string, duration: number, targetWorldPos?: THREE.Vector3) {
    this.telegraphLabel = label;
    this.telegraphTimer = duration;
    this.telegraphDuration = duration;
    if (targetWorldPos) {
      const local = targetWorldPos.clone().sub(this.position);
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw);
      this.telegraphRing.position.set(local.x, -this.position.y + 0.05, local.z);
      this.telegraphFill.position.set(local.x, -this.position.y + 0.045, local.z);
    } else {
      this.telegraphRing.position.set(0, -this.position.y + 0.05, 0);
      this.telegraphFill.position.set(0, -this.position.y + 0.045, 0);
    }
  }

  public clearTelegraph() {
    this.telegraphLabel = '';
    this.telegraphTimer = 0;
    this.telegraphDuration = 0;
    this.telegraphRing.visible = false;
    this.telegraphFill.visible = false;
  }

  public triggerBeastAnim(
    kind: 'combo' | 'skill' | 'roar' | 'dive' | 'defend' | 'revive',
    duration = 0.45,
    comboIdx = 1
  ) {
    this.activeSkillAnim = kind;
    this.activeSkillAnimTimer = duration;
    this.activeComboIndex = comboIdx;
  }

  protected override buildVisualRig() {
    super.buildVisualRig();

    // Scale ground shadow, aura ring & freeze cage for giant boss silhouette
    this.shadowPlane.scale.setScalar(2.4);
    this.auraRing.scale.setScalar(2.5);
    this.auraRing.material.color.setHex(this.beastDef.primaryColor);
    this.iceCageGroup.scale.set(1.85, 1.65, 1.85);
    this.stunHaloGroup.scale.setScalar(1.45);

    // Replace humanoid children inside bodyPivot with the selected Sacred Beast
    this.bodyPivot.clear();
    this.materialsToFlash = [];
    this.originalEmissives = [];
    this.beastSegments = [];
    this.beastTailSegments = [];
    this.beastLegs = [];
    this.serpentNeckSegments = [];
    this.shellRunes = [];
    this.beastRoot = new THREE.Group();
    this.bodyPivot.add(this.beastRoot);

    if (this.beastId === 'qinglong') {
      this.buildQingLongModel();
    } else if (this.beastId === 'baihu') {
      this.buildBaiHuModel();
    } else if (this.beastId === 'zhuque') {
      this.buildZhuQueModel();
    } else {
      this.buildXuanWuModel();
    }

    this.buildDefenseShieldMesh();
    this.buildEnrageAuraMesh();
    this.buildTelegraphIndicator();
  }

  private buildQingLongModel() {
    const scaleMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x15803d,
        emissive: 0x052e16,
        emissiveIntensity: 0.35,
        roughness: 0.36,
        metalness: 0.28,
      })
    );
    const bellyMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x86efac,
        emissive: 0x16a34a,
        emissiveIntensity: 0.4,
        roughness: 0.45,
        metalness: 0.15,
      })
    );
    const jadeGlowMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );
    const hornMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xca8a04,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.65,
      })
    );

    // Sinuous Eastern Dragon body (11 articulated segments)
    const segCount = 11;
    for (let i = 0; i < segCount; i++) {
      const t = i / (segCount - 1);
      const r = THREE.MathUtils.lerp(0.56, 0.18, Math.pow(t, 1.3));
      const seg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), scaleMat);
      body.scale.set(0.95, 0.9, 1.38);
      body.castShadow = !this.isSoftwareGl;
      seg.add(body);

      const belly = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.62, r * 0.58, r * 1.4, 10),
        bellyMat
      );
      belly.rotation.x = Math.PI / 2;
      belly.position.y = -r * 0.32;
      seg.add(belly);

      // Dorsal spine crest
      const spine = new THREE.Mesh(
        new THREE.ConeGeometry(r * 0.26, r * 0.95, 5),
        jadeGlowMat
      );
      spine.position.y = r * 0.9;
      spine.rotation.x = -0.38;
      seg.add(spine);

      this.beastRoot.add(seg);
      this.beastSegments.push(seg);
    }

    // Dragon Head with horns, snout, whiskers, crimson mouth & golden eyes
    this.beastHead = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 1.05), scaleMat);
    skull.castShadow = !this.isSoftwareGl;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.85), scaleMat);
    snout.position.set(0, -0.06, -0.78);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.2, 0.78), bellyMat);
    jaw.position.set(0, -0.32, -0.72);
    const mouthGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.12, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    mouthGlow.position.set(0, -0.2, -0.68);
    this.beastHead.add(skull, snout, jaw, mouthGlow);

    for (const side of [-1, 1]) {
      // Glowing eye
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      eye.position.set(side * 0.35, 0.14, -0.58);
      this.beastHead.add(eye);

      // Antler dragon horns
      const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.05, 6), hornMat);
      horn1.position.set(side * 0.32, 0.65, 0.28);
      horn1.rotation.set(0.65, 0, -side * 0.32);
      const horn2 = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.55, 5), hornMat);
      horn2.position.set(side * 0.45, 0.85, 0.38);
      horn2.rotation.set(0.25, 0, -side * 0.75);
      this.beastHead.add(horn1, horn2);

      // Long flowing dragon whiskers
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.01, 1.25, 6), hornMat);
      whisker.position.set(side * 0.44, -0.05, -1.22);
      whisker.rotation.set(Math.PI / 2 - 0.28, 0, side * 0.36);
      this.beastHead.add(whisker);

      // Cheek mane fin
      const mane = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 5), jadeGlowMat);
      mane.position.set(side * 0.52, 0.02, 0.15);
      mane.rotation.set(0.9, 0, -side * 0.85);
      this.beastHead.add(mane);
    }
    this.beastRoot.add(this.beastHead);

    // 4 Sharp Dragon Clawed Legs
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const leg = new THREE.Group();
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.72, 8), scaleMat);
      upper.position.y = -0.32;
      upper.rotation.z = side * 0.25;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), bellyMat);
      paw.position.set(side * 0.1, -0.66, -0.08);
      leg.add(upper, paw);
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34, 5), hornMat);
        claw.position.set(side * 0.1 + c * 0.11, -0.7, -0.32);
        claw.rotation.x = -Math.PI * 0.58;
        leg.add(claw);
      }
      this.beastRoot.add(leg);
      this.beastLegs.push(leg);
    }
  }

  private buildBaiHuModel() {
    const whiteFurMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: 0x334155,
        emissiveIntensity: 0.22,
        roughness: 0.42,
        metalness: 0.25,
      })
    );
    const stripeMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.55,
        metalness: 0.3,
      })
    );
    const bladeMetalMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0x94a3b8,
        emissiveIntensity: 0.85,
        roughness: 0.14,
        metalness: 0.92,
      })
    );

    // Muscular Prowling Torso
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.86, 16, 14), whiteFurMat);
    chest.position.set(0, 1.38, -0.55);
    chest.scale.set(1.06, 0.96, 1.28);
    chest.castShadow = !this.isSoftwareGl;

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 1.35, 14), whiteFurMat);
    waist.rotation.x = Math.PI / 2;
    waist.position.set(0, 1.28, 0.38);
    waist.castShadow = !this.isSoftwareGl;
    this.beastRoot.add(chest, waist);

    // Black tiger stripes wrapped across torso
    for (let s = 0; s < 5; s++) {
      const z = -0.75 + s * 0.42;
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.74 - Math.abs(s - 2) * 0.04, 0.055, 6, 18), stripeMat);
      stripe.position.set(0, 1.34, z);
      stripe.scale.set(1.02, 0.94, 0.65);
      this.beastRoot.add(stripe);
    }

    // Metallic back shoulder blades (Bạch Hổ Hành Kim)
    for (const side of [-1, 1]) {
      const shoulderBlade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 4), bladeMetalMat);
      shoulderBlade.position.set(side * 0.72, 1.92, -0.38);
      shoulderBlade.rotation.set(0.45, 0, -side * 0.52);
      this.beastRoot.add(shoulderBlade);
    }

    // Tiger Head
    this.beastHead = new THREE.Group();
    this.beastHead.position.set(0, 1.65, -1.52);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 14), whiteFurMat);
    cranium.scale.set(1.1, 0.95, 1.05);
    cranium.castShadow = !this.isSoftwareGl;
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.56), whiteFurMat);
    muzzle.position.set(0, -0.14, -0.45);
    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.12, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 })
    );
    nose.position.set(0, -0.02, -0.74);
    // Forehead 王 / stripe emblem
    const browStripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.35), stripeMat);
    browStripe.position.set(0, 0.46, -0.2);
    this.beastHead.add(cranium, muzzle, nose, browStripe);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 4), whiteFurMat);
      ear.position.set(side * 0.42, 0.5, 0.12);
      ear.rotation.z = -side * 0.28;
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      eye.position.set(side * 0.24, 0.1, -0.48);
      const cheekMane = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 5), whiteFurMat);
      cheekMane.position.set(side * 0.55, -0.1, 0.05);
      cheekMane.rotation.z = -side * 1.15;
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 5), bladeMetalMat);
      fang.position.set(side * 0.18, -0.32, -0.62);
      fang.rotation.x = Math.PI;
      this.beastHead.add(ear, eye, cheekMane, fang);
    }
    this.beastRoot.add(this.beastHead);

    // 4 Muscular Clawed Tiger Legs
    const legOffsets: [number, number, number][] = [
      [-0.66, 1.05, -0.82],
      [0.66, 1.05, -0.82],
      [-0.62, 1.0, 0.85],
      [0.62, 1.0, 0.85],
    ];
    for (let i = 0; i < 4; i++) {
      const [lx, ly, lz] = legOffsets[i];
      const leg = new THREE.Group();
      leg.position.set(lx, ly, lz);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.92, 10), whiteFurMat);
      limb.position.y = -0.45;
      limb.castShadow = !this.isSoftwareGl;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 12), stripeMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.35;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), whiteFurMat);
      paw.position.set(0, -0.92, -0.08);
      leg.add(limb, band, paw);
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.36, 4), bladeMetalMat);
        claw.position.set(c * 0.12, -0.96, -0.34);
        claw.rotation.x = -Math.PI * 0.56;
        leg.add(claw);
      }
      this.beastRoot.add(leg);
      this.beastLegs.push(leg);
    }

    // Striped Metallic Whip Tail (6 segments)
    for (let t = 0; t < 6; t++) {
      const seg = new THREE.Group();
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13 - t * 0.014, 0.15 - t * 0.014, 0.42, 8),
        t % 2 === 0 ? whiteFurMat : stripeMat
      );
      mesh.rotation.x = Math.PI / 2;
      seg.add(mesh);
      if (t === 5) {
        const tipBlade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 4), bladeMetalMat);
        tipBlade.rotation.x = Math.PI / 2;
        tipBlade.position.z = 0.35;
        seg.add(tipBlade);
      }
      this.beastRoot.add(seg);
      this.beastTailSegments.push(seg);
    }
  }

  private buildZhuQueModel() {
    const crimsonMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x991b1b,
        emissiveIntensity: 0.75,
        roughness: 0.28,
        metalness: 0.22,
      })
    );
    const goldFlameMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf97316,
        emissiveIntensity: 1.5,
        roughness: 0.18,
      })
    );
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
    });

    // Hovering Phoenix Body
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 14), crimsonMat);
    torso.position.set(0, 2.05, 0);
    torso.scale.set(0.86, 1.38, 0.92);
    torso.castShadow = !this.isSoftwareGl;
    const chestPlume = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 8), goldFlameMat);
    chestPlume.position.set(0, 1.85, -0.32);
    chestPlume.rotation.x = Math.PI - 0.35;
    this.beastRoot.add(torso, chestPlume);

    // Long arched neck & Crowned Phoenix Head
    this.beastHead = new THREE.Group();
    this.beastHead.position.set(0, 2.85, -0.36);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.72, 10), crimsonMat);
    neck.position.set(0, -0.24, 0.12);
    neck.rotation.x = 0.28;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), crimsonMat);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), goldFlameMat);
    beak.position.set(0, -0.02, -0.38);
    beak.rotation.x = -Math.PI / 2;
    this.beastHead.add(neck, head, beak);

    for (let p = 0; p < 3; p++) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.65 + p * 0.15, 5), goldFlameMat);
      crest.position.set(0, 0.32 + p * 0.05, 0.18 + p * 0.14);
      crest.rotation.x = -0.85 - p * 0.15;
      this.beastHead.add(crest);
    }
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), emberMat);
      eye.position.set(side * 0.18, 0.05, -0.2);
      this.beastHead.add(eye);
    }
    this.beastRoot.add(this.beastHead);

    // Majestic Articulated Flame Wings (multiple layered feather blades per wing!)
    const buildWing = (side: -1 | 1, wingGroup: THREE.Group) => {
      wingGroup.position.set(side * 0.45, 2.35, 0.05);
      for (let f = 0; f < 7; f++) {
        const ratio = f / 6;
        const len = 1.65 + (1 - Math.abs(ratio - 0.35)) * 1.45;
        const feather = new THREE.Mesh(
          new THREE.BoxGeometry(len, 0.28 - ratio * 0.08, 0.07),
          f % 2 === 0 ? crimsonMat : goldFlameMat
        );
        feather.position.set(side * (len * 0.5 + 0.15), 0.35 - ratio * 0.72, ratio * 0.25);
        feather.rotation.z = side * (0.42 - ratio * 0.88);
        feather.rotation.y = -side * 0.22;
        feather.castShadow = !this.isSoftwareGl;
        wingGroup.add(feather);
      }
      this.beastRoot.add(wingGroup);
    };
    this.beastLeftWing = new THREE.Group();
    this.beastRightWing = new THREE.Group();
    buildWing(-1, this.beastLeftWing);
    buildWing(1, this.beastRightWing);

    // Golden Talons
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.32, 1.38, -0.1);
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 5), goldFlameMat);
      talon.rotation.x = Math.PI - 0.35;
      leg.add(talon);
      this.beastRoot.add(leg);
      this.beastLegs.push(leg);
    }

    // Blazing Multi-Ribbon Sinuous Phoenix Tail (8 segments)
    for (let t = 0; t < 8; t++) {
      const seg = new THREE.Group();
      const s = 1 - t / 10;
      const core = new THREE.Mesh(
        new THREE.ConeGeometry(0.24 * s, 0.78, 6),
        t % 2 === 0 ? crimsonMat : goldFlameMat
      );
      core.rotation.x = Math.PI / 2;
      seg.add(core);
      if (t >= 3) {
        for (const side of [-1, 1]) {
          const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.05, 0.85), emberMat);
          ribbon.position.set(side * 0.24 * s, 0.05, 0.12);
          ribbon.rotation.y = side * 0.28;
          seg.add(ribbon);
        }
      }
      this.beastRoot.add(seg);
      this.beastTailSegments.push(seg);
    }
  }

  private buildXuanWuModel() {
    const obsidianMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.62,
        metalness: 0.42,
      })
    );
    const mossShellMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x14532d,
        roughness: 0.78,
        metalness: 0.15,
      })
    );
    const cyanRuneMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.55,
        roughness: 0.2,
      })
    );
    const serpentMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x0e7490,
        emissive: 0x083344,
        emissiveIntensity: 0.45,
        roughness: 0.34,
        metalness: 0.35,
      })
    );

    // Massive Spiked Ancient Tortoise Shell
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      obsidianMat
    );
    shell.position.set(0, 0.88, 0.12);
    shell.scale.set(1.08, 0.86, 1.24);
    shell.castShadow = !this.isSoftwareGl;
    this.beastRoot.add(shell);

    const underPlastron = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.15, 0.36, 14),
      obsidianMat
    );
    underPlastron.position.set(0, 0.8, 0.12);
    underPlastron.scale.set(1.06, 1, 1.22);
    this.beastRoot.add(underPlastron);

    // Moss & Spikes + Glowing Cyan Ancient Runes on Shell
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rx = Math.cos(ang) * 1.12;
      const rz = Math.sin(ang) * 1.28 + 0.12;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 5), mossShellMat);
      spike.position.set(rx, 1.38, rz);
      spike.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5);
      this.beastRoot.add(spike);

      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), cyanRuneMat);
      rune.position.set(rx * 0.72, 1.82, rz * 0.72 + 0.04);
      rune.scale.set(1.1, 0.45, 1.1);
      this.beastRoot.add(rune);
      this.shellRunes.push(rune);
    }

    const crownRune = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.055, 8, 20), cyanRuneMat);
    crownRune.rotation.x = Math.PI / 2;
    crownRune.position.set(0, 2.08, 0.12);
    this.beastRoot.add(crownRune);
    this.shellRunes.push(crownRune);

    // Fierce Horned Tortoise Head + Cyan Mane/Beard + Red Eyes
    this.beastHead = new THREE.Group();
    this.beastHead.position.set(0, 1.25, -1.62);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.76, 1.02), obsidianMat);
    skull.castShadow = !this.isSoftwareGl;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 5), obsidianMat);
    beak.position.set(0, 0.05, -0.62);
    beak.rotation.x = -Math.PI / 2;
    const cyanBeard = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.05, 6), cyanRuneMat);
    cyanBeard.position.set(0, -0.68, -0.22);
    cyanBeard.rotation.x = Math.PI - 0.15;
    this.beastHead.add(skull, beak, cyanBeard);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      eye.position.set(side * 0.34, 0.14, -0.45);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 5), obsidianMat);
      horn.position.set(side * 0.35, 0.48, -0.15);
      horn.rotation.set(0.55, 0, -side * 0.35);
      this.beastHead.add(eye, horn);
    }
    this.beastRoot.add(this.beastHead);

    // 4 Heavy Armored Tortoise Legs
    const legPos: [number, number, number][] = [
      [-1.08, 0.85, -0.82],
      [1.08, 0.85, -0.82],
      [-1.08, 0.85, 0.98],
      [1.08, 0.85, 0.98],
    ];
    for (let i = 0; i < 4; i++) {
      const [lx, ly, lz] = legPos[i];
      const leg = new THREE.Group();
      leg.position.set(lx, ly, lz);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.85, 10), obsidianMat);
      pillar.position.y = -0.42;
      pillar.castShadow = !this.isSoftwareGl;
      leg.add(pillar);
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 5), cyanRuneMat);
        claw.position.set(c * 0.18, -0.78, -0.36);
        claw.rotation.x = -Math.PI / 2;
        leg.add(claw);
      }
      this.beastRoot.add(leg);
      this.beastLegs.push(leg);
    }

    // Huyền Xà (Giant Coiled Serpent rising from the rear of the Tortoise Shell!)
    this.serpentGroup = new THREE.Group();
    this.serpentGroup.position.set(0, 1.3, 1.25);
    for (let s = 0; s < 6; s++) {
      const seg = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.32 - s * 0.025, 12, 10),
        serpentMat
      );
      body.scale.set(0.92, 0.92, 1.35);
      seg.add(body);
      this.serpentGroup.add(seg);
      this.serpentNeckSegments.push(seg);
    }

    this.serpentHead = new THREE.Group();
    const sSkull = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.78), serpentMat);
    const sJaw = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.68), cyanRuneMat);
    sJaw.position.set(0, -0.22, -0.05);
    this.serpentHead.add(sSkull, sJaw);
    for (const side of [-1, 1]) {
      const sEye = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      sEye.position.set(side * 0.22, 0.1, -0.28);
      const sFang = new THREE.Mesh(
        new THREE.ConeGeometry(0.035, 0.22, 4),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      sFang.position.set(side * 0.14, -0.16, -0.34);
      sFang.rotation.x = Math.PI;
      this.serpentHead.add(sEye, sFang);
    }
    this.serpentGroup.add(this.serpentHead);
    this.beastRoot.add(this.serpentGroup);
  }

  private buildDefenseShieldMesh() {
    const color =
      this.beastId === 'qinglong'
        ? 0x22c55e
        : this.beastId === 'baihu'
          ? 0xe2e8f0
          : this.beastId === 'zhuque'
            ? 0xf97316
            : 0x22d3ee;

    this.defenseShieldMat = new THREE.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.75,
      roughness: 0.18,
      metalness: this.beastId === 'baihu' ? 0.8 : 0.2,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.35, 1),
      this.defenseShieldMat
    );
    dome.position.y = 1.45;
    const wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.42, 1),
      new THREE.MeshBasicMaterial({
        color,
        wireframe: true,
        transparent: true,
        opacity: 0.6,
      })
    );
    wire.position.y = 1.45;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.08, 8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.25;

    this.defenseShieldGroup.add(dome, wire, ring);
    this.defenseShieldGroup.visible = false;
    this.add(this.defenseShieldGroup);
  }

  private buildEnrageAuraMesh() {
    this.enrageRingMat = new THREE.MeshBasicMaterial({
      color: this.beastId === 'zhuque' ? 0xfef08a : this.beastDef.primaryColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.05 + i * 0.4, 0.06, 8, 32),
        this.enrageRingMat
      );
      ring.rotation.x = Math.PI / 2 + (i === 1 ? 0.32 : 0);
      ring.position.y = 0.2 + i * 0.9;
      this.enrageAuraGroup.add(ring);
    }
    this.enrageAuraGroup.visible = false;
    this.add(this.enrageAuraGroup);
  }

  private buildTelegraphIndicator() {
    this.telegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 3.65, 36),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.telegraphRing.rotation.x = -Math.PI / 2;
    this.telegraphRing.visible = false;

    this.telegraphFill = new THREE.Mesh(
      new THREE.CircleGeometry(3.25, 36),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.telegraphFill.rotation.x = -Math.PI / 2;
    this.telegraphFill.visible = false;

    this.add(this.telegraphRing, this.telegraphFill);
  }

  public override applyDamage(
    amount: number,
    sourceId: string,
    isHeavy = false,
    hitWorldDir?: THREE.Vector3
  ): number {
    let adjusted = amount;
    if (this.isDefending && amount > 0) {
      adjusted = Math.max(0.5, Math.round(amount * (1 - this.defendReduction) * 10) / 10);
      if (sourceId !== this.fighterId) {
        this.onBossDefenseCounter?.(sourceId);
      }
    }

    const dmgDealt = super.applyDamage(adjusted, sourceId, isHeavy, hitWorldDir);

    // Chu Tước passive rebirth: Niết Bàn auto-revive once on lethal hit!
    if (this.beastId === 'zhuque' && !this.revivedOnce && this.hp <= 0) {
      this.revivedOnce = true;
      this.hp = Math.round(this.maxHp * 0.4);
      this.frozenRemaining = 0;
      this.stunRemaining = 0;
      this.trappedRemaining = 0;
      this.externalPositionLock = false;
      this.knockbackRemaining = 0;
      this.burnEffect = null;
      this.triggerBeastAnim('revive', 0.9);
      this.onBossNirvanaRevive?.();
    }

    // Check phase transitions (<50% -> Phase 2, <20% -> Phase 3 Enrage)
    if (this.hp > 0) {
      const ratio = this.hp / Math.max(1, this.maxHp);
      const targetPhase: 1 | 2 | 3 = ratio <= 0.2 ? 3 : ratio <= 0.5 ? 2 : 1;
      if (targetPhase > this.bossPhase) {
        this.bossPhase = targetPhase;
        this.onBossPhaseChange?.(targetPhase);
      }
    }

    return dmgDealt;
  }

  public override applyKnockback(dir: THREE.Vector3, impulse: number, liftVy = 0) {
    // Giant Sacred Beasts have strong poise against knockback
    const scale = this.stunRemaining > 0 ? 0.62 : 0.36;
    super.applyKnockback(dir, impulse * scale, liftVy * 0.32);
  }

  public override getMoveSpeed(): number {
    if (
      this.frozenRemaining > 0 ||
      this.stunRemaining > 0 ||
      this.trappedRemaining > 0 ||
      this.telegraphTimer > 0
    ) {
      return 0;
    }
    if (this.isDefending && this.beastId === 'xuanwu') {
      return 0; // Huyền Vũ Bất Động anchors firmly in place
    }
    let spd = this.beastDef.moveSpeed;
    if (this.bossPhase === 2) spd *= 1.1;
    if (this.bossPhase === 3) spd *= 1.24;
    if (this.slowRemaining > 0) spd *= 1 - this.slowFactor;
    return spd;
  }

  public getWeaponOriginWorld(out: THREE.Vector3): THREE.Vector3 {
    this.getForwardVector(_fwdTmp);
    return out
      .copy(this.position)
      .add(new THREE.Vector3(0, this.beastId === 'zhuque' ? 2.2 : 1.55, 0))
      .addScaledVector(_fwdTmp, 1.5);
  }

  protected override updateVisualPose(dt: number) {
    if (this.frozenRemaining > 0) {
      this.defenseShieldGroup.visible = false;
      this.telegraphRing.visible = false;
      this.telegraphFill.visible = false;
      return;
    }

    this.animElapsed += dt;

    if (this.defendTimer > 0) {
      this.defendTimer = Math.max(0, this.defendTimer - dt);
      if (this.defendTimer <= 0) this.isDefending = false;
    }
    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    }
    if (this.activeSkillAnimTimer > 0) {
      this.activeSkillAnimTimer = Math.max(0, this.activeSkillAnimTimer - dt);
      if (this.activeSkillAnimTimer <= 0) this.activeSkillAnim = 'idle';
    }
    if (this.telegraphTimer > 0) {
      this.telegraphTimer = Math.max(0, this.telegraphTimer - dt);
      const p =
        this.telegraphDuration > 0
          ? 1 - this.telegraphTimer / this.telegraphDuration
          : 1;
      this.telegraphRing.visible = true;
      this.telegraphFill.visible = true;
      const pulse = 0.94 + Math.sin(this.animElapsed * 24) * 0.08;
      this.telegraphRing.scale.setScalar(pulse);
      this.telegraphFill.scale.setScalar(Math.max(0.08, p));
      this.telegraphFill.material.opacity = 0.16 + p * 0.34;
    } else {
      this.telegraphRing.visible = false;
      this.telegraphFill.visible = false;
    }

    // Defense barrier visual
    this.defenseShieldGroup.visible = this.isDefending;
    if (this.isDefending) {
      this.defenseShieldGroup.rotation.y += dt * 2.2;
      const s = 1 + Math.sin(this.animElapsed * 8) * 0.04;
      this.defenseShieldGroup.scale.setScalar(s);
    }

    // Phase 3 Enrage (Cuồng Nộ) aura
    this.enrageAuraGroup.visible = this.bossPhase === 3;
    if (this.bossPhase === 3) {
      this.enrageAuraGroup.rotation.y -= dt * 3.5;
      const pulse = 0.95 + Math.sin(this.animElapsed * 12) * 0.1;
      this.enrageAuraGroup.scale.setScalar(pulse);
    }

    // Stun / Recoil / Beast anatomy animation
    const t = this.animElapsed;
    const speedHoriz = Math.hypot(this.velocity.x, this.velocity.z);
    const isMoving = speedHoriz > 0.7;
    const isLunge = this.activeSkillAnim === 'combo' || this.activeSkillAnim === 'dive';

    if (this.stunRemaining > 0 || this.trappedRemaining > 0) {
      this.bodyPivot.rotation.z = Math.sin(t * 7) * 0.14;
      this.bodyPivot.rotation.x = 0.15;
    } else {
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.z,
        this.hitRecoilRoll * 0.6,
        10 * dt
      );
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.x,
        this.hitRecoilPitch * 0.6 + (isLunge ? -0.18 : 0),
        10 * dt
      );
    }

    if (this.beastId === 'qinglong') {
      this.animateQingLong(t, isMoving);
    } else if (this.beastId === 'baihu') {
      this.animateBaiHu(t, isMoving);
    } else if (this.beastId === 'zhuque') {
      this.animateZhuQue(t, isMoving);
    } else {
      this.animateXuanWu(t, isMoving);
    }
  }

  private animateQingLong(t: number, isMoving: boolean) {
    const waveSpd = isMoving ? 6.5 : 3.2;
    const strikeBoost = this.activeSkillAnim === 'combo' || this.activeSkillAnim === 'skill' ? 0.55 : 0;

    for (let i = 0; i < this.beastSegments.length; i++) {
      const seg = this.beastSegments[i];
      const phase = t * waveSpd - i * 0.52;
      const z = -0.95 + i * 0.42;
      const x = Math.sin(phase) * (0.28 + i * 0.045);
      const y = 1.55 + Math.cos(phase * 0.75) * 0.34 - (i < 3 ? 0 : i * 0.03);
      seg.position.set(x, y, z);
      seg.rotation.y = Math.cos(phase) * 0.35;
    }

    this.beastHead.position.set(
      Math.sin(t * waveSpd + 0.5) * 0.25,
      2.05 + Math.sin(t * 3.0) * 0.16 + strikeBoost * 0.35,
      -1.55 - strikeBoost * 0.45
    );
    this.beastHead.rotation.x = this.telegraphTimer > 0 ? 0.32 : strikeBoost > 0 ? -0.22 : Math.sin(t * 2.4) * 0.08;

    const legAnchor: [number, number, number][] = [
      [-0.65, 1.32, -0.55],
      [0.65, 1.32, -0.55],
      [-0.62, 1.18, 0.85],
      [0.62, 1.18, 0.85],
    ];
    for (let i = 0; i < this.beastLegs.length; i++) {
      const [lx, ly, lz] = legAnchor[i];
      const leg = this.beastLegs[i];
      leg.position.set(lx, ly, lz);
      const clawSwipe =
        i < 2 && this.activeSkillAnim === 'combo' && this.activeComboIndex === 1
          ? -1.1
          : Math.sin(t * waveSpd + i * Math.PI * 0.5) * 0.35;
      leg.rotation.x = clawSwipe;
    }
  }

  private animateBaiHu(t: number, isMoving: boolean) {
    const strideFreq = isMoving ? 9.5 : 2.6;
    const amp = isMoving ? 0.65 : 0.08;

    this.beastRoot.position.y = isMoving ? Math.abs(Math.sin(t * strideFreq)) * 0.14 : Math.sin(t * 2.2) * 0.04;
    this.beastHead.rotation.x =
      this.activeSkillAnim === 'roar'
        ? 0.42
        : this.telegraphTimer > 0
          ? 0.25
          : Math.sin(t * 2.2) * 0.06;

    for (let i = 0; i < this.beastLegs.length; i++) {
      const phase = i === 0 || i === 3 ? 0 : Math.PI;
      let swing = Math.sin(t * strideFreq + phase) * amp;
      if (i < 2 && this.activeSkillAnim === 'combo' && (this.activeComboIndex === 1 || this.activeComboIndex === 2)) {
        swing = -1.05;
      }
      this.beastLegs[i].rotation.x = swing;
    }

    for (let s = 0; s < this.beastTailSegments.length; s++) {
      const seg = this.beastTailSegments[s];
      const sweep = this.activeSkillAnim === 'combo' && this.activeComboIndex === 3 ? 1.1 : 0.28;
      const sway = Math.sin(t * 4.5 - s * 0.45) * sweep;
      seg.position.set(sway * (0.25 + s * 0.12), 1.38 + s * 0.1, 1.15 + s * 0.34);
      seg.rotation.y = sway * 0.5;
      seg.rotation.x = 0.22;
    }
  }

  private animateZhuQue(t: number, isMoving: boolean) {
    const flapSpeed = this.telegraphTimer > 0 || this.activeSkillAnim === 'skill' ? 11.5 : isMoving ? 7.5 : 4.8;
    const flap = Math.sin(t * flapSpeed) * 0.55;
    this.beastRoot.position.y = Math.sin(t * 3.4) * 0.22 + (this.activeSkillAnim === 'dive' ? 0.55 : 0);

    this.beastLeftWing.rotation.z = flap;
    this.beastRightWing.rotation.z = -flap;
    this.beastLeftWing.rotation.y = Math.cos(t * flapSpeed) * 0.24;
    this.beastRightWing.rotation.y = -Math.cos(t * flapSpeed) * 0.24;

    this.beastHead.rotation.x = this.activeSkillAnim === 'roar' ? 0.35 : Math.sin(t * 3.2) * 0.08;

    for (let s = 0; s < this.beastTailSegments.length; s++) {
      const seg = this.beastTailSegments[s];
      const phase = t * 5.2 - s * 0.45;
      seg.position.set(
        Math.sin(phase) * (0.14 + s * 0.07),
        1.55 - s * 0.08 + Math.cos(phase) * 0.14,
        0.55 + s * 0.42
      );
      seg.rotation.y = Math.cos(phase) * 0.25;
      seg.rotation.x = -0.25 + s * 0.05;
    }
  }

  private animateXuanWu(t: number, isMoving: boolean) {
    const walkFreq = isMoving ? 5.2 : 1.5;
    const amp = isMoving ? 0.42 : 0.04;

    if (this.isDefending) {
      // Turtle shell retreats low and solid into the ground!
      this.beastRoot.position.y = -0.35;
      this.beastHead.position.set(0, 1.02, -1.12);
    } else {
      this.beastRoot.position.y = isMoving ? Math.abs(Math.sin(t * walkFreq)) * 0.08 : 0;
      this.beastHead.position.set(0, 1.25 + Math.sin(t * 2) * 0.05, -1.62);
    }

    for (let i = 0; i < this.beastLegs.length; i++) {
      const phase = i === 0 || i === 3 ? 0 : Math.PI;
      this.beastLegs[i].rotation.x = this.isDefending ? 0 : Math.sin(t * walkFreq + phase) * amp;
    }

    // Pulse cyan ancient runes on tortoise shell
    const glowPulse = 1.0 + Math.sin(t * 4.5) * 0.45 + (this.isDefending ? 1.2 : 0);
    for (const r of this.shellRunes) {
      (r.material as THREE.MeshStandardMaterial).emissiveIntensity = glowPulse;
    }

    // Independent Huyền Xà snake coiling and lunging forward during snake combos/skills!
    const snakeStrike =
      this.activeSkillAnim === 'combo' && this.activeComboIndex === 1
        ? 1.0
        : this.activeSkillAnim === 'skill'
          ? 0.85
          : 0;
    for (let s = 0; s < this.serpentNeckSegments.length; s++) {
      const seg = this.serpentNeckSegments[s];
      const frac = s / (this.serpentNeckSegments.length - 1);
      const sway = Math.sin(t * 4.2 - s * 0.55) * (0.28 * (1 - snakeStrike * 0.6));
      seg.position.set(
        sway,
        s * 0.34 + (snakeStrike > 0 ? -frac * 0.2 : 0),
        -s * (0.28 + snakeStrike * 0.38)
      );
    }
    const lastSeg = this.serpentNeckSegments[this.serpentNeckSegments.length - 1];
    this.serpentHead.position.set(
      lastSeg.position.x,
      lastSeg.position.y + 0.16,
      lastSeg.position.z - 0.45
    );
    this.serpentHead.rotation.x = snakeStrike > 0 ? 0.18 : Math.sin(t * 3) * 0.12;
  }

  public getBossHudSnapshot(): BossHudSnapshot {
    const diff = PVE_DIFFICULTIES[this.difficulty];
    const teleProgress =
      this.telegraphDuration > 0 && this.telegraphTimer > 0
        ? Math.min(1, Math.max(0, 1 - this.telegraphTimer / this.telegraphDuration))
        : 0;
    return {
      active: true,
      id: this.beastId,
      name: this.beastDef.name,
      elementLabel: this.beastDef.elementLabel,
      difficultyName: diff.name,
      level: this.bossLevel,
      hp: this.hp > 0 ? Math.max(0.1, Math.round(this.hp * 10) / 10) : 0,
      maxHp: this.maxHp,
      colorHex: this.beastDef.colorHex,
      phase: this.bossPhase,
      isDefending: this.isDefending,
      defendReduction: this.defendReduction,
      isEnraged: this.bossPhase === 3,
      telegraphLabel: this.telegraphTimer > 0 ? this.telegraphLabel : '',
      telegraphProgress: teleProgress,
      revivedOnce: this.revivedOnce,
      frozenRemaining: this.frozenRemaining,
      stunRemaining: this.stunRemaining,
      trappedRemaining: this.trappedRemaining,
      burnRemaining: this.burnEffect ? this.burnEffect.remaining : 0,
      slowRemaining: this.slowRemaining,
      slowFactor: this.slowRemaining > 0 ? this.slowFactor : 0,
      cooldowns: { ...this.cooldowns },
    };
  }
}
