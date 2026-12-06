import * as THREE from 'three';
import * as xb from 'xrblocks';
import { SoundFX } from '../audio/SoundFX';
import {
  ARENA_RADIUS,
  PVE_DIFFICULTIES,
  SIEGE_GATE_MAX_HP,
  SIEGE_GATE_Z,
  SIEGE_WAVES,
} from '../constants';
import { FighterRig } from '../entities/FighterRig';
import { SiegeSoldierRig } from '../entities/SiegeSoldierRig';
import { DamagePopupEvent, PveDifficulty, SiegeHudSnapshot, SiegeSoldierRole } from '../types';
import { AbilitySystem } from './AbilitySystem';
import { ParticleSystem } from './ParticleSystem';

interface SiegeProjectile {
  mesh: THREE.Mesh;
  role: 'archer' | 'mage';
  sourceId: string;
  targetType: 'defender' | 'gate';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  age: number;
  life: number;
  radius: number;
}

const _boltGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.72, 6);
_boltGeo.rotateX(Math.PI / 2);
const _orbGeo = new THREE.SphereGeometry(0.24, 10, 8);
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

export class SiegeSystem extends xb.Script {
  private readonly particles: ParticleSystem;
  private readonly sound: SoundFX;
  private readonly onPopup: (ev: DamagePopupEvent) => void;
  private readonly isSoftwareGl: boolean;

  public active = false;
  public difficulty: PveDifficulty = 'normal';
  public wave = 1;
  public readonly maxWaves = SIEGE_WAVES.length;
  public waveLabel = SIEGE_WAVES[0].label;
  public enemiesTotalInWave = 0;
  public gateHp = SIEGE_GATE_MAX_HP;
  public gateMaxHp = SIEGE_GATE_MAX_HP;
  public interWaveTimer = 0;
  public gateUnderAttackTimer = 0;
  public gateShakeTimer = 0;
  public gateHitFlashTimer = 0;
  public allWavesCleared = false;

  public soldiers: SiegeSoldierRig[] = [];
  private projectiles: SiegeProjectile[] = [];
  private soldierSerial = 0;

  constructor(
    particles: ParticleSystem,
    sound: SoundFX,
    onPopup: (ev: DamagePopupEvent) => void,
    isSoftwareGl = false
  ) {
    super();
    this.particles = particles;
    this.sound = sound;
    this.onPopup = onPopup;
    this.isSoftwareGl = isSoftwareGl;
  }

  public startNewSiege(
    difficulty: PveDifficulty,
    onAddSoldier: (s: SiegeSoldierRig) => void
  ) {
    this.clearAll();
    this.active = true;
    this.difficulty = difficulty;
    this.wave = 1;
    this.gateMaxHp = SIEGE_GATE_MAX_HP;
    this.gateHp = this.gateMaxHp;
    this.interWaveTimer = 0;
    this.gateUnderAttackTimer = 0;
    this.gateShakeTimer = 0;
    this.gateHitFlashTimer = 0;
    this.allWavesCleared = false;
    this.soldierSerial = 0;

    this.spawnWave(1, onAddSoldier);
  }

  public clearAll() {
    this.active = false;
    this.soldiers = [];
    this.interWaveTimer = 0;
    this.gateUnderAttackTimer = 0;
    this.gateShakeTimer = 0;
    this.gateHitFlashTimer = 0;
    this.allWavesCleared = false;
    for (const p of this.projectiles) {
      this.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.projectiles = [];
  }

  private spawnWave(waveNum: number, onAddSoldier: (s: SiegeSoldierRig) => void) {
    const def = SIEGE_WAVES[Math.max(0, Math.min(SIEGE_WAVES.length - 1, waveNum - 1))];
    this.wave = def.wave;
    this.waveLabel = def.label;

    const rolesToSpawn: SiegeSoldierRole[] = [];
    for (const squad of def.squads) {
      for (let i = 0; i < squad.count; i++) {
        rolesToSpawn.push(squad.role);
      }
    }
    this.enemiesTotalInWave = rolesToSpawn.length;

    const total = rolesToSpawn.length;
    rolesToSpawn.forEach((role, idx) => {
      this.soldierSerial += 1;
      const id = `siege_${this.wave}_${this.soldierSerial}`;
      const rig = new SiegeSoldierRig(id, role, this.difficulty, this.isSoftwareGl);

      // Spread along northern ridge (-Z) facing south (+Z toward Castle Gate)
      const colCount = Math.min(5, total);
      const col = idx % colCount;
      const row = Math.floor(idx / colCount);
      const spreadX = (col - (colCount - 1) * 0.5) * 3.1 + (Math.random() - 0.5) * 0.6;
      const spawnZ = -17.2 + row * 2.1 + (Math.random() - 0.5) * 0.4;
      const clampedX = THREE.MathUtils.clamp(spreadX, -9.2, 9.2);

      rig.laneOffsetX = THREE.MathUtils.clamp(clampedX * 0.42, -3.1, 3.1);
      rig.resetForMatch(new THREE.Vector3(clampedX, 0, spawnZ), Math.PI);
      rig.applyDifficultyScaling(this.difficulty);

      // Spawn dust burst
      this.particles.spawnBurst(
        new THREE.Vector3(clampedX, 0.25, spawnZ),
        6,
        role === 'commander'
          ? 0xef4444
          : role === 'cavalry'
            ? 0x3b82f6
            : role === 'archer'
              ? 0x22c55e
              : 0x94a3b8,
        3.2,
        0.35,
        2
      );

      this.soldiers.push(rig);
      onAddSoldier(rig);
    });
  }

  public updateSiege(
    dt: number,
    defenders: FighterRig[],
    abilities: AbilitySystem,
    cameraPos: THREE.Vector3,
    onAddSoldier: (s: SiegeSoldierRig) => void,
    onRemoveSoldier: (s: SiegeSoldierRig) => void,
    onWaveAdvanceHeal: (nextWave: number) => void
  ) {
    if (!this.active) return;

    if (this.gateUnderAttackTimer > 0) this.gateUnderAttackTimer = Math.max(0, this.gateUnderAttackTimer - dt);
    if (this.gateShakeTimer > 0) this.gateShakeTimer = Math.max(0, this.gateShakeTimer - dt);
    if (this.gateHitFlashTimer > 0) this.gateHitFlashTimer = Math.max(0, this.gateHitFlashTimer - dt);

    const aliveDefenders = defenders.filter((d) => d.hp > 0);
    const diffCfg = PVE_DIFFICULTIES[this.difficulty];
    const cdScale = diffCfg.bossCooldownScale;

    // 1. Update Soldiers AI + cleanup corpses
    let aliveCount = 0;
    for (let i = this.soldiers.length - 1; i >= 0; i--) {
      const s = this.soldiers[i];
      s.faceOverheadBarTowardCamera(cameraPos);

      if (s.hp <= 0) {
        if (s.defeatElapsed >= 0.92) {
          this.soldiers.splice(i, 1);
          onRemoveSoldier(s);
        }
        continue;
      }

      aliveCount += 1;

      // Clamp behind Castle Gate defense wall
      if (s.position.z > SIEGE_GATE_Z - 0.55) {
        s.position.z = SIEGE_GATE_Z - 0.55;
        if (s.velocity.z > 0) s.velocity.z = 0;
      }

      if (s.aggroTimer > 0) s.aggroTimer = Math.max(0, s.aggroTimer - dt);
      if (s.attackCooldownTimer > 0) s.attackCooldownTimer = Math.max(0, s.attackCooldownTimer - dt);

      const canAct =
        s.frozenRemaining <= 0 &&
        s.stunRemaining <= 0 &&
        s.trappedRemaining <= 0 &&
        s.knockbackRemaining <= 0 &&
        this.gateHp > 0;
      if (!canAct) continue;

      // Choose Target: Defender (aggro or nearby) vs Castle Gate
      let targetDefender: FighterRig | null = null;
      let targetDist = Infinity;

      if (s.aggroTimer > 0 && s.aggroTargetId) {
        const aggroHit = aliveDefenders.find((d) => d.fighterId === s.aggroTargetId);
        if (aggroHit) {
          const d = Math.hypot(
            aggroHit.position.x - s.position.x,
            aggroHit.position.z - s.position.z
          );
          if (d <= s.roleCfg.aggroRadius + 5.5) {
            targetDefender = aggroHit;
            targetDist = d;
          }
        }
      }

      if (!targetDefender) {
        let bestDist = s.roleCfg.aggroRadius;
        for (const def of aliveDefenders) {
          const d = Math.hypot(
            def.position.x - s.position.x,
            def.position.z - s.position.z
          );
          if (d <= bestDist) {
            bestDist = d;
            targetDefender = def;
            targetDist = d;
          }
        }
      }

      const gateTargetX = s.laneOffsetX;
      const gateTargetZ = SIEGE_GATE_Z - 0.65;
      const goalX = targetDefender ? targetDefender.position.x : gateTargetX;
      const goalZ = targetDefender ? targetDefender.position.z : gateTargetZ;

      const dx = goalX - s.position.x;
      const dz = goalZ - s.position.z;
      const flatDist = Math.hypot(dx, dz);

      const desiredYaw = Math.atan2(-dx, -dz);
      s.yaw = lerpAngle(s.yaw, desiredYaw, 10 * dt);

      const attackRange = targetDefender
        ? s.roleCfg.attackRange
        : s.roleCfg.isRanged
          ? s.roleCfg.attackRange
          : 2.35;

      const stopDist = s.roleCfg.isRanged ? attackRange * 0.86 : attackRange * 0.78;
      const moveSpd = s.getMoveSpeed();

      if (flatDist > stopDist && moveSpd > 0) {
        const inv = 1 / Math.max(0.001, flatDist);
        s.velocity.x = THREE.MathUtils.lerp(s.velocity.x, dx * inv * moveSpd, 8 * dt);
        s.velocity.z = THREE.MathUtils.lerp(s.velocity.z, dz * inv * moveSpd, 8 * dt);
        if (s.role === 'cavalry' && !this.isSoftwareGl && Math.random() < dt * 7) {
          this.particles.spawnMote(
            new THREE.Vector3(s.position.x + (Math.random() - 0.5) * 0.4, 0.14, s.position.z),
            new THREE.Vector3(0, 0.65, 0),
            0xa16207,
            0.32,
            -0.2
          );
        }
      } else {
        s.velocity.x *= Math.exp(-10 * dt);
        s.velocity.z *= Math.exp(-10 * dt);

        if (s.attackCooldownTimer <= 0 && flatDist <= attackRange + 0.55) {
          s.attackCooldownTimer = s.roleCfg.attackCooldown * cdScale;
          s.triggerSoldierAttack(0.36);

          if (s.roleCfg.isRanged) {
            this.fireSoldierProjectile(s, targetDefender, goalX, goalZ);
          } else if (targetDefender) {
            // Melee attack vs defender through AbilitySystem (so Block E & X walls block cleanly!)
            const atkOrigin = s.getWeaponOriginWorld(_vA.clone());
            const hitDir = _vB.set(dx, 0, dz);
            if (hitDir.lengthSq() > 0.0001) hitDir.normalize();
            else hitDir.set(0, 0, 1);
            const dmg = Math.round(s.roleCfg.playerDmg * s.getDifficultyDmgMult() * 10) / 10;

            abilities.applyImpact({
              target: targetDefender,
              sourceId: s.fighterId,
              amount: dmg,
              element: s.roleCfg.mappedElement,
              isHeavy: s.role === 'commander' || s.role === 'cavalry',
              hitDir,
              freezeDuration: 0,
              burnDps: 0,
              burnDuration: 0,
              knockback: s.role === 'commander' ? 7.5 : s.role === 'cavalry' ? 5.2 : 3.2,
              stunDuration: s.role === 'commander' ? 0.3 : 0,
              impactKind: 'melee',
              impactPos: targetDefender.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
              sourcePos: atkOrigin,
              skillKey: 'BASIC',
              comboStep: s.role === 'commander' ? 4 : s.role === 'cavalry' ? 3 : 1,
            });
          } else {
            // Melee strike against Castle Gate
            const dmg = Math.round(s.roleCfg.gateDmg * s.getDifficultyDmgMult());
            this.damageCastleGate(dmg, new THREE.Vector3(s.position.x, 1.8, SIEGE_GATE_Z - 0.1));
          }
        }
      }
    }

    // 2. Update Ranged Projectiles (Crossbow Bolts & Dark Mage Orbs)
    this.updateProjectiles(dt, aliveDefenders, abilities);

    // 3. Wave progression
    if (this.gateHp <= 0 || aliveDefenders.length === 0) return;

    if (aliveCount === 0) {
      if (this.wave >= this.maxWaves) {
        this.allWavesCleared = true;
      } else {
        if (this.interWaveTimer <= 0) {
          // Enter breather before next wave
          this.interWaveTimer = 4.2;
          const gateHeal = Math.min(this.gateMaxHp - this.gateHp, 120);
          if (gateHeal > 0) {
            this.gateHp = Math.min(this.gateMaxHp, this.gateHp + gateHeal);
            this.onPopup({
              worldPos: new THREE.Vector3(0, 3.8, SIEGE_GATE_Z - 0.3),
              text: `+${gateHeal} HP CỔNG`,
              color: '#38bdf8',
              scale: 1.25,
            });
          }
          onWaveAdvanceHeal(this.wave + 1);
          this.sound.playVictory(true);
        } else {
          this.interWaveTimer = Math.max(0, this.interWaveTimer - dt);
          if (this.interWaveTimer <= 0) {
            this.spawnWave(this.wave + 1, onAddSoldier);
          }
        }
      }
    }
  }

  private fireSoldierProjectile(
    soldier: SiegeSoldierRig,
    targetDefender: FighterRig | null,
    goalX: number,
    goalZ: number
  ) {
    const isMage = soldier.role === 'mage';
    const origin = soldier.getWeaponOriginWorld(new THREE.Vector3());
    const destY = targetDefender ? targetDefender.position.y + 1.15 : 2.1;
    const dest = new THREE.Vector3(goalX, destY, goalZ);
    const dir = dest.sub(origin).normalize();
    const speed = isMage ? 15.5 : 20.5;

    const mat = new THREE.MeshBasicMaterial({
      color: isMage ? 0xc084fc : 0x4ade80,
    });
    const mesh = new THREE.Mesh(isMage ? _orbGeo : _boltGeo, mat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.add(mesh);

    const dmg = targetDefender
      ? Math.round(soldier.roleCfg.playerDmg * soldier.getDifficultyDmgMult() * 10) / 10
      : Math.round(soldier.roleCfg.gateDmg * soldier.getDifficultyDmgMult());

    this.projectiles.push({
      mesh,
      role: isMage ? 'mage' : 'archer',
      sourceId: soldier.fighterId,
      targetType: targetDefender ? 'defender' : 'gate',
      pos: origin,
      vel: dir.multiplyScalar(speed),
      damage: dmg,
      age: 0,
      life: 1.8,
      radius: isMage ? 0.38 : 0.28,
    });

    this.sound.playAttack(soldier.roleCfg.mappedElement, 'Z', 1);
  }

  private updateProjectiles(
    dt: number,
    aliveDefenders: FighterRig[],
    abilities: AbilitySystem
  ) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.age >= p.life || Math.hypot(p.pos.x, p.pos.z) > ARENA_RADIUS + 2) {
        this.removeProjectile(i);
        continue;
      }

      const prevPos = _vA.copy(p.pos);
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      if (p.role === 'mage') {
        p.mesh.rotation.y += dt * 7;
        if (Math.random() < 0.45) {
          this.particles.spawnMote(p.pos, new THREE.Vector3(0, 0.6, 0), 0xc084fc, 0.25, 0);
        }
      } else if (Math.random() < 0.35) {
        this.particles.spawnMote(p.pos, new THREE.Vector3(0, 0.3, 0), 0x4ade80, 0.18, 0);
      }

      // Check Defender X-Walls first!
      const wallHit = abilities.findFirstBlockingXWall(prevPos, p.pos, p.sourceId, {
        radius: p.radius,
      });
      if (wallHit) {
        abilities.shatterBlockedSkillOnWall(
          wallHit.point,
          p.role === 'mage' ? 'spirit' : 'wind',
          wallHit.wall,
          0.75,
          `${wallHit.wall.ownerId}-${p.sourceId}`
        );
        this.removeProjectile(i);
        continue;
      }

      // Check hit on defending heroes
      let hitHero = false;
      for (const def of aliveDefenders) {
        const hitCenter = _vB.set(def.position.x, def.position.y + 1.05, def.position.z);
        if (p.pos.distanceTo(hitCenter) <= def.radius + p.radius + 0.22) {
          const hitDir = p.vel.clone().setY(0).normalize();
          abilities.applyImpact({
            target: def,
            sourceId: p.sourceId,
            amount: p.damage,
            element: p.role === 'mage' ? 'spirit' : 'wind',
            isHeavy: p.role === 'mage',
            hitDir,
            freezeDuration: 0,
            burnDps: 0,
            burnDuration: 0,
            knockback: p.role === 'mage' ? 3.5 : 2.2,
            slowFactor: p.role === 'mage' ? 0.25 : 0,
            slowDuration: p.role === 'mage' ? 1.5 : 0,
            impactKind: p.role === 'mage' ? 'orb' : 'arrow',
            impactPos: p.pos.clone(),
            sourcePos: prevPos.clone(),
            skillKey: 'Z',
          });
          hitHero = true;
          break;
        }
      }
      if (hitHero) {
        this.removeProjectile(i);
        continue;
      }

      // Check hit on Castle Gate Rune Barrier
      if (p.pos.z >= SIEGE_GATE_Z - 0.15 && Math.abs(p.pos.x) <= 4.3) {
        this.damageCastleGate(p.damage, p.pos.clone());
        this.removeProjectile(i);
      }
    }
  }

  private removeProjectile(idx: number) {
    const p = this.projectiles[idx];
    this.remove(p.mesh);
    (p.mesh.material as THREE.Material).dispose();
    this.projectiles.splice(idx, 1);
  }

  private damageCastleGate(amount: number, impactPos: THREE.Vector3) {
    if (this.gateHp <= 0 || amount <= 0) return;
    const finalDmg = Math.max(1, Math.round(amount));
    this.gateHp = Math.max(0, this.gateHp - finalDmg);
    this.gateUnderAttackTimer = 1.35;
    this.gateShakeTimer = 0.22;
    this.gateHitFlashTimer = 0.12;

    this.sound.playFloorSlam(finalDmg >= 20);
    this.particles.spawnBurst(impactPos, 10, 0xfbbf24, 4.2, 0.35, 3);
    this.onPopup({
      worldPos: impactPos.clone().add(new THREE.Vector3(0, 0.85, 0)),
      text: `-${finalDmg} 🏰`,
      color: '#fb923c',
      scale: 0.95,
    });
  }

  public getHudSnapshot(): SiegeHudSnapshot {
    const remaining = this.soldiers.reduce((acc, s) => acc + (s.hp > 0 ? 1 : 0), 0);
    return {
      active: this.active,
      wave: this.wave,
      maxWaves: this.maxWaves,
      waveLabel: this.waveLabel,
      enemiesRemaining: remaining,
      enemiesTotal: this.enemiesTotalInWave,
      gateHp: Math.ceil(this.gateHp),
      gateMaxHp: this.gateMaxHp,
      interWaveTimer: this.interWaveTimer,
      gateUnderAttack: this.gateUnderAttackTimer > 0,
    };
  }
}
