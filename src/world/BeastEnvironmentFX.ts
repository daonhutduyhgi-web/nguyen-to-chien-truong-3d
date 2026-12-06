import * as THREE from 'three';
import { ARENA_RADIUS } from '../constants';
import { ParticleSystem } from '../combat/ParticleSystem';
import { SacredBeastId } from '../types';

interface ReactiveRoot {
  mesh: THREE.Group;
  baseY: number;
  maxLift: number;
  baseScaleY: number;
}

interface ReactiveCrack {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  baseOpacity: number;
  baseScaleX: number;
}

interface WaterWaveRing {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
  life: number;
  maxScale: number;
}

export class BeastEnvironmentFX extends THREE.Group {
  private activeBeast: SacredBeastId | null = null;
  private isSoftwareGl: boolean;
  private lowDetail = false;
  private elapsed = 0;

  // Root containers per beast
  private forestGroup = new THREE.Group();
  private metalCliffGroup = new THREE.Group();
  private volcanoGroup = new THREE.Group();
  private lakeGroup = new THREE.Group();

  // Reactive elements
  private forestTrees: { group: THREE.Group; canopyMat: THREE.MeshStandardMaterial; baseScale: number }[] = [];
  private forestRoots: ReactiveRoot[] = [];
  private tigerCracks: ReactiveCrack[] = [];
  private tigerShards: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  private lavaCracks: ReactiveCrack[] = [];
  private lavaPools: { mesh: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; baseY: number }[] = [];
  private lakeWaterMesh!: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private waterfallStreams: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private waterfallSplashes: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; phase: number }[] = [];
  private mistClouds: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; baseOpacity: number; phase: number }[] = [];
  private waterWaveRings: WaterWaveRing[] = [];
  private sharedWaveGeo = new THREE.RingGeometry(0.7, 1.0, 40);

  // Skill reaction state (smoothly decays back to 0 when skill ends)
  private skillSurge = 0;
  private skillSurgeTarget = 0;
  private skillSurgeTimer = 0;
  private particleTimer = 0;
  private lakeWaveTimer = 0;

  constructor(isSoftwareGl = false) {
    super();
    this.isSoftwareGl = isSoftwareGl;
    this.sharedWaveGeo.userData.shared = true;
    this.buildForestEnvironment();
    this.buildMetalCliffEnvironment();
    this.buildVolcanoEnvironment();
    this.buildLakeWaterfallEnvironment();

    this.forestGroup.visible = false;
    this.metalCliffGroup.visible = false;
    this.volcanoGroup.visible = false;
    this.lakeGroup.visible = false;

    this.add(this.forestGroup, this.metalCliffGroup, this.volcanoGroup, this.lakeGroup);
  }

  public setBeast(beastId: SacredBeastId | null) {
    this.activeBeast = beastId;
    this.skillSurge = 0;
    this.skillSurgeTarget = 0;
    this.skillSurgeTimer = 0;
    for (const w of this.waterWaveRings) {
      this.lakeGroup.remove(w.mesh);
      w.mesh.material.dispose();
    }
    this.waterWaveRings = [];

    this.forestGroup.visible = beastId === 'qinglong';
    this.metalCliffGroup.visible = beastId === 'baihu';
    this.volcanoGroup.visible = beastId === 'zhuque';
    this.lakeGroup.visible = beastId === 'xuanwu';

    // Reset reactive transforms immediately
    if (this.lakeWaterMesh) {
      this.lakeWaterMesh.position.y = 0.04;
    }
    for (const r of this.forestRoots) {
      r.mesh.position.y = r.baseY;
      r.mesh.scale.y = r.baseScaleY;
    }
  }

  public setLowDetail(enabled: boolean) {
    this.lowDetail = enabled;
    for (const r of this.forestRoots) r.mesh.visible = !enabled;
    for (const sh of this.tigerShards) sh.mesh.visible = !enabled;
    for (const sp of this.waterfallSplashes) sp.mesh.visible = !enabled;
    for (const mc of this.mistClouds) mc.mesh.visible = !enabled;
  }

  /**
   * Triggers real 3D environmental transformation when the Sacred Beast uses a skill.
   * Automatically relaxes back to baseline once duration expires.
   */
  public triggerSkillReaction(
    beastId: SacredBeastId,
    intensity = 1.0,
    duration = 2.6,
    impactPos?: THREE.Vector3
  ) {
    if (this.activeBeast !== beastId) return;
    this.skillSurgeTarget = Math.max(this.skillSurgeTarget, Math.min(1.6, intensity));
    this.skillSurgeTimer = Math.max(this.skillSurgeTimer, duration);

    if (beastId === 'xuanwu') {
      const center = impactPos ?? new THREE.Vector3(0, 0.1, 0);
      this.spawnWaterWave(center, 14.5, 1.35);
    }
  }

  private spawnWaterWave(pos: THREE.Vector3, maxScale: number, life = 1.2) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedWaveGeo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, Math.max(0.08, (this.lakeWaterMesh?.position.y ?? 0.04) + 0.06), pos.z);
    mesh.scale.setScalar(0.5);
    this.lakeGroup.add(mesh);
    this.waterWaveRings.push({ mesh, age: 0, life, maxScale });
  }

  // 1. THANH LONG — KHU RỪNG CỔ ĐẠI
  private buildForestEnvironment() {
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x3b2818,
      roughness: 0.92,
      metalness: 0.05,
    });
    const vineMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.9,
      roughness: 0.45,
    });
    const blossomMat = new THREE.MeshBasicMaterial({
      color: 0x86efac,
      transparent: true,
      opacity: 0.92,
    });

    // 10 Giant Ancient Trees framing the arena
    const treeCount = 10;
    for (let i = 0; i < treeCount; i++) {
      const ang = (i / treeCount) * Math.PI * 2 + 0.18;
      const dist = ARENA_RADIUS - 0.6 + (i % 2) * 1.6;
      const tree = new THREE.Group();
      tree.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      tree.rotation.y = ang + Math.PI;

      const height = 7.5 + (i % 3) * 1.9;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, height, 8), barkMat);
      trunk.position.y = height * 0.5 - 0.3;
      trunk.castShadow = !this.isSoftwareGl;
      tree.add(trunk);

      // Gnarled buttress roots
      for (let r = 0; r < 3; r++) {
        const ra = (r / 3) * Math.PI * 2;
        const buttress = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.1, 5), barkMat);
        buttress.position.set(Math.cos(ra) * 0.72, 0.55, Math.sin(ra) * 0.72);
        buttress.rotation.z = -Math.cos(ra) * 0.55;
        buttress.rotation.x = Math.sin(ra) * 0.55;
        tree.add(buttress);
      }

      const canopyMat = new THREE.MeshStandardMaterial({
        color: 0x15803d,
        emissive: 0x052e16,
        emissiveIntensity: 0.45,
        roughness: 0.7,
      });
      const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), canopyMat);
      canopy1.scale.set(1.25, 0.62, 1.25);
      canopy1.position.y = height - 0.3;
      const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), canopyMat);
      canopy2.scale.set(1.15, 0.58, 1.15);
      canopy2.position.set(0.9, height + 0.9, -0.5);
      tree.add(canopy1, canopy2);

      // Hanging glowing vines
      for (let v = 0; v < 3; v++) {
        const va = (v / 3) * Math.PI * 2 + 0.4;
        const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.025, 3.2, 5), vineMat);
        vine.position.set(Math.cos(va) * 1.8, height - 2.0, Math.sin(va) * 1.8);
        tree.add(vine);
      }

      // Luminous forest flowers & mossy grounding stones at tree base
      const mossMound = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), new THREE.MeshStandardMaterial({
        color: 0x14532d,
        roughness: 0.92,
        flatShading: true,
      }));
      mossMound.scale.set(1.25, 0.32, 1.25);
      mossMound.position.y = 0.14;
      tree.add(mossMound);

      for (let f = 0; f < 3; f++) {
        const flower = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), blossomMat);
        flower.position.set((f - 1) * 0.9, 0.35, -1.35);
        tree.add(flower);
      }

      this.forestGroup.add(tree);
      this.forestTrees.push({ group: tree, canopyMat, baseScale: 1.0 });
    }

    // 14 Reactive Emerging Tree Roots distributed across inner/mid arena
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.1;
      const dist = 6.5 + (i % 3) * 4.4;
      const rootGroup = new THREE.Group();
      rootGroup.position.set(Math.cos(ang) * dist, -1.35, Math.sin(ang) * dist);
      rootGroup.rotation.y = ang;

      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.3, 6), barkMat);
      spike.position.y = 1.05;
      spike.rotation.z = 0.18;
      const vineWrap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 5, 12), vineMat);
      vineWrap.rotation.x = Math.PI / 2;
      vineWrap.position.y = 0.9;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), blossomMat);
      bulb.position.y = 2.1;

      rootGroup.add(spike, vineWrap, bulb);
      this.forestGroup.add(rootGroup);
      this.forestRoots.push({
        mesh: rootGroup,
        baseY: -1.35,
        maxLift: 1.55,
        baseScaleY: 0.72,
      });
    }
  }

  // 2. BẠCH HỔ — NÚI ĐÁ & CHIẾN TRƯỜNG KIM CỔ
  private buildMetalCliffEnvironment() {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.65,
      metalness: 0.35,
      flatShading: true,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x334155,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.9,
      flatShading: true,
    });

    // 10 Giant Metal-Vein Cliffs & Pillars around perimeter
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.08;
      const dist = ARENA_RADIUS - 0.5 + (i % 2) * 1.4;
      const pillar = new THREE.Group();
      pillar.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      pillar.rotation.y = ang + Math.PI;

      const h = 5.5 + (i % 3) * 2.1;
      const cliff = new THREE.Mesh(new THREE.ConeGeometry(1.5, h, 5), rockMat);
      cliff.position.y = h * 0.45;
      cliff.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
      const bladePillar = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), steelMat);
      bladePillar.scale.set(0.65, 3.2, 0.35);
      bladePillar.position.set(0.55, h * 0.42, -0.6);

      pillar.add(cliff, bladePillar);
      this.metalCliffGroup.add(pillar);
    }

    // 12 Glowing Silver Ground Cracks
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + (i % 2) * 0.15;
      const dist = 5.5 + (i % 3) * 4.5;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 4.8), mat);
      crack.castShadow = false;
      crack.receiveShadow = false;
      crack.rotation.x = -Math.PI / 2;
      crack.rotation.z = ang + 0.35;
      crack.position.set(Math.cos(ang) * dist, 0.04, Math.sin(ang) * dist);
      this.metalCliffGroup.add(crack);
      this.tigerCracks.push({ mesh: crack, baseOpacity: 0.45, baseScaleX: 1.0 });
    }

    // Floating metallic blade shards that erupt during skills
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const dist = 9.0 + (i % 2) * 6.5;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.35, 4), steelMat);
      shard.position.set(Math.cos(ang) * dist, -0.9, Math.sin(ang) * dist);
      shard.rotation.z = (Math.random() - 0.5) * 0.35;
      this.metalCliffGroup.add(shard);
      this.tigerShards.push({ mesh: shard, baseY: -0.9, phase: i * 0.7 });
    }
  }

  // 3. CHU TƯỚC — NÚI LỬA CỔ ĐẠI
  private buildVolcanoEnvironment() {
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.85,
      metalness: 0.15,
      flatShading: true,
    });
    const magmaGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
    });

    // 10 Jagged Volcanic Spires with glowing magma streaks
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.25;
      const dist = ARENA_RADIUS - 0.3 + (i % 2) * 1.4;
      const spire = new THREE.Group();
      spire.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      spire.rotation.y = ang + Math.PI;

      const h = 6.0 + (i % 3) * 1.8;
      const rock = new THREE.Mesh(new THREE.ConeGeometry(1.6, h, 6), obsidianMat);
      rock.position.y = h * 0.45;
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 0.75, 0.28), magmaGlowMat);
      vein.position.set(0, h * 0.38, -0.78);
      spire.add(rock, vein);
      this.volcanoGroup.add(spire);
    }

    // 8 Lava pools around the outer floor rim
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = ARENA_RADIUS - 3.4;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.35, 18), mat);
      pool.castShadow = false;
      pool.receiveShadow = false;
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(Math.cos(ang) * dist, 0.035, Math.sin(ang) * dist);
      this.volcanoGroup.add(pool);
      this.lavaPools.push({ mesh: pool, baseY: 0.035 });
    }

    // 12 Molten Lava Floor Cracks
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const dist = 5.0 + (i % 3) * 4.5;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 5.2), mat);
      crack.castShadow = false;
      crack.receiveShadow = false;
      crack.rotation.x = -Math.PI / 2;
      crack.rotation.z = ang + 0.5;
      crack.position.set(Math.cos(ang) * dist, 0.045, Math.sin(ang) * dist);
      this.volcanoGroup.add(crack);
      this.lavaCracks.push({ mesh: crack, baseOpacity: 0.68, baseScaleX: 1.0 });
    }
  }

  // 4. HUYỀN VŨ — HỒ NƯỚC & THÁC CỔ ĐẠI
  private buildLakeWaterfallEnvironment() {
    // Translucent dynamic water surface covering the ancient lake arena
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      emissive: 0x083344,
      emissiveIntensity: 0.5,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.52,
    });
    this.lakeWaterMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS - 0.15, ARENA_RADIUS - 0.15, 0.16, 48),
      waterMat
    );
    this.lakeWaterMesh.position.y = 0.04;
    this.lakeGroup.add(this.lakeWaterMesh);

    const mossRockMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a34,
      roughness: 0.88,
      flatShading: true,
    });
    const mossCapMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.9,
      flatShading: true,
    });

    // 3 Towering Cascading Waterfalls around back/sides
    const wfAngles = [-Math.PI * 0.5, -Math.PI * 0.85, -Math.PI * 0.15];
    for (let i = 0; i < wfAngles.length; i++) {
      const ang = wfAngles[i];
      const dist = ARENA_RADIUS + 0.6;
      const wfGroup = new THREE.Group();
      wfGroup.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      wfGroup.rotation.y = -ang - Math.PI / 2;

      const cliffLeft = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), mossRockMat);
      cliffLeft.scale.set(1.0, 3.6, 1.0);
      cliffLeft.position.set(-2.5, 4.2, 0);
      const cliffRight = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), mossRockMat);
      cliffRight.scale.set(1.0, 3.6, 1.0);
      cliffRight.position.set(2.5, 4.2, 0);

      const streamMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const stream = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 9.5), streamMat);
      stream.castShadow = false;
      stream.receiveShadow = false;
      stream.position.set(0, 4.8, 0.4);
      this.waterfallStreams.push(stream);

      const splashMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const splashRing = new THREE.Mesh(this.sharedWaveGeo, splashMat);
      splashRing.castShadow = false;
      splashRing.receiveShadow = false;
      splashRing.rotation.x = -Math.PI / 2;
      splashRing.position.set(0, 0.09, 0.65);
      splashRing.scale.set(2.4, 1.7, 1);
      this.waterfallSplashes.push({ mesh: splashRing, phase: i * 1.6 });

      wfGroup.add(cliffLeft, cliffRight, stream, splashRing);
      this.lakeGroup.add(wfGroup);
    }

    // 10 Mossy Boulders around lake edge
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.32;
      const dist = ARENA_RADIUS - 1.4;
      const boulder = new THREE.Group();
      boulder.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + (i % 3) * 0.35, 0), mossRockMat);
      rock.scale.y = 0.72;
      rock.position.y = 0.45;
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + (i % 3) * 0.28, 0), mossCapMat);
      moss.scale.set(0.95, 0.35, 0.95);
      moss.position.y = 0.85;
      boulder.add(rock, moss);
      this.lakeGroup.add(boulder);
    }

    // Swirling dark-teal mist planes low over the lake
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = 7.0 + (i % 2) * 6.5;
      const mistMat = new THREE.MeshBasicMaterial({
        color: 0x0e7490,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mist = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.5), mistMat);
      mist.castShadow = false;
      mist.receiveShadow = false;
      mist.rotation.x = -Math.PI / 2;
      mist.position.set(Math.cos(ang) * dist, 0.35, Math.sin(ang) * dist);
      this.lakeGroup.add(mist);
      this.mistClouds.push({ mesh: mist, baseOpacity: 0.24, phase: i * 0.9 });
    }
  }

  public update(dt: number, particles: ParticleSystem) {
    if (!this.activeBeast) return;
    this.elapsed += dt;

    // Skill reaction timer & smooth surge envelope
    if (this.skillSurgeTimer > 0) {
      this.skillSurgeTimer = Math.max(0, this.skillSurgeTimer - dt);
      if (this.skillSurgeTimer <= 0) {
        this.skillSurgeTarget = 0;
      }
    }
    const lerpSpeed = this.skillSurgeTarget > this.skillSurge ? 6.5 : 2.2;
    this.skillSurge = THREE.MathUtils.lerp(this.skillSurge, this.skillSurgeTarget, 1 - Math.exp(-lerpSpeed * dt));

    // Ambient elemental particles per Sacred Beast (skip in low-detail mobile mode)
    this.particleTimer += dt;
    if (!this.lowDetail && this.particleTimer >= (this.skillSurge > 0.2 ? 0.055 : 0.11)) {
      this.particleTimer = 0;
      const ang = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * (ARENA_RADIUS - 4);
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;

      if (this.activeBeast === 'qinglong') {
        // Leaves, pollen, and green life energy
        const col = Math.random() < 0.65 ? 0x4ade80 : 0xfef08a;
        particles.spawnMote(
          new THREE.Vector3(px, 2.2 + Math.random() * 4.5, pz),
          new THREE.Vector3((Math.random() - 0.5) * 1.4, -0.55 - this.skillSurge * 0.4, (Math.random() - 0.5) * 1.4),
          col,
          1.35,
          0.1
        );
      } else if (this.activeBeast === 'baihu') {
        // Silver blade wind & metallic dust
        const col = Math.random() < 0.6 ? 0xf8fafc : 0x94a3b8;
        particles.spawnMote(
          new THREE.Vector3(px, 0.3 + Math.random() * 2.8, pz),
          new THREE.Vector3(-Math.sin(ang) * (2.2 + this.skillSurge * 2.4), 0.7 + this.skillSurge, Math.cos(ang) * (2.2 + this.skillSurge * 2.4)),
          col,
          0.75,
          0.2
        );
      } else if (this.activeBeast === 'zhuque') {
        // Rising embers & glowing ash
        const col = Math.random() < 0.6 ? 0xf97316 : 0xfef08a;
        particles.spawnMote(
          new THREE.Vector3(px, 0.15 + Math.random() * 0.8, pz),
          new THREE.Vector3((Math.random() - 0.5) * 1.2, 2.4 + this.skillSurge * 2.5, (Math.random() - 0.5) * 1.2),
          col,
          1.05,
          -0.8
        );
      } else if (this.activeBeast === 'xuanwu') {
        // Teal mist droplets & waterfall spray
        const col = Math.random() < 0.5 ? 0x22d3ee : 0xbae6fd;
        particles.spawnMote(
          new THREE.Vector3(px, 0.25 + Math.random() * 1.6, pz),
          new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.65 + this.skillSurge * 1.2, (Math.random() - 0.5) * 1.1),
          col,
          0.95,
          0.3
        );
      }
    }

    // Per-beast reactive 3D geometry animations
    if (this.activeBeast === 'qinglong') {
      for (let i = 0; i < this.forestTrees.length; i++) {
        const t = this.forestTrees[i];
        t.group.rotation.z = Math.sin(this.elapsed * 1.4 + i) * (0.02 + this.skillSurge * 0.03);
        const s = 1 + this.skillSurge * 0.14;
        t.group.scale.set(s, s, s);
        t.canopyMat.emissiveIntensity = 0.45 + this.skillSurge * 0.85;
      }
      for (let i = 0; i < this.forestRoots.length; i++) {
        const rt = this.forestRoots[i];
        const lift = this.skillSurge * rt.maxLift;
        rt.mesh.position.y = rt.baseY + lift;
        rt.mesh.scale.y = rt.baseScaleY + this.skillSurge * 0.55;
      }
    } else if (this.activeBeast === 'baihu') {
      for (let i = 0; i < this.tigerCracks.length; i++) {
        const c = this.tigerCracks[i];
        c.mesh.material.opacity = Math.min(0.98, c.baseOpacity + this.skillSurge * 0.5);
        c.mesh.scale.x = c.baseScaleX + this.skillSurge * 0.9;
      }
      for (let i = 0; i < this.tigerShards.length; i++) {
        const sh = this.tigerShards[i];
        const bob = Math.sin(this.elapsed * 3.2 + sh.phase) * 0.15;
        sh.mesh.position.y = sh.baseY + this.skillSurge * (1.85 + bob);
        sh.mesh.rotation.y += dt * (1.5 + this.skillSurge * 4);
      }
    } else if (this.activeBeast === 'zhuque') {
      for (let i = 0; i < this.lavaCracks.length; i++) {
        const c = this.lavaCracks[i];
        c.mesh.material.opacity = Math.min(1.0, c.baseOpacity + this.skillSurge * 0.32);
        c.mesh.scale.x = c.baseScaleX + this.skillSurge * 1.15;
      }
      for (let i = 0; i < this.lavaPools.length; i++) {
        const lp = this.lavaPools[i];
        const pulse = 1 + Math.sin(this.elapsed * 3.5 + i) * 0.05 + this.skillSurge * 0.18;
        lp.mesh.scale.setScalar(pulse);
        lp.mesh.position.y = lp.baseY + this.skillSurge * 0.05;
      }
    } else if (this.activeBeast === 'xuanwu') {
      // Water level rises dynamically during Huyền Vũ skills and recedes afterward
      const waterRise = this.skillSurge * 0.44 + Math.sin(this.elapsed * 2.2) * 0.025;
      this.lakeWaterMesh.position.y = 0.04 + waterRise;
      this.lakeWaterMesh.material.opacity = 0.52 + Math.min(0.28, this.skillSurge * 0.22);

      for (let i = 0; i < this.waterfallStreams.length; i++) {
        const wf = this.waterfallStreams[i];
        wf.material.opacity = 0.58 + Math.sin(this.elapsed * 8 + i) * 0.08 + this.skillSurge * 0.24;
      }
      for (let i = 0; i < this.waterfallSplashes.length; i++) {
        const sp = this.waterfallSplashes[i];
        const pulse = 1.0 + Math.sin(this.elapsed * 6.5 + sp.phase) * 0.14 + this.skillSurge * 0.35;
        sp.mesh.scale.set(2.4 * pulse, 1.7 * pulse, 1);
        sp.mesh.position.y = Math.max(0.08, this.lakeWaterMesh.position.y + 0.05);
        sp.mesh.material.opacity = 0.48 + Math.sin(this.elapsed * 7.2 + sp.phase) * 0.12 + this.skillSurge * 0.22;
      }
      for (let i = 0; i < this.mistClouds.length; i++) {
        const mc = this.mistClouds[i];
        mc.mesh.rotation.z += dt * 0.18;
        mc.mesh.position.y = 0.35 + waterRise + Math.sin(this.elapsed + mc.phase) * 0.1;
        mc.mesh.material.opacity = mc.baseOpacity + this.skillSurge * 0.22;
      }

      if (this.skillSurge > 0.35) {
        this.lakeWaveTimer += dt;
        if (this.lakeWaveTimer >= 0.45) {
          this.lakeWaveTimer = 0;
          this.spawnWaterWave(new THREE.Vector3(0, 0.1, 0), 18, 1.3);
        }
      }
      for (let i = this.waterWaveRings.length - 1; i >= 0; i--) {
        const w = this.waterWaveRings[i];
        w.age += dt;
        if (w.age >= w.life) {
          this.lakeGroup.remove(w.mesh);
          w.mesh.material.dispose();
          this.waterWaveRings.splice(i, 1);
          continue;
        }
        const t = w.age / w.life;
        w.mesh.scale.setScalar(0.6 + t * w.maxScale);
        w.mesh.material.opacity = (1 - t) * 0.72;
        w.mesh.position.y = this.lakeWaterMesh.position.y + 0.06;
      }
    }
  }

  public getSkillSurge(): number {
    return this.skillSurge;
  }

  public dispose() {
    this.sharedWaveGeo.dispose();
    for (const w of this.waterWaveRings) {
      w.mesh.material.dispose();
    }
    this.waterWaveRings = [];
  }
}
