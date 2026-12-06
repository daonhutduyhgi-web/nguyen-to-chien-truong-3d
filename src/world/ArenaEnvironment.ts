import * as THREE from 'three';
import * as xb from 'xrblocks';
import {
  ARENA_RADIUS,
  ARENA_THEMES,
  ELEMENT_LIGHTING_PROFILES,
  SKY_SANCTUM_PILLAR_RADIUS,
} from '../constants';
import { ParticleSystem } from '../combat/ParticleSystem';
import {
  createAnimeGrassTextures,
  createArenaFloorTexture,
  createCarvedStoneTextures,
  createCliffRockTextures,
  createScoreboardTexture,
  createSiegeDirtRoadTextures,
  createTerrainTextures,
} from '../render/ProceduralTextures';
import { ArenaTheme, ElementLightingProfile, ElementType, SacredBeastId } from '../types';
import { BeastEnvironmentFX } from './BeastEnvironmentFX';
import { SiegeFortress } from './SiegeFortress';

interface LightingSnapshot {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunSize: number;
  starIntensity: number;
  keyLightColor: THREE.Color;
  keyLightIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  floorTint: THREE.Color;
  travertineColor: THREE.Color;
  seatStepColor: THREE.Color;
  outerTerrainColor: THREE.Color;
  accentColor: THREE.Color;
}

const _cTmp = new THREE.Color();
const _cTmp2 = new THREE.Color();
const _vTmp = new THREE.Vector3();
const _crowdDummy = new THREE.Object3D();

function createEmptyLightingSnapshot(): LightingSnapshot {
  return {
    skyTop: new THREE.Color(0x2563eb),
    skyHorizon: new THREE.Color(0xfdba74),
    fogColor: new THREE.Color(0xc29b78),
    fogDensity: 0.0085,
    sunDir: new THREE.Vector3(0.45, 0.72, 0.42).normalize(),
    sunColor: new THREE.Color(0xfff1d6),
    sunSize: 0.9955,
    starIntensity: 0,
    keyLightColor: new THREE.Color(0xfff1d6),
    keyLightIntensity: 2.8,
    hemiSkyColor: new THREE.Color(0xbae6fd),
    hemiGroundColor: new THREE.Color(0x78350f),
    hemiIntensity: 1.15,
    rimColor: new THREE.Color(0xf59e0b),
    rimIntensity: 0.95,
    floorTint: new THREE.Color(0xffffff),
    travertineColor: new THREE.Color(0xb8aa93),
    seatStepColor: new THREE.Color(0x9a8d79),
    outerTerrainColor: new THREE.Color(0x4b443b),
    accentColor: new THREE.Color(0xf59e0b),
  };
}

function copyLightingSnapshot(dst: LightingSnapshot, src: LightingSnapshot) {
  dst.skyTop.copy(src.skyTop);
  dst.skyHorizon.copy(src.skyHorizon);
  dst.fogColor.copy(src.fogColor);
  dst.fogDensity = src.fogDensity;
  dst.sunDir.copy(src.sunDir);
  dst.sunColor.copy(src.sunColor);
  dst.sunSize = src.sunSize;
  dst.starIntensity = src.starIntensity;
  dst.keyLightColor.copy(src.keyLightColor);
  dst.keyLightIntensity = src.keyLightIntensity;
  dst.hemiSkyColor.copy(src.hemiSkyColor);
  dst.hemiGroundColor.copy(src.hemiGroundColor);
  dst.hemiIntensity = src.hemiIntensity;
  dst.rimColor.copy(src.rimColor);
  dst.rimIntensity = src.rimIntensity;
  dst.floorTint.copy(src.floorTint);
  dst.travertineColor.copy(src.travertineColor);
  dst.seatStepColor.copy(src.seatStepColor);
  dst.outerTerrainColor.copy(src.outerTerrainColor);
  dst.accentColor.copy(src.accentColor);
}

export class ArenaEnvironment extends xb.Script {
  private currentTheme: ArenaTheme = 'colosseum';
  private primaryElement: ElementType = 'water';
  private secondaryElement: ElementType | null = null;
  private elementalLightingEnabled = true;
  private initialized = false;

  private isSoftwareGl = false;
  private maxAnisotropy = 4;
  private lowDetail = false;
  private mobileOptimized = false;

  private skyMat!: THREE.ShaderMaterial;
  private floorMesh!: THREE.Mesh;
  private floorMat!: THREE.MeshStandardMaterial;
  private podiumWallMat!: THREE.MeshStandardMaterial;
  private travertineMat!: THREE.MeshStandardMaterial;
  private seatStepMat!: THREE.MeshStandardMaterial;
  private outerTerrainMat!: THREE.MeshStandardMaterial;
  private sandstoneMat: THREE.MeshStandardMaterial | null = null;
  private sandstoneDarkMat: THREE.MeshStandardMaterial | null = null;
  private stoneTrimMat: THREE.MeshStandardMaterial | null = null;
  private standStoneMat: THREE.MeshStandardMaterial | null = null;
  private standDarkMat: THREE.MeshStandardMaterial | null = null;
  private standTrimMat: THREE.MeshStandardMaterial | null = null;
  private sanctumPillarMat: THREE.MeshStandardMaterial | null = null;
  private crystalMat!: THREE.MeshStandardMaterial;
  private runeRingMat!: THREE.MeshBasicMaterial;

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private floorMaps: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } | null = null;
  private stoneMaps: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } | null = null;
  private terrainMaps: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } | null = null;
  private cliffMaps: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } | null = null;
  private siegeDirtMaps: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } | null = null;
  private siegeGrassMaps: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } | null = null;
  private scoreboardTex: THREE.CanvasTexture | null = null;

  private floatingBraziers: THREE.Mesh[] = [];
  private torchFlames: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  private romanGroup = new THREE.Group();
  private romanDecorGroup = new THREE.Group();
  private aquaGroup = new THREE.Group();
  private aquaDecorGroup = new THREE.Group();
  private skySanctumGroup = new THREE.Group();
  private skySanctumDecorGroup = new THREE.Group();
  private valleyEndGroup = new THREE.Group();
  private valleyEndDecorGroup = new THREE.Group();
  private cleanArenaGroup = new THREE.Group();
  private cleanArenaDecorGroup = new THREE.Group();
  private floatingStands: { group: THREE.Group; baseY: number; phase: number }[] = [];
  private sanctumFloorGlowMat: THREE.ShaderMaterial | null = null;
  private sanctumPillarGlowMat: THREE.ShaderMaterial | null = null;
  private aquaWaterMat: THREE.ShaderMaterial | null = null;
  private aquaCrowdMesh: THREE.InstancedMesh | null = null;
  private aquaCrowdHeads: THREE.InstancedMesh | null = null;
  private aquaCrowdBase: { x: number; y: number; z: number; phase: number; rotY: number }[] = [];
  private valleyWaterMat: THREE.ShaderMaterial | null = null;
  private valleyWaterfallMat: THREE.ShaderMaterial | null = null;
  private valleyCliffMat: THREE.MeshStandardMaterial | null = null;
  private valleyStatueMat: THREE.MeshStandardMaterial | null = null;
  private valleyMistPuffs: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
  private cleanFireRingMat: THREE.ShaderMaterial | null = null;
  private cleanTorchFlameMat: THREE.ShaderMaterial | null = null;
  private cleanFloorGlowMat: THREE.ShaderMaterial | null = null;
  private cleanTorchHalos: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  private elapsed = 0;

  private currentLighting = createEmptyLightingSnapshot();
  private targetLighting = createEmptyLightingSnapshot();
  private fogRef: THREE.FogExp2 | null = null;
  private bgColorRef = new THREE.Color();
  private lightningPulse = 0;
  private nextLightningAt = 3.2;
  private bossBeastId: SacredBeastId | null = null;
  private beastEnvFx!: BeastEnvironmentFX;
  private siegeFortress!: SiegeFortress;
  private siegeModeEnabled = false;
  private sanctumCenterPillarGroup = new THREE.Group();

  constructor(isSoftwareGl: boolean, maxAnisotropy: number) {
    super();
    this.isSoftwareGl = isSoftwareGl;
    this.maxAnisotropy = maxAnisotropy;
  }

  public init() {
    this.stoneMaps = createCarvedStoneTextures(this.maxAnisotropy);
    this.terrainMaps = createTerrainTextures(this.maxAnisotropy);
    this.cliffMaps = createCliffRockTextures(this.maxAnisotropy);
    this.siegeDirtMaps = createSiegeDirtRoadTextures(this.maxAnisotropy);
    this.siegeGrassMaps = createAnimeGrassTextures(this.maxAnisotropy);
    this.buildLights();
    this.buildSkyDome();
    this.add(this.romanGroup);
    this.romanGroup.add(this.romanDecorGroup);
    this.add(this.aquaGroup);
    this.aquaGroup.add(this.aquaDecorGroup);
    this.add(this.skySanctumGroup);
    this.skySanctumGroup.add(this.skySanctumDecorGroup);
    this.add(this.valleyEndGroup);
    this.valleyEndGroup.add(this.valleyEndDecorGroup);
    this.add(this.cleanArenaGroup);
    this.cleanArenaGroup.add(this.cleanArenaDecorGroup);
    this.buildArenaPlatform();
    this.buildRomanColosseumStructure();
    this.buildAquaColosseumStructure();
    this.buildSkySanctumStructure();
    this.buildValleyEndStructure();
    this.buildCleanArenaStructure();
    this.beastEnvFx = new BeastEnvironmentFX(this.isSoftwareGl);
    this.add(this.beastEnvFx);
    this.siegeFortress = new SiegeFortress(
      this.stoneMaps,
      this.siegeDirtMaps,
      this.siegeGrassMaps,
      this.isSoftwareGl
    );
    this.add(this.siegeFortress);
    this.initialized = true;
    this.applyTheme(this.currentTheme);
    this.recomputeTargetLighting(true);
    if (this.lowDetail) this.setLowDetail(true);
  }

  private buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x78350f, 1.15);
    this.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.8);
    this.keyLight.position.set(22, 34, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 115;
    const d = 34;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xf59e0b, 0.95);
    this.rimLight.position.set(-24, 16, -24);
    this.add(this.rimLight);
  }

  private buildSkyDome() {
    const skyGeo = new THREE.SphereGeometry(150, 32, 24);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x2563eb) },
        uHorizonColor: { value: new THREE.Color(0xfdba74) },
        uAccent: { value: new THREE.Color(0xf59e0b) },
        uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.42).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1d6) },
        uSunSize: { value: 0.9955 },
        uStarIntensity: { value: 0.0 },
        uFlash: { value: 0.0 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uAccent;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunSize;
        uniform float uStarIntensity;
        uniform float uFlash;
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          float horizonBand = pow(max(1.0 - abs(dir.y), 0.0001), 3.0);
          vec3 col = mix(uHorizonColor, uTopColor, smoothstep(0.02, 0.74, h));

          float shimmer = 0.5 + 0.5 * sin(dir.x * 5.5 + uTime * 0.35 + dir.z * 4.5);
          col += uAccent * horizonBand * shimmer * 0.14;

          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0001);
          float sunCorona = pow(sunDot, 10.0) * 0.32 + pow(sunDot, 48.0) * 0.45;
          float sunDisc = smoothstep(uSunSize - 0.0018, uSunSize + 0.0008, sunDot);
          col += uSunColor * (sunCorona + sunDisc * 1.25);

          if (uStarIntensity > 0.01 && dir.y > 0.08) {
            vec2 starUv = dir.xz / (dir.y + 0.35) * 42.0;
            vec2 cell = floor(starUv);
            vec2 f = fract(starUv) - 0.5;
            float rnd = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
            if (rnd > 0.965) {
              float d = length(f);
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + rnd * 40.0);
              float star = smoothstep(0.16, 0.02, d) * smoothstep(0.08, 0.35, dir.y) * twinkle;
              col += vec3(0.85, 0.94, 1.0) * star * uStarIntensity;
            }
          }

          col += uAccent * uFlash * (0.25 + 0.45 * horizonBand);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    skyMesh.name = 'SkyDome';
    this.add(skyMesh);
  }

  private buildArenaPlatform() {
    // Main sand/stone battle floor (top at y = 0) with full PBR normal + roughness maps
    const floorGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.5, 1.2, 64);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.06,
      normalScale: new THREE.Vector2(0.85, 0.85),
      envMapIntensity: 0.75,
    });
    const floor = new THREE.Mesh(floorGeo, this.floorMat);
    floor.position.y = -0.6;
    floor.receiveShadow = !this.isSoftwareGl;
    floor.name = 'ArenaFloor';
    this.floorMesh = floor;
    this.add(floor);

    // Inner terracotta/carved stone podium wall surrounding the combat pit (Roman Colosseum)
    this.podiumWallMat = new THREE.MeshStandardMaterial({
      color: 0x8b261d,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.92,
      metalness: 0.08,
      envMapIntensity: 0.65,
      side: THREE.BackSide,
    });
    const podiumGeo = new THREE.CylinderGeometry(
      ARENA_RADIUS + 0.65,
      ARENA_RADIUS + 0.55,
      2.2,
      64,
      1,
      true
    );
    const podiumInner = new THREE.Mesh(podiumGeo, this.podiumWallMat);
    podiumInner.position.y = 1.1;
    podiumInner.receiveShadow = !this.isSoftwareGl;
    this.romanGroup.add(podiumInner);

    // Sculpted travertine cap rail on top of the red podium wall
    const railGeo = new THREE.TorusGeometry(ARENA_RADIUS + 0.6, 0.36, 10, 64);
    railGeo.rotateX(Math.PI / 2);
    this.travertineMat = new THREE.MeshStandardMaterial({
      color: 0xb8aa93,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.95,
      metalness: 0.05,
      envMapIntensity: 0.7,
    });
    const rail = new THREE.Mesh(railGeo, this.travertineMat);
    rail.position.y = 2.2;
    rail.castShadow = !this.isSoftwareGl;
    rail.receiveShadow = !this.isSoftwareGl;
    this.romanGroup.add(rail);

    // Subtle arena boundary ring on floor
    const runeGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.35, ARENA_RADIUS - 0.1, 64);
    runeGeo.rotateX(-Math.PI / 2);
    this.runeRingMat = new THREE.MeshBasicMaterial({
      color: 0x991b1b,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const runeMesh = new THREE.Mesh(runeGeo, this.runeRingMat);
    runeMesh.position.y = 0.025;
    this.romanGroup.add(runeMesh);

    // Flat paved stone apron underneath the Colosseum stands
    const apronGeo = new THREE.CylinderGeometry(ARENA_RADIUS + 15.5, ARENA_RADIUS + 16, 1.4, 64);
    const apron = new THREE.Mesh(apronGeo, this.travertineMat);
    apron.position.y = -0.78;
    apron.receiveShadow = !this.isSoftwareGl;
    this.romanGroup.add(apron);

    // Undulating exterior terrain fading naturally into atmospheric fog
    const terrainGeo = new THREE.RingGeometry(ARENA_RADIUS + 11.5, 148, 72, 16);
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tPos.count; i++) {
      const vx = tPos.getX(i);
      const vz = tPos.getZ(i);
      const dist = Math.hypot(vx, vz);
      const edgeT = THREE.MathUtils.clamp((dist - (ARENA_RADIUS + 14)) / 42, 0, 1);
      const undulation =
        (Math.sin(vx * 0.055) * Math.cos(vz * 0.052) * 3.8 +
          Math.sin((vx + vz) * 0.09) * 1.6) *
        edgeT;
      tPos.setY(i, -1.25 + undulation + edgeT * 1.4);
    }
    terrainGeo.computeVertexNormals();

    this.outerTerrainMat = new THREE.MeshStandardMaterial({
      color: 0x4b443b,
      map: this.terrainMaps?.map ?? null,
      normalMap: this.terrainMaps?.normalMap ?? null,
      roughnessMap: this.terrainMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.98,
      metalness: 0.03,
      envMapIntensity: 0.45,
    });
    const outerGround = new THREE.Mesh(terrainGeo, this.outerTerrainMat);
    outerGround.receiveShadow = !this.isSoftwareGl;
    this.romanGroup.add(outerGround);
  }

  private buildRomanColosseumStructure() {
    this.seatStepMat = new THREE.MeshStandardMaterial({
      color: 0x9c8e78,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.96,
      metalness: 0.04,
      envMapIntensity: 0.6,
    });
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });

    // 1. Multi-tiered stepped stadium seating (cavea) rising around the arena
    const tierCount = 6;
    for (let t = 0; t < tierCount; t++) {
      const innerR = ARENA_RADIUS + 0.9 + t * 1.85;
      const outerR = innerR + 1.9;
      const stepY = 2.1 + t * 1.15;
      const stepHeight = 1.25;

      const pts = [
        new THREE.Vector2(innerR, 0),
        new THREE.Vector2(outerR, 0),
        new THREE.Vector2(outerR, stepHeight),
        new THREE.Vector2(innerR, stepHeight),
        new THREE.Vector2(innerR, 0),
      ];
      const tierGeo = new THREE.LatheGeometry(pts, 48);
      const tierMesh = new THREE.Mesh(tierGeo, t % 2 === 0 ? this.seatStepMat : this.travertineMat);
      tierMesh.position.y = stepY - 0.1;
      tierMesh.receiveShadow = !this.isSoftwareGl;
      tierMesh.castShadow = !this.isSoftwareGl;
      this.romanGroup.add(tierMesh);
    }

    // 2. Outer Colosseum Two-Story Arched Stone Facade + Recessed Vaulted Shadow Backing
    const bayCount = 40;
    const facadeRadius = ARENA_RADIUS + 12.6;

    const arcadeBackingMat = new THREE.MeshStandardMaterial({
      color: 0x1e1812,
      roughness: 0.95,
      metalness: 0.02,
      side: THREE.BackSide,
    });
    const arcadeBacking = new THREE.Mesh(
      new THREE.CylinderGeometry(facadeRadius + 1.15, facadeRadius + 1.15, 11.4, 48, 1, true),
      arcadeBackingMat
    );
    arcadeBacking.position.y = 5.4;
    this.romanGroup.add(arcadeBacking);

    // Upper stepped entablature cornice crowning the Colosseum wall
    const cornicePts = [
      new THREE.Vector2(facadeRadius - 1.25, 0),
      new THREE.Vector2(facadeRadius + 1.45, 0),
      new THREE.Vector2(facadeRadius + 1.65, 0.7),
      new THREE.Vector2(facadeRadius + 1.25, 1.35),
      new THREE.Vector2(facadeRadius - 1.05, 1.35),
      new THREE.Vector2(facadeRadius - 1.25, 0),
    ];
    const corniceMesh = new THREE.Mesh(new THREE.LatheGeometry(cornicePts, 48), this.travertineMat);
    corniceMesh.position.y = 11.15;
    corniceMesh.castShadow = !this.isSoftwareGl;
    corniceMesh.receiveShadow = !this.isSoftwareGl;
    this.romanGroup.add(corniceMesh);

    const pierGeo = new THREE.BoxGeometry(1.15, 11.4, 2.2);
    const piers = new THREE.InstancedMesh(pierGeo, this.travertineMat, bayCount);
    piers.castShadow = !this.isSoftwareGl;
    piers.receiveShadow = !this.isSoftwareGl;

    const archLintelGeo = new THREE.BoxGeometry(2.45, 1.4, 2.3);
    const lowerLintels = new THREE.InstancedMesh(archLintelGeo, this.travertineMat, bayCount);
    const upperLintels = new THREE.InstancedMesh(archLintelGeo, this.travertineMat, bayCount);
    lowerLintels.castShadow = !this.isSoftwareGl;
    upperLintels.castShadow = !this.isSoftwareGl;

    const archCurveGeo = new THREE.TorusGeometry(0.78, 0.28, 6, 12, Math.PI);
    const lowerArches = new THREE.InstancedMesh(archCurveGeo, this.seatStepMat, bayCount);
    const upperArches = new THREE.InstancedMesh(archCurveGeo, this.seatStepMat, bayCount);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < bayCount; i++) {
      const a = (i / bayCount) * Math.PI * 2;
      const midA = ((i + 0.5) / bayCount) * Math.PI * 2;

      dummy.position.set(Math.cos(a) * facadeRadius, 5.2, Math.sin(a) * facadeRadius);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      piers.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.cos(midA) * facadeRadius, 5.1, Math.sin(midA) * facadeRadius);
      dummy.rotation.set(0, -midA + Math.PI / 2, 0);
      dummy.updateMatrix();
      lowerLintels.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.cos(midA) * facadeRadius, 10.5, Math.sin(midA) * facadeRadius);
      dummy.updateMatrix();
      upperLintels.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.cos(midA) * facadeRadius, 3.6, Math.sin(midA) * facadeRadius);
      dummy.rotation.set(0, -midA + Math.PI / 2, 0);
      dummy.updateMatrix();
      lowerArches.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.cos(midA) * facadeRadius, 8.9, Math.sin(midA) * facadeRadius);
      dummy.updateMatrix();
      upperArches.setMatrixAt(i, dummy.matrix);
    }
    for (const im of [piers, lowerLintels, upperLintels, lowerArches, upperArches]) {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      this.romanGroup.add(im);
    }

    // 3. Four Cardinal Watchtowers / Imperial Boxes with fluted pilasters
    const towerGeo = new THREE.BoxGeometry(4.2, 13.5, 4.2);
    const towerCapGeo = new THREE.BoxGeometry(4.7, 0.85, 4.7);
    const pilasterGeo = new THREE.CylinderGeometry(0.28, 0.34, 12.6, 10);
    const brazierGeo = new THREE.OctahedronGeometry(0.65, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const dist = facadeRadius - 0.4;
      const tx = Math.cos(a) * dist;
      const tz = Math.sin(a) * dist;

      const towerGroup = new THREE.Group();
      towerGroup.position.set(tx, 0, tz);
      towerGroup.rotation.y = -a;

      const tower = new THREE.Mesh(towerGeo, this.travertineMat);
      tower.position.y = 6.2;
      tower.castShadow = !this.isSoftwareGl;
      tower.receiveShadow = !this.isSoftwareGl;

      const cap = new THREE.Mesh(towerCapGeo, this.seatStepMat);
      cap.position.y = 13.1;

      const pilL = new THREE.Mesh(pilasterGeo, this.seatStepMat);
      pilL.position.set(-1.95, 6.1, -1.95);
      const pilR = new THREE.Mesh(pilasterGeo, this.seatStepMat);
      pilR.position.set(-1.95, 6.1, 1.95);
      towerGroup.add(tower, cap, pilL, pilR);
      this.romanGroup.add(towerGroup);

      const brazier = new THREE.Mesh(brazierGeo, this.crystalMat);
      brazier.position.set(tx, 14.3, tz);
      brazier.userData.phase = i * 1.2;
      this.floatingBraziers.push(brazier);
      this.romanDecorGroup.add(brazier);
    }

    // 4. Eight Grounded Stone Torch Braziers along the inner podium rail
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c1e,
      roughness: 0.38,
      metalness: 0.82,
    });
    const pedGeo = new THREE.CylinderGeometry(0.32, 0.46, 0.95, 10);
    const bowlGeo = new THREE.CylinderGeometry(0.52, 0.24, 0.36, 12);
    const flameGeo = new THREE.ConeGeometry(0.28, 0.85, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const r = ARENA_RADIUS + 0.65;
      const bx = Math.cos(a) * r;
      const bz = Math.sin(a) * r;

      const ped = new THREE.Mesh(pedGeo, this.travertineMat);
      ped.position.set(bx, 2.65, bz);
      ped.castShadow = !this.isSoftwareGl;

      const bowl = new THREE.Mesh(bowlGeo, bronzeMat);
      bowl.position.set(bx, 3.25, bz);

      const flame = new THREE.Mesh(flameGeo, this.crystalMat);
      flame.position.set(bx, 3.72, bz);
      this.torchFlames.push({ mesh: flame, baseY: 3.72, phase: i * 0.85 });

      this.romanDecorGroup.add(ped, bowl, flame);
    }

    // 5. Exterior Weathered Boulders & Distant Ruin Pillars & Mediterranean Cypress Trees
    const ruinGeo = new THREE.BoxGeometry(5.5, 4.5, 4.5);
    const ruinCount = 24;
    const ruins = new THREE.InstancedMesh(ruinGeo, this.seatStepMat, ruinCount);
    for (let i = 0; i < ruinCount; i++) {
      const a = (i / ruinCount) * Math.PI * 2 + 0.15;
      const d = 52 + (i % 3) * 14;
      const sH = 0.6 + Math.random() * 1.2;
      dummy.position.set(Math.cos(a) * d, -0.4 + sH * 1.5, Math.sin(a) * d);
      dummy.rotation.set(0, a + Math.random() * 0.4, 0);
      dummy.scale.set(1 + Math.random() * 0.8, sH, 1 + Math.random() * 0.8);
      dummy.updateMatrix();
      ruins.setMatrixAt(i, dummy.matrix);
    }
    ruins.instanceMatrix.needsUpdate = true;
    ruins.computeBoundingSphere();
    this.romanDecorGroup.add(ruins);

    // Exterior cypress trees & boulders along rolling hills
    const cypressCount = 36;
    const cypressFoliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    });
    const cypressGeo = new THREE.ConeGeometry(1.15, 7.2, 7);
    const cypressMesh = new THREE.InstancedMesh(cypressGeo, cypressFoliageMat, cypressCount);
    const treeColor = new THREE.Color();
    for (let i = 0; i < cypressCount; i++) {
      const a = (i / cypressCount) * Math.PI * 2 + (i % 2) * 0.08;
      const d = 48 + (i % 5) * 11;
      const sx = Math.cos(a) * d;
      const sz = Math.sin(a) * d;
      const sc = 0.85 + (i % 4) * 0.28;
      dummy.position.set(sx, 2.2 * sc, sz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      cypressMesh.setMatrixAt(i, dummy.matrix);
      treeColor.setHSL(0.28 + (i % 3) * 0.02, 0.34, 0.22 + (i % 4) * 0.03);
      cypressMesh.setColorAt(i, treeColor);
    }
    cypressMesh.instanceMatrix.needsUpdate = true;
    if (cypressMesh.instanceColor) cypressMesh.instanceColor.needsUpdate = true;
    cypressMesh.computeBoundingSphere();
    this.romanDecorGroup.add(cypressMesh);

    const boulderCount = 28;
    const boulderGeo = new THREE.DodecahedronGeometry(1.6, 0);
    const boulderMesh = new THREE.InstancedMesh(boulderGeo, this.seatStepMat, boulderCount);
    for (let i = 0; i < boulderCount; i++) {
      const a = (i / boulderCount) * Math.PI * 2 + 0.24;
      const d = 44 + (i % 4) * 9.5;
      const sc = 0.7 + (i % 3) * 0.45;
      dummy.position.set(Math.cos(a) * d, -0.35, Math.sin(a) * d);
      dummy.rotation.set(i * 0.4, a, i * 0.2);
      dummy.scale.set(sc * 1.3, sc * 0.7, sc);
      dummy.updateMatrix();
      boulderMesh.setMatrixAt(i, dummy.matrix);
    }
    boulderMesh.instanceMatrix.needsUpdate = true;
    boulderMesh.computeBoundingSphere();
    this.romanDecorGroup.add(boulderMesh);
  }

  private buildAquaColosseumStructure() {
    this.aquaGroup.visible = false;

    const sandstoneMat = new THREE.MeshStandardMaterial({
      color: 0xc9a362,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.9,
      metalness: 0.05,
      envMapIntensity: 0.7,
    });
    const sandstoneDarkMat = new THREE.MeshStandardMaterial({
      color: 0x9b7941,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.94,
      metalness: 0.04,
      envMapIntensity: 0.6,
    });
    const stoneTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe6d2a4,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.85,
      metalness: 0.06,
      envMapIntensity: 0.75,
    });
    this.sandstoneMat = sandstoneMat;
    this.sandstoneDarkMat = sandstoneDarkMat;
    this.stoneTrimMat = stoneTrimMat;
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.82,
      envMapIntensity: 1.0,
    });
    const archVoidMat = new THREE.MeshBasicMaterial({ color: 0x1e160d });

    // 1. Stone pedestal wall dropping from circular island into blue water moat
    const islandWallGeo = new THREE.CylinderGeometry(
      ARENA_RADIUS + 0.45,
      ARENA_RADIUS + 0.95,
      2.6,
      64,
      1,
      false
    );
    const islandWall = new THREE.Mesh(islandWallGeo, sandstoneDarkMat);
    islandWall.position.y = -1.32;
    islandWall.receiveShadow = !this.isSoftwareGl;
    this.aquaGroup.add(islandWall);

    // Subtle stone ring lip around platform edge (flush with y = 0)
    const rimGeo = new THREE.TorusGeometry(ARENA_RADIUS + 0.25, 0.28, 10, 64);
    rimGeo.rotateX(Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, stoneTrimMat);
    rimMesh.position.y = -0.08;
    this.aquaGroup.add(rimMesh);

    // 2. Crystal Blue / Turquoise Water Moat surrounding the fighting island
    this.aquaWaterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vWorldXZ;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vWorldXZ;
        void main() {
          float r = length(vWorldXZ);
          vec2 p = vWorldXZ * 0.16;
          float w1 = sin(p.x * 2.1 + uTime * 1.4 + cos(p.y * 1.9 - uTime * 1.1));
          float w2 = cos(p.y * 2.6 - uTime * 1.2 + sin(p.x * 2.2 + uTime * 0.9));
          float caustic = smoothstep(0.35, 1.0, (w1 + w2) * 0.5 + 0.35);

          vec3 deepCol = vec3(0.02, 0.34, 0.66);
          vec3 brightCol = vec3(0.14, 0.68, 0.94);
          vec3 foamCol = vec3(0.68, 0.93, 1.0);

          vec3 col = mix(deepCol, brightCol, 0.48 + 0.32 * (w1 * 0.5 + 0.5));
          col += foamCol * caustic * 0.22;

          // Subtle ring foam close to the stone island edge
          float edgeFoam = smoothstep(24.6, 22.8, r);
          col = mix(col, foamCol, edgeFoam * 0.32);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const waterGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.5, 55, 72, 4);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, this.aquaWaterMat);
    waterMesh.position.y = -1.45;
    this.aquaGroup.add(waterMesh);

    // Outer solid ground under and outside colosseum
    const outerGround = new THREE.Mesh(
      new THREE.CylinderGeometry(135, 140, 2, 48),
      sandstoneDarkMat
    );
    outerGround.position.y = -3.1;
    this.aquaGroup.add(outerGround);

    // 3. Four Orthogonal Iron-Grate Bridges across the water moat (+Z, -Z, +X, -X)
    const bridgeLength = 31.5;
    const bridgeStartR = ARENA_RADIUS + 0.15;
    const bridgeCenterR = bridgeStartR + bridgeLength * 0.5;
    const bridgeWidth = 4.6;
    const railGeo = new THREE.BoxGeometry(0.18, 0.32, bridgeLength);
    const slatGeo = new THREE.BoxGeometry(bridgeWidth, 0.12, 0.24);
    const longBarGeo = new THREE.BoxGeometry(0.14, 0.1, bridgeLength);

    for (let b = 0; b < 4; b++) {
      const ang = (b * Math.PI) / 2;
      const bridgeGroup = new THREE.Group();
      bridgeGroup.rotation.y = ang;

      // Side rails & longitudinal beams
      for (const sx of [-bridgeWidth * 0.5, bridgeWidth * 0.5]) {
        const sideBeam = new THREE.Mesh(railGeo, steelMat);
        sideBeam.position.set(sx, -0.58, bridgeCenterR);
        bridgeGroup.add(sideBeam);
      }
      for (const lx of [-1.2, 0, 1.2]) {
        const longBar = new THREE.Mesh(longBarGeo, steelMat);
        longBar.position.set(lx, -0.68, bridgeCenterR);
        bridgeGroup.add(longBar);
      }
      // Cross grate slats (transparent gaps showing the blue water underneath)
      const slatCount = 26;
      for (let s = 0; s <= slatCount; s++) {
        const slat = new THREE.Mesh(slatGeo, steelMat);
        slat.position.set(0, -0.66, bridgeStartR + (s / slatCount) * bridgeLength);
        bridgeGroup.add(slat);
      }

      // Stone support piers anchoring each bridge into the water moat
      const pierSupportGeo = new THREE.BoxGeometry(bridgeWidth + 0.4, 2.1, 1.35);
      for (const pierR of [bridgeStartR + 9.5, bridgeStartR + 21.5]) {
        const pier = new THREE.Mesh(pierSupportGeo, sandstoneDarkMat);
        pier.position.set(0, -1.72, pierR);
        bridgeGroup.add(pier);
      }
      this.aquaGroup.add(bridgeGroup);
    }

    // 4. Outer Stone Promenade Walk & Multi-Tiered Golden Sandstone Stands
    const outerWalkPts = [
      new THREE.Vector2(52.5, -2.0),
      new THREE.Vector2(56.5, -2.0),
      new THREE.Vector2(56.5, 0.2),
      new THREE.Vector2(52.5, 0.2),
      new THREE.Vector2(52.5, -2.0),
    ];
    const outerWalk = new THREE.Mesh(new THREE.LatheGeometry(outerWalkPts, 64), stoneTrimMat);
    outerWalk.receiveShadow = !this.isSoftwareGl;
    this.aquaGroup.add(outerWalk);

    const tierCount = 5;
    for (let t = 0; t < tierCount; t++) {
      const innerR = 55.8 + t * 3.1;
      const outerR = innerR + 3.2;
      const stepY = 0.2 + t * 2.35;
      const stepH = 2.45;
      const pts = [
        new THREE.Vector2(innerR, 0),
        new THREE.Vector2(outerR, 0),
        new THREE.Vector2(outerR, stepH),
        new THREE.Vector2(innerR, stepH),
        new THREE.Vector2(innerR, 0),
      ];
      const tier = new THREE.Mesh(
        new THREE.LatheGeometry(pts, 64),
        t % 2 === 0 ? sandstoneMat : sandstoneDarkMat
      );
      tier.position.y = stepY;
      tier.receiveShadow = !this.isSoftwareGl;
      this.aquaGroup.add(tier);
    }

    // Towering outer colosseum arched colonnade rim
    const wallCount = 36;
    const rimWallR = 72.2;
    const dummy = new THREE.Object3D();
    const pierIm = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.2, 16.5, 3.0),
      sandstoneMat,
      wallCount
    );
    const lintelIm = new THREE.InstancedMesh(
      new THREE.BoxGeometry(10.8, 2.5, 3.2),
      stoneTrimMat,
      wallCount
    );
    const vomitoriaIm = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.4, 2.2, 1.4),
      archVoidMat,
      wallCount
    );

    for (let i = 0; i < wallCount; i++) {
      const a = (i / wallCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * rimWallR, 15.5, Math.sin(a) * rimWallR);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pierIm.setMatrixAt(i, dummy.matrix);

      const midA = ((i + 0.5) / wallCount) * Math.PI * 2;
      dummy.position.set(Math.cos(midA) * rimWallR, 23.0, Math.sin(midA) * rimWallR);
      dummy.rotation.set(0, -midA + Math.PI / 2, 0);
      dummy.updateMatrix();
      lintelIm.setMatrixAt(i, dummy.matrix);

      // Dark arched tunnel portals midway up the stands
      const portalR = 62.6;
      dummy.position.set(Math.cos(midA) * portalR, 6.2, Math.sin(midA) * portalR);
      dummy.rotation.set(0, -midA + Math.PI / 2, 0);
      dummy.updateMatrix();
      vomitoriaIm.setMatrixAt(i, dummy.matrix);
    }
    for (const im of [pierIm, lintelIm, vomitoriaIm]) {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      this.aquaGroup.add(im);
    }

    // 5. Royal Gatehouse & Iconic 3-Panel Angled Scoreboard at North (-Z) edge
    const northGate = new THREE.Group();
    northGate.position.set(0, 0, -54.5);

    const podiumBase = new THREE.Mesh(new THREE.BoxGeometry(18, 4.2, 5.5), sandstoneMat);
    podiumBase.position.set(0, 2.0, 0);
    const gateArch = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 1.8), archVoidMat);
    gateArch.position.set(0, 2.0, 2.1);
    const gateTrimL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.6, 3.8), stoneTrimMat);
    gateTrimL.position.set(-4.2, 2.8, 0.6);
    const gateTrimR = gateTrimL.clone();
    gateTrimR.position.x = 4.2;
    northGate.add(podiumBase, gateArch, gateTrimL, gateTrimR);

    // 3-panel angled scoreboard Jumbotron with live arena crest screen texture
    this.scoreboardTex = createScoreboardTexture(this.maxAnisotropy);
    const screenFrameMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.72,
    });
    const screenFaceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.scoreboardTex,
      emissiveMap: this.scoreboardTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      roughness: 0.22,
    });
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0, 9.6, 0.4);
    const panels: { x: number; z: number; rotY: number; w: number }[] = [
      { x: -6.2, z: 1.0, rotY: 0.32, w: 5.4 },
      { x: 0, z: 0, rotY: 0, w: 6.4 },
      { x: 6.2, z: 1.0, rotY: -0.32, w: 5.4 },
    ];
    for (const p of panels) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.55, 5.1, 0.7), screenFrameMat);
      frame.position.set(p.x, 0, p.z);
      frame.rotation.y = p.rotY;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(p.w, 4.4), screenFaceMat);
      face.position.set(p.x, 0, p.z + Math.cos(p.rotY) * 0.37);
      face.position.x += Math.sin(p.rotY) * 0.37;
      face.rotation.y = p.rotY;
      boardGroup.add(frame, face);
    }
    northGate.add(boardGroup);
    this.aquaGroup.add(northGate);

    // 6. Colorful Cheering Crowd seated along the Colosseum tiers
    const crowdCount = 460;
    const bodyGeo = new THREE.CylinderGeometry(0.32, 0.38, 1.05, 6);
    const headGeo = new THREE.SphereGeometry(0.28, 7, 6);
    const crowdBodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const crowdHeadMat = new THREE.MeshLambertMaterial({ color: 0xf1c27d });
    this.aquaCrowdMesh = new THREE.InstancedMesh(bodyGeo, crowdBodyMat, crowdCount);
    this.aquaCrowdHeads = new THREE.InstancedMesh(headGeo, crowdHeadMat, crowdCount);
    const paletteHex = [
      0xef4444, 0xf59e0b, 0x38bdf8, 0x22c55e, 0xec4899, 0xa855f7, 0xf8fafc, 0xfb923c,
    ];
    const tmpColor = new THREE.Color();
    this.aquaCrowdBase = [];

    for (let i = 0; i < crowdCount; i++) {
      const tier = i % 4;
      // Leave small opening right behind the north royal gatehouse
      let ang = (i / crowdCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.05;
      if (Math.abs(Math.sin(ang) + 1) < 0.06 && Math.abs(Math.cos(ang)) < 0.28) {
        ang += 0.32;
      }
      const r = 56.8 + tier * 3.1 + (Math.random() - 0.5) * 1.1;
      const y = 2.95 + tier * 2.35;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const rotY = Math.atan2(-x, -z);
      const phase = Math.random() * Math.PI * 2;
      this.aquaCrowdBase.push({ x, y, z, phase, rotY });

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.aquaCrowdMesh.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(paletteHex[i % paletteHex.length]);
      this.aquaCrowdMesh.setColorAt(i, tmpColor);

      dummy.position.set(x, y + 0.78, z);
      dummy.updateMatrix();
      this.aquaCrowdHeads.setMatrixAt(i, dummy.matrix);
    }
    this.aquaCrowdMesh.instanceMatrix.needsUpdate = true;
    if (this.aquaCrowdMesh.instanceColor) this.aquaCrowdMesh.instanceColor.needsUpdate = true;
    this.aquaCrowdMesh.computeBoundingSphere();
    this.aquaCrowdHeads.instanceMatrix.needsUpdate = true;
    this.aquaCrowdHeads.computeBoundingSphere();
    this.aquaDecorGroup.add(this.aquaCrowdMesh, this.aquaCrowdHeads);

    // 7. Coastal sandstone cliff outcrops framing the exterior stadium
    const cliffCount = 22;
    const cliffMesh = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(3.2, 0),
      sandstoneDarkMat,
      cliffCount
    );
    for (let i = 0; i < cliffCount; i++) {
      const a = (i / cliffCount) * Math.PI * 2 + 0.14;
      const r = 82 + (i % 3) * 11;
      const sc = 0.8 + (i % 4) * 0.35;
      dummy.position.set(Math.cos(a) * r, -1.6 + sc * 1.4, Math.sin(a) * r);
      dummy.rotation.set(i * 0.25, a, 0);
      dummy.scale.set(sc * 1.4, sc * 0.85, sc);
      dummy.updateMatrix();
      cliffMesh.setMatrixAt(i, dummy.matrix);
    }
    cliffMesh.instanceMatrix.needsUpdate = true;
    cliffMesh.computeBoundingSphere();
    this.aquaDecorGroup.add(cliffMesh);
  }

  private buildSkySanctumStructure() {
    this.skySanctumGroup.visible = false;

    const standStoneMat = new THREE.MeshStandardMaterial({
      color: 0xbec5d1,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.88,
      metalness: 0.08,
      envMapIntensity: 0.65,
    });
    const standDarkMat = new THREE.MeshStandardMaterial({
      color: 0x5c6473,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.92,
      metalness: 0.06,
      envMapIntensity: 0.5,
    });
    const standTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.82,
      metalness: 0.1,
      envMapIntensity: 0.72,
    });
    const sanctumPillarMat = new THREE.MeshStandardMaterial({
      color: 0xe8f1ff,
      emissive: 0x60a5fa,
      emissiveIntensity: 0.24,
      roughness: 0.34,
      metalness: 0.12,
      envMapIntensity: 0.9,
    });
    const crystalSpireMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.45,
      transparent: true,
      opacity: 0.92,
    });
    const crystalGlowMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.standStoneMat = standStoneMat;
    this.standDarkMat = standDarkMat;
    this.standTrimMat = standTrimMat;
    this.sanctumPillarMat = sanctumPillarMat;

    // 1. Suspended Arena Rim & Glowing Arcane Ring
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(ARENA_RADIUS + 0.12, 0.28, 10, 64),
      standTrimMat
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = -0.06;
    this.skySanctumGroup.add(rimRing);

    const glowingEdge = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS - 0.22, ARENA_RADIUS + 0.02, 64),
      new THREE.MeshBasicMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    glowingEdge.rotation.x = -Math.PI / 2;
    glowingEdge.position.y = 0.025;
    this.skySanctumGroup.add(glowingEdge);

    const platformSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS + 0.4, ARENA_RADIUS - 2.6, 5.2, 64),
      standDarkMat
    );
    platformSkirt.position.y = -2.75;
    this.skySanctumGroup.add(platformSkirt);

    // 2. Massive Central Glowing Alabaster Pillar + Halo & Floor Arcane Circle
    const pillarHeight = 64;
    const pillarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(
        SKY_SANCTUM_PILLAR_RADIUS,
        SKY_SANCTUM_PILLAR_RADIUS,
        pillarHeight,
        40
      ),
      sanctumPillarMat
    );
    pillarMesh.position.y = pillarHeight * 0.5 - 0.5;
    pillarMesh.castShadow = !this.isSoftwareGl;
    pillarMesh.receiveShadow = !this.isSoftwareGl;
    this.sanctumCenterPillarGroup.add(pillarMesh);
    this.skySanctumGroup.add(this.sanctumCenterPillarGroup);

    const bandMat = new THREE.MeshBasicMaterial({
      color: 0xbfdbfe,
      transparent: true,
      opacity: 0.55,
    });
    for (const bandY of [1.45, 2.15]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(SKY_SANCTUM_PILLAR_RADIUS + 0.03, 0.055, 8, 40),
        bandMat
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = bandY;
      this.sanctumCenterPillarGroup.add(band);
    }

    this.sanctumPillarGlowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(0x93c5fd) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float alpha = pow(1.0 - vUv.y, 1.8) * 0.34;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const pillarHalo = new THREE.Mesh(
      new THREE.CylinderGeometry(
        SKY_SANCTUM_PILLAR_RADIUS + 0.42,
        SKY_SANCTUM_PILLAR_RADIUS + 0.65,
        24,
        36,
        1,
        true
      ),
      this.sanctumPillarGlowMat
    );
    pillarHalo.position.y = 12;
    this.sanctumCenterPillarGroup.add(pillarHalo);

    this.sanctumFloorGlowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0x93c5fd) },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vWorldXZ;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vWorldXZ;
        void main() {
          float r = length(vWorldXZ);
          float t = clamp((r - 2.3) / 14.5, 0.0, 1.0);
          float pulse = 0.92 + 0.08 * sin(uTime * 1.8);
          float alpha = pow(1.0 - t, 2.0) * 0.42 * pulse;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const floorGlowDisc = new THREE.Mesh(
      new THREE.RingGeometry(SKY_SANCTUM_PILLAR_RADIUS - 0.1, 17.5, 48),
      this.sanctumFloorGlowMat
    );
    floorGlowDisc.rotation.x = -Math.PI / 2;
    floorGlowDisc.position.y = 0.022;
    this.skySanctumGroup.add(floorGlowDisc);

    // 3. Ring of 8 Towering Glowing Crystal Ice Spires / Magic Towers (inspired by Image 1 & 3)
    const spireCount = 8;
    const spireOrbitR = ARENA_RADIUS + 3.4;
    for (let i = 0; i < spireCount; i++) {
      const a = (i / spireCount) * Math.PI * 2;
      const sx = Math.cos(a) * spireOrbitR;
      const sz = Math.sin(a) * spireOrbitR;

      const spireGroup = new THREE.Group();
      spireGroup.position.set(sx, 0, sz);
      spireGroup.rotation.y = -a;

      // Base stone footing
      const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 3.5, 8), standStoneMat);
      baseMesh.position.y = 1.75;

      // Main crystal spire
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(1.1, 14.5, 6), crystalSpireMat);
      crystal.position.y = 9.5;

      // Outer glowing crystal aura halo
      const aura = new THREE.Mesh(new THREE.ConeGeometry(1.5, 16.0, 6), crystalGlowMat);
      aura.position.y = 9.5;

      spireGroup.add(baseMesh, crystal, aura);
      this.skySanctumGroup.add(spireGroup);
    }

    // 4. Ten Ornate Floating Spectator Grandstands hovering around the perimeter
    const standCount = 10;
    const standOrbitR = 34.5;
    const standWidth = 14.2;
    const standDepth = 8.8;

    const tierCount = 7;
    const tierGeos = Array.from({ length: tierCount }, (_, t) =>
      new THREE.BoxGeometry(standWidth - 0.6, 0.55, (standDepth / tierCount) * (tierCount - t * 0.72))
    );
    const sideWallGeo = new THREE.BoxGeometry(0.65, 4.6, standDepth + 0.5);
    const turretShaftGeo = new THREE.CylinderGeometry(0.38, 0.46, 6.2, 8);
    const turretRoofGeo = new THREE.ConeGeometry(0.62, 2.3, 8);
    const keelGeo = new THREE.CylinderGeometry(standWidth * 0.42, 1.45, 3.8, 6);
    const backWallGeo = new THREE.BoxGeometry(standWidth + 0.4, 2.4, 0.7);
    const vipDaisGeo = new THREE.CylinderGeometry(2.15, 2.35, 0.85, 20);
    const vipAltarGeo = new THREE.BoxGeometry(0.55, 1.15, 0.55);
    const railPostGeo = new THREE.BoxGeometry(0.18, 0.9, 0.18);

    this.floatingStands = [];
    for (let i = 0; i < standCount; i++) {
      const a = (i / standCount) * Math.PI * 2 + Math.PI / standCount;
      const baseY = 5.2 + (i % 2 === 0 ? 0.6 : 2.0);
      const standGroup = new THREE.Group();
      standGroup.position.set(Math.cos(a) * standOrbitR, baseY, Math.sin(a) * standOrbitR);
      standGroup.rotation.order = 'YXZ';
      standGroup.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      standGroup.rotation.x = 0.13;

      for (let t = 0; t < tierCount; t++) {
        const tierMesh = new THREE.Mesh(
          tierGeos[t],
          t % 2 === 0 ? standStoneMat : standDarkMat
        );
        const zOff = (t / (tierCount - 1) - 0.5) * (standDepth * 0.42) * -1;
        tierMesh.position.set(0, t * 0.52, zOff - t * 0.35);
        standGroup.add(tierMesh);
      }

      for (const sx of [-standWidth * 0.5, standWidth * 0.5]) {
        const wall = new THREE.Mesh(sideWallGeo, standStoneMat);
        wall.position.set(sx, 2.2, -0.5);
        wall.rotation.x = -0.34;
        standGroup.add(wall);
      }

      const backWall = new THREE.Mesh(backWallGeo, standDarkMat);
      backWall.position.set(0, 3.8, -standDepth * 0.52);
      standGroup.add(backWall);

      for (let rIdx = -4; rIdx <= 4; rIdx++) {
        const post = new THREE.Mesh(railPostGeo, standTrimMat);
        post.position.set(rIdx * 1.45, 5.35, -standDepth * 0.52);
        standGroup.add(post);
      }

      const corners: [number, number, number][] = [
        [-standWidth * 0.52, 2.1, standDepth * 0.44],
        [standWidth * 0.52, 2.1, standDepth * 0.44],
        [-standWidth * 0.52, 4.4, -standDepth * 0.52],
        [standWidth * 0.52, 4.4, -standDepth * 0.52],
      ];
      for (const [cx, cy, cz] of corners) {
        const shaft = new THREE.Mesh(turretShaftGeo, standStoneMat);
        shaft.position.set(cx, cy, cz);
        const roof = new THREE.Mesh(turretRoofGeo, standTrimMat);
        roof.position.set(cx, cy + 4.15, cz);
        standGroup.add(shaft, roof);
      }

      const vipDais = new THREE.Mesh(vipDaisGeo, standTrimMat);
      vipDais.position.set(0, 3.35, -1.55);
      standGroup.add(vipDais);
      if (i % 2 === 0) {
        const altar = new THREE.Mesh(vipAltarGeo, standDarkMat);
        altar.position.set(0, 4.25, -1.55);
        standGroup.add(altar);
      }

      const keel = new THREE.Mesh(keelGeo, standDarkMat);
      keel.position.set(0, -1.9, -0.2);
      keel.scale.set(1.0, 1.0, 0.72);
      standGroup.add(keel);

      this.skySanctumGroup.add(standGroup);
      this.floatingStands.push({ group: standGroup, baseY, phase: i * 0.75 });
    }

    // 5. Exterior Distant Floating Stone Shards
    const shardCount = 32;
    const shardGeo = new THREE.OctahedronGeometry(1.5, 0);
    const shardMesh = new THREE.InstancedMesh(shardGeo, standDarkMat, shardCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2 + 0.1;
      const r = 45 + (i % 4) * 11;
      const y = -6 + (i % 5) * 4.5;
      const sc = 0.7 + (i % 4) * 0.45;
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.rotation.set(i * 0.4, a, i * 0.25);
      dummy.scale.set(sc * 0.9, sc * 1.85, sc * 0.9);
      dummy.updateMatrix();
      shardMesh.setMatrixAt(i, dummy.matrix);
    }
    shardMesh.instanceMatrix.needsUpdate = true;
    shardMesh.computeBoundingSphere();
    this.skySanctumDecorGroup.add(shardMesh);
  }

  public getTheme(): ArenaTheme {
    return this.currentTheme;
  }

  public getCenterPillarRadius(): number {
    if (this.siegeModeEnabled) return 0;
    return this.currentTheme === 'sky_sanctum' ? SKY_SANCTUM_PILLAR_RADIUS : 0;
  }

  public setSiegeFortressMode(enabled: boolean) {
    this.siegeModeEnabled = enabled;
    if (this.siegeFortress) {
      this.siegeFortress.visible = enabled;
    }
    if (this.floorMesh) {
      this.floorMesh.visible = !enabled;
    }
    this.romanGroup.visible = !enabled && this.currentTheme === 'colosseum';
    this.aquaGroup.visible = !enabled && this.currentTheme === 'aquaring';
    this.skySanctumGroup.visible = !enabled && this.currentTheme === 'sky_sanctum';
    this.valleyEndGroup.visible = !enabled && this.currentTheme === 'valley_end';
    this.cleanArenaGroup.visible = !enabled && this.currentTheme === 'clean_arena';
    this.sanctumCenterPillarGroup.visible = !enabled;
    if (this.initialized) {
      this.recomputeTargetLighting(false);
    }
  }

  public setSiegeGateState(hpRatio: number, shakeTimer: number, hitFlashTimer: number) {
    this.siegeFortress?.setGateState(hpRatio, shakeTimer, hitFlashTimer);
  }

  public isElementalLightingEnabled(): boolean {
    return this.elementalLightingEnabled;
  }

  public setElementalLightingEnabled(enabled: boolean) {
    if (this.elementalLightingEnabled === enabled) return;
    this.elementalLightingEnabled = enabled;
    this.recomputeTargetLighting(false);
  }

  public setElementalContext(
    primaryElement: ElementType,
    secondaryElement: ElementType | null = null,
    immediate = false
  ) {
    this.primaryElement = primaryElement;
    this.secondaryElement = secondaryElement;
    this.recomputeTargetLighting(immediate);
  }

  public setBossAtmosphere(beastId: SacredBeastId | null, immediate = false) {
    this.bossBeastId = beastId;
    this.beastEnvFx?.setBeast(beastId);
    this.recomputeTargetLighting(immediate);
  }

  public isLowDetail(): boolean {
    return this.lowDetail;
  }

  public setMobileOptimized(enabled: boolean) {
    this.mobileOptimized = enabled;
    if (!this.initialized) return;
    this.syncDetailMaterials();
  }

  public setLowDetail(enabled: boolean) {
    this.lowDetail = enabled;
    if (!this.initialized) return;
    this.syncDetailMaterials();
  }

  private syncDetailMaterials() {
    const low = this.lowDetail;
    const stripHeavy = this.lowDetail || this.mobileOptimized;

    this.keyLight.castShadow = !this.isSoftwareGl && !stripHeavy;
    this.romanDecorGroup.visible = !low;
    this.aquaDecorGroup.visible = !low;
    this.skySanctumDecorGroup.visible = !low;
    this.valleyEndDecorGroup.visible = !low;
    this.cleanArenaDecorGroup.visible = !low;
    this.beastEnvFx?.setLowDetail(stripHeavy);
    this.siegeFortress?.setLowDetail(low, stripHeavy);

    if (this.floorMat) {
      this.floorMat.normalMap = stripHeavy ? null : (this.floorMaps?.normalMap ?? null);
      this.floorMat.roughnessMap = stripHeavy ? null : (this.floorMaps?.roughnessMap ?? null);
      this.floorMat.envMapIntensity = stripHeavy ? 0.0 : 0.75;
      this.floorMat.needsUpdate = true;
    }

    const stoneTargets: { mat: THREE.MeshStandardMaterial | null; env: number }[] = [
      { mat: this.podiumWallMat, env: 0.65 },
      { mat: this.travertineMat, env: 0.7 },
      { mat: this.seatStepMat, env: 0.6 },
      { mat: this.sandstoneMat, env: 0.7 },
      { mat: this.sandstoneDarkMat, env: 0.6 },
      { mat: this.stoneTrimMat, env: 0.75 },
      { mat: this.standStoneMat, env: 0.65 },
      { mat: this.standDarkMat, env: 0.5 },
      { mat: this.standTrimMat, env: 0.72 },
      { mat: this.sanctumPillarMat, env: 0.9 },
      { mat: this.valleyStatueMat, env: 0.55 },
    ];
    for (const item of stoneTargets) {
      if (!item.mat) continue;
      item.mat.normalMap = stripHeavy ? null : (this.stoneMaps?.normalMap ?? null);
      item.mat.roughnessMap = stripHeavy ? null : (this.stoneMaps?.roughnessMap ?? null);
      item.mat.envMapIntensity = stripHeavy ? 0.0 : item.env;
      item.mat.needsUpdate = true;
    }

    if (this.valleyCliffMat) {
      this.valleyCliffMat.normalMap = stripHeavy ? null : (this.cliffMaps?.normalMap ?? null);
      this.valleyCliffMat.roughnessMap = stripHeavy ? null : (this.cliffMaps?.roughnessMap ?? null);
      this.valleyCliffMat.envMapIntensity = stripHeavy ? 0.0 : 0.45;
      this.valleyCliffMat.needsUpdate = true;
    }

    if (this.outerTerrainMat) {
      this.outerTerrainMat.normalMap = stripHeavy ? null : (this.terrainMaps?.normalMap ?? null);
      this.outerTerrainMat.roughnessMap = stripHeavy ? null : (this.terrainMaps?.roughnessMap ?? null);
      this.outerTerrainMat.envMapIntensity = stripHeavy ? 0.0 : 0.45;
      this.outerTerrainMat.needsUpdate = true;
    }
  }

  public triggerBossEnvironmentSkill(
    beastId: SacredBeastId,
    intensity = 1.0,
    duration = 2.6,
    impactPos?: THREE.Vector3
  ) {
    this.beastEnvFx?.triggerSkillReaction(beastId, intensity, duration, impactPos);
  }

  public updateBeastEnvironment(dt: number, particles: ParticleSystem) {
    this.beastEnvFx?.update(dt, particles);
    if (this.siegeModeEnabled) {
      this.siegeFortress?.update(dt, this.lowDetail || this.mobileOptimized ? undefined : particles);
    }
  }

  public getAtmosphereLabel(): string {
    if (this.siegeModeEnabled) return 'Cổng Thành Anime · Đường Đất & Thảo Nguyên';
    if (this.bossBeastId === 'qinglong') return 'Thần Thú · Khu Rừng Cổ Đại';
    if (this.bossBeastId === 'baihu') return 'Thần Thú · Chiến Trường Kim Cổ';
    if (this.bossBeastId === 'zhuque') return 'Thần Thú · Núi Lửa Cổ Đại';
    if (this.bossBeastId === 'xuanwu') return 'Thần Thú · Hồ Nước & Thác Cổ Đại';
    if (!this.elementalLightingEnabled) {
      return `${ARENA_THEMES[this.currentTheme].name} (Ánh sáng gốc)`;
    }
    return ELEMENT_LIGHTING_PROFILES[this.primaryElement].label;
  }

  public applyTheme(themeId: ArenaTheme) {
    this.currentTheme = themeId;
    if (!this.initialized) return;

    this.romanGroup.visible = !this.siegeModeEnabled && themeId === 'colosseum';
    this.aquaGroup.visible = !this.siegeModeEnabled && themeId === 'aquaring';
    this.skySanctumGroup.visible = !this.siegeModeEnabled && themeId === 'sky_sanctum';
    this.valleyEndGroup.visible = !this.siegeModeEnabled && themeId === 'valley_end';
    this.cleanArenaGroup.visible = !this.siegeModeEnabled && themeId === 'clean_arena';

    const cfg = ARENA_THEMES[themeId];
    if (this.floorMaps) {
      this.floorMaps.map.dispose();
      this.floorMaps.normalMap.dispose();
      this.floorMaps.roughnessMap.dispose();
    }
    this.floorMaps = createArenaFloorTexture(cfg, this.maxAnisotropy);
    this.floorMat.map = this.floorMaps.map;
    this.floorMat.normalMap = this.lowDetail ? null : this.floorMaps.normalMap;
    this.floorMat.roughnessMap = this.lowDetail ? null : this.floorMaps.roughnessMap;
    this.floorMat.envMapIntensity = this.lowDetail ? 0.0 : 0.75;
    this.floorMat.needsUpdate = true;

    this.recomputeTargetLighting(false);
  }

  private recomputeTargetLighting(immediate: boolean) {
    const themeCfg = ARENA_THEMES[this.currentTheme];
    const t = this.targetLighting;

    if (this.siegeModeEnabled && !this.bossBeastId) {
      // Dedicated bright sunlit Anime Castle Meadow daylight profile
      t.skyTop.setHex(0x1d6fd8);
      t.skyHorizon.setHex(0xdbeafe);
      t.fogColor.setHex(0xcfe8fc);
      t.fogDensity = 0.0046;
      t.sunDir.set(0.44, 0.76, -0.48).normalize();
      t.sunColor.setHex(0xfff7d6);
      t.sunSize = 0.9952;
      t.starIntensity = 0.0;
      t.keyLightColor.setHex(0xfff4d6);
      t.keyLightIntensity = 3.05;
      t.hemiSkyColor.setHex(0x93c5fd);
      t.hemiGroundColor.setHex(0x3f7036);
      t.hemiIntensity = 1.38;
      t.rimColor.setHex(0x60a5fa);
      t.rimIntensity = 0.95;
      t.floorTint.setHex(0xffffff);
      t.travertineColor.setHex(0xd6cfc2);
      t.seatStepColor.setHex(0x94a3b8);
      t.outerTerrainColor.setHex(0x47943a);
      t.accentColor.setHex(0x38bdf8);
    } else if (this.bossBeastId) {
      if (this.bossBeastId === 'qinglong') {
        t.skyTop.setHex(0x062e1e);
        t.skyHorizon.setHex(0x166534);
        t.fogColor.setHex(0x0f3d28);
        t.fogDensity = 0.0115;
        t.sunDir.set(0.42, 0.74, -0.52).normalize();
        t.sunColor.setHex(0xbbf7d0);
        t.sunSize = 0.995;
        t.starIntensity = 0.1;
        t.keyLightColor.setHex(0xdcfce7);
        t.keyLightIntensity = 2.75;
        t.hemiSkyColor.setHex(0x4ade80);
        t.hemiGroundColor.setHex(0x14532d);
        t.hemiIntensity = 1.35;
        t.rimColor.setHex(0x22c55e);
        t.rimIntensity = 1.25;
        t.floorTint.setHex(0x86efac);
        t.travertineColor.setHex(0x3f6212);
        t.seatStepColor.setHex(0x365314);
        t.outerTerrainColor.setHex(0x052e16);
        t.accentColor.setHex(0x4ade80);
      } else if (this.bossBeastId === 'baihu') {
        t.skyTop.setHex(0x0f172a);
        t.skyHorizon.setHex(0x64748b);
        t.fogColor.setHex(0x334155);
        t.fogDensity = 0.0105;
        t.sunDir.set(-0.5, 0.65, -0.55).normalize();
        t.sunColor.setHex(0xf8fafc);
        t.sunSize = 0.996;
        t.starIntensity = 0.25;
        t.keyLightColor.setHex(0xf1f5f9);
        t.keyLightIntensity = 2.9;
        t.hemiSkyColor.setHex(0xcbd5e1);
        t.hemiGroundColor.setHex(0x1e293b);
        t.hemiIntensity = 1.25;
        t.rimColor.setHex(0xf8fafc);
        t.rimIntensity = 1.35;
        t.floorTint.setHex(0xcbd5e1);
        t.travertineColor.setHex(0x64748b);
        t.seatStepColor.setHex(0x475569);
        t.outerTerrainColor.setHex(0x1e293b);
        t.accentColor.setHex(0xe2e8f0);
      } else if (this.bossBeastId === 'zhuque') {
        t.skyTop.setHex(0x2d0707);
        t.skyHorizon.setHex(0xdc2626);
        t.fogColor.setHex(0x6b140e);
        t.fogDensity = 0.0125;
        t.sunDir.set(0.58, 0.34, -0.74).normalize();
        t.sunColor.setHex(0xfef08a);
        t.sunSize = 0.991;
        t.starIntensity = 0.05;
        t.keyLightColor.setHex(0xfdba74);
        t.keyLightIntensity = 3.25;
        t.hemiSkyColor.setHex(0xf97316);
        t.hemiGroundColor.setHex(0x290a07);
        t.hemiIntensity = 1.22;
        t.rimColor.setHex(0xef4444);
        t.rimIntensity = 1.4;
        t.floorTint.setHex(0x7c2d12);
        t.travertineColor.setHex(0x44403c);
        t.seatStepColor.setHex(0x292524);
        t.outerTerrainColor.setHex(0x1c0a09);
        t.accentColor.setHex(0xf97316);
      } else {
        // xuanwu
        t.skyTop.setHex(0x03111c);
        t.skyHorizon.setHex(0x0f3b4c);
        t.fogColor.setHex(0x0b2a36);
        t.fogDensity = 0.0145;
        t.sunDir.set(-0.4, 0.72, -0.56).normalize();
        t.sunColor.setHex(0xbae6fd);
        t.sunSize = 0.9965;
        t.starIntensity = 0.8;
        t.keyLightColor.setHex(0x99f6e4);
        t.keyLightIntensity = 2.4;
        t.hemiSkyColor.setHex(0x22d3ee);
        t.hemiGroundColor.setHex(0x082f49);
        t.hemiIntensity = 1.3;
        t.rimColor.setHex(0x06b6d4);
        t.rimIntensity = 1.3;
        t.floorTint.setHex(0x67e8f9);
        t.travertineColor.setHex(0x1e3a3a);
        t.seatStepColor.setHex(0x132a2e);
        t.outerTerrainColor.setHex(0x041d24);
        t.accentColor.setHex(0x22d3ee);
      }
    } else if (
      !this.elementalLightingEnabled ||
      this.currentTheme === 'aquaring' ||
      this.currentTheme === 'sky_sanctum' ||
      this.currentTheme === 'valley_end' ||
      this.currentTheme === 'clean_arena'
    ) {
      const keepAquaDaylight =
        (this.currentTheme === 'aquaring' || this.currentTheme === 'valley_end') &&
        !this.elementalLightingEnabled;
      if ((this.currentTheme === 'aquaring' || this.currentTheme === 'valley_end') && this.elementalLightingEnabled) {
        // Blend element time-of-day subtly while preserving Thủy Đài & Thung Lũng daylight readability
        const isValley = this.currentTheme === 'valley_end';
        const el: ElementLightingProfile = ELEMENT_LIGHTING_PROFILES[this.primaryElement];
        const keepTheme = isValley ? 0.62 : 0.32;
        t.skyTop.setHex(el.skyTop).lerp(_cTmp.setHex(themeCfg.skyTop), keepTheme);
        t.skyHorizon.setHex(el.skyHorizon).lerp(_cTmp.setHex(themeCfg.skyHorizon), keepTheme);
        t.fogColor.setHex(el.fogColor).lerp(_cTmp.setHex(themeCfg.fogColor), keepTheme);
        t.fogDensity = THREE.MathUtils.lerp(el.fogDensity, themeCfg.fogDensity, isValley ? 0.72 : 0.45);
        t.sunDir.set(el.sunDir[0], el.sunDir[1], el.sunDir[2]).normalize();
        if (isValley) t.sunDir.lerp(_vTmp.set(0.35, 0.82, 0.45).normalize(), 0.55).normalize();
        t.sunColor.setHex(el.sunColor).lerp(_cTmp.setHex(themeCfg.keyLightColor), isValley ? 0.55 : 0.2);
        t.sunSize = el.sunSize;
        t.starIntensity = isValley ? 0 : el.starIntensity;
        t.keyLightColor.setHex(el.keyLightColor).lerp(_cTmp.setHex(themeCfg.keyLightColor), keepTheme);
        t.keyLightIntensity = THREE.MathUtils.lerp(el.keyLightIntensity, themeCfg.keyLightIntensity, keepTheme);
        t.hemiSkyColor.setHex(el.hemiSkyColor).lerp(_cTmp.setHex(themeCfg.hemiSkyColor), keepTheme);
        t.hemiGroundColor.setHex(el.hemiGroundColor).lerp(_cTmp.setHex(themeCfg.hemiGroundColor), keepTheme);
        t.hemiIntensity = THREE.MathUtils.lerp(el.hemiIntensity, themeCfg.hemiIntensity, keepTheme);
        t.rimColor.setHex(el.rimLightColor);
        t.rimIntensity = el.rimIntensity;
        t.floorTint.setHex(el.floorTint).lerp(_cTmp.setHex(0xffffff), isValley ? 0.68 : 0.45);
        t.travertineColor.setHex(themeCfg.pillarColor);
        t.seatStepColor.setHex(themeCfg.pillarColor).multiplyScalar(0.84);
        t.outerTerrainColor.setHex(themeCfg.skyTop).multiplyScalar(0.55);
        t.accentColor.setHex(el.accentColor);
      } else if (this.currentTheme === 'sky_sanctum' || this.currentTheme === 'clean_arena') {
        // Keep dark chamber / abyssal void & radiant blue flames/magic circle crisp
        const el: ElementLightingProfile = ELEMENT_LIGHTING_PROFILES[this.primaryElement];
        const blend = this.elementalLightingEnabled ? 0.22 : 0;
        t.skyTop.setHex(themeCfg.skyTop).lerp(_cTmp.setHex(el.skyTop), blend * 0.45);
        t.skyHorizon.setHex(themeCfg.skyHorizon).lerp(_cTmp.setHex(el.skyHorizon), blend * 0.35);
        t.fogColor.setHex(themeCfg.fogColor).lerp(_cTmp.setHex(el.fogColor), blend * 0.35);
        t.fogDensity = themeCfg.fogDensity;
        t.sunDir.set(0.32, 0.85, 0.36).normalize();
        t.sunColor.setHex(this.currentTheme === 'clean_arena' ? 0xbae6fd : 0xdbeafe);
        t.sunSize = 0.9965;
        t.starIntensity = this.currentTheme === 'clean_arena' ? 0 : 0.18;
        t.keyLightColor.setHex(themeCfg.keyLightColor);
        t.keyLightIntensity = themeCfg.keyLightIntensity;
        t.hemiSkyColor.setHex(themeCfg.hemiSkyColor);
        t.hemiGroundColor.setHex(themeCfg.hemiGroundColor);
        t.hemiIntensity = themeCfg.hemiIntensity;
        t.rimColor.setHex(this.elementalLightingEnabled ? el.rimLightColor : themeCfg.accentGlow);
        t.rimIntensity = 1.15;
        t.floorTint.setHex(0xffffff);
        t.travertineColor.setHex(themeCfg.pillarColor);
        t.seatStepColor.setHex(themeCfg.pillarColor).multiplyScalar(0.84);
        t.outerTerrainColor.setHex(themeCfg.skyTop);
        t.accentColor.setHex(this.elementalLightingEnabled ? el.accentColor : themeCfg.accentGlow);
      } else {
        t.skyTop.setHex(themeCfg.skyTop);
        t.skyHorizon.setHex(themeCfg.skyHorizon);
        t.fogColor.setHex(themeCfg.fogColor);
        t.fogDensity = themeCfg.fogDensity;
        t.sunDir.set(0.45, 0.72, 0.42).normalize();
        t.sunColor.setHex(themeCfg.keyLightColor);
        t.sunSize = 0.9955;
        t.starIntensity = this.currentTheme === 'colosseum' || keepAquaDaylight ? 0 : 0.35;
        t.keyLightColor.setHex(themeCfg.keyLightColor);
        t.keyLightIntensity = themeCfg.keyLightIntensity;
        t.hemiSkyColor.setHex(themeCfg.hemiSkyColor);
        t.hemiGroundColor.setHex(themeCfg.hemiGroundColor);
        t.hemiIntensity = themeCfg.hemiIntensity;
        t.rimColor.setHex(themeCfg.accentGlow);
        t.rimIntensity = 0.9;
        t.floorTint.setHex(0xffffff);
        t.travertineColor.setHex(themeCfg.pillarColor);
        t.seatStepColor.setHex(themeCfg.pillarColor).multiplyScalar(0.84);
        t.outerTerrainColor.setHex(themeCfg.skyTop).multiplyScalar(0.55);
        t.accentColor.setHex(themeCfg.accentGlow);
      }
    } else {
      const el: ElementLightingProfile = ELEMENT_LIGHTING_PROFILES[this.primaryElement];
      const themeWeight = this.currentTheme === 'colosseum' ? 0.08 : 0.34;

      t.skyTop.setHex(el.skyTop).lerp(_cTmp.setHex(themeCfg.skyTop), themeWeight);
      t.skyHorizon.setHex(el.skyHorizon).lerp(_cTmp.setHex(themeCfg.skyHorizon), themeWeight);
      t.fogColor.setHex(el.fogColor).lerp(_cTmp.setHex(themeCfg.fogColor), themeWeight);
      t.fogDensity = THREE.MathUtils.lerp(el.fogDensity, themeCfg.fogDensity, themeWeight);

      t.sunDir.set(el.sunDir[0], el.sunDir[1], el.sunDir[2]).normalize();
      t.sunColor.setHex(el.sunColor);
      t.sunSize = el.sunSize;
      t.starIntensity = el.starIntensity;

      t.keyLightColor.setHex(el.keyLightColor).lerp(_cTmp.setHex(themeCfg.keyLightColor), themeWeight * 0.6);
      t.keyLightIntensity = THREE.MathUtils.lerp(el.keyLightIntensity, themeCfg.keyLightIntensity, themeWeight * 0.5);

      t.hemiSkyColor.setHex(el.hemiSkyColor).lerp(_cTmp.setHex(themeCfg.hemiSkyColor), themeWeight * 0.6);
      t.hemiGroundColor.setHex(el.hemiGroundColor).lerp(_cTmp.setHex(themeCfg.hemiGroundColor), themeWeight * 0.6);
      t.hemiIntensity = THREE.MathUtils.lerp(el.hemiIntensity, themeCfg.hemiIntensity, themeWeight * 0.5);

      t.rimColor.setHex(el.rimLightColor);
      t.rimIntensity = el.rimIntensity;

      if (this.secondaryElement && this.secondaryElement !== this.primaryElement) {
        const opp = ELEMENT_LIGHTING_PROFILES[this.secondaryElement];
        t.rimColor.lerp(_cTmp.setHex(opp.accentColor), 0.45);
        t.rimIntensity += 0.25;
      } else if (this.secondaryElement === this.primaryElement) {
        t.rimIntensity += 0.2;
      }

      t.floorTint.setHex(el.floorTint);
      _cTmp.setHex(themeCfg.pillarColor);
      _cTmp2.setHex(el.stoneTint);
      t.travertineColor.copy(_cTmp).multiply(_cTmp2).lerp(_cTmp, 0.28);
      t.seatStepColor.copy(t.travertineColor).multiplyScalar(0.84);
      t.outerTerrainColor.copy(t.skyTop).lerp(t.fogColor, 0.35).multiplyScalar(0.55);
      t.accentColor.setHex(el.accentColor).lerp(_cTmp.setHex(themeCfg.accentGlow), themeWeight * 0.5);
    }

    if (immediate && this.initialized) {
      copyLightingSnapshot(this.currentLighting, this.targetLighting);
      this.applyCurrentLightingToScene();
    }
  }

  private applyCurrentLightingToScene() {
    if (!this.initialized) return;
    const c = this.currentLighting;

    this.skyMat.uniforms.uTopColor.value.copy(c.skyTop);
    this.skyMat.uniforms.uHorizonColor.value.copy(c.skyHorizon);
    this.skyMat.uniforms.uAccent.value.copy(c.accentColor);
    this.skyMat.uniforms.uSunDir.value.copy(c.sunDir);
    this.skyMat.uniforms.uSunColor.value.copy(c.sunColor);
    this.skyMat.uniforms.uSunSize.value = c.sunSize;
    this.skyMat.uniforms.uStarIntensity.value = c.starIntensity;
    this.skyMat.uniforms.uFlash.value = this.lightningPulse;

    if (xb.core?.scene) {
      if (!this.fogRef || xb.core.scene.fog !== this.fogRef) {
        this.fogRef = new THREE.FogExp2(c.fogColor.getHex(), c.fogDensity);
        xb.core.scene.fog = this.fogRef;
      } else {
        this.fogRef.color.copy(c.fogColor);
        this.fogRef.density = c.fogDensity;
      }
      this.bgColorRef.copy(c.skyHorizon);
      xb.core.scene.background = this.bgColorRef;
    }

    this.keyLight.color.copy(c.keyLightColor);
    this.keyLight.intensity = c.keyLightIntensity + this.lightningPulse * 0.7;
    this.keyLight.position.copy(c.sunDir).multiplyScalar(44);

    this.hemiLight.color.copy(c.hemiSkyColor);
    this.hemiLight.groundColor.copy(c.hemiGroundColor);
    this.hemiLight.intensity = c.hemiIntensity;

    this.rimLight.color.copy(c.rimColor);
    this.rimLight.intensity = c.rimIntensity + this.lightningPulse * 0.85;
    _vTmp.copy(c.sunDir).negate();
    _vTmp.y = Math.max(0.32, Math.abs(c.sunDir.y) * 0.55);
    _vTmp.normalize().multiplyScalar(32);
    this.rimLight.position.copy(_vTmp);

    this.floorMat.color.copy(c.floorTint);
    this.travertineMat.color.copy(c.travertineColor);
    this.seatStepMat.color.copy(c.seatStepColor);
    this.outerTerrainMat.color.copy(c.outerTerrainColor);
    // Subtly shift podium wall warmth/coolness with lighting while keeping terracotta richness
    this.podiumWallMat.color.setHex(0x8b261d).lerp(c.travertineColor, 0.16);

    this.crystalMat.color.copy(c.accentColor);
    this.crystalMat.emissive.copy(c.accentColor);
    this.crystalMat.emissiveIntensity = 1.4 + this.lightningPulse * 0.9;

    const showRomanRune = this.currentTheme === 'colosseum' && !this.elementalLightingEnabled;
    this.runeRingMat.color.copy(showRomanRune ? _cTmp.setHex(0x991b1b) : c.accentColor);
  }

  public update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.elapsed += dt;
    this.skyMat.uniforms.uTime.value = this.elapsed;

    // Smoothly interpolate all colors, sun/moon position, fog, and light intensities
    const c = this.currentLighting;
    const t = this.targetLighting;
    const k = 1 - Math.exp(-4.8 * dt);

    c.skyTop.lerp(t.skyTop, k);
    c.skyHorizon.lerp(t.skyHorizon, k);
    c.fogColor.lerp(t.fogColor, k);
    c.fogDensity = THREE.MathUtils.lerp(c.fogDensity, t.fogDensity, k);
    c.sunDir.lerp(t.sunDir, k).normalize();
    c.sunColor.lerp(t.sunColor, k);
    c.sunSize = THREE.MathUtils.lerp(c.sunSize, t.sunSize, k);
    c.starIntensity = THREE.MathUtils.lerp(c.starIntensity, t.starIntensity, k);
    c.keyLightColor.lerp(t.keyLightColor, k);
    c.keyLightIntensity = THREE.MathUtils.lerp(c.keyLightIntensity, t.keyLightIntensity, k);
    c.hemiSkyColor.lerp(t.hemiSkyColor, k);
    c.hemiGroundColor.lerp(t.hemiGroundColor, k);
    c.hemiIntensity = THREE.MathUtils.lerp(c.hemiIntensity, t.hemiIntensity, k);
    c.rimColor.lerp(t.rimColor, k);
    c.rimIntensity = THREE.MathUtils.lerp(c.rimIntensity, t.rimIntensity, k);
    c.floorTint.lerp(t.floorTint, k);
    c.travertineColor.lerp(t.travertineColor, k);
    c.seatStepColor.lerp(t.seatStepColor, k);
    c.outerTerrainColor.lerp(t.outerTerrainColor, k);
    c.accentColor.lerp(t.accentColor, k);

    // Subtle atmospheric lightning flash for Lightning element
    const stormActive = this.elementalLightingEnabled && this.primaryElement === 'lightning';
    if (stormActive) {
      if (this.elapsed >= this.nextLightningAt) {
        this.lightningPulse = 0.42;
        this.nextLightningAt = this.elapsed + 2.8 + Math.random() * 3.8;
      }
      this.lightningPulse = Math.max(0, this.lightningPulse - dt * 1.9);
    } else {
      this.lightningPulse = Math.max(0, this.lightningPulse - dt * 3.0);
    }

    this.applyCurrentLightingToScene();

    // Heat / brightness surge when Chu Tước casts volcanic skills
    const surge = this.beastEnvFx?.getSkillSurge() ?? 0;
    if (this.bossBeastId === 'zhuque' && surge > 0.02) {
      this.keyLight.intensity += surge * 1.1;
      this.rimLight.intensity += surge * 1.25;
    }

    const skipDecorAnim = this.lowDetail || this.mobileOptimized;

    if (!skipDecorAnim) {
      for (const brazier of this.floatingBraziers) {
        const phase = brazier.userData.phase as number;
        brazier.position.y = 14.3 + Math.sin(this.elapsed * 2.2 + phase) * 0.25;
        brazier.rotation.y += dt * 1.2;
      }

      for (const tf of this.torchFlames) {
        const flicker = 0.88 + Math.sin(this.elapsed * 9.5 + tf.phase) * 0.14 + Math.cos(this.elapsed * 14.3 + tf.phase) * 0.08;
        tf.mesh.scale.set(0.95 + (flicker - 1) * 0.4, flicker, 0.95 + (flicker - 1) * 0.4);
        tf.mesh.position.y = tf.baseY + (flicker - 1) * 0.24;
      }
    }

    if (this.skySanctumGroup.visible) {
      if (this.sanctumFloorGlowMat) {
        this.sanctumFloorGlowMat.uniforms.uTime.value = this.elapsed;
      }
      if (!skipDecorAnim) {
        for (const st of this.floatingStands) {
          st.group.position.y = st.baseY + Math.sin(this.elapsed * 0.95 + st.phase) * 0.45;
        }
      }
    }

    if (this.aquaGroup.visible) {
      if (this.aquaWaterMat) {
        this.aquaWaterMat.uniforms.uTime.value = this.elapsed;
      }
      if (!skipDecorAnim && this.aquaCrowdMesh && this.aquaCrowdHeads) {
        for (let i = 0; i < this.aquaCrowdBase.length; i++) {
          const b = this.aquaCrowdBase[i];
          const cheer = Math.max(0, Math.sin(this.elapsed * 4.8 + b.phase)) * 0.24;
          _crowdDummy.position.set(b.x, b.y + cheer, b.z);
          _crowdDummy.rotation.set(0, b.rotY, 0);
          _crowdDummy.scale.set(1, 1, 1);
          _crowdDummy.updateMatrix();
          this.aquaCrowdMesh.setMatrixAt(i, _crowdDummy.matrix);

          _crowdDummy.position.set(b.x, b.y + 0.78 + cheer * 1.15, b.z);
          _crowdDummy.updateMatrix();
          this.aquaCrowdHeads.setMatrixAt(i, _crowdDummy.matrix);
        }
        this.aquaCrowdMesh.instanceMatrix.needsUpdate = true;
        this.aquaCrowdHeads.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.valleyEndGroup.visible) {
      if (this.valleyWaterMat) {
        this.valleyWaterMat.uniforms.uTime.value = this.elapsed;
      }
      if (this.valleyWaterfallMat) {
        this.valleyWaterfallMat.uniforms.uTime.value = this.elapsed;
      }
      if (!skipDecorAnim) {
        for (const p of this.valleyMistPuffs) {
          const cycle = ((this.elapsed * 0.45 + p.phase) % 1 + 1) % 1;
          const sway = Math.sin(this.elapsed * 1.4 + p.phase * 6.28);
          p.mesh.position.set(
            p.baseX + sway * 0.45,
            p.baseY + cycle * 2.2,
            p.baseZ + Math.cos(this.elapsed * 1.1 + p.phase * 4.0) * 0.35 + cycle * 0.9
          );
          const sc = 0.72 + Math.sin(cycle * Math.PI) * 0.65;
          p.mesh.scale.setScalar(sc);
        }
      }
    }

    if (this.cleanArenaGroup.visible) {
      if (this.cleanFireRingMat) {
        this.cleanFireRingMat.uniforms.uTime.value = this.elapsed;
      }
      if (this.cleanTorchFlameMat) {
        this.cleanTorchFlameMat.uniforms.uTime.value = this.elapsed;
      }
      if (this.cleanFloorGlowMat) {
        this.cleanFloorGlowMat.uniforms.uTime.value = this.elapsed;
      }
      if (!skipDecorAnim) {
        for (const h of this.cleanTorchHalos) {
          const f = 0.92 + Math.sin(this.elapsed * 8.2 + h.phase) * 0.1 + Math.cos(this.elapsed * 13.7 + h.phase) * 0.06;
          h.mesh.scale.set(0.95 + (f - 1) * 0.5, f * 1.08, 0.95 + (f - 1) * 0.5);
          h.mesh.position.y = h.baseY + (f - 1) * 0.25;
        }
      }
    }
  }

  public dispose() {
    this.floorMaps?.map.dispose();
    this.floorMaps?.normalMap.dispose();
    this.floorMaps?.roughnessMap.dispose();
    this.stoneMaps?.map.dispose();
    this.stoneMaps?.normalMap.dispose();
    this.stoneMaps?.roughnessMap.dispose();
    this.terrainMaps?.map.dispose();
    this.terrainMaps?.normalMap.dispose();
    this.terrainMaps?.roughnessMap.dispose();
    this.cliffMaps?.map.dispose();
    this.cliffMaps?.normalMap.dispose();
    this.cliffMaps?.roughnessMap.dispose();
    this.siegeDirtMaps?.map.dispose();
    this.siegeDirtMaps?.normalMap.dispose();
    this.siegeDirtMaps?.roughnessMap.dispose();
    this.siegeGrassMaps?.map.dispose();
    this.siegeGrassMaps?.normalMap.dispose();
    this.siegeGrassMaps?.roughnessMap.dispose();
    this.scoreboardTex?.dispose();
    this.sanctumFloorGlowMat?.dispose();
    this.sanctumPillarGlowMat?.dispose();
    this.aquaWaterMat?.dispose();
    this.valleyWaterMat?.dispose();
    this.valleyWaterfallMat?.dispose();
    this.cleanFireRingMat?.dispose();
    this.cleanTorchFlameMat?.dispose();
    this.cleanFloorGlowMat?.dispose();
    this.beastEnvFx?.dispose();
  }

  private buildValleyEndStructure() {
    this.valleyEndGroup.visible = false;
    this.valleyMistPuffs = [];

    // 1. River Water Surface over submerged riverbed floor (y = 0.022) + canyon downstream channel
    this.valleyWaterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vWorldXZ;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vWorldXZ;
        void main() {
          float r = length(vWorldXZ);
          vec2 flowUv = vec2(vWorldXZ.x * 0.26, vWorldXZ.y * 0.18 - uTime * 0.65);

          float w1 = sin(flowUv.x * 2.7 + flowUv.y * 1.9 + sin(flowUv.y * 1.3 - uTime * 0.9));
          float w2 = cos(flowUv.x * 4.1 - flowUv.y * 2.5 + cos(flowUv.x * 1.8 + uTime * 0.7));
          float ripple = smoothstep(0.25, 0.95, (w1 + w2) * 0.5 + 0.35);

          // Horizontal anime river sky-reflection streaks like Reference Image 1
          float streak = sin(vWorldXZ.y * 1.65 - uTime * 1.8 + sin(vWorldXZ.x * 0.55) * 1.8);
          float skyLine = smoothstep(0.62, 0.96, streak);

          vec3 deepCol = vec3(0.11, 0.42, 0.58);
          vec3 midCol = vec3(0.24, 0.63, 0.78);
          vec3 skyReflCol = vec3(0.56, 0.85, 0.95);
          vec3 foamCol = vec3(0.92, 0.98, 1.0);

          vec3 col = mix(deepCol, midCol, 0.45 + 0.35 * (w1 * 0.5 + 0.5));
          col = mix(col, skyReflCol, skyLine * 0.48 + ripple * 0.16);

          // Plunge pool churning foam rings radiating from waterfall impact at (0, -32.2)
          float dFall = length(vWorldXZ - vec2(0.0, -32.2));
          float plungeRing = sin(dFall * 2.1 - uTime * 3.6) * 0.5 + 0.5;
          float plungeZone = smoothstep(13.0, 2.5, dFall);
          col = mix(col, foamCol, plungeZone * (0.42 + 0.42 * plungeRing));

          // Subtle frothy wake near canyon walls & statue plinths
          float cliffWake = smoothstep(23.5, 32.5, abs(vWorldXZ.x)) * (0.35 + 0.35 * ripple);
          col = mix(col, foamCol, cliffWake * 0.45);

          // Keep playable center crisp & slightly translucent so riverbed cobbles peek through
          float centerAlpha = smoothstep(4.0, 24.0, r);
          float alpha = mix(0.68, 0.92, centerAlpha);
          alpha = max(alpha, plungeZone * 0.95);

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const riverMain = new THREE.Mesh(
      new THREE.PlaneGeometry(78, 118, 1, 1),
      this.valleyWaterMat
    );
    riverMain.rotation.x = -Math.PI / 2;
    riverMain.position.set(0, 0.024, 12);
    riverMain.renderOrder = 2;
    this.valleyEndGroup.add(riverMain);

    // Subtle solid river bed backing outside ARENA_RADIUS so distant valley water has depth
    const outerRiverBedMat = new THREE.MeshStandardMaterial({
      color: 0x164e63,
      roughness: 0.85,
      metalness: 0.05,
    });
    const outerRiverBed = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS - 0.5, 92, 64),
      outerRiverBedMat
    );
    outerRiverBed.rotation.x = -Math.PI / 2;
    outerRiverBed.position.y = -0.35;
    this.valleyEndGroup.add(outerRiverBed);

    // 2. Stratified Canyon Cliffs with carved rock textures (all safely outside maxCamR = 31.5m)
    const cliffMat = new THREE.MeshStandardMaterial({
      color: 0xd4cfa8,
      map: this.cliffMaps?.map ?? null,
      normalMap: this.cliffMaps?.normalMap ?? null,
      roughnessMap: this.cliffMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.94,
      metalness: 0.03,
      envMapIntensity: 0.45,
    });
    this.valleyCliffMat = cliffMat;

    const grassTopMat = new THREE.MeshStandardMaterial({
      color: 0x3b7a38,
      roughness: 0.92,
      metalness: 0.02,
    });

    // Helper to create craggy stratified canyon cliff block with vertex displacement & grass cap
    const createCliffMass = (
      w: number,
      h: number,
      d: number,
      seed: number,
      topBevel = true
    ): THREE.Group => {
      const grp = new THREE.Group();
      const geo = new THREE.BoxGeometry(w, h, d, 7, 10, 7);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const ny = (vy + h * 0.5) / h; // 0 bottom -> 1 top
        // Slight inward taper near top & irregular stratified vertical ribs
        const strata = Math.sin(ny * 18.0 + seed) * 0.42;
        const cragX = Math.sin(vz * 0.36 + seed * 1.7 + ny * 3.0) * 1.15;
        const cragZ = Math.cos(vx * 0.34 + seed * 2.3 + ny * 2.5) * 1.15;
        const taper = 1.0 - ny * 0.12;
        pos.setXYZ(
          i,
          vx * taper + (Math.abs(vx) > w * 0.32 ? cragX + strata * 0.5 : strata * 0.25),
          vy,
          vz * taper + (Math.abs(vz) > d * 0.32 ? cragZ + strata * 0.5 : strata * 0.25)
        );
      }
      geo.computeVertexNormals();
      const rockMesh = new THREE.Mesh(geo, cliffMat);
      rockMesh.castShadow = !this.isSoftwareGl;
      rockMesh.receiveShadow = !this.isSoftwareGl;
      grp.add(rockMesh);

      if (topBevel) {
        const capGeo = new THREE.BoxGeometry(w * 0.9, 1.35, d * 0.9, 5, 1, 5);
        const capPos = capGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < capPos.count; i++) {
          const cx = capPos.getX(i);
          const cy = capPos.getY(i);
          const cz = capPos.getZ(i);
          if (cy > 0) {
            capPos.setY(i, cy + Math.sin(cx * 0.3 + seed) * 0.45 + Math.cos(cz * 0.35) * 0.45);
          }
        }
        capGeo.computeVertexNormals();
        const cap = new THREE.Mesh(capGeo, grassTopMat);
        cap.position.y = h * 0.5 + 0.35;
        grp.add(cap);
      }
      return grp;
    };

    // Flanking gorge walls forming the U-shaped canyon behind waterfall and wrapping around left & right
    const cliffSpecs: { x: number; y: number; z: number; w: number; h: number; d: number; ry: number }[] = [
      // Gorge back walls flanking the waterfall opening (-7..+7 stays open for waterfall)
      { x: -16.5, y: 12.0, z: -38.5, w: 19, h: 25.5, d: 15, ry: 0.14 },
      { x: 16.5, y: 12.0, z: -38.5, w: 19, h: 25.5, d: 15, ry: -0.14 },
      // Waterfall ledge backing behind the water curtain
      { x: 0, y: 11.4, z: -43.5, w: 22, h: 24.4, d: 14, ry: 0 },
      // Forward sweeping canyon flanks (safe outside r = 33.5m)
      { x: -29.5, y: 11.8, z: -26.0, w: 18, h: 25.0, d: 20, ry: 0.34 },
      { x: 29.5, y: 11.8, z: -26.0, w: 18, h: 25.0, d: 20, ry: -0.34 },
      { x: -37.5, y: 11.4, z: -8.0, w: 16, h: 24.2, d: 24, ry: 0.16 },
      { x: 37.5, y: 11.4, z: -8.0, w: 16, h: 24.2, d: 24, ry: -0.16 },
      { x: -38.5, y: 10.8, z: 14.0, w: 17, h: 23.2, d: 25, ry: -0.1 },
      { x: 38.5, y: 10.8, z: 14.0, w: 17, h: 23.2, d: 25, ry: 0.1 },
      { x: -35.0, y: 9.6, z: 36.0, w: 18, h: 20.6, d: 24, ry: -0.28 },
      { x: 35.0, y: 9.6, z: 36.0, w: 18, h: 20.6, d: 24, ry: 0.28 },
      // Outer backing ridge to keep canyon completely enclosed from oblique angles
      { x: -49.0, y: 12.5, z: -22.0, w: 20, h: 26.5, d: 34, ry: 0.4 },
      { x: 49.0, y: 12.5, z: -22.0, w: 20, h: 26.5, d: 34, ry: -0.4 },
    ];

    const treePositions: { x: number; y: number; z: number; scale: number }[] = [];
    cliffSpecs.forEach((spec, idx) => {
      const cm = createCliffMass(spec.w, spec.h, spec.d, idx * 1.7 + 0.5);
      cm.position.set(spec.x, spec.y, spec.z);
      cm.rotation.y = spec.ry;
      this.valleyEndGroup.add(cm);

      // Populate forest canopies along the top plateau of each cliff block
      const topY = spec.y + spec.h * 0.5 + 1.0;
      const count = 9;
      for (let t = 0; t < count; t++) {
        const lx = ((t % 3) - 1) * (spec.w * 0.28) + Math.sin(idx * 3 + t) * 1.1;
        const lz = (Math.floor(t / 3) - 1) * (spec.d * 0.28) + Math.cos(idx * 2 + t) * 1.1;
        const cosR = Math.cos(spec.ry);
        const sinR = Math.sin(spec.ry);
        treePositions.push({
          x: spec.x + lx * cosR + lz * sinR,
          y: topY + (t % 2) * 0.65,
          z: spec.z - lx * sinR + lz * cosR,
          scale: 1.5 + ((idx + t) % 4) * 0.42,
        });
      }
    });

    // Instanced lush green forest crowns topping the canyon cliffs
    const foliageGeo = new THREE.DodecahedronGeometry(1.75, 1);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    });
    const treeIm = new THREE.InstancedMesh(foliageGeo, foliageMat, treePositions.length);
    const treeDummy = new THREE.Object3D();
    const treePalette = [0x2d6a32, 0x3b823c, 0x225429, 0x4b9140, 0x357536];
    const tmpTreeColor = new THREE.Color();
    treePositions.forEach((tp, i) => {
      treeDummy.position.set(tp.x, tp.y + tp.scale * 0.5, tp.z);
      treeDummy.rotation.set(i * 0.2, i * 0.9, 0);
      treeDummy.scale.set(tp.scale * 1.15, tp.scale * 0.85, tp.scale * 1.05);
      treeDummy.updateMatrix();
      treeIm.setMatrixAt(i, treeDummy.matrix);
      tmpTreeColor.setHex(treePalette[i % treePalette.length]);
      treeIm.setColorAt(i, tmpTreeColor);
    });
    treeIm.instanceMatrix.needsUpdate = true;
    if (treeIm.instanceColor) treeIm.instanceColor.needsUpdate = true;
    treeIm.computeBoundingSphere();
    this.valleyEndGroup.add(treeIm);

    // Low shoreline wet river boulders outside ARENA_RADIUS (r = 24..30)
    const shoreRockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const shoreRockMat = new THREE.MeshStandardMaterial({
      color: 0x6b705c,
      map: this.cliffMaps?.map ?? null,
      roughness: 0.82,
      metalness: 0.05,
    });
    const shoreRocks = new THREE.InstancedMesh(shoreRockGeo, shoreRockMat, 22);
    let rockIdx = 0;
    for (let i = 0; i < 24 && rockIdx < 22; i++) {
      const ang = (i / 24) * Math.PI * 2;
      // Leave clear river channel straight toward waterfall (-Z) & downstream (+Z)
      if (Math.abs(Math.cos(ang)) < 0.42) continue;
      const rr = ARENA_RADIUS + 2.4 + (i % 3) * 2.1;
      const sc = 0.75 + (i % 4) * 0.34;
      treeDummy.position.set(Math.cos(ang) * rr, 0.22 * sc, Math.sin(ang) * rr);
      treeDummy.rotation.set(i * 0.4, ang, i * 0.2);
      treeDummy.scale.set(sc * 1.35, sc * 0.68, sc * 1.05);
      treeDummy.updateMatrix();
      shoreRocks.setMatrixAt(rockIdx++, treeDummy.matrix);
    }
    shoreRocks.count = rockIdx;
    shoreRocks.instanceMatrix.needsUpdate = true;
    shoreRocks.computeBoundingSphere();
    this.valleyEndDecorGroup.add(shoreRocks);

    // 3. Distant Blue-Slate Mountain Horizon Ring + Anime Puffy Cloud Clusters (Image 1 skyline)
    const farMtnMat = new THREE.MeshBasicMaterial({
      color: 0x5c7da8,
      fog: true,
    });
    const midMtnMat = new THREE.MeshBasicMaterial({
      color: 0x456691,
      fog: true,
    });
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2;
      const rM = 92 + (i % 3) * 8;
      const mh = 18 + (i % 4) * 5.5;
      const mw = 18 + (i % 3) * 6;
      const mtn = new THREE.Mesh(
        new THREE.ConeGeometry(mw, mh, 5),
        i % 2 === 0 ? farMtnMat : midMtnMat
      );
      mtn.position.set(Math.cos(ang) * rM, 20.5 + mh * 0.32, Math.sin(ang) * rM);
      mtn.rotation.y = ang + i * 0.4;
      this.valleyEndDecorGroup.add(mtn);
    }

    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xf4f9ff,
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    const cloudShadowMat = new THREE.MeshBasicMaterial({
      color: 0xc2d8f2,
      transparent: true,
      opacity: 0.85,
      fog: false,
    });
    const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
    for (let c = 0; c < 18; c++) {
      const ang = (c / 18) * Math.PI * 2 + 0.12;
      const rc = 78 + (c % 3) * 11;
      const cy = 36 + (c % 4) * 4.5;
      const cluster = new THREE.Group();
      cluster.position.set(Math.cos(ang) * rc, cy, Math.sin(ang) * rc);
      cluster.lookAt(0, cy, 0);
      const puffs = 3 + (c % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(cloudGeo, p === 0 ? cloudShadowMat : cloudMat);
        const sx = 3.6 + ((c + p) % 3) * 1.9;
        const sy = 1.35 + ((c + p) % 2) * 0.55;
        puff.scale.set(sx, sy, sy * 0.9);
        puff.position.set((p - (puffs - 1) * 0.5) * 3.4, p === 0 ? -0.35 : (p % 2) * 0.55, 0);
        cluster.add(puff);
      }
      this.valleyEndDecorGroup.add(cluster);
    }

    // 4. Majestic Cascading Waterfall + 3 Protruding Dark Wet Rocks + Churning Plunge Mist
    this.valleyWaterfallMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Gentle natural forward bow of cascading water sheet
          p.z += sin((1.0 - uv.y) * 1.5707) * 0.9;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float flow = vUv.y * 5.2 + uTime * 2.75;
          float s1 = sin(vUv.x * 46.0 + sin(flow * 1.1) * 0.9);
          float s2 = sin(vUv.x * 84.0 - cos(flow * 1.6) * 0.7 + flow * 0.8);
          float streak = smoothstep(-0.2, 0.85, s1 * 0.55 + s2 * 0.45);

          float fineFoam = sin(vUv.x * 130.0) * sin(flow * 4.5);
          float crestLip = smoothstep(0.92, 1.0, vUv.y);
          float plungeFoam = smoothstep(0.16, 0.0, vUv.y);

          vec3 iceWater = vec3(0.73, 0.91, 0.98);
          vec3 brightFoam = vec3(0.97, 0.99, 1.0);
          vec3 col = mix(iceWater, brightFoam, clamp(streak * 0.72 + crestLip * 0.7 + plungeFoam * 0.8 + fineFoam * 0.14, 0.0, 1.0));

          // Soft side feathering along gorge walls
          float sideFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          float alpha = clamp((0.82 + streak * 0.16 + plungeFoam * 0.15) * sideFade, 0.0, 0.98);

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const wfMain = new THREE.Mesh(
      new THREE.PlaneGeometry(14.2, 24.6, 18, 24),
      this.valleyWaterfallMat
    );
    wfMain.position.set(0, 12.1, -35.6);
    wfMain.renderOrder = 3;
    this.valleyEndGroup.add(wfMain);

    // Top curved river lip spilling over cliff edge
    const wfLip = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 14.2, 14, 1, true, 0, Math.PI * 0.55),
      this.valleyWaterfallMat
    );
    wfLip.rotation.z = Math.PI / 2;
    wfLip.position.set(0, 23.6, -36.5);
    this.valleyEndGroup.add(wfLip);

    // Three dark wet protruding rocks inside the waterfall stream (clearly visible in Image 1)
    const wetRockMat = new THREE.MeshStandardMaterial({
      color: 0x3f4338,
      roughness: 0.32,
      metalness: 0.14,
    });
    const rockFoamMat = new THREE.MeshBasicMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.85,
    });
    const wfRocks: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [
      { x: -2.4, y: 14.6, z: -34.7, sx: 0.95, sy: 1.85, sz: 0.95 },
      { x: 1.9, y: 10.2, z: -34.6, sx: 1.05, sy: 2.1, sz: 1.0 },
      { x: -0.7, y: 6.0, z: -34.65, sx: 0.82, sy: 1.45, sz: 0.85 },
    ];
    for (const r of wfRocks) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), wetRockMat);
      rock.position.set(r.x, r.y, r.z);
      rock.scale.set(r.sx, r.sy, r.sz);
      const splashCap = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), rockFoamMat);
      splashCap.position.set(r.x, r.y + r.sy * 0.65, r.z + 0.15);
      splashCap.scale.set(r.sx * 1.18, 0.42, r.sz * 1.15);
      this.valleyEndGroup.add(rock, splashCap);
    }

    // Plunge-pool churning foam base & animated mist puffs
    const plungeFoamRing = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    );
    plungeFoamRing.rotation.x = -Math.PI / 2;
    plungeFoamRing.scale.set(1.35, 0.72, 1);
    plungeFoamRing.position.set(0, 0.055, -33.2);
    this.valleyEndGroup.add(plungeFoamRing);

    const mistGeo = new THREE.SphereGeometry(1.1, 10, 8);
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    for (let m = 0; m < 12; m++) {
      const mesh = new THREE.Mesh(mistGeo, mistMat);
      const baseX = (m / 11 - 0.5) * 13.0;
      const baseY = 0.55 + (m % 3) * 0.35;
      const baseZ = -34.2 + (m % 2) * 1.4;
      mesh.position.set(baseX, baseY, baseZ);
      this.valleyEndDecorGroup.add(mesh);
      this.valleyMistPuffs.push({
        mesh,
        baseX,
        baseY,
        baseZ,
        phase: (m / 12) + Math.random() * 0.2,
      });
    }

    // 5. Two Massive Sculpted Stone Warrior Statues flanking the waterfall (Hashirama Left & Madara Right)
    const statueStoneMat = new THREE.MeshStandardMaterial({
      color: 0x9ca195,
      map: this.stoneMaps?.map ?? null,
      normalMap: this.stoneMaps?.normalMap ?? null,
      roughnessMap: this.stoneMaps?.roughnessMap ?? null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.88,
      metalness: 0.06,
      envMapIntensity: 0.55,
    });
    this.valleyStatueMat = statueStoneMat;

    const statueDarkMat = new THREE.MeshStandardMaterial({
      color: 0x6f756a,
      map: this.stoneMaps?.map ?? null,
      roughness: 0.92,
      metalness: 0.05,
    });

    const leftStatue = this.buildValleyStatue(-1, statueStoneMat, statueDarkMat);
    leftStatue.position.set(-11.4, 0, -32.0);
    leftStatue.rotation.y = 0.58; // Facing toward the right statue & center river
    this.valleyEndGroup.add(leftStatue);

    const rightStatue = this.buildValleyStatue(1, statueStoneMat, statueDarkMat);
    rightStatue.position.set(11.4, 0, -32.0);
    rightStatue.rotation.y = -0.58; // Facing toward the left statue & center river
    this.valleyEndGroup.add(rightStatue);
  }

  private buildValleyStatue(
    side: -1 | 1,
    stoneMat: THREE.MeshStandardMaterial,
    darkStoneMat: THREE.MeshStandardMaterial
  ): THREE.Group {
    const group = new THREE.Group();

    // Weathered stepped stone plinth rising from the river
    const plinthLower = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.4, 1.5, 10),
      darkStoneMat
    );
    plinthLower.position.y = 0.45;
    plinthLower.scale.set(1.15, 1, 0.95);
    const plinthTop = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.6, 0.9, 10),
      stoneMat
    );
    plinthTop.position.y = 1.55;
    plinthTop.scale.set(1.12, 1, 0.92);
    group.add(plinthLower, plinthTop);

    // Sculpted sandals & feet
    for (const sx of [-1.25, 1.25]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 2.5), darkStoneMat);
      foot.position.set(sx, 2.45, 0.45);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.72, 4.2, 8), stoneMat);
      shin.position.set(sx, 4.9, 0.05);
      // Baggy hakama trousers above shin wraps
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 0.96, 4.5, 8), stoneMat);
      thigh.position.set(sx, 8.7, 0.08);
      group.add(foot, shin, thigh);
    }

    // Flowing waist cloak / lower robe behind legs
    const backRobe = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 3.3, 9.6, 10, 1, false, Math.PI * 0.55, Math.PI * 0.9), stoneMat);
    backRobe.position.set(0, 7.6, -0.35);
    group.add(backRobe);

    // Layered armor tassets (kusazuri) around hips
    for (let k = -1; k <= 1; k++) {
      const tasset = new THREE.Mesh(new THREE.BoxGeometry(1.45, 3.1, 0.55), darkStoneMat);
      tasset.position.set(k * 1.45, 10.6, 1.68 - Math.abs(k) * 0.25);
      tasset.rotation.x = -0.14;
      tasset.rotation.y = k * 0.28;
      group.add(tasset);
    }

    // Thick tied obi waist sash
    const obi = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.42, 1.15, 12), darkStoneMat);
    obi.position.set(0, 12.1, 0);
    obi.scale.set(1.12, 1, 0.85);
    group.add(obi);

    // Broad sculpted torso with layered horizontal samurai lamellar plates
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.25, 6.8, 10), stoneMat);
    torso.position.set(0, 15.6, 0);
    torso.scale.set(1.16, 1, 0.82);
    torso.castShadow = !this.isSoftwareGl;
    group.add(torso);

    for (let p = 0; p < 5; p++) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(4.45 - p * 0.14, 0.82, 3.55), darkStoneMat);
      plate.position.set(0, 13.4 + p * 1.05, 0.28);
      group.add(plate);
    }

    // High armored collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.62, 1.35, 10, 1, true, -Math.PI * 0.3, Math.PI * 1.6),
      darkStoneMat
    );
    collar.position.set(0, 19.3, -0.05);
    collar.rotation.y = Math.PI;
    group.add(collar);

    // 3-tiered shoulder pauldrons (Sode) on both shoulders
    for (const sx of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        const sode = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 2.85 - tier * 0.18), darkStoneMat);
        sode.position.set(sx * (3.15 + tier * 0.28), 18.6 - tier * 0.92, 0.05);
        sode.rotation.z = -sx * (0.28 + tier * 0.06);
        group.add(sode);
      }
    }

    // Katana scabbard & hilt angled across waist/hip
    const katanaGroup = new THREE.Group();
    const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 6.2, 8), darkStoneMat);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 8), stoneMat);
    guard.position.y = 2.05;
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 8), stoneMat);
    hilt.position.y = 2.82;
    katanaGroup.add(scabbard, guard, hilt);
    if (side < 0) {
      katanaGroup.position.set(-2.35, 11.4, -0.65);
      katanaGroup.rotation.set(0.35, 0, 0.72);
    } else {
      katanaGroup.position.set(-0.4, 11.8, 1.85);
      katanaGroup.rotation.set(0.12, 0.15, -0.95);
    }
    group.add(katanaGroup);

    // Sculpted Arms & Iconic Poses matching Image 1
    if (side < 0) {
      // Left statue (Hashirama): Long draped sleeves, both hands raised before chest in vertical hand seal
      for (const sx of [-1, 1]) {
        const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 3.8, 8), stoneMat);
        upperArm.position.set(sx * 3.1, 16.5, 0.35);
        upperArm.rotation.x = -0.35;
        upperArm.rotation.z = sx * 0.18;

        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.72, 3.3, 8), stoneMat);
        forearm.position.set(sx * 1.55, 16.3, 2.05);
        forearm.rotation.x = 0.85;
        forearm.rotation.z = -sx * 0.65;

        const sleeveDrape = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 1.9), stoneMat);
        sleeveDrape.position.set(sx * 2.85, 13.3, 1.25);
        sleeveDrape.rotation.z = sx * 0.08;

        group.add(upperArm, forearm, sleeveDrape);
      }
      // Joined hands at chest forming Seal of Confrontation
      const hands = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.75, 1.1), darkStoneMat);
      hands.position.set(0, 17.5, 2.85);
      group.add(hands);
    } else {
      // Right statue (Madara): Right hand raised near shoulder/collar, left hand resting on katana hilt
      const rightUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.92, 3.8, 8), stoneMat);
      rightUpper.position.set(-3.15, 17.2, 0.55);
      rightUpper.rotation.z = -0.32;
      rightUpper.rotation.x = -0.45;
      const rightForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.66, 3.0, 8), stoneMat);
      rightForearm.position.set(-2.0, 18.8, 1.55);
      rightForearm.rotation.z = 0.55;
      rightForearm.rotation.x = 0.55;
      const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.58, 8, 8), stoneMat);
      rightHand.position.set(-1.35, 19.65, 1.95);

      const leftUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.92, 4.1, 8), stoneMat);
      leftUpper.position.set(3.2, 16.0, 0.45);
      leftUpper.rotation.z = 0.22;
      const leftForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.68, 3.6, 8), stoneMat);
      leftForearm.position.set(1.85, 13.6, 1.65);
      leftForearm.rotation.z = 0.62;
      leftForearm.rotation.x = -0.68;
      const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.56, 8, 8), stoneMat);
      leftHand.position.set(0.95, 12.6, 2.25);

      const cloakWing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 2.0), stoneMat);
      cloakWing.position.set(-3.0, 14.0, -0.4);
      group.add(rightUpper, rightForearm, rightHand, leftUpper, leftForearm, leftHand, cloakWing);
    }

    // Sculpted Neck, Head, Jaw, Nose Ridge, & Distinct Warrior Silhouette
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.05, 1.4, 8), stoneMat);
    neck.position.set(0, 19.8, 0.05);

    const head = new THREE.Mesh(new THREE.SphereGeometry(1.58, 14, 12), stoneMat);
    head.position.set(0, 21.65, 0.12);
    head.scale.set(0.92, 1.18, 1.02);
    head.castShadow = !this.isSoftwareGl;

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.35, 1.75), stoneMat);
    jaw.position.set(0, 20.85, 0.42);
    jaw.scale.set(1, 1, 0.92);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.55), stoneMat);
    nose.position.set(0, 21.65, 1.62);
    nose.rotation.x = -0.18;

    const brow = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.36, 0.58), darkStoneMat);
    brow.position.set(0, 22.25, 1.42);

    group.add(neck, head, jaw, nose, brow);

    if (side < 0) {
      // Left statue headband + long layered stone hair flowing down back
      const headband = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 0.62, 14), darkStoneMat);
      headband.position.set(0, 22.6, 0.14);
      headband.scale.set(0.96, 1, 1.05);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.52, 0.25), stoneMat);
      plate.position.set(0, 22.62, 1.65);

      const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(1.66, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), darkStoneMat);
      hairCrown.position.set(0, 21.95, 0.02);
      const hairBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.8, 1.65), darkStoneMat);
      hairBack.position.set(0, 20.1, -1.25);
      hairBack.rotation.x = 0.12;
      group.add(headband, plate, hairCrown, hairBack);
    } else {
      // Right statue strong sculpted bald/cropped warrior head profile matching Image 1
      const craniumRidge = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), stoneMat);
      craniumRidge.position.set(0, 22.15, -0.05);
      craniumRidge.scale.set(0.94, 1.12, 1.02);
      for (const sx of [-1.42, 1.42]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.78, 0.55), stoneMat);
        ear.position.set(sx, 21.55, 0.02);
        group.add(ear);
      }
      group.add(craniumRidge);
    }

    return group;
  }

  private buildCleanArenaStructure() {
    this.cleanArenaGroup.visible = false;
    this.cleanTorchHalos = [];

    const slateDarkMat = new THREE.MeshStandardMaterial({
      color: 0x162235,
      map: this.stoneMaps?.map ?? null,
      roughness: 0.42,
      metalness: 0.28,
      envMapIntensity: 0.65,
    });
    const slateRimMat = new THREE.MeshStandardMaterial({
      color: 0x263852,
      map: this.stoneMaps?.map ?? null,
      roughness: 0.35,
      metalness: 0.35,
      envMapIntensity: 0.85,
    });
    const voidMat = new THREE.MeshBasicMaterial({ color: 0x050304 });

    // 1. Elevated Circular Slate Platform Rim + Abyssal Plinth dropping into Chamber Darkness
    const rimCurb = new THREE.Mesh(
      new THREE.TorusGeometry(ARENA_RADIUS + 0.28, 0.36, 12, 72),
      slateRimMat
    );
    rimCurb.rotation.x = Math.PI / 2;
    rimCurb.position.y = -0.04;
    this.cleanArenaGroup.add(rimCurb);

    const abyssPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS + 0.65, ARENA_RADIUS - 1.2, 16, 64),
      slateDarkMat
    );
    abyssPlinth.position.y = -8.2;
    this.cleanArenaGroup.add(abyssPlinth);

    const abyssFloor = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS - 2, 42, 48),
      voidMat
    );
    abyssFloor.rotation.x = -Math.PI / 2;
    abyssFloor.position.y = -15.5;
    this.cleanArenaGroup.add(abyssFloor);

    // 2. Radiant Cyan-Blue Floor Illumination Ring (cast inward across concentric tiles)
    this.cleanFloorGlowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vWorldXZ;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vWorldXZ;
        void main() {
          float r = length(vWorldXZ);
          float ang = atan(vWorldXZ.y, vWorldXZ.x);
          float normR = clamp(r / 22.5, 0.0, 1.0);

          // Pulsing inward flame illumination + subtle angular dancing rays
          float dance = 0.85 + 0.15 * sin(ang * 14.0 + uTime * 3.8) * cos(ang * 9.0 - uTime * 2.6);
          float rimHot = smoothstep(0.84, 0.99, normR);
          float innerWash = pow(normR, 2.2) * 0.42;

          vec3 cyanCol = vec3(0.18, 0.72, 1.0);
          vec3 whiteHot = vec3(0.82, 0.96, 1.0);
          vec3 col = mix(cyanCol, whiteHot, rimHot * 0.85);
          float alpha = clamp((innerWash + rimHot * 0.95) * dance, 0.0, 0.92);

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const floorGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(7.0, ARENA_RADIUS + 0.05, 72),
      this.cleanFloorGlowMat
    );
    floorGlowRing.rotation.x = -Math.PI / 2;
    floorGlowRing.position.y = 0.025;
    this.cleanArenaGroup.add(floorGlowRing);

    // 3. Continuous Swirling Cyan-Blue Perimeter Fire Ring (Image 2 signature border)
    this.cleanFireRingMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float x = vUv.x * 6.2831853;
          float y = vUv.y;

          // Swirling multi-harmonic blue flame tongues climbing around the rim
          float w1 = sin(x * 16.0 - uTime * 5.2 + y * 5.0);
          float w2 = cos(x * 29.0 + uTime * 6.8 - y * 7.5);
          float w3 = sin(x * 47.0 - uTime * 9.5 + sin(x * 7.0) * 2.0);
          float flameShape = clamp(0.62 + 0.25 * w1 + 0.18 * w2 + 0.14 * w3 - y * 1.18, 0.0, 1.0);

          float core = smoothstep(0.32, 0.88, flameShape) * smoothstep(0.45, 0.0, y);
          float wisps = smoothstep(0.08, 0.65, flameShape);
          float baseLine = smoothstep(0.18, 0.0, y);

          vec3 deepBlue = vec3(0.06, 0.45, 0.98);
          vec3 cyanGlow = vec3(0.28, 0.86, 1.0);
          vec3 hotCore = vec3(0.92, 0.99, 1.0);

          vec3 col = mix(deepBlue, cyanGlow, wisps);
          col = mix(col, hotCore, clamp(core + baseLine * 0.75, 0.0, 1.0));
          float alpha = clamp(wisps * 0.88 + baseLine * 0.75, 0.0, 0.96);

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const fireCurtain = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS - 0.18, ARENA_RADIUS + 0.12, 2.35, 96, 6, true),
      this.cleanFireRingMat
    );
    fireCurtain.position.y = 1.12;
    this.cleanArenaGroup.add(fireCurtain);

    const emberRim = new THREE.Mesh(
      new THREE.TorusGeometry(ARENA_RADIUS - 0.06, 0.14, 8, 96),
      new THREE.MeshBasicMaterial({
        color: 0xbaf2ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
      })
    );
    emberRim.rotation.x = Math.PI / 2;
    emberRim.position.y = 0.08;
    this.cleanArenaGroup.add(emberRim);

    // 4. Eight Tall Slender Flared-Chalice Ritual Torches with Animated Roaring Blue Flames
    const torchProfile = [
      new THREE.Vector2(0.0, -0.4),
      new THREE.Vector2(0.75, -0.4),
      new THREE.Vector2(0.55, 0.05),
      new THREE.Vector2(0.32, 0.6),
      new THREE.Vector2(0.24, 3.6),
      new THREE.Vector2(0.34, 6.7),
      new THREE.Vector2(0.56, 7.15),
      new THREE.Vector2(0.46, 7.35),
      new THREE.Vector2(1.18, 8.2),
      new THREE.Vector2(1.42, 8.55),
      new THREE.Vector2(1.18, 8.58),
      new THREE.Vector2(0.72, 7.75),
      new THREE.Vector2(0.0, 7.7),
    ];
    const torchGeo = new THREE.LatheGeometry(torchProfile, 16);

    this.cleanTorchFlameMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float sway = sin(uTime * 7.5 + p.y * 2.2) * 0.14 * uv.y;
          float swayZ = cos(uTime * 6.4 + p.y * 2.6) * 0.14 * uv.y;
          p.x += sway;
          p.z += swayZ;
          // Pinch upward into flickering teardrop flame tip
          float tipPinch = pow(clamp(1.0 - uv.y, 0.02, 1.0), 0.72);
          p.x *= tipPinch * 1.15;
          p.z *= tipPinch * 1.15;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float lick = sin(vUv.x * 18.0 - uTime * 8.0 + vUv.y * 6.0) * 0.5 + 0.5;
          float core = smoothstep(0.65, 0.05, vUv.y) * (0.7 + 0.3 * lick);
          float alpha = smoothstep(1.0, 0.18, vUv.y) * (0.65 + 0.35 * lick);

          vec3 outerBlue = vec3(0.12, 0.65, 1.0);
          vec3 innerWhite = vec3(0.92, 0.99, 1.0);
          vec3 col = mix(outerBlue, innerWhite, core);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const flameMeshGeo = new THREE.CylinderGeometry(0.12, 0.96, 3.3, 14, 10, true);
    flameMeshGeo.translate(0, 1.65, 0);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const basinGlowMat = new THREE.MeshBasicMaterial({
      color: 0xbaf2ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });

    const torchCount = 8;
    for (let i = 0; i < torchCount; i++) {
      const ang = ((i + 0.5) / torchCount) * Math.PI * 2;
      const rT = ARENA_RADIUS + 0.45;
      const px = Math.cos(ang) * rT;
      const pz = Math.sin(ang) * rT;

      const pedestal = new THREE.Mesh(torchGeo, slateRimMat);
      pedestal.position.set(px, 0, pz);
      pedestal.castShadow = !this.isSoftwareGl;

      const basinGlow = new THREE.Mesh(new THREE.CircleGeometry(1.12, 16), basinGlowMat);
      basinGlow.rotation.x = -Math.PI / 2;
      basinGlow.position.set(px, 8.42, pz);

      const flame = new THREE.Mesh(flameMeshGeo, this.cleanTorchFlameMat);
      flame.position.set(px, 8.2, pz);
      flame.rotation.y = ang;

      const halo = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), haloMat);
      halo.position.set(px, 9.65, pz);
      halo.scale.set(1.05, 1.65, 1.05);

      this.cleanArenaGroup.add(pedestal, basinGlow, flame);
      this.cleanArenaDecorGroup.add(halo);
      this.cleanTorchHalos.push({
        mesh: halo,
        baseY: 9.65,
        phase: i * 1.15,
      });
    }

    // 5. Towering Alternating Golden-Ochre & Dark Umber Cylindrical Chamber Wall (Image 2 backdrop)
    const chamberWallMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vLocalPos;
        void main() {
          vUv = uv;
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vLocalPos;
        void main() {
          float ang = atan(vLocalPos.z, vLocalPos.x);
          // 12 broad dramatic vertical alternating light-and-shadow columns
          float band = sin(ang * 12.0);
          float litMask = smoothstep(-0.18, 0.22, band);

          // Subtle vertical stone shading fading smoothly into dark abyss & upper void
          float hNorm = clamp((vLocalPos.y + 12.0) / 58.0, 0.0, 1.0);
          float verticalFade = smoothstep(0.0, 0.22, hNorm) * smoothstep(1.0, 0.72, hNorm);

          vec3 darkUmber = vec3(0.045, 0.025, 0.018);
          vec3 deepShadow = vec3(0.11, 0.07, 0.03);
          vec3 warmOchre = vec3(0.58, 0.45, 0.18);
          vec3 brightGold = vec3(0.84, 0.72, 0.34);

          vec3 litPanel = mix(warmOchre, brightGold, 0.45 + 0.35 * sin(ang * 12.0 + 0.6));
          litPanel *= (0.55 + 0.45 * verticalFade);

          vec3 col = mix(deepShadow, litPanel, litMask);
          col = mix(darkUmber, col, verticalFade);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const chamberWall = new THREE.Mesh(
      new THREE.CylinderGeometry(38.0, 38.0, 58, 72, 1, true),
      chamberWallMat
    );
    chamberWall.position.y = 17;
    this.cleanArenaGroup.add(chamberWall);

    // 12 Real 3D dark vertical chamber pilasters for crisp parallax depth
    const pilasterMat = new THREE.MeshStandardMaterial({
      color: 0x18100c,
      roughness: 0.78,
      metalness: 0.18,
    });
    const pilasterGeo = new THREE.BoxGeometry(2.2, 54, 2.0);
    const pilasterIm = new THREE.InstancedMesh(pilasterGeo, pilasterMat, 12);
    const pDummy = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      const ang = ((i + 0.5) / 12) * Math.PI * 2;
      pDummy.position.set(Math.cos(ang) * 36.6, 17, Math.sin(ang) * 36.6);
      pDummy.rotation.set(0, -ang, 0);
      pDummy.updateMatrix();
      pilasterIm.setMatrixAt(i, pDummy.matrix);
    }
    pilasterIm.instanceMatrix.needsUpdate = true;
    pilasterIm.computeBoundingSphere();
    this.cleanArenaDecorGroup.add(pilasterIm);

    // 6. Upper-Right Monochrome Ceremonial Gatehouse / Portal Archway (Image 2 iconic detail)
    const portalGroup = new THREE.Group();
    const portalAng = -Math.PI * 0.36; // Upper-right background (+X, -Z)
    const portalR = 35.4;
    portalGroup.position.set(Math.cos(portalAng) * portalR, 12.5, Math.sin(portalAng) * portalR);
    portalGroup.lookAt(0, 12.5, 0);

    const portalFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1f242d,
      roughness: 0.55,
      metalness: 0.25,
    });
    const portalGlowWhiteMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
    });
    const portalDarkStripeMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
    });

    // Left & right towering monolith piers flanking the pointed portal opening
    for (const sx of [-4.2, 4.2]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 22, 2.2), portalFrameMat);
      pier.position.set(sx, 0, 0);
      portalGroup.add(pier);
    }
    // Luminous silver-white threshold floor & dark arched vault backdrop
    const portalThreshold = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 10.5), portalGlowWhiteMat);
    portalThreshold.position.set(0, -4.5, 0.2);
    const portalUpperArch = new THREE.Mesh(new THREE.CircleGeometry(3.4, 20, 0, Math.PI), portalDarkStripeMat);
    portalUpperArch.position.set(0, 3.8, 0.25);
    portalUpperArch.scale.set(1.0, 1.85, 1.0);
    portalGroup.add(portalThreshold, portalUpperArch);

    // Monochrome horizontal architectural bands inside upper arch (matching Image 2 silhouette)
    for (let r = 0; r < 6; r++) {
      const wBand = 5.4 - r * 0.68;
      const band = new THREE.Mesh(new THREE.PlaneGeometry(wBand, 0.32), portalGlowWhiteMat);
      band.position.set(0, 4.4 + r * 0.82, 0.32);
      portalGroup.add(band);
    }
    this.cleanArenaGroup.add(portalGroup);
  }
}
