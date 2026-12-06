import * as THREE from 'three';
import { SoundFX } from '../audio/SoundFX';
import { AbilitySystem } from '../combat/AbilitySystem';
import { effectPool, prepareEffectObject, safeDisposeObjectTree } from '../combat/EffectPool';
import { ParticleSystem } from '../combat/ParticleSystem';
import { ARENA_RADIUS, PVE_DIFFICULTIES } from '../constants';
import { FighterRig } from '../entities/FighterRig';
import { BeastSkillKey, DamagePopupEvent, ElementType, SacredBeastId } from '../types';
import { ArenaEnvironment } from '../world/ArenaEnvironment';
import { SacredBeastRig } from './SacredBeastRig';

const _dir = new THREE.Vector3();
const _flatDir = new THREE.Vector3();
const _strafe = new THREE.Vector3();
const _leadPos = new THREE.Vector3();
const _dodgeVec = new THREE.Vector3();
const _origin = new THREE.Vector3();

interface BossProjectile {
  mesh: THREE.Group;
  beastId: SacredBeastId;
  mappedElement: ElementType;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  splashRadius: number;
  isHeavy: boolean;
  knockback: number;
  stunDuration: number;
  burnDps: number;
  burnDuration: number;
  slowFactor: number;
  slowDuration: number;
  gravity: number;
  age: number;
  life: number;
  spinSpeed: number;
  homingTarget?: FighterRig;
  homingTurn?: number;
}

interface BossZone {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  beastId: SacredBeastId;
  mappedElement: ElementType;
  center: THREE.Vector3;
  radius: number;
  maxRadius: number;
  expandSpeed: number;
  remaining: number;
  tickDps: number;
  damageOnEnter: number;
  knockbackOnEnter: number;
  stunOnEnter: number;
  burnDps: number;
  burnDuration: number;
  slowFactor: number;
  hitOnce: Set<string>;
  tickTimers: Map<string, number>;
}

interface BossEruption {
  group: THREE.Group;
  age: number;
  life: number;
  baseScale: number;
}

interface PendingTelegraphSkill {
  boss: SacredBeastRig;
  skillKey: Exclude<BeastSkillKey, 'BASIC'>;
  targetPos: THREE.Vector3;
  targetFighter: FighterRig;
  remaining: number;
}

export class SacredBeastCombat extends THREE.Group {
  private particles: ParticleSystem;
  private sound: SoundFX;
  private abilities: AbilitySystem;
  private arena: ArenaEnvironment;
  private onPopup: (ev: DamagePopupEvent) => void;
  private onHeavyImpact: (shake: number, hitstopMs: number) => void;

  private projectiles: BossProjectile[] = [];
  private zones: BossZone[] = [];
  private eruptions: BossEruption[] = [];
  private pendingTelegraphs: PendingTelegraphSkill[] = [];

  private decisionTimer = 0.65;
  private comboResetTimer = 0;
  private comboStep = 0;
  private strafeSign = 1;
  private dodgeCooldown = 0;
  private dodgeDir = new THREE.Vector3();
  private counterCooldown = 0;
  private pendingCounterAttacker: FighterRig | null = null;
  private activeBossRef: SacredBeastRig | null = null;
  public remoteVisualOnly = false;
  public onBossHeal: ((amount: number) => void) | null = null;
  public onBossSkillCast:
    | ((ev: {
        skillKey: BeastSkillKey;
        comboStep?: number;
        targetPos: [number, number, number];
        targetId: string;
        isTelegraphStart?: boolean;
        telegraphSec?: number;
        telegraphLabel?: string;
      }) => void)
    | null = null;

  constructor(
    particles: ParticleSystem,
    sound: SoundFX,
    abilities: AbilitySystem,
    arena: ArenaEnvironment,
    onPopup: (ev: DamagePopupEvent) => void,
    onHeavyImpact: (shake: number, hitstopMs: number) => void
  ) {
    super();
    this.particles = particles;
    this.sound = sound;
    this.abilities = abilities;
    this.arena = arena;
    this.onPopup = onPopup;
    this.onHeavyImpact = onHeavyImpact;
  }

  public resetForBoss(boss: SacredBeastRig) {
    this.clearAll();
    this.activeBossRef = boss;
    const diffCfg = PVE_DIFFICULTIES[boss.difficulty];
    this.decisionTimer = Math.max(0.28, diffCfg.reactionInterval * 0.75);
    this.comboResetTimer = 0;
    this.comboStep = 0;
    this.dodgeCooldown = 0.6;
    this.counterCooldown = 0;
    this.pendingCounterAttacker = null;

    boss.onBossDefenseCounter = (attackerId) => {
      if (this.counterCooldown > 0) return;
      if (Math.random() <= diffCfg.counterChance) {
        this.counterCooldown = 1.6;
        // Mark counter trigger (resolved against target during update)
        if (attackerId) {
          this.pendingCounterAttacker = boss; // sentinel to counter player
        }
      }
    };

    boss.onBossPhaseChange = (newPhase) => {
      const label =
        newPhase === 3
          ? '🔥 CUỒNG NỘ (<20% HP)!'
          : '⚡ GIAI ĐOẠN 2 (<50% HP)!';
      this.onPopup({
        worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.6, 0)),
        text: label,
        color: newPhase === 3 ? '#ef4444' : '#fbbf24',
        scale: 1.45,
      });
      this.particles.spawnShockwave(
        boss.position.clone().setY(0.1),
        6.5,
        boss.beastDef.primaryColor,
        0.55
      );
      this.particles.spawnImpactDistortionWave(
        boss.position.clone().setY(1.2),
        4.4,
        new THREE.Vector3(0, 1, 0),
        0.48
      );
      this.arena.triggerBossEnvironmentSkill(boss.beastId, 1.35, 3.0, boss.position);
      this.sound.playAttack(boss.beastDef.mappedElement, 'B', 4);
      this.onHeavyImpact(0.45, 55);
    };

    boss.onBossNirvanaRevive = () => {
      this.triggerChuTuocNirvanaExplosion(boss);
    };
  }

  public clearAll() {
    for (const p of this.projectiles) safeDisposeObjectTree(p.mesh, this);
    for (const z of this.zones) safeDisposeObjectTree(z.group, this);
    for (const e of this.eruptions) safeDisposeObjectTree(e.group, this);
    this.projectiles = [];
    this.zones = [];
    this.eruptions = [];
    this.pendingTelegraphs = [];
    this.pendingCounterAttacker = null;
  }

  public pickClosestAliveTarget(
    bossPos: THREE.Vector3,
    fighters: FighterRig[],
    fallback: FighterRig
  ): FighterRig {
    let best: FighterRig | null = null;
    let bestDistSq = Infinity;
    for (const f of fighters) {
      if (f.fighterId === 'boss' || f.hp <= 0) continue;
      const dx = f.position.x - bossPos.x;
      const dz = f.position.z - bossPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = f;
      }
    }
    return best ?? fallback;
  }

  public updateRemoteVisuals(boss: SacredBeastRig, allFighters: FighterRig[], dt: number) {
    this.updateProjectilesZones(dt, allFighters);
    for (const key of Object.keys(boss.cooldowns)) {
      if (boss.cooldowns[key] > 0) {
        boss.cooldowns[key] = Math.max(0, boss.cooldowns[key] - dt);
      }
    }
  }

  public executeRemoteBossSkill(
    boss: SacredBeastRig,
    allFighters: FighterRig[],
    ev: {
      skillKey: BeastSkillKey;
      comboStep?: number;
      targetPos: [number, number, number];
      targetId: string;
      isTelegraphStart?: boolean;
      telegraphSec?: number;
      telegraphLabel?: string;
    }
  ) {
    const targetPos = new THREE.Vector3(ev.targetPos[0], ev.targetPos[1], ev.targetPos[2]);
    const targetFighter =
      allFighters.find((f) => f.fighterId === ev.targetId) ??
      this.pickClosestAliveTarget(boss.position, allFighters, allFighters[0]);

    if (ev.isTelegraphStart && ev.skillKey !== 'BASIC') {
      const def = boss.beastDef.skills.find((s) => s.key === ev.skillKey);
      const sec = ev.telegraphSec ?? def?.telegraphSec ?? 0.8;
      boss.cooldowns[ev.skillKey] = (def?.cooldown ?? 8) * boss.getCooldownScale();
      boss.startTelegraph(ev.telegraphLabel ?? def?.name ?? 'Kỹ năng', sec, targetPos);
      this.sound.playWindup(boss.beastDef.mappedElement, ev.skillKey === 'S5' ? 'B' : 'C', sec);
      this.onPopup({
        worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.6, 0)),
        text: `⚠️ ${ev.telegraphLabel ?? def?.name ?? 'Cảnh báo'}`,
        color: '#fde047',
        scale: 1.15,
      });
      return;
    }

    if (ev.skillKey === 'BASIC') {
      this.comboStep = Math.max(0, ((ev.comboStep ?? 1) - 1) % 4);
      const dist = targetFighter ? boss.position.distanceTo(targetFighter.position) : 4.0;
      this.castBasicCombo(boss, targetFighter, targetPos, dist, allFighters);
      return;
    }

    const def = boss.beastDef.skills.find((s) => s.key === ev.skillKey);
    if (def) {
      boss.cooldowns[ev.skillKey] = def.cooldown * boss.getCooldownScale();
    }
    boss.clearTelegraph();
    if (def?.telegraphSec && def.telegraphSec > 0) {
      this.executeTelegraphedSkill(boss, ev.skillKey, targetPos, targetFighter);
    } else {
      this.executeImmediateSkill(boss, ev.skillKey, targetPos, targetFighter);
    }
  }

  public update(
    boss: SacredBeastRig,
    preferredTarget: FighterRig,
    allFighters: FighterRig[],
    dt: number
  ) {
    this.updateProjectilesZones(dt, allFighters);

    if (boss.hp <= 0) {
      this.pendingTelegraphs = [];
      boss.clearTelegraph();
      return;
    }

    const target = this.pickClosestAliveTarget(boss.position, allFighters, preferredTarget);
    if (target.hp <= 0) {
      boss.clearTelegraph();
      if (boss.knockbackRemaining <= 0) {
        boss.velocity.x = THREE.MathUtils.lerp(boss.velocity.x, 0, 7 * dt);
        boss.velocity.z = THREE.MathUtils.lerp(boss.velocity.z, 0, 7 * dt);
      }
      return;
    }

    // Resolve pending defense counter against the closest living player immediately!
    if (this.pendingCounterAttacker && target.hp > 0) {
      this.pendingCounterAttacker = null;
      this.executeDefenseCounter(boss, target);
    }

    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.counterCooldown = Math.max(0, this.counterCooldown - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    // Update pending telegraphed skills (Cancel if frozen, stunned, or trapped!)
    for (let i = this.pendingTelegraphs.length - 1; i >= 0; i--) {
      const pt = this.pendingTelegraphs[i];
      if (
        boss.frozenRemaining > 0 ||
        boss.stunRemaining > 0 ||
        boss.trappedRemaining > 0 ||
        boss.hp <= 0
      ) {
        boss.clearTelegraph();
        this.pendingTelegraphs.splice(i, 1);
        continue;
      }
      pt.remaining -= dt;
      if (pt.remaining <= 0) {
        this.pendingTelegraphs.splice(i, 1);
        boss.clearTelegraph();
        this.executeTelegraphedSkill(pt.boss, pt.skillKey, pt.targetPos, pt.targetFighter);
        this.onBossSkillCast?.({
          skillKey: pt.skillKey,
          targetPos: [pt.targetPos.x, pt.targetPos.y, pt.targetPos.z],
          targetId: pt.targetFighter.fighterId,
        });
      }
    }

    if (boss.frozenRemaining > 0 || boss.stunRemaining > 0 || boss.trappedRemaining > 0) {
      return;
    }

    const diffCfg = PVE_DIFFICULTIES[boss.difficulty];
    _dir.subVectors(target.position, boss.position);
    const flatDist = Math.hypot(_dir.x, _dir.z);
    _flatDir.set(_dir.x, 0, _dir.z);
    if (_flatDir.lengthSq() > 0.0001) _flatDir.normalize();
    else _flatDir.set(0, 0, 1);

    // Predictive aiming toward player movement vector scaled by difficulty
    const leadSec = Math.min(0.65, flatDist / 22);
    _leadPos
      .copy(target.position)
      .addScaledVector(target.velocity, leadSec * diffCfg.leadAimFactor);

    if (boss.knockbackRemaining <= 0 && boss.telegraphTimer <= 0) {
      boss.yaw = lerpAngle(boss.yaw, Math.atan2(-_flatDir.x, -_flatDir.z), 10 * dt);
    }

    // Threat response: Dodge incoming projectiles or raise Beast Defense Shield (S4)
    if (
      this.dodgeCooldown <= 0 &&
      boss.telegraphTimer <= 0 &&
      boss.knockbackRemaining <= 0
    ) {
      const threat = this.abilities.getIncomingProjectileThreat(
        boss.position,
        boss.fighterId,
        11.0
      );
      if (threat) {
        this.dodgeCooldown = boss.difficulty === 'very_hard' ? 1.4 : 2.1;
        const phaseDefBoost = boss.bossPhase >= 2 ? 0.12 : 0;
        if (
          boss.cooldowns.S4 <= 0 &&
          !boss.isDefending &&
          Math.random() < diffCfg.defenseChance + phaseDefBoost
        ) {
          this.castSkill(boss, 'S4', _leadPos, target);
        } else if (Math.random() < diffCfg.dodgeChance) {
          _dodgeVec.set(-threat.z, 0, threat.x).normalize();
          if (Math.random() < 0.5) _dodgeVec.negate();
          this.dodgeDir.copy(_dodgeVec);
          boss.dodgeTimer = 0.28;
          const dashSpd = boss.getMoveSpeed() * 1.85;
          boss.velocity.x = _dodgeVec.x * dashSpd;
          boss.velocity.z = _dodgeVec.z * dashSpd;
          this.particles.spawnBurst(
            boss.position.clone().setY(0.8),
            12,
            boss.beastDef.accentColor,
            5,
            0.35,
            2
          );
        }
      }
    }

    // Movement & spacing toward player
    if (boss.telegraphTimer <= 0 && boss.knockbackRemaining <= 0) {
      const idealDist =
        boss.beastId === 'zhuque'
          ? 7.2
          : boss.beastId === 'baihu'
            ? 3.4
            : 4.2;
      _strafe.set(-_flatDir.z, 0, _flatDir.x).multiplyScalar(this.strafeSign);
      const spd = boss.getMoveSpeed();
      let vx = 0;
      let vz = 0;
      if (boss.dodgeTimer > 0) {
        vx = this.dodgeDir.x * spd * 1.5;
        vz = this.dodgeDir.z * spd * 1.5;
      } else if (flatDist > idealDist + 1.2) {
        vx = (_flatDir.x * 0.9 + _strafe.x * 0.35) * spd;
        vz = (_flatDir.z * 0.9 + _strafe.z * 0.35) * spd;
      } else if (flatDist < idealDist - 1.4) {
        vx = (-_flatDir.x * 0.45 + _strafe.x * 0.85) * spd;
        vz = (-_flatDir.z * 0.45 + _strafe.z * 0.85) * spd;
      } else {
        vx = _strafe.x * spd * 0.78;
        vz = _strafe.z * spd * 0.78;
      }
      boss.velocity.x = THREE.MathUtils.lerp(boss.velocity.x, vx, 7.5 * dt);
      boss.velocity.z = THREE.MathUtils.lerp(boss.velocity.z, vz, 7.5 * dt);
    }

    // Boss AI decision tick (strict cooldown gating + no infinite spam)
    const speedMult =
      diffCfg.aggression * (boss.bossPhase === 3 ? 1.32 : boss.bossPhase === 2 ? 1.15 : 1.0);
    this.decisionTimer -= dt * speedMult;
    if (this.decisionTimer <= 0 && boss.telegraphTimer <= 0) {
      this.decisionTimer = diffCfg.reactionInterval * (0.78 + Math.random() * 0.48);
      if (Math.random() < 0.35) this.strafeSign *= -1;
      this.chooseBossAction(boss, target, allFighters, _leadPos, flatDist);
    }
  }

  private chooseBossAction(
    boss: SacredBeastRig,
    target: FighterRig,
    allFighters: FighterRig[],
    leadPos: THREE.Vector3,
    flatDist: number
  ) {
    const diffCfg = PVE_DIFFICULTIES[boss.difficulty];
    const hpRatio = boss.hp / Math.max(1, boss.maxHp);
    const tryList: BeastSkillKey[] = [];

    // Smart priority based on HP, distance, Phase & Beast identity
    if (boss.beastId === 'qinglong' && hpRatio < 0.72 && boss.cooldowns.S3 <= 0) {
      tryList.push('S3'); // Thanh Long Hồi Sinh
    }

    if (hpRatio < 0.65 && boss.cooldowns.S4 <= 0 && !boss.isDefending && Math.random() < diffCfg.defenseChance + 0.15) {
      tryList.push('S4');
    }

    if (boss.bossPhase >= 2 && boss.cooldowns.S5 <= 0 && (boss.beastId !== 'zhuque' || boss.revivedOnce || Math.random() < 0.45)) {
      tryList.push('S5');
    }

    if (flatDist <= 4.4) {
      // Melee / Close range favors 4-step unique combos + AoE skills
      if (this.comboStep > 0 && Math.random() < diffCfg.comboFollowupChance + 0.18) {
        tryList.push('BASIC');
      } else {
        tryList.push('BASIC', 'S1', 'S2', 'S3', 'S4');
      }
    } else if (flatDist <= 10.5) {
      tryList.push('S1', 'S2', 'S3', 'S5', 'BASIC');
    } else {
      tryList.push('S5', 'S2', 'S1', 'S3');
    }

    for (const key of tryList) {
      if ((boss.cooldowns[key] ?? 0) > 0) continue;
      if (key === 'BASIC') {
        this.castBasicCombo(boss, target, leadPos, flatDist, allFighters);
        return;
      }
      this.castSkill(boss, key, leadPos, target);
      return;
    }
  }

  // ==================== 4-STEP UNIQUE BEAST COMBOS ====================

  private castBasicCombo(
    boss: SacredBeastRig,
    target: FighterRig,
    leadPos: THREE.Vector3,
    flatDist: number,
    allFighters: FighterRig[] = [target]
  ) {
    this.comboStep = (this.comboStep % 4) + 1;
    const step = this.comboStep;
    this.comboResetTimer = 1.6;
    const isFinisher = step === 4;
    boss.cooldowns.BASIC = isFinisher ? 0.95 : 0.42;

    if (!this.remoteVisualOnly) {
      this.onBossSkillCast?.({
        skillKey: 'BASIC',
        comboStep: step,
        targetPos: [leadPos.x, leadPos.y, leadPos.z],
        targetId: target.fighterId,
      });
    }

    const comboDef = boss.beastDef.combos[step - 1];
    const dmg = Math.max(4, Math.round(comboDef.damage * boss.getDmgMultiplier()));
    boss.triggerBeastAnim('combo', isFinisher ? 0.48 : 0.3, step);

    boss.getForwardVector(_flatDir);
    const strikePos = boss.position.clone().addScaledVector(_flatDir, 2.3).setY(1.2);
    this.sound.playAttack(boss.beastDef.mappedElement, 'BASIC', step);

    // Visual slash / lunge / special per Beast & Combo Step
    this.particles.spawnSlashArc(
      boss.position,
      boss.yaw,
      boss.beastDef.accentColor,
      step === 2 ? -0.6 : step === 3 ? 0.9 : 0.25,
      0,
      1.35,
      1.1,
      isFinisher ? 1.65 : 1.35
    );
    this.particles.spawnBurst(strikePos, isFinisher ? 22 : 12, boss.beastDef.accentColor, 6.5, 0.4, 3);

    if (isFinisher) {
      // Dash lunge forward on 4th hit (Thanh Long Phá, Bạch Hổ Xung Kích, Chu Tước Thiên Kích, Huyền Vũ Phá Hải)
      boss.velocity.x += _flatDir.x * 13.5;
      boss.velocity.z += _flatDir.z * 13.5;
      this.particles.spawnShockwave(boss.position.clone().setY(0.1), 3.4, boss.beastDef.primaryColor, 0.4);
      this.particles.spawnImpactDistortionWave(strikePos, 2.8, _flatDir, 0.36);
    }

    // Thanh Long Step 3: Mộc Kích — wooden spikes erupt under player
    if (boss.beastId === 'qinglong' && step === 3) {
      this.spawnBeastEruption(target.position.clone().setY(0), 0x22c55e, 0x86efac, 1.35);
      if (flatDist < 6.5) {
        this.applyBossHit(boss, target, dmg, false, _flatDir, 5.5, 0, 0, 0, 0, 0, step);
      }
      return;
    }

    // Chu Tước Step 1 (Hỏa Vũ) or Huyền Vũ Step 1 (Xà Kích): ranged combo snap if target is slightly mid-range
    if ((boss.beastId === 'zhuque' || boss.beastId === 'xuanwu') && step === 1 && flatDist > 3.8) {
      boss.getWeaponOriginWorld(_origin);
      const aim = leadPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(_origin).normalize();
      this.spawnBossProjectile(boss, _origin, aim, {
        speed: 22,
        radius: 0.48,
        damage: dmg,
        splashRadius: 1.4,
        isHeavy: false,
        knockback: 4.5,
        color: boss.beastDef.accentColor,
        scale: 1.0,
        burnDps: boss.beastId === 'zhuque' ? 3 : 0,
        burnDuration: boss.beastId === 'zhuque' ? 2 : 0,
        slowFactor: boss.beastId === 'xuanwu' ? 0.2 : 0,
        slowDuration: boss.beastId === 'xuanwu' ? 2 : 0,
      });
      return;
    }

    // Melee AoE check (step 2/3 tail sweeps have wider radius; hits all nearby players in Co-op!)
    const hitRange = step === 2 || step === 3 ? 4.3 : 3.8;
    for (const f of allFighters) {
      if (f.fighterId === 'boss' || f.hp <= 0) continue;
      if (boss.position.distanceTo(f.position) <= hitRange + f.radius) {
        this.applyBossHit(
          boss,
          f,
          dmg,
          isFinisher,
          _flatDir,
          isFinisher ? 11.5 : 5.2,
          0,
          boss.beastId === 'zhuque' ? 3 : 0,
          boss.beastId === 'zhuque' ? 2.5 : 0,
          0,
          0,
          step
        );
      }
    }
  }

  // ==================== 20 SACRED BEAST SKILLS ====================

  private castSkill(
    boss: SacredBeastRig,
    key: Exclude<BeastSkillKey, 'BASIC'>,
    leadPos: THREE.Vector3,
    target: FighterRig
  ) {
    const def = boss.beastDef.skills.find((s) => s.key === key);
    if (!def) return;
    boss.cooldowns[key] = def.cooldown * boss.getCooldownScale();

    // Check if skill uses a telegraph wind-up first
    if (def.telegraphSec && def.telegraphSec > 0) {
      const snapTargetPos = leadPos.clone().setY(0);
      boss.startTelegraph(def.name, def.telegraphSec, snapTargetPos);
      this.sound.playWindup(boss.beastDef.mappedElement, key === 'S5' ? 'B' : 'C', def.telegraphSec);
      this.onPopup({
        worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.6, 0)),
        text: `⚠️ ${def.name}`,
        color: '#fde047',
        scale: 1.15,
      });
      this.pendingTelegraphs.push({
        boss,
        skillKey: key,
        targetPos: snapTargetPos,
        targetFighter: target,
        remaining: def.telegraphSec,
      });
      if (!this.remoteVisualOnly) {
        this.onBossSkillCast?.({
          skillKey: key,
          targetPos: [snapTargetPos.x, snapTargetPos.y, snapTargetPos.z],
          targetId: target.fighterId,
          isTelegraphStart: true,
          telegraphSec: def.telegraphSec,
          telegraphLabel: def.name,
        });
      }
      return;
    }

    if (!this.remoteVisualOnly) {
      this.onBossSkillCast?.({
        skillKey: key,
        targetPos: [leadPos.x, leadPos.y, leadPos.z],
        targetId: target.fighterId,
      });
    }
    this.executeImmediateSkill(boss, key, leadPos, target);
  }

  private executeImmediateSkill(
    boss: SacredBeastRig,
    key: Exclude<BeastSkillKey, 'BASIC'>,
    leadPos: THREE.Vector3,
    target: FighterRig
  ) {
    const dmgMult = boss.getDmgMultiplier();
    boss.getWeaponOriginWorld(_origin);
    const aim = leadPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(_origin).normalize();
    this.arena.triggerBossEnvironmentSkill(boss.beastId, 1.05, 2.5, target.position);

    // ----- THANH LONG (WOOD) -----
    if (boss.beastId === 'qinglong') {
      if (key === 'S1') {
        // Mộc Long Trảo: 3 emerald claw waves
        boss.triggerBeastAnim('skill', 0.45);
        this.sound.playAttack('wind', 'Z', 1);
        for (const spread of [-0.22, 0, 0.22]) {
          const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.spawnBossProjectile(boss, _origin, d, {
            speed: 23,
            radius: 0.72,
            damage: Math.round(16 * dmgMult),
            splashRadius: 1.7,
            isHeavy: true,
            knockback: 7.5,
            color: 0x22c55e,
            scale: 1.3,
          });
        }
      } else if (key === 'S3') {
        // Thanh Long Hồi Sinh: heal + green forest surge
        boss.triggerBeastAnim('roar', 0.65);
        const heal = Math.round(48 * (boss.bossPhase === 3 ? 1.25 : 1));
        if (!this.remoteVisualOnly) {
          boss.hp = Math.min(boss.maxHp, boss.hp + heal);
          this.onBossHeal?.(heal);
        }
        this.sound.playAttack('water', 'V', 1);
        this.particles.spawnBurst(boss.position.clone().setY(1.6), 34, 0x4ade80, 6.5, 0.75, -1.5);
        this.particles.spawnShockwave(boss.position.clone().setY(0.1), 4.5, 0x22c55e, 0.55);
        this.onPopup({
          worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.6, 0)),
          text: `+${heal} HP (Thanh Long Hồi Sinh)`,
          color: '#4ade80',
          scale: 1.3,
        });
      } else if (key === 'S4') {
        // Mộc Linh Hộ Thể: 60% damage reduction wooden vine barrier
        boss.startDefense(4.0, 0.6);
        this.sound.playBlock('earth');
        this.onPopup({
          worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.4, 0)),
          text: '🛡️ Mộc Linh Hộ Thể',
          color: '#86efac',
          scale: 1.2,
        });
      }
      return;
    }

    // ----- BẠCH HỔ (METAL) -----
    if (boss.beastId === 'baihu') {
      if (key === 'S1') {
        // Kim Cương Trảo
        boss.triggerBeastAnim('skill', 0.42);
        this.sound.playAttack('wind', 'C', 1);
        this.spawnBossProjectile(boss, _origin, aim, {
          speed: 27,
          radius: 0.75,
          damage: Math.round(17 * dmgMult),
          splashRadius: 1.85,
          isHeavy: true,
          knockback: 8.5,
          color: 0xe2e8f0,
          scale: 1.35,
        });
      } else if (key === 'S2') {
        // Bách Nhận Phong: 5 metallic wind blades
        boss.triggerBeastAnim('skill', 0.5);
        this.sound.playAttack('wind', 'Z', 1);
        for (const ang of [-0.36, -0.18, 0, 0.18, 0.36]) {
          const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
          this.spawnBossProjectile(boss, _origin, d, {
            speed: 26,
            radius: 0.55,
            damage: Math.round(7 * dmgMult),
            splashRadius: 1.3,
            isHeavy: false,
            knockback: 4.5,
            color: 0xf8fafc,
            scale: 1.15,
            spinSpeed: 12,
          });
        }
      } else if (key === 'S4') {
        // Kim Giáp Hộ Thể: 65% reduction metallic armor
        boss.startDefense(4.0, 0.65);
        this.sound.playBlock('earth');
        this.onPopup({
          worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.4, 0)),
          text: '🛡️ Kim Giáp Hộ Thể',
          color: '#f1f5f9',
          scale: 1.2,
        });
      }
      return;
    }

    // ----- CHU TƯỚC (FIRE) -----
    if (boss.beastId === 'zhuque') {
      if (key === 'S1') {
        // Hỏa Vũ Thiên Không: 6 fiery feathers volley
        boss.triggerBeastAnim('skill', 0.52);
        this.sound.playAttack('fire', 'Z', 1);
        for (let i = 0; i < 6; i++) {
          const spread = (i - 2.5) * 0.15;
          const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          d.y += 0.06;
          d.normalize();
          this.spawnBossProjectile(boss, _origin, d, {
            speed: 23,
            radius: 0.48,
            damage: Math.round(6 * dmgMult),
            splashRadius: 1.4,
            isHeavy: false,
            knockback: 3.5,
            color: 0xf97316,
            scale: 1.0,
            burnDps: 4,
            burnDuration: 2.5,
          });
        }
      } else if (key === 'S2') {
        // Viêm Long Quyển: fire tornado sweeping toward player
        boss.triggerBeastAnim('skill', 0.55);
        this.sound.playAttack('fire', 'V', 1);
        this.spawnBossProjectile(boss, _origin, aim, {
          speed: 14.5,
          radius: 1.2,
          damage: Math.round(18 * dmgMult),
          splashRadius: 2.8,
          isHeavy: true,
          knockback: 9.0,
          color: 0xf97316,
          scale: 2.0,
          burnDps: 5,
          burnDuration: 4,
          spinSpeed: 8,
          homingTarget: target,
          homingTurn: 1.4,
        });
      } else if (key === 'S4') {
        // Phượng Vũ Hộ Thể
        boss.startDefense(4.0, 0.55);
        this.sound.playBlock('fire');
        this.onPopup({
          worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.4, 0)),
          text: '🛡️ Phượng Vũ Hộ Thể',
          color: '#fda4af',
          scale: 1.2,
        });
      }
      return;
    }

    // ----- HUYỀN VŨ (WATER) -----
    if (key === 'S1') {
      // Thủy Long Quyển
      boss.triggerBeastAnim('skill', 0.5);
      this.sound.playAttack('water', 'C', 1);
      this.spawnBossProjectile(boss, _origin, aim, {
        speed: 17,
        radius: 1.1,
        damage: Math.round(18 * dmgMult),
        splashRadius: 2.5,
        isHeavy: true,
        knockback: 9.5,
        color: 0x22d3ee,
        scale: 1.75,
        spinSpeed: 9,
      });
    } else if (key === 'S2') {
      // Huyền Xà Phệ
      boss.triggerBeastAnim('skill', 0.55);
      this.sound.playAttack('water', 'Z', 1);
      for (const ang of [-0.1, 0.1]) {
        const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnBossProjectile(boss, _origin, d, {
          speed: 25,
          radius: 0.65,
          damage: Math.round(10 * dmgMult),
          splashRadius: 1.6,
          isHeavy: true,
          knockback: 6.0,
          color: 0x06b6d4,
          scale: 1.2,
          slowFactor: 0.35,
          slowDuration: 3.5,
        });
      }
    } else if (key === 'S4') {
      // Huyền Vũ Bất Động: 75% reduction shell
      boss.startDefense(4.0, 0.75);
      this.sound.playBlock('water');
      this.onPopup({
        worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.4, 0)),
        text: '🛡️ Huyền Vũ Bất Động (-75%)',
        color: '#67e8f9',
        scale: 1.2,
      });
    }
  }

  private executeTelegraphedSkill(
    boss: SacredBeastRig,
    key: Exclude<BeastSkillKey, 'BASIC'>,
    targetPos: THREE.Vector3,
    target: FighterRig
  ) {
    const dmgMult = boss.getDmgMultiplier();
    this.arena.triggerBossEnvironmentSkill(boss.beastId, 1.5, 3.2, targetPos);

    if (boss.beastId === 'qinglong') {
      if (key === 'S2') {
        // Vạn Mộc Thiên Lao: erupt roots at targetPos, stun & damage
        boss.triggerBeastAnim('skill', 0.6);
        this.spawnBeastEruption(targetPos, 0x16a34a, 0x4ade80, 2.2);
        this.spawnBossZone(boss.beastId, 'wind', targetPos, 4.2, 3.0, {
          damageOnEnter: Math.round(18 * dmgMult),
          stunOnEnter: 1.5,
          knockbackOnEnter: 4.0,
          tickDps: 4,
          slowFactor: 0.4,
          color: 0x22c55e,
        });
        this.particles.spawnImpactDistortionWave(targetPos.clone().setY(0.5), 3.6, new THREE.Vector3(0, 1, 0), 0.45);
        this.sound.playAttack('earth', 'C', 4);
        this.onHeavyImpact(0.38, 45);
      } else if (key === 'S5') {
        // Thanh Long Giáng Thế: massive emerald dragon meteor AoE
        boss.triggerBeastAnim('dive', 0.7);
        this.spawnBeastEruption(targetPos, 0x10b981, 0xa7f3d0, 3.2);
        this.spawnBossZone(boss.beastId, 'wind', targetPos, 6.2, 2.6, {
          damageOnEnter: Math.round(34 * dmgMult),
          stunOnEnter: 1.2,
          knockbackOnEnter: 14.0,
          tickDps: 5,
          slowFactor: 0.25,
          color: 0x34d399,
        });
        this.particles.spawnImpactDistortionWave(targetPos.clone().setY(0.7), 5.6, new THREE.Vector3(0, 1, 0), 0.56);
        this.particles.spawnSmokeExplosion(targetPos, 18, 4.5, 2.8);
        this.sound.playAttack('earth', 'B', 4);
        this.onHeavyImpact(0.55, 65);
      }
      return;
    }

    if (boss.beastId === 'baihu') {
      if (key === 'S3') {
        // Hổ Khiếu Chấn Thiên: huge roar shockwave around boss
        boss.triggerBeastAnim('roar', 0.6);
        this.spawnBossZone(boss.beastId, 'earth', boss.position.clone().setY(0), 7.8, 1.2, {
          damageOnEnter: Math.round(20 * dmgMult),
          stunOnEnter: 1.0,
          knockbackOnEnter: 15.0,
          tickDps: 0,
          slowFactor: 0,
          color: 0xf8fafc,
          expandSpeed: 18,
        });
        this.particles.spawnImpactDistortionWave(boss.position.clone().setY(1.2), 5.2, new THREE.Vector3(0, 1, 0), 0.5);
        this.sound.playAttack('earth', 'C', 4);
        this.onHeavyImpact(0.45, 50);
      } else if (key === 'S5') {
        // Bạch Hổ Sát Phạt: blink slash burst at targetPos
        boss.triggerBeastAnim('dive', 0.6);
        const approach = targetPos.clone().sub(boss.position).setY(0);
        if (approach.length() > 2) {
          approach.normalize();
          boss.position.copy(targetPos).addScaledVector(approach, -2.1);
          const distFromCenter = Math.hypot(boss.position.x, boss.position.z);
          if (distFromCenter > ARENA_RADIUS - 2) {
            boss.position.multiplyScalar((ARENA_RADIUS - 2) / distFromCenter);
          }
          boss.position.y = 0;
        }
        this.spawnBeastEruption(targetPos, 0xe2e8f0, 0xffffff, 2.6);
        this.spawnBossZone(boss.beastId, 'earth', targetPos, 5.2, 1.4, {
          damageOnEnter: Math.round(36 * dmgMult),
          stunOnEnter: 1.25,
          knockbackOnEnter: 13.5,
          tickDps: 0,
          slowFactor: 0,
          color: 0xf1f5f9,
        });
        this.particles.spawnImpactDistortionWave(targetPos.clone().setY(1.0), 5.6, new THREE.Vector3(0, 1, 0), 0.56);
        this.sound.playAttack('wind', 'B', 4);
        this.onHeavyImpact(0.55, 65);
      }
      return;
    }

    if (boss.beastId === 'zhuque') {
      if (key === 'S3') {
        // Phần Thiên Hỏa Hải: large burning lava sea zone
        boss.triggerBeastAnim('skill', 0.65);
        this.spawnBossZone(boss.beastId, 'fire', targetPos, 6.8, 5.0, {
          damageOnEnter: Math.round(16 * dmgMult),
          stunOnEnter: 0,
          knockbackOnEnter: 6.5,
          tickDps: 8,
          burnDps: 5,
          burnDuration: 3.5,
          slowFactor: 0.2,
          color: 0xf97316,
        });
        this.particles.spawnImpactDistortionWave(targetPos.clone().setY(0.5), 4.6, new THREE.Vector3(0, 1, 0), 0.48);
        this.sound.playAttack('fire', 'C', 4);
        this.onHeavyImpact(0.42, 45);
      } else if (key === 'S5') {
        // Chu Tước Niết Bàn active flare burst + partial heal
        boss.triggerBeastAnim('revive', 0.75);
        const heal = Math.round(24 * (boss.bossPhase === 3 ? 1.25 : 1));
        if (!this.remoteVisualOnly) {
          boss.hp = Math.min(boss.maxHp, boss.hp + heal);
          this.onBossHeal?.(heal);
        }
        this.onPopup({
          worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.6, 0)),
          text: `+${heal} HP · Hỏa Bạo Niết Bàn`,
          color: '#fb7185',
          scale: 1.3,
        });
        this.spawnBossZone(boss.beastId, 'fire', boss.position.clone().setY(0), 7.5, 2.5, {
          damageOnEnter: Math.round(26 * dmgMult),
          stunOnEnter: 0.9,
          knockbackOnEnter: 14.0,
          tickDps: 6,
          burnDps: 5,
          burnDuration: 4,
          slowFactor: 0,
          color: 0xef4444,
          expandSpeed: 16,
        });
        this.particles.spawnSmokeExplosion(boss.position, 22, 5.0, 3.0);
        this.particles.spawnImpactDistortionWave(boss.position.clone().setY(1.2), 5.4, new THREE.Vector3(0, 1, 0), 0.55);
        this.sound.playAttack('fire', 'B', 4);
        this.onHeavyImpact(0.55, 65);
      }
      return;
    }

    // HUYỀN VŨ
    if (key === 'S3') {
      // Đại Hồng Thủy: massive expanding tidal wave
      boss.triggerBeastAnim('roar', 0.65);
      this.spawnBossZone(boss.beastId, 'water', boss.position.clone().setY(0), 10.5, 1.8, {
        damageOnEnter: Math.round(26 * dmgMult),
        stunOnEnter: 0.85,
        knockbackOnEnter: 15.5,
        tickDps: 0,
        slowFactor: 0.35,
        color: 0x22d3ee,
        expandSpeed: 16,
      });
      this.particles.spawnImpactDistortionWave(boss.position.clone().setY(0.8), 5.6, new THREE.Vector3(0, 1, 0), 0.55);
      this.sound.playAttack('water', 'B', 4);
      this.onHeavyImpact(0.5, 55);
    } else if (key === 'S5') {
      // Bắc Minh Thủy Ngục: huge water prison slowing & ticking DPS at target
      boss.triggerBeastAnim('skill', 0.65);
      this.spawnBeastEruption(targetPos, 0x0284c7, 0x67e8f9, 2.4);
      this.spawnBossZone(boss.beastId, 'water', targetPos, 6.2, 4.2, {
        damageOnEnter: Math.round(14 * dmgMult),
        stunOnEnter: 1.0,
        knockbackOnEnter: 3.0,
        tickDps: 10,
        slowFactor: 0.45,
        color: 0x06b6d4,
      });
      this.particles.spawnImpactDistortionWave(targetPos.clone().setY(0.7), 4.8, new THREE.Vector3(0, 1, 0), 0.5);
      this.sound.playAttack('water', 'V', 4);
      this.onHeavyImpact(0.45, 50);
    }
  }

  public triggerChuTuocNirvanaExplosion(boss: SacredBeastRig) {
    this.arena.triggerBossEnvironmentSkill('zhuque', 1.6, 3.8, boss.position);
    this.onPopup({
      worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.8, 0)),
      text: '🔥 CHU TƯỚC NIẾT BÀN! (+40% HP)',
      color: '#fef08a',
      scale: 1.55,
    });
    this.particles.spawnSmokeExplosion(boss.position, 28, 5.5, 3.6);
    this.particles.spawnBurst(boss.position.clone().setY(1.8), 48, 0xfef08a, 11, 0.8, 4);
    this.particles.spawnImpactDistortionWave(
      boss.position.clone().setY(1.3),
      6.0,
      new THREE.Vector3(0, 1, 0),
      0.6
    );
    this.sound.playAttack('fire', 'B', 4);
    this.onHeavyImpact(0.65, 80);

    const dmg = Math.round(28 * boss.getDmgMultiplier());
    this.spawnBossZone('zhuque', 'fire', boss.position.clone().setY(0), 8.5, 2.2, {
      damageOnEnter: dmg,
      stunOnEnter: 0.9,
      knockbackOnEnter: 14.5,
      tickDps: 6,
      burnDps: 5,
      burnDuration: 4,
      slowFactor: 0,
      color: 0xf97316,
      expandSpeed: 18,
    });
  }

  private executeDefenseCounter(boss: SacredBeastRig, target: FighterRig) {
    boss.triggerBeastAnim('roar', 0.45);
    this.arena.triggerBossEnvironmentSkill(boss.beastId, 1.2, 2.0, boss.position);
    this.onPopup({
      worldPos: boss.position.clone().add(new THREE.Vector3(0, 3.4, 0)),
      text: '⚡ PHẢN ĐÒN HỘ THỂ!',
      color: '#fde047',
      scale: 1.25,
    });

    const dir = target.position.clone().sub(boss.position).setY(0);
    const dist = dir.length();
    if (dist > 0.01) dir.normalize();
    else boss.getForwardVector(dir);

    this.particles.spawnShockwave(boss.position.clone().setY(0.15), 5.0, boss.beastDef.accentColor, 0.42);
    if (dist <= 6.2) {
      this.applyBossHit(
        boss,
        target,
        Math.round(14 * boss.getDmgMultiplier()),
        true,
        dir,
        11.0,
        0.7,
        boss.beastId === 'zhuque' ? 4 : 0,
        boss.beastId === 'zhuque' ? 3 : 0
      );
    } else {
      boss.getWeaponOriginWorld(_origin);
      this.spawnBossProjectile(boss, _origin, dir, {
        speed: 25,
        radius: 0.65,
        damage: Math.round(14 * boss.getDmgMultiplier()),
        splashRadius: 1.7,
        isHeavy: true,
        knockback: 9.0,
        color: boss.beastDef.accentColor,
        scale: 1.25,
      });
    }
  }

  // ==================== VFX SPAWNERS & UPDATES ====================

  private spawnBossProjectile(
    boss: SacredBeastRig,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    opts: {
      speed: number;
      radius: number;
      damage: number;
      splashRadius: number;
      isHeavy: boolean;
      knockback: number;
      color: number;
      scale: number;
      stunDuration?: number;
      burnDps?: number;
      burnDuration?: number;
      slowFactor?: number;
      slowDuration?: number;
      spinSpeed?: number;
      homingTarget?: FighterRig;
      homingTurn?: number;
    }
  ) {
    const group = new THREE.Group();
    const coreMat = effectPool.getSharedStandardMaterial({
      color: opts.color,
      emissive: opts.color,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const auraMat = effectPool.getSharedBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });

    const core = new THREE.Mesh(effectPool.getOctahedronGeo(0.36 * opts.scale, 1), coreMat);
    const ring = new THREE.Mesh(effectPool.getTorusGeo(0.55 * opts.scale, 0.06 * opts.scale, 6, 18), auraMat);
    ring.rotation.x = Math.PI / 2;
    group.add(core, ring);
    prepareEffectObject(group);

    group.position.copy(origin);
    group.lookAt(origin.clone().add(dir));
    this.add(group);

    this.projectiles.push({
      mesh: group,
      beastId: boss.beastId,
      mappedElement: boss.beastDef.mappedElement,
      pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(opts.speed),
      radius: opts.radius,
      damage: opts.damage,
      splashRadius: opts.splashRadius,
      isHeavy: opts.isHeavy,
      knockback: opts.knockback,
      stunDuration: opts.stunDuration ?? 0,
      burnDps: opts.burnDps ?? 0,
      burnDuration: opts.burnDuration ?? 0,
      slowFactor: opts.slowFactor ?? 0,
      slowDuration: opts.slowDuration ?? 0,
      gravity: 0,
      age: 0,
      life: 2.8,
      spinSpeed: opts.spinSpeed ?? 6,
      homingTarget: opts.homingTarget,
      homingTurn: opts.homingTurn,
    });
  }

  private spawnBossZone(
    beastId: SacredBeastId,
    mappedElement: ElementType,
    center: THREE.Vector3,
    maxRadius: number,
    duration: number,
    opts: {
      damageOnEnter: number;
      stunOnEnter: number;
      knockbackOnEnter: number;
      tickDps: number;
      burnDps?: number;
      burnDuration?: number;
      slowFactor: number;
      color: number;
      expandSpeed?: number;
    }
  ) {
    const group = new THREE.Group();
    group.position.set(center.x, 0.04, center.z);

    const disc = new THREE.Mesh(
      effectPool.getUnitCircleGeo(36),
      new THREE.MeshBasicMaterial({
        color: opts.color,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;

    const ring = new THREE.Mesh(
      effectPool.getRingGeo(0.84, 1.0, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;

    group.add(disc, ring);
    prepareEffectObject(group);
    const startRadius = opts.expandSpeed ? 0.8 : maxRadius;
    group.scale.setScalar(startRadius);
    this.add(group);

    this.zones.push({
      group,
      ringMesh: ring,
      beastId,
      mappedElement,
      center: center.clone().setY(0),
      radius: startRadius,
      maxRadius,
      expandSpeed: opts.expandSpeed ?? 0,
      remaining: duration,
      tickDps: opts.tickDps,
      damageOnEnter: opts.damageOnEnter,
      knockbackOnEnter: opts.knockbackOnEnter,
      stunOnEnter: opts.stunOnEnter,
      burnDps: opts.burnDps ?? 0,
      burnDuration: opts.burnDuration ?? 0,
      slowFactor: opts.slowFactor,
      hitOnce: new Set(),
      tickTimers: new Map(),
    });
  }

  private spawnBeastEruption(pos: THREE.Vector3, colorHex: number, emissiveHex: number, scale = 1.6) {
    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);
    const mat = effectPool.getSharedStandardMaterial({
      color: colorHex,
      emissive: emissiveHex,
      emissiveIntensity: 0.9,
      roughness: 0.45,
      transparent: true,
      opacity: 0.95,
    });
    const spikeGeo = effectPool.getConeGeo(0.28 * scale, 1.75 * scale, 5);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, mat);
      spike.position.set(Math.cos(a) * 0.6 * scale, 0.72 * scale, Math.sin(a) * 0.6 * scale);
      spike.rotation.set(Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28);
      group.add(spike);
    }
    prepareEffectObject(group);
    group.scale.y = 0.08;
    this.add(group);
    this.eruptions.push({ group, age: 0, life: 1.0, baseScale: 1 });
  }

  private updateProjectilesZones(dt: number, fighters: FighterRig[]) {
    const boss = this.activeBossRef;

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.age >= p.life || Math.hypot(p.pos.x, p.pos.z) > ARENA_RADIUS + 4) {
        safeDisposeObjectTree(p.mesh, this);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.homingTarget && p.homingTurn && p.homingTarget.hp > 0) {
        const toTarget = p.homingTarget.position.clone().sub(p.pos).setY(0).normalize();
        const curSpd = p.vel.length();
        p.vel.lerp(toTarget.multiplyScalar(curSpd), Math.min(1, p.homingTurn * dt));
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.z += p.spinSpeed * dt;

      let hitEnemy: FighterRig | null = null;
      for (const f of fighters) {
        if (f.fighterId === 'boss' || f.hp <= 0) continue;
        const center = f.position.clone().add(new THREE.Vector3(0, 1.0, 0));
        if (p.pos.distanceTo(center) <= p.radius + f.radius) {
          hitEnemy = f;
          break;
        }
      }

      if (hitEnemy || p.pos.y <= 0.15) {
        const hitDir = p.vel.clone().setY(0).normalize();
        if (boss && hitEnemy) {
          this.applyBossHit(
            boss,
            hitEnemy,
            p.damage,
            p.isHeavy,
            hitDir,
            p.knockback,
            p.stunDuration,
            p.burnDps,
            p.burnDuration,
            p.slowFactor,
            p.slowDuration
          );
          if (p.isHeavy) {
            this.particles.spawnImpactDistortionWave(p.pos, 3.0, hitDir, 0.36);
          }
        }
        this.particles.spawnBurst(p.pos, p.isHeavy ? 26 : 12, 0xf8fafc, 6, 0.42, 4);
        safeDisposeObjectTree(p.mesh, this);
        this.projectiles.splice(i, 1);
      }
    }

    // Zones
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.remaining -= dt;
      if (z.remaining <= 0) {
        safeDisposeObjectTree(z.group, this);
        this.zones.splice(i, 1);
        continue;
      }

      if (z.expandSpeed > 0 && z.radius < z.maxRadius) {
        z.radius = Math.min(z.maxRadius, z.radius + z.expandSpeed * dt);
        z.group.scale.setScalar(z.radius);
      }

      const fadeAlpha = z.remaining < 0.6 ? z.remaining / 0.6 : 1;
      z.group.children.forEach((ch) => {
        const m = (ch as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (m) m.opacity = (ch === z.ringMesh ? 0.78 : 0.32) * fadeAlpha;
      });

      for (const f of fighters) {
        if (f.fighterId === 'boss' || f.hp <= 0) continue;
        const d = Math.hypot(f.position.x - z.center.x, f.position.z - z.center.z);
        if (d <= z.radius + f.radius) {
          if (z.slowFactor > 0) {
            f.applySlow(z.slowFactor, 0.4);
          }
          if (!z.hitOnce.has(f.fighterId)) {
            z.hitOnce.add(f.fighterId);
            if (boss && z.damageOnEnter > 0) {
              const push = f.position.clone().sub(z.center).setY(0);
              if (push.lengthSq() > 0.001) push.normalize();
              else push.set(0, 0, 1);
              this.applyBossHit(
                boss,
                f,
                z.damageOnEnter,
                true,
                push,
                z.knockbackOnEnter,
                z.stunOnEnter,
                z.burnDps,
                z.burnDuration
              );
            }
          }
          if (boss && z.tickDps > 0) {
            const prev = z.tickTimers.get(f.fighterId) ?? 0.5;
            const next = prev - dt;
            if (next <= 0) {
              z.tickTimers.set(f.fighterId, 0.65);
              this.applyBossHit(
                boss,
                f,
                Math.max(1, Math.round(z.tickDps * 0.65)),
                false,
                undefined,
                0,
                0,
                z.burnDps,
                z.burnDuration
              );
            } else {
              z.tickTimers.set(f.fighterId, next);
            }
          }
        }
      }
    }

    // Eruptions
    for (let i = this.eruptions.length - 1; i >= 0; i--) {
      const e = this.eruptions[i];
      e.age += dt;
      if (e.age >= e.life) {
        safeDisposeObjectTree(e.group, this);
        this.eruptions.splice(i, 1);
        continue;
      }
      const p = e.age / e.life;
      e.group.scale.y = p < 0.2 ? 0.08 + (p / 0.2) * 1.05 : p > 0.72 ? 1.13 * (1 - (p - 0.72) / 0.28) : 1.13;
    }
  }

  private applyBossHit(
    boss: SacredBeastRig,
    target: FighterRig,
    amount: number,
    isHeavy: boolean,
    hitDir?: THREE.Vector3,
    knockback = 0,
    stunDuration = 0,
    burnDps = 0,
    burnDuration = 0,
    slowFactor = 0,
    slowDuration = 0,
    comboStep?: number
  ) {
    if (slowFactor > 0 && slowDuration > 0 && !this.remoteVisualOnly) {
      target.applySlow(slowFactor, slowDuration);
    }
    if (this.remoteVisualOnly) {
      return;
    }
    this.abilities.applyImpact({
      target,
      sourceId: boss.fighterId,
      amount,
      element: boss.beastDef.mappedElement,
      isHeavy,
      hitDir,
      freezeDuration: 0,
      stunDuration,
      burnDps,
      burnDuration,
      knockback,
      impactPos: target.position.clone().setY(1.05),
      skillKey: comboStep ? 'BASIC' : 'Z',
      comboStep,
    });
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}
