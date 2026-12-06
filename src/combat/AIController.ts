import * as THREE from 'three';
import { PVE_DIFFICULTIES } from '../constants';
import { FighterRig } from '../entities/FighterRig';
import { PveDifficulty, SkillKey } from '../types';
import { AbilitySystem } from './AbilitySystem';

const _dir = new THREE.Vector3();
const _strafe = new THREE.Vector3();
const _targetPt = new THREE.Vector3();
const _leadPos = new THREE.Vector3();
const _dodgeVec = new THREE.Vector3();

export class AIController {
  private decisionTimer = 0.5;
  private strafeDir = 1;
  private holdFTimer = 0;
  private fireVHoldTimer = 0;
  private lightningCHoldTimer = 0;
  private lightningVHoldTimer = 0;
  private aggression = 1.0;
  private difficulty: PveDifficulty = 'normal';
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private blockTimer = 0;
  private blockCooldown = 0;
  private comboChainTimer = 0;
  private dodgeDir = new THREE.Vector3();

  public reset(aggression = 1.0, difficulty: PveDifficulty = 'normal') {
    this.difficulty = difficulty;
    const cfg = PVE_DIFFICULTIES[difficulty];
    this.decisionTimer = Math.max(0.2, cfg.reactionInterval * 0.7);
    this.holdFTimer = 0;
    this.fireVHoldTimer = 0;
    this.lightningCHoldTimer = 0;
    this.lightningVHoldTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.blockTimer = 0;
    this.blockCooldown = 0;
    this.comboChainTimer = 0;
    this.aggression = aggression * cfg.aggression;
  }

  public update(
    bot: FighterRig,
    preferredTarget: FighterRig,
    allFighters: FighterRig[],
    abilities: AbilitySystem,
    dt: number
  ) {
    if (
      bot.hp <= 0 ||
      bot.frozenRemaining > 0 ||
      bot.stunRemaining > 0 ||
      bot.trappedRemaining > 0 ||
      bot.externalPositionLock ||
      bot.isControllingWindB
    ) {
      bot.isBlocking = false;
      this.blockTimer = 0;
      this.fireVHoldTimer = 0;
      this.lightningCHoldTimer = 0;
      this.lightningVHoldTimer = 0;
      abilities.updateHoldSkillF(bot, false, new THREE.Vector3(), 0, _dir, dt);
      abilities.updateFireVBreath(bot, false, _dir, allFighters, dt);
      abilities.updateLightningCBarrage(bot, false, _dir, allFighters, dt);
      abilities.updateLightningVBeam(bot, false, _dir, allFighters, dt);
      return;
    }

    // Pick closest living hostile target (supports 2-4P PvP FFA and Boss Co-op AI allies)
    let target: FighterRig | null = null;
    let bestDistSq = Infinity;
    for (const cand of allFighters) {
      if (!abilities.canHarm(bot.fighterId, cand)) continue;
      const dx = cand.position.x - bot.position.x;
      const dz = cand.position.z - bot.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        target = cand;
      }
    }
    if (!target && abilities.canHarm(bot.fighterId, preferredTarget)) {
      target = preferredTarget;
    }
    if (!target) {
      bot.isBlocking = false;
      this.blockTimer = 0;
      this.fireVHoldTimer = 0;
      this.lightningCHoldTimer = 0;
      this.lightningVHoldTimer = 0;
      abilities.updateHoldSkillF(bot, false, new THREE.Vector3(), 0, _dir, dt);
      abilities.updateFireVBreath(bot, false, _dir, allFighters, dt);
      abilities.updateLightningCBarrage(bot, false, _dir, allFighters, dt);
      abilities.updateLightningVBeam(bot, false, _dir, allFighters, dt);
      if (bot.knockbackRemaining <= 0) {
        bot.velocity.x = THREE.MathUtils.lerp(bot.velocity.x, 0, 8 * dt);
        bot.velocity.z = THREE.MathUtils.lerp(bot.velocity.z, 0, 8 * dt);
      }
      return;
    }

    const cfg = PVE_DIFFICULTIES[this.difficulty];
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.blockCooldown = Math.max(0, this.blockCooldown - dt);
    this.comboChainTimer = Math.max(0, this.comboChainTimer - dt);

    _dir.subVectors(target.position, bot.position);
    const flatDist = Math.hypot(_dir.x, _dir.z);
    const flatDir = new THREE.Vector3(_dir.x, 0, _dir.z);
    if (flatDir.lengthSq() > 0.0001) flatDir.normalize();
    else flatDir.set(0, 0, 1);

    // Predictive lead aim scaled by difficulty intelligence
    const travelSec = Math.min(0.65, flatDist / 26);
    _leadPos
      .copy(target.position)
      .addScaledVector(target.velocity, travelSec * cfg.leadAimFactor);
    const aimDir = _leadPos
      .clone()
      .add(new THREE.Vector3(0, 0.95, 0))
      .sub(bot.position.clone().add(new THREE.Vector3(0, 1.15, 0)))
      .normalize();

    if (bot.knockbackRemaining <= 0) {
      bot.yaw = Math.atan2(-flatDir.x, -flatDir.z);
    }

    const isFStateActive =
      bot.isFlying ||
      bot.isSkating ||
      bot.earthPillarAirborne ||
      bot.earthDiveActive ||
      bot.isChargingArmor;

    // Incoming projectile or close-range threat detection -> X wall, dodge, or cross-arm E-block
    if (this.dodgeCooldown <= 0 && bot.knockbackRemaining <= 0) {
      const threatDir = abilities.getIncomingProjectileThreat(bot.position, bot.fighterId, 11.5);
      const closeAttackThreat = flatDist < 3.6 && target.animLockRemaining > 0.08;
      if (threatDir || closeAttackThreat) {
        this.dodgeCooldown = this.difficulty === 'very_hard' ? 0.95 : 1.5;
        if (threatDir && bot.cooldowns.X <= 0 && !isFStateActive && Math.random() < cfg.defenseChance * 0.75) {
          _targetPt.copy(_leadPos).add(new THREE.Vector3(0, 1.0, 0));
          abilities.tryCast(bot, 'X', aimDir, _targetPt, allFighters);
        } else if (
          this.blockCooldown <= 0 &&
          bot.blockBreakLockRemaining <= 0 &&
          !isFStateActive &&
          Math.random() < cfg.defenseChance * 0.8
        ) {
          this.blockTimer = 0.55;
          this.blockCooldown = this.difficulty === 'very_hard' ? 1.8 : 2.5;
        } else if (threatDir && Math.random() < cfg.dodgeChance) {
          // Sidestep perpendicular to projectile trajectory
          _dodgeVec.set(-threatDir.z, 0, threatDir.x).normalize();
          if (Math.random() < 0.5) _dodgeVec.negate();
          this.dodgeDir.copy(_dodgeVec);
          this.dodgeTimer = 0.28;
          bot.velocity.x = _dodgeVec.x * (bot.getMoveSpeed() * 1.55);
          bot.velocity.z = _dodgeVec.z * (bot.getMoveSpeed() * 1.55);
          if (bot.position.y <= 0.08 && Math.random() < cfg.dodgeChance * 0.65) {
            bot.velocity.y = 9.5;
            bot.jumpCount = 1;
          }
        }
      }
    }

    if (this.blockTimer > 0 && bot.blockBreakLockRemaining <= 0 && !isFStateActive) {
      this.blockTimer -= dt;
      bot.isBlocking = true;
      this.fireVHoldTimer = 0;
      this.lightningCHoldTimer = 0;
      this.lightningVHoldTimer = 0;
      abilities.updateHoldSkillF(bot, false, new THREE.Vector3(), 0, aimDir, dt);
      abilities.updateFireVBreath(bot, false, aimDir, allFighters, dt);
      abilities.updateLightningCBarrage(bot, false, aimDir, allFighters, dt);
      abilities.updateLightningVBeam(bot, false, aimDir, allFighters, dt);
      if (bot.knockbackRemaining <= 0) {
        bot.velocity.x = THREE.MathUtils.lerp(bot.velocity.x, 0, 8 * dt);
        bot.velocity.z = THREE.MathUtils.lerp(bot.velocity.z, 0, 8 * dt);
      }
      return;
    }
    bot.isBlocking = false;

    // Strafe & spacing movement
    _strafe.set(-flatDir.z, 0, flatDir.x).multiplyScalar(this.strafeDir);
    const moveVec = new THREE.Vector3();
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      moveVec.copy(this.dodgeDir);
    } else if (flatDist > (bot.element === 'wind' ? 11.5 : 8.5)) {
      moveVec.addScaledVector(flatDir, 0.88).addScaledVector(_strafe, 0.42);
    } else if (flatDist < (bot.element === 'wind' ? 4.8 : 2.6)) {
      moveVec.addScaledVector(flatDir, -0.6).addScaledVector(_strafe, 0.82);
    } else {
      moveVec.addScaledVector(_strafe, 0.92);
    }
    if (moveVec.lengthSq() > 0.001) moveVec.normalize();

    // Earth F Stage 2 mid-air dive trigger when launched high by stone pillar
    if (
      bot.element === 'earth' &&
      bot.earthPillarAirborne &&
      !bot.earthDiveActive &&
      bot.position.y > 4.0 &&
      bot.velocity.y < 3.0
    ) {
      _targetPt.copy(_leadPos).add(new THREE.Vector3(0, 0.5, 0));
      abilities.tryCast(bot, 'F', aimDir, _targetPt, allFighters);
    }

    // Hold F mobility bursts occasionally (not for Wind, Earth, Lightning, Wood, Spirit, Hydro, or Void tap-F, and respect 5s F cooldown)
    if (
      this.holdFTimer > 0 &&
      bot.element !== 'wind' &&
      bot.element !== 'earth' &&
      bot.element !== 'lightning' &&
      bot.element !== 'wood' &&
      bot.element !== 'spirit' &&
      bot.element !== 'hydro' &&
      bot.element !== 'void'
    ) {
      this.holdFTimer -= dt;
      abilities.updateHoldSkillF(bot, true, moveVec, 0.4, aimDir, dt);
      if (!bot.isFlying && !bot.isSkating && bot.cooldowns.F > 0) {
        this.holdFTimer = 0;
      }
    } else {
      abilities.updateHoldSkillF(bot, false, moveVec, 0, aimDir, dt);
      if (
        !((bot.element === 'wind' || bot.element === 'wood' || bot.element === 'spirit' || bot.element === 'hydro') && bot.isFlying) &&
        bot.knockbackRemaining <= 0
      ) {
        const spd = bot.getMoveSpeed() * (this.dodgeTimer > 0 ? 1.45 : 1.0);
        bot.velocity.x = THREE.MathUtils.lerp(bot.velocity.x, moveVec.x * spd, 8.5 * dt);
        bot.velocity.z = THREE.MathUtils.lerp(bot.velocity.z, moveVec.z * spd, 8.5 * dt);
      }
    }

    // Fire V hold flame breath channeling
    if (this.fireVHoldTimer > 0 && bot.element === 'fire') {
      this.fireVHoldTimer -= dt;
      abilities.updateFireVBreath(bot, true, aimDir, allFighters, dt);
      if (!bot.isChannelingFireV) {
        this.fireVHoldTimer = 0;
      }
    } else if (bot.element === 'fire') {
      abilities.updateFireVBreath(bot, false, aimDir, allFighters, dt);
    }

    // Lightning C running palm barrage & Lightning V portal beam channeling
    if (this.lightningCHoldTimer > 0 && bot.element === 'lightning') {
      this.lightningCHoldTimer -= dt;
      abilities.updateLightningCBarrage(bot, true, aimDir, allFighters, dt);
      if (!bot.isChannelingLightningC) {
        this.lightningCHoldTimer = 0;
      }
    } else if (bot.element === 'lightning') {
      abilities.updateLightningCBarrage(bot, false, aimDir, allFighters, dt);
    }

    if (this.lightningVHoldTimer > 0 && bot.element === 'lightning') {
      this.lightningVHoldTimer -= dt;
      abilities.updateLightningVBeam(bot, true, aimDir, allFighters, dt);
      if (!bot.isChannelingLightningV) {
        this.lightningVHoldTimer = 0;
      }
    } else if (bot.element === 'lightning') {
      abilities.updateLightningVBeam(bot, false, aimDir, allFighters, dt);
    }

    // Except Wind, Wood dragon riders, Spirit and Void flying, do not cast attacks/skills while F, Fire V, or Lightning C/V is active
    if (
      bot.isChannelingFireV ||
      bot.isChannelingLightningC ||
      bot.isChannelingLightningV ||
      (bot.element !== 'wind' &&
        bot.element !== 'spirit' &&
        bot.element !== 'hydro' &&
        bot.element !== 'void' &&
        !(bot.element === 'wood' && bot.woodDragonRiding) &&
        (bot.isFlying || bot.isSkating || bot.earthPillarAirborne || bot.earthDiveActive || bot.isChargingArmor))
    ) {
      return;
    }

    // High-IQ combo follow-up chaining when in melee / wind bow range
    const meleeRange = bot.element === 'wind' ? 5.0 : 2.85;
    if (
      this.comboChainTimer > 0 &&
      bot.comboStep > 0 &&
      bot.comboStep < 4 &&
      flatDist <= meleeRange + 0.5 &&
      bot.cooldowns.BASIC <= 0 &&
      Math.random() < cfg.comboFollowupChance
    ) {
      _targetPt.copy(_leadPos).add(new THREE.Vector3(0, 1.0, 0));
      if (abilities.tryCast(bot, 'BASIC', aimDir, _targetPt, allFighters)) {
        this.comboChainTimer = 0.34;
        return;
      }
    }

    // Tactical skill decisions
    this.decisionTimer -= dt * this.aggression;
    if (this.decisionTimer <= 0) {
      this.decisionTimer = cfg.reactionInterval * (0.72 + Math.random() * 0.55);
      if (Math.random() < 0.38) this.strafeDir *= -1;

      _targetPt.copy(_leadPos).add(new THREE.Vector3(0, 1.0, 0));
      if (bot.isControllingWoodGolem && bot.element === 'wood') {
        if (flatDist <= 7.5 && abilities.tryCast(bot, 'BASIC', aimDir, _targetPt, allFighters)) {
          this.comboChainTimer = 0.35;
        }
        return;
      }
      const targetDisabled = target.frozenRemaining > 0.4 || target.stunRemaining > 0.4;

      const tryOrder: SkillKey[] = [];
      if (targetDisabled) {
        // Smart punish when player is frozen or stunned
        tryOrder.push('B', 'V', 'C', 'Z', 'BASIC');
      } else if (bot.element === 'wind') {
        if (flatDist <= 3.6) {
          tryOrder.push('X', 'V', 'BASIC', 'Z');
        } else if (flatDist <= 13.5) {
          tryOrder.push('BASIC', 'Z', 'C', 'V', 'B', 'X');
        } else {
          tryOrder.push('B', 'C', 'Z', 'V');
        }
      } else if (flatDist <= 2.95) {
        if (target.animLockRemaining > 0 && Math.random() < cfg.defenseChance) {
          tryOrder.push('X', 'C', 'BASIC', 'V');
        } else {
          tryOrder.push('BASIC', 'C', 'V', 'X');
        }
      } else if (flatDist <= 7.8) {
        tryOrder.push('V', 'C', 'Z', 'B', 'X');
      } else {
        tryOrder.push('B', 'Z', 'V', 'C');
      }

      let castSuccess = false;
      if (
        bot.element === 'spirit' &&
        bot.cooldowns.B <= 0 &&
        bot.cooldowns.C <= 0 &&
        flatDist <= 12.5 &&
        Math.random() < 0.3 * cfg.aggression
      ) {
        castSuccess = abilities.tryCast(
          bot,
          'B',
          aimDir,
          _targetPt,
          allFighters,
          undefined,
          'spirit_bc_dragon'
        );
      } else if (
        bot.element === 'spirit' &&
        bot.cooldowns.V <= 0 &&
        bot.cooldowns.C <= 0 &&
        !abilities.hasActiveSpiritOni(bot.fighterId) &&
        flatDist <= 11.5 &&
        Math.random() < 0.34 * cfg.aggression
      ) {
        castSuccess = abilities.tryCast(
          bot,
          'V',
          aimDir,
          _targetPt,
          allFighters,
          undefined,
          'spirit_vc_oni'
        );
      }
      const castProb = THREE.MathUtils.clamp(0.48 + cfg.aggression * 0.28, 0.5, 0.95);
      for (const k of tryOrder) {
        if (castSuccess) break;
        if (k === 'X' && Math.random() > cfg.defenseChance + 0.18) continue;
        if (bot.cooldowns[k] <= 0 && Math.random() < castProb) {
          castSuccess = abilities.tryCast(bot, k, aimDir, _targetPt, allFighters);
          if (castSuccess) {
            if (k === 'BASIC') {
              this.comboChainTimer = 0.45;
            } else if (k === 'V' && bot.element === 'fire') {
              this.fireVHoldTimer = this.difficulty === 'very_hard' ? 2.4 : 1.8;
            } else if (k === 'C' && bot.element === 'lightning') {
              this.lightningCHoldTimer = this.difficulty === 'very_hard' ? 2.6 : 2.0;
            } else if (k === 'V' && bot.element === 'lightning') {
              this.lightningVHoldTimer = this.difficulty === 'very_hard' ? 2.8 : 2.2;
            }
            break;
          }
        }
      }

      if (!castSuccess && bot.cooldowns.F <= 0 && Math.random() < 0.25 * cfg.aggression) {
        if (
          bot.element === 'wind' ||
          bot.element === 'earth' ||
          bot.element === 'lightning' ||
          bot.element === 'wood' ||
          bot.element === 'spirit' ||
          bot.element === 'hydro' ||
          bot.element === 'void'
        ) {
          abilities.tryCast(bot, 'F', aimDir, _targetPt, allFighters);
        } else {
          this.holdFTimer = this.difficulty === 'very_hard' ? 1.35 : 0.95;
        }
      }
    }
  }
}
