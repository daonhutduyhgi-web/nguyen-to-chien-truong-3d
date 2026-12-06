import * as THREE from 'three';
import { createParticleSpriteTexture, createWhiteSmokeTexture } from '../render/ProceduralTextures';
import { disableEffectShadows, effectPool } from './EffectPool';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  size: number;
  age: number;
  life: number;
  gravity: number;
  drag: number;
}

interface ShockwaveRing {
  active: boolean;
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  material: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  maxScale: number;
}

interface SlashRibbon {
  active: boolean;
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  material: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  baseScale: number;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  spin: number;
  active: boolean;
}

interface DistortionWave {
  group: THREE.Group;
  primaryDisc: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  crossDisc: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  shell: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  discMat: THREE.ShaderMaterial;
  crossMat: THREE.ShaderMaterial;
  shellMat: THREE.ShaderMaterial;
  age: number;
  life: number;
  maxRadius: number;
  active: boolean;
}

const MAX_PARTICLES = 600;
const MAX_DISTORTION_WAVES = 4;
const MAX_SMOKE_PUFFS = 48;
const MAX_SHOCKWAVES = 32;
const MAX_SLASH_RIBBONS = 24;
const _color = new THREE.Color();
const _zAxis = new THREE.Vector3(0, 0, 1);

export class ParticleSystem extends THREE.Group {
  private particles: Particle[] = [];
  private cursor = 0;
  private pointsGeo!: THREE.BufferGeometry;
  private pointsMat!: THREE.PointsMaterial;
  private points!: THREE.Points;
  private positions: Float32Array;
  private colors: Float32Array;
  private spriteTex: THREE.CanvasTexture;
  private smokeTex: THREE.CanvasTexture;

  private shockwavePool: ShockwaveRing[] = [];
  private slashPool: SlashRibbon[] = [];
  private smokePool: SmokePuff[] = [];
  private distortionPool: DistortionWave[] = [];
  private sharedRingGeo = new THREE.RingGeometry(0.65, 1.0, 36);
  private sharedSlashGeo!: THREE.RingGeometry;
  private sharedDistortPlaneGeo = new THREE.PlaneGeometry(2, 2, 1, 1);
  private sharedDistortSphereGeo = new THREE.SphereGeometry(0.65, 22, 14);
  public performanceScale = 1.0;
  public lowDetail = false;

  constructor() {
    super();
    this.spriteTex = createParticleSpriteTexture();
    this.smokeTex = createWhiteSmokeTexture();
    // Center the crescent arc at +Y then rotate -90 deg around X so it points straight forward (-Z)
    this.sharedSlashGeo = new THREE.RingGeometry(0.86, 1.48, 28, 1, Math.PI * 0.06, Math.PI * 0.88);
    this.sharedSlashGeo.rotateX(-Math.PI / 2);
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.colors = new Float32Array(MAX_PARTICLES * 3);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        color: new THREE.Color(1, 1, 1),
        size: 0.3,
        age: 0,
        life: 1,
        gravity: 0,
        drag: 0.98,
      });
      this.positions[i * 3 + 1] = -100;
    }

    this.pointsGeo = new THREE.BufferGeometry();
    this.pointsGeo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.pointsGeo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.pointsMat = new THREE.PointsMaterial({
      size: 0.55,
      map: this.spriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(this.pointsGeo, this.pointsMat);
    this.points.frustumCulled = false;
    this.points.castShadow = false;
    this.points.receiveShadow = false;
    this.add(this.points);

    // Pre-pool shockwave rings to eliminate per-cast Mesh & Material allocations
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedRingGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.add(mesh);
      this.shockwavePool.push({
        active: false,
        mesh,
        material: mat,
        age: 0,
        life: 0.45,
        maxScale: 1,
      });
    }

    // Pre-pool slash ribbons to eliminate per-slash Mesh & Material allocations
    for (let i = 0; i < MAX_SLASH_RIBBONS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedSlashGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.add(mesh);
      this.slashPool.push({
        active: false,
        mesh,
        material: mat,
        age: 0,
        life: 0.24,
        baseScale: 1,
      });
    }

    // Pre-pool smoke puff sprites to eliminate runtime GC allocations
    for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0xf8fafc : 0xe2e8f0,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.castShadow = false;
      sprite.receiveShadow = false;
      this.add(sprite);
      this.smokePool.push({
        sprite,
        material: mat,
        vel: new THREE.Vector3(),
        age: 0,
        life: 1,
        startScale: 1,
        endScale: 2,
        baseOpacity: 0.8,
        spin: 0,
        active: false,
      });
    }

    // Pre-compile and pool distortion wave shaders to prevent shader compilation hitches during impacts
    for (let i = 0; i < MAX_DISTORTION_WAVES; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const discMat = this.createDistortionDiscMaterial(0);
      const crossMat = this.createDistortionDiscMaterial(1.9);
      const shellMat = this.createDistortionShellMaterial();
      const primaryDisc = new THREE.Mesh(this.sharedDistortPlaneGeo, discMat);
      primaryDisc.rotation.x = -Math.PI / 2;
      const crossDisc = new THREE.Mesh(this.sharedDistortPlaneGeo, crossMat);
      crossDisc.rotation.x = -Math.PI / 2;
      crossDisc.scale.setScalar(0.86);
      const shell = new THREE.Mesh(this.sharedDistortSphereGeo, shellMat);
      group.add(primaryDisc, crossDisc, shell);
      disableEffectShadows(group);
      this.add(group);
      this.distortionPool.push({
        group,
        primaryDisc,
        crossDisc,
        shell,
        discMat,
        crossMat,
        shellMat,
        age: 0,
        life: 0.44,
        maxRadius: 3.4,
        active: false,
      });
    }
  }

  public spawnBurst(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    speed = 5,
    life = 0.6,
    gravity = 4,
    spreadY = 1.0
  ) {
    _color.setHex(colorHex);
    const scaledCount = Math.max(1, Math.round(count * this.performanceScale));
    for (let i = 0; i < scaledCount; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.copy(origin);
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI * spreadY;
      const spd = speed * (0.45 + Math.random() * 0.85);
      p.vel.set(
        Math.cos(theta) * Math.cos(phi) * spd,
        Math.sin(phi) * spd + 1.2,
        Math.sin(theta) * Math.cos(phi) * spd
      );
      p.color.copy(_color);
      // Slight bright white core variation
      if (Math.random() < 0.3) p.color.lerp(effectPool.getWhiteColor(), 0.5);
      p.age = 0;
      p.life = life * (0.7 + Math.random() * 0.6);
      p.gravity = gravity;
      p.drag = 0.96;
    }
  }

  public spawnMote(pos: THREE.Vector3, vel: THREE.Vector3, colorHex: number, life = 0.45, gravity = -1.2) {
    if (this.lowDetail && Math.random() < 0.65) return;
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.color.setHex(colorHex);
    p.age = 0;
    p.life = life;
    p.gravity = gravity;
    p.drag = 0.97;
  }

  public spawnShockwave(pos: THREE.Vector3, maxRadius: number, colorHex: number, duration = 0.45, tiltX = -Math.PI / 2) {
    let target: ShockwaveRing | null = null;
    let maxRatio = -1;
    for (const sw of this.shockwavePool) {
      if (!sw.active) {
        target = sw;
        break;
      }
      const ratio = sw.age / sw.life;
      if (ratio > maxRatio) {
        maxRatio = ratio;
        target = sw;
      }
    }
    if (!target) return;

    target.active = true;
    target.age = 0;
    target.life = duration;
    target.maxScale = maxRadius;
    target.material.color.setHex(colorHex);
    target.material.opacity = 0.9;
    target.mesh.position.copy(pos);
    target.mesh.position.y = Math.max(0.06, pos.y);
    target.mesh.rotation.set(tiltX, 0, 0);
    target.mesh.scale.setScalar(0.2);
    target.mesh.visible = true;
  }

  public spawnSlashArc(
    pos: THREE.Vector3,
    yaw: number,
    colorHex: number,
    tiltZ = 0.25,
    tiltX = 0,
    yOffset = 1.18,
    forwardOffset = 0.28,
    scale = 1.0,
    lateralOffset = 0
  ) {
    let target: SlashRibbon | null = null;
    let maxRatio = -1;
    for (const sr of this.slashPool) {
      if (!sr.active) {
        target = sr;
        break;
      }
      const ratio = sr.age / sr.life;
      if (ratio > maxRatio) {
        maxRatio = ratio;
        target = sr;
      }
    }
    if (!target) return;

    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    target.active = true;
    target.age = 0;
    target.life = 0.24;
    target.baseScale = scale;
    target.material.color.setHex(colorHex);
    target.material.opacity = 0.94;
    target.mesh.position.set(
      pos.x + fwdX * forwardOffset + rightX * lateralOffset,
      pos.y + yOffset,
      pos.z + fwdZ * forwardOffset + rightZ * lateralOffset
    );
    target.mesh.rotation.order = 'YXZ';
    target.mesh.rotation.y = yaw;
    target.mesh.rotation.x = tiltX;
    target.mesh.rotation.z = tiltZ;
    target.mesh.scale.setScalar(scale);
    target.mesh.visible = true;
  }

  public spawnSmokeExplosion(
    origin: THREE.Vector3,
    count = 24,
    spread = 4.5,
    maxScale = 3.2
  ) {
    let scaledCount = Math.max(2, Math.round(count * this.performanceScale));
    if (this.lowDetail) scaledCount = Math.min(6, scaledCount);
    let spawned = 0;
    for (let i = 0; i < this.smokePool.length && spawned < scaledCount; i++) {
      const sp = this.smokePool[i];
      if (sp.active) continue;
      sp.active = true;
      spawned++;
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * 1.4;
      sp.sprite.position.set(
        origin.x + Math.cos(ang) * dist,
        Math.max(0.35, origin.y + (Math.random() - 0.2) * 1.1),
        origin.z + Math.sin(ang) * dist
      );
      sp.startScale = 0.85 + Math.random() * 0.75;
      sp.endScale = maxScale * (0.72 + Math.random() * 0.55);
      sp.sprite.scale.setScalar(sp.startScale);
      sp.material.rotation = Math.random() * Math.PI * 2;
      sp.material.opacity = 0.85;
      sp.baseOpacity = 0.78 + Math.random() * 0.16;
      sp.spin = (Math.random() - 0.5) * 1.6;
      sp.age = 0;
      sp.life = 0.95 + Math.random() * 0.65;
      const outSpd = spread * (0.45 + Math.random() * 0.8);
      sp.vel.set(
        Math.cos(ang) * outSpd,
        1.4 + Math.random() * 3.4,
        Math.sin(ang) * outSpd
      );
      sp.sprite.visible = true;
    }
  }

  private createDistortionDiscMaterial(seed: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uSeed: { value: seed },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uProgress;
        uniform float uSeed;
        varying vec2 vUv;
        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;
          float ang = atan(vUv.y, vUv.x);

          // Harmonic angular ripple distortion simulating compressed shockwave air
          float ripple = sin(ang * 10.0 + uSeed + uProgress * 14.0) * 0.048
                       + cos(ang * 17.0 - uSeed * 1.7 - uProgress * 19.0) * 0.026
                       + sin(r * 28.0 - uProgress * 22.0) * 0.015;
          float dr = r + ripple * (0.35 + 0.65 * (1.0 - uProgress));

          float leadRadius = mix(0.18, 0.88, uProgress);
          float trailRadius = mix(0.06, 0.66, uProgress);

          float leadRing = smoothstep(0.11, 0.0, abs(dr - leadRadius));
          float trailRing = smoothstep(0.085, 0.0, abs(dr - trailRadius)) * 0.72;
          float rays = pow(max(0.0, sin(ang * 14.0 + uSeed * 2.0)), 6.0)
                     * smoothstep(0.92, 0.2, r)
                     * smoothstep(0.05, 0.35, r)
                     * (1.0 - uProgress) * 0.55;
          float coreFlash = smoothstep(0.32, 0.0, r) * pow(1.0 - uProgress, 2.2) * 0.9;

          float intensity = (leadRing + trailRing + rays + coreFlash) * pow(1.0 - uProgress, 0.75);
          if (intensity <= 0.01) discard;
          gl_FragColor = vec4(vec3(1.0), clamp(intensity, 0.0, 1.0));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  private createDistortionShellMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uProgress;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vec3 N = normalize(vNormalView);
          vec3 V = normalize(vViewPos);
          float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);
          float waveBands = 0.65 + 0.35 * sin(length(vLocalPos.xy) * 18.0 - uProgress * 20.0);
          float alpha = fresnel * waveBands * pow(1.0 - uProgress, 1.15) * 0.85;
          if (alpha <= 0.01) discard;
          gl_FragColor = vec4(vec3(1.0), clamp(alpha, 0.0, 0.95));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  /**
   * Spawns a crisp white impact-wave distortion burst right at the exact 3D collision point.
   * Uses pre-compiled and pooled shaders to prevent GPU frame hitches.
   */
  public spawnImpactDistortionWave(
    pos: THREE.Vector3,
    maxRadius = 3.4,
    alignNormal?: THREE.Vector3,
    duration = 0.44
  ) {
    if (this.lowDetail) {
      this.spawnShockwave(pos, maxRadius * 0.72, 0xffffff, duration * 0.8);
      return;
    }

    // Reuse available pooled wave or steal oldest
    let targetWave: DistortionWave | null = null;
    let maxAgeRatio = -1;
    for (const w of this.distortionPool) {
      if (!w.active) {
        targetWave = w;
        break;
      }
      const ratio = w.age / w.life;
      if (ratio > maxAgeRatio) {
        maxAgeRatio = ratio;
        targetWave = w;
      }
    }
    if (!targetWave) return;

    targetWave.active = true;
    targetWave.age = 0;
    targetWave.life = duration;
    targetWave.maxRadius = maxRadius;
    targetWave.group.position.copy(pos);

    if (alignNormal && alignNormal.lengthSq() > 0.0001) {
      const n = alignNormal.clone().normalize();
      targetWave.primaryDisc.quaternion.setFromUnitVectors(_zAxis, n);
      if (Math.abs(n.y) > 0.75) {
        targetWave.crossDisc.rotation.set(-Math.PI / 2, Math.random() * Math.PI, 0);
      } else {
        targetWave.crossDisc.rotation.set(-Math.PI / 2, 0, 0);
      }
    } else {
      targetWave.primaryDisc.rotation.set(-Math.PI / 2, 0, 0);
      targetWave.crossDisc.rotation.set(-Math.PI / 2, 0, 0);
    }
    targetWave.crossDisc.scale.setScalar(0.86);

    const seed = Math.random() * Math.PI * 2;
    targetWave.discMat.uniforms.uSeed.value = seed;
    targetWave.discMat.uniforms.uProgress.value = 0;
    targetWave.crossMat.uniforms.uSeed.value = seed + 1.9;
    targetWave.crossMat.uniforms.uProgress.value = 0;
    targetWave.shellMat.uniforms.uProgress.value = 0;

    targetWave.group.scale.setScalar(0.18);
    targetWave.group.visible = true;
  }

  public update(dt: number) {
    const posAttr = this.pointsGeo.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = this.pointsGeo.getAttribute('color') as THREE.BufferAttribute;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.positions[i * 3 + 1] = -100;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.vel.multiplyScalar(Math.pow(p.drag, dt * 60));
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.05 && p.gravity > 0) {
        p.pos.y = 0.05;
        p.vel.y *= -0.35;
      }
      const fade = 1 - p.age / p.life;
      this.positions[i * 3] = p.pos.x;
      this.positions[i * 3 + 1] = p.pos.y;
      this.positions[i * 3 + 2] = p.pos.z;
      this.colors[i * 3] = p.color.r * fade;
      this.colors[i * 3 + 1] = p.color.g * fade;
      this.colors[i * 3 + 2] = p.color.b * fade;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;

    for (let i = 0; i < this.shockwavePool.length; i++) {
      const sw = this.shockwavePool[i];
      if (!sw.active) continue;
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.life);
      const ease = 1 - Math.pow(1 - t, 3);
      sw.mesh.scale.setScalar(0.2 + ease * sw.maxScale);
      sw.material.opacity = (1 - t) * 0.85;
      if (sw.age >= sw.life) {
        sw.active = false;
        sw.mesh.visible = false;
      }
    }

    for (let i = 0; i < this.slashPool.length; i++) {
      const sr = this.slashPool[i];
      if (!sr.active) continue;
      sr.age += dt;
      const t = Math.min(1, sr.age / sr.life);
      sr.mesh.scale.setScalar(sr.baseScale * (1 + t * 0.42));
      sr.material.opacity = (1 - t) * 0.94;
      if (sr.age >= sr.life) {
        sr.active = false;
        sr.mesh.visible = false;
      }
    }

    for (let i = 0; i < this.smokePool.length; i++) {
      const sp = this.smokePool[i];
      if (!sp.active) continue;
      sp.age += dt;
      const t = Math.min(1, sp.age / sp.life);
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      sp.vel.multiplyScalar(Math.exp(-2.6 * dt));
      sp.vel.y += 0.85 * dt;
      sp.sprite.position.addScaledVector(sp.vel, dt);
      const scale = THREE.MathUtils.lerp(sp.startScale, sp.endScale, easeOut);
      sp.sprite.scale.setScalar(scale);
      sp.material.rotation += sp.spin * dt;
      sp.material.opacity = sp.baseOpacity * Math.pow(1 - t, 1.35);
      if (sp.age >= sp.life) {
        sp.active = false;
        sp.sprite.visible = false;
      }
    }

    for (let i = 0; i < this.distortionPool.length; i++) {
      const dw = this.distortionPool[i];
      if (!dw.active) continue;
      dw.age += dt;
      const t = Math.min(1, dw.age / dw.life);
      const easeOut = 1 - Math.pow(1 - t, 2.7);
      const scale = 0.2 + easeOut * dw.maxRadius;
      dw.group.scale.setScalar(scale);
      dw.discMat.uniforms.uProgress.value = t;
      dw.crossMat.uniforms.uProgress.value = t;
      dw.shellMat.uniforms.uProgress.value = t;
      if (dw.age >= dw.life) {
        dw.active = false;
        dw.group.visible = false;
      }
    }
  }

  public clearAll() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.positions[i * 3 + 1] = -100;
    }
    const posAttr = this.pointsGeo.getAttribute('position') as THREE.BufferAttribute;
    posAttr.needsUpdate = true;

    for (const sw of this.shockwavePool) {
      sw.active = false;
      sw.mesh.visible = false;
    }

    for (const sr of this.slashPool) {
      sr.active = false;
      sr.mesh.visible = false;
    }

    for (const sp of this.smokePool) {
      sp.active = false;
      sp.sprite.visible = false;
    }

    for (const dw of this.distortionPool) {
      dw.active = false;
      dw.group.visible = false;
    }
  }

  public dispose() {
    this.pointsGeo.dispose();
    this.pointsMat.dispose();
    this.spriteTex.dispose();
    this.smokeTex.dispose();
    this.sharedRingGeo.dispose();
    this.sharedSlashGeo.dispose();
    this.sharedDistortPlaneGeo.dispose();
    this.sharedDistortSphereGeo.dispose();

    for (const sw of this.shockwavePool) {
      sw.material.dispose();
    }
    for (const sr of this.slashPool) {
      sr.material.dispose();
    }
    for (const sp of this.smokePool) {
      sp.material.dispose();
    }
    for (const dw of this.distortionPool) {
      dw.discMat.dispose();
      dw.crossMat.dispose();
      dw.shellMat.dispose();
    }
  }
}
