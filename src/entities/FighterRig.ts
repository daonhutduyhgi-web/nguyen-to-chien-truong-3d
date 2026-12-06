import * as THREE from 'three';
import { ARENA_RADIUS, ELEMENT_CONFIGS, GRAVITY, MAX_HP, PLAYER_BASE_SPEED } from '../constants';
import {
  createRadialShadowTexture,
  getDarkWoodBarkTexture,
  getHydroSealTexture,
  getSpiritBlueMagicCircleTexture,
  getSpiritTalismanTexture,
  getWoodDragonBarkTexture,
} from '../render/ProceduralTextures';
import { AnimState, BurnEffect, ElementType, FighterStatsSnapshot } from '../types';
import { ParticleSystem } from '../combat/ParticleSystem';

const _v1 = new THREE.Vector3();
const _sharedShadowTex = createRadialShadowTexture();

export class FighterRig extends THREE.Group {
  public readonly fighterId: string;
  public displayName: string;
  public element: ElementType;
  public isDummy: boolean;
  public isTemporarySummon = false;
  public isSoftwareGl: boolean;

  // Combat & Physics state
  public hp = MAX_HP;
  public maxHp = MAX_HP;
  public velocity = new THREE.Vector3();
  public yaw = 0; // facing angle (0 = looking toward -Z)
  public radius = 0.65;
  public height = 2.05;

  // Status effects
  public frozenRemaining = 0;
  public stunRemaining = 0;
  public trappedRemaining = 0;
  public hydroBubbleTrapRemaining = 0;
  public externalPositionLock = false;
  public knockbackRemaining = 0;
  public knockbackAirborne = false;
  public slowRemaining = 0;
  public slowFactor = 0;
  public burnEffect: BurnEffect | null = null;
  public frostEffect: BurnEffect | null = null;
  public isFlying = false;
  public windFlightRemaining = 0;
  public fireFlightRemaining = 10.0;
  public spiritFlightRemaining = 0;
  public hydroFlightRemaining = 0;
  public voidFlightRemaining = 0;
  public isSkating = false;
  public isSpiralGliding = false;
  public isChargingArmor = false;
  public isControllingWindB = false;
  public isControllingVoidCX = false;
  public isBlocking = false;
  public isChannelingFireV = false;
  public isChannelingLightningC = false;
  public isChannelingLightningV = false;
  public lightningXCloakRemaining = 0;
  public lightningSpeedBuffRemaining = 0;
  public lightningFCharges = 0;
  public lightningFRecastTimer = 0;
  public voidFCharges = 0;
  public voidFRecastTimer = 0;
  public isStandingOnLightningCircle = false;
  public blockBreakLockRemaining = 0;
  public comboEndLagRemaining = 0;
  public hitFlashTimer = 0;
  public earthGauntletTimer = 0;
  public earthPillarAirborne = false;
  public earthPillarGraceTimer = 0;
  public earthDiveActive = false;
  public earthFChainCount = 0;
  public earthFRecastTimer = 0;
  public isControllingWoodGolem = false;
  public woodDragonRiding = false;
  public woodFlightRemaining = 0;
  public supportFloorY = 0;
  public onEarthDiveLand: ((pos: THREE.Vector3) => void) | null = null;

  // Cooldowns & Animation
  public cooldowns: Record<string, number> = {
    BASIC: 0,
    Z: 0,
    X: 0,
    C: 0,
    V: 0,
    B: 0,
    F: 0,
  };
  public animState: AnimState = 'idle';
  public animTimer = 0;
  public animLockRemaining = 0;
  public comboStep = 0;
  public comboResetTimer = 0;
  public jumpCount = 0;
  public jumpSpinTimer = 0;
  public activeAttackHand: 'left' | 'right' | null = null;
  private attackTrailTimer = 0;
  private moveCycle = 0;
  private wobbleTime = 0;
  private wobbleStrength = 0;
  protected hitRecoilPitch = 0;
  protected hitRecoilRoll = 0;
  private dummyHitDirX = 0;
  private dummyHitDirZ = -1;

  // DPS / Stats tracking (for dummy & summary)
  public totalDamageTaken = 0;
  public totalDamageDealt = 0;
  protected damageHistory: { time: number; amount: number }[] = [];

  // Articulated rig pivots
  protected bodyPivot = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private headPivot = new THREE.Group();
  private leftShoulder = new THREE.Group();
  private leftElbow = new THREE.Group();
  private rightShoulder = new THREE.Group();
  private rightElbow = new THREE.Group();
  private leftHandSlot = new THREE.Group();
  private rightHandSlot = new THREE.Group();
  private leftHandTip = new THREE.Object3D();
  private rightHandTip = new THREE.Object3D();
  private leftWristTip = new THREE.Object3D();
  private rightWristTip = new THREE.Object3D();
  private leftJetFlame: THREE.Group | null = null;
  private rightJetFlame: THREE.Group | null = null;
  private windBowGroup: THREE.Group | null = null;
  private windTridentHandGroup: THREE.Group | null = null;
  private windFeetVortex: THREE.Group | null = null;
  private woodDragonRideGroup: THREE.Group | null = null;
  private woodDragonSegments: { mesh: THREE.Group; baseX: number; baseY: number; baseZ: number; weight: number }[] = [];
  private earthLeftGauntlet: THREE.Group | null = null;
  private earthRightGauntlet: THREE.Group | null = null;
  private lightningHandOrb: THREE.Group | null = null;
  private lightningLeftHandOrb: THREE.Group | null = null;
  private lightningHandArcs: THREE.Mesh[] = [];
  private lightningCloakGroup: THREE.Group | null = null;
  private lightningCloakRings: THREE.Mesh[] = [];
  private lightningCloakArcs: THREE.Mesh[] = [];
  private woodLeftSealAura: THREE.Group | null = null;
  private woodRightSealAura: THREE.Group | null = null;
  private spiritOrbiterGroup: THREE.Group | null = null;
  private spiritTalismans: {
    group: THREE.Group;
    baseRadius: number;
    baseY: number;
    baseAngle: number;
    orbitSpeed: number;
    bobSpeed: number;
    bobAmp: number;
    phase: number;
    tiltX: number;
    tiltZ: number;
  }[] = [];
  private spiritCharmInHand: THREE.Group | null = null;
  private spiritFeetCircle: THREE.Group | null = null;
  private hydroFeetSeal: THREE.Group | null = null;
  private hydroFeetBubbles: {
    mesh: THREE.Mesh;
    angle: number;
    radius: number;
    y: number;
    speed: number;
    phase: number;
  }[] = [];
  private voidLeftHandAura: THREE.Group | null = null;
  private voidRightHandAura: THREE.Group | null = null;
  private voidEyesGlowMat: THREE.MeshBasicMaterial | null = null;
  private leftHip = new THREE.Group();
  private rightHip = new THREE.Group();
  private leftWing = new THREE.Mesh();
  private rightWing = new THREE.Mesh();
  private wingMat!: THREE.MeshBasicMaterial;

  protected shadowPlane!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  protected iceCageGroup = new THREE.Group();
  protected stunHaloGroup = new THREE.Group();
  protected stunStars: THREE.Mesh[] = [];
  protected stunHaloHeightOffset = 2.28;
  protected auraRing!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  protected materialsToFlash: THREE.MeshStandardMaterial[] = [];
  protected originalEmissives: THREE.Color[] = [];

  private particleTimer = 0;
  private knockbackTrailTimer = 0;
  private wasAirborne = false;
  public passiveRegenEnabled = true;
  private regenAccum = 0;
  public onFloorImpact: ((pos: THREE.Vector3, impactSpeed: number, knockedBack: boolean) => void) | null = null;

  constructor(
    fighterId: string,
    name: string,
    element: ElementType,
    isDummy = false,
    isSoftwareGl = false,
    deferBuild = false
  ) {
    super();
    this.fighterId = fighterId;
    this.displayName = name;
    this.element = element;
    this.isDummy = isDummy;
    this.isSoftwareGl = isSoftwareGl;

    if (!deferBuild) {
      this.buildVisualRig();
    }
  }

  public setElement(element: ElementType) {
    this.element = element;
    // Clear existing rig children and rebuild cleanly
    this.clear();
    this.materialsToFlash = [];
    this.originalEmissives = [];
    this.bodyPivot = new THREE.Group();
    this.torsoGroup = new THREE.Group();
    this.headPivot = new THREE.Group();
    this.leftShoulder = new THREE.Group();
    this.leftElbow = new THREE.Group();
    this.rightShoulder = new THREE.Group();
    this.rightElbow = new THREE.Group();
    this.leftHandSlot = new THREE.Group();
    this.rightHandSlot = new THREE.Group();
    this.leftHandTip = new THREE.Object3D();
    this.rightHandTip = new THREE.Object3D();
    this.leftWristTip = new THREE.Object3D();
    this.rightWristTip = new THREE.Object3D();
    this.leftJetFlame = null;
    this.rightJetFlame = null;
    this.windBowGroup = null;
    this.windTridentHandGroup = null;
    this.windFeetVortex = null;
    this.earthLeftGauntlet = null;
    this.earthRightGauntlet = null;
    this.lightningHandOrb = null;
    this.lightningLeftHandOrb = null;
    this.lightningHandArcs = [];
    this.lightningCloakGroup = null;
    this.lightningCloakRings = [];
    this.lightningCloakArcs = [];
    this.woodLeftSealAura = null;
    this.woodRightSealAura = null;
    this.spiritOrbiterGroup = null;
    this.spiritTalismans = [];
    this.spiritCharmInHand = null;
    this.spiritFeetCircle = null;
    this.hydroFeetSeal = null;
    this.hydroFeetBubbles = [];
    this.hydroFlightRemaining = 0;
    this.voidLeftHandAura = null;
    this.voidRightHandAura = null;
    this.voidEyesGlowMat = null;
    this.voidFlightRemaining = 0;
    this.frostEffect = null;
    this.trappedRemaining = 0;
    this.hydroBubbleTrapRemaining = 0;
    this.externalPositionLock = false;
    this.isControllingWindB = false;
    this.isControllingVoidCX = false;
    this.isBlocking = false;
    this.isChannelingFireV = false;
    this.isChannelingLightningC = false;
    this.isChannelingLightningV = false;
    this.lightningXCloakRemaining = 0;
    this.lightningSpeedBuffRemaining = 0;
    this.lightningFCharges = 0;
    this.lightningFRecastTimer = 0;
    this.voidFCharges = 0;
    this.voidFRecastTimer = 0;
    this.blockBreakLockRemaining = 0;
    this.comboEndLagRemaining = 0;
    this.fireFlightRemaining = 10.0;
    this.earthGauntletTimer = 0;
    this.earthPillarAirborne = false;
    this.isSpiralGliding = false;
    this.earthPillarGraceTimer = 0;
    this.earthDiveActive = false;
    this.leftHip = new THREE.Group();
    this.rightHip = new THREE.Group();
    this.iceCageGroup = new THREE.Group();
    this.stunHaloGroup = new THREE.Group();
    this.stunStars = [];
    this.buildVisualRig();
  }

  protected registerFlashMat(mat: THREE.MeshStandardMaterial) {
    this.materialsToFlash.push(mat);
    this.originalEmissives.push(mat.emissive.clone());
    return mat;
  }

  protected buildVisualRig() {
    const cfg = ELEMENT_CONFIGS[this.element];

    // Grounded soft radial contact shadow
    const shadowGeo = new THREE.PlaneGeometry(2.1, 2.1);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: _sharedShadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowPlane.position.y = 0.02;
    this.add(this.shadowPlane);

    // Subtle ground elemental aura ring
    const auraGeo = new THREE.RingGeometry(0.68, 0.85, 32);
    auraGeo.rotateX(-Math.PI / 2);
    this.auraRing = new THREE.Mesh(
      auraGeo,
      new THREE.MeshBasicMaterial({
        color: cfg.primaryColor,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.auraRing.position.y = 0.03;
    this.add(this.auraRing);

    this.add(this.bodyPivot);

    if (this.isDummy) {
      this.buildDummyModel(cfg.primaryColor);
    } else {
      this.buildHumanoidModel(cfg);
      if (this.element === 'lightning') {
        this.buildLightningCloakVisual();
      }
    }

    // Ice Cage (shown when frozen)
    const cageMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62,
      flatShading: true,
    });
    const mainCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), cageMat);
    mainCrystal.scale.set(0.85, 1.35, 0.85);
    mainCrystal.position.y = 1.08;
    this.iceCageGroup.add(mainCrystal);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 5), cageMat);
      spike.position.set(Math.cos(a) * 0.55, 0.48, Math.sin(a) * 0.55);
      spike.rotation.z = -Math.cos(a) * 0.35;
      spike.rotation.x = Math.sin(a) * 0.35;
      this.iceCageGroup.add(spike);
    }
    this.iceCageGroup.visible = false;
    this.add(this.iceCageGroup);

    // Spinning Stun Stars / Dizzy Halo (shown above head when stunned)
    const stunRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stunRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 6, 24), stunRingMat);
    stunRing.rotation.x = Math.PI / 2;
    this.stunHaloGroup.add(stunRing);

    const starMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.96,
    });
    const starCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
    });
    const starCount = 5;
    for (let s = 0; s < starCount; s++) {
      const ang = (s / starCount) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), s % 2 === 0 ? starMat : starCoreMat);
      star.scale.set(1.2, 0.65, 1.2);
      star.position.set(Math.cos(ang) * 0.46, 0.04, Math.sin(ang) * 0.46);
      this.stunHaloGroup.add(star);
      this.stunStars.push(star);
    }
    this.stunHaloGroup.position.set(0, 2.34, 0);
    this.stunHaloGroup.visible = false;
    this.add(this.stunHaloGroup);
  }

  private buildDummyModel(accentColor: number) {
    const woodMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x92643f, roughness: 0.82, metalness: 0.06 })
    );
    const ironMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.32, metalness: 0.82 })
    );
    const targetMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.65,
        roughness: 0.35,
      })
    );

    // Weighted Pedestal Base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.22, 16), ironMat);
    base.position.y = 0.11;
    base.castShadow = !this.isSoftwareGl;
    base.receiveShadow = !this.isSoftwareGl;
    this.add(base);

    // Central spring post
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.9, 12), ironMat);
    post.position.y = 0.55;
    post.castShadow = !this.isSoftwareGl;
    this.bodyPivot.add(post);

    // Armored Torso Barrel
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.72, 14), woodMat);
    chest.position.y = 1.25;
    chest.castShadow = !this.isSoftwareGl;
    this.bodyPivot.add(chest);

    // Steel Chest Band & Target Core
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.14, 14), ironMat);
    band.position.y = 1.26;
    this.bodyPivot.add(band);

    const bullseye = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16), targetMat);
    bullseye.rotation.x = Math.PI / 2;
    bullseye.position.set(0, 1.28, -0.34);
    this.bodyPivot.add(bullseye);

    // Crossbar & Shoulder Pads
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 10), woodMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.y = 1.48;
    crossbar.castShadow = !this.isSoftwareGl;
    this.bodyPivot.add(crossbar);

    for (const side of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), ironMat);
      pad.position.set(side * 0.52, 1.48, 0);
      this.bodyPivot.add(pad);
    }

    // Helm Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), woodMat);
    head.position.y = 1.82;
    head.castShadow = !this.isSoftwareGl;
    const helmBand = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 18), ironMat);
    helmBand.rotation.x = Math.PI / 2;
    helmBand.position.y = 1.84;
    this.bodyPivot.add(head, helmBand);
  }

  private buildHumanoidModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    if (this.element === 'water') {
      this.buildWaterCharacterModel(cfg);
      return;
    }
    if (this.element === 'hydro') {
      this.buildHydroCharacterModel(cfg);
      return;
    }
    if (this.element === 'fire') {
      this.buildFireCharacterModel(cfg);
      return;
    }
    if (this.element === 'earth') {
      this.buildEarthCharacterModel(cfg);
      return;
    }
    if (this.element === 'lightning') {
      this.buildLightningCharacterModel(cfg);
      return;
    }
    if (this.element === 'wind') {
      this.buildWindCharacterModel(cfg);
      return;
    }
    if (this.element === 'wood') {
      this.buildWoodCharacterModel(cfg);
      return;
    }
    if (this.element === 'spirit') {
      this.buildSpiritCharacterModel(cfg);
      return;
    }
    if (this.element === 'void') {
      this.buildVoidCharacterModel(cfg);
      return;
    }

    const armorMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.36,
        metalness: 0.75,
      })
    );
    const clothMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: cfg.primaryColor,
        roughness: 0.72,
        metalness: 0.12,
      })
    );
    const trimMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: cfg.secondaryColor,
        roughness: 0.25,
        metalness: 0.85,
      })
    );
    const coreMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: cfg.accentColor,
        emissive: cfg.emissiveColor,
        emissiveIntensity: 1.6,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xd6b49c,
        roughness: 0.65,
        metalness: 0.04,
      })
    );

    // Torso pivot sits at hip height (y = 0.92)
    this.torsoGroup.position.set(0, 0.92, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Pelvis / Belt
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.22, 12), armorMat);
    pelvis.position.y = 0.02;
    pelvis.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(pelvis);

    // Sculpted Chest Armor
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.21, 0.56, 12), clothMat);
    chest.position.y = 0.36;
    chest.scale.set(1.08, 1, 0.78);
    chest.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(chest);

    const breastplate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.34), armorMat);
    breastplate.position.set(0, 0.42, -0.02);
    breastplate.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(breastplate);

    // Elemental chest crystal
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), coreMat);
    chestCore.position.set(0, 0.44, -0.19);
    chestCore.scale.set(1, 1.35, 0.5);
    this.torsoGroup.add(chestCore);

    // Flowing Elemental Cape / Back Sash
    const capeGeo = new THREE.BoxGeometry(0.46, 0.82, 0.05);
    capeGeo.translate(0, -0.4, 0);
    const cape = new THREE.Mesh(capeGeo, clothMat);
    cape.position.set(0, 0.62, 0.18);
    cape.rotation.x = 0.14;
    cape.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(cape);

    this.attachFlightWings(cfg.accentColor);

    // Head & Elemental Crest
    this.headPivot.position.set(0, 0.72, 0);
    this.torsoGroup.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), skinMat);
    head.position.y = 0.15;
    head.castShadow = !this.isSoftwareGl;
    this.headPivot.add(head);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      armorMat
    );
    helmet.position.y = 0.16;
    helmet.castShadow = !this.isSoftwareGl;
    this.headPivot.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), coreMat);
    visor.position.set(0, 0.16, -0.16);
    this.headPivot.add(visor);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), coreMat);
    crest.position.set(0, 0.39, -0.05);
    crest.rotation.x = 0.25;
    this.headPivot.add(crest);

    // Left Arm (Shoulder -> Elbow -> Forearm)
    this.leftShoulder.position.set(-0.34, 0.58, 0);
    this.torsoGroup.add(this.leftShoulder);
    const lPauldron = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), trimMat);
    lPauldron.scale.set(1.1, 0.85, 1.1);
    this.leftShoulder.add(lPauldron);

    const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.32, 10), armorMat);
    lUpper.position.y = -0.16;
    lUpper.castShadow = !this.isSoftwareGl;
    this.leftShoulder.add(lUpper);

    this.leftElbow.position.set(0, -0.32, 0);
    this.leftShoulder.add(this.leftElbow);
    const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.3, 10), trimMat);
    lForearm.position.y = -0.15;
    lForearm.castShadow = !this.isSoftwareGl;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), coreMat);
    lHand.position.y = -0.31;
    this.leftHandTip.position.set(0, -0.31, 0);
    this.leftWristTip.position.set(0, -0.25, 0);
    this.leftElbow.add(lForearm, lHand, this.leftHandTip, this.leftWristTip);

    // Right Arm (Shoulder -> Elbow -> Forearm -> Weapon)
    this.rightShoulder.position.set(0.34, 0.58, 0);
    this.torsoGroup.add(this.rightShoulder);
    const rPauldron = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), trimMat);
    rPauldron.scale.set(1.1, 0.85, 1.1);
    this.rightShoulder.add(rPauldron);

    const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.32, 10), armorMat);
    rUpper.position.y = -0.16;
    rUpper.castShadow = !this.isSoftwareGl;
    this.rightShoulder.add(rUpper);

    this.rightElbow.position.set(0, -0.32, 0);
    this.rightShoulder.add(this.rightElbow);
    const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.3, 10), trimMat);
    rForearm.position.y = -0.15;
    rForearm.castShadow = !this.isSoftwareGl;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), coreMat);
    rHand.position.y = -0.31;
    this.rightElbow.add(rForearm, rHand);

    this.rightHandSlot.position.set(0, -0.31, 0);
    this.rightHandTip.position.set(0, -0.31, 0);
    this.rightWristTip.position.set(0, -0.25, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);
    this.buildElementalWeapon(this.element, cfg);

    // Legs (Hips at y = 0.88)
    this.leftHip.position.set(-0.14, 0.88, 0);
    this.rightHip.position.set(0.14, 0.88, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    for (const hip of [this.leftHip, this.rightHip]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.44, 10), armorMat);
      thigh.position.y = -0.22;
      thigh.castShadow = !this.isSoftwareGl;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.065, 0.42, 10), trimMat);
      shin.position.y = -0.62;
      shin.castShadow = !this.isSoftwareGl;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.24), armorMat);
      boot.position.set(0, -0.83, -0.04);
      boot.castShadow = !this.isSoftwareGl;
      hip.add(thigh, shin, boot);
    }
  }

  private attachFlightWings(accentColor: number) {
    this.wingMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(1.25, 0.48);
    wingShape.lineTo(1.05, -0.15);
    wingShape.lineTo(0.42, -0.32);
    wingShape.closePath();
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    this.leftWing = new THREE.Mesh(wingGeo, this.wingMat);
    this.leftWing.position.set(-0.18, 0.52, 0.22);
    this.leftWing.scale.x = -1;
    this.leftWing.rotation.y = 0.35;
    this.leftWing.visible = false;

    this.rightWing = new THREE.Mesh(wingGeo, this.wingMat);
    this.rightWing.position.set(0.18, 0.52, 0.22);
    this.rightWing.rotation.y = -0.35;
    this.rightWing.visible = false;
    this.torsoGroup.add(this.leftWing, this.rightWing);
  }

  /**
   * Tạo khuôn mặt anime thanh thoát (cằm V mềm, má hồng, mắt 2 tông có mi cong & ánh sáng mắt, mũi nhỏ & nụ cười nhẹ)
   * dùng chung cho các nhân vật nữ tạo hình chi tiết.
   */
  private createAnimeHead(opts: {
    skinMat: THREE.MeshStandardMaterial;
    eyeUpperMat: THREE.MeshStandardMaterial;
    eyeLowerMat: THREE.MeshStandardMaterial;
    browMat: THREE.MeshStandardMaterial;
    mouthMat: THREE.MeshStandardMaterial;
  }) {
    const { skinMat, eyeUpperMat, eyeLowerMat, browMat, mouthMat } = opts;
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const lashMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.08 })
    );
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide });
    const blushMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Upper cranium + soft tapered cheek/chin volume for delicate anime jawline
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.152, 20, 18), skinMat);
    cranium.position.set(0, 0.156, 0.004);
    cranium.scale.set(0.95, 0.98, 0.93);
    cranium.castShadow = !this.isSoftwareGl;

    const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(0.128, 18, 14), skinMat);
    lowerJaw.position.set(0, 0.102, -0.012);
    lowerJaw.scale.set(0.86, 0.88, 0.88);
    lowerJaw.castShadow = !this.isSoftwareGl;

    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), skinMat);
    chin.position.set(0, 0.036, -0.056);
    chin.scale.set(0.84, 0.72, 0.84);

    // Subtle delicate nose hint
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.024, 5), skinMat);
    nose.position.set(0, 0.102, -0.13);
    nose.rotation.x = -Math.PI * 0.42;

    // Gentle curved smile
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0028, 5, 10, Math.PI * 0.55), mouthMat);
    smile.position.set(0, 0.082, -0.118);
    smile.rotation.z = Math.PI * 1.225;
    smile.rotation.x = 0.25;

    this.headPivot.add(cranium, lowerJaw, chin, nose, smile);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
      ear.position.set(s * 0.145, 0.126, 0.012);
      ear.scale.set(0.45, 0.86, 0.68);

      // Soft cheek blush
      const blush = new THREE.Mesh(new THREE.CircleGeometry(0.024, 12), blushMat);
      blush.position.set(s * 0.082, 0.092, -0.116);
      blush.rotation.y = Math.PI - s * 0.44;
      blush.rotation.x = -0.18;
      blush.scale.set(1.25, 0.68, 1);

      // Expressive anime eye group resting cleanly on contoured cheek
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(s * 0.052, 0.126, -0.133);
      eyeGroup.rotation.y = Math.PI - s * 0.23;
      eyeGroup.rotation.x = -0.06;

      const sclera = new THREE.Mesh(new THREE.CircleGeometry(0.024, 16), eyeWhiteMat);
      sclera.scale.set(1.08, 0.92, 1);

      const irisUpper = new THREE.Mesh(new THREE.CircleGeometry(0.0175, 16), eyeUpperMat);
      irisUpper.position.set(0, 0.001, 0.0014);
      irisUpper.scale.set(0.84, 1.06, 1);

      const irisLower = new THREE.Mesh(
        new THREE.CircleGeometry(0.0145, 14, Math.PI, Math.PI),
        eyeLowerMat
      );
      irisLower.position.set(0, -0.0015, 0.0021);
      irisLower.scale.set(0.84, 1.02, 1);

      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0072, 12), pupilMat);
      pupil.position.set(0, 0.001, 0.0027);

      const catchMain = new THREE.Mesh(new THREE.CircleGeometry(0.0052, 10), eyeWhiteMat);
      catchMain.position.set(s * 0.0055, 0.0068, 0.0034);

      const catchTiny = new THREE.Mesh(new THREE.CircleGeometry(0.0028, 8), eyeWhiteMat);
      catchTiny.position.set(-s * 0.0055, -0.0068, 0.0034);

      const upperLash = new THREE.Mesh(
        new THREE.TorusGeometry(0.0255, 0.0044, 6, 14, Math.PI * 0.88),
        lashMat
      );
      upperLash.position.set(0, -0.001, 0.0022);
      upperLash.rotation.z = Math.PI * 0.06;
      upperLash.scale.set(1.06, 0.88, 1);

      const lashWing = new THREE.Mesh(new THREE.ConeGeometry(0.0042, 0.015, 5), lashMat);
      lashWing.position.set(-s * 0.026, 0.007, 0.0022);
      lashWing.rotation.z = s * 0.92;

      const lowerLash = new THREE.Mesh(
        new THREE.TorusGeometry(0.0235, 0.0019, 5, 12, Math.PI * 0.56),
        lashMat
      );
      lowerLash.position.set(0, 0.002, 0.002);
      lowerLash.rotation.z = Math.PI * 1.22;

      eyeGroup.add(sclera, irisUpper, irisLower, pupil, catchMain, catchTiny, upperLash, lashWing, lowerLash);

      // Delicate arched eyebrow
      const brow = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.003, 5, 12, Math.PI * 0.42), browMat);
      brow.position.set(s * 0.052, 0.145, -0.13);
      brow.rotation.y = Math.PI - s * 0.24;
      brow.rotation.z = Math.PI * 0.29 - s * 0.08;

      this.headPivot.add(ear, blush, eyeGroup, brow);
    }
  }

  /**
   * Nhân vật Hệ Băng (theo ảnh tham chiếu):
   * Khuôn mặt anime thanh tú, tóc xanh da trời rẽ ngôi uốn lọn bồng bềnh có mái hất má,
   * váy trắng-tím nhạt hở vai đính đá thoi lam lớn, đai corset vàng điêu khắc,
   * vòng tay quấn chéo họa tiết thoi trắng-vàng kèm tay choàng viền vàng xẻ tà bay bổng,
   * tất bất đối xứng quấn dây vàng và dép quai thanh mảnh.
   */
  private buildWaterCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const hairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ce6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.15,
        roughness: 0.34,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const hairDeepMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.18,
        roughness: 0.32,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    );
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xfbe2d6, roughness: 0.54, metalness: 0.02 })
    );
    const whiteClothMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8f9fe,
        roughness: 0.48,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const bodiceLavenderMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xebe6fa,
        roughness: 0.46,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    );
    const lavenderMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xbcb2e6,
        roughness: 0.44,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    const goldMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xebb33e,
        emissive: 0x78350f,
        emissiveIntensity: 0.16,
        roughness: 0.22,
        metalness: 0.85,
        side: THREE.DoubleSide,
      })
    );
    const goldDeepMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xc28722,
        roughness: 0.28,
        metalness: 0.84,
      })
    );
    const gemMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.4,
        roughness: 0.1,
        metalness: 0.18,
      })
    );
    const eyeDarkMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        roughness: 0.2,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    const eyeBlueMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.52,
        roughness: 0.18,
        side: THREE.DoubleSide,
      })
    );
    const mouthMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xd97d76, roughness: 0.48, side: THREE.DoubleSide })
    );

    const makeExtrudedPanel = (shape: THREE.Shape, depth: number, bevel = 0.0025) =>
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        steps: 1,
      });

    this.torsoGroup.position.set(0, 0.94, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Graceful Slender Neck & Bare Clavicles/Shoulders
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.058, 0.17, 14), skinMat);
    neck.position.y = 0.675;
    const upperChestSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.162, 0.115, 16), skinMat);
    upperChestSkin.position.set(0, 0.578, 0);
    upperChestSkin.scale.set(1.06, 1, 0.74);
    this.torsoGroup.add(neck, upperChestSkin);

    // Sculpted Strapless Gown Bodice (Smooth Lathe Hourglass Profile)
    const bodicePts = [
      new THREE.Vector2(0.125, 0.275),
      new THREE.Vector2(0.132, 0.34),
      new THREE.Vector2(0.16, 0.43),
      new THREE.Vector2(0.168, 0.49),
      new THREE.Vector2(0.162, 0.542),
    ];
    const upperBust = new THREE.Mesh(new THREE.LatheGeometry(bodicePts, 20), bodiceLavenderMat);
    upperBust.scale.set(1.04, 1, 0.76);
    upperBust.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(upperBust);

    for (const side of [-1, 1]) {
      const bustContour = new THREE.Mesh(new THREE.SphereGeometry(0.084, 14, 12), bodiceLavenderMat);
      bustContour.position.set(side * 0.064, 0.466, -0.068);
      bustContour.scale.set(1.0, 0.95, 0.84);
      this.torsoGroup.add(bustContour);
    }

    // Gold Strapless Neckline Collar + Large Framed Cyan Diamond Chest Crystal
    const necklineTrim = new THREE.Mesh(new THREE.TorusGeometry(0.164, 0.013, 8, 26), goldMat);
    necklineTrim.rotation.x = Math.PI / 2 + 0.09;
    necklineTrim.scale.set(1.04, 0.76, 1);
    necklineTrim.position.set(0, 0.54, -0.008);

    const chestFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), goldMat);
    chestFrame.scale.set(1.02, 1.52, 0.4);
    chestFrame.position.set(0, 0.502, -0.144);
    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.043, 0), gemMat);
    chestGem.scale.set(0.95, 1.45, 0.5);
    chestGem.position.set(0, 0.502, -0.153);
    const chestGlint = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.015, 0),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    chestGlint.scale.set(0.7, 1.8, 0.6);
    chestGlint.position.set(-0.008, 0.515, -0.168);
    this.torsoGroup.add(necklineTrim, chestFrame, chestGem, chestGlint);

    // Sculpted Golden Waist Obi Corset with Stylized Front Gold Seam V-Arches
    const obiPts = [
      new THREE.Vector2(0.158, 0.135),
      new THREE.Vector2(0.136, 0.21),
      new THREE.Vector2(0.134, 0.278),
    ];
    const obiBase = new THREE.Mesh(new THREE.LatheGeometry(obiPts, 20), goldMat);
    obiBase.scale.set(1.05, 1, 0.78);
    obiBase.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(obiBase);

    for (const wy of [0.142, 0.275]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.011, 7, 24), goldMat);
      band.rotation.x = Math.PI / 2;
      band.scale.set(1.05, 0.8, 1);
      band.position.y = wy;
      this.torsoGroup.add(band);
    }
    for (const side of [-1, 1]) {
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.132, 0.258, -0.04),
        new THREE.Vector3(side * 0.072, 0.21, -0.105),
        new THREE.Vector3(side * 0.138, 0.155, -0.045),
      ]);
      const archRib = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 10, 0.0085, 6, false), goldDeepMat);
      this.torsoGroup.add(archRib);
    }

    // Fitted Inner Shorts underneath the High-Slit Gown
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.17, 0.145, 16), whiteClothMat);
    pelvis.position.y = 0.062;
    pelvis.scale.set(1.05, 1, 0.78);
    this.torsoGroup.add(pelvis);

    // Front White Tabard with Clean Gold Border Trim (sculpted soft curved taper)
    const tabardOuterShape = new THREE.Shape();
    tabardOuterShape.moveTo(-0.095, 0);
    tabardOuterShape.lineTo(0.095, 0);
    tabardOuterShape.quadraticCurveTo(0.125, -0.38, 0.142, -0.75);
    tabardOuterShape.lineTo(0, -0.788);
    tabardOuterShape.lineTo(-0.142, -0.75);
    tabardOuterShape.quadraticCurveTo(-0.125, -0.38, -0.095, 0);
    tabardOuterShape.closePath();

    const tabardInnerShape = new THREE.Shape();
    tabardInnerShape.moveTo(-0.077, -0.008);
    tabardInnerShape.lineTo(0.077, -0.008);
    tabardInnerShape.quadraticCurveTo(0.105, -0.38, 0.122, -0.732);
    tabardInnerShape.lineTo(0, -0.764);
    tabardInnerShape.lineTo(-0.122, -0.732);
    tabardInnerShape.quadraticCurveTo(-0.105, -0.38, -0.077, -0.008);
    tabardInnerShape.closePath();

    const frontTabardGroup = new THREE.Group();
    frontTabardGroup.position.set(0, 0.142, -0.128);
    frontTabardGroup.rotation.x = 0.105;

    const frontTabardBorder = new THREE.Mesh(makeExtrudedPanel(tabardOuterShape, 0.01, 0.0015), goldMat);
    frontTabardBorder.position.z = -0.005;
    const frontTabardCloth = new THREE.Mesh(makeExtrudedPanel(tabardInnerShape, 0.016, 0.0015), whiteClothMat);
    frontTabardCloth.position.z = -0.008;
    frontTabardCloth.castShadow = !this.isSoftwareGl;
    frontTabardGroup.add(frontTabardBorder, frontTabardCloth);
    this.torsoGroup.add(frontTabardGroup);

    // Graceful Curved Outer White & Inner Lavender Open-Slit Robe Curtains (Back & Flared Sides)
    const backSkirtOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.162, 0.34, 0.74, 22, 1, true, -Math.PI * 0.5, Math.PI),
      whiteClothMat
    );
    backSkirtOuter.position.set(0, -0.225, 0.048);
    backSkirtOuter.rotation.x = -0.15;
    backSkirtOuter.castShadow = !this.isSoftwareGl;

    const backSkirtInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.326, 0.72, 22, 1, true, -Math.PI * 0.48, Math.PI * 0.96),
      lavenderMat
    );
    backSkirtInner.position.set(0, -0.22, 0.038);
    backSkirtInner.rotation.x = -0.15;

    const backSkirtHem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.325, 0.344, 0.036, 22, 1, true, -Math.PI * 0.5, Math.PI),
      goldMat
    );
    backSkirtHem.position.set(0, -0.578, 0.102);
    backSkirtHem.rotation.x = -0.15;
    this.torsoGroup.add(backSkirtOuter, backSkirtInner, backSkirtHem);

    // Crisp Vertical Gold Edge Trim Framing the High Side Thigh Slits + Flared Hem Points
    for (const side of [-1, 1]) {
      const slitTrimCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.158, 0.138, 0.045),
        new THREE.Vector3(side * 0.245, -0.21, 0.075),
        new THREE.Vector3(side * 0.34, -0.585, 0.105),
      ]);
      const slitTrim = new THREE.Mesh(new THREE.TubeGeometry(slitTrimCurve, 12, 0.011, 6, false), goldMat);
      this.torsoGroup.add(slitTrim);
    }

    this.attachFlightWings(cfg.accentColor);

    // Sculpted Anime Head & Flowing Sky-Blue Hair
    this.headPivot.position.set(0, 0.75, 0);
    this.torsoGroup.add(this.headPivot);

    this.createAnimeHead({
      skinMat,
      eyeUpperMat: eyeDarkMat,
      eyeLowerMat: eyeBlueMat,
      browMat: hairDeepMat,
      mouthMat,
    });

    // Smooth Voluminous Sky-Blue Hair Crown & Back Cap
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.166, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCap.position.set(0, 0.158, 0.012);
    hairCap.scale.set(0.98, 1.02, 0.97);
    hairCap.castShadow = !this.isSoftwareGl;
    this.headPivot.add(hairCap);

    // Parted Forehead Bangs, Delicate Center Wisps, Signature Cheek Wings & Long Shoulder Locks
    for (const s of [-1, 1]) {
      const sweptCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.295, -0.115),
        new THREE.Vector3(s * 0.056, 0.256, -0.156),
        new THREE.Vector3(s * 0.116, 0.194, -0.142),
        new THREE.Vector3(s * 0.148, 0.122, -0.088),
      ]);
      const sweptBang = new THREE.Mesh(new THREE.TubeGeometry(sweptCurve, 14, 0.026, 8, false), hairMat);

      const midWispCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.01, 0.296, -0.132),
        new THREE.Vector3(s * 0.019, 0.236, -0.164),
        new THREE.Vector3(s * 0.028, 0.184, -0.155),
      ]);
      const midWisp = new THREE.Mesh(new THREE.TubeGeometry(midWispCurve, 10, 0.014, 6, false), hairMat);
      const midTip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.042, 6), hairMat);
      midTip.position.set(s * 0.032, 0.166, -0.152);
      midTip.rotation.x = Math.PI;
      midTip.rotation.z = s * 0.2;

      // Flared Cheek Wings curving gently outward at jaw height
      const cheekWingCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.144, 0.142, -0.05),
        new THREE.Vector3(s * 0.184, 0.096, -0.044),
        new THREE.Vector3(s * 0.242, 0.082, -0.028),
      ]);
      const cheekWing = new THREE.Mesh(new THREE.TubeGeometry(cheekWingCurve, 10, 0.02, 7, false), hairMat);
      const cheekTip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.072, 7), hairMat);
      cheekTip.position.set(s * 0.268, 0.082, -0.024);
      cheekTip.rotation.z = -s * Math.PI * 0.52;

      // Long Slender Front Framing Hair Locks draping beside collarbones
      const frontLockCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.148, 0.118, -0.042),
        new THREE.Vector3(s * 0.175, -0.07, -0.092),
        new THREE.Vector3(s * 0.132, -0.275, -0.148),
        new THREE.Vector3(s * 0.154, -0.43, -0.132),
      ]);
      const frontLock = new THREE.Mesh(new THREE.TubeGeometry(frontLockCurve, 14, 0.019, 7, false), hairMat);
      const frontLockTip = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.09, 7), hairDeepMat);
      frontLockTip.position.set(s * 0.162, -0.47, -0.125);
      frontLockTip.rotation.x = Math.PI;
      frontLockTip.rotation.z = s * 0.24;

      this.headPivot.add(sweptBang, midWisp, midTip, cheekWing, cheekTip, frontLock, frontLockTip);
    }

    // Layered Cascading Back Hair Strands (No stiff lampshade cylinder — overlapping buoyant curled locks)
    const backStrandSpecs = [
      { xTop: -0.138, xMid: -0.245, xTip: -0.35, yTip: -0.52, zMid: 0.19, zTip: 0.21, curlX: -0.41, curlY: -0.45, rad: 0.036 },
      { xTop: -0.1, xMid: -0.19, xTip: -0.29, yTip: -0.68, zMid: 0.22, zTip: 0.26, curlX: -0.36, curlY: -0.6, rad: 0.04 },
      { xTop: -0.055, xMid: -0.1, xTip: -0.16, yTip: -0.79, zMid: 0.245, zTip: 0.285, curlX: -0.21, curlY: -0.72, rad: 0.044 },
      { xTop: -0.018, xMid: -0.03, xTip: -0.045, yTip: -0.85, zMid: 0.26, zTip: 0.3, curlX: -0.075, curlY: -0.79, rad: 0.045 },
      { xTop: 0.018, xMid: 0.03, xTip: 0.045, yTip: -0.85, zMid: 0.26, zTip: 0.3, curlX: 0.075, curlY: -0.79, rad: 0.045 },
      { xTop: 0.055, xMid: 0.1, xTip: 0.16, yTip: -0.79, zMid: 0.245, zTip: 0.285, curlX: 0.21, curlY: -0.72, rad: 0.044 },
      { xTop: 0.1, xMid: 0.19, xTip: 0.29, yTip: -0.68, zMid: 0.22, zTip: 0.26, curlX: 0.36, curlY: -0.6, rad: 0.04 },
      { xTop: 0.138, xMid: 0.245, xTip: 0.35, yTip: -0.52, zMid: 0.19, zTip: 0.21, curlX: 0.41, curlY: -0.45, rad: 0.036 },
    ];
    for (let bi = 0; bi < backStrandSpecs.length; bi++) {
      const sp = backStrandSpecs[bi];
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sp.xTop, 0.125, 0.125),
        new THREE.Vector3(sp.xMid, -0.26, sp.zMid),
        new THREE.Vector3(sp.xTip, sp.yTip, sp.zTip),
        new THREE.Vector3(sp.curlX, sp.curlY, sp.zTip - 0.025),
      ]);
      const strandTube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 14, sp.rad, 8, false),
        bi % 2 === 0 ? hairMat : hairDeepMat
      );
      strandTube.castShadow = !this.isSoftwareGl;

      const tipCone = new THREE.Mesh(new THREE.ConeGeometry(sp.rad * 0.94, 0.125, 7), hairDeepMat);
      tipCone.position.set(
        sp.curlX + Math.sign(sp.curlX) * 0.026,
        sp.curlY + 0.036,
        sp.zTip - 0.028
      );
      tipCone.rotation.z = -Math.sign(sp.curlX) * 0.68;
      this.headPivot.add(strandTube, tipCone);
    }

    // Arms: Bare Shoulders + White-Gold Diamond Lattice Arm Bands + Hanging Flared Sleeves + White Forearms
    const buildIceArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      shoulder.position.set(side * 0.238, 0.54, 0);
      this.torsoGroup.add(shoulder);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.041, 0.27, 12), skinMat);
      upperArm.position.y = -0.135;
      upperArm.castShadow = !this.isSoftwareGl;
      shoulder.add(upperArm);

      // Iconic White-and-Gold Diamond Lattice Off-Shoulder Cuff Band
      const latticeGroup = new THREE.Group();
      latticeGroup.position.y = -0.068;
      latticeGroup.rotation.z = side * -0.14;

      const latticeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.064, 16), whiteClothMat);
      const topGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.008, 6, 18), goldMat);
      topGoldRing.rotation.x = Math.PI / 2;
      topGoldRing.position.y = 0.032;
      const botGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 6, 18), goldMat);
      botGoldRing.rotation.x = Math.PI / 2;
      botGoldRing.position.y = -0.032;
      latticeGroup.add(latticeCore, topGoldRing, botGoldRing);

      // Diagonal Gold Criss-Cross Lattice Bars forming crisp white diamonds
      for (let d = 0; d < 6; d++) {
        const ang = (d / 6) * Math.PI * 2;
        for (const crossSign of [-1, 1]) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.084, 0.009), goldMat);
          bar.position.set(Math.sin(ang) * 0.057, 0, Math.cos(ang) * 0.057);
          bar.rotation.y = ang;
          bar.rotation.z = crossSign * 0.68;
          latticeGroup.add(bar);
        }
      }
      shoulder.add(latticeGroup);

      // Long Flowing Flared Cape-Sleeve Drape with Crisp Gold Trim & Pointed Swallowtail Tip
      const capeOuterShape = new THREE.Shape();
      capeOuterShape.moveTo(-0.045 * side, 0);
      capeOuterShape.lineTo(0.058 * side, 0);
      capeOuterShape.quadraticCurveTo(0.14 * side, -0.38, 0.165 * side, -0.74);
      capeOuterShape.lineTo(0.098 * side, -0.84);
      capeOuterShape.quadraticCurveTo(-0.02 * side, -0.72, -0.082 * side, -0.64);
      capeOuterShape.closePath();

      const capeInnerShape = new THREE.Shape();
      capeInnerShape.moveTo(-0.03 * side, -0.01);
      capeInnerShape.lineTo(0.044 * side, -0.01);
      capeInnerShape.quadraticCurveTo(0.122 * side, -0.38, 0.145 * side, -0.725);
      capeInnerShape.lineTo(0.092 * side, -0.81);
      capeInnerShape.quadraticCurveTo(-0.01 * side, -0.71, -0.065 * side, -0.63);
      capeInnerShape.closePath();

      const capeDrapeGroup = new THREE.Group();
      capeDrapeGroup.position.set(side * 0.035, -0.09, 0.042);
      capeDrapeGroup.rotation.z = side * 0.17;
      capeDrapeGroup.rotation.x = -0.08;
      capeDrapeGroup.rotation.y = -side * 0.24;

      const capeGoldBorder = new THREE.Mesh(makeExtrudedPanel(capeOuterShape, 0.009, 0.001), goldMat);
      capeGoldBorder.position.z = -0.0045;
      const capeLavenderCloth = new THREE.Mesh(makeExtrudedPanel(capeInnerShape, 0.014, 0.001), lavenderMat);
      capeLavenderCloth.position.z = -0.007;
      capeLavenderCloth.castShadow = !this.isSoftwareGl;

      capeDrapeGroup.add(capeGoldBorder, capeLavenderCloth);
      shoulder.add(capeDrapeGroup);

      // Fitted White Long Forearm Sleeve + Gold Elbow & Wrist Trim + Sculpted Hand
      elbow.position.set(0, -0.27, 0);
      shoulder.add(elbow);

      const elbowGoldBand = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0075, 6, 16), goldMat);
      elbowGoldBand.rotation.x = Math.PI / 2;
      elbowGoldBand.position.y = -0.015;

      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.22, 12), whiteClothMat);
      sleeve.position.y = -0.115;
      sleeve.castShadow = !this.isSoftwareGl;

      const cuffTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.025, 12), goldMat);
      cuffTrim.position.y = -0.215;

      const handPalm = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), skinMat);
      handPalm.scale.set(0.82, 1.18, 0.58);
      handPalm.position.y = -0.262;
      const fingers = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 6), skinMat);
      fingers.rotation.x = Math.PI;
      fingers.scale.set(0.85, 1, 0.52);
      fingers.position.y = -0.298;
      elbow.add(elbowGoldBand, sleeve, cuffTrim, handPalm, fingers);
    };

    buildIceArm(this.leftShoulder, this.leftElbow, -1);
    buildIceArm(this.rightShoulder, this.rightElbow, 1);

    this.leftHandTip.position.set(0, -0.27, 0);
    this.leftWristTip.position.set(0, -0.215, 0);
    this.leftElbow.add(this.leftHandTip, this.leftWristTip);
    this.rightHandSlot.position.set(0, -0.27, 0);
    this.rightHandTip.position.set(0, -0.27, 0);
    this.rightWristTip.position.set(0, -0.215, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);
    this.buildElementalWeapon('water', cfg);

    // Legs: Slender Thighs & Asymmetrical Gold-Strapped White vs Lavender Stockings & Sandals
    this.leftHip.position.set(-0.1, 0.9, 0);
    this.rightHip.position.set(0.1, 0.9, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    const hips = [this.leftHip, this.rightHip];
    hips.forEach((hip, idx) => {
      // idx === 1 (rightHip, +X, viewer's left): Tall White Stocking with Gold Criss-Cross Garter Straps
      // idx === 0 (leftHip, -X, viewer's right): Lavender Thigh Band + Exposed Skin Window + Tall Lavender Shin Stocking with Gold X-Straps
      const isWhiteLeg = idx === 1;

      if (isWhiteLeg) {
        const thighSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.16, 14), skinMat);
        thighSkin.position.y = -0.08;
        thighSkin.castShadow = !this.isSoftwareGl;

        const thighBand = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 16), goldMat);
        thighBand.rotation.x = Math.PI / 2;
        thighBand.position.y = -0.16;

        const thighStocking = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.052, 0.27, 14), whiteClothMat);
        thighStocking.position.y = -0.295;
        thighStocking.castShadow = !this.isSoftwareGl;

        // Criss-cross gold diagonal ribbons over knee/upper calf
        for (const xs of [-1, 1]) {
          const xStrap = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.006, 5, 16), goldMat);
          xStrap.position.y = -0.43;
          xStrap.rotation.x = Math.PI / 2 + xs * 0.48;
          hip.add(xStrap);
        }

        const shinStocking = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.4, 14), whiteClothMat);
        shinStocking.position.y = -0.62;
        shinStocking.castShadow = !this.isSoftwareGl;

        hip.add(thighSkin, thighBand, thighStocking, shinStocking);
      } else {
        const thighSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.053, 0.43, 14), skinMat);
        thighSkin.position.y = -0.215;
        thighSkin.castShadow = !this.isSoftwareGl;

        const garterCloth = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.061, 0.05, 14), lavenderMat);
        garterCloth.position.y = -0.175;
        const garterRimTop = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.0085, 6, 16), goldMat);
        garterRimTop.rotation.x = Math.PI / 2;
        garterRimTop.position.y = -0.15;
        const garterRimBot = new THREE.Mesh(new THREE.TorusGeometry(0.061, 0.0075, 6, 16), goldMat);
        garterRimBot.rotation.x = Math.PI / 2;
        garterRimBot.position.y = -0.2;

        // Diagonal gold X-ribbons wrapping knee down to tall lavender shin stocking
        for (const xs of [-1, 1]) {
          const xStrap = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0065, 5, 16), goldMat);
          xStrap.position.y = -0.34;
          xStrap.rotation.x = Math.PI / 2 + xs * 0.56;
          hip.add(xStrap);
        }

        const shinTopTrim = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.01, 6, 16), goldMat);
        shinTopTrim.rotation.x = Math.PI / 2;
        shinTopTrim.position.y = -0.43;

        const shinStocking = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.04, 0.39, 14), lavenderMat);
        shinStocking.position.y = -0.625;
        shinStocking.castShadow = !this.isSoftwareGl;

        hip.add(thighSkin, garterCloth, garterRimTop, garterRimBot, shinTopTrim, shinStocking);
      }

      // Slender Strappy Sandals (curved sole + front skin toes + crossed sandal straps)
      const strapMat = isWhiteLeg ? whiteClothMat : lavenderMat;
      const ankleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.0085, 6, 16), goldMat);
      ankleStrap.rotation.x = Math.PI / 2;
      ankleStrap.position.y = -0.815;

      const sandalSole = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.022, 12), goldMat);
      sandalSole.scale.set(1.0, 1, 2.05);
      sandalSole.position.set(0, -0.886, -0.022);
      sandalSole.castShadow = !this.isSoftwareGl;

      const bareFoot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skinMat);
      bareFoot.scale.set(0.95, 0.58, 1.92);
      bareFoot.position.set(0, -0.864, -0.022);

      for (const cs of [-1, 1]) {
        const crossStrap = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, 0.092), strapMat);
        crossStrap.position.set(0, -0.842, -0.026);
        crossStrap.rotation.y = cs * 0.42;
        crossStrap.rotation.x = 0.25;
        hip.add(crossStrap);
      }

      hip.add(ankleStrap, sandalSole, bareFoot);
    });
  }

  /**
   * Nhân vật Hệ Thủy - Furina (theo ảnh tham chiếu):
   * Khuôn mặt anime thanh tú mắt 2 sắc lam-ngọc, tóc bob trắng bồng bềnh uốn sóng ánh xanh băng có ahoge & 2 dải tóc dài,
   * mũ chóp xanh navy đội nghiêng có vương miện vàng, nơ xanh & lông vũ đôi,
   * áo đuôi tôm xanh navy chiết eo viền vàng lượn cong (không khối hộp), gi-lê trắng, nơ cổ xếp tầng cài đá quý,
   * tà đuôi én lượn mềm nhiều lớp, nơ eo kèm tua vàng, găng tay & tất/bốt bất đối xứng có diềm xếp ly cổ chân.
   */
  private buildHydroCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xfbe3d7, roughness: 0.54, metalness: 0.02 })
    );
    const hairWhiteMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf3f7ff,
        emissive: 0xbfdbfe,
        emissiveIntensity: 0.09,
        roughness: 0.34,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const hairBlueMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.16,
        roughness: 0.32,
        metalness: 0.07,
        side: THREE.DoubleSide,
      })
    );
    const navyCoatMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x13286b,
        roughness: 0.52,
        metalness: 0.14,
        side: THREE.DoubleSide,
      })
    );
    const royalBlueMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.15,
        roughness: 0.44,
        metalness: 0.14,
        side: THREE.DoubleSide,
      })
    );
    const paleIceMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        roughness: 0.46,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    );
    const whiteClothMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.5,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const darkLeatherMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.44,
        metalness: 0.16,
      })
    );
    const goldMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0b83a,
        emissive: 0x78350f,
        emissiveIntensity: 0.16,
        roughness: 0.22,
        metalness: 0.86,
        side: THREE.DoubleSide,
      })
    );
    const gemMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.45,
        roughness: 0.1,
        metalness: 0.2,
      })
    );
    const eyeDarkMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        roughness: 0.2,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    const eyeCyanMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.54,
        roughness: 0.16,
        side: THREE.DoubleSide,
      })
    );
    const mouthMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xd97d76, roughness: 0.48, side: THREE.DoubleSide })
    );

    const makeExtrudedPanel = (shape: THREE.Shape, depth: number, bevel = 0.0025) =>
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        steps: 1,
      });

    this.torsoGroup.position.set(0, 0.94, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Graceful Neck & High Navy Choker Collar with Gold Rim
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.165, 14), skinMat);
    neck.position.y = 0.675;
    this.torsoGroup.add(neck);

    const choker = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.064, 14), navyCoatMat);
    choker.position.y = 0.635;
    const chokerTrim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.0075, 6, 18), goldMat);
    chokerTrim.rotation.x = Math.PI / 2;
    chokerTrim.position.y = 0.665;
    this.torsoGroup.add(choker, chokerTrim);

    // Contoured White Waistcoat (Smooth Lathe Hourglass Profile + Sculpted Front V-Points)
    const vestPts = [
      new THREE.Vector2(0.168, 0.115),
      new THREE.Vector2(0.142, 0.185),
      new THREE.Vector2(0.128, 0.275),
      new THREE.Vector2(0.155, 0.415),
      new THREE.Vector2(0.172, 0.515),
      new THREE.Vector2(0.142, 0.585),
    ];
    const innerVest = new THREE.Mesh(new THREE.LatheGeometry(vestPts, 20), whiteClothMat);
    innerVest.scale.set(1.04, 1, 0.76);
    innerVest.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(innerVest);

    for (const side of [-1, 1]) {
      const bustShape = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), whiteClothMat);
      bustShape.position.set(side * 0.058, 0.465, -0.064);
      bustShape.scale.set(0.98, 0.95, 0.84);
      this.torsoGroup.add(bustShape);

      // Cutaway pointed front waistcoat hem flaps
      const vestPointShape = new THREE.Shape();
      vestPointShape.moveTo(0, 0);
      vestPointShape.lineTo(side * 0.088, 0.028);
      vestPointShape.lineTo(side * 0.068, -0.105);
      vestPointShape.lineTo(side * 0.008, -0.085);
      vestPointShape.closePath();
      const vestPoint = new THREE.Mesh(makeExtrudedPanel(vestPointShape, 0.014, 0.002), whiteClothMat);
      vestPoint.position.set(0, 0.125, -0.122);
      vestPoint.rotation.x = 0.12;
      this.torsoGroup.add(vestPoint);
    }

    // Crisp White Tailored Shorts with Smooth Curved Cuffs
    const pelvisShorts = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.18, 0.14, 16), whiteClothMat);
    pelvisShorts.position.y = 0.035;
    pelvisShorts.scale.set(1.06, 1, 0.8);
    pelvisShorts.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(pelvisShorts);

    // Layered Ruffled Navy Jabot / Cravat & Framed Sapphire Chest Brooch
    const makeRuffleTier = (w: number, h: number, z: number, y: number, mat: THREE.Material) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(w * 0.65, -h * 0.25, w * 0.5, -h * 0.85);
      s.quadraticCurveTo(w * 0.2, -h * 1.05, 0, -h * 0.92);
      s.quadraticCurveTo(-w * 0.2, -h * 1.05, -w * 0.5, -h * 0.85);
      s.quadraticCurveTo(-w * 0.65, -h * 0.25, 0, 0);
      const m = new THREE.Mesh(makeExtrudedPanel(s, 0.012, 0.002), mat);
      m.position.set(0, y, z);
      m.rotation.x = 0.12;
      return m;
    };
    const jabotBack = makeRuffleTier(0.14, 0.2, -0.136, 0.605, navyCoatMat);
    const jabotFront = makeRuffleTier(0.105, 0.135, -0.146, 0.608, royalBlueMat);

    const broochRim = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.016, 14), goldMat);
    broochRim.rotation.x = Math.PI / 2;
    broochRim.position.set(0, 0.578, -0.158);
    const broochGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 0), gemMat);
    broochGem.scale.set(1, 1.25, 0.52);
    broochGem.position.set(0, 0.578, -0.165);
    this.torsoGroup.add(jabotBack, jabotFront, broochRim, broochGem);

    // Contoured Royal Navy Cropped Tailcoat (Curved Fitted Back + Sleek Cutaway Front Lapels — Zero Boxy Slabs!)
    const coatBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.186, 0.146, 0.42, 20, 1, true, -Math.PI * 0.64, Math.PI * 1.28),
      navyCoatMat
    );
    coatBack.position.set(0, 0.39, 0.01);
    coatBack.scale.set(1.06, 1, 0.8);
    coatBack.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(coatBack);

    for (const side of [-1, 1]) {
      // Sculpted Cutaway Tailcoat Front Lapel wrapping smoothly around bust & tapering at waist
      const lapelShape = new THREE.Shape();
      lapelShape.moveTo(0, 0.19);
      lapelShape.quadraticCurveTo(side * 0.068, 0.165, side * 0.098, 0.05);
      lapelShape.quadraticCurveTo(side * 0.095, -0.09, side * 0.062, -0.185);
      lapelShape.lineTo(side * 0.135, -0.155);
      lapelShape.quadraticCurveTo(side * 0.165, 0.02, side * 0.142, 0.17);
      lapelShape.closePath();

      const frontLapel = new THREE.Mesh(makeExtrudedPanel(lapelShape, 0.016, 0.0025), navyCoatMat);
      frontLapel.position.set(side * 0.024, 0.39, -0.098);
      frontLapel.rotation.y = side * -0.44;
      frontLapel.rotation.x = 0.06;
      frontLapel.castShadow = !this.isSoftwareGl;

      // Crisp Gold Lapel Edge Trim tracing cutaway curve
      const lapelRimCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.042, 0.565, -0.125),
        new THREE.Vector3(side * 0.088, 0.44, -0.138),
        new THREE.Vector3(side * 0.086, 0.31, -0.128),
        new THREE.Vector3(side * 0.128, 0.225, -0.095),
      ]);
      const lapelTrim = new THREE.Mesh(new THREE.TubeGeometry(lapelRimCurve, 12, 0.0085, 6, false), goldMat);

      // Three crisp gold coat buttons per side
      for (const [idxB, by] of [0.46, 0.37, 0.285].entries()) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.014, 10), goldMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(side * (0.066 + idxB * 0.006), by, -0.14 + idxB * 0.005);
        this.torsoGroup.add(btn);
      }

      // Royal blue braided aiguillette shoulder cord + gold pin medallion
      const shoulderCord = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.0095, 6, 14, Math.PI), royalBlueMat);
      shoulderCord.position.set(side * 0.18, 0.555, -0.078);
      shoulderCord.rotation.x = 0.55;
      shoulderCord.rotation.z = Math.PI + side * 0.22;
      const shoulderPin = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), goldMat);
      shoulderPin.position.set(side * 0.145, 0.57, -0.122);

      // Sleek Contoured Swallowtail Side Coattails (Curved Teardrop Coat Panels — Zero Boxy Rectangles!)
      const tailOuterShape = new THREE.Shape();
      tailOuterShape.moveTo(-0.04 * side, 0);
      tailOuterShape.lineTo(0.085 * side, 0);
      tailOuterShape.quadraticCurveTo(0.24 * side, -0.34, 0.22 * side, -0.74);
      tailOuterShape.lineTo(0.095 * side, -0.84);
      tailOuterShape.quadraticCurveTo(0.01 * side, -0.58, -0.085 * side, -0.54);
      tailOuterShape.closePath();

      const tailInnerShape = new THREE.Shape();
      tailInnerShape.moveTo(-0.028 * side, -0.01);
      tailInnerShape.lineTo(0.072 * side, -0.01);
      tailInnerShape.quadraticCurveTo(0.218 * side, -0.34, 0.198 * side, -0.715);
      tailInnerShape.lineTo(0.095 * side, -0.805);
      tailInnerShape.quadraticCurveTo(0.015 * side, -0.56, -0.068 * side, -0.525);
      tailInnerShape.closePath();

      const sideTailGroup = new THREE.Group();
      sideTailGroup.position.set(side * 0.165, 0.175, 0.048);
      sideTailGroup.rotation.y = -side * 0.36;
      sideTailGroup.rotation.z = side * 0.18;
      sideTailGroup.rotation.x = -0.14;

      const tailRimMesh = new THREE.Mesh(makeExtrudedPanel(tailOuterShape, 0.01, 0.0015), royalBlueMat);
      tailRimMesh.position.z = -0.005;
      const tailNavyMesh = new THREE.Mesh(makeExtrudedPanel(tailInnerShape, 0.014, 0.0015), navyCoatMat);
      tailNavyMesh.position.z = -0.004;
      tailNavyMesh.castShadow = !this.isSoftwareGl;
      const tailPaleInner = new THREE.Mesh(makeExtrudedPanel(tailInnerShape, 0.008, 0.001), paleIceMat);
      tailPaleInner.position.z = -0.011;

      sideTailGroup.add(tailRimMesh, tailNavyMesh, tailPaleInner);
      this.torsoGroup.add(frontLapel, lapelTrim, shoulderCord, shoulderPin, sideTailGroup);
    }

    // Dramatic Curved Back Coattail Bustle & Lining
    const backTailUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.37, 0.82, 20, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
      navyCoatMat
    );
    backTailUpper.position.set(0, -0.24, 0.062);
    backTailUpper.rotation.x = -0.17;
    backTailUpper.castShadow = !this.isSoftwareGl;

    const backTailLining = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158, 0.35, 0.78, 18, 1, true, -Math.PI * 0.4, Math.PI * 0.8),
      paleIceMat
    );
    backTailLining.position.set(0, -0.23, 0.05);
    backTailLining.rotation.x = -0.17;

    const backTailHem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.352, 0.374, 0.032, 20, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
      royalBlueMat
    );
    backTailHem.position.set(0, -0.635, 0.13);
    backTailHem.rotation.x = -0.17;
    this.torsoGroup.add(backTailUpper, backTailLining, backTailHem);

    // Waist Sash, Sculpted Front-Left Sapphire Waist Bow, Back Satin Bow & Dangling Gold Tassels
    const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.015, 7, 22), navyCoatMat);
    waistBand.rotation.x = Math.PI / 2;
    waistBand.scale.set(1.06, 0.82, 1);
    waistBand.position.y = 0.185;
    this.torsoGroup.add(waistBand);

    const makeRibbonLoopShape = (side: number, w: number, h: number) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(side * w * 0.7, h * 0.85, side * w, 0.005);
      s.quadraticCurveTo(side * w * 0.75, -h * 0.85, 0, -0.006);
      s.closePath();
      return s;
    };

    // Front waist blue bow + sapphire gem + 3 hanging golden tassels
    const frontBow = new THREE.Group();
    frontBow.position.set(-0.072, 0.18, -0.138);
    frontBow.rotation.z = -0.12;
    for (const bs of [-1, 1]) {
      const bowWing = new THREE.Mesh(
        makeExtrudedPanel(makeRibbonLoopShape(bs, 0.078, 0.044), 0.01, 0.002),
        royalBlueMat
      );
      bowWing.position.z = -0.005;
      const tailRibbonShape = new THREE.Shape();
      tailRibbonShape.moveTo(-0.012, 0);
      tailRibbonShape.lineTo(0.012, 0);
      tailRibbonShape.quadraticCurveTo(bs * 0.025, -0.07, bs * 0.036, -0.135);
      tailRibbonShape.lineTo(bs * 0.01, -0.12);
      tailRibbonShape.closePath();
      const tailRibbon = new THREE.Mesh(
        makeExtrudedPanel(tailRibbonShape, 0.008, 0.001),
        bs === 1 ? paleIceMat : royalBlueMat
      );
      tailRibbon.position.set(bs * 0.016, -0.01, 0.002);
      frontBow.add(bowWing, tailRibbon);
    }
    const bowGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), gemMat);
    bowGem.position.set(0, 0, -0.012);
    bowGem.scale.set(1.05, 1.25, 0.55);
    frontBow.add(bowGem);

    for (let t = -1; t <= 1; t++) {
      const tasselDrop = new THREE.Mesh(
        new THREE.ConeGeometry(0.013, 0.042, 8),
        t === 1 ? gemMat : goldMat
      );
      tasselDrop.position.set(0.042 + t * 0.046, -0.085 - Math.abs(t) * 0.012, -0.004);
      frontBow.add(tasselDrop);
    }
    this.torsoGroup.add(frontBow);

    // Large Satin Back Bow at the small of her back (+Z)
    const backBow = new THREE.Group();
    backBow.position.set(0, 0.185, 0.148);
    for (const bs of [-1, 1]) {
      const loopMesh = new THREE.Mesh(
        makeExtrudedPanel(makeRibbonLoopShape(bs, 0.125, 0.068), 0.014, 0.002),
        royalBlueMat
      );
      loopMesh.position.z = -0.006;

      const streamerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bs * 0.018, -0.01, 0.004),
        new THREE.Vector3(bs * 0.056, -0.16, 0.042),
        new THREE.Vector3(bs * 0.095, -0.33, 0.075),
      ]);
      const streamer = new THREE.Mesh(new THREE.TubeGeometry(streamerCurve, 10, 0.018, 6, false), paleIceMat);
      streamer.scale.set(1.2, 1, 0.35);
      backBow.add(loopMesh, streamer);
    }
    const backKnot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), navyCoatMat);
    backBow.add(backKnot);
    this.torsoGroup.add(backBow);

    this.attachFlightWings(cfg.accentColor);

    // Sculpted Anime Head, Fluffy Wavy Silver-Blue Hair Bob, Ahoge, Twin Long Tails & Jaunty Mini Top Hat
    this.headPivot.position.set(0, 0.75, 0);
    this.torsoGroup.add(this.headPivot);

    this.createAnimeHead({
      skinMat,
      eyeUpperMat: eyeDarkMat,
      eyeLowerMat: eyeCyanMat,
      browMat: hairBlueMat,
      mouthMat,
    });

    // Silvery-White Voluminous Bob Crown
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairWhiteMat
    );
    hairCap.position.set(0, 0.158, 0.01);
    hairCap.scale.set(0.99, 1.02, 0.98);
    hairCap.castShadow = !this.isSoftwareGl;
    this.headPivot.add(hairCap);

    // Asymmetric Sweeping Layered Bangs (Soft curved tubes + tapered tips instead of stiff blocks)
    const bangCurves: { pts: THREE.Vector3[]; rad: number; mat: THREE.Material; tipX: number; tipY: number; tipZ: number; tipRz: number }[] = [
      {
        pts: [new THREE.Vector3(-0.02, 0.29, -0.115), new THREE.Vector3(-0.075, 0.24, -0.155), new THREE.Vector3(-0.11, 0.175, -0.145)],
        rad: 0.024,
        mat: hairWhiteMat,
        tipX: -0.118,
        tipY: 0.15,
        tipZ: -0.138,
        tipRz: -0.25,
      },
      {
        pts: [new THREE.Vector3(0.01, 0.295, -0.122), new THREE.Vector3(-0.008, 0.235, -0.16), new THREE.Vector3(-0.022, 0.18, -0.152)],
        rad: 0.02,
        mat: hairWhiteMat,
        tipX: -0.026,
        tipY: 0.158,
        tipZ: -0.148,
        tipRz: -0.15,
      },
      {
        pts: [new THREE.Vector3(0.025, 0.292, -0.115), new THREE.Vector3(0.076, 0.238, -0.154), new THREE.Vector3(0.112, 0.174, -0.142)],
        rad: 0.023,
        mat: hairBlueMat,
        tipX: 0.12,
        tipY: 0.148,
        tipZ: -0.136,
        tipRz: 0.25,
      },
    ];
    for (const bc of bangCurves) {
      const bangTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bc.pts), 10, bc.rad, 7, false),
        bc.mat
      );
      const bangTip = new THREE.Mesh(new THREE.ConeGeometry(bc.rad * 0.96, 0.055, 6), bc.mat);
      bangTip.position.set(bc.tipX, bc.tipY, bc.tipZ);
      bangTip.rotation.x = Math.PI;
      bangTip.rotation.z = bc.tipRz;
      this.headPivot.add(bangTube, bangTip);
    }

    // Fluffy Curled Wavy Cheek Locks & Voluminous Bob Curls (white + sky-blue under-curls)
    for (const s of [-1, 1]) {
      const waveCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.135, 0.195, -0.06),
        new THREE.Vector3(s * 0.162, 0.115, -0.068),
        new THREE.Vector3(s * 0.155, 0.048, -0.048),
        new THREE.Vector3(s * 0.215, 0.028, -0.015),
      ]);
      const waveLock = new THREE.Mesh(new THREE.TubeGeometry(waveCurve, 12, 0.028, 7, false), hairWhiteMat);
      const waveTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.028, 0.088, 7),
        s === 1 ? hairBlueMat : hairWhiteMat
      );
      waveTip.position.set(s * 0.242, 0.03, -0.008);
      waveTip.rotation.z = -s * Math.PI * 0.48;

      const underCurlCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.125, 0.15, 0.025),
        new THREE.Vector3(s * 0.175, 0.065, 0.045),
        new THREE.Vector3(s * 0.225, 0.035, 0.065),
      ]);
      const underCurl = new THREE.Mesh(
        new THREE.TubeGeometry(underCurlCurve, 10, 0.028, 7, false),
        s === 1 ? hairBlueMat : hairWhiteMat
      );
      const underCurlTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.027, 0.085, 7),
        s === 1 ? hairBlueMat : hairWhiteMat
      );
      underCurlTip.position.set(s * 0.252, 0.042, 0.072);
      underCurlTip.rotation.z = -s * Math.PI * 0.42;

      const rearBob = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 10), hairWhiteMat);
      rearBob.scale.set(1.06, 1.25, 0.92);
      rearBob.position.set(s * 0.105, 0.092, 0.085);

      this.headPivot.add(waveLock, waveTip, underCurl, underCurlTip, rearBob);
    }

    // Graceful Curved Ahoge Feather Strand on Crown
    const ahogeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.31, -0.01),
      new THREE.Vector3(-0.042, 0.435, -0.025),
      new THREE.Vector3(-0.118, 0.495, -0.015),
      new THREE.Vector3(-0.16, 0.44, 0.005),
    ]);
    const ahoge = new THREE.Mesh(new THREE.TubeGeometry(ahogeCurve, 14, 0.014, 6, false), hairWhiteMat);
    this.headPivot.add(ahoge);

    // Twin Long Flowing Back Hair Tails (S-curved sky-blue / ice-white locks)
    for (const s of [-1, 1]) {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.055, 0.05, 0.14),
        new THREE.Vector3(s * 0.125, -0.22, 0.21),
        new THREE.Vector3(s * 0.22, -0.52, 0.3),
        new THREE.Vector3(s * 0.31, -0.76, 0.34),
        new THREE.Vector3(s * 0.355, -0.71, 0.32),
      ]);
      const tailMat = s === 1 ? hairBlueMat : hairWhiteMat;
      const longTail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.04, 8, false), tailMat);
      longTail.castShadow = !this.isSoftwareGl;
      const tailEndCone = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.145, 7), tailMat);
      tailEndCone.position.set(s * 0.375, -0.66, 0.31);
      tailEndCone.rotation.z = s * -0.55;
      this.headPivot.add(longTail, tailEndCone);
    }

    // Jaunty Tilted Mini Top Hat with Ornate Gold Crown Crest, Blue Ribbon Bow & Dual Feathers
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0.095, 0.304, -0.01);
    hatGroup.rotation.z = -0.35;
    hatGroup.rotation.x = -0.08;

    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.152, 0.018, 22), navyCoatMat);
    hatBrim.castShadow = !this.isSoftwareGl;
    const hatBrimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.008, 6, 22), goldMat);
    hatBrimTrim.rotation.x = Math.PI / 2;
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.086, 0.145, 20), navyCoatMat);
    hatCrown.position.y = 0.075;
    hatCrown.castShadow = !this.isSoftwareGl;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.089, 0.032, 20), royalBlueMat);
    hatBand.position.y = 0.025;
    hatGroup.add(hatBrim, hatBrimTrim, hatCrown, hatBand);

    for (let c = -2; c <= 2; c++) {
      const ang = c * 0.45 - 0.15;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.072 - Math.abs(c) * 0.01, 5), goldMat);
      spike.position.set(Math.sin(ang) * 0.102, 0.17 - Math.abs(c) * 0.005, -Math.cos(ang) * 0.102);
      spike.rotation.x = -0.14;
      const tipGem = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), gemMat);
      tipGem.position.set(
        Math.sin(ang) * 0.106,
        0.2 - Math.abs(c) * 0.008,
        -Math.cos(ang) * 0.106
      );
      hatGroup.add(spike, tipGem);
    }

    const hatBowGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 0), gemMat);
    hatBowGem.position.set(0.108, 0.035, -0.04);
    for (const fb of [-1, 1]) {
      const bowLoop = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.052, 6), royalBlueMat);
      bowLoop.position.set(0.105, 0.035 + fb * 0.022, -0.04 + fb * 0.018);
      bowLoop.rotation.x = fb * 0.8;
      hatGroup.add(bowLoop);
    }
    const feather1 = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.19, 6), hairWhiteMat);
    feather1.position.set(0.135, 0.088, 0.02);
    feather1.rotation.z = -0.58;
    feather1.rotation.x = 0.28;
    feather1.scale.set(0.55, 1, 1.2);
    const feather2 = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.15, 6), hairBlueMat);
    feather2.position.set(0.125, 0.032, 0.04);
    feather2.rotation.z = -1.2;
    feather2.rotation.x = 0.35;
    feather2.scale.set(0.55, 1, 1.2);
    hatGroup.add(hatBowGem, feather1, feather2);

    this.headPivot.add(hatGroup);

    // Arms: Tailored Navy Sleeves + Flared Gold-Trimmed Cuffs + Ruffled Frills + Asymmetrical Gloves
    const buildWaterArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      shoulder.position.set(side * 0.24, 0.54, 0);
      this.torsoGroup.add(shoulder);

      const pauldronPuff = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), navyCoatMat);
      pauldronPuff.scale.set(1.04, 0.94, 1.04);
      shoulder.add(pauldronPuff);

      const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.28, 12), navyCoatMat);
      upperSleeve.position.y = -0.14;
      upperSleeve.castShadow = !this.isSoftwareGl;
      shoulder.add(upperSleeve);

      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);

      const forearmSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.058, 0.21, 12), navyCoatMat);
      forearmSleeve.position.y = -0.105;
      forearmSleeve.castShadow = !this.isSoftwareGl;

      const goldCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.034, 14), goldMat);
      goldCuff.position.y = -0.195;
      const wristRuffle = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.062, 12), navyCoatMat);
      wristRuffle.rotation.x = Math.PI;
      wristRuffle.position.y = -0.218;

      // Right hand (side === 1) wears dark glove; Left hand (side === -1) wears crisp white glove
      const gloveMat = side === 1 ? darkLeatherMat : whiteClothMat;
      const wristGlove = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.06, 10), gloveMat);
      wristGlove.position.y = -0.244;
      const handPalm = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), gloveMat);
      handPalm.scale.set(0.84, 1.15, 0.58);
      handPalm.position.y = -0.275;
      const fingers = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 6), gloveMat);
      fingers.rotation.x = Math.PI;
      fingers.scale.set(0.85, 1, 0.52);
      fingers.position.y = -0.308;

      elbow.add(forearmSleeve, goldCuff, wristRuffle, wristGlove, handPalm, fingers);
    };

    buildWaterArm(this.leftShoulder, this.leftElbow, -1);
    buildWaterArm(this.rightShoulder, this.rightElbow, 1);

    this.leftHandTip.position.set(0, -0.285, 0);
    this.leftWristTip.position.set(0, -0.23, 0);
    this.leftElbow.add(this.leftHandTip, this.leftWristTip);
    this.rightHandSlot.position.set(0, -0.285, 0);
    this.rightHandTip.position.set(0, -0.285, 0);
    this.rightWristTip.position.set(0, -0.23, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);
    this.buildElementalWeapon('hydro', cfg);

    // Legs: Slender Thighs, Black Leather Thigh Garters, Asymmetrical Stocking vs Bare Calf, Pleated Ruffles & Sleek Heeled Boots
    this.leftHip.position.set(-0.1, 0.9, 0);
    this.rightHip.position.set(0.1, 0.9, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    const hips = [this.leftHip, this.rightHip];
    hips.forEach((hip, idx) => {
      // idx === 0 -> leftHip (-X, left leg: bare calf + deep navy heeled boot)
      // idx === 1 -> rightHip (+X, right leg: tall white stocking + pale-ice heeled boot)
      const isWhiteStockingLeg = idx === 1;

      const thighSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.054, 0.42, 14), skinMat);
      thighSkin.position.y = -0.21;
      thighSkin.castShadow = !this.isSoftwareGl;

      const thighStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.062, 0.034, 14), darkLeatherMat);
      thighStrap.position.y = -0.175;
      const strapBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 0.014), goldMat);
      strapBuckle.position.set(0, -0.175, -0.062);
      hip.add(thighSkin, thighStrap, strapBuckle);

      if (!isWhiteStockingLeg) {
        const charmGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), gemMat);
        charmGem.position.set(-0.055, -0.225, -0.028);
        charmGem.scale.set(0.85, 1.35, 0.6);
        hip.add(charmGem);
      }

      const lowerMat = isWhiteStockingLeg ? whiteClothMat : skinMat;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.04, 0.36, 14), lowerMat);
      shin.position.y = -0.57;
      shin.castShadow = !this.isSoftwareGl;

      // Fluffy Pleated Ankle Ruffle Collar (Scalloped frill rings)
      const ankleRuffle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.066, 16), paleIceMat);
      ankleRuffle.position.y = -0.74;
      const ankleRuffleTop = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 6, 16), whiteClothMat);
      ankleRuffleTop.rotation.x = Math.PI / 2;
      ankleRuffleTop.position.y = -0.715;
      const ankleRuffleBot = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.009, 6, 16), paleIceMat);
      ankleRuffleBot.rotation.x = Math.PI / 2;
      ankleRuffleBot.position.y = -0.768;

      // Sculpted Rounded Heeled Ankle Boots (No blocky box feet!)
      const bootMat = isWhiteStockingLeg ? paleIceMat : navyCoatMat;
      const bootUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.049, 0.125, 14), bootMat);
      bootUpper.position.y = -0.812;
      bootUpper.castShadow = !this.isSoftwareGl;

      const footToe = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), bootMat);
      footToe.scale.set(0.95, 0.68, 2.02);
      footToe.position.set(0, -0.866, -0.034);
      footToe.castShadow = !this.isSoftwareGl;

      const soleTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.047, 0.018, 12), darkLeatherMat);
      soleTrim.scale.set(0.96, 1, 2.02);
      soleTrim.position.set(0, -0.888, -0.034);

      const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.048, 8), darkLeatherMat);
      heel.position.set(0, -0.884, 0.036);

      const bootBow = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), royalBlueMat);
      bootBow.scale.set(1.35, 0.62, 0.55);
      bootBow.position.set(0, -0.818, -0.054);

      hip.add(
        shin,
        ankleRuffle,
        ankleRuffleTop,
        ankleRuffleBot,
        bootUpper,
        footToe,
        soleTrim,
        heel,
        bootBow
      );
    });

    this.attachHydroFeetSeal();
  }

  /**
   * Nhân vật Hệ Hỏa (Image 3):
   * Mũ cao bồi cam rộng vành có 2 huy hiệu tròn xanh + dây quai đỏ,
   * tóc đen chĩa, mình trần cơ bắp đeo chuỗi hạt đỏ & mặt dây chuyền,
   * tay trái rực lửa + vòng tay, đai lưng cam có dao găm, quần đùi đen túi xanh, bốt đen.
   */
  private buildFireCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xe3af8a, roughness: 0.58, metalness: 0.04 })
    );
    const hatMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.62, metalness: 0.06 })
    );
    const redMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.1 })
    );
    const badgeBlueMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      })
    );
    const blackClothMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78, metalness: 0.08 })
    );
    const hairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.12 })
    );
    const silverMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.8 })
    );
    const leatherMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75, metalness: 0.1 })
    );
    const greenSheathMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.65, metalness: 0.12 })
    );
    const pouchBlueMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6, metalness: 0.1 })
    );
    const flameMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf97316,
        emissiveIntensity: 2.1,
        roughness: 0.2,
      })
    );

    this.torsoGroup.position.set(0, 0.94, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Pelvis (black shorts waist)
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 12), blackClothMat);
    pelvis.position.y = 0.01;
    pelvis.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(pelvis);

    // Orange Utility Belt + Silver/Red Buckle + Side Diagonal Strap
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.075, 14), hatMat);
    belt.position.y = 0.085;
    this.torsoGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.04), silverMat);
    buckle.position.set(0, 0.085, -0.22);
    const buckleCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.048), redMat);
    buckleCore.position.set(0, 0.085, -0.222);
    this.torsoGroup.add(buckle, buckleCore);

    const sideBeltStrap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.03), hatMat);
    sideBeltStrap.position.set(-0.23, 0.01, -0.05);
    sideBeltStrap.rotation.z = -0.45;
    this.torsoGroup.add(sideBeltStrap);

    // Dagger sheath strapped at left hip (+X side)
    const daggerGroup = new THREE.Group();
    daggerGroup.position.set(0.25, 0.06, -0.02);
    daggerGroup.rotation.z = -0.55;
    daggerGroup.rotation.x = 0.2;
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.025, 0.44, 8), greenSheathMat);
    sheath.position.y = -0.1;
    const daggerHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.18, 8), leatherMat);
    daggerHandle.position.y = 0.19;
    daggerGroup.add(sheath, daggerHandle);
    this.torsoGroup.add(daggerGroup);

    // Shirtless Muscular Torso (broad chest tapering to waist + pectorals + 6-pack abs)
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.19, 0.56, 12), skinMat);
    chest.position.y = 0.39;
    chest.scale.set(1.12, 1, 0.76);
    chest.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(chest);

    for (const s of [-1, 1]) {
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), skinMat);
      pec.position.set(s * 0.11, 0.51, -0.125);
      pec.scale.set(1.1, 0.78, 0.65);
      this.torsoGroup.add(pec);
    }
    for (let row = 0; row < 3; row++) {
      for (const s of [-1, 1]) {
        const ab = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.062, 0.045), skinMat);
        ab.position.set(s * 0.048, 0.36 - row * 0.075, -0.155);
        this.torsoGroup.add(ab);
      }
    }

    // Neck & Red Beaded Necklace with Skull Medallion Pendant
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10), skinMat);
    neck.position.y = 0.68;
    this.torsoGroup.add(neck);

    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), redMat);
      bead.position.set(Math.sin(a) * 0.115, 0.635 - Math.max(0, -Math.cos(a)) * 0.05, Math.cos(a) * 0.11);
      this.torsoGroup.add(bead);
    }
    const pendant = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.024, 12), silverMat);
    pendant.rotation.x = Math.PI / 2;
    pendant.position.set(0, 0.52, -0.195);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.1, 6), redMat);
    tassel.rotation.x = Math.PI;
    tassel.position.set(0, 0.43, -0.195);
    this.torsoGroup.add(pendant, tassel);

    this.attachFlightWings(cfg.accentColor);

    // Head + Spiky Dark Hair + Iconic Orange Cowboy Hat
    this.headPivot.position.set(0, 0.74, 0);
    this.torsoGroup.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), skinMat);
    head.position.y = 0.15;
    head.castShadow = !this.isSoftwareGl;
    this.headPivot.add(head);

    // Grin & Eyes facing -Z
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.02), hairMat);
      eye.position.set(s * 0.056, 0.16, -0.156);
      this.headPivot.add(eye);
    }
    const grin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.02), silverMat);
    grin.position.set(0, 0.09, -0.155);
    this.headPivot.add(grin);

    // Spiky Black Hair Tufts
    for (let h = 0; h < 9; h++) {
      const ang = (h / 9) * Math.PI * 2;
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 5), hairMat);
      tuft.position.set(Math.sin(ang) * 0.15, 0.14, Math.cos(ang) * 0.15);
      tuft.rotation.z = -Math.sin(ang) * 0.75;
      tuft.rotation.x = Math.cos(ang) * 0.75;
      this.headPivot.add(tuft);
    }

    // Orange Wide-Brimmed Cowboy Hat
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.25, 0);
    hatGroup.rotation.x = -0.08;

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.028, 22), hatMat);
    brim.scale.set(1.05, 1, 1.15);
    brim.castShadow = !this.isSoftwareGl;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.19, 0.21, 16), hatMat);
    crown.position.y = 0.11;
    crown.castShadow = !this.isSoftwareGl;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.196, 0.042, 16), redMat);
    hatBand.position.y = 0.035;
    hatGroup.add(brim, crown, hatBand);

    // Two blue smiley/frown badge medallions on the front of the hat crown (-Z)
    for (const s of [-1, 1]) {
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.024, 12), badgeBlueMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(s * 0.062, 0.095, -0.185);
      hatGroup.add(badge);
    }

    // Red chin cord loops
    const chinCord = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 16, Math.PI), redMat);
    chinCord.rotation.z = Math.PI;
    chinCord.position.set(0, -0.09, -0.05);
    hatGroup.add(chinCord);

    this.headPivot.add(hatGroup);

    // Left Arm (Bare muscular arm + black tattoo band + blazing flame aura + bracelet & log-pose cuff)
    this.leftShoulder.position.set(-0.34, 0.56, 0);
    this.torsoGroup.add(this.leftShoulder);
    const lDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), skinMat);
    this.leftShoulder.add(lDeltoid);

    const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.31, 10), skinMat);
    lUpper.position.y = -0.16;
    lUpper.castShadow = !this.isSoftwareGl;
    const tattoo = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.072, 0.12, 10), blackClothMat);
    tattoo.position.y = -0.13;
    const armStraps = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 6, 14), hatMat);
    armStraps.rotation.x = Math.PI / 2;
    armStraps.position.y = -0.27;
    this.leftShoulder.add(lUpper, tattoo, armStraps);

    this.leftElbow.position.set(0, -0.31, 0);
    this.leftShoulder.add(this.leftElbow);
    const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.054, 0.29, 10), skinMat);
    lForearm.position.y = -0.15;
    lForearm.castShadow = !this.isSoftwareGl;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.055, 10), badgeBlueMat);
    cuff.position.y = -0.24;
    const bracelet = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 12), redMat);
    bracelet.rotation.x = Math.PI / 2;
    bracelet.position.y = -0.275;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
    lHand.position.y = -0.31;

    // Blazing flame plume wrapping the forearm like Image 3!
    const armFlame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 6), flameMat);
    armFlame.position.set(-0.04, -0.12, 0.02);
    armFlame.rotation.z = 0.25;
    this.leftHandTip.position.set(0, -0.31, 0);
    this.leftWristTip.position.set(0, -0.24, 0);
    this.leftElbow.add(lForearm, cuff, bracelet, lHand, armFlame, this.leftHandTip, this.leftWristTip);

    // Jet flame thruster cone for Fire F flight (left hand)
    this.leftJetFlame = this.createHandJetFlame();
    this.leftJetFlame.position.set(0, -0.33, 0);
    this.leftElbow.add(this.leftJetFlame);

    // Right Arm (Bare muscular arm + fiery fist slot)
    this.rightShoulder.position.set(0.34, 0.56, 0);
    this.torsoGroup.add(this.rightShoulder);
    const rDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), skinMat);
    this.rightShoulder.add(rDeltoid);

    const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.31, 10), skinMat);
    rUpper.position.y = -0.16;
    rUpper.castShadow = !this.isSoftwareGl;
    this.rightShoulder.add(rUpper);

    this.rightElbow.position.set(0, -0.31, 0);
    this.rightShoulder.add(this.rightElbow);
    const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.054, 0.29, 10), skinMat);
    rForearm.position.y = -0.15;
    rForearm.castShadow = !this.isSoftwareGl;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), skinMat);
    rHand.position.y = -0.31;
    this.rightElbow.add(rForearm, rHand);

    this.rightHandSlot.position.set(0, -0.31, 0);
    this.rightHandTip.position.set(0, -0.31, 0);
    this.rightWristTip.position.set(0, -0.24, 0);
    this.rightJetFlame = this.createHandJetFlame();
    this.rightJetFlame.position.set(0, -0.33, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip, this.rightJetFlame);
    this.buildElementalWeapon('fire', cfg);

    // Legs (Black knee-length shorts + blue thigh pouch on left leg + bare calves + black boots)
    this.leftHip.position.set(-0.135, 0.89, 0);
    this.rightHip.position.set(0.135, 0.89, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    [this.leftHip, this.rightHip].forEach((hip, idx) => {
      const shortsLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.48, 10), blackClothMat);
      shortsLeg.position.y = -0.24;
      shortsLeg.castShadow = !this.isSoftwareGl;

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.054, 0.26, 10), skinMat);
      shin.position.y = -0.58;
      shin.castShadow = !this.isSoftwareGl;

      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.2, 10), blackClothMat);
      bootShaft.position.y = -0.76;
      const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.24), blackClothMat);
      bootFoot.position.set(0, -0.845, -0.04);
      bootFoot.castShadow = !this.isSoftwareGl;

      hip.add(shortsLeg, shin, bootShaft, bootFoot);

      // Blue thigh pouch & strap on one leg (Image 3)
      if (idx === 1) {
        const legStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.045, 10), pouchBlueMat);
        legStrap.position.y = -0.4;
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.09), pouchBlueMat);
        pouch.position.set(0.105, -0.4, 0);
        hip.add(legStrap, pouch);
      }
    });
  }

  /**
   * Nhân vật Hệ Phong (Reference Image 4):
   * Tóc vàng chĩa có đuôi xanh rêu, mắt tím than, áo khoác mở xanh rêu cổ đen viền vàng
   * có 3 khóa kim loại hình thoi trước ngực, áo thun trong đen, quần jean xám xanh nhạt có xích hông,
   * bốt xanh rêu. Bình thường không cầm vũ khí; khi đánh thường cầm Cung Phong hoặc ném Đinh Ba Gió.
   */
  private buildWindCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xf7dcd0, roughness: 0.56, metalness: 0.03 })
    );
    const blondeHairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf3d466,
        emissive: 0x6b5a14,
        emissiveIntensity: 0.1,
        roughness: 0.45,
        metalness: 0.08,
      })
    );
    const greenTipHairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x6c9c6d,
        roughness: 0.48,
        metalness: 0.08,
      })
    );
    const jacketMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x678a70,
        roughness: 0.72,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    );
    const darkShirtMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b222c,
        roughness: 0.78,
        metalness: 0.1,
      })
    );
    const goldTrimMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xd6b25e,
        roughness: 0.3,
        metalness: 0.78,
      })
    );
    const claspSilverMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.25,
        metalness: 0.85,
      })
    );
    const jeansMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aaec2,
        roughness: 0.75,
        metalness: 0.06,
      })
    );
    const bootMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c7b65,
        roughness: 0.7,
        metalness: 0.12,
      })
    );
    const eyeMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x453a56,
        roughness: 0.22,
      })
    );
    const mouthMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x9e3d4c,
        roughness: 0.4,
      })
    );

    this.torsoGroup.position.set(0, 0.94, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Pelvis (jeans top + belt)
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 12), jeansMat);
    pelvis.position.y = 0.01;
    pelvis.scale.set(1.04, 1, 0.82);
    pelvis.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.055, 14), darkShirtMat);
    belt.position.y = 0.095;
    belt.scale.set(1.04, 1, 0.83);
    this.torsoGroup.add(belt);

    // Hanging dark beaded pocket chain on right hip (-X side)
    for (let c = 0; c < 6; c++) {
      const t = c / 5;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.019, 6, 6), darkShirtMat);
      bead.position.set(
        -0.21 - Math.sin(t * Math.PI) * 0.045,
        0.04 - Math.sin(t * Math.PI) * 0.16,
        -0.11 + t * 0.17
      );
      this.torsoGroup.add(bead);
    }

    // Dark Undershirt Torso
    const undershirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.195, 0.58, 12), darkShirtMat);
    undershirt.position.y = 0.37;
    undershirt.scale.set(1.06, 1, 0.78);
    undershirt.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(undershirt);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.14, 10), skinMat);
    neck.position.y = 0.68;
    this.torsoGroup.add(neck);

    // Open Sage-Green Jacket (back + left/right open coat halves + lower coat tails)
    const jacketBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.265, 0.245, 0.74, 14, 1, true, -Math.PI * 0.58, Math.PI * 1.16),
      jacketMat
    );
    jacketBack.position.set(0, 0.27, 0.02);
    jacketBack.scale.set(1.08, 1, 0.84);
    jacketBack.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(jacketBack);

    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.24), jacketMat);
      panel.position.set(side * 0.175, 0.28, -0.02);
      panel.rotation.y = side * -0.18;
      panel.castShadow = !this.isSoftwareGl;
      this.torsoGroup.add(panel);

      // Gold pocket accent near hem
      const pocketTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.05), goldTrimMat);
      pocketTrim.position.set(side * 0.22, 0.08, -0.13);
      pocketTrim.rotation.z = side * 0.25;
      this.torsoGroup.add(pocketTrim);

      // Dark pointed collar / lapel edged with gold trim
      const lapel = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 4), darkShirtMat);
      lapel.position.set(side * 0.155, 0.54, -0.14);
      lapel.rotation.x = Math.PI + 0.18;
      lapel.rotation.z = side * 0.42;
      const lapelGold = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.26, 0.02), goldTrimMat);
      lapelGold.position.set(side * 0.125, 0.54, -0.175);
      lapelGold.rotation.z = side * 0.34;
      this.torsoGroup.add(lapel, lapelGold);

      // Raised dark collar wing behind neck
      const collarWing = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.04), darkShirtMat);
      collarWing.position.set(side * 0.12, 0.69, 0.08);
      collarWing.rotation.y = side * 0.55;
      collarWing.rotation.z = side * -0.25;
      const collarEdge = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.022, 0.045), goldTrimMat);
      collarEdge.position.set(side * 0.12, 0.76, 0.08);
      collarEdge.rotation.y = side * 0.55;
      collarEdge.rotation.z = side * -0.25;
      this.torsoGroup.add(collarWing, collarEdge);
    }

    // 3 Metallic Diamond/Octagonal Clasps across dark chest strap (matching Reference Image)
    const chestStrap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.04), darkShirtMat);
    chestStrap.position.set(0, 0.56, -0.175);
    this.torsoGroup.add(chestStrap);
    for (const cx of [-0.088, 0, 0.088]) {
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), claspSilverMat);
      clasp.position.set(cx, 0.56, -0.195);
      clasp.scale.set(0.9, 1.05, 0.55);
      this.torsoGroup.add(clasp);
    }

    // Keep hidden wing refs initialized (never shown for Wind; Wind uses windFeetVortex)
    this.attachFlightWings(cfg.accentColor);
    this.attachWindFeetVortex();

    // Head + Spiky Blonde Hair with Green Tips + Dark Purple-Gray Anime Eyes
    this.headPivot.position.set(0, 0.74, 0);
    this.torsoGroup.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 14), skinMat);
    head.position.y = 0.15;
    head.castShadow = !this.isSoftwareGl;
    this.headPivot.add(head);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
      eye.position.set(s * 0.058, 0.15, -0.152);
      eye.scale.set(1.05, 1.15, 0.45);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.018), darkShirtMat);
      brow.position.set(s * 0.058, 0.186, -0.154);
      brow.rotation.z = -s * 0.14;
      this.headPivot.add(eye, brow);
    }

    const smile = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.024, 0.016), mouthMat);
    smile.position.set(0, 0.088, -0.152);
    this.headPivot.add(smile);

    // Blonde hair cap + layered spiky tufts with green tips
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      blondeHairMat
    );
    hairCap.position.set(0, 0.165, 0.01);
    hairCap.castShadow = !this.isSoftwareGl;
    this.headPivot.add(hairCap);

    // Top ahoge / spiky crown tufts
    for (let h = 0; h < 8; h++) {
      const ang = (h / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.18, 5), blondeHairMat);
      spike.position.set(Math.sin(ang) * 0.145, 0.2, Math.cos(ang) * 0.145);
      spike.rotation.z = -Math.sin(ang) * 0.68;
      spike.rotation.x = Math.cos(ang) * 0.68;
      this.headPivot.add(spike);
    }
    const topSweep = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), blondeHairMat);
    topSweep.position.set(-0.04, 0.34, -0.02);
    topSweep.rotation.z = 0.55;
    topSweep.rotation.x = -0.18;
    this.headPivot.add(topSweep);

    // Front bangs (blonde upper + green tip)
    for (const bx of [-0.075, 0, 0.075]) {
      const bangTop = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.13, 5), blondeHairMat);
      bangTop.position.set(bx, 0.22, -0.145);
      bangTop.rotation.x = Math.PI * 0.92;
      bangTop.rotation.z = bx * 1.4;
      const bangTip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.09, 5), greenTipHairMat);
      bangTip.position.set(bx * 1.15, 0.145, -0.158);
      bangTip.rotation.x = Math.PI * 0.95;
      bangTip.rotation.z = bx * 1.4;
      this.headPivot.add(bangTop, bangTip);
    }

    // Side & back spiky green-tipped hair
    for (const s of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 5), greenTipHairMat);
      sideLock.position.set(s * 0.155, 0.08, -0.06);
      sideLock.rotation.x = Math.PI * 0.92;
      sideLock.rotation.z = s * 0.18;
      this.headPivot.add(sideLock);
    }

    // Arms (Sage-green jacket sleeves + dark gold-trimmed cuffs + bare hands)
    const buildWindArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      shoulder.position.set(side * 0.31, 0.56, 0);
      this.torsoGroup.add(shoulder);

      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), jacketMat);
      shoulder.add(shoulderCap);

      const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.07, 0.31, 10), jacketMat);
      upperSleeve.position.y = -0.16;
      upperSleeve.castShadow = !this.isSoftwareGl;
      shoulder.add(upperSleeve);

      elbow.position.set(0, -0.31, 0);
      shoulder.add(elbow);

      const forearmSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.24, 10), jacketMat);
      forearmSleeve.position.y = -0.12;
      forearmSleeve.castShadow = !this.isSoftwareGl;

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.065, 10), darkShirtMat);
      cuff.position.y = -0.255;
      const cuffGold = new THREE.Mesh(new THREE.TorusGeometry(0.061, 0.009, 6, 14), goldTrimMat);
      cuffGold.rotation.x = Math.PI / 2;
      cuffGold.position.y = -0.225;

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.054, 8, 8), skinMat);
      hand.position.y = -0.31;
      elbow.add(forearmSleeve, cuff, cuffGold, hand);
    };

    buildWindArm(this.leftShoulder, this.leftElbow, -1);
    buildWindArm(this.rightShoulder, this.rightElbow, 1);

    this.leftHandSlot.position.set(0, -0.31, 0);
    this.leftHandTip.position.set(0, -0.31, 0);
    this.leftWristTip.position.set(0, -0.24, 0);
    this.leftElbow.add(this.leftHandSlot, this.leftHandTip, this.leftWristTip);

    this.rightHandSlot.position.set(0, -0.31, 0);
    this.rightHandTip.position.set(0, -0.31, 0);
    this.rightWristTip.position.set(0, -0.24, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);

    this.buildElementalWeapon('wind', cfg);

    // Legs (Light blue-gray slim jeans + sage-green combat boots)
    this.leftHip.position.set(-0.12, 0.9, 0);
    this.rightHip.position.set(0.12, 0.9, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    for (const hip of [this.leftHip, this.rightHip]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.44, 10), jeansMat);
      thigh.position.y = -0.22;
      thigh.castShadow = !this.isSoftwareGl;

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.28, 10), jeansMat);
      shin.position.y = -0.56;
      shin.castShadow = !this.isSoftwareGl;

      const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.068, 0.16, 10), bootMat);
      bootCuff.position.y = -0.76;
      const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.085, 0.23), bootMat);
      bootFoot.position.set(0, -0.845, -0.04);
      bootFoot.castShadow = !this.isSoftwareGl;
      const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.028, 0.24), darkShirtMat);
      bootSole.position.set(0, -0.885, -0.04);

      hip.add(thigh, shin, bootCuff, bootFoot, bootSole);
    }
  }

  /**
   * Nhân vật Hệ Thổ (Toph-inspired Earthbender):
   * Tóc đen búi cao kèm băng đô xanh lục viền vàng + 2 cục bông trắng 2 bên,
   * áo giáp vải trắng kem không tay khoác ngoài áo xanh lục đậm, đai thắt lưng đính khuy vàng,
   * quần rộng xanh rêu lửng đi chân trần với vòng cổ tay/cổ chân xanh lục viền vàng.
   * Không cầm vũ khí khi đứng yên; găng tay đá nâu bọc lấy tay khi đấm/F.
   */
  private buildEarthCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xf4d2bc, roughness: 0.6, metalness: 0.03 })
    );
    const blackHairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.55, metalness: 0.08 })
    );
    const creamVestMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf5f0d6,
        roughness: 0.65,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const darkGreenMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b6d34,
        roughness: 0.62,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    );
    const olivePantsMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b5c2b,
        roughness: 0.72,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const beltMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x1b2e1e, roughness: 0.52, metalness: 0.14 })
    );
    const goldMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xe5b842, roughness: 0.25, metalness: 0.82 })
    );
    const whitePomMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, metalness: 0.02 })
    );
    const blindEyeMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xb7d4c8,
        emissive: 0x64748b,
        emissiveIntensity: 0.22,
        roughness: 0.28,
      })
    );

    this.torsoGroup.position.set(0, 0.92, 0);
    this.bodyPivot.add(this.torsoGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.14, 10), skinMat);
    neck.position.y = 0.66;
    this.torsoGroup.add(neck);

    // Green high-collar inner tunic peeking at neckline
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.08, 12), darkGreenMat);
    collar.position.y = 0.6;
    this.torsoGroup.add(collar);

    // Cream sleeveless wrap vest (top & waist)
    const vestChest = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.195, 0.44, 12), creamVestMat);
    vestChest.position.y = 0.41;
    vestChest.scale.set(1.08, 1, 0.8);
    vestChest.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(vestChest);

    // Diagonal cream lapel accent & gold shoulder clasp
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.04), creamVestMat);
    lapel.position.set(0.03, 0.43, -0.155);
    lapel.rotation.z = 0.22;
    const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), goldMat);
    clasp.position.set(-0.14, 0.56, -0.165);
    this.torsoGroup.add(lapel, clasp);

    // Wide dark forest-green studded belt
    const waistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.208, 0.218, 0.18, 14), beltMat);
    waistBelt.position.y = 0.12;
    waistBelt.scale.set(1.08, 1, 0.82);
    this.torsoGroup.add(waistBelt);

    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.42;
      for (const yOff of [0.16, 0.08]) {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), goldMat);
        stud.position.set(Math.sin(ang) * 0.22, yOff, -Math.cos(ang) * 0.178);
        this.torsoGroup.add(stud);
      }
    }

    // Flared cream front apron & back panel below belt
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, 0.03), creamVestMat);
    frontApron.position.set(0, -0.18, -0.155);
    frontApron.rotation.x = -0.1;
    frontApron.castShadow = !this.isSoftwareGl;
    const backApron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.035), creamVestMat);
    backApron.position.set(0, -0.17, 0.155);
    backApron.rotation.x = 0.1;
    this.torsoGroup.add(frontApron, backApron);

    this.attachFlightWings(cfg.accentColor);

    // Head, Top Bun, Green/Gold Headband, White Pom-Poms & Bangs
    this.headPivot.position.set(0, 0.75, 0);
    this.torsoGroup.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 14), skinMat);
    head.position.y = 0.145;
    head.castShadow = !this.isSoftwareGl;
    this.headPivot.add(head);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.027, 8, 8), blindEyeMat);
      eye.position.set(s * 0.058, 0.145, -0.152);
      eye.scale.set(1.08, 1.12, 0.45);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.018), blackHairMat);
      brow.position.set(s * 0.058, 0.184, -0.154);
      brow.rotation.z = -s * 0.15;
      this.headPivot.add(eye, brow);
    }

    // Black hair cap + large high rounded bun + spiky side bangs
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.182, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      blackHairMat
    );
    hairCap.position.set(0, 0.16, 0.012);
    this.headPivot.add(hairCap);

    const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), blackHairMat);
    topBun.position.set(0, 0.35, 0.055);
    topBun.scale.set(1.04, 1.12, 1.05);
    topBun.castShadow = !this.isSoftwareGl;
    this.headPivot.add(topBun);

    // Dark green headband with gold lower trim + twin white pom-poms
    const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.166, 0.184, 0.095, 16), darkGreenMat);
    headband.position.set(0, 0.255, 0.015);
    headband.rotation.x = 0.18;
    const headbandGold = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.012, 6, 20), goldMat);
    headbandGold.rotation.x = Math.PI / 2 + 0.18;
    headbandGold.position.set(0, 0.215, 0.006);
    this.headPivot.add(headband, headbandGold);

    for (const s of [-1, 1]) {
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), whitePomMat);
      pom.position.set(s * 0.185, 0.195, -0.02);
      const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.18, 5), blackHairMat);
      sideLock.position.set(s * 0.145, 0.08, -0.085);
      sideLock.rotation.x = Math.PI * 0.94;
      sideLock.rotation.z = s * 0.14;
      this.headPivot.add(pom, sideLock);
    }

    for (const bx of [-0.07, -0.022, 0.028, 0.072]) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.15, 5), blackHairMat);
      bang.position.set(bx, 0.18, -0.158);
      bang.rotation.x = Math.PI * 0.95;
      bang.rotation.z = bx * 0.85;
      this.headPivot.add(bang);
    }

    // Wide Forest-Green Short Sleeves + Bare Forearms + Green/Gold Wrist Cuffs + Bare Hands
    const buildEarthArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      shoulder.position.set(side * 0.305, 0.56, 0);
      this.torsoGroup.add(shoulder);

      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.128, 0.32, 10), darkGreenMat);
      sleeve.position.y = -0.15;
      sleeve.castShadow = !this.isSoftwareGl;
      shoulder.add(sleeve);

      elbow.position.set(0, -0.3, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.05, 0.27, 10), skinMat);
      forearm.position.y = -0.13;
      forearm.castShadow = !this.isSoftwareGl;

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.074, 0.095, 10), darkGreenMat);
      cuff.position.y = -0.23;
      const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.009, 6, 14), goldMat);
      cuffTrim.rotation.x = Math.PI / 2;
      cuffTrim.position.y = -0.185;

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
      hand.position.y = -0.31;
      elbow.add(forearm, cuff, cuffTrim, hand);
    };

    buildEarthArm(this.leftShoulder, this.leftElbow, -1);
    buildEarthArm(this.rightShoulder, this.rightElbow, 1);

    this.leftHandSlot.position.set(0, -0.31, 0);
    this.leftHandTip.position.set(0, -0.31, 0);
    this.leftWristTip.position.set(0, -0.24, 0);
    this.leftElbow.add(this.leftHandSlot, this.leftHandTip, this.leftWristTip);

    this.rightHandSlot.position.set(0, -0.31, 0);
    this.rightHandTip.position.set(0, -0.31, 0);
    this.rightWristTip.position.set(0, -0.24, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);

    // Toggleable Brown Stone Gauntlets wrapped around fists (visible on BASIC punches & F dive!)
    const makeRockGauntlet = () => {
      const g = new THREE.Group();
      const rockMat = new THREE.MeshStandardMaterial({
        color: 0x7c5338,
        roughness: 0.9,
        metalness: 0.08,
        flatShading: true,
      });
      const crackMat = new THREE.MeshStandardMaterial({
        color: 0x5c3d28,
        roughness: 0.92,
        flatShading: true,
      });
      const fistRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 0), rockMat);
      fistRock.scale.set(1.05, 1.15, 1.1);
      const cuffRock = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.16, 6), crackMat);
      cuffRock.position.y = 0.09;
      g.add(fistRock, cuffRock);
      g.visible = false;
      return g;
    };
    this.earthLeftGauntlet = makeRockGauntlet();
    this.earthRightGauntlet = makeRockGauntlet();
    this.leftHandSlot.add(this.earthLeftGauntlet);
    this.rightHandSlot.add(this.earthRightGauntlet);

    // Wide Cropped Olive-Green Pants + Bare Calves + Green/Gold Ankle Cuffs + Bare Feet
    this.leftHip.position.set(-0.13, 0.88, 0);
    this.rightHip.position.set(0.13, 0.88, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    for (const hip of [this.leftHip, this.rightHip]) {
      const widePants = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.148, 0.56, 10), olivePantsMat);
      widePants.position.y = -0.27;
      widePants.castShadow = !this.isSoftwareGl;

      const bareShin = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.05, 0.25, 10), skinMat);
      bareShin.position.y = -0.66;

      const ankleCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.11, 10), darkGreenMat);
      ankleCuff.position.y = -0.77;
      const ankleTrim = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.009, 6, 14), goldMat);
      ankleTrim.rotation.x = Math.PI / 2;
      ankleTrim.position.y = -0.715;

      const bareFoot = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.06, 0.21), skinMat);
      bareFoot.position.set(0, -0.84, -0.045);
      bareFoot.castShadow = !this.isSoftwareGl;

      hip.add(widePants, bareShin, ankleCuff, ankleTrim, bareFoot);
    }
  }

  /**
   * Nhân vật Hệ Mộc (Sơ Đại Mộc Tông — Hashirama Senju):
   * Tóc đen dài xõa lưng nhiều tầng, băng trán Làng Lá thép bạc có 4 đinh tán & 2 dải vải sau đầu,
   * áo trong xanh rêu sẫm cổ cao, giáp samurai đỏ sơn mài nhiều tầng (giáp ngực viền dây buộc & ngọc Mộc Độn,
   * giáp vai Sode 3 tầng gắn khớp vai, giáp hông Kusazuri 3 tầng 4 phía),
   * nẹp tay Kote đỏ có dây buộc & vòng ấn Mộc Độn, quần sẫm, băng quấn chân trắng & dép shinobi.
   */
  private buildWoodCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xdca57c, roughness: 0.54, metalness: 0.04 })
    );
    const blackHairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.38, metalness: 0.12 })
    );
    const headBandMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.72,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    );
    const silverPlateMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.24, metalness: 0.86 })
    );
    const redArmorMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x8f2420,
        roughness: 0.36,
        metalness: 0.28,
        side: THREE.DoubleSide,
      })
    );
    const darkLacquerMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x3b1210, roughness: 0.56, metalness: 0.18 })
    );
    const darkInnerMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1f2821,
        roughness: 0.78,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const goldMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xe5b842, roughness: 0.24, metalness: 0.85 })
    );
    const mokutonGlowMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x16a34a,
        emissiveIntensity: 1.15,
        roughness: 0.2,
        metalness: 0.18,
      })
    );
    const whiteBandageMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85, metalness: 0.02 })
    );
    const bandageCreaseMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.88, metalness: 0.02 })
    );
    const sandalMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.75, metalness: 0.06 })
    );
    const eyeMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.22 })
    );
    const sageMarkMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: 0x450a0a,
        emissiveIntensity: 0.25,
        roughness: 0.48,
      })
    );

    // Anchor torsoGroup properly at waist height on bodyPivot
    this.torsoGroup.position.set(0, 0.94, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Pelvis (dark shinobi inner garment)
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.22, 0.2, 12), darkInnerMat);
    pelvis.position.y = 0.01;
    pelvis.scale.set(1.06, 1, 0.82);
    pelvis.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(pelvis);

    // Inner dark moss-charcoal shinobi tunic & high mesh collar
    const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.195, 0.58, 12), darkInnerMat);
    innerShirt.position.y = 0.37;
    innerShirt.scale.set(1.08, 1, 0.8);
    innerShirt.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(innerShirt);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.084, 0.15, 10), skinMat);
    neck.position.y = 0.67;
    this.torsoGroup.add(neck);

    const highCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.14, 0.11, 12, 1, true),
      darkInnerMat
    );
    highCollar.position.y = 0.61;
    highCollar.scale.set(1.08, 1, 0.9);
    this.torsoGroup.add(highCollar);

    // Segmented Red Lacquered Samurai Cuirass (Do)
    const upperCuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.238, 0.24, 14), redArmorMat);
    upperCuirass.position.y = 0.45;
    upperCuirass.scale.set(1.12, 1, 0.86);
    upperCuirass.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(upperCuirass);

    // 3 overlapping laminar lower chest armor bands with dark cord borders
    for (let tier = 0; tier < 3; tier++) {
      const ty = 0.305 - tier * 0.072;
      const rTop = 0.236 - tier * 0.008;
      const rBot = 0.232 - tier * 0.006;
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 0.068, 14), redArmorMat);
      plate.position.y = ty;
      plate.scale.set(1.11, 1, 0.86);
      plate.castShadow = !this.isSoftwareGl;
      const cordTrim = new THREE.Mesh(new THREE.TorusGeometry(rTop * 0.99, 0.011, 6, 20), darkLacquerMat);
      cordTrim.rotation.x = Math.PI / 2;
      cordTrim.scale.set(1.12, 0.87, 1);
      cordTrim.position.y = ty + 0.032;
      this.torsoGroup.add(plate, cordTrim);
    }

    // Top breastplate lacquer rim & front cord lacing
    const chestTopRim = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.014, 6, 20), darkLacquerMat);
    chestTopRim.rotation.x = Math.PI / 2;
    chestTopRim.scale.set(1.13, 0.87, 1);
    chestTopRim.position.y = 0.565;
    this.torsoGroup.add(chestTopRim);

    // Watagami shoulder straps connecting front and back cuirass over the trapezius
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.32), redArmorMat);
      strap.position.set(side * 0.165, 0.585, 0);
      strap.rotation.z = side * -0.14;
      strap.castShadow = !this.isSoftwareGl;
      const frontStud = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), goldMat);
      frontStud.position.set(side * 0.165, 0.56, -0.17);
      const backStud = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), goldMat);
      backStud.position.set(side * 0.165, 0.56, 0.17);
      this.torsoGroup.add(strap, frontStud, backStud);
    }

    // Chest Mokuton Jade/Gold Crest & Front Armor Ties
    const chestCrestFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), goldMat);
    chestCrestFrame.position.set(0, 0.47, -0.215);
    chestCrestFrame.scale.set(1.0, 1.28, 0.42);
    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), mokutonGlowMat);
    chestGem.position.set(0, 0.47, -0.228);
    chestGem.scale.set(0.92, 1.22, 0.45);
    this.torsoGroup.add(chestCrestFrame, chestGem);

    for (const side of [-1, 1]) {
      const cordTie = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.022), darkLacquerMat);
      cordTie.position.set(side * 0.09, 0.45, -0.215);
      cordTie.rotation.z = side * 0.32;
      this.torsoGroup.add(cordTie);
    }

    // Wide Dark Waist Obi Sash + Gold Buckle
    const waistObi = new THREE.Mesh(new THREE.CylinderGeometry(0.226, 0.236, 0.11, 14), darkLacquerMat);
    waistObi.position.y = 0.095;
    waistObi.scale.set(1.1, 1, 0.86);
    this.torsoGroup.add(waistObi);

    const obiBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.068, 0.03), goldMat);
    obiBuckle.position.set(0, 0.095, -0.205);
    const obiGem = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), mokutonGlowMat);
    obiGem.position.set(0, 0.095, -0.22);
    this.torsoGroup.add(obiBuckle, obiGem);

    // 4-Direction 3-Tier Kusazuri Waist Tassets (Giáp hông 3 tầng tách mảnh linh hoạt)
    const createKusazuriFlap = (
      width: number,
      x: number,
      z: number,
      rotY: number,
      tiltX: number,
      tiltZ: number
    ) => {
      const flap = new THREE.Group();
      flap.position.set(x, 0.06, z);
      flap.rotation.y = rotY;
      flap.rotation.x = tiltX;
      flap.rotation.z = tiltZ;

      for (let t = 0; t < 3; t++) {
        const w = width + t * 0.026;
        const py = -0.04 - t * 0.088;
        const pz = -t * 0.012;
        const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.076, 0.028), redArmorMat);
        plate.position.set(0, py, pz);
        plate.castShadow = !this.isSoftwareGl;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.008, 0.018, 0.032), darkLacquerMat);
        trim.position.set(0, py - 0.032, pz);
        flap.add(plate, trim);

        for (const sx of [-1, 1]) {
          const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.01, 5, 5), goldMat);
          rivet.position.set(sx * (w * 0.36), py + 0.015, pz - 0.016);
          flap.add(rivet);
        }
      }
      this.torsoGroup.add(flap);
    };

    // Front-left & front-right split tassets, side hip tassets, and rear tasset
    createKusazuriFlap(0.185, -0.115, -0.185, 0.22, -0.16, 0);
    createKusazuriFlap(0.185, 0.115, -0.185, -0.22, -0.16, 0);
    createKusazuriFlap(0.24, -0.245, 0.01, Math.PI / 2, -0.18, 0);
    createKusazuriFlap(0.24, 0.245, 0.01, -Math.PI / 2, -0.18, 0);
    createKusazuriFlap(0.36, 0, 0.19, Math.PI, -0.18, 0);

    this.attachFlightWings(cfg.accentColor);

    // Head, Konoha Forehead Protector & Iconic Long Black Hashirama Hair
    this.headPivot.position.set(0, 0.74, 0);
    this.torsoGroup.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 14), skinMat);
    head.position.y = 0.145;
    head.castShadow = !this.isSoftwareGl;
    this.headPivot.add(head);

    // Eyes, determined brows, mouth & crimson Senju/Sage under-eye markings facing -Z
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.019, 0.02), eyeMat);
      eye.position.set(s * 0.056, 0.148, -0.154);
      eye.rotation.z = -s * 0.08;

      const sageUnderEye = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.018), sageMarkMat);
      sageUnderEye.position.set(s * 0.058, 0.13, -0.153);
      sageUnderEye.rotation.z = -s * 0.1;

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.013, 0.018), blackHairMat);
      brow.position.set(s * 0.056, 0.178, -0.155);
      brow.rotation.z = -s * 0.16;

      this.headPivot.add(eye, sageUnderEye, brow);
    }

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.016), darkLacquerMat);
    mouth.position.set(0, 0.086, -0.154);
    this.headPivot.add(mouth);

    // Konoha Forehead Protector (Băng trán Làng Lá)
    const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.176, 0.068, 18), headBandMat);
    headband.position.set(0, 0.215, 0.005);
    this.headPivot.add(headband);

    // Curved brushed-steel front forehead plate with 4 rivets & Leaf swirl emblem
    const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.058, 0.022), silverPlateMat);
    frontPlate.position.set(0, 0.215, -0.176);
    this.headPivot.add(frontPlate);

    for (const rx of [-0.055, 0.055]) {
      for (const ry of [-0.018, 0.018]) {
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), silverPlateMat);
        rivet.position.set(rx, 0.215 + ry, -0.188);
        this.headPivot.add(rivet);
      }
    }
    const leafSwirl = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0038, 6, 14, Math.PI * 1.65), headBandMat);
    leafSwirl.position.set(0, 0.215, -0.188);
    leafSwirl.rotation.z = 0.4;
    const leafStem = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.022, 4), headBandMat);
    leafStem.position.set(-0.016, 0.211, -0.188);
    leafStem.rotation.z = 1.25;
    this.headPivot.add(leafSwirl, leafStem);

    // Two trailing headband cloth tails at back of head (+Z)
    for (const s of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.24, 0.012), headBandMat);
      tail.position.set(s * 0.034, 0.14, 0.22);
      tail.rotation.x = 0.48 + (s > 0 ? 0.08 : 0);
      tail.rotation.z = s * 0.22;
      this.headPivot.add(tail);
    }

    // Long Flowing Jet-Black Hashirama Hair (crown, spiked halo, twin front locks & lush back mane)
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.182, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      blackHairMat
    );
    hairCap.position.set(0, 0.165, 0.014);
    hairCap.castShadow = !this.isSoftwareGl;
    this.headPivot.add(hairCap);

    // Spiky upper crown tufts fanning outward above headband
    for (let h = 0; h < 9; h++) {
      const ang = (h / 9) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.15, 5), blackHairMat);
      spike.position.set(Math.sin(ang) * 0.14, 0.245, Math.cos(ang) * 0.14);
      spike.rotation.z = -Math.sin(ang) * 0.65;
      spike.rotation.x = Math.cos(ang) * 0.65;
      spike.castShadow = !this.isSoftwareGl;
      this.headPivot.add(spike);
    }

    // Twin center-parted front locks framing cheeks (-Z)
    for (const sx of [-1, 1]) {
      const frontBang = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.22, 6), blackHairMat);
      frontBang.position.set(sx * 0.105, 0.135, -0.145);
      frontBang.rotation.x = Math.PI * 0.94;
      frontBang.rotation.z = sx * 0.18;

      const cheekLock = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.36, 6), blackHairMat);
      cheekLock.position.set(sx * 0.158, 0.045, -0.075);
      cheekLock.rotation.x = Math.PI * 0.96;
      cheekLock.rotation.z = sx * 0.12;
      this.headPivot.add(frontBang, cheekLock);
    }

    // Multi-layered flowing black back mane cascading over shoulders & upper back (+Z)
    for (let i = -3; i <= 3; i++) {
      const len = 0.78 - Math.abs(i) * 0.06;
      const strand = new THREE.Mesh(new THREE.ConeGeometry(0.068, len, 6), blackHairMat);
      strand.rotation.x = Math.PI + 0.16;
      strand.rotation.z = -i * 0.085;
      strand.position.set(i * 0.056, -0.12, 0.145 + (3 - Math.abs(i)) * 0.012);
      strand.castShadow = !this.isSoftwareGl;
      this.headPivot.add(strand);
    }

    // Arms: Articulated 3-Tier Red Sode Pauldrons + Dark Sleeves + Red Kote Bracers + Mokuton Wrist Seals
    const buildWoodArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      shoulder.position.set(side * 0.32, 0.56, 0);
      this.torsoGroup.add(shoulder);

      // 3-Tier Sode Shoulder Armor attached directly to shoulder joint so it moves with punches
      const sodeGroup = new THREE.Group();
      sodeGroup.position.set(side * 0.035, 0.03, 0);
      sodeGroup.rotation.z = side * -0.16;
      for (let t = 0; t < 3; t++) {
        const w = 0.19 - t * 0.018;
        const d = 0.21 - t * 0.012;
        const pTier = new THREE.Mesh(new THREE.BoxGeometry(w, 0.068, d), redArmorMat);
        pTier.position.set(side * (t * 0.008), -t * 0.062, 0);
        pTier.castShadow = !this.isSoftwareGl;
        const pTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.008, 0.016, d + 0.008), darkLacquerMat);
        pTrim.position.set(side * (t * 0.008), -t * 0.062 - 0.028, 0);
        const pStud = new THREE.Mesh(new THREE.SphereGeometry(0.011, 5, 5), goldMat);
        pStud.position.set(side * (w * 0.45), -t * 0.062, -d * 0.36);
        sodeGroup.add(pTier, pTrim, pStud);
      }
      shoulder.add(sodeGroup);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.088, 0.3, 10), darkInnerMat);
      upperArm.position.y = -0.15;
      upperArm.castShadow = !this.isSoftwareGl;
      shoulder.add(upperArm);

      elbow.position.set(0, -0.3, 0);
      shoulder.add(elbow);

      // Red Lacquered Kote Forearm Guard + Dark Tie Bands + Emerald Mokuton Wrist Ring
      const koteCore = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.26, 10), darkInnerMat);
      koteCore.position.y = -0.13;
      const kotePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.061, 0.23, 10), redArmorMat);
      kotePlate.position.y = -0.135;
      kotePlate.castShadow = !this.isSoftwareGl;

      for (const by of [-0.07, -0.19]) {
        const tieBand = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.009, 6, 14), darkLacquerMat);
        tieBand.rotation.x = Math.PI / 2;
        tieBand.position.y = by;
        elbow.add(tieBand);
      }

      const wristSeal = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 6, 14), mokutonGlowMat);
      wristSeal.rotation.x = Math.PI / 2;
      wristSeal.position.y = -0.255;

      // Armored Tekko Back-of-Hand Guard + Fingerless Shinobi Glove
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), darkInnerMat);
      glove.position.y = -0.3;
      const tekko = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.065, 0.032), redArmorMat);
      tekko.position.set(side * 0.025, -0.295, -0.02);
      const fistKnuckles = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
      fistKnuckles.position.set(0, -0.32, -0.01);

      elbow.add(koteCore, kotePlate, wristSeal, glove, tekko, fistKnuckles);
    };

    buildWoodArm(this.leftShoulder, this.leftElbow, -1);
    buildWoodArm(this.rightShoulder, this.rightElbow, 1);

    this.leftHandSlot.position.set(0, -0.31, 0);
    this.leftHandTip.position.set(0, -0.31, 0);
    this.leftWristTip.position.set(0, -0.25, 0);
    this.leftElbow.add(this.leftHandSlot, this.leftHandTip, this.leftWristTip);

    this.rightHandSlot.position.set(0, -0.31, 0);
    this.rightHandTip.position.set(0, -0.31, 0);
    this.rightWristTip.position.set(0, -0.25, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);

    this.buildElementalWeapon('wood', cfg);

    // Legs: Dark Shinobi Pants + Layered White Shin Bandages + Shinobi Sandals (flush at y = 0)
    this.leftHip.position.set(-0.13, 0.89, 0);
    this.rightHip.position.set(0.13, 0.89, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    for (const hip of [this.leftHip, this.rightHip]) {
      const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.136, 0.48, 10), darkInnerMat);
      pants.position.y = -0.24;
      pants.castShadow = !this.isSoftwareGl;

      const kneeGather = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 6, 14), darkLacquerMat);
      kneeGather.rotation.x = Math.PI / 2;
      kneeGather.position.y = -0.47;

      const bandage = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.34, 10), whiteBandageMat);
      bandage.position.y = -0.64;
      bandage.castShadow = !this.isSoftwareGl;

      for (let w = 0; w < 4; w++) {
        const wrap = new THREE.Mesh(
          new THREE.TorusGeometry(0.07 - w * 0.003, 0.008, 6, 12),
          bandageCreaseMat
        );
        wrap.rotation.x = Math.PI / 2 + (w % 2 === 0 ? 0.14 : -0.14);
        wrap.position.y = -0.52 - w * 0.075;
        hip.add(wrap);
      }

      const ankleSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.05, 0.06, 8), skinMat);
      ankleSkin.position.y = -0.82;

      const sandalFoot = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.05, 0.18), sandalMat);
      sandalFoot.position.set(0, -0.85, -0.01);
      sandalFoot.castShadow = !this.isSoftwareGl;

      const toes = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.04, 0.07), skinMat);
      toes.position.set(0, -0.855, -0.11);

      const sandalSole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.024, 0.245), sandalMat);
      sandalSole.position.set(0, -0.878, -0.038);
      sandalSole.castShadow = !this.isSoftwareGl;

      hip.add(pants, kneeGather, bandage, ankleSkin, sandalFoot, toes, sandalSole);
    }

    this.attachWoodDragonRide();
  }

  /**
   * Nhân vật Hệ Lôi (Reference Image 1):
   * Tóc trắng chĩa dựng ngược, mắt xanh ngọc sắc sảo, mình trần cơ bắp đeo vòng cổ & mề đay vàng,
   * áo gile trắng không tay mở phanh cổ cao dựng đứng viền đen-vàng kèm dây ruy băng 2 bên ngực,
   * áo choàng xám xòe rộng sau lưng, vòng tay bắp tay trái & cổ tay vàng,
   * thắt lưng đen khóa tròn vàng, quần trắng ống rộng thụng & bốt xám trắng cổ cao đế đen.
   */
  private buildLightningCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xdca682, roughness: 0.56, metalness: 0.04 })
    );
    const whiteHairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: 0x334155,
        emissiveIntensity: 0.14,
        roughness: 0.42,
        metalness: 0.08,
      })
    );
    const whiteClothMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.55,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    );
    const pantsMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.68,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const capeMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c8798,
        roughness: 0.72,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    );
    const blackTrimMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.7,
        metalness: 0.12,
        side: THREE.DoubleSide,
      })
    );
    const goldMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        emissive: 0x854d0e,
        emissiveIntensity: 0.16,
        roughness: 0.22,
        metalness: 0.86,
      })
    );
    const bootMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.62,
        metalness: 0.08,
      })
    );
    const eyeMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x14b8a6,
        emissive: 0x0f766e,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      })
    );
    const smirkMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.3,
      })
    );

    this.torsoGroup.position.set(0, 0.94, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Pelvis (wide-leg white trousers waist)
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.235, 0.21, 12), pantsMat);
    pelvis.position.y = 0.01;
    pelvis.scale.set(1.06, 1, 0.84);
    pelvis.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(pelvis);

    // Black waist belt with gold trim + offset round gold buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.232, 0.068, 14), blackTrimMat);
    belt.position.y = 0.085;
    belt.scale.set(1.06, 1, 0.85);
    this.torsoGroup.add(belt);

    for (const yOff of [0.115, 0.055]) {
      const beltTrim = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.008, 6, 20), goldMat);
      beltTrim.rotation.x = Math.PI / 2;
      beltTrim.scale.set(1.08, 0.86, 1);
      beltTrim.position.y = yOff;
      this.torsoGroup.add(beltTrim);
    }
    const beltBuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 12), goldMat);
    beltBuckle.rotation.x = Math.PI / 2;
    beltBuckle.position.set(0.08, 0.085, -0.195);
    this.torsoGroup.add(beltBuckle);

    // Muscular bare chest & defined 6-pack abs
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.195, 0.56, 12), skinMat);
    chest.position.y = 0.39;
    chest.scale.set(1.12, 1, 0.78);
    chest.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(chest);

    for (const s of [-1, 1]) {
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.122, 10, 8), skinMat);
      pec.position.set(s * 0.11, 0.51, -0.125);
      pec.scale.set(1.1, 0.78, 0.64);
      this.torsoGroup.add(pec);
    }
    for (let row = 0; row < 3; row++) {
      for (const s of [-1, 1]) {
        const ab = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.062, 0.045), skinMat);
        ab.position.set(s * 0.048, 0.36 - row * 0.075, -0.155);
        this.torsoGroup.add(ab);
      }
    }

    // Neck + chunky gold neck ring & central round gold medallion
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.09, 0.15, 10), skinMat);
    neck.position.y = 0.68;
    this.torsoGroup.add(neck);

    const goldNeckRing = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.026, 8, 20), goldMat);
    goldNeckRing.rotation.x = Math.PI / 2 + 0.15;
    goldNeckRing.position.set(0, 0.635, -0.025);
    const chestMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 14), goldMat);
    chestMedallion.rotation.x = Math.PI / 2;
    chestMedallion.position.set(0, 0.59, -0.175);
    this.torsoGroup.add(goldNeckRing, chestMedallion);

    // Open sleeveless cropped white vest + black/gold lapel borders + chest clasps & ribbons
    const vestBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.295, 0.225, 0.45, 14, 1, true, -Math.PI * 0.56, Math.PI * 1.12),
      whiteClothMat
    );
    vestBack.position.set(0, 0.44, 0.015);
    vestBack.scale.set(1.12, 1, 0.8);
    vestBack.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(vestBack);

    // Tall popped standing white collar around back/sides of neck with black & gold rim
    const collarOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.175, 0.21, 14, 1, true, -Math.PI * 0.64, Math.PI * 1.28),
      whiteClothMat
    );
    collarOuter.position.set(0, 0.72, 0.015);
    collarOuter.rotation.x = -0.1;
    collarOuter.castShadow = !this.isSoftwareGl;
    const collarInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.168, 0.2, 14, 1, true, -Math.PI * 0.62, Math.PI * 1.24),
      blackTrimMat
    );
    collarInner.position.set(0, 0.72, 0.01);
    collarInner.rotation.x = -0.1;
    const collarGoldRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.205, 0.01, 6, 18, Math.PI * 1.28),
      goldMat
    );
    collarGoldRim.rotation.x = Math.PI / 2 - 0.1;
    collarGoldRim.rotation.z = -Math.PI * 0.14;
    collarGoldRim.position.set(0, 0.822, 0.005);
    this.torsoGroup.add(collarOuter, collarInner, collarGoldRim);

    for (const side of [-1, 1]) {
      // Open front vest panel leaving abs/chest bare
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.45, 0.21), whiteClothMat);
      panel.position.set(side * 0.215, 0.44, -0.02);
      panel.rotation.y = side * -0.16;
      panel.castShadow = !this.isSoftwareGl;
      this.torsoGroup.add(panel);

      // Black + gold trim running down inner edge of open vest
      const blackTrim = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.455, 0.03), blackTrimMat);
      blackTrim.position.set(side * 0.155, 0.44, -0.15);
      blackTrim.rotation.y = side * -0.16;
      const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.458, 0.024), goldMat);
      goldTrim.position.set(side * 0.174, 0.44, -0.155);
      goldTrim.rotation.y = side * -0.16;
      this.torsoGroup.add(blackTrim, goldTrim);

      // Shoulder round gold/black clasp + flared black & gold chest ribbon
      const claspRing = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 12), goldMat);
      claspRing.rotation.x = Math.PI / 2;
      claspRing.position.set(side * 0.205, 0.595, -0.148);
      const claspCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.026, 10), blackTrimMat);
      claspCenter.rotation.x = Math.PI / 2;
      claspCenter.position.set(side * 0.205, 0.595, -0.151);

      const ribbonGold = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.22, 0.018), goldMat);
      ribbonGold.position.set(side * 0.245, 0.485, -0.166);
      ribbonGold.rotation.z = side * 0.52;
      ribbonGold.rotation.y = side * -0.2;
      const ribbonBlack = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.21, 0.022), blackTrimMat);
      ribbonBlack.position.set(side * 0.245, 0.485, -0.168);
      ribbonBlack.rotation.z = side * 0.52;
      ribbonBlack.rotation.y = side * -0.2;
      this.torsoGroup.add(claspRing, claspCenter, ribbonGold, ribbonBlack);
    }

    // Wide flared slate-grey cape cleanly anchored to the shoulders & upper back under the collar
    const cape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.76, 1.46, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
      capeMat
    );
    cape.position.set(0, -0.05, 0.12);
    cape.scale.set(1.06, 1, 0.78);
    cape.rotation.x = -0.18;
    cape.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(cape);

    for (const side of [-1, 1]) {
      const capeShoulderStrap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.24), capeMat);
      capeShoulderStrap.position.set(side * 0.215, 0.605, 0.085);
      capeShoulderStrap.rotation.x = -0.26;
      capeShoulderStrap.rotation.y = side * -0.22;
      capeShoulderStrap.rotation.z = side * -0.18;
      capeShoulderStrap.castShadow = !this.isSoftwareGl;
      this.torsoGroup.add(capeShoulderStrap);
    }

    this.attachFlightWings(cfg.accentColor);

    // Head + Wild Spiky White Hair + Teal Eyes & Smug Smile
    this.headPivot.position.set(0, 0.74, 0);
    this.torsoGroup.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 14), skinMat);
    head.position.y = 0.15;
    head.castShadow = !this.isSoftwareGl;
    this.headPivot.add(head);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.02, 0.02), eyeMat);
      eye.position.set(s * 0.056, 0.158, -0.154);
      eye.rotation.z = -s * 0.08;
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.018), whiteHairMat);
      brow.position.set(s * 0.058, 0.192, -0.155);
      brow.rotation.z = -s * 0.18;
      this.headPivot.add(eye, brow);
    }
    const smirk = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.018), smirkMat);
    smirk.position.set(0.01, 0.09, -0.154);
    smirk.rotation.z = 0.08;
    this.headPivot.add(smirk);

    // Spiky white anime hair cap + tall swept-back & flared spikes + twin cheek-framing bangs
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.182, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      whiteHairMat
    );
    hairCap.position.set(0, 0.165, 0.015);
    hairCap.castShadow = !this.isSoftwareGl;
    this.headPivot.add(hairCap);

    // Tall crown & lateral flared spikes
    const spikeConfigs: { pos: [number, number, number]; rot: [number, number, number]; r: number; h: number }[] = [
      { pos: [0, 0.36, 0.02], rot: [-0.28, 0, 0], r: 0.072, h: 0.28 },
      { pos: [-0.09, 0.34, 0.01], rot: [-0.2, 0, 0.55], r: 0.064, h: 0.26 },
      { pos: [0.09, 0.34, 0.01], rot: [-0.2, 0, -0.55], r: 0.064, h: 0.26 },
      { pos: [-0.15, 0.25, 0.04], rot: [-0.1, 0, 1.02], r: 0.058, h: 0.23 },
      { pos: [0.15, 0.25, 0.04], rot: [-0.1, 0, -1.02], r: 0.058, h: 0.23 },
      { pos: [-0.11, 0.27, 0.13], rot: [0.55, 0, 0.62], r: 0.056, h: 0.22 },
      { pos: [0.11, 0.27, 0.13], rot: [0.55, 0, -0.62], r: 0.056, h: 0.22 },
      { pos: [0, 0.27, 0.16], rot: [0.72, 0, 0], r: 0.064, h: 0.24 },
      { pos: [-0.07, 0.18, 0.17], rot: [1.05, 0, 0.38], r: 0.052, h: 0.2 },
      { pos: [0.07, 0.18, 0.17], rot: [1.05, 0, -0.38], r: 0.052, h: 0.2 },
    ];
    for (const sp of spikeConfigs) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(sp.r, sp.h, 5), whiteHairMat);
      cone.position.set(...sp.pos);
      cone.rotation.set(...sp.rot);
      cone.castShadow = !this.isSoftwareGl;
      this.headPivot.add(cone);
    }

    // Twin sharp white front hair locks framing forehead & cheeks
    for (const s of [-1, 1]) {
      const sideBang = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.2, 5), whiteHairMat);
      sideBang.position.set(s * 0.095, 0.16, -0.145);
      sideBang.rotation.x = Math.PI * 0.94;
      sideBang.rotation.z = s * 0.24;
      this.headPivot.add(sideBang);
    }

    // Bare Muscular Arms + Gold Left Upper Armband + Gold Wrist Cuffs
    const buildLightningArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      shoulder.position.set(side * 0.34, 0.56, 0);
      this.torsoGroup.add(shoulder);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), skinMat);
      shoulder.add(deltoid);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.065, 0.31, 10), skinMat);
      upperArm.position.y = -0.16;
      upperArm.castShadow = !this.isSoftwareGl;
      shoulder.add(upperArm);

      // Gold upper armband on left bicep (side === -1)
      if (side === -1) {
        const armband = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.076, 0.042, 12), goldMat);
        armband.position.y = -0.15;
        shoulder.add(armband);
      }

      elbow.position.set(0, -0.31, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.054, 0.29, 10), skinMat);
      forearm.position.y = -0.15;
      forearm.castShadow = !this.isSoftwareGl;

      // Wide gold wrist cuff
      const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.062, 0.076, 12), goldMat);
      wristCuff.position.y = -0.24;

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), skinMat);
      hand.position.y = -0.31;
      elbow.add(forearm, wristCuff, hand);
    };

    buildLightningArm(this.leftShoulder, this.leftElbow, -1);
    buildLightningArm(this.rightShoulder, this.rightElbow, 1);

    this.leftHandTip.position.set(0, -0.31, 0);
    this.leftWristTip.position.set(0, -0.24, 0);
    this.leftElbow.add(this.leftHandTip, this.leftWristTip);

    this.rightHandSlot.position.set(0, -0.31, 0);
    this.rightHandTip.position.set(0, -0.31, 0);
    this.rightWristTip.position.set(0, -0.24, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);
    this.buildElementalWeapon('lightning', cfg);

    // Legs: Baggy Loose White Trousers tucked into Light-Grey Mid-Calf Boots with Black Soles
    this.leftHip.position.set(-0.135, 0.89, 0);
    this.rightHip.position.set(0.135, 0.89, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    for (const hip of [this.leftHip, this.rightHip]) {
      const baggyThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.168, 0.44, 12), pantsMat);
      baggyThigh.position.y = -0.22;
      baggyThigh.castShadow = !this.isSoftwareGl;

      const baggyPuff = new THREE.Mesh(new THREE.SphereGeometry(0.162, 12, 10), pantsMat);
      baggyPuff.scale.set(1.06, 0.96, 1.08);
      baggyPuff.position.y = -0.46;
      baggyPuff.castShadow = !this.isSoftwareGl;

      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.072, 0.3, 10), bootMat);
      bootShaft.position.y = -0.7;
      bootShaft.castShadow = !this.isSoftwareGl;

      for (const cy of [-0.57, -0.64]) {
        const cuffFold = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.015, 6, 14), bootMat);
        cuffFold.rotation.x = Math.PI / 2;
        cuffFold.position.y = cy;
        hip.add(cuffFold);
      }

      const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.245), bootMat);
      bootFoot.position.set(0, -0.845, -0.042);
      bootFoot.castShadow = !this.isSoftwareGl;

      const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.032, 0.255), blackTrimMat);
      bootSole.position.set(0, -0.89, -0.042);

      hip.add(baggyThigh, baggyPuff, bootShaft, bootFoot, bootSole);
    }
  }

  private attachWindFeetVortex() {
    const vortex = new THREE.Group();
    vortex.position.set(0, 0.08, 0);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xd1fae5,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < 3; i++) {
      const r = 0.42 + i * 0.22;
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.08, r, 24, 1, 0, Math.PI * 1.45), i === 0 ? coreMat : ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = i * 1.8;
      ring.position.y = -i * 0.07;
      vortex.add(ring);
    }

    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.2, 0.55, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    cone.position.y = -0.18;
    vortex.add(cone);

    vortex.visible = false;
    this.windFeetVortex = vortex;
    this.bodyPivot.add(vortex);
  }

  /**
   * Tạo lá bùa giấy hình nhân (Hitogata / Shikigami) đặc trưng của Âm Dương Sư Seika:
   * đầu tròn, hai tay dang ngang, thân chữ nhật có nét thư pháp ấn chú & viền tím lam huyền ảo.
   */
  private createHitogataPaperCharm(scale = 1.0, isStrip = false): THREE.Group {
    const g = new THREE.Group();
    const talismanTex = getSpiritTalismanTexture();

    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      map: talismanTex,
      emissive: 0x4338ca,
      emissiveIntensity: 0.16,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const edgeGlowMat = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    if (isStrip) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.115 * scale, 0.30 * scale), paperMat);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.14 * scale, 0.33 * scale), edgeGlowMat);
      glow.position.z = -0.002;
      g.add(glow, strip);
      return g;
    }

    // Hitogata paper-doll silhouette (rounded head + outstretched arms + vertical body)
    const body = new THREE.Mesh(new THREE.PlaneGeometry(0.105 * scale, 0.255 * scale), paperMat);
    const arms = new THREE.Mesh(new THREE.PlaneGeometry(0.245 * scale, 0.072 * scale), paperMat);
    arms.position.y = 0.045 * scale;
    const headDisc = new THREE.Mesh(new THREE.CircleGeometry(0.052 * scale, 12), paperMat);
    headDisc.position.y = 0.155 * scale;

    const glowBody = new THREE.Mesh(new THREE.PlaneGeometry(0.13 * scale, 0.28 * scale), edgeGlowMat);
    glowBody.position.z = -0.002;
    const glowArms = new THREE.Mesh(new THREE.PlaneGeometry(0.275 * scale, 0.095 * scale), edgeGlowMat);
    glowArms.position.set(0, 0.045 * scale, -0.002);
    const glowHead = new THREE.Mesh(new THREE.CircleGeometry(0.064 * scale, 12), edgeGlowMat);
    glowHead.position.set(0, 0.155 * scale, -0.002);

    g.add(glowBody, glowArms, glowHead, body, arms, headDisc);
    return g;
  }

  /**
   * Các lá bùa Hitogata & Ofuda bay lơ lửng xoay nhẹ xung quanh Âm Dương Sư Seika.
   */
  private attachSpiritTalismans() {
    const orbiter = new THREE.Group();
    this.spiritTalismans = [];

    const specs: {
      r: number;
      y: number;
      angle: number;
      orbitSpeed: number;
      bobSpeed: number;
      bobAmp: number;
      scale: number;
      isStrip: boolean;
      tiltX: number;
      tiltZ: number;
    }[] = [
      { r: 0.72, y: 1.56, angle: 0.35, orbitSpeed: 0.42, bobSpeed: 2.1, bobAmp: 0.07, scale: 1.05, isStrip: false, tiltX: 0.18, tiltZ: -0.22 },
      { r: 0.64, y: 1.08, angle: 1.45, orbitSpeed: 0.38, bobSpeed: 2.4, bobAmp: 0.06, scale: 0.92, isStrip: false, tiltX: -0.15, tiltZ: 0.28 },
      { r: 0.78, y: 1.84, angle: 2.45, orbitSpeed: 0.35, bobSpeed: 1.9, bobAmp: 0.08, scale: 0.85, isStrip: false, tiltX: 0.22, tiltZ: 0.16 },
      { r: 0.68, y: 0.86, angle: 3.35, orbitSpeed: 0.44, bobSpeed: 2.3, bobAmp: 0.065, scale: 1.0, isStrip: true, tiltX: -0.18, tiltZ: -0.25 },
      { r: 0.82, y: 1.44, angle: 4.35, orbitSpeed: 0.36, bobSpeed: 2.0, bobAmp: 0.075, scale: 1.02, isStrip: false, tiltX: 0.14, tiltZ: 0.32 },
      { r: 0.66, y: 1.96, angle: 5.35, orbitSpeed: 0.40, bobSpeed: 2.5, bobAmp: 0.06, scale: 0.86, isStrip: true, tiltX: -0.12, tiltZ: -0.18 },
      { r: 0.76, y: 1.18, angle: 5.95, orbitSpeed: 0.37, bobSpeed: 2.2, bobAmp: 0.07, scale: 0.96, isStrip: false, tiltX: 0.24, tiltZ: -0.26 },
    ];

    specs.forEach((sp, idx) => {
      const charm = this.createHitogataPaperCharm(sp.scale, sp.isStrip);
      charm.position.set(Math.cos(sp.angle) * sp.r, sp.y, Math.sin(sp.angle) * sp.r);
      orbiter.add(charm);
      this.spiritTalismans.push({
        group: charm,
        baseRadius: sp.r,
        baseY: sp.y,
        baseAngle: sp.angle,
        orbitSpeed: sp.orbitSpeed,
        bobSpeed: sp.bobSpeed,
        bobAmp: sp.bobAmp,
        phase: idx * 1.15,
        tiltX: sp.tiltX,
        tiltZ: sp.tiltZ,
      });
    });

    this.spiritOrbiterGroup = orbiter;
    this.bodyPivot.add(orbiter);
  }

  /**
   * Nhân vật Âm Dương Sư (Seika Lamprogue):
   * Tóc đen rối nhiều lớp rẽ mái, mắt đen sắc nét có ánh sáng, áo sơ mi trắng cổ bẻ, cà vạt xanh lá tươi,
   * áo ghi-lê/vest học viện xám ngọc trai 4 cúc vàng đôi với tay áo viền cổ tay đen kép,
   * áo choàng vai ngắn màu than đen cài dây xích vàng trước ngực,
   * linh thú hồ ly/mèo trắng nhỏ (Yuki) đậu trên vai trái & các lá bùa hình nhân bay lơ lửng xung quanh.
   */
  private buildSpiritCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xf4ccb4, roughness: 0.56, metalness: 0.03 })
    );
    const blackHairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x151720, roughness: 0.42, metalness: 0.08 })
    );
    const whiteShirtMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.58, metalness: 0.04, side: THREE.DoubleSide })
    );
    const greenTieMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x14532d,
        emissiveIntensity: 0.18,
        roughness: 0.45,
        metalness: 0.08,
      })
    );
    const greyJacketMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4d8e2,
        roughness: 0.62,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const trousersMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd2de,
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    const darkTrimMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e222d,
        roughness: 0.64,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    const capeMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1d25,
        roughness: 0.72,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    );
    const goldMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        emissive: 0x854d0e,
        emissiveIntensity: 0.16,
        roughness: 0.24,
        metalness: 0.86,
      })
    );
    const yukiWhiteMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xc7d2fe,
        emissiveIntensity: 0.18,
        roughness: 0.46,
        metalness: 0.04,
      })
    );
    const eyeDarkMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.1 })
    );
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    this.torsoGroup.position.set(0, 0.94, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Pelvis (pearl-grey tailored trousers waist)
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.205, 0.2, 12), trousersMat);
    pelvis.position.y = 0.01;
    pelvis.scale.set(1.06, 1, 0.82);
    pelvis.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(pelvis);

    // Slim torso inner white dress shirt
    const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.175, 0.56, 12), whiteShirtMat);
    innerShirt.position.y = 0.36;
    innerShirt.scale.set(1.06, 1, 0.78);
    innerShirt.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(innerShirt);

    // Neck + crisp white folded shirt collar
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.15, 10), skinMat);
    neck.position.y = 0.67;
    this.torsoGroup.add(neck);

    const shirtCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.118, 0.08, 12, 1, true),
      whiteShirtMat
    );
    shirtCollar.position.y = 0.61;
    this.torsoGroup.add(shirtCollar);

    // Bright emerald-green necktie (knot + hanging tie blade visible through waistcoat V-neck)
    const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.054, 0.045), greenTieMat);
    tieKnot.position.set(0, 0.57, -0.158);
    const tieBlade = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.28, 0.022), greenTieMat);
    tieBlade.position.set(0, 0.415, -0.168);
    const tieTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.065, 4), greenTieMat);
    tieTip.rotation.x = Math.PI;
    tieTip.rotation.y = Math.PI / 4;
    tieTip.position.set(0, 0.255, -0.168);
    this.torsoGroup.add(tieKnot, tieBlade, tieTip);

    // Pearl-grey academy waistcoat / tailored jacket (back + left/right buttoned front panels)
    const jacketBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.232, 0.192, 0.54, 14, 1, true, -Math.PI * 0.58, Math.PI * 1.16),
      greyJacketMat
    );
    jacketBack.position.set(0, 0.36, 0.015);
    jacketBack.scale.set(1.08, 1, 0.8);
    jacketBack.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(jacketBack);

    for (const side of [-1, 1]) {
      // Lower closed front vest panels + angled V-cut lapels
      const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.36, 0.175), greyJacketMat);
      frontPanel.position.set(side * 0.105, 0.26, -0.07);
      frontPanel.rotation.y = side * -0.12;
      frontPanel.castShadow = !this.isSoftwareGl;

      const upperPanel = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.24, 0.175), greyJacketMat);
      upperPanel.position.set(side * 0.145, 0.51, -0.058);
      upperPanel.rotation.y = side * -0.14;
      upperPanel.rotation.z = side * -0.12;
      upperPanel.castShadow = !this.isSoftwareGl;

      // Dark charcoal lapel trim & hem trim
      const lapelTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.028), darkTrimMat);
      lapelTrim.position.set(side * 0.088, 0.51, -0.145);
      lapelTrim.rotation.z = side * -0.26;

      // Tail coat skirt flap around hips
      const coatSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.22, 0.032), greyJacketMat);
      coatSkirt.position.set(side * 0.125, 0.0, -0.145);
      coatSkirt.rotation.x = -0.14;
      coatSkirt.rotation.y = side * -0.22;
      const coatHem = new THREE.Mesh(new THREE.BoxGeometry(0.218, 0.038, 0.036), darkTrimMat);
      coatHem.position.set(side * 0.132, -0.10, -0.158);
      coatHem.rotation.x = -0.14;
      coatHem.rotation.y = side * -0.22;

      // 2x2 double gold buttons on lower waistcoat
      for (const by of [0.29, 0.19]) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 10), goldMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(side * 0.072, by, -0.165);
        this.torsoGroup.add(btn);
      }

      this.torsoGroup.add(frontPanel, upperPanel, lapelTrim, coatSkirt, coatHem);
    }

    // Back coat tails with dark bottom trim
    const backCoatSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.27, 0.24, 12, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
      greyJacketMat
    );
    backCoatSkirt.position.set(0, -0.01, 0.03);
    backCoatSkirt.scale.set(1.06, 1, 0.84);
    const backCoatHem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.265, 0.275, 0.042, 12, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
      darkTrimMat
    );
    backCoatHem.position.set(0, -0.115, 0.03);
    backCoatHem.scale.set(1.06, 1, 0.84);
    this.torsoGroup.add(backCoatSkirt, backCoatHem);

    // Short Dark Charcoal Shoulder Capelet + Golden Chest Chain Clasp
    const shoulderCape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.225, 0.49, 0.44, 18, 1, true, -Math.PI * 0.64, Math.PI * 1.28),
      capeMat
    );
    shoulderCape.position.set(0, 0.43, 0.025);
    shoulderCape.scale.set(1.14, 1, 0.92);
    shoulderCape.rotation.x = -0.1;
    shoulderCape.castShadow = !this.isSoftwareGl;
    this.torsoGroup.add(shoulderCape);

    for (const side of [-1, 1]) {
      const capeShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.28), capeMat);
      capeShoulder.position.set(side * 0.21, 0.605, 0.01);
      capeShoulder.rotation.z = side * -0.22;
      capeShoulder.castShadow = !this.isSoftwareGl;

      const capeFrontFold = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.04), capeMat);
      capeFrontFold.position.set(side * 0.21, 0.47, -0.155);
      capeFrontFold.rotation.y = side * -0.35;
      capeFrontFold.rotation.z = side * -0.18;
      capeFrontFold.rotation.x = -0.14;

      // White inner cape collar piping & gold chain clasp stud
      const capePiping = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.022), whiteShirtMat);
      capePiping.position.set(side * 0.165, 0.51, -0.165);
      capePiping.rotation.z = side * -0.18;

      const claspPin = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), goldMat);
      claspPin.position.set(side * 0.155, 0.50, -0.178);

      this.torsoGroup.add(capeShoulder, capeFrontFold, capePiping, claspPin);
    }

    // Thin curved golden chain across upper chest connecting the shoulder capelet
    const chestChain = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.0085, 6, 18, Math.PI * 0.85),
      goldMat
    );
    chestChain.position.set(0, 0.505, -0.175);
    chestChain.rotation.z = Math.PI * 1.075;
    chestChain.scale.set(1.0, 0.38, 1);
    this.torsoGroup.add(chestChain);

    // Cute White Spirit Beast (Yuki) perched on Seika's LEFT shoulder (x = -0.26, y = 0.65)
    const yukiGroup = new THREE.Group();
    yukiGroup.position.set(-0.255, 0.645, 0.01);
    yukiGroup.rotation.y = -0.18;

    const yukiBody = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), yukiWhiteMat);
    yukiBody.scale.set(0.92, 0.85, 1.25);
    yukiBody.position.set(0, 0.04, 0.02);

    const yukiHead = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), yukiWhiteMat);
    yukiHead.position.set(0, 0.105, -0.03);

    for (const es of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.058, 5), yukiWhiteMat);
      ear.position.set(es * 0.04, 0.165, -0.02);
      ear.rotation.z = -es * 0.32;
      ear.rotation.x = 0.12;

      const yEye = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), eyeDarkMat);
      yEye.position.set(es * 0.024, 0.11, -0.086);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), yukiWhiteMat);
      paw.position.set(es * 0.032, 0.01, -0.055);
      paw.scale.set(0.85, 0.7, 1.3);

      yukiGroup.add(ear, yEye, paw);
    }

    const yNose = new THREE.Mesh(new THREE.SphereGeometry(0.007, 5, 5), eyeDarkMat);
    yNose.position.set(0, 0.095, -0.094);

    // Curled wispy spirit tail rising behind Yuki
    const tailBase = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), yukiWhiteMat);
    tailBase.scale.set(0.75, 1.35, 0.85);
    tailBase.position.set(-0.02, 0.09, 0.095);
    tailBase.rotation.x = 0.35;
    const tailWisp = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 6), yukiWhiteMat);
    tailWisp.position.set(-0.03, 0.175, 0.115);
    tailWisp.rotation.z = 0.35;
    tailWisp.rotation.x = -0.2;

    yukiGroup.add(yukiBody, yukiHead, yNose, tailBase, tailWisp);
    this.torsoGroup.add(yukiGroup);

    this.attachFlightWings(cfg.accentColor);

    // Head, Expressive Dark Anime Eyes & Messy Layered Black Hair
    this.headPivot.position.set(0, 0.72, 0);
    this.torsoGroup.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.164, 16, 14), skinMat);
    head.position.y = 0.148;
    head.castShadow = !this.isSoftwareGl;
    this.headPivot.add(head);

    // Anime eyes (white sclera + large dark iris + bright white catchlight + slim brows + gentle smile)
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), skinMat);
      ear.position.set(s * 0.158, 0.135, 0.01);
      ear.scale.set(0.55, 0.95, 0.75);

      const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.014), eyeWhiteMat);
      sclera.position.set(s * 0.056, 0.145, -0.151);

      const iris = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.034, 0.016), eyeDarkMat);
      iris.position.set(s * 0.054, 0.145, -0.154);

      const catchlight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.018), eyeWhiteMat);
      catchlight.position.set(s * 0.046, 0.154, -0.156);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.009, 0.014), blackHairMat);
      brow.position.set(s * 0.056, 0.18, -0.153);
      brow.rotation.z = -s * 0.06;

      this.headPivot.add(ear, sclera, iris, catchlight, brow);
    }

    const smile = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.007, 0.012), eyeDarkMat);
    smile.position.set(0, 0.088, -0.152);
    this.headPivot.add(smile);

    // Messy layered jet-black hair crown, jagged bangs, cheek locks & back hair tufts
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.178, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
      blackHairMat
    );
    hairCap.position.set(0, 0.162, 0.014);
    hairCap.castShadow = !this.isSoftwareGl;
    this.headPivot.add(hairCap);

    // Jagged forehead bangs swept naturally across brow (-Z)
    const bangConfigs: { pos: [number, number, number]; rot: [number, number, number]; r: number; h: number }[] = [
      { pos: [-0.082, 0.185, -0.145], rot: [Math.PI * 0.92, 0, -0.22], r: 0.036, h: 0.16 },
      { pos: [-0.035, 0.195, -0.155], rot: [Math.PI * 0.94, 0, -0.08], r: 0.038, h: 0.155 },
      { pos: [0.018, 0.198, -0.156], rot: [Math.PI * 0.94, 0, 0.12], r: 0.036, h: 0.15 },
      { pos: [0.068, 0.188, -0.148], rot: [Math.PI * 0.92, 0, 0.24], r: 0.035, h: 0.16 },
      { pos: [-0.122, 0.165, -0.115], rot: [Math.PI * 0.95, 0, -0.32], r: 0.038, h: 0.20 },
      { pos: [0.122, 0.165, -0.115], rot: [Math.PI * 0.95, 0, 0.32], r: 0.038, h: 0.20 },
    ];
    for (const bg of bangConfigs) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(bg.r, bg.h, 5), blackHairMat);
      bang.position.set(...bg.pos);
      bang.rotation.set(...bg.rot);
      bang.castShadow = !this.isSoftwareGl;
      this.headPivot.add(bang);
    }

    // Messy wind-tousled crown & nape spikes around sides/back (+Z)
    const backTufts: { pos: [number, number, number]; rot: [number, number, number]; r: number; h: number }[] = [
      { pos: [-0.155, 0.19, 0.02], rot: [0.1, 0, 0.95], r: 0.044, h: 0.17 },
      { pos: [0.155, 0.19, 0.02], rot: [0.1, 0, -0.95], r: 0.044, h: 0.17 },
      { pos: [-0.12, 0.24, 0.11], rot: [0.55, 0, 0.65], r: 0.048, h: 0.18 },
      { pos: [0.12, 0.24, 0.11], rot: [0.55, 0, -0.65], r: 0.048, h: 0.18 },
      { pos: [0, 0.25, 0.14], rot: [0.68, 0, 0], r: 0.052, h: 0.18 },
      { pos: [-0.075, 0.06, 0.155], rot: [Math.PI * 0.88, 0, -0.25], r: 0.052, h: 0.20 },
      { pos: [0, 0.05, 0.16], rot: [Math.PI * 0.88, 0, 0], r: 0.058, h: 0.21 },
      { pos: [0.075, 0.06, 0.155], rot: [Math.PI * 0.88, 0, 0.25], r: 0.052, h: 0.20 },
    ];
    for (const tf of backTufts) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(tf.r, tf.h, 5), blackHairMat);
      tuft.position.set(...tf.pos);
      tuft.rotation.set(...tf.rot);
      tuft.castShadow = !this.isSoftwareGl;
      this.headPivot.add(tuft);
    }

    // Arms: Tailored Light-Grey Sleeves + Double Charcoal Wrist Cuffs + Fair Anime Hands
    const buildSpiritArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      shoulder.position.set(side * 0.295, 0.56, 0);
      this.torsoGroup.add(shoulder);

      const sleeveCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), capeMat);
      shoulder.add(sleeveCap);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.29, 10), greyJacketMat);
      upperArm.position.y = -0.15;
      upperArm.castShadow = !this.isSoftwareGl;
      shoulder.add(upperArm);

      elbow.position.set(0, -0.29, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.066, 0.27, 10), greyJacketMat);
      forearm.position.y = -0.135;
      forearm.castShadow = !this.isSoftwareGl;

      // Double dark charcoal cuff bands near wrist matching Seika's sleeves
      for (const cy of [-0.195, -0.245]) {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.069, 0.069, 0.018, 12), darkTrimMat);
        cuff.position.y = cy;
        elbow.add(cuff);
      }

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), skinMat);
      hand.position.y = -0.3;
      elbow.add(forearm, hand);
    };

    buildSpiritArm(this.leftShoulder, this.leftElbow, -1);
    buildSpiritArm(this.rightShoulder, this.rightElbow, 1);

    this.leftHandSlot.position.set(0, -0.31, 0);
    this.leftHandTip.position.set(0, -0.31, 0);
    this.leftWristTip.position.set(0, -0.24, 0);
    this.leftElbow.add(this.leftHandSlot, this.leftHandTip, this.leftWristTip);

    this.rightHandSlot.position.set(0, -0.31, 0);
    this.rightHandTip.position.set(0, -0.31, 0);
    this.rightWristTip.position.set(0, -0.24, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);

    this.buildElementalWeapon('spirit', cfg);

    // Legs: Light Pearl-Grey Tailored Trousers + Sleek Dark Boots flush at y = 0
    this.leftHip.position.set(-0.12, 0.89, 0);
    this.rightHip.position.set(0.12, 0.89, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    for (const hip of [this.leftHip, this.rightHip]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.084, 0.44, 10), trousersMat);
      thigh.position.y = -0.22;
      thigh.castShadow = !this.isSoftwareGl;

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.36, 10), trousersMat);
      shin.position.y = -0.58;
      shin.castShadow = !this.isSoftwareGl;

      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.065, 0.18, 10), darkTrimMat);
      bootShaft.position.y = -0.77;
      bootShaft.castShadow = !this.isSoftwareGl;

      const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.075, 0.225), darkTrimMat);
      bootFoot.position.set(0, -0.852, -0.042);
      bootFoot.castShadow = !this.isSoftwareGl;

      hip.add(thigh, shin, bootShaft, bootFoot);
    }

    // Floating Hitogata paper charms orbiting around Seika & blue magic circle for Spirit F flight
    this.attachSpiritTalismans();
    this.attachSpiritFeetMagicCircle();
  }

  private buildVoidCharacterModel(cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    // Gojo Satoru (Hệ Vô): Quần áo chú thuật sư xanh đen cổ cao với cúc vàng ngực trái, kính râm tròn lộ Lục Nhãn xanh phát sáng & tóc trắng dựng nhọn
    const uniformMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d2333,
        roughness: 0.62,
        metalness: 0.14,
      })
    );
    const uniformDarkMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x111726,
        roughness: 0.56,
        metalness: 0.18,
      })
    );
    const shoeMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b0f19,
        roughness: 0.36,
        metalness: 0.24,
      })
    );
    const goldBtnMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0x854d0e,
        emissiveIntensity: 0.28,
        roughness: 0.22,
        metalness: 0.88,
      })
    );
    const skinMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4d8c5,
        roughness: 0.58,
        metalness: 0.02,
      })
    );
    const whiteHairMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0x1e293b,
        emissiveIntensity: 0.1,
        roughness: 0.52,
        metalness: 0.05,
      })
    );
    const glassFrameMat = this.registerFlashMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.24,
        metalness: 0.78,
      })
    );
    const lensMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.66,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const eyeGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    });
    this.voidEyesGlowMat = eyeGlowMat;
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x082f49 });

    // Torso: Tall lean dark-navy Jujutsu jacket + high standing collar + asymmetrical flap + single gold button on upper-left chest
    this.torsoGroup.position.set(0, 0.9, 0);
    this.bodyPivot.add(this.torsoGroup);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.165, 0.44, 12), uniformMat);
    chest.position.y = 0.4;
    chest.scale.set(1.18, 1, 0.76);
    chest.castShadow = !this.isSoftwareGl;

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.18, 0.2, 12), uniformMat);
    waist.position.y = 0.12;
    waist.scale.set(1.14, 1, 0.74);
    waist.castShadow = !this.isSoftwareGl;

    const jacketHem = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.198, 0.12, 12), uniformMat);
    jacketHem.position.y = 0.0;
    jacketHem.scale.set(1.14, 1, 0.78);

    // High standing Jujutsu collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.135, 14), uniformDarkMat);
    collar.position.set(0, 0.665, 0.005);
    collar.castShadow = !this.isSoftwareGl;

    // Asymmetrical front flap seam & gold button on character's left chest (-X)
    const lapelSeam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.36, 0.014), uniformDarkMat);
    lapelSeam.position.set(-0.075, 0.36, -0.128);
    lapelSeam.rotation.z = -0.06;

    const goldButton = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12), goldBtnMat);
    goldButton.rotation.x = Math.PI / 2;
    goldButton.position.set(-0.095, 0.49, -0.145);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.1, 10), skinMat);
    neck.position.y = 0.68;

    this.torsoGroup.add(chest, waist, jacketHem, collar, lapelSeam, goldButton, neck);
    this.attachFlightWings(cfg.accentColor);

    // Head: Pale face, glowing cyan Six Eyes (Lục Nhãn), dark round sunglasses & spiky white hair
    this.headPivot.position.set(0, 0.73, 0);
    this.torsoGroup.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.156, 16, 14), skinMat);
    head.position.y = 0.148;
    head.scale.set(0.95, 1.0, 0.94);
    head.castShadow = !this.isSoftwareGl;
    this.headPivot.add(head);

    const smile = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.006, 0.01), uniformDarkMat);
    smile.position.set(0, 0.088, -0.144);
    this.headPivot.add(smile);

    // Six Eyes (Lục Nhãn) glowing through translucent dark round sunglasses
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), skinMat);
      ear.position.set(s * 0.148, 0.138, 0.01);
      ear.scale.set(0.5, 0.9, 0.7);

      const sclera = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), eyeWhiteMat);
      sclera.position.set(s * 0.052, 0.148, -0.147);
      sclera.rotation.y = Math.PI;

      const iris = new THREE.Mesh(new THREE.CircleGeometry(0.017, 12), eyeGlowMat);
      iris.position.set(s * 0.052, 0.148, -0.149);
      iris.rotation.y = Math.PI;

      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.007, 8), pupilMat);
      pupil.position.set(s * 0.052, 0.148, -0.151);
      pupil.rotation.y = Math.PI;

      const catchDot = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 6), eyeWhiteMat);
      catchDot.position.set(s * 0.046, 0.154, -0.152);
      catchDot.rotation.y = Math.PI;

      // Round dark sunglasses frame + translucent dark lens
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0045, 6, 16), glassFrameMat);
      rim.position.set(s * 0.054, 0.148, -0.159);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.034, 14), lensMat);
      lens.position.set(s * 0.054, 0.148, -0.161);
      lens.rotation.y = Math.PI;

      const templeArm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.14), glassFrameMat);
      templeArm.position.set(s * 0.095, 0.15, -0.09);
      templeArm.rotation.y = s * 0.36;

      this.headPivot.add(ear, sclera, iris, pupil, catchDot, rim, lens, templeArm);
    }

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.006, 0.008), glassFrameMat);
    bridge.position.set(0, 0.154, -0.16);
    this.headPivot.add(bridge);

    // Spiky Snow-White Hair Crown & Upward Anime Spikes matching Gojo reference
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.166, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      whiteHairMat
    );
    hairCap.position.set(0, 0.164, 0.012);
    hairCap.castShadow = !this.isSoftwareGl;
    this.headPivot.add(hairCap);

    const spikes: { pos: [number, number, number]; rot: [number, number, number]; r: number; h: number }[] = [
      { pos: [0, 0.36, 0.01], rot: [-0.08, 0, 0], r: 0.056, h: 0.19 },
      { pos: [-0.085, 0.34, -0.02], rot: [-0.15, 0, 0.42], r: 0.05, h: 0.18 },
      { pos: [0.085, 0.34, -0.02], rot: [-0.15, 0, -0.42], r: 0.05, h: 0.18 },
      { pos: [-0.135, 0.28, 0.01], rot: [0.05, 0, 0.85], r: 0.046, h: 0.17 },
      { pos: [0.135, 0.28, 0.01], rot: [0.05, 0, -0.85], r: 0.046, h: 0.17 },
      { pos: [-0.05, 0.32, -0.09], rot: [-0.52, 0, 0.22], r: 0.044, h: 0.16 },
      { pos: [0.05, 0.32, -0.09], rot: [-0.52, 0, -0.22], r: 0.044, h: 0.16 },
      { pos: [0, 0.33, 0.1], rot: [0.55, 0, 0], r: 0.052, h: 0.18 },
      { pos: [-0.09, 0.28, 0.1], rot: [0.48, 0, 0.52], r: 0.048, h: 0.17 },
      { pos: [0.09, 0.28, 0.1], rot: [0.48, 0, -0.52], r: 0.048, h: 0.17 },
      { pos: [0, 0.13, 0.155], rot: [Math.PI * 0.85, 0, 0], r: 0.058, h: 0.16 },
    ];
    for (const sp of spikes) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(sp.r, sp.h, 5), whiteHairMat);
      cone.position.set(...sp.pos);
      cone.rotation.set(...sp.rot);
      cone.castShadow = !this.isSoftwareGl;
      this.headPivot.add(cone);
    }

    // Arms: Tailored Dark-Navy Sleeves & Open Fair Martial Hands
    const buildVoidArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      shoulder.position.set(side * 0.265, 0.56, 0);
      this.torsoGroup.add(shoulder);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), uniformMat);
      shoulder.add(cap);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.31, 10), uniformMat);
      upperArm.position.y = -0.155;
      upperArm.castShadow = !this.isSoftwareGl;
      shoulder.add(upperArm);

      elbow.position.set(0, -0.31, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.28, 10), uniformMat);
      forearm.position.y = -0.14;
      forearm.castShadow = !this.isSoftwareGl;

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
      hand.position.y = -0.3;
      elbow.add(forearm, hand);
    };

    buildVoidArm(this.leftShoulder, this.leftElbow, -1);
    buildVoidArm(this.rightShoulder, this.rightElbow, 1);

    this.leftHandSlot.position.set(0, -0.31, 0);
    this.leftHandTip.position.set(0, -0.31, 0);
    this.leftWristTip.position.set(0, -0.24, 0);
    this.leftElbow.add(this.leftHandSlot, this.leftHandTip, this.leftWristTip);

    this.rightHandSlot.position.set(0, -0.31, 0);
    this.rightHandTip.position.set(0, -0.31, 0);
    this.rightWristTip.position.set(0, -0.24, 0);
    this.rightElbow.add(this.rightHandSlot, this.rightHandTip, this.rightWristTip);

    this.buildElementalWeapon('void', cfg);

    // Legs: Tall Tailored Dark-Navy Trousers & Sleek Black Shoes flush at y = 0
    this.leftHip.position.set(-0.115, 0.9, 0);
    this.rightHip.position.set(0.115, 0.9, 0);
    this.bodyPivot.add(this.leftHip, this.rightHip);

    for (const hip of [this.leftHip, this.rightHip]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.074, 0.45, 10), uniformMat);
      thigh.position.y = -0.225;
      thigh.castShadow = !this.isSoftwareGl;

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.4, 10), uniformMat);
      shin.position.y = -0.61;
      shin.castShadow = !this.isSoftwareGl;

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.072, 0.225), shoeMat);
      shoe.position.set(0, -0.864, -0.044);
      shoe.castShadow = !this.isSoftwareGl;

      hip.add(thigh, shin, shoe);
    }
  }

  private attachSpiritFeetMagicCircle() {
    const circleGroup = new THREE.Group();
    const magicTex = getSpiritBlueMagicCircleTexture();

    const outerDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 2.35),
      new THREE.MeshBasicMaterial({
        map: magicTex,
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outerDisc.rotation.x = -Math.PI / 2;
    outerDisc.position.y = 0.025;

    const innerDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 1.56),
      new THREE.MeshBasicMaterial({
        map: magicTex,
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = 0.036;

    const rimTorus = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.032, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rimTorus.rotation.x = Math.PI / 2;
    rimTorus.position.y = 0.03;

    const underGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 1.18, 28),
      new THREE.MeshBasicMaterial({
        color: 0x1d4ed8,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = 0.008;

    circleGroup.add(outerDisc, innerDisc, rimTorus, underGlow);
    circleGroup.visible = false;
    this.spiritFeetCircle = circleGroup;
    this.bodyPivot.add(circleGroup);
  }

  private attachHydroFeetSeal() {
    const sealGroup = new THREE.Group();
    const hydroSealTex = getHydroSealTexture();

    const outerDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(2.45, 2.45),
      new THREE.MeshBasicMaterial({
        map: hydroSealTex,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outerDisc.rotation.x = -Math.PI / 2;
    outerDisc.position.y = 0.025;

    const innerDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.62, 1.62),
      new THREE.MeshBasicMaterial({
        map: hydroSealTex,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = 0.038;

    const rimTorus = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.032, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rimTorus.rotation.x = Math.PI / 2;
    rimTorus.position.y = 0.03;

    const underGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 1.22, 28),
      new THREE.MeshBasicMaterial({
        color: 0x2563eb,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = 0.008;

    sealGroup.add(outerDisc, innerDisc, rimTorus, underGlow);

    this.hydroFeetBubbles = [];
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.52,
      roughness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    for (let b = 0; b < 8; b++) {
      const sz = 0.055 + (b % 3) * 0.022;
      const bubbleMesh = new THREE.Mesh(new THREE.SphereGeometry(sz, 10, 8), bubbleMat);
      const angle = (b / 8) * Math.PI * 2;
      const radius = 0.58 + (b % 3) * 0.24;
      const startY = 0.06 + (b / 8) * 0.55;
      bubbleMesh.position.set(Math.cos(angle) * radius, startY, Math.sin(angle) * radius);
      sealGroup.add(bubbleMesh);
      this.hydroFeetBubbles.push({
        mesh: bubbleMesh,
        angle,
        radius,
        y: startY,
        speed: 0.42 + (b % 3) * 0.16,
        phase: b * 0.85,
      });
    }

    sealGroup.visible = false;
    this.hydroFeetSeal = sealGroup;
    this.bodyPivot.add(sealGroup);
  }

  private attachWoodDragonRide() {
    this.woodDragonRideGroup = this.createRideableWoodDragon();
    this.woodDragonRideGroup.visible = false;
    this.bodyPivot.add(this.woodDragonRideGroup);
  }

  private createRideableWoodDragon(): THREE.Group {
    const group = new THREE.Group();
    this.woodDragonSegments = [];

    const barkTex = getWoodDragonBarkTexture();
    const darkBarkTex = getDarkWoodBarkTexture();

    const barkMat = new THREE.MeshStandardMaterial({
      color: 0xb7ccc2,
      map: barkTex,
      emissive: 0x16241d,
      emissiveIntensity: 0.22,
      roughness: 0.78,
      metalness: 0.06,
    });
    const darkBarkMat = new THREE.MeshStandardMaterial({
      color: 0x26332d,
      map: darkBarkTex,
      emissive: 0x090f0c,
      emissiveIntensity: 0.16,
      roughness: 0.88,
      metalness: 0.05,
    });
    const crestHighlightMat = new THREE.MeshStandardMaterial({
      color: 0xcbdad2,
      map: barkTex,
      emissive: 0x1e3026,
      emissiveIntensity: 0.18,
      roughness: 0.72,
      metalness: 0.08,
    });
    const fangMat = new THREE.MeshStandardMaterial({
      color: 0xd9e4dc,
      roughness: 0.45,
      metalness: 0.12,
    });
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x0c110f });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xd97706 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.38,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const saddleRingMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Sculpted anime-faithful Wood Dragon head facing -Z
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.14, -1.86);
    headPivot.scale.setScalar(1.22);

    // Layered cranium & heavy cheekbone armor plates
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.54), barkMat);
    cranium.position.set(0, 0.06, 0.02);

    const skullDome = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.52, 7), crestHighlightMat);
    skullDome.rotation.x = Math.PI / 2;
    skullDome.scale.set(1.12, 1.0, 0.52);
    skullDome.position.set(0, 0.17, -0.02);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.38), darkBarkMat);
    brow.position.set(0, 0.21, -0.14);
    brow.rotation.x = -0.18;

    const snoutBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.58, 7), barkMat);
    snoutBase.rotation.x = Math.PI / 2;
    snoutBase.scale.set(1.08, 1.0, 0.68);
    snoutBase.position.set(0, 0.06, -0.38);

    // Signature curled trunk-like upper snout extending forward (-Z) and hooking downward
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.07, -0.52),
      new THREE.Vector3(0, 0.05, -0.84),
      new THREE.Vector3(0, -0.05, -1.08),
      new THREE.Vector3(0, -0.22, -1.16),
      new THREE.Vector3(0, -0.3, -1.03),
    ]);
    const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.092, 8, false), crestHighlightMat);
    const trunkTip = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), barkMat);
    trunkTip.position.set(0, -0.3, -1.02);

    // Wrinkled snout bridge ribs
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.22 - r * 0.025, 0.06, 0.08), darkBarkMat);
      rib.position.set(0, 0.15 - r * 0.015, -0.24 - r * 0.14);
      rib.rotation.x = -0.24;
      headPivot.add(rib);
    }

    // Hinged muscular lower jaw + shadowed inner mouth cavity
    const lowerJaw = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 6), darkBarkMat);
    lowerJaw.rotation.x = -Math.PI / 2 - 0.18;
    lowerJaw.scale.set(1.08, 1.0, 0.48);
    lowerJaw.position.set(0, -0.17, -0.38);

    const jawRim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.56), barkMat);
    jawRim.position.set(0, -0.19, -0.34);
    jawRim.rotation.x = -0.16;

    const mouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.44), socketMat);
    mouthCavity.position.set(0, -0.07, -0.36);

    headPivot.add(cranium, skullDome, brow, snoutBase, trunkMesh, trunkTip, lowerJaw, jawRim, mouthCavity);

    // Side anatomy: deep-set fierce eyes, massive curved lower tusks, sharp fangs, cheek spikes, layered jagged horn crown
    for (const side of [-1, 1]) {
      // Sunken eye socket + glowing amber-crimson iris + angled wooden brow ridge
      const socket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.22), socketMat);
      socket.position.set(side * 0.24, 0.11, -0.2);
      socket.rotation.y = -side * 0.28;

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), eyeMat);
      eye.scale.set(0.85, 0.58, 1.3);
      eye.position.set(side * 0.265, 0.105, -0.21);
      eye.rotation.y = -side * 0.28;

      const eyebrowBlade = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 4), crestHighlightMat);
      eyebrowBlade.scale.set(0.55, 1, 1.2);
      eyebrowBlade.position.set(side * 0.26, 0.22, -0.04);
      eyebrowBlade.rotation.x = 1.1;
      eyebrowBlade.rotation.z = -side * 0.26;

      // Massive upward-curving lower tusk jutting past upper snout (key anime detail!)
      const tuskCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.18, -0.18, -0.48),
        new THREE.Vector3(side * 0.25, -0.04, -0.62),
        new THREE.Vector3(side * 0.22, 0.21, -0.56),
      ]);
      const tusk = new THREE.Mesh(new THREE.TubeGeometry(tuskCurve, 10, 0.042, 6, false), fangMat);
      const tuskTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 5), fangMat);
      tuskTip.position.set(side * 0.21, 0.26, -0.54);
      tuskTip.rotation.x = 0.25;

      // Flared nostril ridge + sharp upper/lower fangs
      const nostril = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, 0.12), darkBarkMat);
      nostril.position.set(side * 0.085, 0.06, -0.82);

      for (let f = 0; f < 4; f++) {
        const zFang = -0.25 - f * 0.14;
        const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 4), fangMat);
        upperFang.rotation.x = Math.PI;
        upperFang.position.set(side * (0.16 - f * 0.015), -0.07, zFang);
        const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 4), fangMat);
        lowerFang.position.set(side * (0.14 - f * 0.015), -0.14, zFang + 0.04);
        headPivot.add(upperFang, lowerFang);
      }

      // Multi-tiered swept-back jagged horns & cheek mane spikes
      const hornTiers = [
        { x: 0.16, y: 0.36, z: 0.2, rx: 0.72, rz: -0.2, r: 0.082, h: 0.78, dark: false },
        { x: 0.27, y: 0.31, z: 0.24, rx: 0.88, rz: -0.38, r: 0.075, h: 0.74, dark: true },
        { x: 0.31, y: 0.19, z: 0.22, rx: 0.96, rz: -0.56, r: 0.068, h: 0.62, dark: false },
        { x: 0.32, y: 0.05, z: 0.18, rx: 1.05, rz: -0.74, r: 0.058, h: 0.5, dark: true },
        { x: 0.25, y: -0.1, z: 0.14, rx: 1.12, rz: -0.68, r: 0.048, h: 0.38, dark: false },
      ];
      for (const ht of hornTiers) {
        const horn = new THREE.Mesh(
          new THREE.ConeGeometry(ht.r, ht.h, 5),
          ht.dark ? darkBarkMat : crestHighlightMat
        );
        horn.scale.set(0.65, 1, 1.2);
        horn.position.set(side * ht.x, ht.y, ht.z);
        horn.rotation.x = ht.rx;
        horn.rotation.z = side * ht.rz;
        headPivot.add(horn);
      }

      headPivot.add(socket, eye, eyebrowBlade, tusk, tuskTip, nostril);
    }

    // Central triple crown crest horns & spiky chin beard
    for (let c = 0; c < 3; c++) {
      const centerHorn = new THREE.Mesh(
        new THREE.ConeGeometry(0.085 - c * 0.012, 0.68 - c * 0.09, 5),
        c === 1 ? darkBarkMat : crestHighlightMat
      );
      centerHorn.scale.set(0.55, 1, 1.35);
      centerHorn.position.set(0, 0.36 + c * 0.04, 0.1 + c * 0.14);
      centerHorn.rotation.x = 0.62 + c * 0.15;
      headPivot.add(centerHorn);
    }
    const chinSpike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 4), darkBarkMat);
    chinSpike.position.set(0, -0.29, -0.34);
    chinSpike.rotation.x = -2.25;
    headPivot.add(chinSpike);

    group.add(headPivot);
    this.woodDragonSegments.push({ mesh: headPivot, baseX: 0, baseY: 0.14, baseZ: -1.72, weight: 0.42 });

    // Flat dorsal standing saddle directly beneath fighter boots (y ≈ -0.02..0.0)
    const saddlePad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.09, 12), darkBarkMat);
    saddlePad.position.set(0, -0.04, 0.02);
    const saddleRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.45, 24), saddleRingMat);
    saddleRing.rotation.x = -Math.PI / 2;
    saddleRing.position.set(0, 0.01, 0.02);
    group.add(saddlePad, saddleRing);

    // 13 sinuous serpentine segments with pale celadon top bark, obsidian shadowed underbelly, collars, dorsal spikes, and 4-clawed limbs
    const segCount = 13;
    for (let i = 0; i < segCount; i++) {
      const t = i / (segCount - 1);
      const z = THREE.MathUtils.lerp(-1.32, 2.95, t);
      const baseY = -0.22 - t * 0.12 + (i < 2 ? (2 - i) * 0.09 : 0);
      const rad =
        i <= 5
          ? THREE.MathUtils.lerp(0.3, 0.37, i / 5)
          : THREE.MathUtils.lerp(0.36, 0.075, (i - 5) / (segCount - 6));

      const seg = new THREE.Group();
      seg.position.set(0, baseY, z);

      // Upper celadon wood torso shell
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.9, rad, 0.52, 8), barkMat);
      torso.rotation.x = Math.PI / 2;
      seg.add(torso);

      // Dark shadowed underbelly keel (sharp black-charcoal contrast matching anime frame)
      const bellyPlate = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.72, rad * 0.82, 0.54, 6),
        darkBarkMat
      );
      bellyPlate.rotation.x = Math.PI / 2;
      bellyPlate.scale.set(0.95, 1.0, 0.56);
      bellyPlate.position.set(0, -rad * 0.44, 0);
      seg.add(bellyPlate);

      // Carved wood knot collar ring separating segments
      if (i < segCount - 1) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.92, rad * 0.14, 5, 10), darkBarkMat);
        collar.position.set(0, 0, 0.22);
        seg.add(collar);
      }

      // Dual-tiered serrated dorsal ridge spikes (flattened directly under rider's feet at i === 3,4,5)
      const spikeScale = i >= 3 && i <= 5 ? 0.28 : 1.0;
      const spineUpper = new THREE.Mesh(
        new THREE.ConeGeometry(rad * 0.34 * spikeScale, rad * 1.55 * spikeScale, 4),
        crestHighlightMat
      );
      spineUpper.scale.set(0.45, 1, 1.35);
      spineUpper.position.set(0, rad * 0.92 + 0.09 * spikeScale, 0.04);
      spineUpper.rotation.x = 0.56;

      const spineShadow = new THREE.Mesh(
        new THREE.ConeGeometry(rad * 0.26 * spikeScale, rad * 1.15 * spikeScale, 4),
        darkBarkMat
      );
      spineShadow.scale.set(0.45, 1, 1.3);
      spineShadow.position.set(0, rad * 0.82 + 0.06 * spikeScale, 0.14);
      spineShadow.rotation.x = 0.72;
      seg.add(spineUpper, spineShadow);

      // Emerald leaf accents sprouting from knots
      if (i % 2 === 1 && i < segCount - 1) {
        const side = i % 4 === 1 ? 1 : -1;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 4), leafMat);
        leaf.scale.set(0.35, 1, 0.8);
        leaf.position.set(side * (rad + 0.05), 0.08, 0);
        leaf.rotation.z = -side * 0.9;
        leaf.rotation.x = 0.3;
        seg.add(leaf);
      }

      // Muscular 3-segment clawed forelimbs & hindlimbs with 4 hooked talons (segments 2 & 7)
      if (i === 2 || i === 7) {
        for (const side of [-1, 1]) {
          const limbGroup = new THREE.Group();
          limbGroup.position.set(side * (rad * 0.92), -0.06, 0.04);

          const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 7), darkBarkMat);
          const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.36, 6), barkMat);
          upperArm.position.set(side * 0.14, -0.12, -0.04);
          upperArm.rotation.z = side * 0.88;
          upperArm.rotation.x = -0.35;

          const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.36, 6), crestHighlightMat);
          forearm.position.set(side * 0.28, -0.26, -0.2);
          forearm.rotation.z = side * 0.38;
          forearm.rotation.x = -1.05;

          const hand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.15), darkBarkMat);
          hand.position.set(side * 0.31, -0.34, -0.36);
          limbGroup.add(shoulder, upperArm, forearm, hand);

          // 3 hooked forward talons + 1 inner thumb claw
          for (let cl = -1; cl <= 1; cl++) {
            const phalanx = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.14, 5), barkMat);
            phalanx.position.set(side * 0.31 + cl * 0.046, -0.36, -0.45);
            phalanx.rotation.x = -1.35;
            const clawTip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 4), fangMat);
            clawTip.position.set(side * 0.31 + cl * 0.052, -0.41, -0.53);
            clawTip.rotation.x = -1.95;
            limbGroup.add(phalanx, clawTip);
          }
          const thumbClaw = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 4), fangMat);
          thumbClaw.position.set(side * 0.22, -0.39, -0.42);
          thumbClaw.rotation.x = -1.55;
          thumbClaw.rotation.z = side * 0.65;
          limbGroup.add(thumbClaw);

          seg.add(limbGroup);
        }
      }

      // Curled wood tail tip with sharp tail fins on final segment
      if (i === segCount - 1) {
        const tailCurl = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.56, 6), crestHighlightMat);
        tailCurl.rotation.x = Math.PI / 2 - 0.25;
        tailCurl.position.set(0, 0.06, 0.36);
        seg.add(tailCurl);
      }

      // Saddle segments under the rider's boots (indices 3, 4, 5) stay nearly locked horizontally so boots stay planted
      const waveWeight =
        i >= 3 && i <= 5 ? 0.08 : THREE.MathUtils.lerp(0.35, 1.0, Math.abs(i - 4) / 8.0);
      group.add(seg);
      this.woodDragonSegments.push({ mesh: seg, baseX: 0, baseY, baseZ: z, weight: waveWeight });
    }

    return group;
  }

  private buildElementalWeapon(element: ElementType, cfg: (typeof ELEMENT_CONFIGS)[ElementType]) {
    const weapon = new THREE.Group();

    if (element === 'water') {
      // Trượng Phép Hàn Băng gốc (theo ảnh close-up):
      // Thân bạc trắng khảm vàng, khung lưới trắng-vàng chạm khắc cầu kỳ,
      // 2 trụ pha lê lam-ngọc bọc đai vàng 2 tầng hai bên & mũi giáo pha lê lớn đính ấn vàng hướng -Z
      const whiteShaftMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.28,
        metalness: 0.42,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf0b83a,
        emissive: 0x78350f,
        emissiveIntensity: 0.22,
        roughness: 0.2,
        metalness: 0.88,
      });
      const sapphireMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b4fc9,
        emissive: 0x075985,
        emissiveIntensity: 0.6,
        roughness: 0.12,
        metalness: 0.16,
        clearcoat: 1.0,
        flatShading: true,
      });
      const cyanIceMat = new THREE.MeshPhysicalMaterial({
        color: 0x67e8f9,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.72,
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.92,
        clearcoat: 1.0,
        flatShading: true,
      });
      const iceTipMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.9,
      });
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const makeExtrudedXZ = (shape: THREE.Shape, depth: number, bevel = 0.003) => {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth,
          bevelEnabled: bevel > 0,
          bevelThickness: bevel,
          bevelSize: bevel,
          bevelSegments: 2,
          steps: 1,
        });
        geo.translate(0, 0, -depth / 2);
        geo.rotateX(-Math.PI / 2);
        return geo;
      };

      // Slender silver-white shaft + gold tail collar & open-diamond spear-butt pommel (+Z)
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.023, 1.18, 10), whiteShaftMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.22;
      shaft.castShadow = !this.isSoftwareGl;

      const tailRing = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.01, 6, 16), goldMat);
      tailRing.position.z = 0.81;

      const pommelShape = new THREE.Shape();
      pommelShape.moveTo(0, 0);
      pommelShape.lineTo(0.056, 0.08);
      pommelShape.lineTo(0, 0.2);
      pommelShape.lineTo(-0.056, 0.08);
      pommelShape.closePath();
      const pommelHole = new THREE.Path();
      pommelHole.moveTo(0, 0.042);
      pommelHole.lineTo(0.024, 0.085);
      pommelHole.lineTo(0, 0.145);
      pommelHole.lineTo(-0.024, 0.085);
      pommelHole.closePath();
      pommelShape.holes.push(pommelHole);
      const pommel = new THREE.Mesh(makeExtrudedXZ(pommelShape, 0.018, 0.003), goldMat);
      pommel.position.z = 0.83;
      weapon.add(shaft, tailRing, pommel);

      // Stepped white & gold double ferrule collar at staff neck
      const lowerGoldCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.03, 0.055, 12), goldMat);
      lowerGoldCollar.rotation.x = Math.PI / 2;
      lowerGoldCollar.position.z = -0.35;
      const whiteCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 12), whiteShaftMat);
      whiteCollar.rotation.x = Math.PI / 2;
      whiteCollar.position.z = -0.4;

      // Central white spine + thin gold inlay strip + center gold disc boss
      const spineWhite = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.028, 0.48), whiteShaftMat);
      spineWhite.position.z = -0.66;
      const spineGold = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.49), goldMat);
      spineGold.position.z = -0.66;
      const centerBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 14), goldMat);
      centerBoss.position.z = -0.82;

      // Wide ornate white crossbar with thin gold inlay
      const crossbarWhite = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.03, 0.068), whiteShaftMat);
      crossbarWhite.position.z = -0.88;
      const crossbarGold = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.036, 0.016), goldMat);
      crossbarGold.position.z = -0.88;

      // Symmetrical skeletonized lower lattice arches & upper diagonal triangular struts
      for (const s of [-1, 1]) {
        const lowerArch = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.25), whiteShaftMat);
        lowerArch.position.set(s * 0.088, 0, -0.51);
        lowerArch.rotation.y = s * 0.56;

        const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.28), whiteShaftMat);
        midRail.position.set(s * 0.148, 0, -0.73);

        const stepTab = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.024, 0.032), whiteShaftMat);
        stepTab.position.set(s * 0.095, 0, -0.66);

        const stepTab2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.024, 0.032), whiteShaftMat);
        stepTab2.position.set(s * 0.065, 0, -0.75);

        const upperStrut = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.22), whiteShaftMat);
        upperStrut.position.set(s * 0.105, 0, -0.97);
        upperStrut.rotation.y = s * -0.58;

        const upperGoldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.22), goldMat);
        upperGoldEdge.position.set(s * 0.105, 0, -0.97);
        upperGoldEdge.rotation.y = s * -0.58;

        // Flanking Double-Ended Crystal Thruster Pods wrapped in double-ridged gold collars
        const podGroup = new THREE.Group();
        podGroup.position.set(s * 0.265, 0, -0.92);

        const rearSapphire = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), sapphireMat);
        rearSapphire.rotation.x = Math.PI / 2;
        rearSapphire.position.z = 0.095;

        const podCollarMain = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.075, 12), goldMat);
        podCollarMain.rotation.x = Math.PI / 2;
        podCollarMain.position.z = 0.01;

        for (const rz of [-0.025, 0.045]) {
          const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.009, 6, 14), goldMat);
          ridge.position.z = rz;
          podGroup.add(ridge);
        }

        const frontCyan = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.3, 6), cyanIceMat);
        frontCyan.rotation.x = -Math.PI / 2;
        frontCyan.position.z = -0.175;

        const frontIceTip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.09, 6), iceTipMat);
        frontIceTip.rotation.x = -Math.PI / 2;
        frontIceTip.position.z = -0.295;

        podGroup.add(rearSapphire, podCollarMain, frontCyan, frontIceTip);
        weapon.add(lowerArch, midRail, stepTab, stepTab2, upperStrut, upperGoldEdge, podGroup);
      }

      weapon.add(lowerGoldCollar, whiteCollar, spineWhite, spineGold, centerBoss, crossbarWhite, crossbarGold);

      // Central Large Faceted Ice Spearhead Blade + Gold V-Shoulder Trim + Gold Diamond Crest
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, 0);
      bladeShape.lineTo(0.125, 0.145);
      bladeShape.lineTo(0, 0.62);
      bladeShape.lineTo(-0.125, 0.145);
      bladeShape.closePath();
      const mainBlade = new THREE.Mesh(makeExtrudedXZ(bladeShape, 0.024, 0.005), cyanIceMat);
      mainBlade.position.z = -0.96;
      mainBlade.castShadow = !this.isSoftwareGl;

      const coreShape = new THREE.Shape();
      coreShape.moveTo(0, 0.045);
      coreShape.lineTo(0.072, 0.155);
      coreShape.lineTo(0, 0.49);
      coreShape.lineTo(-0.072, 0.155);
      coreShape.closePath();
      const coreBlade = new THREE.Mesh(makeExtrudedXZ(coreShape, 0.036, 0.004), sapphireMat);
      coreBlade.position.z = -0.96;

      // Crisp Gold Shoulder Border Frame & Raised Faceted Gold Diamond Crest
      const bladeShoulderShape = new THREE.Shape();
      bladeShoulderShape.moveTo(0, -0.01);
      bladeShoulderShape.lineTo(0.132, 0.145);
      bladeShoulderShape.lineTo(0.116, 0.165);
      bladeShoulderShape.lineTo(0, 0.025);
      bladeShoulderShape.lineTo(-0.116, 0.165);
      bladeShoulderShape.lineTo(-0.132, 0.145);
      bladeShoulderShape.closePath();
      const bladeGoldShoulder = new THREE.Mesh(makeExtrudedXZ(bladeShoulderShape, 0.034, 0.002), goldMat);
      bladeGoldShoulder.position.z = -0.96;

      const goldCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), goldMat);
      goldCrest.scale.set(1.18, 0.48, 1.75);
      goldCrest.position.z = -1.07;

      const bladeTipGlint = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.14, 4), iceTipMat);
      bladeTipGlint.rotation.x = -Math.PI / 2;
      bladeTipGlint.position.z = -1.52;

      const headAura = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), auraMat);
      headAura.scale.set(1.15, 0.52, 2.35);
      headAura.position.z = -1.24;

      weapon.add(mainBlade, coreBlade, bladeGoldShoulder, goldCrest, bladeTipGlint, headAura);
    } else if (element === 'hydro') {
      // Kiếm Trượng Tĩnh Thủy Huy Hoàng (Splendor of Tranquil Waters):
      // Chuôi trắng bạc chạm vàng, vòng bảo vệ chạm khắc cầu thủy tinh xanh lam & quầng nước xoáy,
      // lưỡi kiếm pha lê xanh ngọc - xanh dương đậm rực sáng hướng về phía trước (-Z).
      const silverGripMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.26,
        metalness: 0.55,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf0b83a,
        emissive: 0x78350f,
        emissiveIntensity: 0.22,
        roughness: 0.2,
        metalness: 0.88,
      });
      const deepBlueCrystalMat = new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        emissive: 0x1e40af,
        emissiveIntensity: 0.65,
        roughness: 0.12,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        flatShading: true,
      });
      const cyanCrystalMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.85,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.94,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        flatShading: true,
      });
      const bladeEdgeHighlightMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.92,
      });
      const waterSwirlMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const makeExtrudedXZ = (shape: THREE.Shape, depth: number, bevel = 0.004) => {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth,
          bevelEnabled: bevel > 0,
          bevelThickness: bevel,
          bevelSize: bevel,
          bevelSegments: 2,
          steps: 1,
        });
        geo.translate(0, 0, -depth / 2);
        geo.rotateX(-Math.PI / 2);
        return geo;
      };

      // 1. Slender silver-ivory grip & ornate gold pommel crest (+Z behind hand)
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.34, 12), silverGripMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.z = 0.06;
      grip.castShadow = !this.isSoftwareGl;

      const pommelCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.04, 12), goldMat);
      pommelCollar.rotation.x = Math.PI / 2;
      pommelCollar.position.z = 0.24;

      const pommelCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), goldMat);
      pommelCrest.scale.set(1.15, 0.5, 1.5);
      pommelCrest.position.z = 0.29;
      const pommelGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), cyanCrystalMat);
      pommelGem.scale.set(1.0, 0.65, 1.4);
      pommelGem.position.z = 0.29;
      weapon.add(grip, pommelCollar, pommelCrest, pommelGem);

      // 2. Ornate Royal Blue-Gold Scepter Guard with Hydro Crystal Orb (-Z = -0.14 to -0.32)
      const guardRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 18), goldMat);
      guardRing.position.z = -0.22;
      const guardOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 1), cyanCrystalMat);
      guardOrb.scale.set(0.85, 0.85, 1.25);
      guardOrb.position.z = -0.22;

      for (const s of [-1, 1]) {
        const wingArch = new THREE.Mesh(
          new THREE.TorusGeometry(0.085, 0.011, 6, 12, Math.PI * 0.72),
          goldMat
        );
        wingArch.position.set(s * 0.055, 0, -0.21);
        wingArch.rotation.z = s * 0.7;
        wingArch.rotation.y = s * 0.25;
        weapon.add(wingArch);
      }

      // Swirling translucent water ribbon loop around hilt
      const waterSwirl = new THREE.Mesh(
        new THREE.TorusGeometry(0.115, 0.014, 6, 22, Math.PI * 1.45),
        waterSwirlMat
      );
      waterSwirl.position.z = -0.22;
      waterSwirl.rotation.x = 0.45;
      waterSwirl.rotation.y = 0.35;
      weapon.add(guardRing, guardOrb, waterSwirl);

      // 3. Long Ceremonial Sapphire & Cyan Crystalline Rapier Blade (-Z = -0.30 to -1.52)
      const bladeOuterShape = new THREE.Shape();
      bladeOuterShape.moveTo(0, 0);
      bladeOuterShape.lineTo(0.046, 0.05);
      bladeOuterShape.lineTo(0.032, 0.45);
      bladeOuterShape.lineTo(0, 1.22);
      bladeOuterShape.lineTo(-0.032, 0.45);
      bladeOuterShape.lineTo(-0.046, 0.05);
      bladeOuterShape.closePath();

      const bladeMain = new THREE.Mesh(makeExtrudedXZ(bladeOuterShape, 0.018, 0.005), cyanCrystalMat);
      bladeMain.position.z = -0.3;
      bladeMain.castShadow = !this.isSoftwareGl;

      const bladeCoreShape = new THREE.Shape();
      bladeCoreShape.moveTo(0, 0.02);
      bladeCoreShape.lineTo(0.024, 0.08);
      bladeCoreShape.lineTo(0.014, 0.55);
      bladeCoreShape.lineTo(0, 1.08);
      bladeCoreShape.lineTo(-0.014, 0.55);
      bladeCoreShape.lineTo(-0.024, 0.08);
      bladeCoreShape.closePath();

      const bladeCore = new THREE.Mesh(makeExtrudedXZ(bladeCoreShape, 0.026, 0.004), deepBlueCrystalMat);
      bladeCore.position.z = -0.3;

      const bladeGoldBase = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 6), goldMat);
      bladeGoldBase.rotation.x = -Math.PI / 2;
      bladeGoldBase.scale.set(1.25, 1, 0.45);
      bladeGoldBase.position.z = -0.33;

      const tipGlow = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.24, 6), bladeEdgeHighlightMat);
      tipGlow.rotation.x = -Math.PI / 2;
      tipGlow.scale.set(1.1, 1, 0.5);
      tipGlow.position.z = -1.42;

      const bladeAura = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), waterSwirlMat);
      bladeAura.scale.set(0.95, 0.55, 5.2);
      bladeAura.position.z = -0.92;

      weapon.add(bladeMain, bladeCore, bladeGoldBase, tipGlow, bladeAura);
    } else if (element === 'fire') {
      // Blazing Fire Fist Aura (matching Image 3 pyromancer brawler)
      const fireAuraMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
      });
      const fireCoreMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
      });
      const fistAura = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), fireAuraMat);
      const fistCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), fireCoreMat);
      const flameTip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 6), fireAuraMat);
      flameTip.rotation.x = -Math.PI / 2;
      flameTip.position.z = -0.14;
      weapon.add(fistAura, fistCore, flameTip);
    } else if (element === 'earth') {
      // Thổ: Không cầm vũ khí ở trạng thái đứng yên; găng tay đá nâu bật khi đấm/F
      return;
    } else if (element === 'wood') {
      // Mộc: Bình thường dùng võ thuật & ấn chú tay không; vòng ấn chú xanh lục sáng khi thi triển Mộc Độn / đòn 4
      const makeSealAura = () => {
        const g = new THREE.Group();
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xbbf7d0,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.011, 6, 18), ringMat);
        ring.rotation.x = Math.PI / 2;
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), coreMat);
        g.add(ring, core);
        g.visible = false;
        return g;
      };
      this.woodLeftSealAura = makeSealAura();
      this.woodRightSealAura = makeSealAura();
      this.leftHandSlot.add(this.woodLeftSealAura);
      this.rightHandSlot.add(this.woodRightSealAura);
      return;
    } else if (element === 'lightning') {
      // Lôi: Tay phải thủ chiến cầm quả cầu sét vàng phát sáng kèm tia hồ quang điện (Ảnh 1)
      const orbGroup = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfef9c3,
        transparent: true,
        opacity: 0.96,
      });
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), coreMat);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), glowMat);
      orbGroup.add(core, glow);

      const arcMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const arcSegGeo = new THREE.CylinderGeometry(0.011, 0.005, 0.22, 5);
      for (let i = 0; i < 6; i++) {
        const arc = new THREE.Mesh(arcSegGeo, arcMat);
        const theta = (i / 6) * Math.PI * 2;
        arc.position.set(Math.cos(theta) * 0.14, Math.sin(theta * 1.5) * 0.09, Math.sin(theta) * 0.14);
        arc.rotation.set(Math.sin(theta) * 1.1, theta, Math.cos(theta) * 1.1);
        orbGroup.add(arc);
        this.lightningHandArcs.push(arc);
      }

      orbGroup.position.set(0, -0.02, -0.04);
      weapon.add(orbGroup);
      this.lightningHandOrb = orbGroup;

      // Secondary left-hand electric spark orb shown during alternating left punches (c2/c4)
      const leftOrb = new THREE.Group();
      const lCore = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), coreMat);
      const lGlow = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), glowMat);
      leftOrb.add(lCore, lGlow);
      leftOrb.position.set(0, -0.02, -0.04);
      leftOrb.visible = false;
      this.lightningLeftHandOrb = leftOrb;
      this.leftHandSlot.add(leftOrb);
    } else if (element === 'spirit') {
      // Âm Dương Sư: Tay phải kẹp lá bùa giấy Hitogata sẵn sàng thi triển
      const charm = this.createHitogataPaperCharm(0.95, false);
      charm.position.set(0.015, -0.02, -0.09);
      charm.rotation.set(-0.35, 0.25, -0.22);
      weapon.add(charm);
      this.spiritCharmInHand = charm;
    } else if (element === 'void') {
      // Hệ Vô (Gojo): Không cầm vũ khí; bọc chú lực xanh lam sáng trên hai tay khi đấm / tung chiêu (cực nhẹ)
      const makeCursedHandAura = () => {
        const g = new THREE.Group();
        const shellMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), shellMat);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 6, 16), ringMat);
        ring.rotation.x = Math.PI / 2;
        g.add(shell, ring);
        g.visible = false;
        return g;
      };
      this.voidLeftHandAura = makeCursedHandAura();
      this.voidRightHandAura = makeCursedHandAura();
      this.leftHandSlot.add(this.voidLeftHandAura);
      this.rightHandSlot.add(this.voidRightHandAura);
      return;
    } else {
      // Wind: Idle has NO weapon in hand! Bow (hits 1-3) in leftHandSlot & Trident (hit 4) in rightHandSlot are hidden by default.
      const bowGroup = new THREE.Group();
      const bowMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 1.35,
        roughness: 0.22,
        metalness: 0.45,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xd6b25e,
        roughness: 0.25,
        metalness: 0.85,
      });
      const stringMat = new THREE.MeshBasicMaterial({
        color: 0xd1fae5,
        transparent: true,
        opacity: 0.92,
      });

      const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.028, 8, 22, Math.PI * 1.15), bowMat);
      bowArc.rotation.y = Math.PI / 2;
      bowArc.rotation.z = -Math.PI * 0.575;
      bowArc.position.z = -0.14;

      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.2, 8), goldMat);
      grip.position.z = -0.72;

      const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.12, 6), stringMat);
      bowString.position.z = -0.02;

      // Energy wind arrow nocked on the bow
      const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6), stringMat);
      arrowShaft.rotation.x = Math.PI / 2;
      arrowShaft.position.z = -0.45;
      const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), bowMat);
      arrowTip.rotation.x = -Math.PI / 2;
      arrowTip.position.z = -0.92;

      bowGroup.add(bowArc, grip, bowString, arrowShaft, arrowTip);
      bowGroup.visible = false;
      this.windBowGroup = bowGroup;
      this.leftHandSlot.add(bowGroup);

      // Green Wind Trident (shown briefly in right hand on Click 4 throw)
      const tridentMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x059669,
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.35,
      });
      const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 1.75, 8), tridentMat);
      tShaft.rotation.x = Math.PI / 2;
      tShaft.position.z = -0.25;
      const tCross = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.06), goldMat);
      tCross.position.z = -0.98;
      const tCenter = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.45, 4), tridentMat);
      tCenter.rotation.x = -Math.PI / 2;
      tCenter.position.z = -1.25;
      for (const s of [-1, 1]) {
        const tSide = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.32, 4), tridentMat);
        tSide.rotation.x = -Math.PI / 2;
        tSide.position.set(s * 0.18, 0, -1.16);
        weapon.add(tSide);
      }
      weapon.add(tShaft, tCross, tCenter);
      weapon.visible = false;
      this.windTridentHandGroup = weapon;
    }

    this.rightHandSlot.add(weapon);
  }

  private buildLightningCloakVisual() {
    const cloak = new THREE.Group();
    const shellMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.56, 1.92, 16, 1, true),
      shellMat
    );
    shell.position.y = 1.02;
    cloak.add(shell);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7 + r * 0.05, 0.022, 6, 28), ringMat);
      ring.position.y = 0.55 + r * 0.45;
      ring.rotation.x = Math.PI / 2 + (r - 1) * 0.34;
      ring.rotation.y = r * 0.5;
      cloak.add(ring);
      this.lightningCloakRings.push(ring);
    }

    const arcGeo = new THREE.CylinderGeometry(0.018, 0.008, 0.72, 5);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      const rad = 0.56 + (a % 2) * 0.12;
      const arc = new THREE.Mesh(arcGeo, arcMat);
      arc.position.set(Math.cos(ang) * rad, 0.45 + (a % 4) * 0.34, Math.sin(ang) * rad);
      arc.rotation.set(Math.sin(ang) * 0.55, ang, Math.cos(ang) * 0.65);
      cloak.add(arc);
      this.lightningCloakArcs.push(arc);
    }

    cloak.visible = false;
    this.bodyPivot.add(cloak);
    this.lightningCloakGroup = cloak;
  }

  private createHandJetFlame(): THREE.Group {
    const jet = new THREE.Group();
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.85, 8), outerMat);
    outerCone.rotation.x = Math.PI;
    outerCone.position.y = -0.42;
    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.56, 8), coreMat);
    innerCone.rotation.x = Math.PI;
    innerCone.position.y = -0.28;
    jet.add(outerCone, innerCone);
    jet.visible = false;
    return jet;
  }

  public getHandWorldPos(hand: 'left' | 'right', out: THREE.Vector3): THREE.Vector3 {
    const tip = hand === 'left' ? this.leftHandTip : this.rightHandTip;
    return tip.getWorldPosition(out);
  }

  public getWristWorldPos(hand: 'left' | 'right', out: THREE.Vector3): THREE.Vector3 {
    const wrist = hand === 'left' ? this.leftWristTip : this.rightWristTip;
    return wrist.getWorldPosition(out);
  }

  public triggerDoubleJumpSpin() {
    this.jumpSpinTimer = 0.48;
  }

  public triggerAnim(state: AnimState, duration: number, activeHand: 'left' | 'right' | null = null) {
    this.animState = state;
    this.animTimer = 0;
    this.animLockRemaining = duration;
    this.activeAttackHand = activeHand;
    this.attackTrailTimer = 0;
  }

  public resetForMatch(pos: THREE.Vector3, yaw: number) {
    this.hp = this.maxHp;
    this.position.copy(pos);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.frozenRemaining = 0;
    this.stunRemaining = 0;
    this.trappedRemaining = 0;
    this.hydroBubbleTrapRemaining = 0;
    this.externalPositionLock = false;
    this.knockbackRemaining = 0;
    this.knockbackAirborne = false;
    this.wasAirborne = false;
    this.slowRemaining = 0;
    this.slowFactor = 0;
    this.burnEffect = null;
    this.frostEffect = null;
    this.isFlying = false;
    this.windFlightRemaining = 0;
    this.fireFlightRemaining = 10.0;
    this.spiritFlightRemaining = 0;
    this.hydroFlightRemaining = 0;
    this.isSkating = false;
    this.isSpiralGliding = false;
    this.isChargingArmor = false;
    this.isControllingWindB = false;
    this.isBlocking = false;
    this.isChannelingFireV = false;
    this.isChannelingLightningC = false;
    this.isChannelingLightningV = false;
    this.lightningXCloakRemaining = 0;
    this.lightningSpeedBuffRemaining = 0;
    this.lightningFCharges = 0;
    this.lightningFRecastTimer = 0;
    this.voidFCharges = 0;
    this.voidFRecastTimer = 0;
    this.blockBreakLockRemaining = 0;
    this.comboEndLagRemaining = 0;
    this.hitFlashTimer = 0;
    this.earthGauntletTimer = 0;
    this.earthPillarAirborne = false;
    this.earthPillarGraceTimer = 0;
    this.earthDiveActive = false;
    this.earthFChainCount = 0;
    this.earthFRecastTimer = 0;
    this.isControllingWoodGolem = false;
    this.woodDragonRiding = false;
    this.woodFlightRemaining = 0;
    this.supportFloorY = 0;
    this.animState = 'idle';
    this.animLockRemaining = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.jumpCount = 0;
    this.jumpSpinTimer = 0;
    this.activeAttackHand = null;
    this.hitRecoilPitch = 0;
    this.hitRecoilRoll = 0;
    this.wobbleStrength = 0;
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.totalDamageTaken = 0;
    this.totalDamageDealt = 0;
    this.damageHistory = [];
    for (const key of Object.keys(this.cooldowns)) {
      this.cooldowns[key] = 0;
    }
    this.regenAccum = 0;
    this.iceCageGroup.visible = false;
    this.stunHaloGroup.visible = false;
  }

  public applyDamage(
    amount: number,
    sourceId: string,
    isHeavy = false,
    hitWorldDir?: THREE.Vector3
  ): number {
    let finalDmg = amount;
    if (this.isChargingArmor) {
      finalDmg = Math.max(0.5, Math.round(amount * 0.65 * 10) / 10);
    }
    if (this.lightningXCloakRemaining > 0 && finalDmg > 0) {
      finalDmg = Math.max(0.1, Math.round(finalDmg * 0.1 * 10) / 10);
    }

    if (this.isDummy) {
      // Immortal training dummy: flashes HP reduction & tracks total damage/DPS
      this.hp = Math.max(1, Math.round((this.hp - finalDmg) * 10) / 10);
      this.wobbleStrength = Math.min(0.48, 0.2 + finalDmg * 0.008);
      this.wobbleTime = 0;
      if (hitWorldDir && hitWorldDir.lengthSq() > 0.0001) {
        const d = _v1.copy(hitWorldDir).setY(0).normalize();
        this.dummyHitDirX = d.x;
        this.dummyHitDirZ = d.z;
      } else {
        this.dummyHitDirX = 0;
        this.dummyHitDirZ = -1;
      }
      // Gently top back up after short display so it's truly immortal
      if (this.hp < 50) this.hp = this.maxHp;
    } else {
      this.hp = Math.max(0, Math.round((this.hp - finalDmg) * 10) / 10);
    }

    this.totalDamageTaken = Math.round((this.totalDamageTaken + finalDmg) * 10) / 10;
    this.damageHistory.push({ time: performance.now(), amount: finalDmg });
    this.hitFlashTimer = 0.16;

    // Directional hit recoil: lean torso away along exact incoming attack vector
    if (!this.isDummy && this.lightningXCloakRemaining <= 0) {
      const strength = isHeavy ? 0.52 : 0.34;
      if (hitWorldDir && hitWorldDir.lengthSq() > 0.0001) {
        const fwd = this.getForwardVector(new THREE.Vector3());
        const right = this.getRightVector(new THREE.Vector3());
        const flatDir = _v1.copy(hitWorldDir).setY(0).normalize();
        const fwdDot = flatDir.dot(fwd);
        const rightDot = flatDir.dot(right);
        // Attack heading into our front (-fwd) leans torso back (+X pitch); heading toward +right leans torso +right (-Z roll)
        this.hitRecoilPitch = THREE.MathUtils.clamp(-fwdDot * strength, -0.55, 0.55);
        this.hitRecoilRoll = THREE.MathUtils.clamp(-rightDot * strength, -0.55, 0.55);
      } else {
        this.hitRecoilPitch = strength;
      }
    }

    if (this.element === 'wind' && this.isFlying && finalDmg > 0 && !this.isDummy) {
      this.isFlying = false;
      this.windFlightRemaining = 0;
      this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.wind.skills.F.cooldown);
    }

    if (
      isHeavy &&
      this.frozenRemaining <= 0 &&
      this.lightningXCloakRemaining <= 0 &&
      !this.isDummy &&
      this.animLockRemaining <= 0
    ) {
      this.triggerAnim('hit', 0.25);
    }

    return finalDmg;
  }

  public heal(amount: number): number {
    if (this.hp <= 0 || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, Math.round((this.hp + amount) * 10) / 10);
    return Math.round((this.hp - before) * 10) / 10;
  }

  public applyFreeze(duration: number) {
    if (this.lightningXCloakRemaining > 0) return;
    this.frozenRemaining = Math.max(this.frozenRemaining, duration);
    if (this.element === 'wood' && this.woodDragonRiding) {
      this.woodDragonRiding = false;
      this.woodFlightRemaining = 0;
      this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.wood.skills.F.cooldown);
    }
    this.isFlying = false;
    this.windFlightRemaining = 0;
    this.spiritFlightRemaining = 0;
    this.hydroFlightRemaining = 0;
    this.voidFlightRemaining = 0;
    this.isSkating = false;
    this.isSpiralGliding = false;
    this.isControllingWindB = false;
    this.isControllingVoidCX = false;
    this.isBlocking = false;
    this.isChannelingFireV = false;
    this.isChannelingLightningC = false;
    this.isChannelingLightningV = false;
    this.velocity.x *= 0.2;
    this.velocity.z *= 0.2;
  }

  public applyStun(duration: number) {
    if (duration <= 0 || this.lightningXCloakRemaining > 0) return;
    this.stunRemaining = Math.max(this.stunRemaining, duration);
    if (this.element === 'wood' && this.woodDragonRiding) {
      this.woodDragonRiding = false;
      this.woodFlightRemaining = 0;
      this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.wood.skills.F.cooldown);
    }
    this.isFlying = false;
    this.windFlightRemaining = 0;
    this.spiritFlightRemaining = 0;
    this.hydroFlightRemaining = 0;
    this.voidFlightRemaining = 0;
    this.isSkating = false;
    this.isSpiralGliding = false;
    this.isChargingArmor = false;
    this.isControllingWindB = false;
    this.isControllingVoidCX = false;
    this.isBlocking = false;
    this.isChannelingFireV = false;
    this.isChannelingLightningC = false;
    this.isChannelingLightningV = false;
    this.velocity.x *= 0.15;
    this.velocity.z *= 0.15;
  }

  public applyTrap(duration: number) {
    if (duration <= 0 || this.lightningXCloakRemaining > 0) return;
    this.trappedRemaining = Math.max(this.trappedRemaining, duration);
    if (this.element === 'wood' && this.woodDragonRiding) {
      this.woodDragonRiding = false;
      this.woodFlightRemaining = 0;
      this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.wood.skills.F.cooldown);
    }
    this.isFlying = false;
    this.windFlightRemaining = 0;
    this.spiritFlightRemaining = 0;
    this.hydroFlightRemaining = 0;
    this.voidFlightRemaining = 0;
    this.isSkating = false;
    this.isSpiralGliding = false;
    this.isChargingArmor = false;
    this.isControllingWindB = false;
    this.isControllingVoidCX = false;
    this.isBlocking = false;
    this.isChannelingFireV = false;
    this.isChannelingLightningC = false;
    this.isChannelingLightningV = false;
    this.velocity.x = 0;
    this.velocity.z = 0;
  }

  public applyKnockback(dir: THREE.Vector3, impulse: number, liftVy = 0) {
    if (this.isDummy || impulse <= 0 || this.lightningXCloakRemaining > 0) return;
    const flat = _v1.copy(dir).setY(0);
    if (flat.lengthSq() > 0.0001) flat.normalize();
    else return;
    this.velocity.addScaledVector(flat, impulse);
    if (liftVy > 0) {
      this.velocity.y = Math.max(this.velocity.y, liftVy);
    } else if (impulse >= 11) {
      this.velocity.y = Math.max(this.velocity.y, 4.4);
    }
    if (impulse >= 5.5) {
      this.isBlocking = false;
      this.knockbackRemaining = Math.max(
        this.knockbackRemaining,
        THREE.MathUtils.clamp(impulse * 0.025, 0.22, 0.56)
      );
      if (this.velocity.y > 0.5 || this.position.y > 0.1) {
        this.knockbackAirborne = true;
      }
    }
  }

  public applyBurn(dps: number, duration: number, sourceId: string) {
    if (this.lightningXCloakRemaining > 0) return;
    if (!this.burnEffect) {
      this.burnEffect = { remaining: duration, tickTimer: 1.0, dps, sourceId };
    } else {
      this.burnEffect.remaining = Math.max(this.burnEffect.remaining, duration);
      this.burnEffect.dps = Math.max(this.burnEffect.dps, dps);
      this.burnEffect.sourceId = sourceId;
    }
  }

  public applyFrost(dps: number, duration: number, sourceId: string) {
    if (this.lightningXCloakRemaining > 0) return;
    if (!this.frostEffect) {
      this.frostEffect = { remaining: duration, tickTimer: 1.0, dps, sourceId };
    } else {
      this.frostEffect.remaining = Math.max(this.frostEffect.remaining, duration);
      this.frostEffect.dps = Math.max(this.frostEffect.dps, dps);
      this.frostEffect.sourceId = sourceId;
    }
  }

  public applySlow(factor: number, duration: number) {
    if (this.lightningXCloakRemaining > 0) return;
    const currentMultiplier = this.slowRemaining > 0 ? (1 - this.slowFactor) : 1;
    const newMultiplier = 1 - factor;
    const combinedMultiplier = Math.max(0.1, currentMultiplier * newMultiplier);
    this.slowFactor = 1 - combinedMultiplier;
    this.slowRemaining = Math.max(this.slowRemaining, duration);
  }

  public getMoveSpeed(): number {
    if (
      this.frozenRemaining > 0 ||
      this.stunRemaining > 0 ||
      this.trappedRemaining > 0
    ) {
      return 0;
    }
    let spd = PLAYER_BASE_SPEED;
    if (this.isSkating) spd *= 1.85;
    if (this.isFlying) spd *= 1.55;
    if (this.isChargingArmor) spd *= 1.5;
    if (this.lightningXCloakRemaining > 0) spd *= 1.5;
    if (this.lightningSpeedBuffRemaining > 0) spd *= 1.5;
    if (this.isBlocking) spd *= 0.4;
    if (this.isChannelingFireV) spd *= 0.65;
    if (this.isChannelingLightningV) spd *= 0.55;
    if (this.slowRemaining > 0) spd *= 1 - this.slowFactor;
    return spd;
  }

  public getForwardVector(out: THREE.Vector3): THREE.Vector3 {
    out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    return out;
  }

  public getRightVector(out: THREE.Vector3): THREE.Vector3 {
    out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
    return out;
  }

  public getSnapshot(): FighterStatsSnapshot {
    const now = performance.now();
    this.damageHistory = this.damageHistory.filter((d) => now - d.time <= 4000);
    const sum = this.damageHistory.reduce((acc, d) => acc + d.amount, 0);
    return {
      id: this.fighterId,
      name: this.displayName,
      element: this.element,
      hp: this.hp > 0 ? Math.max(0.1, Math.round(this.hp * 10) / 10) : 0,
      maxHp: this.maxHp,
      isDummy: this.isDummy,
      frozenRemaining: this.frozenRemaining,
      stunRemaining: this.stunRemaining,
      trappedRemaining: this.trappedRemaining,
      isKnockedBack: this.knockbackRemaining > 0,
      burnRemaining: this.burnEffect ? this.burnEffect.remaining : 0,
      frostRemaining: this.frostEffect ? this.frostEffect.remaining : 0,
      slowRemaining: this.slowRemaining,
      slowFactor: this.slowRemaining > 0 ? this.slowFactor : 0,
      isFlying: this.isFlying,
      windFlightRemaining: this.element === 'wind' && this.isFlying ? this.windFlightRemaining : 0,
      fireFlightRemaining: this.element === 'fire' && this.isFlying ? this.fireFlightRemaining : 0,
      woodFlightRemaining:
        this.element === 'wood' && this.isFlying && this.woodDragonRiding
          ? this.woodFlightRemaining
          : 0,
      spiritFlightRemaining:
        this.element === 'spirit' && this.isFlying ? this.spiritFlightRemaining : 0,
      hydroFlightRemaining:
        this.element === 'hydro' && this.isFlying ? this.hydroFlightRemaining : 0,
      voidFlightRemaining:
        this.element === 'void' && this.isFlying ? this.voidFlightRemaining : 0,
      isSkating: this.isSkating,
      isChargingArmor: this.isChargingArmor,
      isBlocking: this.isBlocking,
      isChannelingFireV: this.isChannelingFireV,
      isChannelingLightningC: this.isChannelingLightningC,
      isChannelingLightningV: this.isChannelingLightningV,
      lightningXCloakRemaining: this.lightningXCloakRemaining,
      lightningSpeedBuffRemaining: this.lightningSpeedBuffRemaining,
      lightningFCharges: this.element === 'lightning' ? this.lightningFCharges : 0,
      voidFCharges: this.element === 'void' ? this.voidFCharges : 0,
      blockBreakLockRemaining: this.blockBreakLockRemaining,
      comboEndLagRemaining: this.comboEndLagRemaining,
      totalDamageTaken: Math.round(this.totalDamageTaken * 10) / 10,
      totalDamageDealt: Math.round(this.totalDamageDealt * 10) / 10,
      recentDps: Math.round((sum / 4) * 10) / 10,
      cooldowns: { ...this.cooldowns },
    };
  }

  public updateFighter(
    dt: number,
    particles: ParticleSystem,
    onBurnTick: (dmg: number, sourceId: string) => void,
    onFrostTick?: (dmg: number, sourceId: string) => void
  ) {
    if (this.element === 'wind' && this.isFlying) {
      this.windFlightRemaining = Math.max(0, this.windFlightRemaining - dt);
      if (this.windFlightRemaining <= 0) {
        this.isFlying = false;
        this.windFlightRemaining = 0;
        this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.wind.skills.F.cooldown);
      }
    }
    if (this.element === 'wood' && this.isFlying && this.woodDragonRiding) {
      this.woodFlightRemaining = Math.max(0, this.woodFlightRemaining - dt);
      if (this.woodFlightRemaining <= 0) {
        this.isFlying = false;
        this.woodDragonRiding = false;
        this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.wood.skills.F.cooldown);
      }
    }
    if (this.element === 'fire' && this.isFlying) {
      this.fireFlightRemaining = Math.max(0, this.fireFlightRemaining - dt);
      if (this.fireFlightRemaining <= 0) {
        this.isFlying = false;
        this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.fire.skills.F.cooldown);
      }
    } else if (this.element === 'fire' && !this.isFlying && this.cooldowns.F <= 0) {
      this.fireFlightRemaining = 10.0;
    }
    if (this.element === 'spirit' && this.isFlying) {
      this.spiritFlightRemaining = Math.max(0, this.spiritFlightRemaining - dt);
      if (this.spiritFlightRemaining <= 0) {
        this.isFlying = false;
        this.spiritFlightRemaining = 0;
        this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.spirit.skills.F.cooldown);
      }
    }
    if (this.element === 'hydro' && this.isFlying) {
      this.hydroFlightRemaining = Math.max(0, this.hydroFlightRemaining - dt);
      if (this.hydroFlightRemaining <= 0) {
        this.isFlying = false;
        this.hydroFlightRemaining = 0;
        this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.hydro.skills.F.cooldown);
      }
    }
    if (this.element === 'void' && this.isFlying) {
      this.voidFlightRemaining = Math.max(0, this.voidFlightRemaining - dt);
      if (this.voidFlightRemaining <= 0) {
        this.isFlying = false;
        this.voidFlightRemaining = 0;
      }
    }
    if (this.element === 'void' && this.voidFCharges > 0) {
      this.voidFRecastTimer = Math.max(0, this.voidFRecastTimer - dt);
      if (this.voidFRecastTimer <= 0) {
        this.voidFCharges = 0;
        this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.void.skills.F.cooldown);
      }
    }
    if (this.lightningXCloakRemaining > 0) {
      this.lightningXCloakRemaining = Math.max(0, this.lightningXCloakRemaining - dt);
    }
    if (this.lightningSpeedBuffRemaining > 0) {
      this.lightningSpeedBuffRemaining = Math.max(0, this.lightningSpeedBuffRemaining - dt);
    }
    if (this.element === 'lightning' && this.lightningFCharges > 0) {
      this.lightningFRecastTimer = Math.max(0, this.lightningFRecastTimer - dt);
      if (this.lightningFRecastTimer <= 0) {
        this.lightningFCharges = 0;
        this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.lightning.skills.F.cooldown);
      }
    }

    // Cooldowns & combo window decay
    for (const key of Object.keys(this.cooldowns)) {
      if (this.cooldowns[key] > 0) {
        this.cooldowns[key] = Math.max(0, this.cooldowns[key] - dt);
      }
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.comboStep = 0;
      }
    }
    if (this.jumpSpinTimer > 0) {
      this.jumpSpinTimer = Math.max(0, this.jumpSpinTimer - dt);
    }
    this.hitRecoilPitch *= Math.exp(-10 * dt);
    this.hitRecoilRoll *= Math.exp(-10 * dt);

    // Status timers
    if (this.frozenRemaining > 0) {
      this.frozenRemaining = Math.max(0, this.frozenRemaining - dt);
    }
    this.iceCageGroup.visible = this.frozenRemaining > 0;

    if (this.stunRemaining > 0) {
      this.stunRemaining = Math.max(0, this.stunRemaining - dt);
    }
    if (this.trappedRemaining > 0) {
      this.trappedRemaining = Math.max(0, this.trappedRemaining - dt);
    }
    if (this.hydroBubbleTrapRemaining > 0) {
      this.hydroBubbleTrapRemaining = Math.max(0, this.hydroBubbleTrapRemaining - dt);
    }
    if (this.blockBreakLockRemaining > 0) {
      this.blockBreakLockRemaining = Math.max(0, this.blockBreakLockRemaining - dt);
    }
    if (this.comboEndLagRemaining > 0) {
      this.comboEndLagRemaining = Math.max(0, this.comboEndLagRemaining - dt);
    }
    if (
      this.stunRemaining > 0 ||
      this.frozenRemaining > 0 ||
      this.trappedRemaining > 0 ||
      this.hp <= 0
    ) {
      this.isControllingWindB = false;
      if (this.hp <= 0) {
        this.isControllingWoodGolem = false;
      }
    }
    if (
      this.stunRemaining > 0 ||
      this.frozenRemaining > 0 ||
      this.trappedRemaining > 0 ||
      this.blockBreakLockRemaining > 0 ||
      this.isFlying ||
      this.isSkating ||
      this.isSpiralGliding ||
      this.earthPillarAirborne ||
      this.earthDiveActive ||
      this.isChargingArmor ||
      this.isControllingWindB ||
      this.isControllingWoodGolem ||
      this.hp <= 0
    ) {
      this.isBlocking = false;
    }
    if (this.isControllingWindB && this.knockbackRemaining <= 0 && !this.isDummy) {
      this.velocity.x = 0;
      this.velocity.z = 0;
    }
    if (this.externalPositionLock && this.trappedRemaining <= 0) {
      this.externalPositionLock = false;
    }
    if (this.earthGauntletTimer > 0) {
      this.earthGauntletTimer = Math.max(0, this.earthGauntletTimer - dt);
    }
    if (this.earthPillarGraceTimer > 0) {
      this.earthPillarGraceTimer = Math.max(0, this.earthPillarGraceTimer - dt);
    }
    if (this.earthFRecastTimer > 0 && !this.earthPillarAirborne && !this.earthDiveActive) {
      this.earthFRecastTimer = Math.max(0, this.earthFRecastTimer - dt);
      if (this.earthFRecastTimer <= 0) {
        this.earthFChainCount = 0;
      }
    }
    if (this.knockbackRemaining > 0) {
      this.knockbackRemaining = Math.max(0, this.knockbackRemaining - dt);
    }

    this.stunHaloGroup.visible = this.stunRemaining > 0;
    if (this.stunHaloGroup.visible) {
      this.stunHaloGroup.position.y =
        (this.isDummy ? 2.15 : this.stunHaloHeightOffset) + this.bodyPivot.position.y;
      this.stunHaloGroup.rotation.y += dt * 4.8;
      const nowSec = performance.now() * 0.008;
      for (let s = 0; s < this.stunStars.length; s++) {
        this.stunStars[s].rotation.y += dt * 6;
        this.stunStars[s].position.y = 0.04 + Math.sin(nowSec + s * 1.25) * 0.06;
      }
    }

    if (this.knockbackRemaining > 0 && !this.isDummy) {
      this.knockbackTrailTimer -= dt;
      if (this.knockbackTrailTimer <= 0) {
        this.knockbackTrailTimer = 0.035;
        _v1.set(
          this.position.x + (Math.random() - 0.5) * 0.55,
          this.position.y + 0.25 + Math.random() * 1.0,
          this.position.z + (Math.random() - 0.5) * 0.55
        );
        particles.spawnMote(
          _v1,
          new THREE.Vector3(-this.velocity.x * 0.15, 0.8 + Math.random() * 0.8, -this.velocity.z * 0.15),
          0xf8fafc,
          0.32,
          0
        );
      }
    }

    if (this.slowRemaining > 0) {
      this.slowRemaining = Math.max(0, this.slowRemaining - dt);
      if (this.slowRemaining <= 0) this.slowFactor = 0;
    }

    if (this.burnEffect) {
      this.burnEffect.remaining -= dt;
      this.burnEffect.tickTimer -= dt;
      if (this.burnEffect.tickTimer <= 0) {
        this.burnEffect.tickTimer += 1.0;
        onBurnTick(this.burnEffect.dps, this.burnEffect.sourceId);
      }
      if (this.burnEffect.remaining <= 0) {
        this.burnEffect = null;
      }
    }

    if (this.frostEffect) {
      this.frostEffect.remaining -= dt;
      this.frostEffect.tickTimer -= dt;
      if (this.frostEffect.tickTimer <= 0) {
        this.frostEffect.tickTimer += 1.0;
        onFrostTick?.(this.frostEffect.dps, this.frostEffect.sourceId);
      }
      if (Math.random() < 0.35) {
        _v1.set(
          this.position.x + (Math.random() - 0.5) * 0.85,
          this.position.y + 0.35 + Math.random() * 1.4,
          this.position.z + (Math.random() - 0.5) * 0.85
        );
        particles.spawnMote(
          _v1,
          new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 0.8),
          0x7dd3fc,
          0.38,
          0
        );
      }
      if (this.frostEffect.remaining <= 0) {
        this.frostEffect = null;
      }
    }

    // Dummy gentle regeneration back to maxHp (300) after combat pause
    if (this.isDummy && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + dt * 18);
    } else if (
      this.passiveRegenEnabled &&
      !this.isDummy &&
      this.fighterId !== 'boss' &&
      this.hp > 0 &&
      this.hp < this.maxHp
    ) {
      this.regenAccum += dt;
      if (this.regenAccum >= 1.0) {
        const ticks = Math.floor(this.regenAccum);
        this.regenAccum -= ticks;
        this.hp = Math.min(this.maxHp, this.hp + ticks);
      }
    } else {
      this.regenAccum = 0;
    }

    // Physics integration
    if (!this.isDummy) {
      if (this.externalPositionLock) {
        this.velocity.set(0, 0, 0);
      } else {
        if (!this.isFlying && !this.isSpiralGliding && this.animState !== 'void_cvbf_cast') {
          this.velocity.y -= GRAVITY * dt;
        }
        const prevVelY = this.velocity.y;
        this.position.addScaledVector(this.velocity, dt);

        const floorY = this.supportFloorY;
        if (this.position.y <= floorY) {
          this.position.y = floorY;
          if (this.velocity.y < 0) this.velocity.y = 0;
          if (this.earthDiveActive) {
            this.earthDiveActive = false;
            this.earthPillarAirborne = false;
            this.onEarthDiveLand?.(this.position.clone());
          } else {
            if (this.earthPillarAirborne && this.earthPillarGraceTimer <= 0) {
              this.earthPillarAirborne = false;
              this.earthFChainCount = 0;
              this.earthFRecastTimer = 0;
              this.cooldowns.F = Math.max(this.cooldowns.F, ELEMENT_CONFIGS.earth.skills.F.cooldown);
            }
            if (
              this.wasAirborne &&
              (prevVelY <= -8.0 || (this.knockbackAirborne && prevVelY <= -3.2))
            ) {
              this.onFloorImpact?.(
                this.position.clone(),
                Math.abs(prevVelY),
                this.knockbackAirborne
              );
            }
          }
          this.knockbackAirborne = false;
          this.jumpCount = 0;
        }
        this.wasAirborne = this.position.y > floorY + 0.04;
        const maxFlightY =
          this.isFlying &&
          (this.element === 'wind' ||
            this.element === 'fire' ||
            this.element === 'wood' ||
            this.element === 'spirit' ||
            this.element === 'hydro' ||
            this.element === 'void')
            ? this.height * 2.5
            : 18;
        if (this.position.y > maxFlightY) {
          this.position.y = maxFlightY;
          if (this.velocity.y > 0) this.velocity.y = 0;
        }
      }

      // Arena circular boundary clamp
      const distSq = this.position.x * this.position.x + this.position.z * this.position.z;
      const maxR = ARENA_RADIUS - 0.9;
      if (distSq > maxR * maxR) {
        const dist = Math.sqrt(distSq);
        this.position.x = (this.position.x / dist) * maxR;
        this.position.z = (this.position.z / dist) * maxR;
      }

      // Horizontal damping (lighter while knocked back so pushback momentum carries cleanly)
      const damp = Math.exp(-(this.knockbackRemaining > 0 ? 4.2 : 9) * dt);
      this.velocity.x *= damp;
      this.velocity.z *= damp;
      if (this.isFlying) this.velocity.y *= Math.exp(-6 * dt);
    }

    this.rotation.y = this.yaw;

    // Grounded shadow & aura stay on y=0 regardless of fighter flight altitude
    const altScale = Math.max(0.38, 1 - this.position.y * 0.055);
    this.shadowPlane.position.y = -this.position.y + 0.025;
    this.shadowPlane.scale.setScalar(altScale);
    this.shadowPlane.material.opacity = 0.55 * altScale;
    this.auraRing.position.y = -this.position.y + 0.03;

    // Hit flash
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      const intensity = this.hitFlashTimer / 0.16;
      for (let i = 0; i < this.materialsToFlash.length; i++) {
        this.materialsToFlash[i].emissive.setRGB(1, 0.75, 0.65).multiplyScalar(intensity * 0.85);
      }
    } else if (this.hydroBubbleTrapRemaining > 0) {
      const causticT = performance.now() * 0.0042;
      for (let i = 0; i < this.materialsToFlash.length; i++) {
        const wave = 0.5 + 0.5 * Math.sin(causticT + i * 1.35);
        const glow = 0.08 + wave * wave * 0.28;
        this.materialsToFlash[i].emissive
          .copy(this.originalEmissives[i])
          .add(new THREE.Color(0.22 * glow, 0.82 * glow, 1.0 * glow));
      }
    } else {
      for (let i = 0; i < this.materialsToFlash.length; i++) {
        this.materialsToFlash[i].emissive.copy(this.originalEmissives[i]);
      }
    }

    // Fire, Lightning & Void trail motes following the attacking hand during punches & barrage
    if (
      (this.element === 'fire' || this.element === 'lightning' || this.element === 'void') &&
      this.animLockRemaining > 0 &&
      ((this.activeAttackHand &&
        (this.animState === 'attack_c1' ||
          this.animState === 'attack_c2' ||
          this.animState === 'attack_c3' ||
          this.animState === 'attack_c4')) ||
        (this.element === 'void' && this.animState === 'void_z_barrage'))
    ) {
      this.attackTrailTimer += dt;
      const minStep = this.element === 'void' ? 0.026 : 0.014;
      if (this.attackTrailTimer >= minStep) {
        this.attackTrailTimer = 0;
        const trailHand =
          this.animState === 'void_z_barrage'
            ? Math.sin(this.animTimer * 40) >= 0
              ? 'right'
              : 'left'
            : (this.activeAttackHand ?? 'right');
        this.getHandWorldPos(trailHand, _v1);
        const primaryMote =
          this.element === 'lightning'
            ? 0xfacc15
            : this.element === 'void'
              ? 0x38bdf8
              : 0xf97316;
        const secondaryMote =
          this.element === 'lightning'
            ? 0xfef9c3
            : this.element === 'void'
              ? 0xe0f2fe
              : 0xfef08a;
        particles.spawnMote(
          _v1,
          new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.35 + Math.random() * 1.1, (Math.random() - 0.5) * 1.4),
          primaryMote,
          0.34,
          -1.2
        );
        particles.spawnMote(
          _v1,
          new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.9, (Math.random() - 0.5) * 0.8),
          secondaryMote,
          0.22,
          -0.8
        );
      }
    }

    // Status ambient particles & Fire hand jet exhaust
    this.particleTimer += dt;
    if (this.particleTimer > 0.055) {
      this.particleTimer = 0;
      if (this.burnEffect) {
        _v1.set(
          this.position.x + (Math.random() - 0.5) * 0.7,
          this.position.y + 0.4 + Math.random() * 1.1,
          this.position.z + (Math.random() - 0.5) * 0.7
        );
        particles.spawnMote(_v1, new THREE.Vector3(0, 2.2, 0), 0xf97316, 0.45, -1.5);
      }
      if (this.lightningXCloakRemaining > 0 && this.hp > 0) {
        const a = Math.random() * Math.PI * 2;
        _v1.set(
          this.position.x + Math.cos(a) * (0.45 + Math.random() * 0.35),
          this.position.y + 0.35 + Math.random() * 1.45,
          this.position.z + Math.sin(a) * (0.45 + Math.random() * 0.35)
        );
        particles.spawnMote(
          _v1,
          new THREE.Vector3((Math.random() - 0.5) * 1.8, 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 1.8),
          Math.random() < 0.45 ? 0xfef9c3 : 0xfacc15,
          0.32,
          -1.0
        );
      }
      if (this.frozenRemaining > 0) {
        _v1.set(
          this.position.x + (Math.random() - 0.5) * 0.9,
          this.position.y + 0.5 + Math.random() * 1.1,
          this.position.z + (Math.random() - 0.5) * 0.9
        );
        particles.spawnMote(_v1, new THREE.Vector3(0, 0.4, 0), 0x7dd3fc, 0.55, 0.6);
      }
      if (this.isFlying) {
        if (this.element === 'fire') {
          this.getHandWorldPos('left', _v1);
          particles.spawnMote(
            _v1,
            new THREE.Vector3((Math.random() - 0.5) * 1.3, -3.4, (Math.random() - 0.5) * 1.3),
            0xf97316,
            0.35,
            0
          );
          this.getHandWorldPos('right', _v1);
          particles.spawnMote(
            _v1,
            new THREE.Vector3((Math.random() - 0.5) * 1.3, -3.4, (Math.random() - 0.5) * 1.3),
            0xfef08a,
            0.3,
            0
          );
        } else if (this.element === 'wood') {
          // Wood dragon flight: emerald & olive-leaf trail motes streaming along the dragon body
          const a = Math.random() * Math.PI * 2;
          const r = 0.35 + Math.random() * 0.45;
          _v1.set(
            this.position.x + Math.cos(a) * r,
            this.position.y - 0.15 + Math.random() * 0.25,
            this.position.z + Math.sin(a) * r
          );
          particles.spawnMote(
            _v1,
            new THREE.Vector3((Math.random() - 0.5) * 1.4, -0.5, (Math.random() - 0.5) * 1.4),
            Math.random() < 0.65 ? 0x4ade80 : 0x84cc16,
            0.38,
            0
          );
        } else if (this.element === 'hydro') {
          // Hydro flight: glowing water seal & floating aqua bubbles beneath Furina's feet
          const a = Math.random() * Math.PI * 2;
          const r = 0.3 + Math.random() * 0.6;
          _v1.set(
            this.position.x + Math.cos(a) * r,
            this.position.y + 0.08 + Math.random() * 0.2,
            this.position.z + Math.sin(a) * r
          );
          particles.spawnMote(
            _v1,
            new THREE.Vector3(-Math.sin(a) * 1.4, 0.55 + Math.random() * 0.6, Math.cos(a) * 1.4),
            Math.random() < 0.55 ? 0x38bdf8 : 0xe0f2fe,
            0.38,
            0
          );
        } else {
          // Wind flight: swirling green gusts directly beneath feet
          const a = Math.random() * Math.PI * 2;
          const r = 0.25 + Math.random() * 0.55;
          _v1.set(
            this.position.x + Math.cos(a) * r,
            this.position.y + 0.08,
            this.position.z + Math.sin(a) * r
          );
          particles.spawnMote(
            _v1,
            new THREE.Vector3(-Math.sin(a) * 2.4, -0.7, Math.cos(a) * 2.4),
            Math.random() < 0.5 ? 0x34d399 : 0xa7f3d0,
            0.36,
            0
          );
        }
      }
      if (this.jumpSpinTimer > 0 && this.element === 'fire') {
        _v1.set(
          this.position.x + (Math.random() - 0.5) * 0.9,
          this.position.y + 0.9,
          this.position.z + (Math.random() - 0.5) * 0.9
        );
        particles.spawnMote(_v1, new THREE.Vector3(0, -1.2, 0), 0xf97316, 0.35, 0);
      }
    }

    // Update Procedural Limb / Beast Animations
    this.updateVisualPose(dt);
  }

  public updateVisualOnly(dt: number) {
    this.rotation.y = this.yaw;

    const altScale = Math.max(0.38, 1 - this.position.y * 0.055);
    this.shadowPlane.visible = this.position.y < 1.5;
    this.shadowPlane.position.y = -this.position.y + 0.025;
    this.shadowPlane.scale.setScalar(altScale);
    this.shadowPlane.material.opacity = 0.45 * altScale;
    this.auraRing.visible = this.position.y < 0.65;
    this.auraRing.position.y = -this.position.y + 0.03;

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      const intensity = this.hitFlashTimer / 0.16;
      for (let i = 0; i < this.materialsToFlash.length; i++) {
        this.materialsToFlash[i].emissive.setRGB(1, 0.75, 0.65).multiplyScalar(intensity * 0.85);
      }
    } else {
      for (let i = 0; i < this.materialsToFlash.length; i++) {
        this.materialsToFlash[i].emissive.copy(this.originalEmissives[i]);
      }
    }

    this.updateVisualPose(dt);
  }

  protected updateVisualPose(dt: number) {
    if (this.isDummy) {
      this.updateDummyAnimation(dt);
    } else {
      this.updateHumanoidAnimation(dt);
    }
  }

  private updateDummyAnimation(dt: number) {
    if (this.wobbleStrength > 0.002) {
      this.wobbleTime += dt * 16;
      this.wobbleStrength *= Math.exp(-6.0 * dt);
      const decaySnap = Math.max(0.25, Math.cos(this.wobbleTime * 0.45));
      // Lean the dummy noticeably along the incoming world hit direction
      const localDirX =
        this.dummyHitDirX * Math.cos(this.yaw) - this.dummyHitDirZ * Math.sin(this.yaw);
      const localDirZ =
        this.dummyHitDirX * Math.sin(this.yaw) + this.dummyHitDirZ * Math.cos(this.yaw);
      this.bodyPivot.rotation.x = localDirZ * this.wobbleStrength * 1.15 * decaySnap;
      this.bodyPivot.rotation.z = -localDirX * this.wobbleStrength * 1.15 * decaySnap;
    } else if (this.hydroBubbleTrapRemaining > 0) {
      const st = performance.now() * 0.0022;
      this.bodyPivot.position.y = Math.sin(st * 1.4) * 0.06;
      this.bodyPivot.rotation.x = Math.sin(st * 1.2) * 0.14;
      this.bodyPivot.rotation.z = Math.cos(st * 1.1) * 0.14;
    } else {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0, Math.min(1, 10 * dt));
      this.bodyPivot.rotation.x = 0;
      this.bodyPivot.rotation.z = 0;
    }
  }

  private updateHumanoidAnimation(dt: number) {
    if (this.frozenRemaining > 0) {
      return; // Freeze pose completely
    }

    this.animTimer += dt;
    if (this.animLockRemaining > 0) {
      this.animLockRemaining -= dt;
      if (this.animLockRemaining <= 0) {
        this.animState = 'idle';
        this.activeAttackHand = null;
      }
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.stunRemaining > 0) {
      this.animState = 'stun';
      this.animLockRemaining = 0;
      this.activeAttackHand = null;
    } else if (this.hydroBubbleTrapRemaining > 0) {
      this.animState = 'hydro_bubble_struggle';
      this.animLockRemaining = 0;
      this.activeAttackHand = null;
    } else if (this.animLockRemaining <= 0) {
      if (this.knockbackRemaining > 0) this.animState = 'knockback';
      else if (this.isBlocking) this.animState = 'block';
      else if (this.isChannelingFireV) this.animState = 'castV_dragon';
      else if (this.isChannelingLightningC) this.animState = 'lightning_c_channel';
      else if (this.isChannelingLightningV) this.animState = 'lightning_v_channel';
      else if (this.isControllingWindB) this.animState = 'wind_b_control';
      else if (this.isFlying) this.animState = 'fly';
      else if (this.isSkating || this.isSpiralGliding) this.animState = 'skate';
      else if (this.position.y > this.supportFloorY + 0.12 && (this.jumpCount === 1 || this.earthPillarAirborne)) this.animState = 'jump';
      else if (horizSpeed > 0.8) this.animState = 'move';
      else this.animState = 'idle';
    }

    // Wings disabled for Wind (Wind uses swirling green gusts beneath feet!) and Fire (hand jets)
    const showWings = false;
    this.leftWing.visible = showWings;
    this.rightWing.visible = showWings;

    // Wind feet flight vortex
    if (this.windFeetVortex) {
      const showVortex = this.element === 'wind' && this.isFlying;
      this.windFeetVortex.visible = showVortex;
      if (showVortex) {
        this.windFeetVortex.rotation.y += dt * 11;
        const pulse = 0.92 + Math.sin(performance.now() * 0.02) * 0.1;
        this.windFeetVortex.scale.set(pulse, 1, pulse);
      }
    }

    // Spirit feet blue magic circle during flight
    if (this.spiritFeetCircle) {
      const showCircle = this.element === 'spirit' && this.isFlying;
      this.spiritFeetCircle.visible = showCircle;
      if (showCircle) {
        this.spiritFeetCircle.rotation.y += dt * 1.45;
        if (this.spiritFeetCircle.children[1]) {
          this.spiritFeetCircle.children[1].rotation.z -= dt * 2.35;
        }
        const pulse = 0.96 + Math.sin(performance.now() * 0.009) * 0.06;
        this.spiritFeetCircle.scale.set(pulse, 1, pulse);
      }
    }

    // Hydro feet water seal & rising bubbles during Furina flight
    if (this.hydroFeetSeal) {
      const showHydroSeal = this.element === 'hydro' && this.isFlying;
      this.hydroFeetSeal.visible = showHydroSeal;
      if (showHydroSeal) {
        const now = performance.now() * 0.001;
        this.hydroFeetSeal.rotation.y += dt * 1.35;
        if (this.hydroFeetSeal.children[1]) {
          this.hydroFeetSeal.children[1].rotation.z -= dt * 2.25;
        }
        const pulse = 0.96 + Math.sin(now * 6.5) * 0.06;
        this.hydroFeetSeal.scale.set(pulse, 1, pulse);
        for (const hb of this.hydroFeetBubbles) {
          hb.y += hb.speed * dt;
          if (hb.y > 0.72) {
            hb.y = 0.05;
          }
          const orbitAng = hb.angle + now * 0.85;
          hb.mesh.position.set(
            Math.cos(orbitAng) * hb.radius,
            hb.y + Math.sin(now * 4 + hb.phase) * 0.04,
            Math.sin(orbitAng) * hb.radius
          );
          const s = 0.8 + Math.sin(now * 5 + hb.phase) * 0.2;
          hb.mesh.scale.setScalar(s);
        }
      }
    }

    // Wood dragon riding mount during flight (serpentine undulation facing -Z beneath rider's feet)
    if (this.woodDragonRideGroup) {
      const showWoodDragon = this.element === 'wood' && this.isFlying && this.woodDragonRiding;
      this.woodDragonRideGroup.visible = showWoodDragon;
      if (showWoodDragon) {
        const wt = performance.now() * 0.0055;
        this.woodDragonRideGroup.rotation.y = 0;
        const targetPitch = THREE.MathUtils.clamp(this.velocity.y * 0.032, -0.22, 0.26);
        this.woodDragonRideGroup.rotation.x = THREE.MathUtils.lerp(
          this.woodDragonRideGroup.rotation.x,
          targetPitch,
          Math.min(1, 10 * dt)
        );
        this.woodDragonRideGroup.scale.setScalar(1);
        for (let si = 0; si < this.woodDragonSegments.length; si++) {
          const seg = this.woodDragonSegments[si];
          const phase = wt - si * 0.52;
          seg.mesh.position.x = seg.baseX + Math.sin(phase) * 0.22 * seg.weight;
          seg.mesh.position.y = seg.baseY + Math.cos(phase * 1.15) * 0.14 * seg.weight;
          seg.mesh.rotation.y = Math.cos(phase) * 0.18 * seg.weight;
        }
      }
    }

    // Wind Bow (steps 1-3) & Trident (step 4 draw/throw) — hidden when idle/moving/flying
    if (this.windBowGroup) {
      this.windBowGroup.visible =
        this.element === 'wind' &&
        (this.animState === 'attack_c1' ||
          this.animState === 'attack_c2' ||
          this.animState === 'attack_c3');
    }
    if (this.windTridentHandGroup) {
      this.windTridentHandGroup.visible =
        this.element === 'wind' && this.animState === 'attack_c4' && this.animTimer < 0.16;
    }

    // Earth brown rock gauntlets (visible during basic combo punches & F dive!)
    const showEarthGauntlets =
      this.element === 'earth' &&
      (this.earthGauntletTimer > 0 ||
        this.earthDiveActive ||
        this.animState === 'attack_c1' ||
        this.animState === 'attack_c2' ||
        this.animState === 'attack_c3' ||
        this.animState === 'attack_c4' ||
        this.animState === 'earth_f_dive');
    const earthGauntletScale =
      this.earthDiveActive || this.animState === 'earth_f_dive' ? 1.6 : 1.0;
    if (this.earthLeftGauntlet) {
      this.earthLeftGauntlet.visible = showEarthGauntlets;
      this.earthLeftGauntlet.scale.setScalar(earthGauntletScale);
    }
    if (this.earthRightGauntlet) {
      this.earthRightGauntlet.visible = showEarthGauntlets;
      this.earthRightGauntlet.scale.setScalar(earthGauntletScale);
    }

    // Fire F hand flame jets
    const showHandJets = this.isFlying && this.element === 'fire';
    if (this.leftJetFlame) {
      this.leftJetFlame.visible = showHandJets;
      if (showHandJets) {
        const flicker = 0.85 + Math.sin(performance.now() * 0.035) * 0.22;
        this.leftJetFlame.scale.set(1, flicker, 1);
      }
    }
    if (this.rightJetFlame) {
      this.rightJetFlame.visible = showHandJets;
      if (showHandJets) {
        const flicker = 0.85 + Math.cos(performance.now() * 0.038) * 0.22;
        this.rightJetFlame.scale.set(1, flicker, 1);
      }
    }

    // Lightning X body electric cloak aura
    if (this.lightningCloakGroup) {
      const cloakActive =
        this.element === 'lightning' &&
        this.hp > 0 &&
        this.lightningXCloakRemaining > 0;
      this.lightningCloakGroup.visible = cloakActive;
      if (cloakActive) {
        const pulse = 0.96 + Math.sin(performance.now() * 0.032) * 0.06;
        this.lightningCloakGroup.scale.set(pulse, 1, pulse);
        for (let r = 0; r < this.lightningCloakRings.length; r++) {
          const ring = this.lightningCloakRings[r];
          ring.rotation.z += dt * (r % 2 === 0 ? 7.5 : -6.2);
          ring.rotation.y += dt * (r % 2 === 0 ? -3.4 : 4.2);
        }
        for (let a = 0; a < this.lightningCloakArcs.length; a++) {
          const arc = this.lightningCloakArcs[a];
          arc.rotation.z += dt * (a % 2 === 0 ? 15 : -13);
          arc.scale.set(1, 0.7 + Math.abs(Math.sin(performance.now() * 0.04 + a * 1.1)) * 0.65, 1);
        }
      }
    }

    // Lightning hand electric orb & crackling arcs (Image 1 stance & combat)
    if (this.lightningHandOrb) {
      const showOrb =
        this.element === 'lightning' &&
        this.hp > 0 &&
        this.frozenRemaining <= 0;
      this.lightningHandOrb.visible = showOrb;
      if (showOrb) {
        const activeBoost =
          this.isChannelingLightningC ||
          this.isChannelingLightningV ||
          this.animState === 'attack_c1' ||
          this.animState === 'attack_c3' ||
          this.animState === 'lightning_z_swipe'
            ? 1.28
            : 1.0;
        const pulse = activeBoost * (0.94 + Math.sin(performance.now() * 0.028) * 0.1);
        this.lightningHandOrb.scale.setScalar(pulse);
        for (let i = 0; i < this.lightningHandArcs.length; i++) {
          const arc = this.lightningHandArcs[i];
          arc.rotation.z += dt * (i % 2 === 0 ? 16 : -14);
          arc.rotation.x += dt * (i % 2 === 0 ? -11 : 13);
          const arcPulse = 0.72 + Math.abs(Math.sin(performance.now() * 0.035 + i * 1.4)) * 0.65;
          arc.scale.set(1, arcPulse, 1);
        }
      }
    }
    if (this.lightningLeftHandOrb) {
      this.lightningLeftHandOrb.visible =
        this.element === 'lightning' &&
        this.hp > 0 &&
        this.frozenRemaining <= 0 &&
        (this.animState === 'attack_c2' || this.animState === 'attack_c4');
    }

    // Wood Mokuton hand-seal chakra glow during seals, summons, and combo finisher
    if (this.woodLeftSealAura || this.woodRightSealAura) {
      const woodActive =
        this.element === 'wood' &&
        this.hp > 0 &&
        this.frozenRemaining <= 0 &&
        (this.animState === 'wood_clap_seal' ||
          this.animState === 'wood_dragon_summon' ||
          this.animState === 'wood_buddha_ult' ||
          this.animState === 'attack_c4');
      const sealPulse = 0.92 + Math.sin(performance.now() * 0.026) * 0.14;
      if (this.woodLeftSealAura) {
        this.woodLeftSealAura.visible =
          woodActive || (this.element === 'wood' && this.animState === 'attack_c2');
        if (this.woodLeftSealAura.visible) {
          this.woodLeftSealAura.scale.setScalar(sealPulse);
          this.woodLeftSealAura.rotation.y += dt * 4.5;
        }
      }
      if (this.woodRightSealAura) {
        this.woodRightSealAura.visible =
          woodActive ||
          (this.element === 'wood' &&
            (this.animState === 'attack_c1' || this.animState === 'attack_c3'));
        if (this.woodRightSealAura.visible) {
          this.woodRightSealAura.scale.setScalar(sealPulse);
          this.woodRightSealAura.rotation.y -= dt * 4.5;
        }
      }
    }

    // Âm Dương Sư (Seika): Các lá bùa Hitogata & Ofuda bay lơ lửng xoay nhẹ quanh nhân vật
    if (this.spiritOrbiterGroup) {
      const showTalismans = this.element === 'spirit' && this.hp > 0 && this.frozenRemaining <= 0;
      this.spiritOrbiterGroup.visible = showTalismans;
      if (showTalismans) {
        const nowSec = performance.now() * 0.001;
        const speedBoost =
          this.animState === 'attack_c1' ||
          this.animState === 'attack_c2' ||
          this.animState === 'attack_c3' ||
          this.animState === 'attack_c4' ||
          this.animState.startsWith('cast')
            ? 2.2
            : 1.0;
        for (let i = 0; i < this.spiritTalismans.length; i++) {
          const item = this.spiritTalismans[i];
          const ang = item.baseAngle + nowSec * item.orbitSpeed * speedBoost;
          const r = item.baseRadius + Math.sin(nowSec * 1.4 + item.phase) * 0.04;
          item.group.position.set(
            Math.cos(ang) * r,
            item.baseY + Math.sin(nowSec * item.bobSpeed + item.phase) * item.bobAmp,
            Math.sin(ang) * r
          );
          item.group.rotation.y = -ang + Math.PI / 2 + Math.sin(nowSec * 1.8 + item.phase) * 0.25;
          item.group.rotation.x = item.tiltX + Math.sin(nowSec * 2.1 + item.phase) * 0.14;
          item.group.rotation.z = item.tiltZ + Math.cos(nowSec * 1.9 + item.phase) * 0.14;
        }
      }
    }
    if (this.spiritCharmInHand) {
      this.spiritCharmInHand.visible =
        this.element === 'spirit' && this.hp > 0 && this.frozenRemaining <= 0;
    }

    // Gojo Satoru (Vô): Bọc chú lực xanh sáng trên tay khi đánh thường / tung chiêu & làm sáng Lục Nhãn
    if (this.element === 'void') {
      const alive = this.hp > 0 && this.frozenRemaining <= 0;
      const isRightPunch =
        this.animState === 'attack_c1' || this.animState === 'attack_c3' || this.animState === 'castZ';
      const isLeftPunch = this.animState === 'attack_c2' || this.animState === 'castZ_left';
      const isBothActive =
        this.animState === 'attack_c4' ||
        this.animState === 'void_z_barrage' ||
        this.animState === 'void_z_kick' ||
        this.animState === 'castX' ||
        this.animState === 'castC_spread' ||
        this.animState === 'castV_dragon' ||
        this.animState === 'castB_sky' ||
        this.animState === 'void_b_merge' ||
        this.animState === 'void_f_blink' ||
        this.animState === 'void_cf_charge' ||
        this.animState === 'void_cf_sweep' ||
        this.animState === 'void_cx_charge' ||
        this.animState === 'void_xf_flight' ||
        this.animState === 'void_domain_pose' ||
        this.animState === 'void_cvbf_cast' ||
        this.animState === 'void_zc_combo';
      const isVoidRedCharge =
        this.animState === 'void_v_charge' ||
        this.animState === 'void_v_release' ||
        this.animState === 'void_vf_flip' ||
        this.animState === 'void_vx_cast';
      const auraPulse = 0.95 + Math.sin(performance.now() * 0.032) * 0.14;
      if (this.voidRightHandAura) {
        this.voidRightHandAura.visible = alive && !isVoidRedCharge && (isRightPunch || isBothActive);
        if (this.voidRightHandAura.visible) {
          this.voidRightHandAura.scale.setScalar(auraPulse);
          this.voidRightHandAura.rotation.y += dt * 7.5;
        }
      }
      if (this.voidLeftHandAura) {
        this.voidLeftHandAura.visible = alive && (isLeftPunch || isBothActive);
        if (this.voidLeftHandAura.visible) {
          this.voidLeftHandAura.scale.setScalar(auraPulse);
          this.voidLeftHandAura.rotation.y -= dt * 7.5;
        }
      }
      if (this.voidEyesGlowMat) {
        this.voidEyesGlowMat.color.setHex(
          isVoidRedCharge
            ? 0xfca5a5
            : isRightPunch || isLeftPunch || isBothActive
              ? 0xbae6fd
              : 0x38bdf8
        );
      }
    }

    // Target joint poses
    let bodyY = 0;
    let bodyPitch = 0;
    let bodyYaw = 0;
    let torsoPitch = 0;
    let torsoYaw = 0;
    let torsoRoll = 0;
    let lShX = 0.12,
      lShZ = -0.14,
      lElbX = 0.28;
    let rShX = 0.18,
      rShZ = 0.14,
      rElbX = 0.38;
    let lHipX = 0,
      rHipX = 0;

    const t = performance.now() * 0.003;

    switch (this.animState) {
      case 'idle': {
        bodyY = Math.sin(t * 1.4) * 0.025;
        if (this.element === 'lightning') {
          // Lightning ready guard stance holding golden lightning orb in right hand (Image 1)
          torsoYaw = -0.22;
          torsoPitch = -0.08;
          lShX = 0.32 + Math.sin(t * 1.4) * 0.04;
          lShZ = -0.22;
          lElbX = 0.62;
          rShX = 0.88 + Math.cos(t * 1.6) * 0.05;
          rShZ = 0.16;
          rElbX = 0.66;
        } else if (this.element === 'wood') {
          // Hashirama Senju guard stance: right fist forward, left forearm tucked horizontally across chest
          torsoYaw = -0.32;
          torsoPitch = -0.12;
          rShX = 0.95 + Math.cos(t * 1.5) * 0.04;
          rShZ = 0.22;
          rElbX = 0.45;
          lShX = 0.42;
          lShZ = -0.75;
          lElbX = 1.35;
        } else if (this.element === 'spirit') {
          // Seika Onmyoji stance: right hand raised forward holding paper talisman, left hand poised for seal casting
          torsoYaw = -0.14;
          torsoPitch = -0.04;
          rShX = 1.02 + Math.cos(t * 1.4) * 0.04;
          rShZ = 0.16;
          rElbX = 0.58;
          lShX = 0.78 + Math.sin(t * 1.4) * 0.04;
          lShZ = -0.24;
          lElbX = 1.18;
        } else if (this.element === 'water') {
          // Ice Mage stance: poised holding Trượng Phép Hàn Băng cleanly forward-upward clear of gown & cape sleeves
          torsoYaw = -0.14;
          torsoPitch = -0.04;
          rShX = 0.44 + Math.cos(t * 1.4) * 0.035;
          rShZ = 0.28;
          rElbX = 0.68;
          lShX = 0.24 + Math.sin(t * 1.4) * 0.04;
          lShZ = -0.24;
          lElbX = 0.42;
        } else if (this.element === 'hydro') {
          // Aristocratic Hydro stance: right hand gracefully angled outward holding scepter-rapier, left hand lifted gently
          torsoYaw = -0.16;
          torsoPitch = -0.04;
          rShX = 0.28 + Math.cos(t * 1.3) * 0.035;
          rShZ = 0.34;
          rElbX = 0.24;
          lShX = 0.68 + Math.sin(t * 1.3) * 0.04;
          lShZ = -0.32;
          lElbX = 0.52;
        } else if (this.element === 'void') {
          // Gojo Satoru idle: Tướng đứng ngầu đút 2 tay vào túi quần
          torsoYaw = -0.1;
          torsoPitch = 0.02;
          lShX = -0.22 + Math.sin(t * 1.4) * 0.015;
          lShZ = 0.14;
          lElbX = 0.74;
          rShX = -0.22 + Math.cos(t * 1.4) * 0.015;
          rShZ = -0.14;
          rElbX = 0.74;
          lHipX = 0.05;
          rHipX = -0.07;
        } else {
          lShX = 0.14 + Math.sin(t * 1.4) * 0.04;
          lElbX = 0.34;
          rShX = 0.24 + Math.cos(t * 1.4) * 0.04;
          rElbX = 0.56;
        }
        break;
      }
      case 'move': {
        if (this.element === 'void') {
          // Gojo Satoru: Chạy dáng anime lao tới dứt khoát, tay gập đánh mạnh
          this.moveCycle += dt * (horizSpeed * 1.65);
          const s = Math.sin(this.moveCycle);
          bodyY = Math.abs(Math.cos(this.moveCycle)) * 0.085;
          bodyPitch = -0.11;
          torsoPitch = -0.34;
          torsoYaw = s * 0.24;
          lHipX = s * 0.96;
          rHipX = -s * 0.96;
          lShX = -s * 0.92 + 0.14;
          lShZ = -0.22;
          lElbX = 1.08 + Math.max(0, -s) * 0.36;
          rShX = s * 0.92 + 0.14;
          rShZ = 0.22;
          rElbX = 1.08 + Math.max(0, s) * 0.36;
        } else {
          this.moveCycle += dt * (horizSpeed * 1.45);
          const s = Math.sin(this.moveCycle);
          bodyY = Math.abs(Math.cos(this.moveCycle)) * 0.06;
          torsoPitch = -0.18;
          lHipX = s * 0.72;
          rHipX = -s * 0.72;
          lShX = -s * 0.65;
          lElbX = 0.42 + Math.max(0, s) * 0.28;
          rShX = s * 0.45 + 0.18;
          rElbX = 0.52 + Math.max(0, -s) * 0.26;
        }
        break;
      }
      case 'jump': {
        // Uniform first-jump pose for all 5 characters: both arms extended horizontally sideways, one leg raised/tucked up
        bodyY = 0.06;
        torsoPitch = -0.08;
        lShX = 0.08;
        lShZ = -1.48;
        lElbX = 0.14;
        rShX = 0.08;
        rShZ = 1.48;
        rElbX = 0.14;
        lHipX = -0.24;
        rHipX = 1.38;
        break;
      }
      case 'skate': {
        this.moveCycle += dt * 10;
        const s = Math.sin(this.moveCycle);
        bodyY = -0.18;
        torsoPitch = -0.42;
        lHipX = 0.35 + s * 0.32;
        rHipX = -0.25 - s * 0.32;
        lShX = -0.68;
        lShZ = -0.35;
        lElbX = 0.36;
        rShX = -0.52;
        rShZ = 0.35;
        rElbX = 0.36;
        break;
      }
      case 'fly': {
        if (this.element === 'wood' && this.woodDragonRiding) {
          // Mộc F: Stand heroically upright on top of the Wood Dragon's back facing forward (-Z)
          bodyY = 0.04 + Math.sin(t * 2.4) * 0.025;
          bodyPitch = 0;
          torsoYaw = -0.26;
          torsoPitch = -0.08;
          rShX = 0.88 + Math.cos(t * 1.8) * 0.04;
          rShZ = 0.22;
          rElbX = 0.48;
          lShX = 0.42;
          lShZ = -0.72;
          lElbX = 1.28;
          lHipX = 0.16;
          rHipX = -0.18;
        } else if (this.element === 'fire') {
          // Hỏa F: Arms angled slightly backward/downward jetting flames from palms
          bodyPitch = -0.32;
          bodyY = Math.sin(t * 2.5) * 0.08;
          lShX = -0.55;
          lShZ = -0.48;
          rShX = -0.55;
          rShZ = 0.48;
          lElbX = 0.18;
          rElbX = 0.18;
          lHipX = -0.22;
          rHipX = -0.12;
        } else if (this.element === 'spirit') {
          // Âm Dương Sư F: Đứng thẳng uy nghiêm trên trận phép xanh dương bay lơ lửng
          bodyPitch = 0;
          bodyY = 0.05 + Math.sin(t * 2.6) * 0.028;
          torsoYaw = -0.14;
          torsoPitch = -0.04;
          rShX = 0.72 + Math.sin(t * 2.2) * 0.04;
          rShZ = 0.22;
          rElbX = 0.56;
          lShX = 0.16;
          lShZ = -0.34;
          lElbX = 0.42;
          lHipX = 0.08;
          rHipX = -0.08;
        } else if (this.element === 'hydro') {
          // Furina F: Đạp Thủy Phi Hành - đứng uyển chuyển trên vòng thủy ấn & bong bóng
          bodyPitch = 0;
          bodyY = 0.06 + Math.sin(t * 2.8) * 0.032;
          torsoYaw = -0.18;
          torsoPitch = -0.03;
          rShX = 0.56 + Math.sin(t * 2.4) * 0.05;
          rShZ = 0.26;
          rElbX = 0.42;
          lShX = 0.32;
          lShZ = -0.42;
          lElbX = 0.55;
          lHipX = 0.1;
          rHipX = -0.12;
        } else if (this.element === 'void') {
          // Gojo F: Bay lơ lửng không gian bình thản
          bodyPitch = 0;
          bodyY = 0.08 + Math.sin(t * 2.4) * 0.036;
          torsoYaw = -0.12;
          torsoPitch = -0.03;
          rShX = 0.44 + Math.sin(t * 2.0) * 0.04;
          rShZ = 0.24;
          rElbX = 0.42;
          lShX = 0.28;
          lShZ = -0.26;
          lElbX = 0.48;
          lHipX = 0.14;
          rHipX = -0.18;
        } else {
          bodyPitch = -0.45;
          bodyY = Math.sin(t * 2.5) * 0.08;
          lShX = -0.45;
          lShZ = -0.65;
          rShX = -0.45;
          rShZ = 0.65;
          lElbX = 0.22;
          rElbX = 0.22;
          lHipX = -0.25;
          rHipX = -0.15;
        }
        break;
      }
      case 'block': {
        // Guard stance: cross both forearms in an X in front of chest/chin, knees braced
        bodyY = -0.07;
        torsoPitch = -0.16;
        lShX = 0.85;
        lShZ = 0.48;
        lElbX = 0.95;
        rShX = 0.95;
        rShZ = -0.48;
        rElbX = 0.95;
        lHipX = 0.22;
        rHipX = -0.18;
        break;
      }
      case 'attack': {
        const p = Math.min(1, this.animTimer / 0.26);
        const thrust = Math.sin(p * Math.PI);
        torsoYaw = -0.45 * thrust;
        torsoPitch = -0.2 * thrust;
        rShX = 1.45 * thrust + 0.3;
        rElbX = 0.18;
        lShX = -0.35 * thrust;
        lElbX = 0.35;
        break;
      }
      case 'attack_c1': {
        const p = Math.min(1, this.animTimer / 0.24);
        if (
          this.element === 'fire' ||
          this.element === 'earth' ||
          this.element === 'lightning' ||
          this.element === 'wood' ||
          this.element === 'void'
        ) {
          // Click 1: Đấm từ trên xuống, bên phải xuống trái bằng tay phải
          rShX = THREE.MathUtils.lerp(2.45, 0.85, p);
          rShZ = THREE.MathUtils.lerp(0.62, -0.78, p);
          rElbX = 0.22;
          lShX = -0.35;
          lShZ = -0.28;
          lElbX = 0.45;
          torsoYaw = THREE.MathUtils.lerp(-0.38, 0.48, p);
          torsoPitch = -0.22;
          torsoRoll = THREE.MathUtils.lerp(-0.14, 0.16, p);
        } else if (this.element === 'water') {
          // Click 1: Dùng trượng băng đâm thẳng về phía trước
          const thrust = Math.sin(p * Math.PI);
          torsoYaw = -0.42 * thrust;
          torsoPitch = -0.24 * thrust;
          rShX = 0.32 + 1.44 * thrust;
          rShZ = 0.05;
          rElbX = 0.12;
          lShX = -0.35 * thrust;
          lElbX = 0.35;
        } else if (this.element === 'hydro') {
          // Hydro Click 1: Chém ngang sóng nước xanh lam từ phải sang trái
          rShX = 1.48;
          rShZ = THREE.MathUtils.lerp(1.05, -0.92, p);
          rElbX = 0.18;
          lShX = -0.32;
          lShZ = -0.26;
          lElbX = 0.42;
          torsoYaw = THREE.MathUtils.lerp(-0.48, 0.52, p);
          torsoPitch = -0.16;
        } else if (this.element === 'wind') {
          // Wind Click 1: Aim bow straight forward & draw bowstring
          lShX = 1.5;
          lShZ = 0.06;
          lElbX = 0.08;
          rShX = 1.45;
          rShZ = -0.32;
          rElbX = THREE.MathUtils.lerp(0.95, 0.45, p);
          torsoYaw = 0.42;
          torsoPitch = -0.08;
        } else if (this.element === 'spirit') {
          // Âm Dương Sư Đòn 1: Vung tay phải ném 1 lá bùa thẳng về trước
          const flick = Math.sin(Math.min(1, p * 1.25) * Math.PI * 0.5);
          rShX = THREE.MathUtils.lerp(2.05, 1.38, flick);
          rShZ = THREE.MathUtils.lerp(0.32, -0.14, flick);
          rElbX = THREE.MathUtils.lerp(0.65, 0.1, flick);
          lShX = 0.35;
          lShZ = -0.24;
          lElbX = 0.48;
          torsoYaw = THREE.MathUtils.lerp(-0.26, 0.32, flick);
          torsoPitch = -0.12 * flick;
        } else {
          // Lightning Click 1: Fast right straight electric punch
          const thrust = Math.sin(p * Math.PI);
          torsoYaw = -0.42 * thrust;
          torsoPitch = -0.18 * thrust;
          rShX = 1.42 * thrust + 0.35;
          rElbX = 0.14;
          lShX = -0.28;
          lElbX = 0.65;
        }
        break;
      }
      case 'attack_c2': {
        const p = Math.min(1, this.animTimer / 0.24);
        if (
          this.element === 'fire' ||
          this.element === 'earth' ||
          this.element === 'lightning' ||
          this.element === 'wood' ||
          this.element === 'void'
        ) {
          // Click 2: Đấm từ dưới lên bằng tay trái qua phải
          lShX = THREE.MathUtils.lerp(0.55, 2.38, p);
          lShZ = THREE.MathUtils.lerp(-0.55, 0.72, p);
          lElbX = 0.24;
          rShX = -0.25;
          rShZ = 0.28;
          rElbX = 0.45;
          torsoYaw = THREE.MathUtils.lerp(0.42, -0.45, p);
          torsoPitch = THREE.MathUtils.lerp(-0.18, 0.06, p);
          torsoRoll = THREE.MathUtils.lerp(0.15, -0.15, p);
        } else if (this.element === 'water' || this.element === 'hydro') {
          // Click 2: Chém từ trên xuống bên phải qua trái
          rShX = THREE.MathUtils.lerp(2.45, 0.85, p);
          rShZ = THREE.MathUtils.lerp(0.68, -0.78, p);
          rElbX = 0.18;
          lShX = -0.35;
          lElbX = 0.35;
          torsoYaw = THREE.MathUtils.lerp(-0.45, 0.45, p);
          torsoPitch = -0.2;
        } else if (this.element === 'wind') {
          // Wind Click 2: Spin 1 full turn backward, snap facing forward & shoot 2nd arrow
          const spinT = Math.min(1, this.animTimer / 0.14);
          bodyYaw = spinT < 1 ? spinT * Math.PI * 2 : 0;
          lShX = 1.52;
          lShZ = 0.06;
          lElbX = 0.08;
          rShX = 1.44;
          rShZ = -0.34;
          rElbX = spinT < 1 ? 0.92 : 0.48;
          torsoYaw = spinT < 1 ? 0 : 0.4;
          torsoPitch = -0.1;
        } else if (this.element === 'spirit') {
          // Âm Dương Sư Đòn 2: Xoay người 360 độ ném lá bùa thứ 2 về trước
          const spinT = Math.min(1, this.animTimer / 0.14);
          bodyYaw = spinT < 1 ? spinT * Math.PI * 2 : 0;
          const throwT = spinT < 1 ? 0 : Math.min(1, (this.animTimer - 0.12) / 0.12);
          rShX = spinT < 1 ? 1.85 : THREE.MathUtils.lerp(1.95, 1.35, throwT);
          rShZ = spinT < 1 ? 0.45 : -0.18;
          rElbX = spinT < 1 ? 0.55 : 0.1;
          lShX = 0.42;
          lShZ = -0.32;
          lElbX = 0.45;
          torsoYaw = spinT < 1 ? 0 : THREE.MathUtils.lerp(-0.22, 0.34, throwT);
          torsoPitch = -0.12;
        } else {
          // Lightning Click 2: Left rising hook punch
          lShX = THREE.MathUtils.lerp(0.55, 2.15, p);
          lShZ = THREE.MathUtils.lerp(-0.55, 0.65, p);
          lElbX = 0.35;
          rShX = -0.25;
          rElbX = 0.55;
          torsoYaw = THREE.MathUtils.lerp(0.42, -0.45, p);
          torsoPitch = -0.12;
        }
        break;
      }
      case 'attack_c3': {
        const p = Math.min(1, this.animTimer / 0.24);
        if (
          this.element === 'fire' ||
          this.element === 'earth' ||
          this.element === 'lightning' ||
          this.element === 'wood' ||
          this.element === 'void'
        ) {
          // Click 3: Dùng tay phải đấm ngang qua (từ phải sang trái)
          rShX = 1.48;
          rShZ = THREE.MathUtils.lerp(1.18, -1.05, p);
          rElbX = 0.32;
          lShX = -0.3;
          lShZ = -0.32;
          lElbX = 0.45;
          torsoYaw = THREE.MathUtils.lerp(-0.55, 0.62, p);
          torsoPitch = -0.18;
        } else if (this.element === 'water' || this.element === 'hydro') {
          // Click 3: Chém từ dưới lên từ bên trái lên bên phải
          rShX = THREE.MathUtils.lerp(0.75, 2.38, p);
          rShZ = THREE.MathUtils.lerp(-0.78, 0.68, p);
          rElbX = 0.18;
          lShX = -0.35;
          lElbX = 0.35;
          torsoYaw = THREE.MathUtils.lerp(0.48, -0.45, p);
          torsoPitch = THREE.MathUtils.lerp(-0.18, 0.05, p);
        } else if (this.element === 'wind') {
          // Wind Click 3: Jump up, horizontal 360 spin mid-air, shoot 3rd arrow forward
          const spinT = Math.min(1, this.animTimer / 0.16);
          bodyYaw = spinT < 1 ? -spinT * Math.PI * 2 : 0;
          bodyPitch = spinT < 1 ? -0.34 : -0.12;
          lHipX = 0.55;
          rHipX = 0.42;
          lShX = 1.52;
          lShZ = 0.05;
          lElbX = 0.08;
          rShX = 1.45;
          rShZ = -0.32;
          rElbX = spinT < 1 ? 0.95 : 0.45;
          torsoYaw = spinT < 1 ? 0 : 0.42;
        } else if (this.element === 'spirit') {
          // Âm Dương Sư Đòn 3: Đưa tay thẳng ra phía trước phóng liên tiếp 5 lá bùa
          const reach = Math.min(1, this.animTimer / 0.08);
          rShX = THREE.MathUtils.lerp(0.85, 1.56, reach);
          rShZ = 0.04;
          rElbX = 0.08;
          lShX = 0.52;
          lShZ = -0.26;
          lElbX = 0.55;
          torsoYaw = 0.24 * reach;
          torsoPitch = -0.1 * reach;
        } else {
          // Lightning Click 3: Right cross hook punch
          rShX = 1.48;
          rShZ = THREE.MathUtils.lerp(1.12, -0.95, p);
          rElbX = 0.32;
          lShX = -0.25;
          lElbX = 0.5;
          torsoYaw = THREE.MathUtils.lerp(-0.5, 0.5, p);
          torsoPitch = -0.16;
        }
        break;
      }
      case 'attack_c4': {
        const p = Math.min(1, this.animTimer / 0.34);
        if (
          this.element === 'fire' ||
          this.element === 'lightning' ||
          this.element === 'wood' ||
          this.element === 'void'
        ) {
          // Click 4: Đấm bằng tay trái thẳng về phía trước (-10 HP)
          const snap = Math.sin(Math.min(1, p * 1.15) * Math.PI * 0.5);
          lShX = 0.35 + 1.38 * snap;
          lShZ = 0.08;
          lElbX = 0.08;
          rShX = -0.48;
          rShZ = 0.3;
          rElbX = 0.45;
          torsoYaw = 0.55 * snap;
          torsoPitch = -0.32 * snap;
        } else if (this.element === 'earth') {
          // Click 4: Đấm thẳng xuống đất làm nứt đất & bật lùi đối thủ!
          const slam = Math.min(1, p * 1.45);
          bodyY = THREE.MathUtils.lerp(0.08, -0.34, slam);
          torsoPitch = THREE.MathUtils.lerp(0.12, -0.62, slam);
          lShX = THREE.MathUtils.lerp(2.2, 0.72, slam);
          lShZ = 0.16;
          lElbX = 0.12;
          rShX = THREE.MathUtils.lerp(2.4, 0.72, slam);
          rShZ = -0.16;
          rElbX = 0.12;
          lHipX = 0.42 * slam;
          rHipX = -0.38 * slam;
        } else if (this.element === 'water') {
          // Click 4: Chém thẳng từ dưới lên (+ triệu hồi đinh ba băng trồi lên)
          rShX = THREE.MathUtils.lerp(0.35, 2.75, Math.min(1, p * 1.25));
          rShZ = 0.02;
          rElbX = 0.12;
          lShX = -0.4;
          lElbX = 0.35;
          torsoPitch = THREE.MathUtils.lerp(-0.28, 0.16, p);
        } else if (this.element === 'hydro') {
          // Hydro Click 4: Xoay người 360 độ vung tay tạo vòng bong bóng nổ nhẹ đẩy lùi
          const spinT = Math.min(1, this.animTimer / 0.22);
          bodyYaw = spinT < 1 ? spinT * Math.PI * 2 : 0;
          const flareT = Math.sin(Math.min(1, p * 1.1) * Math.PI * 0.5);
          rShX = THREE.MathUtils.lerp(1.1, 1.48, flareT);
          rShZ = THREE.MathUtils.lerp(0.18, 1.12, flareT);
          rElbX = 0.14;
          lShX = THREE.MathUtils.lerp(0.95, 1.42, flareT);
          lShZ = THREE.MathUtils.lerp(-0.18, -1.08, flareT);
          lElbX = 0.16;
          torsoYaw = -0.18 * (1 - spinT);
          torsoPitch = -0.14 * flareT;
        } else if (this.element === 'wind') {
          // Wind Click 4: Drop to ground, stow bow immediately & throw green Wind Trident
          const throwT = Math.min(1, this.animTimer / 0.18);
          rShX = THREE.MathUtils.lerp(2.75, 0.92, throwT);
          rShZ = 0.08;
          rElbX = THREE.MathUtils.lerp(0.35, 0.08, throwT);
          lShX = -0.35;
          lElbX = 0.35;
          torsoYaw = THREE.MathUtils.lerp(-0.45, 0.48, throwT);
          torsoPitch = -0.26 * throwT;
        } else if (this.element === 'spirit') {
          // Âm Dương Sư Đòn 4: Đẩy hai tay về trước đặt lá phù lớn và kích nổ luồng gió đánh lui
          const placeT = Math.min(1, this.animTimer / 0.12);
          const blastT = this.animTimer > 0.12 ? Math.min(1, (this.animTimer - 0.12) / 0.18) : 0;
          rShX = THREE.MathUtils.lerp(1.15, 1.58, placeT) + blastT * 0.18;
          rShZ = THREE.MathUtils.lerp(0.08, 0.32, blastT);
          rElbX = 0.12;
          lShX = THREE.MathUtils.lerp(1.05, 1.54, placeT) + blastT * 0.18;
          lShZ = THREE.MathUtils.lerp(-0.08, -0.32, blastT);
          lElbX = 0.12;
          torsoPitch = THREE.MathUtils.lerp(-0.14, 0.08, blastT);
        } else {
          // Lightning Click 4: Explosive thunderbolt straight punch
          const snap = Math.sin(Math.min(1, p * 1.15) * Math.PI * 0.5);
          rShX = 1.65 * snap;
          rElbX = 0.1;
          lShX = -0.35;
          lElbX = 0.55;
          torsoYaw = -0.48 * snap;
          torsoPitch = -0.3 * snap;
        }
        break;
      }
      case 'charge_hand': {
        const p = Math.min(1, this.animTimer / 0.3);
        bodyY = -0.08 * p;
        torsoPitch = -0.14 * p;
        torsoYaw = -0.24 * p;
        rShX = THREE.MathUtils.lerp(0.65, 1.35, p);
        rShZ = 0.18;
        rElbX = 0.38;
        lShX = THREE.MathUtils.lerp(0.55, 1.22, p);
        lShZ = -0.18;
        lElbX = 0.42;
        break;
      }
      case 'charge_wrist': {
        const p = Math.min(1, this.animTimer / 0.3);
        bodyY = -0.14 * p;
        torsoPitch = -0.18 * p;
        lShX = THREE.MathUtils.lerp(0.4, 0.85, p);
        lShZ = -0.22;
        lElbX = 0.68;
        rShX = THREE.MathUtils.lerp(0.4, 0.9, p);
        rShZ = 0.22;
        rElbX = 0.68;
        lHipX = 0.25 * p;
        rHipX = -0.2 * p;
        break;
      }
      case 'wind_two_hands_sky': {
        // Wind C: Both hands raised high to the sky forming the green Wind Spear
        torsoPitch = 0.16;
        lShX = 2.95;
        lShZ = 0.18;
        lElbX = 0.08;
        rShX = 2.95;
        rShZ = -0.18;
        rElbX = 0.08;
        break;
      }
      case 'wind_one_hand_sky': {
        // Wind B: One hand raised to sky summoning small white tornado on palm
        torsoPitch = 0.12;
        rShX = 2.98;
        rShZ = 0.06;
        rElbX = 0.06;
        lShX = 0.28;
        lShZ = -0.25;
        lElbX = 0.35;
        break;
      }
      case 'wind_b_control': {
        // Wind B Hold: Telekinetically steering the giant tornado with extended guiding hand while rooted
        const sway = Math.sin(t * 2.8) * 0.06;
        bodyY = -0.04;
        torsoPitch = -0.14;
        torsoYaw = -0.18 + sway;
        rShX = 1.62 + sway;
        rShZ = 0.08;
        rElbX = 0.1;
        lShX = 0.38;
        lShZ = -0.45;
        lElbX = 0.45;
        lHipX = 0.18;
        rHipX = -0.18;
        break;
      }
      case 'earth_z_charge': {
        // Earth Z: Spread both arms wide horizontally, crouching while ground cracks behind both sides
        bodyY = -0.14;
        torsoPitch = -0.15;
        lShX = 0.12;
        lShZ = -1.52;
        lElbX = 0.08;
        rShX = 0.12;
        rShZ = 1.52;
        rElbX = 0.08;
        lHipX = 0.25;
        rHipX = -0.22;
        break;
      }
      case 'earth_c_kick': {
        // Earth C: Lean backward winding up leg, then snap kick hovering boulder forward
        const p = Math.min(1, this.animTimer / 0.44);
        if (p < 0.45) {
          const wind = p / 0.45;
          bodyY = -0.06;
          bodyPitch = THREE.MathUtils.lerp(0, 0.18, wind);
          torsoPitch = THREE.MathUtils.lerp(0, 0.46, wind);
          rHipX = THREE.MathUtils.lerp(-0.1, -0.62, wind);
          lShZ = -0.82;
          rShZ = 0.82;
          lShX = -0.25;
          rShX = -0.25;
          lElbX = 0.32;
          rElbX = 0.32;
        } else {
          const kickT = Math.min(1, (p - 0.45) / 0.35);
          const snap = Math.sin(kickT * Math.PI * 0.5);
          bodyY = 0.02;
          bodyPitch = 0.14;
          torsoPitch = 0.4;
          rHipX = THREE.MathUtils.lerp(-0.62, 1.66, snap);
          lHipX = -0.18;
          lShZ = -0.92;
          rShZ = 0.92;
          lShX = -0.35;
          rShX = -0.35;
          lElbX = 0.36;
          rElbX = 0.36;
        }
        break;
      }
      case 'earth_v_grab': {
        // Earth V: Lift arm sharply then clench & pull victim down with stone palm
        const p = Math.min(1, this.animTimer / 0.9);
        if (p < 0.48) {
          rShX = THREE.MathUtils.lerp(0.8, 2.45, p / 0.48);
          rElbX = 0.24;
          lElbX = 0.35;
          torsoPitch = -0.1;
        } else {
          const pullT = (p - 0.48) / 0.52;
          bodyY = THREE.MathUtils.lerp(0, -0.22, pullT);
          torsoPitch = THREE.MathUtils.lerp(-0.1, -0.45, pullT);
          rShX = THREE.MathUtils.lerp(2.45, 0.58, pullT);
          rElbX = 0.42;
          lShX = THREE.MathUtils.lerp(0.5, 0.95, pullT);
          lElbX = 0.42;
          lHipX = 0.35 * pullT;
          rHipX = -0.25 * pullT;
        }
        break;
      }
      case 'earth_b_slam': {
        // Earth B: Raise both hands then slam palms flat on the floor to crush with 2 stone fans
        const p = Math.min(1, this.animTimer / 0.55);
        if (p < 0.35) {
          const up = p / 0.35;
          lShX = THREE.MathUtils.lerp(0.4, 2.55, up);
          rShX = THREE.MathUtils.lerp(0.4, 2.55, up);
          lShZ = -0.35;
          rShZ = 0.35;
          lElbX = 0.16;
          rElbX = 0.16;
          torsoPitch = 0.14 * up;
        } else {
          const slam = (p - 0.35) / 0.65;
          bodyY = THREE.MathUtils.lerp(0, -0.36, slam);
          torsoPitch = THREE.MathUtils.lerp(0.14, -0.58, slam);
          lShX = THREE.MathUtils.lerp(2.55, 0.68, slam);
          rShX = THREE.MathUtils.lerp(2.55, 0.68, slam);
          lShZ = -0.45;
          rShZ = 0.45;
          lElbX = 0.18;
          rElbX = 0.18;
          lHipX = 0.5 * slam;
          rHipX = -0.4 * slam;
        }
        break;
      }
      case 'earth_f_rise': {
        // Earth F Stage 1: Vault high off rising stone pillar
        bodyY = 0.04;
        torsoPitch = -0.14;
        rShX = 2.45;
        rElbX = 0.16;
        lShX = 0.88;
        lElbX = 0.32;
        lShZ = -0.48;
        rShZ = 0.38;
        lHipX = 0.78;
        rHipX = -0.25;
        break;
      }
      case 'earth_f_dive': {
        // Earth F Stage 2: Clasp both oversized brown-rock gauntlet fists together & slam straight down!
        bodyPitch = -0.38;
        torsoPitch = -0.45;
        lShX = 1.48;
        lShZ = 0.34;
        lElbX = 0.16;
        rShX = 1.48;
        rShZ = -0.34;
        rElbX = 0.16;
        lHipX = -0.22;
        rHipX = -0.14;
        break;
      }
      case 'wood_clap_seal': {
        // Wood hand seal: clasped hands in front of chest
        torsoYaw = 0;
        torsoPitch = -0.1;
        lShX = 1.25;
        lShZ = -0.65;
        lElbX = 1.45;
        rShX = 1.25;
        rShZ = 0.65;
        rElbX = 1.45;
        break;
      }
      case 'wood_dragon_summon': {
        // Wood V: Right hand thrust forward summoning wood dragon
        torsoYaw = -0.3;
        torsoPitch = -0.15;
        rShX = 1.75;
        rShZ = 0.12;
        rElbX = 0.22;
        lShX = 0.55;
        lShZ = -0.45;
        lElbX = 0.85;
        break;
      }
      case 'wood_buddha_ult': {
        // Wood B: Sage prayer hands raised high summoning Thousand-Hands Buddha
        torsoPitch = -0.22;
        lShX = 2.25;
        lShZ = -0.35;
        lElbX = 0.35;
        rShX = 2.25;
        rShZ = 0.35;
        rElbX = 0.35;
        break;
      }
      case 'spirit_oni_summon': {
        // Spirit V+C: Exorcist Seika thrusts right seal-hand forward while left draws back to open Oni gate
        torsoYaw = -0.24;
        torsoPitch = -0.1;
        rShX = 1.68;
        rShZ = 0.1;
        rElbX = 0.18;
        lShX = 0.72;
        lShZ = -0.52;
        lElbX = 1.05;
        lHipX = 0.25;
        rHipX = -0.22;
        break;
      }
      case 'void_z_kick': {
        // Gojo Z Phase 1: Nhảy lên không trung đá xoay 360° Taekwondo
        const p = Math.min(1, this.animTimer / 0.4);
        const kickArc = Math.sin(p * Math.PI);
        bodyYaw = p * Math.PI * 2;
        bodyY = kickArc * 0.95;
        torsoPitch = 0.42 * kickArc;
        torsoRoll = -0.38 * kickArc;
        rHipX = kickArc * 1.88;
        lHipX = -0.45 * kickArc;
        lShX = 0.85 * kickArc + 0.25 * (1 - kickArc);
        lShZ = -1.05 * kickArc - 0.25 * (1 - kickArc);
        lElbX = 0.92;
        rShX = -0.32 * kickArc;
        rShZ = 0.92 * kickArc + 0.25 * (1 - kickArc);
        rElbX = 0.62;
        break;
      }
      case 'void_z_barrage': {
        // Gojo Z Phase 2: Đấm liên hoàn siêu nhanh hai tay khi giữ đối phương
        const punchWave = Math.sin(this.animTimer * 40);
        const rExt = Math.max(0, punchWave);
        const lExt = Math.max(0, -punchWave);
        bodyY = -0.05;
        torsoPitch = -0.16;
        torsoYaw = punchWave * 0.44;
        rShX = 0.85 + rExt * 0.85;
        rShZ = 0.12;
        rElbX = 0.9 - rExt * 0.76;
        lShX = 0.85 + lExt * 0.85;
        lShZ = -0.12;
        lElbX = 0.9 - lExt * 0.76;
        lHipX = 0.24;
        rHipX = -0.22;
        break;
      }
      case 'void_v_charge': {
        // Gojo V (Hách): Đứng thẳng giơ tay trước mặt/cổ áo tụ quả cầu đỏ rực trong 0.5s
        const p = Math.min(1, this.animTimer / 0.5);
        const pulse = Math.sin(t * 16) * 0.022 * p;
        bodyY = -0.02;
        torsoPitch = 0.02;
        torsoYaw = -0.14;
        rShX = 1.02 + pulse;
        rShZ = -0.18;
        rElbX = 1.12;
        lShX = -0.2;
        lShZ = 0.12;
        lElbX = 0.68;
        lHipX = 0.06;
        rHipX = -0.08;
        break;
      }
      case 'void_v_release': {
        // Gojo V / X: Đưa tay ngang hất xuống phía dưới
        const p = Math.min(1, this.animTimer / 0.46);
        const horizPhase = Math.min(1, p / 0.38);
        const downPhase = p <= 0.38 ? 0 : (p - 0.38) / 0.62;
        const downEase = 1 - Math.pow(1 - downPhase, 2);
        bodyY = -0.04 * (1 - downPhase);
        torsoPitch = THREE.MathUtils.lerp(-0.1, 0.03, p);
        torsoYaw = THREE.MathUtils.lerp(-0.18, 0.28, horizPhase);
        rShX = p <= 0.38 ? THREE.MathUtils.lerp(1.28, 0.42, horizPhase) : THREE.MathUtils.lerp(0.42, -0.08, downEase);
        rShZ = p <= 0.38 ? THREE.MathUtils.lerp(0.08, 1.38, horizPhase) : THREE.MathUtils.lerp(1.38, 0.42, downEase);
        rElbX = p <= 0.38 ? THREE.MathUtils.lerp(0.45, 0.12, horizPhase) : THREE.MathUtils.lerp(0.12, 0.16, downEase);
        lShX = -0.2;
        lShZ = 0.12;
        lElbX = 0.68;
        lHipX = 0.08;
        rHipX = -0.08;
        break;
      }
      case 'void_b_merge': {
        // Gojo B (Hư Thức · Tử): Hai tay đưa ra trước, từ từ chập Thương & Hách lại thành Tử
        const p = Math.min(1, this.animTimer / 0.95);
        const mergeEase = Math.pow(p, 1.25);
        bodyY = -0.03;
        torsoPitch = -0.06;
        torsoYaw = 0;
        lShX = 1.44;
        rShX = 1.44;
        lShZ = THREE.MathUtils.lerp(-0.68, -0.08, mergeEase);
        rShZ = THREE.MathUtils.lerp(0.68, 0.08, mergeEase);
        lElbX = 0.24;
        rElbX = 0.24;
        lHipX = 0.1;
        rHipX = -0.1;
        break;
      }
      case 'void_f_blink': {
        // Gojo F (Thuấn Bộ Phá Không): Tư thế xuất hiện sau khi xuyên kính không gian
        const p = Math.min(1, this.animTimer / 0.22);
        const snap = 1 - Math.pow(p, 2);
        bodyY = -0.06 * snap;
        bodyPitch = -0.14 * snap;
        torsoPitch = -0.18 * snap;
        torsoYaw = -0.26 * snap;
        rShX = 0.95 * snap;
        rShZ = 0.24;
        rElbX = 0.42;
        lShX = -0.22;
        lShZ = -0.12;
        lElbX = 0.65;
        lHipX = 0.24 * snap;
        rHipX = -0.2 * snap;
        break;
      }
      case 'void_cf_charge': {
        // Gojo C+F Phase 1: Đưa tay phải lên trước ngực tụ hạt xanh & dải chú lực hắc ám thành Thương lớn
        const p = Math.min(1, this.animTimer / 0.54);
        const pulse = Math.sin(t * 14) * 0.03 * p;
        bodyY = -0.04;
        torsoPitch = -0.06;
        torsoYaw = -0.22;
        rShX = 1.24 + pulse;
        rShZ = -0.22;
        rElbX = 1.02;
        lShX = 0.42;
        lShZ = -0.34;
        lElbX = 0.72;
        lHipX = 0.14;
        rHipX = -0.14;
        break;
      }
      case 'void_cf_sweep': {
        // Gojo C+F Phase 2: Đưa tay cầm quả cầu Thương lớn quét tròn 360° quanh người
        const p = Math.min(1, this.animTimer / 1.08);
        bodyYaw = p * Math.PI * 2;
        bodyY = -0.05;
        torsoPitch = -0.1;
        torsoYaw = -0.14;
        rShX = 1.48;
        rShZ = 0.28;
        rElbX = 0.12;
        lShX = -0.28;
        lShZ = -0.42;
        lElbX = 0.54;
        lHipX = 0.2;
        rHipX = -0.2;
        break;
      }
      case 'void_cx_charge': {
        // Gojo C+X: Đưa tay phải lên tụ quả cầu Thương xanh trước khi phóng điều khiển hướng
        const p = Math.min(1, this.animTimer / 0.42);
        const pulse = Math.sin(t * 15) * 0.025 * p;
        bodyY = -0.03;
        torsoPitch = -0.05;
        torsoYaw = -0.18;
        rShX = 1.42 + pulse;
        rShZ = 0.08;
        rElbX = 0.28;
        lShX = -0.2;
        lShZ = 0.12;
        lElbX = 0.68;
        lHipX = 0.12;
        rHipX = -0.12;
        break;
      }
      case 'void_vf_flip': {
        // Gojo V+F: Ngay lập tức dịch chuyển ra sau lưng và treo ngược người 180 độ đối mặt lưng đối thủ
        bodyPitch = Math.PI;
        bodyY = 1.95;
        torsoPitch = -0.15;
        torsoYaw = -0.22;
        rShX = 1.35;
        rShZ = 0.28;
        rElbX = 0.22;
        lShX = 0.42;
        lShZ = -0.52;
        lElbX = 0.75;
        lHipX = -0.15;
        rHipX = 0.15;
        break;
      }
      case 'void_vx_cast': {
        // Gojo V+X: Đưa tay phải thẳng về phía trước bắn tia Hách đỏ
        bodyY = 0.0;
        torsoPitch = -0.08;
        torsoYaw = -0.12;
        rShX = 1.55;
        rShZ = 0.05;
        rElbX = 0.12;
        lShX = -0.32;
        lShZ = 0.22;
        lElbX = 0.65;
        lHipX = 0.12;
        rHipX = -0.12;
        break;
      }
      case 'void_xf_flight': {
        // Gojo X+F: Bay lơ lửng trên không
        bodyY = 1.65;
        torsoPitch = 0.12;
        rShX = 0.85;
        rShZ = 0.42;
        rElbX = 0.65;
        lShX = 0.85;
        lShZ = -0.42;
        lElbX = 0.65;
        lHipX = -0.25;
        rHipX = -0.25;
        break;
      }
      case 'void_domain_pose': {
        // Gojo X+C+V+B: Đưa tay phải lên trước mặt bắt ấn Vô Lượng Không Xứ
        bodyY = 0.0;
        torsoPitch = -0.04;
        torsoYaw = 0.08;
        rShX = 1.48;
        rShZ = -0.24;
        rElbX = 1.42;
        lShX = -0.14;
        lShZ = -0.18;
        lElbX = 0.35;
        lHipX = 0.1;
        rHipX = -0.1;
        break;
      }
      case 'void_cvbf_cast': {
        // Gojo C+V+B+F: Đưa 2 tay ngang 2 bên tụ Thương và Hách hợp thể thành Tử
        bodyY = 0.2;
        torsoPitch = -0.15;
        rShX = 1.35;
        rShZ = 0.85;
        rElbX = 0.35;
        lShX = 1.35;
        lShZ = -0.85;
        lElbX = 0.35;
        lHipX = -0.15;
        rHipX = -0.15;
        break;
      }
      case 'void_zc_combo': {
        // Gojo Z+C: 1) Vung tay ngang hút lại -> 2) Lên gối -> 3) Xoay người đá văng -> 4) Đưa tay ra tụ mảnh đá thành cầu rồi nổ
        if (this.animTimer < 0.3) {
          const p = Math.min(1, this.animTimer / 0.3);
          const sweep = 1 - Math.pow(1 - p, 2);
          bodyY = -0.05;
          torsoPitch = -0.14;
          torsoYaw = THREE.MathUtils.lerp(-0.62, 0.54, sweep);
          rShX = 1.48;
          rShZ = THREE.MathUtils.lerp(1.42, -1.12, sweep);
          rElbX = 0.14;
          lShX = -0.26;
          lShZ = -0.32;
          lElbX = 0.52;
          lHipX = 0.18;
          rHipX = -0.18;
        } else if (this.animTimer < 0.56) {
          const p = Math.min(1, (this.animTimer - 0.3) / 0.26);
          const snap = Math.sin(p * Math.PI);
          bodyY = snap * 0.18;
          torsoPitch = -0.24 * snap;
          torsoYaw = THREE.MathUtils.lerp(0.54, -0.18, p);
          rHipX = snap * 1.98;
          lHipX = -0.24 * snap;
          rShX = 1.02;
          rShZ = 0.16;
          rElbX = 1.15;
          lShX = 1.02;
          lShZ = -0.16;
          lElbX = 1.15;
        } else if (this.animTimer < 0.88) {
          const p = Math.min(1, (this.animTimer - 0.56) / 0.32);
          const spinEase = 1 - Math.pow(1 - p, 1.35);
          const kickArc = Math.sin(p * Math.PI);
          bodyYaw = spinEase * Math.PI * 2;
          bodyY = kickArc * 0.34;
          torsoPitch = 0.28 * kickArc;
          torsoRoll = -0.32 * kickArc;
          rHipX = kickArc * 1.9;
          lHipX = -0.34 * kickArc;
          rShX = -0.24 * kickArc;
          rShZ = 0.92 * kickArc + 0.18;
          rElbX = 0.5;
          lShX = 0.78 * kickArc + 0.2;
          lShZ = -0.95 * kickArc - 0.18;
          lElbX = 0.72;
        } else {
          const t4 = this.animTimer - 0.88;
          const raise = Math.min(1, t4 / 0.14);
          const clench =
            t4 >= 0.74 ? Math.sin(Math.min(1, (t4 - 0.74) / 0.2) * Math.PI) : 0;
          bodyY = -0.02 + clench * 0.04;
          torsoPitch = -0.08 - clench * 0.12;
          torsoYaw = -0.18;
          rShX = THREE.MathUtils.lerp(0.65, 1.54, raise) - clench * 0.18;
          rShZ = 0.04 - clench * 0.22;
          rElbX = THREE.MathUtils.lerp(0.45, 0.08, raise) + clench * 0.72;
          lShX = -0.22;
          lShZ = -0.24;
          lElbX = 0.45;
          lHipX = 0.14;
          rHipX = -0.14;
        }
        break;
      }
      case 'wood_golem_ride': {
        // Wood C+V: Caster stands poised atop Wood Human with arms crossed
        torsoPitch = -0.05;
        lShX = 1.05;
        lShZ = -0.58;
        lElbX = 1.38;
        rShX = 1.05;
        rShZ = 0.58;
        rElbX = 1.38;
        break;
      }
      case 'lightning_z_swipe': {
        // Lightning Z: Horizontal right-to-left sweeping arm slash (Image 2)
        const p = Math.min(1, this.animTimer / 0.32);
        const sweep = Math.min(1, p * 1.35);
        bodyY = -0.06;
        torsoPitch = -0.18;
        torsoYaw = THREE.MathUtils.lerp(-0.62, 0.78, sweep);
        rShX = 1.48;
        rShZ = THREE.MathUtils.lerp(1.38, -1.22, sweep);
        rElbX = 0.1;
        lShX = -0.32;
        lShZ = -0.45;
        lElbX = 0.36;
        lHipX = 0.22;
        rHipX = -0.18;
        break;
      }
      case 'lightning_c_channel': {
        // Lightning C Hold: Extend right palm forward shooting expanding cone bolts while legs run freely
        rShX = 1.54 + Math.sin(t * 6.0) * 0.04;
        rShZ = 0.12;
        rElbX = 0.12;
        lShX = -0.22;
        lShZ = -0.36;
        lElbX = 0.34;
        torsoYaw = -0.22;
        if (horizSpeed > 0.6) {
          this.moveCycle += dt * (horizSpeed * 1.45);
          const s = Math.sin(this.moveCycle);
          bodyY = Math.abs(Math.cos(this.moveCycle)) * 0.06;
          torsoPitch = -0.14;
          lHipX = s * 0.72;
          rHipX = -s * 0.72;
        } else {
          bodyY = Math.sin(t * 2.2) * 0.025;
          torsoPitch = -0.1;
        }
        break;
      }
      case 'lightning_v_channel': {
        // Lightning V Hold: Extend right arm straight forward firing golden beam through portal ring
        const pulse = Math.sin(t * 7.5) * 0.03;
        bodyY = -0.05;
        torsoPitch = -0.18;
        torsoYaw = -0.22;
        rShX = 1.56 + pulse;
        rShZ = 0.06;
        rElbX = 0.06;
        lShX = -0.35;
        lShZ = -0.34;
        lElbX = 0.38;
        lHipX = 0.24;
        rHipX = -0.2;
        break;
      }
      case 'lightning_f_dash': {
        // Lightning F: Ultra-fast forward flash sprint
        bodyPitch = -0.32;
        torsoPitch = -0.38;
        lShX = -0.68;
        lShZ = -0.32;
        lElbX = 0.22;
        rShX = -0.58;
        rShZ = 0.32;
        rElbX = 0.22;
        lHipX = 0.65;
        rHipX = -0.55;
        break;
      }
      case 'castZ': {
        const p = Math.min(1, this.animTimer / 0.28);
        const snap = Math.sin(p * Math.PI);
        torsoYaw = -0.35 * snap;
        rShX = 1.45 * snap;
        rElbX = 0.14;
        lElbX = 0.35;
        break;
      }
      case 'castZ_left': {
        const p = Math.min(1, this.animTimer / 0.28);
        const snap = Math.sin(p * Math.PI);
        torsoYaw = 0.35 * snap;
        lShX = 1.45 * snap;
        lElbX = 0.14;
        rElbX = 0.35;
        break;
      }
      case 'castX': {
        bodyY = -0.42;
        torsoPitch = -0.62;
        rShX = 1.35;
        rElbX = 0.12;
        lShX = -0.4;
        lElbX = 0.35;
        lHipX = 0.68;
        rHipX = -0.52;
        break;
      }
      case 'castC_stomp': {
        const p = Math.min(1, this.animTimer / 0.45);
        if (p < 0.45) {
          bodyY = 0.14;
          rHipX = 1.15;
          lShZ = -0.55;
          rShZ = 0.55;
          lElbX = 0.35;
          rElbX = 0.35;
        } else {
          bodyY = -0.16;
          torsoPitch = -0.28;
          rHipX = -0.15;
          lShZ = -0.7;
          rShZ = 0.7;
          lElbX = 0.35;
          rElbX = 0.35;
        }
        break;
      }
      case 'castC_spread': {
        torsoPitch = -0.12;
        lShX = 0.2;
        lShZ = -1.48;
        lElbX = 0.12;
        rShX = 0.2;
        rShZ = 1.48;
        rElbX = 0.12;
        break;
      }
      case 'castV_kneel': {
        bodyY = -0.48;
        torsoPitch = -0.72;
        rShX = 1.45;
        rElbX = 0.12;
        lShX = -0.55;
        lShZ = -0.45;
        lElbX = 0.35;
        lHipX = 0.8;
        rHipX = -0.65;
        break;
      }
      case 'castV_dragon': {
        torsoPitch = -0.25;
        lShX = 1.4;
        lElbX = 0.14;
        rShX = 1.4;
        rElbX = 0.14;
        break;
      }
      case 'castB_sky': {
        const p = Math.min(1, this.animTimer / 0.65);
        if (p < 0.68) {
          rShX = 2.95;
          rElbX = 0.08;
          lShX = 0.4;
          lShZ = -0.45;
          lElbX = 0.35;
          torsoPitch = 0.18;
        } else {
          rShX = 1.35;
          rElbX = 0.14;
          lElbX = 0.35;
          torsoPitch = -0.35;
        }
        break;
      }
      case 'hit': {
        torsoPitch = 0.35;
        lShX = -0.4;
        rShX = -0.4;
        lElbX = 0.32;
        rElbX = 0.32;
        break;
      }
      case 'stun': {
        // Dizzy swaying stun posture with drooping knees and arms
        const wobble = Math.sin(t * 5.2);
        const bob = Math.abs(Math.cos(t * 2.6));
        bodyY = -0.14 - bob * 0.06;
        torsoPitch = -0.18 + Math.sin(t * 3.8) * 0.08;
        torsoRoll = wobble * 0.24;
        torsoYaw = Math.cos(t * 2.9) * 0.22;
        lShX = 0.25 + wobble * 0.15;
        lShZ = -0.42;
        lElbX = 0.62;
        rShX = 0.25 - wobble * 0.15;
        rShZ = 0.42;
        rElbX = 0.62;
        lHipX = 0.28;
        rHipX = 0.22;
        break;
      }
      case 'hydro_bubble_struggle': {
        // Cử động tay chân dẫy chậm trong bong bóng nước
        const st = performance.now() * 0.0021;
        bodyY = Math.sin(st * 1.35) * 0.07;
        bodyPitch = Math.sin(st * 1.05) * 0.12;
        torsoPitch = -0.06 + Math.sin(st * 1.25) * 0.15;
        torsoRoll = Math.cos(st * 1.1) * 0.14;
        torsoYaw = Math.sin(st * 0.85) * 0.22;
        lShX = 1.02 + Math.sin(st * 2.05) * 0.62;
        lShZ = -0.68 - Math.cos(st * 1.65) * 0.34;
        lElbX = 0.56 + Math.sin(st * 2.3) * 0.36;
        rShX = 1.02 + Math.cos(st * 1.95) * 0.62;
        rShZ = 0.68 + Math.sin(st * 1.75) * 0.34;
        rElbX = 0.56 + Math.cos(st * 2.2) * 0.36;
        lHipX = Math.sin(st * 2.15) * 0.58;
        rHipX = -Math.sin(st * 2.15 + 0.45) * 0.58;
        break;
      }
      case 'knockback': {
        // Reeling backward with torso thrown back and arms flung out
        bodyY = -0.06;
        bodyPitch = 0.22;
        torsoPitch = 0.46;
        lShX = 0.65;
        lShZ = -0.88;
        lElbX = 0.28;
        rShX = 0.65;
        rShZ = 0.88;
        rElbX = 0.28;
        lHipX = 0.42;
        rHipX = -0.28;
        break;
      }
    }

    // Fire 2nd-jump Backflip (360° backward rotation around center of mass!)
    let bodyPosZ = 0;
    const isFireBackflip = this.jumpSpinTimer > 0 && this.element === 'fire';
    if (this.jumpSpinTimer > 0) {
      const spinProgress = 1 - this.jumpSpinTimer / 0.48;
      if (this.element === 'fire') {
        const flipAngle = spinProgress * Math.PI * 2;
        bodyPitch = flipAngle;
        bodyYaw = 0;
        bodyY = 1.0 - Math.cos(flipAngle);
        bodyPosZ = -Math.sin(flipAngle);
        lHipX = 1.08;
        rHipX = 1.08;
        lShX = 0.72;
        rShX = 0.72;
        lElbX = 0.92;
        rElbX = 0.92;
      } else {
        bodyYaw = spinProgress * Math.PI * 2;
        bodyPitch = -0.22;
        lHipX = 0.65;
        rHipX = 0.65;
        lElbX = 0.35;
        rElbX = 0.35;
      }
    }

    // Add directional hit recoil on top of current torso orientation
    torsoPitch += this.hitRecoilPitch;
    torsoRoll += this.hitRecoilRoll;

    const k = 1 - Math.exp(-18 * dt);
    if (isFireBackflip) {
      this.bodyPivot.position.y = bodyY;
      this.bodyPivot.position.z = bodyPosZ;
      this.bodyPivot.rotation.x = bodyPitch;
      this.bodyPivot.rotation.y = 0;
    } else {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, bodyY, k);
      this.bodyPivot.position.z = THREE.MathUtils.lerp(this.bodyPivot.position.z, 0, k);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, bodyPitch, k);
      this.bodyPivot.rotation.y = bodyYaw;
    }
    this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, torsoPitch, k);
    this.torsoGroup.rotation.y = THREE.MathUtils.lerp(this.torsoGroup.rotation.y, torsoYaw, k);
    this.torsoGroup.rotation.z = THREE.MathUtils.lerp(this.torsoGroup.rotation.z, torsoRoll, k);
    this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, lShX, k);
    this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, lShZ, k);
    this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, lElbX, k);
    this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, rShX, k);
    this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, rShZ, k);
    this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, rElbX, k);
    this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, lHipX, k);
    this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, rHipX, k);
  }
}
