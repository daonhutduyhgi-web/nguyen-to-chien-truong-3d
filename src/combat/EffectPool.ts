import * as THREE from 'three';

/**
 * Shared Effect Standards & Pooling Rules for all element skills (existing & future).
 * - Reuse particles, geometries, and constant materials (never dispose `userData.shared` resources).
 * - Disable shadow casting/receiving on particles, magic circles, and VFX meshes.
 * - Cap dynamic point lights to MAX_DYNAMIC_LIGHTS with zero runtime light object add/remove churn.
 * - Clean up per-instance VFX objects/materials cleanly when a skill finishes.
 * - Preserve 100% of original colors, emissive intensity, additive blending, opacities, and scale.
 */
export const EFFECT_STANDARDS = {
  maxDynamicLights: 4,
  particlesCastShadow: false,
  particlesReceiveShadow: false,
  magicCirclesCastShadow: false,
  magicCirclesReceiveShadow: false,
  vfxCastShadow: false,
  vfxReceiveShadow: false,
  maxCachedGeometries: 256,
  maxCachedMaterials: 256,
} as const;

export interface DynamicLightSlot {
  id: number;
  light: THREE.PointLight;
  active: boolean;
  age: number;
  life: number;
  baseIntensity: number;
  autoFade: boolean;
  seq: number;
}

const _whiteColor = new THREE.Color(0xffffff);

function markShared<T extends THREE.BufferGeometry | THREE.Material>(resource: T): T {
  resource.userData.shared = true;
  return resource;
}

/**
 * Disables shadow casting and receiving recursively for any particle, magic circle, or VFX tree.
 */
export function disableEffectShadows(root: THREE.Object3D): THREE.Object3D {
  root.traverse((obj) => {
    obj.castShadow = false;
    obj.receiveShadow = false;
  });
  return root;
}

/**
 * Standard preparation hook for any spawned VFX / Magic Circle object tree.
 * Disables shadow passes without altering colors, materials, opacity, or dimensions.
 */
export function prepareEffectObject<T extends THREE.Object3D>(root: T): T {
  disableEffectShadows(root);
  return root;
}

/**
 * Safely detaches a VFX object tree and disposes only non-shared geometries and materials.
 * Geometries or materials marked `userData.shared === true` remain cached for future casts.
 */
export function safeDisposeObjectTree(root: THREE.Object3D, expectedParent?: THREE.Object3D | null): void {
  if (!root) return;
  if (expectedParent && root.parent === expectedParent) {
    expectedParent.remove(root);
  } else {
    root.removeFromParent();
  }

  root.traverse((obj) => {
    const anyObj = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };

    if (anyObj.geometry && !anyObj.geometry.userData?.shared) {
      anyObj.geometry.dispose();
    }

    if (anyObj.material) {
      if (Array.isArray(anyObj.material)) {
        for (const mat of anyObj.material) {
          if (mat && !mat.userData?.shared) {
            mat.dispose();
          }
        }
      } else if (!anyObj.material.userData?.shared) {
        anyObj.material.dispose();
      }
    }
  });
}

class EffectPoolManager {
  // Core shared unit geometries (marked userData.shared = true)
  private _unitPlaneGeo: THREE.PlaneGeometry | null = null;
  private _unitSphereGeo: THREE.SphereGeometry | null = null;
  private _unitSphereLowGeo: THREE.SphereGeometry | null = null;
  private _unitBoxGeo: THREE.BoxGeometry | null = null;
  private _unitOctahedronGeo: THREE.OctahedronGeometry | null = null;
  private _unitIcosahedronGeo: THREE.IcosahedronGeometry | null = null;
  private _unitCircleGeoCache = new Map<number, THREE.CircleGeometry>();
  private _unitCylinderGeoCache = new Map<string, THREE.CylinderGeometry>();
  private _unitConeGeoCache = new Map<string, THREE.ConeGeometry>();
  private _paramGeoCache = new Map<string, THREE.BufferGeometry>();
  private _sharedMatCache = new Map<string, THREE.Material>();

  // Capped Dynamic PointLight Pool (attached once to scene/root so Three.js never recompiles shaders)
  private lightRoot = new THREE.Group();
  private lightSlots: DynamicLightSlot[] = [];
  private lightSeq = 0;

  constructor() {
    this.lightRoot.name = 'EffectPoolDynamicLights';
    for (let i = 0; i < EFFECT_STANDARDS.maxDynamicLights; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 12, 2);
      light.castShadow = false;
      // Keep visible=true with intensity=0 so shader program light count stays constant
      light.visible = true;
      light.position.set(0, -50, 0);
      this.lightRoot.add(light);
      this.lightSlots.push({
        id: i + 1,
        light,
        active: false,
        age: 0,
        life: 0,
        baseIntensity: 0,
        autoFade: true,
        seq: 0,
      });
    }
  }

  public getWhiteColor(): THREE.Color {
    return _whiteColor;
  }

  public attachLightRoot(parent: THREE.Object3D): void {
    if (this.lightRoot.parent !== parent) {
      parent.add(this.lightRoot);
    }
  }

  /**
   * Acquires a pooled dynamic PointLight (strictly capped at MAX_DYNAMIC_LIGHTS = 4, no shadows).
   * If all slots are occupied, recycles the oldest light slot.
   */
  public acquireDynamicLight(
    pos: THREE.Vector3,
    colorHex: number,
    intensity: number,
    distance = 10,
    life = 0.45,
    decay = 2,
    autoFade = true
  ): DynamicLightSlot | null {
    if (this.lightSlots.length === 0) return null;

    let chosen: DynamicLightSlot | null = null;
    for (const slot of this.lightSlots) {
      if (!slot.active) {
        chosen = slot;
        break;
      }
    }
    if (!chosen) {
      // Steal oldest active slot to respect hard dynamic light cap
      chosen = this.lightSlots[0];
      for (let i = 1; i < this.lightSlots.length; i++) {
        if (this.lightSlots[i].seq < chosen.seq) {
          chosen = this.lightSlots[i];
        }
      }
    }

    chosen.active = true;
    chosen.age = 0;
    chosen.life = Math.max(0.05, life);
    chosen.baseIntensity = intensity;
    chosen.autoFade = autoFade;
    chosen.seq = ++this.lightSeq;

    chosen.light.position.copy(pos);
    chosen.light.color.setHex(colorHex);
    chosen.light.intensity = intensity;
    chosen.light.distance = distance;
    chosen.light.decay = decay;
    chosen.light.castShadow = false;
    return chosen;
  }

  public releaseDynamicLight(slot: DynamicLightSlot | null | undefined): void {
    if (!slot) return;
    slot.active = false;
    slot.age = 0;
    slot.baseIntensity = 0;
    slot.light.intensity = 0;
    slot.light.position.set(0, -50, 0);
  }

  public updateDynamicLights(dt: number): void {
    for (const slot of this.lightSlots) {
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.life) {
        this.releaseDynamicLight(slot);
      } else if (slot.autoFade) {
        const t = slot.age / slot.life;
        slot.light.intensity = slot.baseIntensity * Math.max(0, 1 - t);
      }
    }
  }

  public clearDynamicLights(): void {
    for (const slot of this.lightSlots) {
      this.releaseDynamicLight(slot);
    }
  }

  // ==================== SHARED UNIT GEOMETRIES ====================

  public getUnitPlaneGeo(): THREE.PlaneGeometry {
    if (!this._unitPlaneGeo) {
      this._unitPlaneGeo = markShared(new THREE.PlaneGeometry(1, 1));
    }
    return this._unitPlaneGeo;
  }

  public getUnitSphereGeo(): THREE.SphereGeometry {
    if (!this._unitSphereGeo) {
      this._unitSphereGeo = markShared(new THREE.SphereGeometry(1, 16, 12));
    }
    return this._unitSphereGeo;
  }

  public getUnitSphereLowGeo(): THREE.SphereGeometry {
    if (!this._unitSphereLowGeo) {
      this._unitSphereLowGeo = markShared(new THREE.SphereGeometry(1, 12, 10));
    }
    return this._unitSphereLowGeo;
  }

  public getUnitBoxGeo(): THREE.BoxGeometry {
    if (!this._unitBoxGeo) {
      this._unitBoxGeo = markShared(new THREE.BoxGeometry(1, 1, 1));
    }
    return this._unitBoxGeo;
  }

  public getUnitOctahedronGeo(): THREE.OctahedronGeometry {
    if (!this._unitOctahedronGeo) {
      this._unitOctahedronGeo = markShared(new THREE.OctahedronGeometry(1, 0));
    }
    return this._unitOctahedronGeo;
  }

  public getUnitIcosahedronGeo(): THREE.IcosahedronGeometry {
    if (!this._unitIcosahedronGeo) {
      this._unitIcosahedronGeo = markShared(new THREE.IcosahedronGeometry(1, 1));
    }
    return this._unitIcosahedronGeo;
  }

  public getUnitCircleGeo(segments = 36): THREE.CircleGeometry {
    let geo = this._unitCircleGeoCache.get(segments);
    if (!geo) {
      geo = markShared(new THREE.CircleGeometry(1, segments));
      this._unitCircleGeoCache.set(segments, geo);
    }
    return geo;
  }

  public getUnitCylinderZGeo(
    radialSegments = 8,
    openEnded = false,
    topRatio = 1,
    bottomRatio = 1
  ): THREE.CylinderGeometry {
    const key = `${radialSegments}_${openEnded ? 1 : 0}_${topRatio.toFixed(2)}_${bottomRatio.toFixed(2)}_z`;
    let geo = this._unitCylinderGeoCache.get(key);
    if (!geo) {
      geo = markShared(new THREE.CylinderGeometry(topRatio, bottomRatio, 1, radialSegments, 1, openEnded));
      geo.rotateX(Math.PI / 2);
      this._unitCylinderGeoCache.set(key, geo);
    }
    return geo;
  }

  public getUnitBeamCylinderZGeo(
    radiusTop = 1,
    radiusBottom = 1,
    radialSegments = 16,
    openEnded = true
  ): THREE.CylinderGeometry {
    const key = `${radialSegments}_${openEnded ? 1 : 0}_${radiusTop.toFixed(2)}_${radiusBottom.toFixed(2)}_z05`;
    let geo = this._unitCylinderGeoCache.get(key);
    if (!geo) {
      geo = markShared(new THREE.CylinderGeometry(radiusTop, radiusBottom, 1, radialSegments, 1, openEnded));
      geo.rotateX(Math.PI / 2);
      geo.translate(0, 0, 0.5);
      this._unitCylinderGeoCache.set(key, geo);
    }
    return geo;
  }

  public getUnitConeGeo(radialSegments = 6, rotateZ = false): THREE.ConeGeometry {
    const key = `${radialSegments}_${rotateZ ? 'z' : 'y'}`;
    let geo = this._unitConeGeoCache.get(key);
    if (!geo) {
      geo = markShared(new THREE.ConeGeometry(1, 1, radialSegments));
      if (rotateZ) geo.rotateX(Math.PI / 2);
      this._unitConeGeoCache.set(key, geo);
    }
    return geo;
  }

  // ==================== SHARED PARAMETRIC GEOMETRIES ====================

  private getOrCreateGeo<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
    const existing = this._paramGeoCache.get(key);
    if (existing) return existing as T;
    const created = markShared(factory());
    if (this._paramGeoCache.size < EFFECT_STANDARDS.maxCachedGeometries) {
      this._paramGeoCache.set(key, created);
    }
    return created;
  }

  public getRingGeo(
    innerRadius: number,
    outerRadius: number,
    thetaSegments = 32,
    phiSegments = 1,
    thetaStart = 0,
    thetaLength = Math.PI * 2
  ): THREE.RingGeometry {
    const key = `ring_${innerRadius.toFixed(3)}_${outerRadius.toFixed(3)}_${thetaSegments}_${phiSegments}_${thetaStart.toFixed(3)}_${thetaLength.toFixed(3)}`;
    return this.getOrCreateGeo(
      key,
      () => new THREE.RingGeometry(innerRadius, outerRadius, thetaSegments, phiSegments, thetaStart, thetaLength)
    );
  }

  public getTorusGeo(
    radius: number,
    tube: number,
    radialSegments = 8,
    tubularSegments = 24,
    arc = Math.PI * 2
  ): THREE.TorusGeometry {
    const key = `torus_${radius.toFixed(3)}_${tube.toFixed(3)}_${radialSegments}_${tubularSegments}_${arc.toFixed(3)}`;
    return this.getOrCreateGeo(
      key,
      () => new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments, arc)
    );
  }

  public getCylinderGeo(
    radiusTop: number,
    radiusBottom: number,
    height: number,
    radialSegments = 8,
    openEnded = false,
    rotateXHalfPi = false
  ): THREE.CylinderGeometry {
    const key = `cyl_${radiusTop.toFixed(3)}_${radiusBottom.toFixed(3)}_${height.toFixed(3)}_${radialSegments}_${openEnded ? 1 : 0}_${rotateXHalfPi ? 1 : 0}`;
    return this.getOrCreateGeo(key, () => {
      const g = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, 1, openEnded);
      if (rotateXHalfPi) g.rotateX(Math.PI / 2);
      return g;
    });
  }

  public getConeGeo(
    radius: number,
    height: number,
    radialSegments = 6,
    rotateXHalfPi = false
  ): THREE.ConeGeometry {
    const key = `cone_${radius.toFixed(3)}_${height.toFixed(3)}_${radialSegments}_${rotateXHalfPi ? 1 : 0}`;
    return this.getOrCreateGeo(key, () => {
      const g = new THREE.ConeGeometry(radius, height, radialSegments);
      if (rotateXHalfPi) g.rotateX(Math.PI / 2);
      return g;
    });
  }

  public getSphereGeo(
    radius: number,
    widthSegments = 16,
    heightSegments = 12
  ): THREE.SphereGeometry {
    const key = `sph_${radius.toFixed(3)}_${widthSegments}_${heightSegments}`;
    return this.getOrCreateGeo(key, () => new THREE.SphereGeometry(radius, widthSegments, heightSegments));
  }

  public getOctahedronGeo(radius: number, detail = 0): THREE.OctahedronGeometry {
    const key = `oct_${radius.toFixed(3)}_${detail}`;
    return this.getOrCreateGeo(key, () => new THREE.OctahedronGeometry(radius, detail));
  }

  public getIcosahedronGeo(radius: number, detail = 0): THREE.IcosahedronGeometry {
    const key = `ico_${radius.toFixed(3)}_${detail}`;
    return this.getOrCreateGeo(key, () => new THREE.IcosahedronGeometry(radius, detail));
  }

  public getBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
    const key = `box_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
    return this.getOrCreateGeo(key, () => new THREE.BoxGeometry(w, h, d));
  }

  public getCircleGeo(radius: number, segments = 32): THREE.CircleGeometry {
    const key = `circ_${radius.toFixed(3)}_${segments}`;
    return this.getOrCreateGeo(key, () => new THREE.CircleGeometry(radius, segments));
  }

  // ==================== SHARED CONSTANT MATERIALS ====================

  /**
   * Returns a cached shared MeshBasicMaterial (marked `userData.shared = true`).
   * IMPORTANT: Only use for materials whose opacity/color will NOT be mutated per-instance.
   */
  public getSharedBasicMaterial(opts: {
    color: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    blending?: THREE.Blending;
    depthWrite?: boolean;
  }): THREE.MeshBasicMaterial {
    const key = `basic_${opts.color}_${opts.transparent ? 1 : 0}_${(opts.opacity ?? 1).toFixed(2)}_${opts.side ?? THREE.FrontSide}_${opts.blending ?? THREE.NormalBlending}_${opts.depthWrite ?? true}`;
    const existing = this._sharedMatCache.get(key);
    if (existing) return existing as THREE.MeshBasicMaterial;
    const mat = markShared(
      new THREE.MeshBasicMaterial({
        color: opts.color,
        transparent: opts.transparent ?? false,
        opacity: opts.opacity ?? 1,
        side: opts.side ?? THREE.FrontSide,
        blending: opts.blending ?? THREE.NormalBlending,
        depthWrite: opts.depthWrite ?? true,
      })
    );
    if (this._sharedMatCache.size < EFFECT_STANDARDS.maxCachedMaterials) {
      this._sharedMatCache.set(key, mat);
    }
    return mat;
  }

  /**
   * Returns a cached shared MeshStandardMaterial (marked `userData.shared = true`).
   * IMPORTANT: Only use for constant non-fading parts.
   */
  public getSharedStandardMaterial(opts: {
    color: number;
    emissive?: number;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    transparent?: boolean;
    opacity?: number;
    flatShading?: boolean;
    side?: THREE.Side;
  }): THREE.MeshStandardMaterial {
    const key = `std_${opts.color}_${opts.emissive ?? 0}_${(opts.emissiveIntensity ?? 1).toFixed(2)}_${(opts.roughness ?? 0.5).toFixed(2)}_${(opts.metalness ?? 0).toFixed(2)}_${opts.transparent ? 1 : 0}_${(opts.opacity ?? 1).toFixed(2)}_${opts.flatShading ? 1 : 0}_${opts.side ?? THREE.FrontSide}`;
    const existing = this._sharedMatCache.get(key);
    if (existing) return existing as THREE.MeshStandardMaterial;
    const mat = markShared(
      new THREE.MeshStandardMaterial({
        color: opts.color,
        emissive: opts.emissive ?? 0x000000,
        emissiveIntensity: opts.emissiveIntensity ?? 1,
        roughness: opts.roughness ?? 0.5,
        metalness: opts.metalness ?? 0,
        transparent: opts.transparent ?? false,
        opacity: opts.opacity ?? 1,
        flatShading: opts.flatShading ?? false,
        side: opts.side ?? THREE.FrontSide,
      })
    );
    if (this._sharedMatCache.size < EFFECT_STANDARDS.maxCachedMaterials) {
      this._sharedMatCache.set(key, mat);
    }
    return mat;
  }

  /**
   * Returns a cached shared MeshPhysicalMaterial (marked `userData.shared = true`).
   * IMPORTANT: Only use for constant non-fading parts.
   */
  public getSharedPhysicalMaterial(opts: {
    color: number;
    emissive?: number;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    transparent?: boolean;
    opacity?: number;
    flatShading?: boolean;
    side?: THREE.Side;
  }): THREE.MeshPhysicalMaterial {
    const key = `phys_${opts.color}_${opts.emissive ?? 0}_${(opts.emissiveIntensity ?? 1).toFixed(2)}_${(opts.roughness ?? 0.5).toFixed(2)}_${(opts.metalness ?? 0).toFixed(2)}_${opts.transparent ? 1 : 0}_${(opts.opacity ?? 1).toFixed(2)}_${opts.flatShading ? 1 : 0}_${opts.side ?? THREE.FrontSide}`;
    const existing = this._sharedMatCache.get(key);
    if (existing) return existing as THREE.MeshPhysicalMaterial;
    const mat = markShared(
      new THREE.MeshPhysicalMaterial({
        color: opts.color,
        emissive: opts.emissive ?? 0x000000,
        emissiveIntensity: opts.emissiveIntensity ?? 1,
        roughness: opts.roughness ?? 0.5,
        metalness: opts.metalness ?? 0,
        transparent: opts.transparent ?? false,
        opacity: opts.opacity ?? 1,
        flatShading: opts.flatShading ?? false,
        side: opts.side ?? THREE.FrontSide,
      })
    );
    if (this._sharedMatCache.size < EFFECT_STANDARDS.maxCachedMaterials) {
      this._sharedMatCache.set(key, mat);
    }
    return mat;
  }

  // ==================== STANDARD MAGIC CIRCLE BUILDER ====================

  /**
   * Standardized Magic Circle builder shared by Water, Lightning, and future elements.
   * - Reuses shared unit PlaneGeometry (no per-cast geometry allocation).
   * - Disables shadow casting & receiving automatically.
   * - Preserves 100% of textures, colors, additive blending, and opacities.
   */
  public createMagicCircleDisc(opts: {
    texture: THREE.Texture;
    diameter: number;
    mainColor?: number;
    haloColor: number;
    opacity?: number;
    haloScale?: number;
    haloOpacityFactor?: number;
    haloOffsetZ?: number;
    haloRotationZ?: number;
    haloInSpinner?: boolean;
  }): { group: THREE.Group; spinner: THREE.Group } {
    const group = new THREE.Group();
    const spinner = new THREE.Group();
    const opacity = opts.opacity ?? 0.95;
    const unitPlane = this.getUnitPlaneGeo();

    const mainMat = new THREE.MeshBasicMaterial({
      map: opts.texture,
      color: opts.mainColor ?? 0xffffff,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    mainMat.userData.baseOpacity = opacity;
    const mainPlane = new THREE.Mesh(unitPlane, mainMat);
    mainPlane.scale.set(opts.diameter, opts.diameter, 1);

    const haloOpacity = opacity * (opts.haloOpacityFactor ?? 0.42);
    const haloMat = new THREE.MeshBasicMaterial({
      map: opts.texture,
      color: opts.haloColor,
      transparent: true,
      opacity: haloOpacity,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    haloMat.userData.baseOpacity = haloOpacity;
    const haloSize = opts.diameter * (opts.haloScale ?? 1.04);
    const haloPlane = new THREE.Mesh(unitPlane, haloMat);
    haloPlane.scale.set(haloSize, haloSize, 1);
    haloPlane.position.z = opts.haloOffsetZ ?? -0.015;
    if (opts.haloRotationZ) {
      haloPlane.rotation.z = opts.haloRotationZ;
    }

    if (opts.haloInSpinner === false) {
      group.add(mainPlane);
      spinner.add(haloPlane);
      group.add(spinner);
    } else {
      spinner.add(mainPlane, haloPlane);
      group.add(spinner);
    }

    disableEffectShadows(group);
    return { group, spinner };
  }

  public disposeAll(): void {
    this.clearDynamicLights();
    this.lightRoot.removeFromParent();

    this._unitPlaneGeo?.dispose();
    this._unitSphereGeo?.dispose();
    this._unitSphereLowGeo?.dispose();
    this._unitBoxGeo?.dispose();
    this._unitOctahedronGeo?.dispose();
    this._unitIcosahedronGeo?.dispose();
    this._unitPlaneGeo = null;
    this._unitSphereGeo = null;
    this._unitSphereLowGeo = null;
    this._unitBoxGeo = null;
    this._unitOctahedronGeo = null;
    this._unitIcosahedronGeo = null;

    for (const geo of this._unitCircleGeoCache.values()) geo.dispose();
    this._unitCircleGeoCache.clear();
    for (const geo of this._unitCylinderGeoCache.values()) geo.dispose();
    this._unitCylinderGeoCache.clear();
    for (const geo of this._unitConeGeoCache.values()) geo.dispose();
    this._unitConeGeoCache.clear();
    for (const geo of this._paramGeoCache.values()) geo.dispose();
    this._paramGeoCache.clear();
    for (const mat of this._sharedMatCache.values()) mat.dispose();
    this._sharedMatCache.clear();
  }
}

export const effectPool = new EffectPoolManager();
