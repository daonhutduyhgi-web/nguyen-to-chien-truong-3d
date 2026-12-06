import * as THREE from 'three';
import { FighterRig } from './FighterRig';

interface OniSharedGeoCache {
  torsoMain: THREE.BufferGeometry;
  pectoral: THREE.BufferGeometry;
  abBlock: THREE.BufferGeometry;
  crossArm: THREE.BufferGeometry;
  shoulderHump: THREE.BufferGeometry;
  ropeTorus: THREE.BufferGeometry;
  loincloth: THREE.BufferGeometry;
  stripeBand: THREE.BufferGeometry;
  headSphere: THREE.BufferGeometry;
  browRidge: THREE.BufferGeometry;
  browBump: THREE.BufferGeometry;
  jawBox: THREE.BufferGeometry;
  hornCone: THREE.BufferGeometry;
  hornTip: THREE.BufferGeometry;
  eyeSphere: THREE.BufferGeometry;
  irisSphere: THREE.BufferGeometry;
  tuskCone: THREE.BufferGeometry;
  beardTuft: THREE.BufferGeometry;
  earlobe: THREE.BufferGeometry;
  earRing: THREE.BufferGeometry;
  maneBlock: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  foreArm: THREE.BufferGeometry;
  furCuff: THREE.BufferGeometry;
  fist: THREE.BufferGeometry;
  claw: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  calf: THREE.BufferGeometry;
  foot: THREE.BufferGeometry;
  clubHandle: THREE.BufferGeometry;
  clubShaft: THREE.BufferGeometry;
  clubSpike: THREE.BufferGeometry;
  hpBg: THREE.BufferGeometry;
  hpFill: THREE.BufferGeometry;
}

let _oniGeoCache: OniSharedGeoCache | null = null;
function getOniGeo(): OniSharedGeoCache {
  if (_oniGeoCache) return _oniGeoCache;
  _oniGeoCache = {
    torsoMain: new THREE.CylinderGeometry(0.58, 0.44, 0.96, 10),
    pectoral: new THREE.BoxGeometry(0.42, 0.28, 0.24),
    abBlock: new THREE.BoxGeometry(0.22, 0.14, 0.16),
    crossArm: new THREE.BoxGeometry(0.085, 0.42, 0.05),
    shoulderHump: new THREE.SphereGeometry(0.32, 10, 8),
    ropeTorus: new THREE.TorusGeometry(0.49, 0.105, 8, 18),
    loincloth: new THREE.CylinderGeometry(0.48, 0.56, 0.48, 10),
    stripeBand: new THREE.BoxGeometry(0.98, 0.08, 0.72),
    headSphere: new THREE.SphereGeometry(0.31, 12, 10),
    browRidge: new THREE.BoxGeometry(0.5, 0.1, 0.2),
    browBump: new THREE.SphereGeometry(0.042, 6, 5),
    jawBox: new THREE.BoxGeometry(0.36, 0.18, 0.28),
    hornCone: new THREE.ConeGeometry(0.082, 0.44, 8),
    hornTip: new THREE.ConeGeometry(0.048, 0.26, 7),
    eyeSphere: new THREE.SphereGeometry(0.058, 8, 6),
    irisSphere: new THREE.SphereGeometry(0.028, 6, 5),
    tuskCone: new THREE.ConeGeometry(0.036, 0.16, 6),
    beardTuft: new THREE.ConeGeometry(0.14, 0.22, 7),
    earlobe: new THREE.CylinderGeometry(0.045, 0.068, 0.54, 7),
    earRing: new THREE.TorusGeometry(0.082, 0.022, 6, 12),
    maneBlock: new THREE.ConeGeometry(0.24, 0.48, 7),
    upperArm: new THREE.CylinderGeometry(0.165, 0.145, 0.58, 8),
    foreArm: new THREE.CylinderGeometry(0.145, 0.135, 0.56, 8),
    furCuff: new THREE.ConeGeometry(0.19, 0.34, 7),
    fist: new THREE.BoxGeometry(0.24, 0.24, 0.24),
    claw: new THREE.ConeGeometry(0.026, 0.14, 5),
    thigh: new THREE.CylinderGeometry(0.22, 0.175, 0.62, 8),
    calf: new THREE.CylinderGeometry(0.175, 0.135, 0.58, 8),
    foot: new THREE.BoxGeometry(0.24, 0.15, 0.38),
    clubHandle: new THREE.CylinderGeometry(0.072, 0.08, 0.55, 8),
    clubShaft: new THREE.CylinderGeometry(0.165, 0.115, 1.55, 9),
    clubSpike: new THREE.ConeGeometry(0.055, 0.16, 5),
    hpBg: new THREE.PlaneGeometry(1.36, 0.16),
    hpFill: new THREE.PlaneGeometry(1.28, 0.1),
  };
  return _oniGeoCache;
}

let _oniHpBgTexture: THREE.CanvasTexture | null = null;
function getOniHpBgTexture(): THREE.CanvasTexture {
  if (_oniHpBgTexture) return _oniHpBgTexture;
  const w = 160;
  const h = 24;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(15, 10, 14, 0.9)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (const frac of [0.25, 0.5, 0.75]) {
    ctx.fillRect(Math.round(w * frac) - 1, 3, 2, h - 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _oniHpBgTexture = tex;
  return tex;
}

export type OniAttackAnimKind = 'none' | 'kanabo' | 'flurry' | 'slam';

/**
 * Autonomous Four-Armed Red Oni Shikigami summoned by Spirit V+C ("Triệu Mệnh: Quỷ Vương Tứ Tí").
 * Extends FighterRig so enemies can target, block, knock back, and damage it cleanly.
 */
export class SpiritOniRig extends FighterRig {
  public readonly ownerId: string;
  public attackCooldown = 0.35;
  public slamCooldown = 2.4;
  public leapCooldown = 3.2;
  public aggroTargetId: string | null = null;
  public aggroTimer = 0;
  public nextMeleeToggle = false;
  public lifetimeRemaining = 10.0;
  public readonly maxLifetime = 10.0;
  public defeatElapsed = 0;
  public emergeElapsed = 0;

  private oniRoot = new THREE.Group();
  private torsoPivot = new THREE.Group();
  private headGroup = new THREE.Group();

  // Four arms: Front Left (holds Kanabo), Front Right, Back Left, Back Right
  private frontLeftArmPivot = new THREE.Group();
  private frontLeftForePivot = new THREE.Group();
  private frontRightArmPivot = new THREE.Group();
  private frontRightForePivot = new THREE.Group();
  private backLeftArmPivot = new THREE.Group();
  private backLeftForePivot = new THREE.Group();
  private backRightArmPivot = new THREE.Group();
  private backRightForePivot = new THREE.Group();

  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();

  private overheadHpGroup = new THREE.Group();
  private overheadHpFill!: THREE.Mesh;
  private overheadHpMat!: THREE.MeshBasicMaterial;
  private overheadTimeFill!: THREE.Mesh;

  private animElapsed = 0;
  private attackAnimKind: OniAttackAnimKind = 'none';
  private attackAnimTimer = 0;
  private attackAnimDuration = 0.45;

  constructor(id: string, ownerId: string, isSoftwareGl = false) {
    super(id, 'Quỷ Vương Tứ Tí', 'spirit', false, isSoftwareGl, true);
    this.ownerId = ownerId;
    this.isTemporarySummon = true;
    this.passiveRegenEnabled = false;

    this.maxHp = 100;
    this.hp = 100;
    this.radius = 0.78;
    this.height = 2.75;
    this.stunHaloHeightOffset = 3.15;

    this.buildVisualRig();
  }

  public triggerOniAttackAnim(kind: OniAttackAnimKind, duration: number) {
    this.attackAnimKind = kind;
    this.attackAnimDuration = Math.max(0.15, duration);
    this.attackAnimTimer = this.attackAnimDuration;
    this.triggerAnim('attack_c1', duration, 'left');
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
    let spd = 8.4;
    if (this.slowRemaining > 0) spd *= 1 - this.slowFactor;
    return spd;
  }

  public override applyDamage(
    amount: number,
    sourceId: string,
    isHeavy = false,
    hitWorldDir?: THREE.Vector3
  ): number {
    if (sourceId && sourceId !== this.fighterId && sourceId !== this.ownerId) {
      this.aggroTargetId = sourceId;
      this.aggroTimer = 4.5;
    }
    return super.applyDamage(amount, sourceId, isHeavy, hitWorldDir);
  }

  public override applyKnockback(dir: THREE.Vector3, impulse: number, liftVy = 0) {
    // Heavy demonic mass resists minor knockback
    super.applyKnockback(dir, impulse * 0.48, liftVy * 0.48);
  }

  public faceOverheadBarTowardCamera(cameraPos: THREE.Vector3) {
    if (!this.overheadHpGroup.visible) return;
    this.overheadHpGroup.lookAt(cameraPos);
  }

  protected override buildVisualRig() {
    super.buildVisualRig();

    this.shadowPlane.scale.setScalar(1.38);
    this.auraRing.scale.setScalar(1.32);
    this.auraRing.material.color.setHex(0xdc2626);
    this.auraRing.material.opacity = 0.44;
    this.iceCageGroup.scale.setScalar(1.35);
    this.stunHaloGroup.scale.setScalar(1.25);

    this.bodyPivot.clear();
    this.materialsToFlash = [];
    this.originalEmissives = [];

    this.oniRoot = new THREE.Group();
    this.bodyPivot.add(this.oniRoot);

    const g = getOniGeo();
    const castSh = !this.isSoftwareGl;

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x9b362f,
      roughness: 0.62,
      metalness: 0.06,
      emissive: 0x260908,
      emissiveIntensity: 0.25,
    });
    const darkMuscleMat = new THREE.MeshStandardMaterial({
      color: 0x7c2822,
      roughness: 0.68,
      metalness: 0.05,
    });
    const furMat = new THREE.MeshStandardMaterial({
      color: 0xf1e8d6,
      roughness: 0.88,
      metalness: 0.02,
    });
    const scarMat = new THREE.MeshStandardMaterial({
      color: 0xe6d6bf,
      roughness: 0.78,
      metalness: 0.02,
      emissive: 0x432a24,
      emissiveIntensity: 0.18,
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xf3ebd3,
      roughness: 0.38,
      metalness: 0.08,
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.22,
      metalness: 0.88,
    });
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xf5f1e6,
      roughness: 0.82,
      metalness: 0.02,
    });
    const peltMat = new THREE.MeshStandardMaterial({
      color: 0x8f5b28,
      roughness: 0.85,
      metalness: 0.02,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.9,
      metalness: 0.04,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x3f4754,
      roughness: 0.34,
      metalness: 0.78,
    });
    const gripClothMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.8,
      metalness: 0.02,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const irisMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

    for (const m of [skinMat, darkMuscleMat, furMat, scarMat, ironMat]) {
      this.materialsToFlash.push(m);
      this.originalEmissives.push(m.emissive.clone());
    }

    // 1. Legs (hips at y = 1.08)
    const makeLeg = (xOff: number): THREE.Group => {
      const hip = new THREE.Group();
      hip.position.set(xOff, 1.08, 0);

      const thigh = new THREE.Mesh(g.thigh, skinMat);
      thigh.position.y = -0.28;
      thigh.castShadow = castSh;
      hip.add(thigh);

      const calf = new THREE.Mesh(g.calf, darkMuscleMat);
      calf.position.y = -0.76;
      calf.castShadow = castSh;
      hip.add(calf);

      // White fur shin tufts (from anime screenshots)
      const shinFur = new THREE.Mesh(g.furCuff, furMat);
      shinFur.position.set(0, -0.72, 0.04);
      shinFur.rotation.x = Math.PI;
      hip.add(shinFur);

      const foot = new THREE.Mesh(g.foot, darkMuscleMat);
      foot.position.set(0, -1.01, -0.06);
      foot.castShadow = castSh;
      hip.add(foot);

      for (let c = -1; c <= 1; c++) {
        const toeClaw = new THREE.Mesh(g.claw, hornMat);
        toeClaw.rotation.x = -Math.PI * 0.5;
        toeClaw.position.set(c * 0.065, -1.04, -0.27);
        hip.add(toeClaw);
      }

      this.oniRoot.add(hip);
      return hip;
    };
    this.leftLegPivot = makeLeg(-0.27);
    this.rightLegPivot = makeLeg(0.27);

    // 2. Torso + Waist Rope + Tiger Skirt (root at y = 1.08)
    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.set(0, 1.08, 0);
    this.oniRoot.add(this.torsoPivot);

    const loincloth = new THREE.Mesh(g.loincloth, peltMat);
    loincloth.position.y = 0.02;
    loincloth.castShadow = castSh;
    this.torsoPivot.add(loincloth);

    const stripe1 = new THREE.Mesh(g.stripeBand, stripeMat);
    stripe1.position.set(0, -0.02, 0);
    const stripe2 = new THREE.Mesh(g.stripeBand, stripeMat);
    stripe2.position.set(0, -0.14, 0);
    stripe2.scale.set(1.04, 0.9, 1.04);
    this.torsoPivot.add(stripe1, stripe2);

    // Thick twisted white shimenawa rope belt
    const ropeBelt = new THREE.Mesh(g.ropeTorus, ropeMat);
    ropeBelt.rotation.x = Math.PI * 0.5;
    ropeBelt.position.set(0, 0.22, 0);
    ropeBelt.scale.set(1.02, 0.78, 1.0);
    ropeBelt.castShadow = castSh;
    this.torsoPivot.add(ropeBelt);

    const chestBody = new THREE.Mesh(g.torsoMain, skinMat);
    chestBody.position.set(0, 0.74, 0);
    chestBody.scale.set(1.08, 1.0, 0.76);
    chestBody.castShadow = castSh;
    this.torsoPivot.add(chestBody);

    // Pectoral muscles + 6-pack abs
    for (const side of [-1, 1]) {
      const pec = new THREE.Mesh(g.pectoral, skinMat);
      pec.position.set(side * 0.24, 0.95, -0.26);
      pec.rotation.y = side * 0.14;
      this.torsoPivot.add(pec);

      for (let row = 0; row < 3; row++) {
        const ab = new THREE.Mesh(g.abBlock, darkMuscleMat);
        ab.position.set(side * 0.13, 0.68 - row * 0.16, -0.27);
        this.torsoPivot.add(ab);
      }
    }

    // Iconic pale 4-point cross scar right in the center of the chest
    const scarVert = new THREE.Mesh(g.crossArm, scarMat);
    scarVert.position.set(0, 0.93, -0.37);
    const scarHoriz = new THREE.Mesh(g.crossArm, scarMat);
    scarHoriz.position.set(0, 0.94, -0.37);
    scarHoriz.rotation.z = Math.PI * 0.5;
    scarHoriz.scale.set(0.88, 0.72, 1);
    this.torsoPivot.add(scarVert, scarHoriz);

    // Dorsal cream-white fur mane on upper back/neck
    const dorsalMane = new THREE.Mesh(g.maneBlock, furMat);
    dorsalMane.position.set(0, 1.24, 0.22);
    dorsalMane.rotation.x = -0.35;
    this.torsoPivot.add(dorsalMane);

    // 3. Head (horns, cyan-white eyes with red pupils, tusks, beard, long earlobes with silver rings)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.38, -0.1);
    this.torsoPivot.add(this.headGroup);

    const skull = new THREE.Mesh(g.headSphere, skinMat);
    skull.scale.set(1.02, 1.06, 0.98);
    skull.castShadow = castSh;
    this.headGroup.add(skull);

    const brow = new THREE.Mesh(g.browRidge, darkMuscleMat);
    brow.position.set(0, 0.13, -0.24);
    this.headGroup.add(brow);

    for (const bx of [-0.14, -0.07, 0.07, 0.14]) {
      const bump = new THREE.Mesh(g.browBump, hornMat);
      bump.position.set(bx, 0.21, -0.25);
      this.headGroup.add(bump);
    }

    const jaw = new THREE.Mesh(g.jawBox, darkMuscleMat);
    jaw.position.set(0, -0.16, -0.18);
    this.headGroup.add(jaw);

    const beard = new THREE.Mesh(g.beardTuft, furMat);
    beard.position.set(0, -0.26, -0.19);
    beard.rotation.x = Math.PI;
    this.headGroup.add(beard);

    for (const side of [-1, 1]) {
      // Curved ivory Oni horn (base + forward curved tip)
      const hornBase = new THREE.Group();
      hornBase.position.set(side * 0.16, 0.22, -0.05);
      hornBase.rotation.z = -side * 0.42;
      hornBase.rotation.x = -0.2;
      const h1 = new THREE.Mesh(g.hornCone, hornMat);
      h1.position.y = 0.2;
      const h2 = new THREE.Mesh(g.hornTip, hornMat);
      h2.position.set(-side * 0.04, 0.44, -0.08);
      h2.rotation.z = side * 0.35;
      h2.rotation.x = -0.45;
      hornBase.add(h1, h2);
      this.headGroup.add(hornBase);

      // Glowing Oni eyes
      const eye = new THREE.Mesh(g.eyeSphere, eyeMat);
      eye.position.set(side * 0.12, 0.05, -0.27);
      const iris = new THREE.Mesh(g.irisSphere, irisMat);
      iris.position.set(side * 0.12, 0.05, -0.31);
      this.headGroup.add(eye, iris);

      // Upturned sharp lower tusks
      const tusk = new THREE.Mesh(g.tuskCone, hornMat);
      tusk.position.set(side * 0.13, -0.11, -0.31);
      tusk.rotation.z = -side * 0.28;
      tusk.rotation.x = -0.2;
      this.headGroup.add(tusk);

      // Long hanging crimson earlobes with heavy silver rings beside the chest
      const lobe = new THREE.Mesh(g.earlobe, skinMat);
      lobe.position.set(side * 0.27, -0.2, -0.18);
      lobe.rotation.z = -side * 0.1;
      lobe.rotation.x = -0.12;
      const ring = new THREE.Mesh(g.earRing, silverMat);
      ring.position.set(side * 0.29, -0.46, -0.23);
      ring.rotation.y = side * 0.45;
      this.headGroup.add(lobe, ring);
    }

    // 4. Four Muscular Arms (2 primary front arms + 2 larger back arms)
    const buildArm = (
      x: number,
      y: number,
      z: number,
      armScale: number,
      side: -1 | 1,
      withKanabo: boolean
    ): { shoulder: THREE.Group; forearm: THREE.Group } => {
      const shoulder = new THREE.Group();
      shoulder.position.set(x, y, z);

      const hump = new THREE.Mesh(g.shoulderHump, skinMat);
      hump.scale.setScalar(armScale);
      hump.castShadow = castSh;
      shoulder.add(hump);

      const upper = new THREE.Mesh(g.upperArm, skinMat);
      upper.scale.setScalar(armScale);
      upper.position.set(side * 0.06 * armScale, -0.28 * armScale, 0);
      upper.rotation.z = side * 0.12;
      upper.castShadow = castSh;
      shoulder.add(upper);

      const forearm = new THREE.Group();
      forearm.position.set(side * 0.1 * armScale, -0.54 * armScale, 0);
      shoulder.add(forearm);

      const foreMesh = new THREE.Mesh(g.foreArm, darkMuscleMat);
      foreMesh.scale.setScalar(armScale);
      foreMesh.position.set(0, -0.26 * armScale, -0.04);
      foreMesh.castShadow = castSh;
      forearm.add(foreMesh);

      // Cream-white forearm fur tuft
      const furCuff = new THREE.Mesh(g.furCuff, furMat);
      furCuff.scale.setScalar(armScale);
      furCuff.position.set(0, -0.28 * armScale, 0.06);
      furCuff.rotation.x = Math.PI;
      forearm.add(furCuff);

      const fist = new THREE.Mesh(g.fist, skinMat);
      fist.scale.setScalar(armScale);
      fist.position.set(0, -0.54 * armScale, -0.05);
      fist.castShadow = castSh;
      forearm.add(fist);

      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(g.claw, hornMat);
        claw.scale.setScalar(armScale);
        claw.position.set(c * 0.055 * armScale, -0.66 * armScale, -0.09);
        claw.rotation.x = Math.PI * 0.85;
        forearm.add(claw);
      }

      if (withKanabo) {
        // Heavy Spiked Iron Kanabō War Club with white cloth-wrapped handle
        const club = new THREE.Group();
        club.position.set(0, -0.56 * armScale, -0.14);
        club.rotation.x = -Math.PI * 0.42;

        const handle = new THREE.Mesh(g.clubHandle, gripClothMat);
        handle.position.y = 0.08;
        club.add(handle);

        const shaft = new THREE.Mesh(g.clubShaft, ironMat);
        shaft.position.y = 1.08;
        shaft.castShadow = castSh;
        club.add(shaft);

        // Rings of iron studs along the Kanabō
        for (let r = 0; r < 5; r++) {
          const sy = 0.55 + r * 0.28;
          const ringR = 0.115 + (r / 4) * 0.045;
          for (let a = 0; a < 4; a++) {
            const ang = (a / 4) * Math.PI * 2 + r * 0.55;
            const spike = new THREE.Mesh(g.clubSpike, silverMat);
            spike.position.set(Math.cos(ang) * ringR, sy, Math.sin(ang) * ringR);
            spike.rotation.z = -Math.cos(ang) * Math.PI * 0.5;
            spike.rotation.x = Math.sin(ang) * Math.PI * 0.5;
            club.add(spike);
          }
        }
        forearm.add(club);
      }

      this.torsoPivot.add(shoulder);
      return { shoulder, forearm };
    };

    // Front pair (Right holds fist, Left grips heavy Spiked Kanabō Club)
    const fl = buildArm(-0.62, 1.06, -0.08, 1.0, -1, true);
    this.frontLeftArmPivot = fl.shoulder;
    this.frontLeftForePivot = fl.forearm;

    const fr = buildArm(0.62, 1.06, -0.08, 1.0, 1, false);
    this.frontRightArmPivot = fr.shoulder;
    this.frontRightForePivot = fr.forearm;

    // Back pair (wider upper-back arms sprouting behind shoulders!)
    const bl = buildArm(-0.76, 1.14, 0.34, 1.08, -1, false);
    this.backLeftArmPivot = bl.shoulder;
    this.backLeftForePivot = bl.forearm;

    const br = buildArm(0.76, 1.14, 0.34, 1.08, 1, false);
    this.backRightArmPivot = br.shoulder;
    this.backRightForePivot = br.forearm;

    // 5. Overhead HP & Duration Bar above Oni Horns
    this.overheadHpGroup = new THREE.Group();
    this.overheadHpGroup.position.set(0, 3.05, 0);

    const hpBg = new THREE.Mesh(
      g.hpBg,
      new THREE.MeshBasicMaterial({
        map: getOniHpBgTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    this.overheadHpMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    this.overheadHpFill = new THREE.Mesh(g.hpFill, this.overheadHpMat);
    this.overheadHpFill.position.z = 0.006;

    // Gold duration progress strip directly underneath HP bar
    this.overheadTimeFill = new THREE.Mesh(
      g.hpFill,
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    this.overheadTimeFill.scale.set(1, 0.34, 1);
    this.overheadTimeFill.position.set(0, -0.105, 0.006);

    this.overheadHpGroup.add(hpBg, this.overheadHpFill, this.overheadTimeFill);
    this.add(this.overheadHpGroup);
  }

  protected override updateVisualPose(dt: number) {
    if (this.hp <= 0) {
      this.defeatElapsed += dt;
      this.overheadHpGroup.visible = false;
      this.auraRing.visible = false;
      this.iceCageGroup.visible = false;
      this.stunHaloGroup.visible = false;
      const sinkT = Math.min(1, this.defeatElapsed / 0.55);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(0, Math.PI * 0.45, sinkT);
      this.bodyPivot.position.y = -sinkT * 0.9;
      return;
    }

    const hpRatio = Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
    const lifeRatio = Math.max(0, Math.min(1, this.lifetimeRemaining / this.maxLifetime));
    this.overheadHpGroup.visible = true;
    const fillScale = Math.max(0.02, hpRatio);
    this.overheadHpFill.scale.x = fillScale;
    this.overheadHpFill.position.x = -0.64 * (1 - fillScale);

    const timeScale = Math.max(0.02, lifeRatio);
    this.overheadTimeFill.scale.x = timeScale;
    this.overheadTimeFill.position.x = -0.64 * (1 - timeScale);

    if (hpRatio > 0.5) this.overheadHpMat.color.setHex(0xef4444);
    else if (hpRatio > 0.25) this.overheadHpMat.color.setHex(0xf97316);
    else this.overheadHpMat.color.setHex(0xfacc15);

    if (this.frozenRemaining > 0) return;

    this.animElapsed += dt;
    this.emergeElapsed = Math.min(1, this.emergeElapsed + dt / 0.45);
    if (this.animLockRemaining > 0) {
      this.animLockRemaining = Math.max(0, this.animLockRemaining - dt);
      if (this.animLockRemaining <= 0) this.animState = 'idle';
    }
    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
      if (this.attackAnimTimer <= 0) this.attackAnimKind = 'none';
    }

    if (this.stunRemaining > 0 || this.trappedRemaining > 0) {
      this.bodyPivot.rotation.z = Math.sin(this.animElapsed * 7.5) * 0.1;
      this.bodyPivot.rotation.x = 0.16;
      return;
    }

    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(
      this.bodyPivot.rotation.z,
      this.hitRecoilRoll * 0.7,
      10 * dt
    );
    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(
      this.bodyPivot.rotation.x,
      this.hitRecoilPitch * 0.7,
      10 * dt
    );

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const moving = speed > 0.6;
    const stride = this.animElapsed * (moving ? 8.2 : 2.1);
    const legAmp = moving ? 0.56 : 0.03;

    this.leftLegPivot.rotation.x = Math.sin(stride) * legAmp;
    this.rightLegPivot.rotation.x = -Math.sin(stride) * legAmp;
    this.oniRoot.position.y = moving ? Math.abs(Math.sin(stride)) * 0.08 : 0;

    // Default menacing 4-arm stance
    let tPitch = moving ? 0.14 : 0.05 + Math.sin(this.animElapsed * 2.2) * 0.03;
    let tYaw = 0;
    let flX = 0.35 + (moving ? Math.cos(stride) * 0.28 : Math.sin(stride) * 0.05);
    let flZ = -0.18;
    let flForeX = -0.78;
    let frX = 0.24 + (moving ? -Math.cos(stride) * 0.34 : Math.sin(stride + 1) * 0.05);
    let frZ = 0.22;
    let frForeX = -0.55;
    let blX = -0.2 + (moving ? -Math.sin(stride) * 0.35 : Math.sin(stride + 0.6) * 0.08);
    let blZ = -0.45;
    let blForeX = -0.72;
    let brX = -0.2 + (moving ? Math.sin(stride) * 0.35 : Math.sin(stride + 1.6) * 0.08);
    let brZ = 0.45;
    let brForeX = -0.72;

    if (this.attackAnimTimer > 0) {
      const p = 1 - this.attackAnimTimer / Math.max(0.1, this.attackAnimDuration);
      if (this.attackAnimKind === 'kanabo') {
        // Heavy windup then thunderous Kanabo club smash!
        if (p < 0.38) {
          const w = p / 0.38;
          tYaw = -0.45 * w;
          tPitch = -0.18 * w;
          flX = THREE.MathUtils.lerp(0.35, -1.85, w);
          flForeX = -0.45;
          blX = THREE.MathUtils.lerp(-0.2, -1.3, w);
        } else {
          const s = (p - 0.38) / 0.62;
          const swing = Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.5);
          tYaw = THREE.MathUtils.lerp(-0.45, 0.55, swing);
          tPitch = THREE.MathUtils.lerp(-0.18, 0.38, swing);
          flX = THREE.MathUtils.lerp(-1.85, 1.35, swing);
          flForeX = -0.2;
          blX = THREE.MathUtils.lerp(-1.3, 0.85, swing);
          frX = 0.65 * swing;
        }
      } else if (this.attackAnimKind === 'flurry') {
        // Rapid alternating 4-arm pummel!
        const cyc = p * Math.PI * 4;
        tYaw = Math.sin(cyc) * 0.35;
        tPitch = 0.22;
        flX = 0.9 + Math.sin(cyc) * 0.75;
        frX = 0.9 - Math.sin(cyc) * 0.75;
        blX = 0.85 + Math.cos(cyc) * 0.85;
        brX = 0.85 - Math.cos(cyc) * 0.85;
        flForeX = -0.3;
        frForeX = -0.3;
        blForeX = -0.28;
        brForeX = -0.28;
      } else if (this.attackAnimKind === 'slam') {
        // Leap overhead slam with all 4 arms + club!
        if (p < 0.45) {
          const u = p / 0.45;
          tPitch = -0.24 * u;
          flX = -2.1 * u;
          frX = -2.1 * u;
          blX = -2.2 * u;
          brX = -2.2 * u;
          flForeX = -0.2;
          frForeX = -0.2;
        } else {
          const s = Math.min(1, (p - 0.45) / 0.35);
          tPitch = THREE.MathUtils.lerp(-0.24, 0.52, s);
          flX = THREE.MathUtils.lerp(-2.1, 1.25, s);
          frX = THREE.MathUtils.lerp(-2.1, 1.25, s);
          blX = THREE.MathUtils.lerp(-2.2, 1.05, s);
          brX = THREE.MathUtils.lerp(-2.2, 1.05, s);
          flForeX = -0.25;
          frForeX = -0.25;
        }
      }
    }

    this.torsoPivot.rotation.x = tPitch;
    this.torsoPivot.rotation.y = tYaw;
    this.headGroup.rotation.x = -tPitch * 0.45 + Math.sin(this.animElapsed * 2.5) * 0.04;
    this.headGroup.rotation.y = -tYaw * 0.4;

    this.frontLeftArmPivot.rotation.set(flX, 0, flZ);
    this.frontLeftForePivot.rotation.x = flForeX;
    this.frontRightArmPivot.rotation.set(frX, 0, frZ);
    this.frontRightForePivot.rotation.x = frForeX;
    this.backLeftArmPivot.rotation.set(blX, 0, blZ);
    this.backLeftForePivot.rotation.x = blForeX;
    this.backRightArmPivot.rotation.set(brX, 0, brZ);
    this.backRightForePivot.rotation.x = brForeX;
  }
}
