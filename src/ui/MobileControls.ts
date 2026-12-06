import { ELEMENT_CONFIGS } from '../constants';
import { ElementType, SkillKey } from '../types';
import { getSkillIconSvg } from './PlayerStatusCooldownHUD';

export interface MobileTouchInputState {
  moveX: number;
  moveY: number;
  holdingF: boolean;
  jumpHeld: boolean;
  flyDownHeld: boolean;
}

export interface MobileControlsCallbacks {
  onSkillTrigger: (key: SkillKey) => void;
  onJump: () => void;
  onToggleShiftLock: () => void;
}

interface SkillBtnRefs {
  key: SkillKey;
  btn: HTMLButtonElement;
  iconWrap: HTMLDivElement;
  sweepEl: HTMLDivElement;
  cdText: HTMLSpanElement;
  lastCdText: string;
  lastDeg: number;
  lastActiveState: 'ready' | 'cooldown' | 'active';
}

const TOUCH_SKILL_TOP_ROW: SkillKey[] = ['Z', 'X', 'C'];
const TOUCH_SKILL_MID_ROW: SkillKey[] = ['V', 'B', 'F'];

export class MobileControls {
  private root: HTMLDivElement;
  private cb: MobileControlsCallbacks;
  private enabled: boolean;
  private hudVisible = false;

  // Joystick state
  private joystickZone!: HTMLDivElement;
  private joystickBase!: HTMLDivElement;
  private joystickKnob!: HTMLDivElement;
  private joystickPointerId: number | null = null;
  private moveX = 0;
  private moveY = 0;

  // Action buttons state
  private fPointerId: number | null = null;
  private cPointerId: number | null = null;
  private bPointerId: number | null = null;
  private vPointerId: number | null = null;
  private jumpPointerId: number | null = null;
  private flyUpPointerId: number | null = null;
  private flyDownPointerId: number | null = null;
  private holdingF = false;
  private holdingC = false;
  private holdingB = false;
  private holdingV = false;
  private jumpHeld = false;
  private flyDownHeld = false;

  private shiftBtn!: HTMLButtonElement;
  private flightCol!: HTMLDivElement;
  private attackBtn!: HTMLButtonElement;
  private jumpBtn!: HTMLButtonElement;
  private skillBtns = new Map<SkillKey, SkillBtnRefs>();
  private currentElement: ElementType = 'water';

  constructor(container: HTMLElement, initialElement: ElementType, cb: MobileControlsCallbacks) {
    this.cb = cb;
    this.currentElement = initialElement;
    this.enabled = MobileControls.detectTouchDevice();

    this.root = document.createElement('div');
    this.root.className = 'touch-controls-layer';
    this.buildDOM();
    container.appendChild(this.root);
    this.configureElement(initialElement);
    this.syncVisibility();
  }

  public static detectTouchDevice(): boolean {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    const hasTouch = (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
    return coarse || (hasTouch && window.innerWidth <= 1180);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isActive(): boolean {
    return this.enabled && this.hudVisible;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.resetAllInputs();
    }
    this.syncVisibility();
  }

  public setVisible(visible: boolean) {
    this.hudVisible = visible;
    if (!visible) {
      this.resetAllInputs();
    }
    this.syncVisibility();
  }

  private syncVisibility() {
    this.root.style.display = this.enabled && this.hudVisible ? 'block' : 'none';
  }

  public resetAllInputs() {
    this.joystickPointerId = null;
    this.moveX = 0;
    this.moveY = 0;
    if (this.joystickKnob) {
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
    }
    this.fPointerId = null;
    this.cPointerId = null;
    this.bPointerId = null;
    this.vPointerId = null;
    this.jumpPointerId = null;
    this.flyUpPointerId = null;
    this.flyDownPointerId = null;
    this.holdingF = false;
    this.holdingC = false;
    this.holdingB = false;
    this.holdingV = false;
    this.jumpHeld = false;
    this.flyDownHeld = false;
  }

  public getInputState(): MobileTouchInputState {
    if (!this.isActive()) {
      return {
        moveX: 0,
        moveY: 0,
        holdingF: false,
        jumpHeld: false,
        flyDownHeld: false,
      };
    }
    return {
      moveX: this.moveX,
      moveY: this.moveY,
      holdingF: this.holdingF,
      jumpHeld: this.jumpHeld,
      flyDownHeld: this.flyDownHeld,
    };
  }

  public isHoldingB(): boolean {
    return this.isActive() && this.holdingB;
  }

  public isHoldingC(): boolean {
    return this.isActive() && this.holdingC;
  }

  public isHoldingV(): boolean {
    return this.isActive() && this.holdingV;
  }

  private buildDOM() {
    // 1. Left Virtual Analog Joystick
    this.joystickZone = document.createElement('div');
    this.joystickZone.className = 'touch-joystick-zone hud-interactive';
    this.joystickBase = document.createElement('div');
    this.joystickBase.className = 'touch-joystick-base';
    this.joystickKnob = document.createElement('div');
    this.joystickKnob.className = 'touch-joystick-knob';
    this.joystickBase.appendChild(this.joystickKnob);
    this.joystickZone.appendChild(this.joystickBase);

    this.joystickZone.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (this.joystickPointerId !== null) return;
      this.joystickPointerId = e.pointerId;
      try {
        this.joystickZone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      this.updateJoystickFromPointer(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joystickPointerId) return;
      e.stopPropagation();
      e.preventDefault();
      this.updateJoystickFromPointer(e.clientX, e.clientY);
    });

    const endJoystick = (e: PointerEvent) => {
      if (e.pointerId !== this.joystickPointerId) return;
      e.stopPropagation();
      this.joystickPointerId = null;
      this.moveX = 0;
      this.moveY = 0;
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
    };
    this.joystickZone.addEventListener('pointerup', endJoystick);
    this.joystickZone.addEventListener('pointercancel', endJoystick);

    this.root.appendChild(this.joystickZone);

    // 2. Right Thumb Action Dock
    const rightDock = document.createElement('div');
    rightDock.className = 'touch-right-dock';

    // Flight Up / Down column (shown only while flying)
    this.flightCol = document.createElement('div');
    this.flightCol.className = 'touch-flight-col';

    const flyUpBtn = this.createUtilityRoundBtn('▲', 'Bay lên');
    flyUpBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.flyUpPointerId = e.pointerId;
      this.jumpHeld = true;
    });
    const endFlyUp = (e: PointerEvent) => {
      if (e.pointerId !== this.flyUpPointerId) return;
      e.stopPropagation();
      this.flyUpPointerId = null;
      if (this.jumpPointerId === null) this.jumpHeld = false;
    };
    flyUpBtn.addEventListener('pointerup', endFlyUp);
    flyUpBtn.addEventListener('pointercancel', endFlyUp);

    const flyDownBtn = this.createUtilityRoundBtn('▼', 'Hạ xuống');
    flyDownBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.flyDownPointerId = e.pointerId;
      this.flyDownHeld = true;
    });
    const endFlyDown = (e: PointerEvent) => {
      if (e.pointerId !== this.flyDownPointerId) return;
      e.stopPropagation();
      this.flyDownPointerId = null;
      this.flyDownHeld = false;
    };
    flyDownBtn.addEventListener('pointerup', endFlyDown);
    flyDownBtn.addEventListener('pointercancel', endFlyDown);

    this.flightCol.append(flyUpBtn, flyDownBtn);

    // Action grid
    const actionGrid = document.createElement('div');
    actionGrid.className = 'touch-action-grid';

    // Top-right mini Shift-Lock button
    this.shiftBtn = document.createElement('button');
    this.shiftBtn.type = 'button';
    this.shiftBtn.className = 'touch-btn touch-shift-btn hud-interactive font-display';
    this.shiftBtn.textContent = '⊕ Khóa Tâm';
    this.shiftBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.cb.onToggleShiftLock();
    });

    // Skills Row 1: Z, X, C
    const row1 = document.createElement('div');
    row1.className = 'touch-skill-row';
    for (const key of TOUCH_SKILL_TOP_ROW) {
      row1.appendChild(this.createSkillButton(key));
    }

    // Skills Row 2: V, B, F
    const row2 = document.createElement('div');
    row2.className = 'touch-skill-row';
    for (const key of TOUCH_SKILL_MID_ROW) {
      row2.appendChild(this.createSkillButton(key));
    }

    // Bottom Primary Row: Jump + Basic Attack
    const primaryRow = document.createElement('div');
    primaryRow.className = 'touch-skill-row';
    primaryRow.style.alignItems = 'flex-end';

    this.jumpBtn = document.createElement('button');
    this.jumpBtn.type = 'button';
    this.jumpBtn.className = 'touch-btn touch-jump-btn hud-interactive';
    this.jumpBtn.innerHTML = `
      <span class="font-display" style="font-size:11px;font-weight:800;line-height:1;">NHẢY</span>
      <span style="font-size:9px;color:#94a3b8;margin-top:2px;">x2</span>
    `;
    this.jumpBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.jumpPointerId = e.pointerId;
      this.jumpHeld = true;
      this.cb.onJump();
    });
    const endJump = (e: PointerEvent) => {
      if (e.pointerId !== this.jumpPointerId) return;
      e.stopPropagation();
      this.jumpPointerId = null;
      if (this.flyUpPointerId === null) this.jumpHeld = false;
    };
    this.jumpBtn.addEventListener('pointerup', endJump);
    this.jumpBtn.addEventListener('pointercancel', endJump);

    this.attackBtn = document.createElement('button');
    this.attackBtn.type = 'button';
    this.attackBtn.className = 'touch-btn touch-attack-btn hud-interactive';
    this.attackBtn.innerHTML = `
      <span class="font-display" style="font-size:13px;font-weight:900;letter-spacing:0.04em;">ĐÁNH</span>
      <span style="font-size:9px;color:#bae6fd;margin-top:1px;">Combo</span>
    `;
    this.attackBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.cb.onSkillTrigger('BASIC');
    });

    primaryRow.append(this.jumpBtn, this.attackBtn);
    actionGrid.append(this.shiftBtn, row1, row2, primaryRow);
    rightDock.append(this.flightCol, actionGrid);
    this.root.appendChild(rightDock);
  }

  private createUtilityRoundBtn(symbol: string, label: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'touch-btn hud-interactive';
    btn.style.cssText = 'width:44px;height:44px;border-radius:50%;background:rgba(15,23,42,0.86);';
    btn.setAttribute('aria-label', label);
    btn.innerHTML = `<span class="font-display" style="font-size:14px;font-weight:900;">${symbol}</span>`;
    return btn;
  }

  private createSkillButton(key: SkillKey): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'touch-btn touch-skill-btn hud-interactive';

    const keyTag = document.createElement('span');
    keyTag.className = 'font-display';
    keyTag.style.cssText =
      'position:absolute;top:2px;left:50%;transform:translateX(-50%);font-size:9px;font-weight:900;color:#e2e8f0;text-shadow:0 1px 3px rgba(0,0,0,0.95);z-index:3;pointer-events:none;';
    keyTag.textContent = key;

    const iconWrap = document.createElement('div');
    iconWrap.style.cssText = 'margin-top:8px;display:flex;align-items:center;justify-content:center;pointer-events:none;';
    iconWrap.innerHTML = getSkillIconSvg(key, ELEMENT_CONFIGS[this.currentElement].colorHex, 18);

    const sweepEl = document.createElement('div');
    sweepEl.style.cssText = 'position:absolute;inset:0;display:none;pointer-events:none;z-index:2;';

    const cdText = document.createElement('span');
    cdText.className = 'tabular-nums font-display';
    cdText.style.cssText =
      'position:absolute;inset:0;display:none;align-items:center;justify-content:center;font-size:13px;font-weight:900;color:#ffffff;text-shadow:0 1px 4px rgba(0,0,0,1);z-index:4;pointer-events:none;';

    btn.append(keyTag, iconWrap, sweepEl, cdText);

    if (key === 'F') {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        this.fPointerId = e.pointerId;
        this.holdingF = true;
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        if (
          this.currentElement === 'wind' ||
          this.currentElement === 'earth' ||
          this.currentElement === 'lightning'
        ) {
          this.cb.onSkillTrigger('F');
        }
      });
      const endF = (e: PointerEvent) => {
        if (e.pointerId !== this.fPointerId) return;
        e.stopPropagation();
        this.fPointerId = null;
        this.holdingF = false;
      };
      btn.addEventListener('pointerup', endF);
      btn.addEventListener('pointercancel', endF);
    } else if (key === 'B') {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        this.bPointerId = e.pointerId;
        this.holdingB = true;
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        this.cb.onSkillTrigger('B');
      });
      const endB = (e: PointerEvent) => {
        if (e.pointerId !== this.bPointerId) return;
        e.stopPropagation();
        this.bPointerId = null;
        this.holdingB = false;
      };
      btn.addEventListener('pointerup', endB);
      btn.addEventListener('pointercancel', endB);
    } else if (key === 'V') {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        this.vPointerId = e.pointerId;
        this.holdingV = true;
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        this.cb.onSkillTrigger('V');
      });
      const endV = (e: PointerEvent) => {
        if (e.pointerId !== this.vPointerId) return;
        e.stopPropagation();
        this.vPointerId = null;
        this.holdingV = false;
      };
      btn.addEventListener('pointerup', endV);
      btn.addEventListener('pointercancel', endV);
    } else if (key === 'C') {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        this.cPointerId = e.pointerId;
        this.holdingC = true;
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        this.cb.onSkillTrigger('C');
      });
      const endC = (e: PointerEvent) => {
        if (e.pointerId !== this.cPointerId) return;
        e.stopPropagation();
        this.cPointerId = null;
        this.holdingC = false;
      };
      btn.addEventListener('pointerup', endC);
      btn.addEventListener('pointercancel', endC);
    } else {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        this.cb.onSkillTrigger(key);
      });
    }

    this.skillBtns.set(key, {
      key,
      btn,
      iconWrap,
      sweepEl,
      cdText,
      lastCdText: '',
      lastDeg: -1,
      lastActiveState: 'ready',
    });
    return btn;
  }

  private updateJoystickFromPointer(clientX: number, clientY: number) {
    const rect = this.joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.44;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0.001) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

    const normX = dx / Math.max(1, maxR);
    const normY = dy / Math.max(1, maxR);
    const mag = Math.hypot(normX, normY);
    if (mag < 0.12) {
      this.moveX = 0;
      this.moveY = 0;
    } else {
      this.moveX = normX;
      this.moveY = normY;
    }
  }

  public configureElement(element: ElementType) {
    this.currentElement = element;
    const cfg = ELEMENT_CONFIGS[element];
    this.attackBtn.style.borderColor = cfg.colorHex;
    this.attackBtn.style.background = `linear-gradient(145deg, ${cfg.colorHex}55, rgba(15, 23, 42, 0.92))`;
    this.skillBtns.forEach((refs, key) => {
      refs.iconWrap.innerHTML = getSkillIconSvg(key, cfg.colorHex, 18);
      if (refs.lastActiveState === 'ready') {
        refs.btn.style.borderColor = `${cfg.colorHex}88`;
      }
    });
  }

  public updateState(
    element: ElementType,
    cooldowns: Record<string, number>,
    holdFActive: boolean,
    isFlying: boolean,
    shiftLock: boolean
  ) {
    if (element !== this.currentElement) {
      this.configureElement(element);
    }

    if (!this.isActive()) return;

    this.flightCol.style.display = isFlying ? 'flex' : 'none';
    this.shiftBtn.textContent = shiftLock ? '⊕ Đã Khóa' : '⊕ Khóa Tâm';
    this.shiftBtn.style.borderColor = shiftLock ? '#38bdf8' : 'rgba(255,255,255,0.28)';
    this.shiftBtn.style.background = shiftLock ? 'rgba(14,165,233,0.34)' : 'rgba(9,14,26,0.78)';

    const cfg = ELEMENT_CONFIGS[element];
    this.skillBtns.forEach((refs, key) => {
      if (key === 'F') {
        const remF = cooldowns.F ?? 0;
        if (holdFActive) {
          if (refs.lastActiveState !== 'active') {
            refs.lastActiveState = 'active';
            refs.sweepEl.style.display = 'none';
            refs.cdText.style.display = 'none';
            refs.iconWrap.style.opacity = '1';
            refs.btn.style.borderColor = cfg.colorHex;
            refs.btn.style.boxShadow = `0 0 14px ${cfg.colorHex}`;
          }
          return;
        }
        if (remF > 0.05) {
          const timerText = remF < 1 ? remF.toFixed(1) : `${Math.ceil(remF)}`;
          const maxCd = Math.max(1.5, cfg.skills.F.cooldown || 6);
          const deg = Math.round(Math.min(1, Math.max(0, remF / maxCd)) * 360);
          if (refs.lastActiveState !== 'cooldown') {
            refs.lastActiveState = 'cooldown';
            refs.sweepEl.style.display = 'block';
            refs.cdText.style.display = 'flex';
            refs.iconWrap.style.opacity = '0.32';
            refs.btn.style.borderColor = 'rgba(148,163,184,0.34)';
            refs.btn.style.boxShadow = 'none';
          }
          if (refs.lastDeg !== deg) {
            refs.lastDeg = deg;
            refs.sweepEl.style.background = `conic-gradient(rgba(2,6,23,0.86) 0deg ${deg}deg, rgba(15,23,42,0.28) ${deg}deg 360deg)`;
          }
          if (refs.lastCdText !== timerText) {
            refs.lastCdText = timerText;
            refs.cdText.textContent = timerText;
          }
          return;
        }
        if (refs.lastActiveState !== 'ready') {
          refs.lastActiveState = 'ready';
          refs.lastCdText = '';
          refs.lastDeg = -1;
          refs.sweepEl.style.display = 'none';
          refs.cdText.style.display = 'none';
          refs.iconWrap.style.opacity = '1';
          refs.btn.style.borderColor = `${cfg.colorHex}88`;
          refs.btn.style.boxShadow = 'none';
        }
        return;
      }

      const rem = cooldowns[key] ?? 0;
      const maxCd = Math.max(0.5, cfg.skills[key].cooldown || 1);
      if (rem > 0.05) {
        const timerText = rem < 1 ? rem.toFixed(1) : `${Math.ceil(rem)}`;
        const deg = Math.round(Math.min(1, Math.max(0, rem / maxCd)) * 360);
        if (refs.lastActiveState !== 'cooldown') {
          refs.lastActiveState = 'cooldown';
          refs.sweepEl.style.display = 'block';
          refs.cdText.style.display = 'flex';
          refs.iconWrap.style.opacity = '0.32';
          refs.btn.style.borderColor = 'rgba(148,163,184,0.34)';
          refs.btn.style.boxShadow = 'none';
        }
        if (refs.lastDeg !== deg) {
          refs.lastDeg = deg;
          refs.sweepEl.style.background = `conic-gradient(rgba(2,6,23,0.86) 0deg ${deg}deg, rgba(15,23,42,0.28) ${deg}deg 360deg)`;
        }
        if (refs.lastCdText !== timerText) {
          refs.lastCdText = timerText;
          refs.cdText.textContent = timerText;
        }
      } else if (refs.lastActiveState !== 'ready') {
        refs.lastActiveState = 'ready';
        refs.lastCdText = '';
        refs.lastDeg = -1;
        refs.sweepEl.style.display = 'none';
        refs.cdText.style.display = 'none';
        refs.iconWrap.style.opacity = '1';
        refs.btn.style.borderColor = `${cfg.colorHex}88`;
        refs.btn.style.boxShadow = 'none';
      }
    });
  }
}
