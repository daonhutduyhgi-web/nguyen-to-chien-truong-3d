import * as THREE from 'three';
import { SIEGE_GATE_Z } from '../constants';
import { ParticleSystem } from '../combat/ParticleSystem';

export interface SiegeSurfaceMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export class SiegeFortress extends THREE.Group {
  private readonly isSoftwareGl: boolean;
  private readonly dirtMaps: SiegeSurfaceMaps | null;
  private readonly grassMaps: SiegeSurfaceMaps | null;

  private gateDoorsGroup = new THREE.Group();
  private gateWardMesh!: THREE.Mesh;
  private gateWardMat!: THREE.MeshBasicMaterial;
  private gateRuneRing!: THREE.Mesh;
  private gateRuneRingMat!: THREE.MeshBasicMaterial;
  private portcullisGroup = new THREE.Group();
  private decorGroup = new THREE.Group();
  private torchFlames: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  private banners: { mesh: THREE.Mesh; phase: number }[] = [];
  private pillarCrystals: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];

  private dirtRoadMat!: THREE.MeshStandardMaterial;
  private grassGroundMat!: THREE.MeshStandardMaterial;

  private elapsed = 0;
  private shakeTimer = 0;
  private hitFlashTimer = 0;
  private hpRatio = 1;

  constructor(
    stoneMaps: SiegeSurfaceMaps | null,
    dirtMaps: SiegeSurfaceMaps | null,
    grassMaps: SiegeSurfaceMaps | null,
    isSoftwareGl = false
  ) {
    super();
    this.isSoftwareGl = isSoftwareGl;
    this.dirtMaps = dirtMaps;
    this.grassMaps = grassMaps;
    this.visible = false;
    this.add(this.decorGroup);
    this.buildStructure(stoneMaps);
  }

  private buildStructure(stoneMaps: SiegeSurfaceMaps | null) {
    const gateZ = SIEGE_GATE_Z + 1.6; // Solid stone doors slightly behind defense line (z = 18.2)

    // -----------------------------------------------------------------------
    // 1. STANDALONE ANIME LANDSCAPE: Lush Green Grass Plains (2 bên) + Brown Dirt Road (ở giữa)
    // -----------------------------------------------------------------------
    const grassGeo = new THREE.PlaneGeometry(240, 240, 48, 48);
    grassGeo.rotateX(-Math.PI / 2);
    const gPos = grassGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < gPos.count; i++) {
      const vx = gPos.getX(i);
      const vz = gPos.getZ(i);
      // Keep the entire playable battlefield and central dirt road level at y = 0;
      // softly raise rolling green anime meadow hills beyond |x| > 24 or z < -28.
      const sideFactor = THREE.MathUtils.clamp((Math.abs(vx) - 22) / 36, 0, 1);
      const northFactor = THREE.MathUtils.clamp((-vz - 28) / 40, 0, 1);
      const southFactor = THREE.MathUtils.clamp((vz - 26) / 36, 0, 1);
      const hillMask = Math.max(sideFactor, northFactor, southFactor);
      if (hillMask > 0) {
        const undulation =
          (Math.sin(vx * 0.065) * Math.cos(vz * 0.06) * 2.6 +
            Math.sin((vx + vz) * 0.11) * 1.15 +
            2.2) *
          hillMask;
        gPos.setY(i, Math.max(0, undulation));
      }
    }
    grassGeo.computeVertexNormals();

    this.grassGroundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.grassMaps?.map ?? null,
      normalMap: this.isSoftwareGl ? null : (this.grassMaps?.normalMap ?? null),
      roughnessMap: this.isSoftwareGl ? null : (this.grassMaps?.roughnessMap ?? null),
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.35,
    });
    const grassGround = new THREE.Mesh(grassGeo, this.grassGroundMat);
    grassGround.position.y = 0;
    grassGround.receiveShadow = !this.isSoftwareGl;
    grassGround.name = 'SiegeAnimeGrassPlain';
    this.add(grassGround);

    // Warm rich brown dirt road extending straight outside the Castle Gate & Defense Pillars
    const roadGeo = new THREE.BoxGeometry(10.6, 0.06, 94, 1, 1, 1);
    this.dirtRoadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.dirtMaps?.map ?? null,
      normalMap: this.isSoftwareGl ? null : (this.dirtMaps?.normalMap ?? null),
      roughnessMap: this.isSoftwareGl ? null : (this.dirtMaps?.roughnessMap ?? null),
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.96,
      metalness: 0.03,
      envMapIntensity: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dirtRoad = new THREE.Mesh(roadGeo, this.dirtRoadMat);
    dirtRoad.position.set(0, -0.008, -26.5);
    dirtRoad.receiveShadow = !this.isSoftwareGl;
    dirtRoad.name = 'SiegeBrownDirtRoad';
    this.add(dirtRoad);

    // -----------------------------------------------------------------------
    // 2. ANIME MEDIEVAL CASTLE GATEHOUSE, STONE DEFENSE PILLARS & TOWN SKYLINE
    // -----------------------------------------------------------------------
    const creamStoneMat = new THREE.MeshStandardMaterial({
      color: 0xd6cfc2, // crisp anime sunlit castle limestone
      map: stoneMaps?.map ?? null,
      roughness: 0.86,
      metalness: 0.05,
    });
    const slateStoneMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      map: stoneMaps?.map ?? null,
      roughness: 0.9,
      metalness: 0.08,
    });
    const animeBlueRoofMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8, // vibrant anime kingdom cobalt-blue tiled roofs
      roughness: 0.48,
      metalness: 0.22,
    });
    const warmTerracottaRoofMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.65,
      metalness: 0.08,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.32,
      metalness: 0.84,
    });
    const oakWoodMat = new THREE.MeshStandardMaterial({
      color: 0x6b3a19,
      roughness: 0.86,
      metalness: 0.05,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.85,
    });
    const allyBannerMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.68,
    });
    const enemyBannerMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.92,
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });

    // Paved stone threshold apron at the Castle Gate entrance transitioning smoothly into the brown dirt road
    const thresholdPaverMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: stoneMaps?.map ?? null,
      roughness: 0.88,
      metalness: 0.05,
    });
    const gateApron = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.05, 5.4), thresholdPaverMat);
    gateApron.position.set(0, 0.012, gateZ - 0.8);
    gateApron.receiveShadow = !this.isSoftwareGl;
    this.add(gateApron);

    // Stepping flagstones bridging gate apron onto the brown dirt road (z = 14.5 .. 9.5)
    const stepStoneGeo = new THREE.BoxGeometry(2.3, 0.04, 1.35);
    for (let pz = 14.2; pz >= 10.0; pz -= 2.0) {
      for (const px of [-1.8, 1.8]) {
        const stone = new THREE.Mesh(stepStoneGeo, thresholdPaverMat);
        stone.position.set(px + (pz % 4 === 0 ? 0.25 : -0.2), 0.015, pz);
        stone.receiveShadow = !this.isSoftwareGl;
        this.add(stone);
      }
    }

    // Twin Stone Defense Pillars ("cột thủ") framing the Ward Line at z = SIEGE_GATE_Z
    for (const sx of [-4.65, 4.65]) {
      const pillarGroup = new THREE.Group();
      pillarGroup.position.set(sx, 0, SIEGE_GATE_Z);

      const pBase = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.9, 1.45), slateStoneMat);
      pBase.position.y = 0.45;
      pBase.castShadow = !this.isSoftwareGl;
      pBase.receiveShadow = true;

      const pShaft = new THREE.Mesh(new THREE.BoxGeometry(1.05, 4.3, 1.05), creamStoneMat);
      pShaft.position.y = 3.05;
      pShaft.castShadow = !this.isSoftwareGl;
      pShaft.receiveShadow = true;

      const pCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.42, 1.38), slateStoneMat);
      pCap.position.y = 5.35;

      const pTrim = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 1.42), goldTrimMat);
      pTrim.position.y = 5.1;

      const wardCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
      wardCrystal.position.y = 6.18;
      this.pillarCrystals.push({ mesh: wardCrystal, baseY: 6.18, phase: sx * 0.5 });

      pillarGroup.add(pBase, pShaft, pCap, pTrim, wardCrystal);
      this.add(pillarGroup);
    }

    // Twin Towering Anime Gatehouse Watchtowers flanking the Castle Gate
    const towerGeo = new THREE.BoxGeometry(3.8, 12.6, 3.9);
    const towerCapGeo = new THREE.BoxGeometry(4.4, 0.9, 4.5);
    const merlonGeo = new THREE.BoxGeometry(0.75, 0.95, 0.75);
    const spireRoofGeo = new THREE.ConeGeometry(3.1, 4.4, 4);

    for (const sx of [-5.8, 5.8]) {
      const towerGroup = new THREE.Group();
      towerGroup.position.set(sx, 0, gateZ + 0.15);

      const body = new THREE.Mesh(towerGeo, creamStoneMat);
      body.position.y = 6.3;
      body.castShadow = !this.isSoftwareGl;
      body.receiveShadow = true;
      towerGroup.add(body);

      const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.6, 4.6), slateStoneMat);
      basePlinth.position.y = 0.8;
      towerGroup.add(basePlinth);

      const cap = new THREE.Mesh(towerCapGeo, slateStoneMat);
      cap.position.y = 12.85;
      towerGroup.add(cap);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.28, 4.65), goldTrimMat);
      trim.position.y = 12.25;
      towerGroup.add(trim);

      for (const mx of [-1.55, 0, 1.55]) {
        for (const mz of [-1.65, 1.65]) {
          if (mx === 0 && mz === 0) continue;
          const m = new THREE.Mesh(merlonGeo, creamStoneMat);
          m.position.set(mx, 13.75, mz);
          towerGroup.add(m);
        }
      }

      // Iconic cobalt-blue peaked anime turret roof + golden finial
      const spire = new THREE.Mesh(spireRoofGeo, animeBlueRoofMat);
      spire.position.y = 15.5;
      spire.rotation.y = Math.PI / 4;
      towerGroup.add(spire);

      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldTrimMat);
      finial.position.y = 17.95;
      towerGroup.add(finial);

      // Arched anime tower window slit
      const slit = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 1.7, 0.16),
        new THREE.MeshBasicMaterial({ color: 0x1e293b })
      );
      slit.position.set(0, 8.2, -1.97);
      towerGroup.add(slit);

      // Royal blue banner hanging on front face
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 3.6, 1, 4), allyBannerMat);
      banner.position.set(0, 5.5, -2.04);
      this.banners.push({ mesh: banner, phase: sx * 0.4 });
      towerGroup.add(banner);

      // Watchtower brazier in front of tower
      const bx = sx > 0 ? -1.45 : 1.45;
      const brazierPed = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.46, 1.35, 8),
        slateStoneMat
      );
      brazierPed.position.set(bx, 0.68, -2.75);
      const brazierBowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.24, 0.35, 8),
        ironMat
      );
      brazierBowl.position.set(bx, 1.48, -2.75);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 7), flameMat);
      flame.position.set(bx, 2.02, -2.75);
      this.torchFlames.push({ mesh: flame, baseY: 2.02, phase: sx * 0.7 });
      towerGroup.add(brazierPed, brazierBowl, flame);

      this.add(towerGroup);
    }

    // Sweeping Wing Curtain Walls spanning wide across left/right behind the defense line
    const wallPanelGeo = new THREE.BoxGeometry(11.6, 6.2, 2.1);
    const wallTrimGeo = new THREE.BoxGeometry(11.8, 0.35, 2.35);
    for (const side of [-1, 1]) {
      const wallGroup = new THREE.Group();
      wallGroup.position.set(side * 13.4, 0, gateZ + 0.2);
      wallGroup.rotation.y = side * 0.14;

      const panel = new THREE.Mesh(wallPanelGeo, creamStoneMat);
      panel.position.y = 3.1;
      panel.castShadow = !this.isSoftwareGl;
      panel.receiveShadow = true;
      wallGroup.add(panel);

      const trim = new THREE.Mesh(wallTrimGeo, slateStoneMat);
      trim.position.y = 6.25;
      wallGroup.add(trim);

      for (let i = -5; i <= 5; i += 1.65) {
        const crenel = new THREE.Mesh(merlonGeo, creamStoneMat);
        crenel.position.set(i, 6.85, -0.55);
        wallGroup.add(crenel);
      }

      // Outer secondary corner bastion tower at ends of curtain wall
      const outerBastion = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 9.2, 8), creamStoneMat);
      outerBastion.position.set(side * 6.2, 4.6, 0);
      const outerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 3.4, 8), animeBlueRoofMat);
      outerRoof.position.set(side * 6.2, 10.9, 0);
      wallGroup.add(outerBastion, outerRoof);

      this.add(wallGroup);

      // Extended outer city rampart wings fading cleanly to +/-44m
      const farWall = new THREE.Mesh(new THREE.BoxGeometry(22, 5.4, 2.0), creamStoneMat);
      farWall.position.set(side * 30.2, 2.7, gateZ + 2.4);
      farWall.rotation.y = side * 0.18;
      this.add(farWall);
    }

    // Central Gate Archway & Reinforced Double Doors
    const archLintel = new THREE.Mesh(new THREE.BoxGeometry(9.0, 2.6, 2.6), creamStoneMat);
    archLintel.position.set(0, 7.8, gateZ - 0.15);
    this.add(archLintel);

    const archGoldBand = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.3, 2.75), goldTrimMat);
    archGoldBand.position.set(0, 6.55, gateZ - 0.15);
    this.add(archGoldBand);

    // Gabled royal roof crest crowning center gatehouse
    const centerRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 3.2, 4), animeBlueRoofMat);
    centerRoof.position.set(0, 10.6, gateZ - 0.15);
    centerRoof.rotation.y = Math.PI / 4;
    this.add(centerRoof);

    for (let cx = -3.6; cx <= 3.6; cx += 1.44) {
      const m = new THREE.Mesh(merlonGeo, creamStoneMat);
      m.position.set(cx, 9.5, gateZ - 0.9);
      this.add(m);
    }

    // Center Royal Crest Shield above arch
    const crestDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.25, 16), goldTrimMat);
    crestDisc.rotation.x = Math.PI / 2;
    crestDisc.position.set(0, 7.85, gateZ - 1.5);
    this.add(crestDisc);

    // Double Reinforced Oak-and-Iron Gate Doors
    this.gateDoorsGroup.position.set(0, 0, gateZ);
    for (const side of [-1, 1]) {
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.65, 6.4, 0.45), oakWoodMat);
      doorLeaf.position.set(side * 1.85, 3.2, 0);
      this.gateDoorsGroup.add(doorLeaf);

      for (const strapY of [1.2, 3.1, 5.0]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.24, 0.56), ironMat);
        strap.position.set(side * 1.85, strapY, 0);
        this.gateDoorsGroup.add(strap);
      }

      const ringHandle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 8, 16), goldTrimMat);
      ringHandle.position.set(side * 0.48, 2.55, -0.32);
      this.gateDoorsGroup.add(ringHandle);
    }
    this.add(this.gateDoorsGroup);

    // Lowered Iron Portcullis Bars in front of doors
    this.portcullisGroup.position.set(0, 0, gateZ - 0.72);
    const barGeo = new THREE.CylinderGeometry(0.065, 0.065, 5.8, 6);
    for (let bx = -3.3; bx <= 3.3; bx += 0.78) {
      const bar = new THREE.Mesh(barGeo, ironMat);
      bar.position.set(bx, 3.4, 0);
      this.portcullisGroup.add(bar);
    }
    for (const ry of [1.6, 3.4, 5.2]) {
      const crossBar = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.14, 0.14), ironMat);
      crossBar.position.set(0, ry, 0);
      this.portcullisGroup.add(crossBar);
    }
    this.add(this.portcullisGroup);

    // Anime Castle Town Silhouettes behind the Castle Gate Wall (z = 26..42)
    const townSpecs = [
      { x: -11, z: 28, w: 6.5, h: 7.5, d: 6.0, blueRoof: false },
      { x: -3.5, z: 33, w: 5.5, h: 12.5, d: 5.5, blueRoof: true }, // Kingdom clock spire
      { x: 9.5, z: 29, w: 7.2, h: 8.2, d: 6.5, blueRoof: false },
      { x: 18.5, z: 34, w: 8.0, h: 9.0, d: 7.0, blueRoof: true },
      { x: -19.5, z: 33, w: 7.5, h: 8.4, d: 6.5, blueRoof: true },
    ];
    for (const ts of townSpecs) {
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(ts.w, ts.h, ts.d), creamStoneMat);
      bldg.position.set(ts.x, ts.h * 0.5, ts.z);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(ts.w, ts.d) * 0.75, 4.2, 4),
        ts.blueRoof ? animeBlueRoofMat : warmTerracottaRoofMat
      );
      roof.position.set(ts.x, ts.h + 2.05, ts.z);
      roof.rotation.y = Math.PI / 4;
      this.decorGroup.add(bldg, roof);
    }

    // Translucent Rune Defense Ward Line (Enemies stop and attack here at z = SIEGE_GATE_Z)
    this.gateWardMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.gateWardMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 5.6), this.gateWardMat);
    this.gateWardMesh.position.set(0, 2.8, SIEGE_GATE_Z);
    this.add(this.gateWardMesh);

    this.gateRuneRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.gateRuneRing = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 0.28), this.gateRuneRingMat);
    this.gateRuneRing.rotation.x = -Math.PI / 2;
    this.gateRuneRing.position.set(0, 0.055, SIEGE_GATE_Z - 0.45);
    this.add(this.gateRuneRing);

    // -----------------------------------------------------------------------
    // 3. OUTSIDE DEFENSE PILLARS: Wooden Stakes, Meadow Grass Tufts, Wildflowers, Anime Trees & Mountains
    // -----------------------------------------------------------------------
    // Low rustic wooden fence/stake posts bordering the brown dirt road shoulders (x = ±5.65)
    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.05, 6);
    const railGeo = new THREE.BoxGeometry(0.1, 0.1, 3.6);
    for (const side of [-1, 1]) {
      for (const rz of [12.5, 4.5, -3.5, -11.5]) {
        const px = side * 5.75;
        const p1 = new THREE.Mesh(postGeo, oakWoodMat);
        p1.position.set(px, 0.52, rz + 1.6);
        const p2 = new THREE.Mesh(postGeo, oakWoodMat);
        p2.position.set(px, 0.52, rz - 1.6);
        const rail = new THREE.Mesh(railGeo, oakWoodMat);
        rail.position.set(px, 0.78, rz);
        this.decorGroup.add(p1, p2, rail);
      }
    }

    // Northern Enemy Siege Camp Banners framing enemy advance along north edge of dirt road
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.8, 6);
    for (const bx of [-9.4, -5.6, 5.6, 9.4]) {
      const bz = -20.5 + Math.abs(bx) * 0.14;
      const pole = new THREE.Mesh(poleGeo, slateStoneMat);
      pole.position.set(bx, 2.4, bz);
      this.add(pole);

      const warBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.2, 1, 3), enemyBannerMat);
      warBanner.position.set(bx, 3.6, bz + 0.12);
      this.banners.push({ mesh: warBanner, phase: bx * 0.6 });
      this.add(warBanner);
    }

    // 3D Instanced Grass Blade Tufts on BOTH Left and Right sides of the brown dirt road ("2 bên là cỏ")
    const tuftCount = this.isSoftwareGl ? 140 : 420;
    const tuftGeo = new THREE.ConeGeometry(0.16, 0.52, 4);
    tuftGeo.translate(0, 0.26, 0);
    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    });
    const tuftIm = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    const grassPalette = [0x3ca338, 0x4fb842, 0x67cc4e, 0x2d8230, 0x84cc16];
    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();

    let tIdx = 0;
    for (let i = 0; i < tuftCount * 2 && tIdx < tuftCount; i++) {
      // Pseudo-random deterministic scatter strictly on left & right grass fields (|x| > 5.7)
      const s1 = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 78.233 + 9.3) * 29432.1234;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 39.425 + 1.7) * 19384.5123;
      const r3 = s3 - Math.floor(s3);

      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (5.9 + r1 * 21.5);
      const z = 14.5 - r2 * 44.0;
      const sc = 0.75 + r3 * 0.95;

      dummy.position.set(x, 0, z);
      dummy.rotation.set((r3 - 0.5) * 0.22, r1 * Math.PI * 2, (r2 - 0.5) * 0.22);
      dummy.scale.set(sc * 1.15, sc, sc * 1.15);
      dummy.updateMatrix();
      tuftIm.setMatrixAt(tIdx, dummy.matrix);
      tmpCol.setHex(grassPalette[tIdx % grassPalette.length]);
      tuftIm.setColorAt(tIdx, tmpCol);
      tIdx++;
    }
    tuftIm.count = tIdx;
    tuftIm.instanceMatrix.needsUpdate = true;
    if (tuftIm.instanceColor) tuftIm.instanceColor.needsUpdate = true;
    tuftIm.computeBoundingSphere();
    this.decorGroup.add(tuftIm);

    // Wildflower Clusters dotting the grass fields on both sides
    const flowerCount = this.isSoftwareGl ? 45 : 130;
    const flowerGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const flowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const flowerIm = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    const flowerColors = [0xfef08a, 0xffffff, 0xfde047, 0xf9a8d4];
    for (let i = 0; i < flowerCount; i++) {
      const r1 = Math.abs(Math.sin(i * 45.12 + 0.7));
      const r2 = Math.abs(Math.cos(i * 19.83 + 2.1));
      const side = i % 2 === 0 ? -1 : 1;
      dummy.position.set(side * (6.2 + r1 * 18.0), 0.16, 13.5 - r2 * 38.0);
      dummy.rotation.set(0, r1 * 6.28, 0);
      dummy.scale.setScalar(0.8 + (i % 3) * 0.3);
      dummy.updateMatrix();
      flowerIm.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(flowerColors[i % flowerColors.length]);
      flowerIm.setColorAt(i, tmpCol);
    }
    flowerIm.instanceMatrix.needsUpdate = true;
    if (flowerIm.instanceColor) flowerIm.instanceColor.needsUpdate = true;
    flowerIm.computeBoundingSphere();
    this.decorGroup.add(flowerIm);

    // Stylized Anime Trees framing both outer grass meadows (|x| >= 16.5)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.9 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2e8b38, roughness: 0.85, flatShading: true });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.85, flatShading: true });
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.8, 7);
    const crownGeo = new THREE.DodecahedronGeometry(1.8, 1);

    const treeSpots: [number, number, number][] = [
      [-17.5, 9.0, 1.0],
      [17.8, 8.5, 1.1],
      [-21.0, 1.5, 1.25],
      [21.2, 2.0, 1.15],
      [-18.0, -7.5, 1.05],
      [18.2, -8.0, 1.2],
      [-23.5, -16.5, 1.35],
      [23.0, -17.0, 1.3],
      [-16.5, -26.0, 1.25],
      [16.8, -25.5, 1.2],
      [-28.0, -28.0, 1.5],
      [28.5, -28.5, 1.45],
    ];
    treeSpots.forEach(([tx, tz, sc], idx) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(sc);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.4;
      trunk.castShadow = !this.isSoftwareGl;

      const c1 = new THREE.Mesh(crownGeo, idx % 2 === 0 ? leafMat1 : leafMat2);
      c1.position.set(0, 3.6, 0);
      c1.scale.set(1.15, 0.95, 1.15);
      c1.castShadow = !this.isSoftwareGl;

      const c2 = new THREE.Mesh(crownGeo, leafMat2);
      c2.position.set(0.75, 3.0, 0.55);
      c2.scale.set(0.78, 0.72, 0.78);

      const c3 = new THREE.Mesh(crownGeo, leafMat1);
      c3.position.set(-0.7, 3.1, -0.45);
      c3.scale.set(0.75, 0.7, 0.75);

      tree.add(trunk, c1, c2, c3);
      this.decorGroup.add(tree);
    });

    // Distant Anime Horizon Mountains framing the kingdom valley
    const farMtnMat = new THREE.MeshBasicMaterial({ color: 0x5c82ad, fog: true });
    const midMtnMat = new THREE.MeshBasicMaterial({ color: 0x3b6951, fog: true });
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const rM = 96 + (i % 3) * 8;
      const mh = 18 + (i % 4) * 5;
      const mw = 18 + (i % 3) * 6;
      const mtn = new THREE.Mesh(
        new THREE.ConeGeometry(mw, mh, 5),
        Math.sin(ang) < 0 ? farMtnMat : midMtnMat
      );
      mtn.position.set(Math.cos(ang) * rM, mh * 0.42, Math.sin(ang) * rM);
      mtn.rotation.y = ang + i * 0.35;
      this.decorGroup.add(mtn);
    }
  }

  public setLowDetail(low: boolean, stripHeavy: boolean) {
    this.decorGroup.visible = !low;
    if (this.dirtRoadMat) {
      this.dirtRoadMat.normalMap = stripHeavy ? null : (this.dirtMaps?.normalMap ?? null);
      this.dirtRoadMat.roughnessMap = stripHeavy ? null : (this.dirtMaps?.roughnessMap ?? null);
      this.dirtRoadMat.envMapIntensity = stripHeavy ? 0 : 0.3;
      this.dirtRoadMat.needsUpdate = true;
    }
    if (this.grassGroundMat) {
      this.grassGroundMat.normalMap = stripHeavy ? null : (this.grassMaps?.normalMap ?? null);
      this.grassGroundMat.roughnessMap = stripHeavy ? null : (this.grassMaps?.roughnessMap ?? null);
      this.grassGroundMat.envMapIntensity = stripHeavy ? 0 : 0.35;
      this.grassGroundMat.needsUpdate = true;
    }
  }

  public setGateState(hpRatio: number, shakeTimer: number, hitFlashTimer: number) {
    this.hpRatio = THREE.MathUtils.clamp(hpRatio, 0, 1);
    this.shakeTimer = shakeTimer;
    this.hitFlashTimer = hitFlashTimer;
  }

  public update(dt: number, particles?: ParticleSystem) {
    if (!this.visible) return;
    this.elapsed += dt;

    // Color feedback of Castle Gate Ward based on remaining HP
    if (this.hitFlashTimer > 0) {
      this.gateWardMat.color.setHex(0xffffff);
      this.gateWardMat.opacity = 0.48;
      this.gateRuneRingMat.color.setHex(0xfef08a);
    } else if (this.hpRatio > 0.5) {
      this.gateWardMat.color.setHex(0x38bdf8);
      this.gateWardMat.opacity = 0.18 + Math.sin(this.elapsed * 3.2) * 0.05;
      this.gateRuneRingMat.color.setHex(0x38bdf8);
    } else if (this.hpRatio > 0.25) {
      this.gateWardMat.color.setHex(0xf59e0b);
      this.gateWardMat.opacity = 0.24 + Math.sin(this.elapsed * 5.0) * 0.07;
      this.gateRuneRingMat.color.setHex(0xf59e0b);
    } else {
      this.gateWardMat.color.setHex(0xef4444);
      this.gateWardMat.opacity = 0.28 + Math.abs(Math.sin(this.elapsed * 8.5)) * 0.14;
      this.gateRuneRingMat.color.setHex(0xef4444);
    }

    // Subtle Gate impact shudder
    if (this.shakeTimer > 0) {
      const amp = Math.min(0.14, this.shakeTimer * 0.4);
      this.gateDoorsGroup.position.x = (Math.random() - 0.5) * amp;
      this.gateDoorsGroup.position.y = Math.random() * amp * 0.35;
      this.portcullisGroup.position.x = (Math.random() - 0.5) * amp * 0.7;
    } else {
      this.gateDoorsGroup.position.set(0, 0, SIEGE_GATE_Z + 1.6);
      this.portcullisGroup.position.set(0, 0, SIEGE_GATE_Z + 0.88);
    }

    // Torch flicker, pillar ward crystal spin, & war banner flutter
    for (const tf of this.torchFlames) {
      const s = 0.88 + Math.sin(this.elapsed * 10 + tf.phase) * 0.16;
      tf.mesh.scale.set(1, s, 1);
      tf.mesh.position.y = tf.baseY + (s - 1) * 0.22;
    }
    for (const b of this.banners) {
      b.mesh.rotation.x = Math.sin(this.elapsed * 2.8 + b.phase) * 0.08;
    }
    for (const pc of this.pillarCrystals) {
      pc.mesh.rotation.y += dt * 1.4;
      pc.mesh.position.y = pc.baseY + Math.sin(this.elapsed * 2.6 + pc.phase) * 0.16;
    }

    if (particles && this.hpRatio > 0 && Math.random() < dt * 3.5) {
      particles.spawnMote(
        new THREE.Vector3((Math.random() - 0.5) * 7.6, 0.3 + Math.random() * 2.4, SIEGE_GATE_Z - 0.1),
        new THREE.Vector3(0, 0.9, -0.35),
        this.hpRatio > 0.5 ? 0x38bdf8 : this.hpRatio > 0.25 ? 0xf59e0b : 0xef4444,
        0.55,
        -0.2
      );
    }
  }
}
