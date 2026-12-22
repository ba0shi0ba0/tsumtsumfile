import { SKILL_TABLES, clamp } from '../config.js';

export const JUDY_NICK_MOVING_FREEZE_KIND = "judyNickMovingIce";
export const COINGAIN_SPECIAL_CHAIN_KIND = "coingainGlow";
export const CORONATION_ELSA_FREEZE_STACK_STYLES = {
  2: {
    fill: "rgba(150,90,255,0.38)",
    outerStroke: "rgba(224,206,255,0.95)",
    lineStroke: "rgba(198,166,255,0.88)",
    highlight: "rgba(255,255,255,0.34)"
  },
  3: {
    fill: "rgba(205,70,170,0.40)",
    outerStroke: "rgba(255,190,225,0.95)",
    lineStroke: "rgba(244,130,204,0.90)",
    highlight: "rgba(255,235,248,0.34)"
  },
  4: {
    fill: "rgba(235,72,88,0.40)",
    outerStroke: "rgba(255,205,205,0.95)",
    lineStroke: "rgba(255,128,140,0.90)",
    highlight: "rgba(255,235,235,0.34)"
  },
  5: {
    fill: "rgba(120,0,24,0.48)",
    outerStroke: "rgba(255,155,170,0.95)",
    lineStroke: "rgba(210,38,64,0.92)",
    highlight: "rgba(255,220,225,0.34)"
  }
};

export const drawFreezeOverlay = (ctx, radius, freezeStyle = null) => {
  const r = Math.max(0, Number(radius) || 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = freezeStyle?.fill || "rgba(180,235,255,0.38)";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0, r - 2), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = freezeStyle?.outerStroke || "rgba(228,249,255,0.95)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = freezeStyle?.lineStroke || "rgba(220,248,255,0.88)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, 0);
  ctx.lineTo(r * 0.42, 0);
  ctx.moveTo(0, -r * 0.42);
  ctx.lineTo(0, r * 0.42);
  ctx.moveTo(-r * 0.3, -r * 0.3);
  ctx.lineTo(r * 0.3, r * 0.3);
  ctx.moveTo(-r * 0.3, r * 0.3);
  ctx.lineTo(r * 0.3, -r * 0.3);
  ctx.stroke();
  ctx.fillStyle = freezeStyle?.highlight || "rgba(255,255,255,0.34)";
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.34, Math.max(2, r * 0.08), 0, Math.PI * 2);
  ctx.arc(r * 0.2, -r * 0.2, Math.max(1.5, r * 0.05), 0, Math.PI * 2);
  ctx.fill();
};

export const SkillRegistry = {};

export const skillValue = (skillId, key, level) => {
  const table = SKILL_TABLES[skillId];
  if (!table || !table[key]) {
    return 0;
  }
  return table[key][clamp(level, 1, 6) - 1];
};

export const COINGAIN_MAX_CORRECTION_STAGE = 30;
export const COINGAIN_CHARGE_MULTIPLIER = 0.02;
export const COINGAIN_LOTTERY_CLEAR_INTERVAL = 30;
export const COINGAIN_LOTTERY_DURATION_MS = 700;
export const COINGAIN_LOTTERY_SPIN_MS = 500;
export const COINGAIN_LOTTERY_RESULT_MS = 200;
export const COINGAIN_RANDOM_CLEAR_RETRY_LIMIT = 25;
export const COINGAIN_PHASE = {
  INTRO: "intro",
  ACTIVE: "active",
  LOTTERY: "lottery",
  MINI_RESTORE: "miniRestore",
  RESTORE: "restore",
  COMPLETE: "complete"
};
export const COINGAIN_LOTTERY_OUTCOMES = [
  { type: "allClear", chance: 1, message: "全消去！", color: "#fff0a8" },
  { type: "mini", chance: 3, message: "小型化！", color: "#ffe487" },
  { type: "extend", chance: 3, message: "時間延長！", color: "#fff3a0" },
  { type: "glow", chance: 3, message: "巻き込み化！", color: "#ffe777" },
  { type: "nonBombClear", chance: 3, message: "ボム以外全消去！", color: "#ffe9a8" },
  { type: "unlimitedChain", chance: 5, message: "距離無制限！", color: "#ffef8f" },
  { type: "largeCenterClear", chance: 5, message: "中央大消去！", color: "#ffe17a" },
  { type: "centerClear", chance: 10, message: "中央消去！", color: "#fff0bc" }
];
