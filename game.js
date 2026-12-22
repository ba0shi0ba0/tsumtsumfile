import { registerDefinitions } from './tdk/core.js';
import { getPaperFold, paperLocked, paperPhysicsPaused, cancelPaperTrace } from './tsums/paperFold/skill.js';
import { getAutoChainSession, updateAutoChainClock } from './tsums/autoChain/skill.js';
import { drawAutoChain } from './tsums/autoChain/visuals.js';
import { getEvolution, evolutionLocked, evolutionOverdrive, updateEvolutionRaw, drawEvolution } from './tsums/evolutionTsum/skill.js';
import { tsumDefinitions } from './tsums/catalog.js';
import {
  WIDTH,
  HEIGHT,
  FIELD_CENTER_X,
  FIELD_CENTER_Y,
  FIELD_TOP,
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  COLS,
  ROWS,
  TSUM_RADIUS,
  BOMB_BLAST_RADIUS,
  MAX_CHAIN_DIST,
  NAMINE_SPLASH_RADIUS,
  PERFUME_ALICE_TARGET_TSUM_BONUS,
  TARGET_TSUM_COUNT,
  GRAVITY,
  RESTITUTION,
  FRICTION,
  FIXED_STEP,
  STORAGE_KEY,
  COIN_HUD_ICON_CENTER,
  PAUSE_BUTTON_RECT,
  SELECT_TSUM_BUTTON_RECT,
  SKILL_BUTTON_RECT,
  DECOR_BUTTON_RECT,
  AI_AUTO_BUTTON_RECT,
  STRONGEST_MODE_BUTTON_RECT,
  AI_LEARNING_BUTTON_RECT,
  AI_LEARNING_REPEAT_BUTTON_RECT,
  TSUM_TYPES,
  FIXED_SUB_TSUM_IDS_BY_MY_TSUM,
  ITEM_DEFS,
  BOMB_DATA,
  SKILL_TABLES,
  COIN_CORRECTION_TABLE,
  DEFAULT_COIN_CORRECTION_TYPE,
  clamp,
  lerp,
  rand,
  randInt,
  distance,
  formatNumber,
  rectContains,
  pointInCircle,
  drawStarPath
} from './config.js';

import { UIRenderer } from './ui.js';
import { JudyNickGaugeManager, registerJudyNickSkill, resolveJudyNickActivationMode } from './judyNick.js';
import {
  LILIA_CHAIN_TYPE,
  LILIA_COIN_CORRECTION,
  LILIA_SKILL_DURATION,
  LILIA_TUNING,
  LILIA_TYPE_ID,
  drawLiliaBat,
  isLiliaBatNode,
  registerLiliaSkill
} from './lilia.js';
import {
  FINAL_BATTLE_HOOK_PHASE,
  FINAL_BATTLE_HOOK_TYPE_ID,
  registerFinalBattleHookSkill
} from './finalBattleHook.js';
import { drawTsumArtwork, preloadTsumImages, releaseTsumImages } from './tsumImages.js';
import {
  clampDevicePixelRatio,
  getNextRenderQualityMode,
  getRenderQualityProfile,
  normalizeRenderQualityMode,
  shouldRenderForQuality
} from './renderQuality.js';
import { isSkillActiveVisualSupported } from './skillActiveVisuals.js';
import { areBoardTypesColorCompatible } from './boardTypeSelection.js';
import {
  CHEAT_SPECIAL,
  DEFAULT_CHEAT_SETTINGS,
  advanceSpawnSchedule,
  getCoinCorrectionKey,
  getSkillCostKey,
  normalizeCheatSettings,
  parseCoinCorrectionType,
  reconcileGaugeCharge,
  resolveSkillCost
} from './cheatSettings.js';
import {
  DEFAULT_LARGE_TSUM_SPAWN_CHANCE,
  LARGE_TSUM_CLEAR_WEIGHT,
  LARGE_TSUM_OCCUPANCY_WEIGHT,
  LARGE_TSUM_SCALE,
  canSpawnNaturalLargeTsum,
  calculateCorrectedClearCoins,
  calculateEffectiveClearCount,
  getEffectiveBombCount,
  getTsumClearWeight,
  getTsumOccupancyWeight,
  getTsumSkillChargeWeight,
  resolveBombGeneration,
  shouldSpawnLargeTsum
} from './bombLogic.js';
import {
  COIN_FLIGHT_DIAMETER_RATIO,
  advanceCoinFlight,
  buildCoinFlightAwardPlan,
  createCoinFlight
} from './coinFlights.js';
import { SKILL_TIMING_TABLE, getGameplayClockDelta, resolveGameplayPauseState } from './gameplayTiming.js';
import {
  beginBodyRemovalState,
  isBodyOccupying,
  isBodyPhysicsActive,
  isBodyVisible
} from './bodyLifecycle.js';
import {
  CORONATION_ELSA_PLANNER_CONFIG,
  buildCoronationElsaPlannerAdjacency,
  buildCoronationElsaPlannerSnapshot,
  createCoronationElsaSpatialQuery,
  evaluateCoronationElsaFinalTraceSettleRisk,
  evaluateCoronationElsaIceTapReadiness,
  evaluateCoronationElsaTapComponents,
  evaluateCoronationElsaFreezeTransitionSafety,
  getCoronationElsaPlannerNodeIndex,
  profileCoronationElsaPlanner,
  solveCoronationElsaStrongestModePlan,
  simulateCoronationElsaFreeze
} from './coronationElsaPlanner.js';
import {
  STRONGEST_MODE_CORONATION_ELSA_BOARD_TRACE_READINESS_WAIT_REASON,
  STRONGEST_MODE_CORONATION_ELSA_PRE_TAP_SETTLE_WAIT_REASON,
  STRONGEST_MODE_CORONATION_ELSA_SETTLE_OPPORTUNITY_WAIT_REASON,
  STRONGEST_MODE_CORONATION_ELSA_TRACE_RECOVERY_WAIT_REASON,
  evaluateCoronationElsaSettleOpportunity,
  shouldTapStrongestModeCoronationElsaCompletedIce,
  shouldUseStrongestModeFeverBombCancel
} from './strongestModeLogic.js';
import {
  TSUM_PHYSICS_TUNING,
  beginTsumPhysicsStep,
  enforceEmergencyContactMinimum,
  finalizeTsumPhysicsBody,
  getBoundaryMaterial,
  getFrozenOverlayRenderGeometry,
  getNextFanResponse,
  getPhysicsContactRadius,
  getTsumRenderDeformation,
  initializeTsumPhysicsState,
  integrateTsumPhysicsBody,
  resolveTsumBoundaryContact,
  resolveTsumContactPair,
  updateTsumVisualPhysicsState,
  wakePhysicsBody,
  wakeSupportedBodies
} from './tsumPhysics.js';
import {
  StableTsumSpatialHash,
  shouldUseHighBodyCountBroadphase
} from './tsumSpatialHash.js';
import { GameFeelController, calculateVisualChainCount } from './gameFeel.js';
import { CHAIN_INPUT_TUNING, collectSegmentCandidates, shouldArmBacktrack, shouldBacktrack } from './chainInput.js';
import { ChainTelemetry } from './chainTelemetry.js';
import { DOPA_TUNING, completeDopaFlight, getDopaCoinTable, registerDopaSkill, resetDopa } from './dopa.js';
import { registerLaserWeaveSkill, getLaserWeaveSession, isLaserWeaveFiring, isLaserWeaveHeld, resetLaserWeave, updateLaserWeaveVisuals, updateLaserWeaveGameplay, finishLaserWeaveAtTimeUp, LASER_WEAVE_TUNING, unlockLaserWeaveAudio } from './laserWeave.js';
import {
  ADVANCED_SETTINGS_RECTS,
  DEBUG_ENTRIES,
  loadAdvancedSettings,
  orderDebugEntries,
  saveAdvancedSettings,
  isChainTelemetryEnabled
} from './advancedSettings.js';

const TITLE_TSUMS_PER_PAGE = 10;
const JUDY_NICK_MOVING_FREEZE_KIND = "judyNickMovingIce";
const STRONGEST_MODE_JUDY_NICK_JUDY_EARLY_BUBBLE_Y = FIELD_TOP + 80;
const CHAIN_INPUT_MARGIN = 4;
const CHAIN_CONNECT_MARGIN = 4;
const COINGAIN_MAX_CORRECTION_STAGE = 30;
const COINGAIN_CHARGE_MULTIPLIER = 0.02;
const COINGAIN_LOTTERY_CLEAR_INTERVAL = 30;
const COINGAIN_LOTTERY_DURATION_MS = 700;
const COINGAIN_LOTTERY_SPIN_MS = 500;
const COINGAIN_LOTTERY_RESULT_MS = 200;
const COINGAIN_RANDOM_CLEAR_RETRY_LIMIT = 25;
const COINGAIN_SPECIAL_CHAIN_KIND = "coingainGlow";
const COINGAIN_PHASE = {
  INTRO: "intro",
  ACTIVE: "active",
  LOTTERY: "lottery",
  MINI_RESTORE: "miniRestore",
  RESTORE: "restore",
  COMPLETE: "complete"
};
const COINGAIN_LOTTERY_OUTCOMES = [
  { type: "allClear", chance: 1, message: "全消去！", color: "#fff0a8" },
  { type: "mini", chance: 3, message: "小型化！", color: "#ffe487" },
  { type: "extend", chance: 3, message: "時間延長！", color: "#fff3a0" },
  { type: "glow", chance: 3, message: "巻き込み化！", color: "#ffe777" },
  { type: "nonBombClear", chance: 3, message: "ボム以外全消去！", color: "#ffe9a8" },
  { type: "unlimitedChain", chance: 5, message: "距離無制限！", color: "#ffef8f" },
  { type: "largeCenterClear", chance: 5, message: "中央大消去！", color: "#ffe17a" },
  { type: "centerClear", chance: 10, message: "中央消去！", color: "#fff0bc" }
];
const CORONATION_ELSA_FREEZE_STACK_STYLES = {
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
const CORONATION_ELSA_ICE_CONNECT_DISTANCE = 78;
const coronationElsaPlannerNowMs = () => (
  typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now()
);

const drawFreezeOverlay = (ctx, radius, freezeStyle = null) => {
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

const buildStrongestModeCoronationElsaFlowSupportStates = (game, physicsBodies = null) => {
  const getRadius = (body) => (
    typeof game.getBodyRadius === "function"
      ? game.getBodyRadius(body)
      : Number(body?.radius || body?.baseRadius) || 0
  );
  const getX = (body) => (
    typeof game.getBodyCollisionX === "function" ? game.getBodyCollisionX(body) : body?.x || 0
  );
  const getY = (body) => (
    typeof game.getBodyCollisionY === "function" ? game.getBodyCollisionY(body) : body?.y || 0
  );
  const bodies = (physicsBodies || game.getPhysicsBodies?.() || game.tsums || []).filter((body) => (
    body &&
    !body.dead &&
    (!body.removing || body.clearOccupying) &&
    (!body.inChain || body.clearOccupying)
  ));
  const supportBodiesByBody = new Map(bodies.map((body) => [body, []]));
  const maxRadius = bodies.reduce((max, body) => Math.max(max, getRadius(body)), 0);
  const querySupport = createCoronationElsaSpatialQuery(bodies, Math.max(8, maxRadius * 2 + 1.5), getX, getY);
  const floorSupportedBodies = new Set();
  for (const body of bodies) {
    const bodyRadius = getRadius(body);
    const floorY = typeof game.getFieldFloorY === "function"
      ? game.getFieldFloorY(body.x)
      : FIELD_BOTTOM;
    if ((body.y || 0) + bodyRadius >= floorY - 0.5) floorSupportedBodies.add(body);
    const bodyX = getX(body);
    const bodyY = getY(body);
    for (const other of querySupport(bodyX, bodyY, bodyRadius + maxRadius + 1.5)) {
      if (other === body) continue;
      const dx = getX(other) - bodyX;
      const dy = getY(other) - bodyY;
      if (dy <= 0 || dy <= Math.abs(dx) * 0.2) continue;
      const minDistance = bodyRadius + getRadius(other);
      if (Math.hypot(dx, dy) <= minDistance + 1.5) {
        supportBodiesByBody.get(body).push(other);
      }
    }
  }
  const stableMemo = new Map();
  const hasStableSupport = (body) => {
    if (stableMemo.has(body)) return stableMemo.get(body);
    const stableBase = !!(
      floorSupportedBodies.has(body) ||
      game.boardState?.isFrozen?.(body) ||
      game.isBodyMotionLocked?.(body) ||
      game.isBodySettled?.(body)
    );
    if (stableBase) {
      stableMemo.set(body, true);
      return true;
    }
    stableMemo.set(body, false);
    const stable = (supportBodiesByBody.get(body) || []).some((support) => hasStableSupport(support));
    stableMemo.set(body, stable);
    return stable;
  };
  const supportStateByBody = new Map();
  for (const body of bodies) {
    const supportBodies = supportBodiesByBody.get(body) || [];
    const stableSupport = hasStableSupport(body);
    const dynamicSupport = !stableSupport && supportBodies.length > 0;
    const genuineFallSpace = !stableSupport && supportBodies.length === 0;
    supportStateByBody.set(body, Object.freeze({
      supportKind: stableSupport ? "stable" : (dynamicSupport ? "dynamic" : "fall-space"),
      stableSupport,
      dynamicSupport,
      genuineFallSpace,
      supportCount: supportBodies.length
    }));
  }
  return supportStateByBody;
};

const classifyStrongestModeCoronationElsaFlowSafety = (game, tsum, context = null) => {
  const safePlayableY = context?.safePlayableY ?? game.getStrongestModeCoronationElsaSafePlayableY();
  const lowerPlayableNodeCount = context?.lowerPlayableNodeCount
    ?? game.countStrongestModePlayableNodesBelowCeiling?.()
    ?? Number.POSITIVE_INFINITY;
  const lowerBoardFilled = context?.lowerBoardFilled ?? (
    lowerPlayableNodeCount >= (game.strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap || 35)
  );
  const spawnAgeSec = Number.isFinite(tsum?.spawnedAtElapsed)
    ? Math.max(0, game.elapsed - tsum.spawnedAtElapsed)
    : null;
  const recentSpawn = Number.isFinite(spawnAgeSec) && (
    spawnAgeSec < (game.strongestModeCoronationElsaPracticalStableMinSpawnAgeSec || 0.3)
  );
  const velocityThreshold = game.strongestModeCoronationElsaPracticalStableVelocityThreshold || 1;
  const moving = !!tsum && (
    Math.abs(tsum.vx || 0) > velocityThreshold ||
    Math.abs(tsum.vy || 0) > velocityThreshold
  );
  const settled = !!tsum && (
    typeof tsum.isSettled === "function"
      ? tsum.isSettled()
      : (typeof game.isBodySettled === "function"
        ? game.isBodySettled(tsum)
        : Math.abs(tsum.vx || 0) < 0.1 && Math.abs(tsum.vy || 0) < 0.1)
  );
  const upper = !!tsum && tsum.y < safePlayableY;
  const unavailable = !!(
    !tsum ||
    tsum.dead ||
    tsum.removing ||
    tsum.clearOccupying ||
    tsum.inChain ||
    !game.isTsumInPlayArea(tsum) ||
    game.boardState.isFrozen(tsum) ||
    game.boardState.hasBubble(tsum) ||
    game.isBodyMotionLocked?.(tsum)
  );
  const supportStateByBody = context?.supportStateByBody || buildStrongestModeCoronationElsaFlowSupportStates(
    game,
    context?.physicsBodies
  );
  const supportState = supportStateByBody.get(tsum) || Object.freeze({
    supportKind: "fall-space",
    stableSupport: false,
    dynamicSupport: false,
    genuineFallSpace: true,
    supportCount: 0
  });
  const structurallyFlowing = supportState.dynamicSupport || supportState.genuineFallSpace;
  const activeInflow = !unavailable && !settled && structurallyFlowing;
  const inflowUnsafe = activeInflow;
  return Object.freeze({
    spawnAgeSec,
    settled,
    recentSpawn,
    moving,
    upper,
    supportKind: supportState.supportKind,
    stableSupport: supportState.stableSupport,
    dynamicSupport: supportState.dynamicSupport,
    genuineFallSpace: supportState.genuineFallSpace,
    naturalFallSpace: supportState.genuineFallSpace,
    supportCount: supportState.supportCount,
    upperInflow: !unavailable && upper && !settled,
    activeInflow,
    inflowUnsafe
  });
};

class Tsum {
        constructor(game, type, x, y, vx = 0, vy = 0, options = {}) {
          this.game = game;
          this.type = type;
          this.id = `${type.id}_${Math.random().toString(36).slice(2, 10)}`;
          this.isLarge = !!options.isLarge;
          this.largeSpawnSource = this.isLarge ? (options.largeSpawnSource || "skill") : null;
          this.clearWeight = this.isLarge ? LARGE_TSUM_CLEAR_WEIGHT : 1;
          this.occupancyWeight = this.isLarge ? LARGE_TSUM_OCCUPANCY_WEIGHT : 1;
          this.radius = game.getConfiguredTsumRadius() * (this.isLarge ? LARGE_TSUM_SCALE : 1);
          this.baseRadius = this.radius;
          this.x = x;
          this.y = y;
          this.vx = vx;
          this.vy = vy;
          this.damping = 0.995;
          this.scale = 1;
          this.alpha = 1;
          this.inChain = false;
          this.clearOccupying = false;
          this.clearOccupyX = null;
          this.clearOccupyY = null;
          this.removing = false;
          this.dead = false;
          this.removeTimer = 0;
          this.removeDuration = 0.18;
          this.removeDx = rand(-2.5, 2.5);
          this.removeDy = rand(-5.8, -2.8);
          this.bounce = 0;
          this.largeClearProgress = 0;
          initializeTsumPhysicsState(this, { seed: this.id });
        }

        isSettled() {
          return this.game.isBodySettled(this);
        }

        beginRemove() {
          this.game.wakeBodiesSupportedBy?.(this);
          beginBodyRemovalState(this);
          this.removeTimer = 0;
          this.removeDx += this.vx * 0.3;
          this.removeDy += this.vy * 0.15;
        }

        update(dt) {
          if (this.dead) {
            return;
          }
          const frameScale = dt * 60;
          if (this.removing) {
            this.removeTimer += dt;
            const t = clamp(this.removeTimer / this.removeDuration, 0, 1);
            this.scale = 1 + t * 0.55;
            this.alpha = 1 - t;
            this.x += this.removeDx * frameScale;
            this.y += this.removeDy * frameScale;
            this.removeDy += 0.12 * frameScale;
            if (t >= 1) {
              this.dead = true;
              this.clearOccupying = false;
              this.clearOccupyX = null;
              this.clearOccupyY = null;
              this.inChain = false;
              this.removing = false;
            }
            return;
          }

          this.scale = lerp(this.scale, 1, clamp(dt * 14, 0, 1));
          this.alpha = lerp(this.alpha, 1, clamp(dt * 14, 0, 1));
          this.bounce = Math.max(0, this.bounce - dt * 3.4);
          updateTsumVisualPhysicsState(this, dt);
        }

        draw(ctx, highlighted, time) {
          if (this.dead) {
            return;
          }
          const displayType = this.game.boardState ? this.game.boardState.getResolvedType(this) : this.type;
          const liliaBat = this.game.isLiliaBat ? this.game.isLiliaBat(this) : false;
          const renderPosition = this.game.getLiliaRenderPosition?.(this) || this;
          const extraScale = this.game.boardState ? this.game.boardState.getVisualScale(this) : 1;
          const isMyTsum = this.game.isMyTsumTypeId(displayType.id);
          const renderProfile = this.game.getRenderQualityProfile();
          const anticipation = highlighted && renderProfile.gameFeelScale > 0 ? (this.game.gameFeel?.chain?.level || 0) : 0;
          const pulseAmount = 0.02 + anticipation * 0.005;
          const selectedAt = highlighted ? this.game.chainSelectedAt?.get(this.id) : null;
          const selectionAge = selectedAt == null ? Infinity : performance.now() - selectedAt;
          const selectionPulse = Math.max(0, 1 - selectionAge / CHAIN_INPUT_TUNING.selectionPulseMs) *
            (CHAIN_INPUT_TUNING.selectionPulseScale - 1);
          const pulse = highlighted ? 1 + Math.sin(time * 16 + this.x * 0.03) * pulseAmount + selectionPulse : 1;
          const deformation = liliaBat || !renderProfile.useBodyDeformation
            ? { angle: 0, compression: 0, contactAngle: 0, motionStretch: 0, motionAngle: 0 }
            : getTsumRenderDeformation(this);
          const visualRadius = this.baseRadius * this.scale * extraScale * pulse * (this.dopaScale || 1);
          const r = this.dopaScale ? Math.min(visualRadius, DOPA_TUNING.maxVisualDiameter * 0.5) : visualRadius;
          const frozenEntry = this.game.boardState?.getFrozenEntry(this) || null;
          const drawLogicalCoronationFreeze = frozenEntry?.freezeKind === "coronationElsa";

          ctx.save();
          ctx.translate(renderPosition.x, renderPosition.y);
          ctx.globalAlpha = this.alpha;
          ctx.shadowBlur = renderProfile.drawBodyShadows ? (highlighted ? 28 : 12) : 0;
          ctx.shadowColor = highlighted ? "rgba(255,255,255,0.95)" : "rgba(0,0,0,0.22)";
          ctx.rotate(deformation.contactAngle);
          ctx.scale(1 - deformation.compression, 1 + deformation.compression * 0.55);
          ctx.rotate(-deformation.contactAngle);
          ctx.rotate(deformation.motionAngle);
          ctx.scale(1 - deformation.motionStretch * 0.3, 1 + deformation.motionStretch);
          ctx.rotate(-deformation.motionAngle);
          ctx.rotate(deformation.angle);

          const hasArtwork = !liliaBat && drawTsumArtwork(ctx, displayType, 0, 0, r, {
            fit: "cover",
            enabled: renderProfile.drawArtwork
          });
          if (liliaBat) {
            if (renderProfile.useRichSurfaces) {
              drawLiliaBat(ctx, r, highlighted);
            } else {
              ctx.fillStyle = "#7550ad";
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = highlighted ? "#ffffff" : "#cbb8ef";
              ctx.lineWidth = highlighted ? 4 : 2;
              ctx.stroke();
              ctx.fillStyle = "#ffffff";
              ctx.font = `800 ${Math.round(r * 0.34)}px "Trebuchet MS", sans-serif`;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("BAT", 0, 1);
            }
          } else if (hasArtwork) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = highlighted ? "rgba(255,255,255,0.98)" : "rgba(255,255,255,0.2)";
            ctx.lineWidth = highlighted ? 4 : 2;
            ctx.beginPath();
            ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
            ctx.stroke();
          } else if (!renderProfile.useRichSurfaces) {
            ctx.fillStyle = displayType.color || "#67bfd0";
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = highlighted ? "#ffffff" : "rgba(255,255,255,0.55)";
            ctx.lineWidth = highlighted ? 4 : 2;
            ctx.stroke();
            ctx.font = `800 ${Math.round(r * 0.62)}px "Trebuchet MS", "Yu Gothic", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(displayType.emoji || displayType.name?.slice(0, 1) || "?", 0, 1);
          } else if (isMyTsum) {
            const gradient = ctx.createRadialGradient(-r * 0.42, -r * 0.44, r * 0.2, 0, 0, r * 1.1);
            gradient.addColorStop(0, displayType.light);
            gradient.addColorStop(0.52, displayType.color);
            gradient.addColorStop(1, displayType.dark);
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(255,255,255,0.24)";
            ctx.beginPath();
            ctx.ellipse(-r * 0.2, -r * 0.46, r * 0.38, r * 0.2, -0.4, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = highlighted ? "rgba(255,255,255,0.96)" : "rgba(255,255,255,0.18)";
            ctx.lineWidth = highlighted ? 4 : 2;
            ctx.beginPath();
            ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
            ctx.stroke();

            ctx.globalAlpha *= 0.5;
            ctx.fillStyle = "rgba(52,32,24,0.65)";
            ctx.beginPath();
            ctx.arc(-r * 0.18, -r * 0.06, Math.max(1.5, r * 0.07), 0, Math.PI * 2);
            ctx.arc(r * 0.18, -r * 0.06, Math.max(1.5, r * 0.07), 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = "rgba(88,48,36,0.45)";
            ctx.lineWidth = Math.max(1.4, r * 0.05);
            ctx.beginPath();
            ctx.arc(0, r * 0.08, r * 0.14, 0.18, Math.PI - 0.18);
            ctx.stroke();

            ctx.globalAlpha = this.alpha;
            ctx.font = `${Math.round(r * 0.95)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(displayType.emoji, 0, r * 0.12);
          } else {
            const gradient = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.16, 0, 0, r * 1.08);
            gradient.addColorStop(0, displayType.light || "#f3ffff");
            gradient.addColorStop(0.56, displayType.color || "#67bfd0");
            gradient.addColorStop(1, displayType.dark || "#286b85");
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(255,255,255,0.2)";
            ctx.beginPath();
            ctx.ellipse(-r * 0.2, -r * 0.43, r * 0.35, r * 0.18, -0.38, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = highlighted ? "rgba(255,255,255,0.94)" : "rgba(255,255,255,0.2)";
            ctx.lineWidth = highlighted ? 3 : 2;
            ctx.beginPath();
            ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = "rgba(46,30,31,0.72)";
            ctx.beginPath();
            ctx.arc(-r * 0.2, -r * 0.08, Math.max(1.4, r * 0.055), 0, Math.PI * 2);
            ctx.arc(r * 0.2, -r * 0.08, Math.max(1.4, r * 0.055), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(70,40,42,0.55)";
            ctx.lineWidth = Math.max(1.2, r * 0.045);
            ctx.beginPath();
            ctx.arc(0, r * 0.08, r * 0.12, 0.18, Math.PI - 0.18);
            ctx.stroke();

            ctx.font = `800 ${Math.round(r * 0.55)}px "Trebuchet MS", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.lineWidth = Math.max(1.6, r * 0.07);
            ctx.strokeStyle = "rgba(22,38,58,0.48)";
            ctx.fillStyle = "rgba(255,255,255,0.92)";
            ctx.strokeText(displayType.emoji, 0, r * 0.37);
            ctx.fillText(displayType.emoji, 0, r * 0.37);
          }

          const specialEntry = this.game.boardState ? this.game.boardState.getSpecialChainEntry(this) : null;
          if (specialEntry?.kind === COINGAIN_SPECIAL_CHAIN_KIND) {
            ctx.save();
            ctx.globalAlpha = this.alpha * (0.72 + Math.sin(time * 8 + this.x * 0.02) * 0.12);
            ctx.shadowBlur = 18;
            ctx.shadowColor = "rgba(255,214,84,0.95)";
            ctx.strokeStyle = "rgba(255,232,124,0.98)";
            ctx.lineWidth = Math.max(3, r * 0.11);
            ctx.beginPath();
            ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (this.game.boardState && this.game.boardState.isFrozen(this) && !drawLogicalCoronationFreeze) {
            const freezeStyle = this.game.boardState.getFreezeVisualStyle(this);
            drawFreezeOverlay(ctx, r, freezeStyle);
          }

          if (this.game.boardState && this.game.boardState.hasBubble(this)) {
            ctx.strokeStyle = "rgba(220,250,255,0.9)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.25)";
            ctx.beginPath();
            ctx.arc(r * 0.28, -r * 0.42, r * 0.12, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();

          if (drawLogicalCoronationFreeze) {
            const freezeStyle = this.game.boardState.getFreezeVisualStyle(this);
            const geometry = getFrozenOverlayRenderGeometry(
              this,
              this.game.boardState.getEffectiveRadius(this)
            );
            ctx.save();
            ctx.translate(geometry.x, geometry.y);
            ctx.globalAlpha = this.alpha;
            drawFreezeOverlay(ctx, geometry.radius, freezeStyle);
            ctx.restore();
          }
        }
      }

      class Bomb {
        constructor(game, bombType, x, y, vx = 0, vy = 0) {
          this.game = game;
          this.type = "bomb";
          this.bombType = bombType;
          this.id = `bomb_${bombType}_${Math.random().toString(36).slice(2, 10)}`;
          this.x = x;
          this.y = y;
          this.vx = vx;
          this.vy = vy;
          this.radius = TSUM_RADIUS;
          this.damping = 0.995;
          this.inChain = false;
          this.removing = false;
          this.isBomb = true;
          this.alpha = 1;
          this.scale = 1;
          this.bounce = 0;
          this.life = 0;
          this.dead = false;
          initializeTsumPhysicsState(this, { seed: this.id });
        }

        isSettled() {
          return this.game.isBodySettled(this);
        }

        update(dt) {
          if (this.dead) {
            return;
          }
          this.life += dt;
          this.bounce = Math.max(0, this.bounce - dt * 3.2);
        }

        draw(ctx) {
          if (this.dead) {
            return;
          }
          const data = BOMB_DATA[this.bombType];
          const extraScale = this.game.boardState ? this.game.boardState.getVisualScale(this) : 1;
          const pulse = 1 + Math.sin(this.life * 8) * 0.03;
          const bounceScale = 1 + this.bounce * 0.04;
          const r = this.radius * extraScale * pulse * bounceScale;

          ctx.save();
          ctx.translate(this.x, this.y);
          ctx.globalAlpha = this.alpha;
          const renderProfile = this.game.getRenderQualityProfile();
          ctx.shadowBlur = renderProfile.drawBodyShadows ? 8 + Math.sin(this.life * 7) * 3 : 0;
          ctx.shadowColor = this.bombType === "moanaSpecial" ? "rgba(225,255,255,0.95)" : data.aura;
          if (!renderProfile.useRichSurfaces) {
            ctx.fillStyle = this.bombType === "moanaSpecial" ? "#F75AB8" : data.color;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.85)";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.font = `${Math.round(r * 0.72)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(data.icon, 0, 1);
            ctx.restore();
            return;
          }
          const gradient = ctx.createRadialGradient(-r * 0.35, -r * 0.38, r * 0.2, 0, 0, r * 1.15);
          if (this.bombType === "normal") {
            gradient.addColorStop(0, "#a8a8a8");
            gradient.addColorStop(0.6, "#666666");
            gradient.addColorStop(1, "#2b2b2b");
          } else if (this.bombType === "time") {
            gradient.addColorStop(0, "#7ac9ff");
            gradient.addColorStop(0.55, "#4488ff");
            gradient.addColorStop(1, "#002288");
          } else if (this.bombType === "star") {
            gradient.addColorStop(0, "#fff6a0");
            gradient.addColorStop(0.55, "#ffdd4a");
            gradient.addColorStop(1, "#c27a00");
          } else if (this.bombType === "coin") {
            gradient.addColorStop(0, "#fff1a5");
            gradient.addColorStop(0.58, "#ffd700");
            gradient.addColorStop(1, "#aa6600");
          } else if (this.bombType === "score") {
            gradient.addColorStop(0, "#ff98ca");
            gradient.addColorStop(0.58, "#ff44aa");
            gradient.addColorStop(1, "#880033");
          } else if (this.bombType === "moanaSpecial") {
            gradient.addColorStop(0, "#f5feff");
            gradient.addColorStop(0.32, "#F75AB8");
            gradient.addColorStop(0.72, "#d92e96");
            gradient.addColorStop(1, "#6d245f");
          } else {
            gradient.addColorStop(0, "#b9f3ff");
            gradient.addColorStop(0.58, "#58cfff");
            gradient.addColorStop(1, "#1d6fa6");
          }
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = "rgba(255,255,255,0.8)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.beginPath();
          ctx.ellipse(-r * 0.18, -r * 0.44, r * 0.32, r * 0.15, -0.2, 0, Math.PI * 2);
          ctx.fill();
          if (this.bombType === "normal") {
            ctx.strokeStyle = "#2a190d";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, -r + 1);
            ctx.quadraticCurveTo(r * 0.1, -r - 10, r * 0.28, -r - 2);
            ctx.stroke();
            ctx.fillStyle = "#ffcc4d";
            ctx.beginPath();
            ctx.arc(r * 0.32, -r - 3, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = `${Math.round(r * 0.8)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText("💣", 0, 2);
          } else if (this.bombType === "time") {
            ctx.strokeStyle = "rgba(255,255,255,0.92)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -r * 0.24);
            ctx.moveTo(0, 0);
            ctx.lineTo(r * 0.18, 0);
            ctx.stroke();
          } else if (this.bombType === "star") {
            ctx.fillStyle = "#fff7c0";
            drawStarPath(ctx, 5, r * 0.42, r * 0.2);
            ctx.fill();
          } else if (this.bombType === "coin") {
            ctx.strokeStyle = "rgba(255,245,190,0.95)";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.92)";
            ctx.font = `700 ${Math.round(r * 0.55)}px "Trebuchet MS", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("$", 0, 2);
          } else if (this.bombType === "score") {
            ctx.fillStyle = "#ffffff";
            ctx.font = `700 ${Math.round(r * 0.58)}px "Trebuchet MS", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("x2", 0, 2);
          } else {
            ctx.fillStyle = "#f4feff";
            drawStarPath(ctx, 6, r * 0.42, r * 0.19);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      class SkillSystem {
        constructor(game) {
          this.game = game;
          this.owner = TSUM_TYPES[0];
          this.type = TSUM_TYPES[0].skillType;
          this.level = 3;
          this.charge = 0;
          this.maxCharge = 10;
          this.lastFiniteChargeRatio = 0;
          this.activationFlash = 0;
        }

        configure(owner, level) {
          this.owner = owner;
          this.type = owner.skillType;
          this.level = clamp(level, 1, 6);
          this.charge = 0;
          const table = SKILL_TABLES[this.type];
          const defaultCost = table ? table.cost[this.level - 1] : 10;
          this.maxCharge = this.game.getEffectiveSkillCost(this.owner.id, null, defaultCost);
          this.lastFiniteChargeRatio = this.maxCharge === 0 ? 1 : 0;
          this.activationFlash = 0;
        }

        refreshMaxCharge(preserveRatio = true) {
          const table = SKILL_TABLES[this.type];
          const defaultCost = table ? table.cost[this.level - 1] : 10;
          const nextMaxCharge = this.game.getEffectiveSkillCost(this.owner.id, null, defaultCost);
          if (nextMaxCharge === this.maxCharge) {
            return;
          }
          const next = reconcileGaugeCharge(this, nextMaxCharge, preserveRatio);
          this.charge = next.charge;
          this.maxCharge = next.maxCharge;
          this.lastFiniteChargeRatio = next.lastFiniteRatio;
        }

        addCharge(amount) {
          if (amount <= 0) {
            return;
          }
          if (this.maxCharge === Infinity) {
            return;
          }
          this.charge = clamp(this.charge + amount, 0, this.maxCharge);
          if (this.maxCharge > 0) {
            this.lastFiniteChargeRatio = clamp(this.charge / this.maxCharge, 0, 1);
          }
        }

        get ready() {
          return this.maxCharge !== Infinity && (this.maxCharge === 0 || this.charge >= this.maxCharge);
        }

        consume() {
          this.charge = 0;
          this.lastFiniteChargeRatio = this.maxCharge === 0 ? 1 : 0;
          this.activationFlash = 1;
        }

        get displayName() {
          return this.owner.skillName;
        }

        use() {
          if (!this.ready) {
            return false;
          }
          const used = this.game.executeSkill(this.owner.id, this.level);
          if (used) {
            this.consume();
          }
          return used;
        }

        update(dt) {
          this.activationFlash = Math.max(0, this.activationFlash - dt * 2.5);
        }
      }

      class FeverSystem {
        constructor(game) {
          this.game = game;
          this.gauge = 0;
          this.active = false;
          this.feverCount = 0;
          this.bannerTimer = 0;
          this.flash = 0;
        }

        reset() {
          this.gauge = 0;
          this.active = false;
          this.feverCount = 0;
          this.bannerTimer = 0;
          this.flash = 0;
        }

        addClears(count) {
          if (this.active || count <= 0) {
            return;
          }
          this.gauge = clamp(this.gauge + (count / 29) * 100, 0, 100);
          if (this.gauge >= 100) {
            this.start();
          }
        }

        start() {
          if (this.active) {
            return;
          }
          this.active = true;
          this.gauge = 100;
          this.feverCount += 1;
          this.bannerTimer = 1.3;
          this.flash = 1;
          this.game.gameFeel?.emit('fever-start');
          this.game.timeRemaining += 5;
          this.game.timeUp = false;
          this.game.noteAction();
          this.game.addFloatingText(this.game.width * 0.5, 270, "+5 SEC", "#fff2a7", 28, 1.1);
        }

        end() {
          this.active = false;
          this.gauge = 0;
        }

        update(dt, presentationDt = dt) {
          this.bannerTimer = Math.max(0, this.bannerTimer - presentationDt);
          this.flash = Math.max(0, this.flash - presentationDt * 1.8);

          if (this.active) {
            this.gauge -= (100 / 11.5) * dt;
            if (this.gauge <= 0) {
              this.end();
            }
            return;
          }

          if (this.game.isIdleForGaugeDrain()) {
            this.gauge = clamp(this.gauge - 5 * dt, 0, 100);
          }
        }
      }

      class ComboSystem {
        constructor(game) {
          this.game = game;
          this.combo = 0;
          this.maxCombo = 0;
          this.timer = 0;
          this.pulse = 0;
        }

        reset() {
          this.combo = 0;
          this.maxCombo = 0;
          this.timer = 0;
          this.pulse = 0;
        }

        comboWindowFor(nextCombo) {
          if (nextCombo <= 50) {
            return 3;
          }
          if (nextCombo <= 100) {
            return 2;
          }
          if (nextCombo <= 500) {
            return 1;
          }
          return 0.5;
        }

        previewNextCombo() {
          return clamp(this.combo + 1, 1, 999);
        }

        recordAction() {
          this.combo = clamp(this.combo + 1, 1, 999);
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.timer = this.comboWindowFor(this.combo);
          this.pulse = 1;
        }

        update(dt) {
          this.pulse = Math.max(0, this.pulse - dt * 3);
          if (this.game.activeItems.combo || this.game.feverSystem.active || this.game.dragging || this.game.actionLock) {
            return;
          }
          if (this.combo <= 0) {
            return;
          }
          this.timer -= dt;
          if (this.timer <= 0) {
            this.combo = 0;
            this.timer = 0;
          }
        }
      }

class BoardStateService {

  constructor(game) {
    this.game = game;
    // initialize layers and modifiers used by methods
    this.freezeLayer = new Map();
    this.bubbleLayer = new Map();
    this.transformLayer = new Map();
    this.specialChainLayer = new Map();
    this.nodeScaleLayer = new Map();
    this.spawnModifierLayer = new Map();
    this.typeScaleModifiers = new Map();
    this.freezeGroups = new Map();
    this._nextGroupCounter = 1;
    this._nextHandleCounter = 1;
  }

  reset() {
    this.freezeLayer.clear();
    this.bubbleLayer.clear();
    this.transformLayer.clear();
    this.specialChainLayer.clear();
    this.nodeScaleLayer.clear();
    this.spawnModifierLayer.clear();
    this.typeScaleModifiers.clear();
    this.freezeGroups.clear();
    this._nextGroupCounter = 1;
    this._nextHandleCounter = 1;
    this.game.strongestModeCoronationElsaFreezeRevision = (
      this.game.strongestModeCoronationElsaFreezeRevision || 0
    ) + 1;
  }

  getEffectiveRadius(node) {
    const base = node.isBomb ? node.radius : node.baseRadius || node.radius;
    return base * this.getRadiusScale(node);
  }

  isFrozen(node) {
    return !!this.getLastEntry(this.freezeLayer, node.id);
  }

  getFrozenEntry(node) {
    return this.getLastEntry(this.freezeLayer, node.id);
  }

  getFreezeVisualStyle(node) {
    const entries = this.freezeLayer.get(node.id) || [];
    let coronationFreezeCount = 0;
    for (const entry of entries) {
      if (entry.freezeKind === "coronationElsa") {
        coronationFreezeCount += 1;
      }
    }
    if (coronationFreezeCount <= 1) {
      return null;
    }
    return CORONATION_ELSA_FREEZE_STACK_STYLES[Math.min(coronationFreezeCount, 5)] || null;
  }

  isMovingFrozen(node) {
    const entry = this.getFrozenEntry(node);
    return !!entry && entry.motionMode === "moving";
  }

  isFreezeMovementLocked(node) {
    const entry = this.getFrozenEntry(node);
    return !!entry && entry.motionMode !== "moving";
  }

  hasBubble(node) {
    return !!this.getLastEntry(this.bubbleLayer, node.id);
  }

  getBubbleEntry(node) {
    return this.getLastEntry(this.bubbleLayer, node.id);
  }

  getSpecialChainEntry(node) {
    return this.getLastEntry(this.specialChainLayer, node.id);
  }

  applyFreeze(nodeIds, spec = {}) {
    return this.applyFreezeEntries(nodeIds, spec, {
      freezeKind: "generic",
      persist: true,
      motionMode: "locked"
    });
  }

  applyMovingFreeze(nodeIds, spec = {}) {
    return this.applyFreezeEntries(nodeIds, spec, {
      freezeKind: JUDY_NICK_MOVING_FREEZE_KIND,
      persist: false,
      motionMode: "moving"
    });
  }

  applyFreezeEntries(nodeIds, spec = {}, defaults = {}) {
    const groupId = spec.groupId || this.nextGroupId("freeze");
    const freezeKind = spec.freezeKind || defaults.freezeKind || "generic";
    const persist = typeof spec.persist === "boolean" ? spec.persist : defaults.persist !== false;
    const motionMode = spec.motionMode || defaults.motionMode || "locked";
    const members = new Set(this.freezeGroups.get(groupId) || []);
    let changed = false;
    for (const nodeId of nodeIds) {
      const node = this.getNodeById(nodeId);
      if (!node || node.dead || node.removing) {
        continue;
      }
      const entries = this.getLayerEntries(this.freezeLayer, nodeId)
        .filter((entry) => !(entry.sessionId === spec.sessionId && entry.groupId === groupId));
      entries.push({
        ...spec,
        sessionId: spec.sessionId,
        groupId,
        freezeKind,
        persist,
        motionMode
      });
      this.setLayerEntries(this.freezeLayer, nodeId, entries);
      members.add(nodeId);
      changed = true;
    }
    this.freezeGroups.set(groupId, members);
    if (changed) this.game.strongestModeCoronationElsaFreezeRevision += 1;
    return groupId;
  }

  getFrozenGroupNodes(groupId) {
    const ids = Array.from(this.freezeGroups.get(groupId) || []);
    return ids
      .map((nodeId) => this.getNodeById(nodeId))
      .filter((node) => node && !node.dead && !node.removing);
  }

  clearFrozenGroup(groupId) {
    const nodes = this.getFrozenGroupNodes(groupId);
    for (const node of nodes) {
      const entries = this.getLayerEntries(this.freezeLayer, node.id).filter((entry) => entry.groupId !== groupId);
      this.setLayerEntries(this.freezeLayer, node.id, entries);
    }
    this.freezeGroups.delete(groupId);
    if (nodes.length) this.game.strongestModeCoronationElsaFreezeRevision += 1;
    return nodes;
  }

  findFrozenGroupAt(pos) {
    let candidate = null;
    let bestY = Infinity;
    for (const tsum of this.game.tsums) {
      if (tsum.dead || tsum.removing || !this.isFrozen(tsum)) {
        continue;
      }
      if (distance(pos.x, pos.y, tsum.x, tsum.y) <= this.getEffectiveRadius(tsum) && tsum.y < bestY) {
        bestY = tsum.y;
        candidate = tsum;
      }
    }
    return candidate;
  }

  applyBubble(nodeIds, spec) {
    const bubbleIds = [];
    for (const nodeId of nodeIds) {
      const node = this.getNodeById(nodeId);
      if (!node || node.dead || node.removing) {
        continue;
      }
      const bubbleId = spec.bubbleId || this.nextGroupId("bubble");
      const entries = this.getLayerEntries(this.bubbleLayer, nodeId).filter((entry) => !(entry.sessionId === spec.sessionId && entry.bubbleId === bubbleId));
      entries.push({
        ...spec,
        sessionId: spec.sessionId,
        bubbleId,
        radius: spec.radius
      });
      this.setLayerEntries(this.bubbleLayer, nodeId, entries);
      bubbleIds.push(bubbleId);
    }
    return bubbleIds;
  }

  findBubbleAt(pos) {
    let candidate = null;
    let bestY = Infinity;
    for (const tsum of this.game.tsums) {
      if (tsum.dead || tsum.removing || !this.hasBubble(tsum)) {
        continue;
      }
      if (distance(pos.x, pos.y, tsum.x, tsum.y) <= this.getEffectiveRadius(tsum) && tsum.y < bestY) {
        bestY = tsum.y;
        candidate = { node: tsum, entry: this.getBubbleEntry(tsum) };
      }
    }
    return candidate;
  }

  removeBubble(nodeId, bubbleId = null, sessionId = null) {
    const entries = this.getLayerEntries(this.bubbleLayer, nodeId).filter((entry) => {
      if (bubbleId && entry.bubbleId !== bubbleId) {
        return true;
      }
      if (sessionId && entry.sessionId !== sessionId) {
        return true;
      }
      return false;
    });
    this.setLayerEntries(this.bubbleLayer, nodeId, entries);
  }

  hasFreezeKind(node, freezeKind) {
    return this.getLayerEntries(this.freezeLayer, node.id).some((entry) => entry.freezeKind === freezeKind);
  }

  getFrozenEntriesByKind(node, freezeKind) {
    return this.getLayerEntries(this.freezeLayer, node.id).filter((entry) => entry.freezeKind === freezeKind);
  }

  getFrozenNodesByKind(freezeKind, sessionId = null) {
    return this.game.tsums.filter((tsum) => {
      if (tsum.dead || tsum.removing) {
        return false;
      }
      return this.getLayerEntries(this.freezeLayer, tsum.id).some((entry) => (
        entry.freezeKind === freezeKind &&
        (!sessionId || entry.sessionId === sessionId)
      ));
    });
  }

  getJudyNickMovingFrozenNodes(sessionId = null) {
    return this.getFrozenNodesByKind(JUDY_NICK_MOVING_FREEZE_KIND, sessionId);
  }

  getBubbleNodesBySession(sessionId) {
    return this.game.tsums.filter((tsum) => {
      if (tsum.dead || tsum.removing) {
        return false;
      }
      return this.getLayerEntries(this.bubbleLayer, tsum.id).some((entry) => entry.sessionId === sessionId);
    });
  }

  canBombAffectNode(node, bombType = "normal") {
    if (!node || node.dead || node.removing) {
      return false;
    }
    const frozenEntries = this.getLayerEntries(this.freezeLayer, node.id);
    if (frozenEntries.some((entry) => entry.bombImmune && bombType === "normal")) {
      return false;
    }
    return true;
  }

  getFrozenTapInfo(node) {
    if (!node) {
      return null;
    }
    const entry = this.getFrozenEntry(node);
    if (!entry) {
      return null;
    }
    if (entry.freezeKind === "coronationElsa") {
      return this.getCoronationFrozenTapInfo(node);
    }
    if (entry.freezeKind === "snowQueen") {
      return this.getFreezeKindTapInfo("snowQueen");
    }
    if (entry.freezeKind === JUDY_NICK_MOVING_FREEZE_KIND) {
      return this.getJudyNickMovingFreezeTapInfo(entry.sessionId);
    }
    const targets = this.getFrozenGroupNodes(entry.groupId);
    return {
      targets,
      correctionType: entry.correctionType,
      chargeMultiplier: entry.chargeMultiplier,
      scoreMultiplier: entry.scoreMultiplier,
      effectiveClearCountOverride: entry.effectiveClearCountOverride ?? entry.clearCountOverride,
      additionalClearCount: entry.additionalClearCount || 0,
      type: targets[0] ? this.getResolvedType(targets[0]) : null
    };
  }

  getFreezeKindTapInfo(freezeKind, sessionId = null) {
    const targets = this.getFrozenNodesByKind(freezeKind, sessionId);
    const sample = targets[0] ? this.getFrozenEntriesByKind(targets[0], freezeKind).slice(-1)[0] : null;
    return {
      targets,
      correctionType: sample?.correctionType,
      coinCheatRoute: sample?.coinCheatRoute,
      chargeMultiplier: sample?.chargeMultiplier,
      scoreMultiplier: sample?.scoreMultiplier,
      additionalClearCount: sample?.additionalClearCount || 0,
      type: targets[0] ? this.getResolvedType(targets[0]) : null
    };
  }

  getJudyNickMovingFreezeTapInfo(sessionId = null) {
    return this.getFreezeKindTapInfo(JUDY_NICK_MOVING_FREEZE_KIND, sessionId);
  }

  getCoronationFrozenTapInfo(startNode) {
    if (!startNode || !this.hasFreezeKind(startNode, "coronationElsa")) {
      return null;
    }
    const snapshot = buildCoronationElsaPlannerSnapshot(this.game, this.game.selectedSkillLevel);
    const startIndex = getCoronationElsaPlannerNodeIndex(snapshot, startNode.id);
    const evaluation = evaluateCoronationElsaTapComponents(snapshot, snapshot.initialState);
    const component = evaluation.components.find((entry) => entry.componentIndices.includes(startIndex));
    if (!component) {
      return null;
    }
    const liveById = new Map(this.game.tsums.map((node) => [String(node.id), node]));
    const targets = component.targetIndices
      .map((index) => liveById.get(String(snapshot.nodes[index].id)))
      .filter(Boolean);
    let correctionType = null;
    let chargeMultiplier = null;
    const componentNodes = component.componentIndices
      .map((index) => liveById.get(String(snapshot.nodes[index].id)))
      .filter(Boolean);
    for (const node of componentNodes) {
      const entries = this.getFrozenEntriesByKind(node, "coronationElsa");
      for (const freezeEntry of entries) {
        correctionType = correctionType || freezeEntry.correctionType;
        if (chargeMultiplier == null && typeof freezeEntry.chargeMultiplier === "number") {
          chargeMultiplier = freezeEntry.chargeMultiplier;
        }
      }
    }

    const freezeLayerHistogramOfTappedGroup = buildCoronationElsaFreezeLayerHistogram(this, componentNodes);

    return {
      targets,
      correctionType,
      chargeMultiplier,
      additionalClearCount: component.additionalClearCount,
      type: targets[0] ? this.getResolvedType(targets[0]) : null,
      connectedFrozenCount: component.connectedFrozenCount,
      splashNormalCount: component.splashNormalCount,
      freezeLayerBonus: component.freezeLayerBonus,
      targetsCount: component.physicalTargetCount,
      freezeLayerHistogramOfTappedGroup
    };
  }

  transformNodes(nodeIds, spec) {
    for (const nodeId of nodeIds) {
      const node = this.getNodeById(nodeId);
      if (!node || node.dead || node.removing) {
        continue;
      }
      const entries = this.getLayerEntries(this.transformLayer, nodeId).filter((entry) => entry.sessionId !== spec.sessionId);
      entries.push({
        sessionId: spec.sessionId,
        toTypeId: spec.toTypeId,
        kind: spec.kind || "transform"
      });
      this.setLayerEntries(this.transformLayer, nodeId, entries);
    }
  }

  commitTransforms(sessionId) {
    for (const tsum of this.game.tsums) {
      const entries = this.getLayerEntries(this.transformLayer, tsum.id);
      const commitEntry = entries.find((entry) => entry.sessionId === sessionId);
      if (!commitEntry) {
        continue;
      }
      tsum.type = TSUM_TYPES.find((type) => type.id === commitEntry.toTypeId) || tsum.type;
      this.setLayerEntries(this.transformLayer, tsum.id, entries.filter((entry) => entry.sessionId !== sessionId));
    }
  }

  addSpecialChainNodes(nodeIds, spec) {
    for (const nodeId of nodeIds) {
      const node = this.getNodeById(nodeId);
      if (!node || node.dead || node.removing) {
        continue;
      }
      const entries = this.getLayerEntries(this.specialChainLayer, nodeId).filter((entry) => entry.sessionId !== spec.sessionId);
      entries.push({
        sessionId: spec.sessionId,
        kind: spec.kind,
        scoreMultiplier: spec.scoreMultiplier || 1,
        chargeMultiplier: spec.chargeMultiplier || 1,
        correctionType: spec.correctionType || null,
        coinMultiplier: spec.coinMultiplier || 1,
        splashRadius: spec.splashRadius || 0
      });
      this.setLayerEntries(this.specialChainLayer, nodeId, entries);
    }
  }

  setScaleModifier(spec) {
    const handleId = spec.handleId || this.nextHandleId("scale");
    if (spec.nodeIds && spec.nodeIds.length) {
      for (const nodeId of spec.nodeIds) {
        const node = this.getNodeById(nodeId);
        if (!node || node.dead || node.removing) {
          continue;
        }
        const entries = this.getLayerEntries(this.nodeScaleLayer, nodeId).filter((entry) => entry.sessionId !== spec.sessionId);
        entries.push({
          sessionId: spec.sessionId,
          handleId,
          scale: spec.scale,
          radiusScale: spec.radiusScale
        });
        this.setLayerEntries(this.nodeScaleLayer, nodeId, entries);
      }
    }
    if (spec.typeId) {
      this.typeScaleModifiers.set(handleId, {
        sessionId: spec.sessionId,
        typeId: spec.typeId,
        scale: spec.scale,
        radiusScale: spec.radiusScale
      });
    }
    return { id: handleId };
  }

  applyScaleModifiersToSpawn(tsum) {
    for (const modifier of this.typeScaleModifiers.values()) {
      if (modifier.typeId !== tsum.type.id) {
        continue;
      }
      const entries = this.getLayerEntries(this.nodeScaleLayer, tsum.id);
      entries.push({
        sessionId: modifier.sessionId,
        handleId: modifier.handleId || modifier.sessionId,
        scale: modifier.scale,
        radiusScale: modifier.radiusScale
      });
      this.setLayerEntries(this.nodeScaleLayer, tsum.id, entries);
    }
  }

  setSpawnModifier(spec) {
    const handleId = spec.handleId || this.nextHandleId("spawn");
    this.spawnModifierLayer.set(handleId, { ...spec, id: handleId });
    return { id: handleId };
  }

  removeSpawnModifier(handleId) {
    this.spawnModifierLayer.delete(handleId);
  }

  getTypePopulation(typeId) {
    let count = 0;
    for (const tsum of this.game.tsums) {
      if (tsum.dead || tsum.removing) {
        continue;
      }
      if (this.getResolvedType(tsum).id === typeId) {
        count += 1;
      }
    }
    return count;
  }

  chooseSpawnType(types, weights, fallbackType) {
    // Defensive: ensure we have a types array
    if (!types || !types.length) {
      types = TSUM_TYPES || [];
    }
    weights = weights || [];

    let pool = types.map((type, index) => ({ type, weight: weights[index] || 0 }));
    const blockedIds = new Set();
    const modifiers = this.spawnModifierLayer || new Map();
    for (const modifier of modifiers.values()) {
      if (modifier.blockedTypeId) {
        blockedIds.add(modifier.blockedTypeId);
      }
      if (modifier.blockedTypeIds) {
        modifier.blockedTypeIds.forEach((typeId) => blockedIds.add(typeId));
      }
    }
    pool = pool.filter((entry) => !blockedIds.has(entry.type && entry.type.id));
    if (!pool.length) {
      pool = types.map((type, index) => ({ type, weight: weights[index] || 0 }));
    }

    for (const modifier of modifiers.values()) {
      if (modifier.mode === "gastonLoop" && modifier.myTypeId) {
        if (this.getTypePopulation(modifier.myTypeId) < modifier.targetPopulation) {
          return (TSUM_TYPES || []).find((type) => type.id === modifier.myTypeId) || fallbackType;
        }
        const myEntry = pool.find((entry) => (entry.type && entry.type.id) === modifier.myTypeId);
        if (myEntry) {
          myEntry.weight = Math.max(myEntry.weight, modifier.rate);
          const others = pool.filter((entry) => (entry.type && entry.type.id) !== modifier.myTypeId);
          const remain = Math.max(0.01, 1 - myEntry.weight);
          const othersSum = others.reduce((sum, entry) => sum + entry.weight, 0) || 1;
          for (const entry of others) {
            entry.weight = remain * (entry.weight / othersSum);
          }
        }
      }
    }

    const total = pool.reduce((sum, entry) => sum + entry.weight, 0) || 1;
    let roll = Math.random() * total;
    for (const entry of pool) {
      roll -= entry.weight;
      if (roll <= 0) {
        return entry.type;
      }
    }
    return pool.length ? pool[pool.length - 1].type : fallbackType;
  }

  clearBySource(sessionId) {
    const layeredMaps = [this.freezeLayer, this.bubbleLayer, this.transformLayer, this.specialChainLayer, this.nodeScaleLayer];
    for (const layer of layeredMaps) {
      for (const [nodeId, entries] of layer.entries()) {
        this.setLayerEntries(layer, nodeId, entries.filter((entry) => entry.sessionId !== sessionId));
      }
    }
    for (const [groupId, members] of this.freezeGroups.entries()) {
      const retained = Array.from(members).filter((nodeId) => this.getLayerEntries(this.freezeLayer, nodeId).some((entry) => entry.groupId === groupId));
      if (retained.length) {
        this.freezeGroups.set(groupId, new Set(retained));
      } else {
        this.freezeGroups.delete(groupId);
      }
    }
    for (const [handleId, modifier] of this.typeScaleModifiers.entries()) {
      if (modifier.sessionId === sessionId) {
        this.typeScaleModifiers.delete(handleId);
      }
    }
    for (const [handleId, modifier] of this.spawnModifierLayer.entries()) {
      if (modifier.sessionId === sessionId) {
        this.spawnModifierLayer.delete(handleId);
      }
    }
  }

  clearScaleBySource(sessionId) {
    for (const [nodeId, entries] of this.nodeScaleLayer.entries()) {
      this.setLayerEntries(this.nodeScaleLayer, nodeId, entries.filter((entry) => entry.sessionId !== sessionId));
    }
    for (const [handleId, modifier] of this.typeScaleModifiers.entries()) {
      if (modifier.sessionId === sessionId) {
        this.typeScaleModifiers.delete(handleId);
      }
    }
  }

  onNodesCleared(nodes) {
    const clearedIds = new Set(nodes.map((node) => node.id));
    for (const nodeId of clearedIds) {
      this.freezeLayer.delete(nodeId);
      this.bubbleLayer.delete(nodeId);
      this.transformLayer.delete(nodeId);
      this.specialChainLayer.delete(nodeId);
      this.nodeScaleLayer.delete(nodeId);
    }
    for (const [groupId, members] of this.freezeGroups.entries()) {
      const retained = Array.from(members).filter((nodeId) => !clearedIds.has(nodeId));
      if (retained.length) {
        this.freezeGroups.set(groupId, new Set(retained));
      } else {
        this.freezeGroups.delete(groupId);
      }
    }
  }

  getLayerEntries(layer, nodeId) {
    if (!layer) return [];
    const entries = layer.get(nodeId);
    return Array.isArray(entries) ? entries.slice() : [];
  }

  setLayerEntries(layer, nodeId, entries) {
    if (!layer) return;
    if (!entries || !entries.length) {
      layer.delete(nodeId);
    } else {
      layer.set(nodeId, entries.slice());
    }
  }

  getLastEntry(layer, nodeId) {
    const entries = this.getLayerEntries(layer, nodeId);
    return entries.length ? entries[entries.length - 1] : null;
  }

  getNodeById(id) {
    if (!id) return null;
    const byTsum = (this.game.tsums || []).find((t) => t.id === id);
    if (byTsum) return byTsum;
    const byBomb = (this.game.bombs || []).find((b) => b.id === id);
    return byBomb || null;
  }

  nextGroupId(prefix = "g") {
    const id = `${prefix}_${this._nextGroupCounter}`;
    this._nextGroupCounter += 1;
    return id;
  }

  nextHandleId(prefix = "h") {
    const id = `${prefix}_${this._nextHandleCounter}`;
    this._nextHandleCounter += 1;
    return id;
  }

  getRadiusScale(node) {
    let scale = 1;
    if (!node) return scale;
    const entries = this.getLayerEntries(this.nodeScaleLayer, node.id);
    for (const e of entries) {
      if (typeof e.radiusScale === 'number') {
        scale *= e.radiusScale;
      }
    }
    for (const mod of this.typeScaleModifiers.values()) {
      if (mod.typeId === (node.type && node.type.id) && typeof mod.radiusScale === 'number') {
        scale *= mod.radiusScale;
      }
    }
    return scale;
  }

  getVisualScale(node) {
    let scale = 1;
    if (!node) return scale;
    const entries = this.getLayerEntries(this.nodeScaleLayer, node.id);
    for (const e of entries) {
      if (typeof e.scale === 'number') {
        scale *= e.scale;
      }
    }
    for (const mod of this.typeScaleModifiers.values()) {
      if (mod.typeId === (node.type && node.type.id) && typeof mod.scale === 'number') {
        scale *= mod.scale;
      }
    }
    return scale;
  }

  getResolvedType(node) {
    if (!node) return null;
    const transformEntries = this.getLayerEntries(this.transformLayer, node.id);
    if (transformEntries.length) {
      const last = transformEntries[transformEntries.length - 1];
      if (last && last.toTypeId) {
        return TSUM_TYPES.find((t) => t.id === last.toTypeId) || node.type;
      }
    }
    return node.type;
  }
}

class SkillRuntimeManager {
  constructor(game, board) {
    this.game = game;
    this.board = board;
    this.sessions = [];
    this.nextSessionId = 0;
    this.nextVisualSequenceId = 0;
    this.pendingActivation = null;
    this.timingPauses = [];
    this.heldFinalBattleHookInput = null;
  }

  reset() {
    this.pendingActivation = null;
    this.timingPauses = [];
    this.heldFinalBattleHookInput = null;
    for (const session of this.sessions.slice()) {
      this.endSession(session, "replaced", { skipEndPause: true });
    }
    this.nextSessionId = 0;
    this.nextVisualSequenceId = 0;
  }

  createSessionId(handlerId) {
    this.nextSessionId += 1;
    return `${handlerId}_${this.nextSessionId}`;
  }

  createVisualSequenceId() {
    this.nextVisualSequenceId += 1;
    return this.nextVisualSequenceId;
  }

  createContext(handler, level, existingSession = null, activationData = null) {
    let createdSession = existingSession;
    return {
      level,
      activationData,
      game: this.game,
      board: this.board,
      clear: this.game.clearPipeline,
      runtime: this,
      rng: { float: Math.random, int: randInt },
      createSession: (spec = {}) => {
        createdSession = {
          id: spec.id || this.createSessionId(handler.id),
          handlerId: handler.id,
          level,
          remainingMs: spec.remainingMs ?? 0,
          cleanupOnEnd: spec.cleanupOnEnd !== false,
          data: spec.data || {},
          schedules: [],
          ...spec
        };
        return createdSession;
      },
      applyFreeze: (nodeIds, spec) => this.board.applyFreeze(nodeIds, spec),
      clearFrozenGroup: (groupId) => this.board.clearFrozenGroup(groupId),
      applyBubble: (nodeIds, spec) => this.board.applyBubble(nodeIds, spec),
      burstBubble: (nodeId, spec = {}) => {
        this.board.removeBubble(nodeId, spec.bubbleId || null, spec.sessionId || null);
      },
      transformNodes: (nodeIds, spec) => this.board.transformNodes(nodeIds, spec),
      setSpawnModifier: (spec) => this.board.setSpawnModifier(spec),
      removeSpawnModifier: (handleId) => this.board.removeSpawnModifier(handleId),
      addSpecialChainNodes: (nodeIds, spec) => this.board.addSpecialChainNodes(nodeIds, spec),
      setScaleModifier: (spec) => this.board.setScaleModifier(spec),
      clearScaleBySource: (sessionId) => this.board.clearScaleBySource(sessionId),
      clearBySource: (sessionId) => this.board.clearBySource(sessionId),
      schedule: (intervalMs, cb) => {
        if (!createdSession) {
          return null;
        }
        const handle = { id: this.board.nextHandleId("timer"), intervalMs, remainingMs: intervalMs, cb };
        createdSession.schedules.push(handle);
        return handle;
      }
    };
  }

  activate(skillId, level, activationData = null) {
    const handler = SkillRegistry[skillId];
    if (
      !handler
      || this.pendingActivation
      || this.isInputLocked()
      || (skillId === FINAL_BATTLE_HOOK_TYPE_ID && this.isFinalBattleHookActive())
    ) {
      return false;
    }
    const presentation = SKILL_TIMING_TABLE[skillId]?.presentation;
    if (this.game?.skillVisualsEnabled !== false && presentation && presentation.durationMs > 0) {
      const currentJudyNickMode = skillId === "judyNick"
        ? this.getSessionsByHandlerId("judyNick")[0]?.data?.currentMode || null
        : null;
      const presentationData = skillId === "judyNick"
        ? {
            ...(activationData || {}),
            judyNickMode: resolveJudyNickActivationMode(currentJudyNickMode, activationData?.judyNickMode),
            judyNickExistingMode: currentJudyNickMode
          }
        : activationData;
      this.pendingActivation = {
        skillId,
        level,
        activationData,
        presentationData,
        sequenceId: this.createVisualSequenceId(),
        remainingMs: presentation.durationMs,
        durationMs: presentation.durationMs,
        pauseClock: presentation.pauseClock === true,
        pausePhysics: presentation.pausePhysics === true
      };
      return true;
    }
    return this.activateNow(skillId, level, activationData);
  }

  activateNow(skillId, level, activationData = null) {
    const handler = SkillRegistry[skillId];
    if (!handler || (skillId === "autoChain" && (level !== 6 || getAutoChainSession(this.game))) || (skillId === FINAL_BATTLE_HOOK_TYPE_ID && this.isFinalBattleHookActive())) {
      return false;
    }
    this.game.moveActiveClearAsideForSkill?.(skillId);
    const ctx = this.createContext(handler, level, null, activationData);
    const session = handler.onActivate(ctx);
    if (!session) {
      return false;
    }
    if (!this.sessions.some((entry) => entry.id === session.id)) {
      this.sessions.push(session);
    }
    if (
      skillId === FINAL_BATTLE_HOOK_TYPE_ID
      && this.heldFinalBattleHookInput?.activationSequenceId != null
    ) {
      this.heldFinalBattleHookInput.sessionId = session.id;
      this.heldFinalBattleHookInput.activationSequenceId = null;
    }
    return true;
  }

  getPresentationState() {
    return this.pendingActivation ? { ...this.pendingActivation } : null;
  }

  getVisualTimingState() {
    const pause = this.timingPauses[this.timingPauses.length - 1];
    return pause ? { ...pause } : null;
  }

  getActiveVisualState() {
    const session = this.sessions
      .slice()
      .reverse()
      .find((entry) => isSkillActiveVisualSupported(entry?.handlerId));
    if (!session) {
      return null;
    }
    const data = session.data || {};
    return {
      sessionId: session.id,
      skillId: session.handlerId,
      remainingMs: session.remainingMs,
      mode: session.handlerId === "judyNick" ? (data.currentMode === "nick" ? "nick" : "judy") : null,
      remainingShots: session.handlerId === "captainLightyear"
        ? Math.max(0, Math.floor(Number(data.remainingShots) || 0))
        : null,
      phase: session.handlerId === "gaston"
        ? (data.loopActive ? "active" : "initialClear")
        : (typeof data.phase === "string" ? data.phase : "active")
    };
  }

  isPresentationActive() {
    return !!this.pendingActivation;
  }

  isInputLocked() {
    if (getAutoChainSession(this.game)?.data.phase === "finish") return true;
    return !!this.pendingActivation || this.timingPauses.length > 0;
  }

  isFinalBattleHookActive() {
    return this.pendingActivation?.skillId === FINAL_BATTLE_HOOK_TYPE_ID
      || this.getSessionsByHandlerId(FINAL_BATTLE_HOOK_TYPE_ID).length > 0;
  }

  captureHeldFinalBattleHookInput(pos, pointerId) {
    if (!pos || pointerId == null) return false;
    const pendingActivation = this.pendingActivation;
    const activeSession = this.getSessionsByHandlerId(FINAL_BATTLE_HOOK_TYPE_ID).at(-1);
    const isHookPresentation = pendingActivation?.skillId === FINAL_BATTLE_HOOK_TYPE_ID;
    const isHookTimingPause = this.timingPauses.some((pause) => pause.skillId === FINAL_BATTLE_HOOK_TYPE_ID);
    const isHookClearPresentation = this.game?.pendingClear?.visual?.skillId === FINAL_BATTLE_HOOK_TYPE_ID;
    if (!isHookPresentation && !(activeSession && (isHookTimingPause || isHookClearPresentation))) {
      return false;
    }
    this.heldFinalBattleHookInput = {
      pointerId,
      pos: { x: pos.x, y: pos.y },
      activationSequenceId: isHookPresentation ? pendingActivation.sequenceId : null,
      sessionId: activeSession?.id || null
    };
    return true;
  }

  releaseHeldFinalBattleHookInput(pointerId) {
    if (this.heldFinalBattleHookInput?.pointerId === pointerId) {
      this.heldFinalBattleHookInput = null;
    }
  }

  clearHeldFinalBattleHookInput() {
    this.heldFinalBattleHookInput = null;
  }

  resumeHeldFinalBattleHookInput() {
    const held = this.heldFinalBattleHookInput;
    if (!held) return false;
    if (this.game?.manualDragPointerId !== held.pointerId) {
      this.heldFinalBattleHookInput = null;
      return false;
    }
    if (
      this.game?.state !== 'playing'
      || this.game?.paused
      || this.game?.timeUp
      || this.game?.actionLock
      || this.game?.pendingClear
      || this.isInputLocked()
    ) {
      return false;
    }
    const session = this.getSessionsByHandlerId(FINAL_BATTLE_HOOK_TYPE_ID)
      .find((entry) => entry.id === held.sessionId);
    this.heldFinalBattleHookInput = null;
    if (!session) return false;
    const started = this.game.inputRouter?.handleChainStart(held.pos) === true;
    if (started) {
      this.game.noteAction?.();
    }
    return started;
  }

  getTimingPauseState() {
    const phases = this.pendingActivation
      ? [this.pendingActivation, ...this.timingPauses]
      : this.timingPauses;
    return {
      pauseClock: phases.some((phase) => phase.pauseClock === true),
      pausePhysics: phases.some((phase) => phase.pausePhysics === true)
    };
  }

  startTimingPause(spec, metadata = {}) {
    if (!spec || !(spec.durationMs > 0)) {
      return null;
    }
    if (metadata.skillId && this.game?.skillVisualsEnabled === false) {
      if (typeof metadata.onComplete === "function") {
        metadata.onComplete();
      }
      return null;
    }
    const pause = {
      ...metadata,
      sequenceId: metadata.sequenceId ?? this.createVisualSequenceId(),
      remainingMs: spec.durationMs,
      durationMs: spec.durationMs,
      pauseClock: spec.pauseClock === true,
      pausePhysics: spec.pausePhysics === true
    };
    this.timingPauses.push(pause);
    return pause;
  }

  skipSkillVisualTiming() {
    const activation = this.pendingActivation;
    this.pendingActivation = null;
    const pauses = this.timingPauses.splice(0);
    if (activation) {
      this.activateNow(activation.skillId, activation.level, activation.activationData);
    }
    for (const pause of pauses) {
      if (typeof pause.onComplete === "function") {
        pause.onComplete();
      }
    }
  }

  updateRaw(dtMs) {
    const rawDtMs = Math.max(0, Number(dtMs) || 0);
    if (this.pendingActivation) {
      this.pendingActivation.remainingMs -= rawDtMs;
      if (this.pendingActivation.remainingMs <= 0) {
        const activation = this.pendingActivation;
        this.pendingActivation = null;
        this.activateNow(activation.skillId, activation.level, activation.activationData);
      }
    }
    for (const pause of this.timingPauses) {
      pause.remainingMs -= rawDtMs;
    }
    const completedPauses = this.timingPauses.filter((pause) => pause.remainingMs <= 0);
    this.timingPauses = this.timingPauses.filter((pause) => pause.remainingMs > 0);
    for (const pause of completedPauses) {
      if (typeof pause.onComplete === "function") {
        pause.onComplete();
      }
    }
  }

  getSessionsByHandlerId(handlerId) {
    return this.sessions.filter((session) => session.handlerId === handlerId);
  }

  endSession(session, reason = "timeout", { skipEndPause = false } = {}) {
    if (!session || session._ending || !this.sessions.some((entry) => entry.id === session.id)) {
      return;
    }
    if (reason === 'timeout' && session.handlerId === 'evolutionTsum' &&
        (this.game.dragging || this.game.pendingClear || this.game.pendingChainClearQueue?.length || session.data.queue.length || session.data.event)) {
      session.data.expired = true;
      session.remainingMs = 0;
      return;
    }
    const handler = SkillRegistry[session.handlerId];
    session._ending = true;
    if (handler && handler.onEnd) {
      handler.onEnd(this.createContext(handler, session.level, session), session, reason);
    }
    if (this.heldFinalBattleHookInput?.sessionId === session.id) {
      this.heldFinalBattleHookInput = null;
    }
    if (session.cleanupOnEnd !== false && handler && handler.cleanupBySession) {
      handler.cleanupBySession(this.createContext(handler, session.level, session), session.id);
    }
    this.sessions = this.sessions.filter((entry) => entry.id !== session.id);
    if (!skipEndPause && reason === "timeout") {
      this.startTimingPause(SKILL_TIMING_TABLE[session.handlerId]?.endPause, {
        kind: "skillEnd",
        skillId: session.handlerId
      });
    }
  }

  update(dtMs) {
    for (const session of this.sessions.slice()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler) {
        continue;
      }
      if (handler.onTick) {
        handler.onTick(this.createContext(handler, session.level, session), session, dtMs);
      }
      for (const timer of session.schedules || []) {
        timer.remainingMs -= dtMs;
        while (timer.remainingMs <= 0) {
          timer.remainingMs += timer.intervalMs;
          timer.cb(this.createContext(handler, session.level, session), session);
        }
      }
      if (Number.isFinite(session.remainingMs)) {
        session.remainingMs -= dtMs;
        if (session.remainingMs <= 0) {
          this.endSession(session, "timeout");
        }
      }
    }
  }

  dispatchTap(pos) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onTap) {
        continue;
      }
      const handled = handler.onTap(this.createContext(handler, session.level, session), session, pos);
      if (handled) {
        return true;
      }
    }
    return false;
  }

  dispatchChainStart(pos) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onChainStart) {
        continue;
      }
      if (handler.onChainStart(this.createContext(handler, session.level, session), session, pos)) {
        return true;
      }
    }
    return false;
  }

  dispatchDrag(pos) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onDrag) {
        continue;
      }
      if (handler.onDrag(this.createContext(handler, session.level, session), session, pos)) {
        return true;
      }
    }
    return false;
  }

  dispatchStrongestModeChain(chain) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onStrongestModeChain) {
        continue;
      }
      if (handler.onStrongestModeChain(
        this.createContext(handler, session.level, session),
        session,
        chain
      )) {
        return true;
      }
    }
    return false;
  }

  dispatchPointerUp(pos) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onPointerUp) {
        continue;
      }
      if (handler.onPointerUp(this.createContext(handler, session.level, session), session, pos)) {
        return true;
      }
    }
    return false;
  }

  dispatchChainCommit(chain) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onChainCommit) {
        continue;
      }
      if (handler.onChainCommit(this.createContext(handler, session.level, session), session, chain)) {
        return true;
      }
    }
    return false;
  }

  augmentClear(request) {
    let nextRequest = request;
    for (const session of this.sessions.slice()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onAugmentClear) {
        continue;
      }
      nextRequest = handler.onAugmentClear(this.createContext(handler, session.level, session), session, nextRequest) || nextRequest;
    }
    return nextRequest;
  }

  dispatchSpawn(node) {
    let result = null;
    for (const session of this.sessions.slice()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onSpawn) {
        continue;
      }
      const nextResult = handler.onSpawn(this.createContext(handler, session.level, session), session, node);
      if (nextResult) {
        result = nextResult;
      }
    }
    return result;
  }
}

class ClearPipeline {
  constructor(game, board, runtime) {
    this.game = game;
    this.board = board;
    this.runtime = runtime;
  }

  markChainTargetsOccupied(targets) {
    targets.forEach((target) => {
      target.clearOccupying = true;
      target.clearOccupyX = target.x;
      target.clearOccupyY = target.y;
      target.inChain = true;
      target.vx = 0;
      target.vy = 0;
    });
  }

  prepareCoinFlightPlan(info) {
    if (!info || !Array.isArray(info.targets)) {
      return null;
    }
    const resolvedClearCount = Math.max(0, Math.floor(calculateEffectiveClearCount(info)));
    const coinClearCount = info.meta?.dopa ? resolvedClearCount : Math.min(317, resolvedClearCount);
    const calculation = this.game.getCoinCalculationContext(
      this.game.myTsum.id,
      info.correctionType,
      info
    );
    const previousEmitted = info.coinFlightEmittedTargetIds instanceof Set
      ? info.coinFlightEmittedTargetIds
      : new Set();
    info.coinFlightPlan = buildCoinFlightAwardPlan({
      coinTable: calculation.table,
      ...info,
      effectiveClearCountOverride: coinClearCount
    });
    info.coinFlightEmittedTargetIds = previousEmitted;
    info.coinFlightSyntheticEmitted = !!info.coinFlightSyntheticEmitted;
    return info.coinFlightPlan;
  }

  emitCoinFlightsForDisappearedTargets(info, { includeAll = false } = {}) {
    if (!info?.coinFlightPlan) {
      this.prepareCoinFlightPlan(info);
    }
    const awards = new Map((info.coinFlightPlan?.targetAwards || [])
      .map((award) => [award.targetId, award.count]));
    const emitted = info.coinFlightEmittedTargetIds instanceof Set
      ? info.coinFlightEmittedTargetIds
      : (info.coinFlightEmittedTargetIds = new Set());
    for (const target of info.targets || []) {
      if (!target || emitted.has(target.id) || (!includeAll && !target.dead)) {
        continue;
      }
      emitted.add(target.id);
      const count = awards.get(target.id) || 0;
      if (count > 0) {
        this.game.enqueueCoinFlights(target.x, target.y, count);
      }
    }
  }

  emitSyntheticCoinFlights(info, x, y) {
    if (!info?.coinFlightPlan || info.coinFlightSyntheticEmitted) {
      return;
    }
    info.coinFlightSyntheticEmitted = true;
    const count = info.coinFlightPlan.syntheticCoins || 0;
    if (count > 0) {
      this.game.enqueueCoinFlights(x, y, count);
    }
  }

  prepareSequentialChainClear(prepared) {
    const interval = this.game.feverSystem.active ? 0.08 : 0.15;
    this.markChainTargetsOccupied(prepared.targets);
    const sequentialPrimaryTargets = Array.isArray(prepared.sequentialPrimaryTargets) && prepared.sequentialPrimaryTargets.length
      ? prepared.sequentialPrimaryTargets
      : prepared.targets;
    const sequentialSplashGroupsByTrigger = new Map();
    const splashSeen = new Set();
    const rawGroups = Array.isArray(prepared.sequentialSplashGroups) ? prepared.sequentialSplashGroups : [];
    for (const group of rawGroups) {
      if (!group || !group.triggerId || !Array.isArray(group.targets)) {
        continue;
      }
      const uniqueGroupTargets = [];
      for (const target of group.targets) {
        if (!target || target.dead || target.removing || splashSeen.has(target.id)) {
          continue;
        }
        splashSeen.add(target.id);
        uniqueGroupTargets.push(target);
      }
      if (uniqueGroupTargets.length) {
        sequentialSplashGroupsByTrigger.set(group.triggerId, uniqueGroupTargets);
      }
    }
    this.game.pendingClear = {
      ...prepared,
      applyLargeTsumCorrection: true,
      chainLength: prepared.targets.length,
      sequentialChain: true,
      chainStepInterval: interval / (prepared.chainSpeedMultiplier || 1),
      chainRemoveElapsed: 0,
      nextRemoveIndex: 0,
      largeTsumCompletedSteps: new Map(),
      largeTsumStartedSteps: new Map(),
      sequentialPrimaryTargets,
      sequentialSplashGroupsByTrigger
    };
    if (this.game.sequentialSplashClearDebug && prepared.source === "chain") {
      const groupSizes = Array.from(sequentialSplashGroupsByTrigger.values()).map((targets) => targets.length);
      console.log("[SEQUENTIAL SPLASH DEBUG] prepareSequentialChainClear", {
        primaryCount: sequentialPrimaryTargets.length,
        targetsCount: prepared.targets.length,
        groupCount: sequentialSplashGroupsByTrigger.size,
        groupSizes
      });
    }
    this.startNextSequentialChainTarget(this.game.pendingClear);
  }

  enqueueSequentialChainClear(prepared) {
    this.markChainTargetsOccupied(prepared.targets);
    this.game.pendingChainClearQueue.push({
      ...prepared,
      chainLength: prepared.targets.length
    });
  }

  startNextSequentialChainTarget(info) {
    const primaryTargets = Array.isArray(info.sequentialPrimaryTargets) && info.sequentialPrimaryTargets.length
      ? info.sequentialPrimaryTargets
      : info.targets;
    while (info.nextRemoveIndex < primaryTargets.length) {
      const target = primaryTargets[info.nextRemoveIndex];
      if (!target || target.dead || target.removing) {
        info.nextRemoveIndex += 1;
        continue;
      }
      if (target.isLarge) {
        if (!(info.largeTsumCompletedSteps instanceof Map)) {
          info.largeTsumCompletedSteps = new Map();
        }
        if (!(info.largeTsumStartedSteps instanceof Map)) {
          info.largeTsumStartedSteps = new Map();
        }
        const started = info.largeTsumStartedSteps.get(target.id) || 0;
        if (started > 0) {
          info.largeTsumCompletedSteps.set(
            target.id,
            Math.min(LARGE_TSUM_CLEAR_WEIGHT - 1, started)
          );
        }
        const nextStage = Math.min(
          LARGE_TSUM_CLEAR_WEIGHT,
          started + 1
        );
        info.largeTsumStartedSteps.set(target.id, nextStage);
        target.largeClearProgress = nextStage;
        target.bounce = 1;
        if (nextStage < LARGE_TSUM_CLEAR_WEIGHT) {
          this.game.spawnPopParticles(target.x, target.y, this.board.getResolvedType(target).color);
          return true;
        }
      }
      info.nextRemoveIndex += 1;
      target.beginRemove();
      const splashTargets = info.sequentialSplashGroupsByTrigger?.get(target.id) || [];
      if (this.game.sequentialSplashClearDebug) {
        console.log("[SEQUENTIAL SPLASH DEBUG] startNextSequentialChainTarget", {
          triggerId: target.id,
          splashCount: splashTargets.length
        });
      }
      for (const splashTarget of splashTargets) {
        if (!splashTarget || splashTarget.dead || splashTarget.removing) {
          continue;
        }
        splashTarget.beginRemove();
      }
      return true;
    }
    return false;
  }

  updateSequentialChainClear(info, dt) {
    this.updatePendingBombClears(info, dt);
    if (!info || !info.sequentialChain) {
      return false;
    }
    const chainComplete = () => info.targets.every((target) => !target || target.dead);
    if (info.largeTsumStartedSteps instanceof Map && info.largeTsumCompletedSteps instanceof Map) {
      for (const [targetId, started] of info.largeTsumStartedSteps) {
        if (started < LARGE_TSUM_CLEAR_WEIGHT) {
          continue;
        }
        const target = info.targets.find((entry) => entry?.id === targetId);
        if (target?.dead) {
          info.largeTsumCompletedSteps.set(targetId, LARGE_TSUM_CLEAR_WEIGHT);
        }
      }
    }
    const primaryTargets = Array.isArray(info.sequentialPrimaryTargets) && info.sequentialPrimaryTargets.length
      ? info.sequentialPrimaryTargets
      : info.targets;
    if (!info.bombCancelled && info.nextRemoveIndex < primaryTargets.length) {
      info.chainRemoveElapsed += dt;
      while (info.chainRemoveElapsed >= info.chainStepInterval && info.nextRemoveIndex < primaryTargets.length) {
        info.chainRemoveElapsed -= info.chainStepInterval;
        this.startNextSequentialChainTarget(info);
      }
    }
    if (!info.pendingBombClears?.length && chainComplete()) {
      this.finalize(info);
    }
    return true;
  }

  updatePendingBombClears(info, dt) {
    if (!info?.pendingBombClears?.length) return;
    const pending = info.pendingBombClears;
    info.pendingBombClears = [];
    for (const clear of pending) {
      clear.timer -= dt;
      const complete = clear.targets.every((target) => !target || target.dead || !this.game.tsums.includes(target));
      if (clear.timer <= 0 && (complete || clear.timer <= -0.35)) {
        this.finalize(clear, { preserveActiveClear: true });
      } else {
        info.pendingBombClears.push(clear);
      }
    }
  }

  cancelSequentialChainWithBomb(extraClearCount = 0, options = {}) {
    const info = this.game.pendingClear;
    if (!info || info.source !== "chain" || !info.sequentialChain) {
      return [];
    }
    const seen = new Set();
    const remaining = [];
    const collectTargets = (targets = []) => {
      const collected = [];
      for (const target of targets) {
        if (!target || target.dead || seen.has(target.id)) {
          continue;
        }
        seen.add(target.id);
        remaining.push(target);
        collected.push(target);
      }
      return collected;
    };
    collectTargets(info.targets);
    if (info.sequentialSplashGroupsByTrigger) {
      for (const splashTargets of info.sequentialSplashGroupsByTrigger.values()) {
        collectTargets(splashTargets);
      }
    }
    const queuedClears = this.game.pendingChainClearQueue.splice(0);
    info.additionalClearCount = Math.max(0, info.additionalClearCount || 0)
      + Math.max(0, extraClearCount || 0);
    if (options.coingainBombCount) {
      info.coingainBombCount = Math.max(0, options.coingainBombCount || 0);
    }
    info.bombCancelledTargets = remaining.slice();
    info.applyLargeTsumCorrection = true;
    for (const target of remaining) {
      target.clearOccupying = true;
      target.inChain = true;
      if (!target.removing) {
        target.beginRemove();
      }
    }
    const primaryTargets = Array.isArray(info.sequentialPrimaryTargets) && info.sequentialPrimaryTargets.length
      ? info.sequentialPrimaryTargets
      : info.targets;
    info.nextRemoveIndex = primaryTargets.length;
    info.chainRemoveElapsed = 0;
    info.bombCancelled = true;
    for (const queuedInfo of queuedClears) {
      const originalQueuedTargetCount = Array.isArray(queuedInfo.targets) ? queuedInfo.targets.length : 0;
      const queuedTargets = collectTargets(queuedInfo.targets);
      for (const target of queuedTargets) {
        target.clearOccupying = true;
        target.inChain = true;
        if (!target.removing) {
          target.beginRemove();
        }
      }
      if (!queuedTargets.length) {
        continue;
      }
      const queuedFinalizeInfo = {
        ...queuedInfo,
        targets: queuedTargets,
        chainLength: queuedTargets.length,
        applyLargeTsumCorrection: true,
        largeTsumCompletedSteps: new Map()
      };
      if (queuedTargets.length !== originalQueuedTargetCount) {
        delete queuedFinalizeInfo.effectiveClearCountOverride;
        delete queuedFinalizeInfo.clearCountOverride;
      }
      this.finalize(queuedFinalizeInfo, { preserveActiveClear: true });
    }
    return remaining;
  }

  buildPreparedClear(spec) {
    const request = {
      scoreMultiplier: 1,
      coinMultiplier: 1,
      chargeMultiplier: 1,
      allowBomb: spec.allowBomb !== false,
      timer: spec.timer ?? (spec.source === "chain" ? 0.18 : 0.16),
      ...spec
    };
    if (request.visual && !(request.visual.durationMs > 0)) {
      request.visual = {
        ...request.visual,
        durationMs: request.timer * 1000
      };
    }
    request.targets = this.uniqueTargets(request.targets || []);
    if (!request.targets.length && request.allowEmptyEvent !== true) {
      return null;
    }
    let prepared = this.expandBubbleTargets(request);
    prepared = this.runtime.augmentClear(prepared);
    if (getLaserWeaveSession(this.game)) prepared.allowBomb = false;
    if (getAutoChainSession(this.game)) {
      prepared.allowBomb = false;
      prepared.chargeMultiplier = 0.1;
      prepared.clearMode = "simultaneous";
    }
    prepared.targets = this.uniqueTargets(prepared.targets || []);
    if (!prepared.targets.length && prepared.allowEmptyEvent !== true) {
      return null;
    }
    return prepared;
  }

  uniqueTargets(targets) {
    const seen = new Set();
    const result = [];
    for (const target of targets) {
      if (!target || target.dead || target.removing || target.isBomb || seen.has(target.id)) {
        continue;
      }
      seen.add(target.id);
      result.push(target);
    }
    return result;
  }

  expandBubbleTargets(request) {
    const expanded = request.targets.slice();
    const seen = new Set(expanded.map((target) => target.id));
    const queue = request.targets.filter((target) => this.board.hasBubble(target));
    let bubbleBurst = false;
    let primaryBubbleEntry = null;
    while (queue.length) {
      const target = queue.shift();
      const bubbleEntry = this.board.getBubbleEntry(target);
      if (!bubbleEntry) {
        continue;
      }
      bubbleBurst = true;
      if (!primaryBubbleEntry) {
        primaryBubbleEntry = bubbleEntry;
      }
      this.board.removeBubble(target.id, bubbleEntry.bubbleId, bubbleEntry.sessionId);
      for (const tsum of this.game.tsums) {
        if (tsum.dead || tsum.removing || seen.has(tsum.id)) {
          continue;
        }
        if (distance(target.x, target.y, tsum.x, tsum.y) <= bubbleEntry.radius) {
          seen.add(tsum.id);
          expanded.push(tsum);
          if (this.board.hasBubble(tsum)) {
            queue.push(tsum);
          }
        }
      }
    }
    request.targets = expanded;
    if (bubbleBurst) {
      request.allowBomb = false;
      if (!request.correctionType && primaryBubbleEntry?.correctionType) {
        request.correctionType = primaryBubbleEntry.correctionType;
      }
      request.coinCheatRoute = request.coinCheatRoute || primaryBubbleEntry?.coinCheatRoute;
      if (typeof request.chargeMultiplier !== "number" && typeof primaryBubbleEntry?.chargeMultiplier === "number") {
        request.chargeMultiplier = primaryBubbleEntry.chargeMultiplier;
      }
      if (typeof request.scoreMultiplier !== "number" && typeof primaryBubbleEntry?.scoreMultiplier === "number") {
        request.scoreMultiplier = primaryBubbleEntry.scoreMultiplier;
      }
    }
    return request;
  }

  beginClear(spec) {
    const prepared = this.buildPreparedClear(spec);
    if (!prepared) {
      return false;
    }
    this.prepareCoinFlightPlan(prepared);
    if (prepared.source !== "chain") {
      this.game.excludeDeferredClearTargets?.(prepared.targets);
    }

    if (prepared.clearMode === "simultaneous") {
      prepared.applyLargeTsumCorrection = prepared.applyLargeTsumCorrection !== false;
      for (const target of prepared.targets) target.beginRemove();
      // Reuse awards/refill without replacing an unrelated pre-skill clear or
      // introducing a frame of input locking for this instant clear.
      this.finalize(prepared, { preserveActiveClear: true });
      this.game.refreshRenderBodies?.();
      return true;
    }

    if (prepared.source === "chain") {
      if (this.game.pendingClear?.sequentialChain) {
        this.enqueueSequentialChainClear(prepared);
        this.game.actionLock = true;
        return true;
      }
      this.game.actionLock = true;
      this.prepareSequentialChainClear(prepared);
      return true;
    }
    prepared.applyLargeTsumCorrection = prepared.applyLargeTsumCorrection !== false;
    this.game.actionLock = true;
    prepared.targets.forEach((target) => target.beginRemove());
    if (prepared.source === "bomb" && this.game.pendingClear) {
      (this.game.pendingClear.pendingBombClears ||= []).push({
        ...prepared,
        chainLength: prepared.targets.length
      });
      return true;
    }
    this.game.pendingClear = {
      ...prepared,
      chainLength: prepared.targets.length
    };
    return true;
  }

  finalize(info, options = {}) {
    const preserveActiveClear = !!options.preserveActiveClear;
    info.targets.forEach((tsum) => {
      if (!tsum) {
        return;
      }
      tsum.clearOccupying = false;
      tsum.clearOccupyX = null;
      tsum.clearOccupyY = null;
      tsum.inChain = false;
      if (tsum.dead) {
        tsum.removing = false;
      }
    });
    const removedIds = new Set(info.targets.map((tsum) => tsum.id));
    const physicalTsumCount = info.targets.length;
    const resolvedClearCount = calculateEffectiveClearCount(info);
    const clearedTypeCandidates = [];
    const seenClearedTypeIds = new Set();
    for (const target of info.targets) {
      const resolvedType = this.board.getResolvedType(target);
      if (resolvedType && !seenClearedTypeIds.has(resolvedType.id)) {
        seenClearedTypeIds.add(resolvedType.id);
        clearedTypeCandidates.push(resolvedType);
      }
    }
    const clearCenter = info.targets.length
      ? info.targets.reduce((acc, tsum) => {
        acc.x += tsum.x;
        acc.y += tsum.y;
        return acc;
      }, { x: 0, y: 0 })
      : { x: info.x || WIDTH * 0.5, y: info.y || FIELD_CENTER_Y };
    const clearDisplayX = info.targets.length ? clearCenter.x / info.targets.length : (info.x || WIDTH * 0.5);
    const clearDisplayY = info.targets.length ? clearCenter.y / info.targets.length : (info.y || FIELD_CENTER_Y);

    // Recalculate from the final clear state while retaining targets whose
    // coins were already emitted during a sequential clear.
    this.prepareCoinFlightPlan(info);
    this.emitCoinFlightsForDisappearedTargets(info, { includeAll: true });
    this.emitSyntheticCoinFlights(info, clearDisplayX, clearDisplayY);

    info.targets.forEach((tsum) => {
      if (!info.meta?.laserWeave && !info.meta?.autoChain) {
        this.game.spawnPopParticles(tsum.x, tsum.y, this.board.getResolvedType(tsum).color);
      }
    });
    this.queueMyTsumSkillChargeFlights(info, { includeUndead: true });

    this.board.onNodesCleared(info.targets);
    this.game.tsums = this.game.tsums.filter((tsum) => !removedIds.has(tsum.id));
    if (info.coronationElsaIceTapDebug) {
      const remainingFrozen = [];
      for (const [nodeId, entries] of this.board.freezeLayer.entries()) {
        const freezeLayer = entries.filter((entry) => entry.freezeKind === "coronationElsa").length;
        if (!freezeLayer) {
          continue;
        }
        const node = this.board.getNodeById(nodeId);
        remainingFrozen.push({
          id: nodeId,
          x: node ? node.x : null,
          y: node ? node.y : null,
          freezeLayer,
          dead: !!node?.dead,
          removing: !!node?.removing
        });
      }
      console.log("[CORONATION ELSA TEMP DEBUG] ice tap after clear", {
        remainingCoronationFrozenCount: remainingFrozen.length,
        remainingFrozen
      });
      if (this.game?.strongestModeEnabled && this.game?.myTsum?.id === "coronationElsa") {
        this.game.strongestModeCoronationElsaPendingExtraFreezeTap = remainingFrozen.length > 0;
      }
    }
    this.game.totalCleared += resolvedClearCount;
    this.game.feverSystem.addClears(resolvedClearCount);

    let score = 0;
    let awardedRawCoins = 0;
    const useChainScore = info.scoreMode === "chain" || (info.scoreMode !== "mixed" && info.source === "chain");
    if (useChainScore) {
      const baseType = info.type || this.board.getResolvedType(info.targets[0]);
      score = this.game.calculateChainScore(baseType.score, resolvedClearCount);
      this.game.comboSystem.recordAction();
      score = Math.round(score * (info.scoreMultiplier || 1));
      this.game.addScore(score);
      this.game.addFloatingText(info.x, info.y - 20, `+${formatNumber(score)}`, "#ffffff", 14, 1.05);
      const chainCoins = this.game.getCoinsByClearCount(
        resolvedClearCount,
        this.game.myTsum.id,
        info.correctionType,
        info
      );
      this.game.addCoinBonus(chainCoins, { displayImmediately: false });
      awardedRawCoins = chainCoins;
    } else {
      score = this.game.calculateMixedClearScore(resolvedClearCount, info.targets);
      if (info.skillBonus) {
        score += info.skillBonus;
      }
      this.game.comboSystem.recordAction();
      score = Math.round(score * (info.scoreMultiplier || 1));
      this.game.addScore(score);
      this.game.addFloatingText(info.x, info.y - 18, `+${formatNumber(score)}`, "#ffffff", 12, info.meta?.laserWeave ? 0.5 : 0.98);
      const skillCoins = this.game.getCoinsByClearCount(
        resolvedClearCount,
        this.game.myTsum.id,
        info.correctionType,
        info
      );
      this.game.addCoinBonus(skillCoins, { displayImmediately: false });
      awardedRawCoins = skillCoins;
    }
    if (!info.meta?.laserWeave) this.game.gameFeel?.emit('combo', {
      combo: this.game.comboSystem.combo,
      x: clearDisplayX,
      y: clearDisplayY
    });
    if (info.coronationElsaIceTapDebug) {
      this.game.recordStrongestModeCoronationElsaIceTapActual?.({
        effectiveClearCount: resolvedClearCount,
        rawCoins: awardedRawCoins,
        prediction: info.coronationElsaPlannerPrediction || null
      });
      this.game.emitStrongestModeCoronationElsaSkillSummary("iceTap");
    }
    this.game.recordCoingainClear(info, resolvedClearCount);
    const bombEffectiveClearCount = Number.isFinite(info.bombEffectiveClearCount)
      ? Math.max(0, info.bombEffectiveClearCount)
      : resolvedClearCount;
    const bombType = this.game.resolveGeneratedBombType(bombEffectiveClearCount, info);
    if (bombType) {
        const rawBombX = Number.isFinite(info.x) ? info.x : clearDisplayX;
        const rawBombY = Number.isFinite(info.y) ? info.y : clearDisplayY;
        const bombX = clamp(rawBombX, FIELD_LEFT + TSUM_RADIUS, FIELD_RIGHT - TSUM_RADIUS);
        const bombY = clamp(rawBombY, FIELD_TOP + TSUM_RADIUS, FIELD_BOTTOM - TSUM_RADIUS);
        const bomb = new Bomb(this.game, bombType, bombX, bombY, (this.game.random() - 0.5) * 4, -3);
        if (bombType === "moanaSpecial") {
          bomb.effectRadius = BOMB_BLAST_RADIUS * skillValue("guidingMoana", "specialBombRadiusMultiplier", this.game.selectedSkillLevel);
          bomb.correctionType = this.game.getActiveMoanaCorrectionType();
        }
        this.game.applyCoingainMiniScaleToBody(bomb);
        this.game.bombs.push(bomb);
    }

    this.game.queueNaturalLargeTsum({
      ...info,
      physicalTsumCount,
      effectiveClearCount: resolvedClearCount,
      clearedTypeCandidates
    });

    if (!info.meta?.dopa) {
      this.game.addFloatingText(clearDisplayX, clearDisplayY + 6, `${resolvedClearCount}`, "#fff4b8", info.meta?.laserWeave ? 28 : 48, info.meta?.laserWeave ? 0.5 : 1);
    }
    this.game.gameFeel?.emit('clear', {
      effectiveClearCount: resolvedClearCount,
      source: info.source,
      x: clearDisplayX,
      y: clearDisplayY,
      combo: this.game.comboSystem.combo,
      fever: this.game.feverSystem.active,
      createdBomb: bombType || null,
      visualPolicy: info.meta?.laserWeave ? 'laserWeave' : null,
      color: clearedTypeCandidates[0]?.color || '#fff2a0'
    });

    // Note: coinMultiplier will be applied once at finishRun() to the total coinBonus
    // Do NOT apply it here with score-based calculation

    this.game.spawnReplacementTsums();
    if (!preserveActiveClear) {
      if (info.source === "chain" && this.game.pendingChainClearQueue.length) {
        const nextChain = this.game.pendingChainClearQueue.shift();
        this.prepareSequentialChainClear(nextChain);
        this.game.actionLock = true;
      } else {
        this.game.actionLock = false;
        this.game.pendingClear = null;
      }
    }
    if (typeof info.onFinalize === "function") {
      info.onFinalize(info);
    }
    this.game.flushPostChainCleanup();

    if (!preserveActiveClear && this.game.timeUp && !evolutionLocked(this.game) && !this.game.dragging && !this.game.actionLock && !this.game.deferredSkillInput) {
      this.game.finishRun();
    }
  }

  queueMyTsumSkillChargeFlights(info, options = {}) {
    if (!info || !Array.isArray(info.targets)) {
      return;
    }
    // A layered Coronation Elsa ice counts duplicate clears for score/coins,
    // but each physical Tsum may charge the MyTsum gauge only once.
    if (!info.skillFlightQueuedIds) {
      info.skillFlightQueuedIds = new Set();
    }
    const includeUndead = !!options.includeUndead;
    const chargeMultiplier = typeof info.chargeMultiplier === "number" ? info.chargeMultiplier : 1;
    const judyNickSession = this.game.getJudyNickSession?.();
    const judyNickChargeContext = {
      activeMode: judyNickSession?.data?.currentMode || null,
      suppressGaugeCharge: !!info.meta?.judyNickSuppressGaugeCharge
    };
    for (const tsum of info.targets) {
      if (!tsum || info.skillFlightQueuedIds.has(tsum.id)) {
        continue;
      }
      if (!includeUndead && !tsum.dead) {
        continue;
      }
      const resolvedType = this.board.getResolvedType(tsum);
      if (!this.game.isMyTsumTypeId(resolvedType.id)) {
        continue;
      }
      info.skillFlightQueuedIds.add(tsum.id);
      const judyNickGaugePayload = this.game.judyNickGaugeManager?.isJudyNickTsum?.(resolvedType.id)
        ? {
          typeId: resolvedType.id,
          chargeMultiplier,
          context: judyNickChargeContext
        }
        : null;
      let weightedChargeMultiplier = Number.isFinite(info.skillChargePerPhysicalMyTsum)
        ? Math.max(0, info.skillChargePerPhysicalMyTsum)
        : getTsumSkillChargeWeight(tsum, chargeMultiplier);
      if (info.evolutionPrimaryIds) {
        weightedChargeMultiplier = info.evolutionPrimaryIds.has(tsum.id)
          ? getTsumSkillChargeWeight(tsum, info.evolutionGaugeMultiplier) : 0;
        const evolution = getEvolution(this.game);
        if (evolution?.id === info.meta?.evolution) evolution.data.metrics.gauge += weightedChargeMultiplier;
      }
      if (judyNickGaugePayload) {
        judyNickGaugePayload.chargeMultiplier = weightedChargeMultiplier;
      }
      this.game.enqueueSkillChargeFlight(
        tsum.x,
        tsum.y,
        resolvedType,
        weightedChargeMultiplier,
        judyNickGaugePayload
      );
    }
    if (!info.additionalSkillChargeQueued && Number.isFinite(info.additionalSkillCharge) && info.additionalSkillCharge > 0) {
      info.additionalSkillChargeQueued = true;
      this.game.enqueueSkillChargeFlight(
        Number.isFinite(info.x) ? info.x : WIDTH * 0.5,
        Number.isFinite(info.y) ? info.y : FIELD_CENTER_Y,
        this.game.myTsum,
        info.additionalSkillCharge
      );
    }
  }
}

class InputRouter {
  constructor(game, board, runtime, clear) {
    this.game = game;
    this.board = board;
    this.runtime = runtime;
    this.clear = clear;
    this.pendingBubbleGesture = null;
  }

  beginBubbleGesture(pos, pointerId) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    const bubble = this.board.findBubbleAt(pos);
    if (!bubble || this.board.getResolvedType(bubble.node)?.id !== "judyNickJudy") {
      return false;
    }
    if (!this.game.startChain(bubble.node, pos)) {
      return false;
    }
    this.pendingBubbleGesture = {
      pointerId,
      node: bubble.node,
      start: { x: pos.x, y: pos.y },
      dragged: false
    };
    return true;
  }

  trackBubbleGesture(pos, pointerId) {
    const pending = this.pendingBubbleGesture;
    if (!pending || pending.pointerId !== pointerId) {
      return false;
    }
    if (distance(pending.start.x, pending.start.y, pos.x, pos.y) >= 8) {
      pending.dragged = true;
    }
    return true;
  }

  finishBubbleGesture(pos, pointerId, cancelled = false) {
    const pending = this.pendingBubbleGesture;
    if (!pending || pending.pointerId !== pointerId) {
      return false;
    }
    this.pendingBubbleGesture = null;
    const isTap = !cancelled && !pending.dragged && (this.game.chain?.length || 0) <= 1;
    if (!isTap) {
      if (cancelled) {
        this.game.cancelActiveChain();
        return true;
      }
      return false;
    }
    this.game.cancelActiveChain();
    return this.handleTap({ x: pending.node.x, y: pending.node.y });
  }

  reset() {
    this.pendingBubbleGesture = null;
  }

  handleTap(pos, { frozenTarget = null } = {}) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    if (frozenTarget && (frozenTarget.dead || frozenTarget.removing || frozenTarget.clearOccupying ||
      !this.game.tsums.includes(frozenTarget) || !this.board.hasFreezeKind(frozenTarget, "coronationElsa"))) return false;
    const frozen = frozenTarget || this.board.findFrozenGroupAt(pos);
    if (frozen) {
      const frozenEntry = this.board.getFrozenEntry(frozen);
      const isCoronationElsaFrozenTap = frozenEntry?.freezeKind === "coronationElsa";
      if (
        isCoronationElsaFrozenTap &&
        this.game.strongestModeEnabled &&
        this.game.myTsum?.id === "coronationElsa"
      ) {
        const readiness = this.game.evaluateStrongestModeCoronationElsaIceTapReadiness?.({
          type: "freeze",
          x: frozen.x,
          y: frozen.y,
          target: frozen
        });
        if (!readiness?.ready) {
          return false;
        }
      }
      const coronationFrozenCountBeforeTap = isCoronationElsaFrozenTap
        ? this.board.getFrozenNodesByKind("coronationElsa").length
        : 0;
      const frozenInfo = this.board.getFrozenTapInfo(frozen);
      if (!frozenInfo || !frozenInfo.targets.length) {
        return false;
      }
      if (isCoronationElsaFrozenTap) {
        frozenInfo.coronationElsaPlannerPrediction = this.game.strongestModeCoronationElsaPendingTapPrediction || null;
        this.game.strongestModeCoronationElsaPendingTapPrediction = null;
        const coronationElsaIceTapLog = {
          coronationFrozenCountBeforeTap,
          collectedFrozenCount: frozenInfo.connectedFrozenCount ?? 0,
          targetsCount: frozenInfo.targetsCount ?? frozenInfo.targets.length,
          actualClearTargetsCount: frozenInfo.targets.length,
          pendingExtraFreezeTap: !!this.game.strongestModeCoronationElsaPendingExtraFreezeTap
        };
        this.game.pushCodexDebugLog("[CORONATION ELSA TEMP DEBUG] ice tap before clear", coronationElsaIceTapLog);
        this.game.logCodexCoronationPayload(
          "[CODEXLOG CORONATION ICE TAP BEFORE CLEAR]",
          coronationElsaIceTapLog
        );
        console.log("[CORONATION ELSA TEMP DEBUG] ice tap before clear", coronationElsaIceTapLog);
        this.game.recordStrongestModeCoronationElsaIceTapStats({
          frozenCountBeforeTap: coronationFrozenCountBeforeTap,
          collectedFrozenCount: frozenInfo.connectedFrozenCount ?? 0,
          actualClearTargetsCount: frozenInfo.targets.length
        });
      }
      if (this.game.coronationElsaDebug && frozenEntry?.freezeKind === "coronationElsa") {
        console.log("[CORONATION ELSA DEBUG] freeze tap clear", {
          boardAliveCount: getLiveTsums(this.game).length,
          connectedFrozenCount: frozenInfo.connectedFrozenCount ?? 0,
          splashNormalCount: frozenInfo.splashNormalCount ?? 0,
          targetsCount: frozenInfo.targetsCount ?? frozenInfo.targets.length,
          freezeLayerBonus: frozenInfo.freezeLayerBonus ?? 0,
          effectiveClearCount: calculateEffectiveClearCount(frozenInfo),
          actualClearTargetsCount: frozenInfo.targets.length,
          freezeLayerHistogramOfTappedGroup: frozenInfo.freezeLayerHistogramOfTappedGroup || {}
        });
      }
      const handled = this.clear.beginClear({
        source: "freeze",
        targets: frozenInfo.targets,
        x: pos.x,
        y: pos.y,
        // Ice stacks increase the clear/coin count, but the bomb roll follows
        // ordinary chain rules and is based only on the Tsums that disappear.
        bombEffectiveClearCount: frozenInfo.targets.length,
        type: frozenInfo.type || this.game.myTsum,
        correctionType: frozenInfo.correctionType,
        coinCheatRoute: frozenInfo.coinCheatRoute,
        chargeMultiplier: frozenInfo.chargeMultiplier,
        scoreMultiplier: frozenInfo.scoreMultiplier,
        effectiveClearCountOverride: frozenInfo.effectiveClearCountOverride,
        additionalClearCount: frozenInfo.additionalClearCount,
        coronationElsaPlannerPrediction: frozenInfo.coronationElsaPlannerPrediction || null,
        coronationElsaIceTapDebug: isCoronationElsaFrozenTap
      });
      return handled;
    }

    const bubble = this.board.findBubbleAt(pos);
    if (bubble) {
      return this.clear.beginClear({
        source: "bubble",
        targets: [bubble.node],
        x: bubble.node.x,
        y: bubble.node.y,
        allowBomb: false,
        type: this.board.getResolvedType(bubble.node)
      });
    }

    return this.runtime.dispatchTap(pos);
  }

  handleChainStart(pos) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    return this.runtime.dispatchChainStart(pos);
  }

  handleDrag(pos) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    return this.runtime.dispatchDrag(pos);
  }

  handlePointerUp(pos) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    return this.runtime.dispatchPointerUp(pos);
  }

  handleChainCommit(chain) {
    return this.runtime.dispatchChainCommit(chain);
  }
}

// --- BASE CLASSES LOADED ---
const strongestSkillStrategies = {
  coronationElsa(game, options = {}) {
    if (!game.getActiveSkillSession("coronationElsa")) {
      return null;
    }
    return game.findStrongestModeCoronationElsaPlannerChain();
  },
  jamilViper(game) {
    if (!game.getActiveSkillSession("jamilViper")) {
      return null;
    }
    return game.findStrongestModeBestChain({
      preferredRuleMode: "jamil",
      minLength: 3
    });
  },
  namine(game) {
    if (!game.getActiveSkillSession("namine")) {
      return null;
    }
    return game.findStrongestModeBestChain({
      requiredTypeIds: new Set(["namine", "namineSora"]),
      preferredRuleMode: "namine",
      minLength: 3
    });
  },
  finalBattleHook(game) {
    if (!game.getActiveSkillSession(FINAL_BATTLE_HOOK_TYPE_ID)) {
      return null;
    }
    return game.findStrongestModeFinalBattleHookThreeChain();
  }
};

class Game {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.random = typeof options.rng === "function" ? options.rng : Math.random;
    this.largeTsumSpawnChance = Number.isFinite(options.largeTsumSpawnChance)
      ? clamp(options.largeTsumSpawnChance, 0, 1)
      : DEFAULT_LARGE_TSUM_SPAWN_CHANCE;
    this.role = options.role === "cpu" ? "cpu" : "player";
    this.inputEnabled = options.inputEnabled !== false;
    this.persistenceEnabled = options.persistenceEnabled !== false;
    this.tdkDevelopment = options.tdkDevelopment === true;
    this.managedLoop = !!options.managedLoop;
    this.onRunFinished = typeof options.onRunFinished === "function" ? options.onRunFinished : null;
    this.onCheatSettingsRequested = typeof options.onCheatSettingsRequested === "function"
      ? options.onCheatSettingsRequested
      : null;
    this.battleController = null;
    this.battleContext = null;
    this.battleStats = null;
    this.gameMode = "solo";
    this.battleDifficulty = "strongest";
    this.runFinished = false;
    this.width = WIDTH;
    this.height = HEIGHT;
    this.state = "title";
    this.elapsed = 0;
    this.lastFrame = performance.now();
    this.physicsAccumulator = 0;

    this.backgroundOrbs = Array.from({ length: 16 }, () => ({
      x: rand(0, WIDTH),
      y: rand(0, HEIGHT),
      radius: rand(22, 78),
      speed: rand(3, 10),
      alpha: rand(0.1, 0.6),
      r: randInt(120, 255),
      g: randInt(140, 255),
      b: randInt(120, 255)
    }));

    const save = this.persistenceEnabled ? this.loadSave() : { coins: 0, plays: 0 };
    this.coins = save.coins;
    this.plays = save.plays;
    this.skillVisualsEnabled = save.skillVisualsEnabled !== false;
    this.renderQualityMode = normalizeRenderQualityMode(options.renderQualityMode ?? save.renderQualityMode);
    this.renderAccumulatorMs = 0;
    this.cheatSettings = normalizeCheatSettings(save.cheatSettings || DEFAULT_CHEAT_SETTINGS);
    this.cheatSpawnAccumulator = 0;

    this.selectedMyTsumIndex = 0;
    this.selectedSkillLevel = 3;
    this.titleCharacterPage = 0;
    this.itemSelection = this.blankItemSelection();
    this.activeItems = this.blankItemSelection();

    this.gameFeel = new GameFeelController({
      enabled: this.role === "player",
      getQualityProfile: () => this.getRenderQualityProfile(),
      getExternalParticleCount: () => {
        let count = 0;
        for (const effect of this.floatingTexts || []) {
          if (effect.particle) count += 1;
        }
        return count;
      }
    });
    this.ui = new UIRenderer(this);
    if (this.role === "player" && typeof document !== "undefined") {
      document.documentElement.dataset.renderQuality = this.renderQualityMode;
    }
    this.skillSystem = new SkillSystem(this);
    this.feverSystem = new FeverSystem(this);
    this.comboSystem = new ComboSystem(this);
    this.boardState = new BoardStateService(this);
    this.skillRuntime = new SkillRuntimeManager(this, this.boardState);
    this.clearPipeline = new ClearPipeline(this, this.boardState, this.skillRuntime);
    this.inputRouter = new InputRouter(this, this.boardState, this.skillRuntime, this.clearPipeline);

    this.tsums = [];
    this.bombs = [];
    this.pendingLargeTsumTypes = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.centerMessages = [];

    this.dragging = false;
    this.dragPointer = { x: 0, y: 0 };
    this.chain = [];
    this.chainSet = new Set();
    this.chainTypeId = null;
    this.chainRule = null;
    this.chainBacktrackArmed = false;
    this.chainSelectedAt = new Map();
    this.advancedSettingsStorage = null;
    try {
      // Accessing the storage property itself can throw in restricted browsers.
      if (this.persistenceEnabled && typeof localStorage !== "undefined") this.advancedSettingsStorage = localStorage;
    } catch {
      // Keep settings available in memory when browser storage is blocked.
    }
    this.advancedSettings = loadAdvancedSettings(this.advancedSettingsStorage);
    this.advancedSettingsOpen = false;
    this.advancedSettingsSection = "developer";
    this.otherDebugExpanded = false;
    this.chainTelemetryQueryForced = typeof location !== "undefined" &&
      new URLSearchParams(location.search).has("chainTelemetry");
    this.chainTelemetry = null;
    this.syncChainTelemetry();
    this.strongestModeEnabled = false;
    this.strongestModeStepInterval = 0;
    this.strongestModeStepTimer = 0;
    this.strongestModeMaxChainsPerStep = 8;
    this.strongestModeJudyNickNickPendingFreezeTap = false;
    this.strongestModeJudyNickJudyPreferLowerChainOnce = false;
    this.strongestModeCoronationElsaFreezeTapDelayFrames = 10;
    this.strongestModeCoronationElsaNoChainFrames = 0;
    this.strongestModeCoronationElsaNoTraceDurationSec = 0;
    this.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
    this.strongestModeCoronationElsaNoFreezeTargetMaxWaitFrames = 10;
    this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
    this.strongestModeCoronationElsaEarlyFreezeTapMaxWaitFrames = 8;
    this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
    this.strongestModeCoronationElsaUnsafeFreezeTapMaxWaitFrames = 8;
    this.strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap = 35;
    this.strongestModeCoronationElsaMinimumTraceCount = 4;
    this.strongestModeCoronationElsaMinFrozenBeforeLowPlayableTap = 25;
    this.strongestModeCoronationElsaSafePlayableYOffset = 80;
    this.strongestModeCoronationElsaStopLogged = false;
    this.strongestModeCoronationElsaAnchorSide = null;
    this.strongestModeCoronationElsaTracePlan = null;
    this.strongestModeCoronationElsaAfterChainDelay = 0.13;
    this.strongestModeCoronationElsaAfterChainTimer = 0;
    this.strongestModeCoronationElsaWaitRecentSpawnSettle = false;
    this.strongestModeCoronationElsaRecentSpawnLookbackSec = 0.5;
    this.strongestModeCoronationElsaNoRecentSpawnMinWaitSec = 0.36;
    this.strongestModeCoronationElsaNoRecentSpawnMaxWaitSec = 0.7;
    this.strongestModeCoronationElsaStableMinSpawnAgeSec = 0.18;
    this.strongestModeCoronationElsaStableVelocityThreshold = 0.1;
    this.strongestModeCoronationElsaSemiStableVelocityThreshold = 1.5;
    this.strongestModeCoronationElsaPracticalStableMinSpawnAgeSec = 0.3;
    this.strongestModeCoronationElsaPracticalStableVelocityThreshold = 1;
    this.strongestModeCoronationElsaRelaxedFallbackMaxAbsVy = 2.5;
    this.strongestModeCoronationElsaPendingExtraFreezeTap = false;
    this.strongestModeCoronationElsaSuppressRelaxedFallback = false;
    this.strongestModeCoronationElsaSuppressSpecialTapFrames = 0;
    this.strongestModeCoronationElsaSuppressSpecialTapMaxFrames = 4;
    this.strongestModeCoronationElsaLastChainStartElapsed = null;
    this.strongestModeCoronationElsaWaitStartElapsed = null;
    this.strongestModeCoronationElsaSkillSummary = null;
    this.strongestModeCoronationElsaLastTierSearchDiagnostics = null;
    this.strongestModeCoronationElsaLastSearchDiagnostics = null;
    this.strongestModeCoronationElsaPlannerProfileKey = null;
    this.strongestModeCoronationElsaPendingTapPrediction = null;
    this.strongestModeCoronationElsaIceTapReadinessState = null;
    this.strongestModeCoronationElsaPlannerFrameRevision = 0;
    this.strongestModeCoronationElsaFreezeRevision = 0;
    this.strongestModeCoronationElsaAdjacencyCache = null;
    this.strongestModeCoronationElsaSupportCache = null;
    this.strongestModeCoronationElsaPlannerFrameCallCount = 0;
    this.strongestModeCoronationElsaPlannerLastFrameCallCount = 0;
    this.strongestModeCoronationElsaPlannerLastTraceCallCount = 0;
    this.strongestModeCoronationElsaPlannerCallsSinceTrace = 0;
    this.strongestModeCoronationElsaPhysicsStepCount = 0;
    this.strongestModeCoronationElsaGameplayDeltaTotalSec = 0;
    this.strongestModeCoronationElsaPlannerBlockedTotalMs = 0;
    this.strongestModeCoronationElsaOpportunityPerfBaseline = null;
    this.strongestModeCoronationElsaInflowWaitStartedAt = null;
    this.strongestModeCoronationElsaInflowWaitReason = null;
    this.resetStrongestModeCoronationElsaSettleOpportunityState();
    this.aiAutoPlay = false;
    this.aiTrainingMode = false;
    this.aiLearningMode = false;
    this.aiFastTrainingMode = false;
    this.aiFastTrainingSpeed = 3;
    this.aiFastTrainingSimAccumulator = 0;
    this.aiLearningDebug = false;
    const debugQuery = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : null;
    this.coronationElsaDebug = debugQuery?.get("coronationElsaDebug") === "1";
    this.coronationElsaPerf = debugQuery?.get("coronationElsaPerf") === "1";
    this.coronationElsaPerfTarget = Math.max(1, Number(debugQuery?.get("coronationElsaPerfRuns")) || 30);
    this.judyNickDebug = debugQuery?.get("judyNickDebug") === "1";
    this.coingainDebug = debugQuery?.get("coingainDebug") === "1";
    this.liliaDebug = debugQuery?.get("liliaDebug") === "1";
    this.finalBattleHookDebug = debugQuery?.get("finalBattleHookDebug") === "1";
    this.strongestModeJudyNickJudyBubbleDebugLastElapsed = -Infinity;
    this.strongestModeJudyNickJudyBubbleDebugLastKey = "";
    this.strongestAutoStartRequested = (
      (this.coronationElsaDebug || this.coronationElsaPerf) &&
      debugQuery?.get("strongestAutoStart") === "1"
    );
    if (this.coronationElsaDebug) {
      this.ensureCodexLogBuffer();
    }
    this.codexDebugOverlay = null;
    this.codexDebugOverlayLines = [];
    this.aiBombCancelDebug = false;
    this.aiBombCancelLastWindowKey = null;
    this.aiBombCancelLogSeq = 0;
    this.aiBombCancelAttemptClear = null;
    this.aiBombCancelAttemptBombId = null;
    this.aiLearningAutoRepeat = false;
    this.aiLearningRestartTimer = null;
    this.aiLearningMaxEpisodes = Infinity;
    this.aiLearningAutoRepeatStoppedLogged = false;
    this.aiAutoPlayInterval = 1;
    this.aiAutoPlayTimer = 0;
    this.aiChainAnimating = false;
    this.aiPendingChain = [];
    this.aiChainStepIndex = 0;
    this.aiChainStepTimer = 0;
    this.aiChainStepDelay = 0.1;
    this.aiChainFinishDelay = 0.2;
    this.aiChainFinishing = false;
    this.aiStrategyNames = ["longestChain", "bombFirst", "skillFirst", "fastClear"];
    this.aiCurrentStrategy = "skillFirst";
    this.aiRunIndex = 0;
    this.aiRunBombUses = 0;
    this.aiRunSkillUses = 0;
    this.aiRunMaxChain = 0;
    this.aiTrainingStorageKey = `${STORAGE_KEY}_ai_training_v1`;
    this.aiTrainingData = this.loadAiTrainingData();
    this.aiLearningObjective = "score";
    this.aiLearningStorageKey = `${STORAGE_KEY}_ai_learning_v1`;
    this.aiQTable = {};
    this.aiQTableMaxStates = 5000;
    this.aiEpisodeCount = 0;
    this.aiLastState = null;
    this.aiLastAction = null;
    this.aiLastSnapshot = null;
    this.aiLearningSkillDecisionEnabled = true;
    this.aiLearningCoronationElsaFreezeDecisionEnabled = false;
    this.aiLearningPendingSkillDecision = null;
    this.aiLearningPendingCoronationFreezeDecision = null;
    this.aiLearningEpisodeActions = this.createEmptyAiLearningActionCounts();
    this.aiLearningEpisodeSpecialTapStats = this.createEmptyAiLearningSpecialTapStats();
    this.aiLearningEpisodeRewardStart = 0;
    this.aiLearningStats = this.createDefaultAiLearningStats();
    this.aiLearningEpisodeSelectionCounts = { explore: 0, exploit: 0 };
    this.aiLearningDelayedBuffer = [];
    this.aiLearningDelayedBufferSize = 4;
    if (this.persistenceEnabled) {
      this.loadAiLearningData();
    }
    this.actionLock = false;
    this.pendingClear = null;
    this.pendingChainClearQueue = [];
    this.deferredSkillInput = null;
    this.heldBombInput = null;
    this.consumedPointerIds = new Set();
    this.skillChargeFlights = [];
    this.coinFlights = [];
    this.tempLockTimer = 0;
    this.physicsAccumulator = 0;
    this.skillButtonFeedback = { mode: "idle", timer: 0, max: 0 };

    this.score = 0;
    this.displayedScore = 0;
    this.timeRemaining = 60;
    this.gameDuration = 60;
    this.timeUp = false;
    this.paused = false;
    this.fanCooldown = 0;
    this.fanPulse = 0;
    this.fanResponse = { lastAt: -Infinity, stack: 0, strength: 1, cooldownSec: 0 };
    this.nextChainScoreMultiplier = 1;
    this.lastActionAt = 0;
    this.totalCleared = 0;
    this.coinBonus = 0;
    this.displayedCoinBonus = 0;
    this.expBonus = 0;
    this.resultStats = {
      finalScore: 0,
      finalCoins: 0,
      coinMultiplier: 1,
      maxCombo: 0,
      feverCount: 0,
      exp: 0,
      totalCleared: 0,
      itemCost: 0,
      scoreBaseText: ""
    };

    this.myTsum = TSUM_TYPES[this.selectedMyTsumIndex];
    this.availableTypes = [];
    this.currentWeights = [];
    this.renderTsums = [];
    this.renderBodies = [];
    this.physicsBodiesScratch = [];
    this.physicsContactRadiiScratch = [];
    this.physicsContactSpatialHash = new StableTsumSpatialHash();
    this.physicsBroadphaseStats = null;
    this.namineSkillTimer = 0;
    this.judyNickPreparedMode = "judy";
    this.judyNickGaugeManager = null;
    this.postChainCleanupSessionIds = [];
    this.manualDragPoint = null;
    this.manualDragPointerId = null;

    if (this.inputEnabled) {
      this.bindEvents();
    }
    this.skillSystem.configure(this.myTsum, this.selectedSkillLevel);
    this._destroyed = false;
    this._rafId = null;
    this._onResize = () => this.updateCanvasSize();
    // setup high-DPI canvas scaling
    this.updateCanvasSize();
    window.addEventListener('resize', this._onResize);
    if (!this.managedLoop) {
      this._rafId = requestAnimationFrame((ts) => this.loop(ts));
    }
    if (this.role === "player") {
      this.startStrongestAutoStartIfRequested();
    }
  }

  blankItemSelection() {
    return {
      score: false,
      coin: false,
      exp: false,
      time: false,
      bomb: false,
      reduce: false,
      reduce3: false,
      combo: false
    };
  }

  normalizeItemSelection(selection = this.itemSelection) {
    if (!selection) {
      return this.blankItemSelection();
    }
    const normalized = { ...this.blankItemSelection(), ...selection };
    if (normalized.reduce3) {
      normalized.reduce = false;
    } else if (normalized.reduce) {
      normalized.reduce3 = false;
    }
    return normalized;
  }

  updateCanvasSize() {
    const dpr = clampDevicePixelRatio(window.devicePixelRatio || 1, this.renderQualityMode);
    const rect = this.canvas.getBoundingClientRect();
    // Determine CSS size (preserve aspect ratio WIDTH:HEIGHT)
    const cssWidth = rect.width || WIDTH;
    const cssHeight = rect.height && rect.height > 2 ? rect.height : cssWidth * (HEIGHT / WIDTH);
    // uniform scale from logical game size to CSS size
    const scale = cssWidth / WIDTH;
    // backing store size (physical pixels)
    this.canvas.width = Math.round(WIDTH * scale * dpr);
    this.canvas.height = Math.round(HEIGHT * scale * dpr);
    // ensure CSS size matches computed logical size
    this.canvas.style.width = Math.round(WIDTH * scale) + 'px';
    this.canvas.style.height = Math.round(HEIGHT * scale) + 'px';
    // map game logical coords (0..WIDTH, 0..HEIGHT) to device pixels
    this.ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }

  bindEvents() {
    if (this._eventsBound) {
      return;
    }
    this._onPointerDown = (event) => this.onPointerDown(event);
    this._onPointerMove = (event) => this.onPointerMove(event);
    this._onPointerUp = (event) => this.onPointerUp(event);
    this._onKeyDown = (event) => {
      if (event.code === "Space" || event.key === " ") {
        unlockLaserWeaveAudio(this);
        event.preventDefault();
        if (this.state === "playing" && !this.isCoingainInputLocked()) {
          this.attemptSkillActivation(true);
        }
      }
    };
    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    this.canvas.addEventListener("pointermove", this._onPointerMove);
    this.canvas.addEventListener("pointerup", this._onPointerUp);
    this.canvas.addEventListener("pointercancel", this._onPointerUp);
    document.addEventListener("keydown", this._onKeyDown);
    this._eventsBound = true;
  }

  destroy() {
    if (this._destroyed) {
      return;
    }
    this._destroyed = true;
    if (this._rafId !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (this._onResize && typeof window !== "undefined") {
      window.removeEventListener?.("resize", this._onResize);
      this._onResize = null;
    }
    if (this._eventsBound) {
      this.canvas?.removeEventListener?.("pointerdown", this._onPointerDown);
      this.canvas?.removeEventListener?.("pointermove", this._onPointerMove);
      this.canvas?.removeEventListener?.("pointerup", this._onPointerUp);
      this.canvas?.removeEventListener?.("pointercancel", this._onPointerUp);
      if (typeof document !== "undefined") {
        document.removeEventListener?.("keydown", this._onKeyDown);
      }
      this._onPointerDown = null;
      this._onPointerMove = null;
      this._onPointerUp = null;
      this._onKeyDown = null;
      this._eventsBound = false;
    }
  }

  loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { coins: 5000, plays: 0 };
      }
      const parsed = JSON.parse(raw);
      return {
        coins: Number.isFinite(parsed.coins) ? parsed.coins : 5000,
        plays: Number.isFinite(parsed.plays) ? parsed.plays : 0,
        skillVisualsEnabled: parsed.skillVisualsEnabled !== false,
        renderQualityMode: normalizeRenderQualityMode(parsed.renderQualityMode),
        cheatSettings: normalizeCheatSettings(parsed.cheatSettings)
      };
    } catch (error) {
      return { coins: 5000, plays: 0, cheatSettings: normalizeCheatSettings() };
    }
  }

  createDefaultAiTrainingData() {
    return {
      history: [],
      strategyStats: {},
      currentBatch: null
    };
  }

  createDefaultAiLearningStats() {
    return {
      episodes: 0,
      epsilonConfig: { start: 0.45, min: 0.05, decay: 0.997 },
      selectionTotals: { explore: 0, exploit: 0 },
      bestScore: 0,
      bestCoins: 0,
      scoreSum: 0,
      coinSum: 0,
      averageScore: 0,
      averageCoins: 0,
      totalReward: 0,
      averageReward: 0,
      lastEpisodeReward: 0,
      specialTapOpportunities: 0,
      specialTapUses: 0,
      specialTapSuccesses: 0,
      specialTapRewardSum: 0,
      averageRewardPerSpecialTapSuccess: 0,
      specialTapDeltaScoreSum: 0,
      specialTapDeltaCoinsSum: 0,
      specialTapDeltaClearedSum: 0,
      averageDeltaScorePerSpecialTapSuccess: 0,
      averageDeltaCoinsPerSpecialTapSuccess: 0,
      averageDeltaClearedPerSpecialTapSuccess: 0,
      exploreRewardSum: 0,
      exploitRewardSum: 0,
      exploreActionCount: 0,
      exploitActionCount: 0,
      averageExploreReward: 0,
      averageExploitReward: 0,
      recentExploitAdvantages: [],
      movingAverageExploitAdvantage: 0,
      actionCounts: this.createEmptyAiLearningActionCounts(),
      recentEpisodes: [],
      lastReward: 0,
      lastEpsilon: 0,
      qStateCount: 0,
      qActionCount: 0
    };
  }

  loadAiTrainingData() {
    if (this.tdkDevelopment) return this.createDefaultAiTrainingData();
    try {
      const raw = localStorage.getItem(this.aiTrainingStorageKey);
      if (!raw) {
        return this.createDefaultAiTrainingData();
      }
      const parsed = JSON.parse(raw);
      return {
        history: Array.isArray(parsed.history) ? parsed.history : [],
        strategyStats: parsed.strategyStats && typeof parsed.strategyStats === "object" ? parsed.strategyStats : {},
        currentBatch: parsed.currentBatch && typeof parsed.currentBatch === "object" ? parsed.currentBatch : null
      };
    } catch (error) {
      return this.createDefaultAiTrainingData();
    }
  }

  saveAiTrainingData() {
    if (this.tdkDevelopment) return;
    try {
      localStorage.setItem(this.aiTrainingStorageKey, JSON.stringify(this.aiTrainingData));
    } catch (error) {
      console.warn("[AI TRAINING] save failed", error);
    }
  }

  ensureAiStrategyStat(strategyName) {
    if (!this.aiTrainingData.strategyStats[strategyName]) {
      this.aiTrainingData.strategyStats[strategyName] = {
        plays: 0,
        scoreSum: 0,
        coinSum: 0
      };
    }
    return this.aiTrainingData.strategyStats[strategyName];
  }

  createAiTrainingBatch() {
    const recent = this.aiTrainingData.history.slice(-40);
    const scoreByStrategy = new Map();
    for (const row of recent) {
      if (!row || !this.aiStrategyNames.includes(row.strategy)) {
        continue;
      }
      if (!scoreByStrategy.has(row.strategy)) {
        scoreByStrategy.set(row.strategy, []);
      }
      scoreByStrategy.get(row.strategy).push(Number(row.score) || 0);
    }
    const averages = {};
    for (const strategy of this.aiStrategyNames) {
      const list = scoreByStrategy.get(strategy) || [];
      const avg = list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : 0;
      averages[strategy] = avg;
    }
    const sorted = this.aiStrategyNames
      .slice()
      .sort((a, b) => averages[b] - averages[a]);
    const best = sorted[0] || "skillFirst";
    const second = sorted[1] || best;
    const others = this.aiStrategyNames.filter((name) => name !== best && name !== second);
    const sequence = [best, best, best, best, second, second, second, ...others];
    while (sequence.length < 10) {
      sequence.push(best);
    }
    return {
      sequence: sequence.slice(0, 10),
      index: 0,
      averages
    };
  }

  pickAiStrategyForNextRun() {
    if (!this.aiTrainingMode || !this.aiAutoPlay) {
      return this.aiCurrentStrategy;
    }
    if (!this.aiTrainingData.currentBatch || !Array.isArray(this.aiTrainingData.currentBatch.sequence) || this.aiTrainingData.currentBatch.sequence.length !== 10) {
      this.aiTrainingData.currentBatch = this.createAiTrainingBatch();
    }
    const batch = this.aiTrainingData.currentBatch;
    const strategy = batch.sequence[batch.index] || "skillFirst";
    batch.index += 1;
    if (batch.index >= 10) {
      batch.index = 0;
      this.aiTrainingData.currentBatch = this.createAiTrainingBatch();
    }
    this.aiCurrentStrategy = strategy;
    this.saveAiTrainingData();
    return strategy;
  }

  get aiLearningObjective() {
    return this._aiLearningObjective || "score";
  }

  set aiLearningObjective(objective) {
    this.setAiLearningObjective(objective);
  }

  getSelectedAiLearningTsumId() {
    return this.myTsum?.id || TSUM_TYPES[this.selectedMyTsumIndex]?.id || "unknown";
  }

  getAiLearningStorageKey() {
    if (this.aiLearningObjective === "coin") {
      return `${STORAGE_KEY}_ai_learning_coin_${this.getSelectedAiLearningTsumId()}_v1`;
    }
    return this.aiLearningStorageKey;
  }

  setAiLearningObjective(objective) {
    const nextObjective = objective === "coin" ? "coin" : "score";
    const currentObjective = this._aiLearningObjective || "score";
    if (currentObjective === nextObjective) {
      this._aiLearningObjective = nextObjective;
      return;
    }
    this._aiLearningObjective = nextObjective;
    if (!this.aiQTable || !this.aiLearningStats) {
      return;
    }
    this.aiQTable = {};
    this.aiEpisodeCount = 0;
    this.aiLearningStats = this.createDefaultAiLearningStats();
    this.aiLastState = null;
    this.aiLastAction = null;
    this.aiLastSnapshot = null;
    this.aiLearningPendingSkillDecision = null;
    this.aiLearningPendingCoronationFreezeDecision = null;
    this.aiLearningEpisodeActions = this.createEmptyAiLearningActionCounts();
    this.aiLearningEpisodeSpecialTapStats = this.createEmptyAiLearningSpecialTapStats();
    this.aiLearningEpisodeSelectionCounts = { explore: 0, exploit: 0 };
    this.loadAiLearningData();
  }

  loadAiLearningData() {
    if (this.tdkDevelopment) return;
    try {
      const raw = localStorage.getItem(this.getAiLearningStorageKey());
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      this.aiQTable = this.normalizeAiQTable(parsed.qTable);
      this.aiEpisodeCount = Number.isFinite(parsed.episodeCount) ? Math.max(0, parsed.episodeCount) : 0;
      this.aiLearningStats = {
        ...this.aiLearningStats,
        ...this.normalizeAiLearningStats(parsed.stats)
      };
      this.aiLearningStats.episodes = Number.isFinite(this.aiLearningStats.episodes) ? this.aiLearningStats.episodes : this.aiEpisodeCount;
      this.aiLearningStats.averageScore = this.aiLearningStats.episodes > 0
        ? this.aiLearningStats.scoreSum / this.aiLearningStats.episodes
        : 0;
      this.aiLearningStats.averageCoins = this.aiLearningStats.episodes > 0
        ? (this.aiLearningStats.coinSum || 0) / this.aiLearningStats.episodes
        : 0;
      this.aiLearningStats.averageReward = this.aiLearningStats.episodes > 0
        ? (this.aiLearningStats.totalReward || 0) / this.aiLearningStats.episodes
        : 0;
      this.aiLearningStats.epsilonConfig = this.normalizeAiEpsilonConfig(this.aiLearningStats.epsilonConfig);
      this.aiLearningStats.selectionTotals = this.normalizeAiSelectionCounts(this.aiLearningStats.selectionTotals);
      this.aiLearningStats.actionCounts = this.normalizeAiActionCounts(this.aiLearningStats.actionCounts);
      this.aiLearningStats.recentEpisodes = Array.isArray(this.aiLearningStats.recentEpisodes)
        ? this.aiLearningStats.recentEpisodes.slice(-10)
        : [];
      this.aiLearningStats.qStateCount = Object.keys(this.aiQTable).length;
      this.aiLearningStats.qActionCount = this.countAiQTableActions();
      this.aiLearningEpisodeSelectionCounts = { explore: 0, exploit: 0 };
      this.aiLearningEpisodeSpecialTapStats = this.createEmptyAiLearningSpecialTapStats();
      this.pruneAiQTableIfNeeded();
    } catch (error) {
      console.warn("[AI LEARNING] load failed", error);
    }
  }

  normalizeAiQTable(rawTable) {
    if (!rawTable || typeof rawTable !== "object" || Array.isArray(rawTable)) {
      return {};
    }
    const table = {};
    for (const [stateKey, rawEntry] of Object.entries(rawTable)) {
      if (!stateKey || !rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) {
        continue;
      }
      const actions = {};
      if (rawEntry.actions && typeof rawEntry.actions === "object" && !Array.isArray(rawEntry.actions)) {
        for (const [actionKey, value] of Object.entries(rawEntry.actions)) {
          if (actionKey && Number.isFinite(value)) {
            actions[actionKey] = value;
          }
        }
      }
      table[stateKey] = {
        actions,
        visits: Number.isFinite(rawEntry.visits) ? Math.max(0, rawEntry.visits) : 0,
        lastSeenEpisode: Number.isFinite(rawEntry.lastSeenEpisode) ? Math.max(0, rawEntry.lastSeenEpisode) : 0
      };
    }
    return table;
  }

  normalizeAiLearningStats(rawStats) {
    const stats = {};
    if (!rawStats || typeof rawStats !== "object" || Array.isArray(rawStats)) {
      return stats;
    }
    for (const key of [
      "episodes",
      "bestScore",
      "bestCoins",
      "scoreSum",
      "coinSum",
      "averageScore",
      "averageCoins",
      "totalReward",
      "averageReward",
      "lastEpisodeReward",
      "specialTapOpportunities",
      "specialTapUses",
      "specialTapSuccesses",
      "specialTapRewardSum",
      "averageRewardPerSpecialTapSuccess",
      "specialTapDeltaScoreSum",
      "specialTapDeltaCoinsSum",
      "specialTapDeltaClearedSum",
      "averageDeltaScorePerSpecialTapSuccess",
      "averageDeltaCoinsPerSpecialTapSuccess",
      "averageDeltaClearedPerSpecialTapSuccess",
      "exploreRewardSum",
      "exploitRewardSum",
      "exploreActionCount",
      "exploitActionCount",
      "averageExploreReward",
      "averageExploitReward",
      "movingAverageExploitAdvantage",
      "lastReward",
      "lastEpsilon",
      "qStateCount",
      "qActionCount"
    ]) {
      if (Number.isFinite(rawStats[key])) {
        stats[key] = rawStats[key];
      }
    }
    if (rawStats.epsilonConfig && typeof rawStats.epsilonConfig === "object" && !Array.isArray(rawStats.epsilonConfig)) {
      stats.epsilonConfig = this.normalizeAiEpsilonConfig(rawStats.epsilonConfig);
    }
    if (rawStats.selectionTotals && typeof rawStats.selectionTotals === "object" && !Array.isArray(rawStats.selectionTotals)) {
      stats.selectionTotals = this.normalizeAiSelectionCounts(rawStats.selectionTotals);
    }
    if (Array.isArray(rawStats.recentExploitAdvantages)) {
      stats.recentExploitAdvantages = rawStats.recentExploitAdvantages
        .filter((value) => Number.isFinite(value))
        .slice(-20);
    }
    if (rawStats.actionCounts && typeof rawStats.actionCounts === "object" && !Array.isArray(rawStats.actionCounts)) {
      stats.actionCounts = this.normalizeAiActionCounts(rawStats.actionCounts);
    }
    if (Array.isArray(rawStats.recentEpisodes)) {
      stats.recentEpisodes = rawStats.recentEpisodes
        .filter((row) => row && typeof row === "object")
        .slice(-10)
        .map((row) => ({
          episode: Number.isFinite(row.episode) ? Math.max(0, row.episode) : 0,
          score: Number.isFinite(row.score) ? row.score : 0,
          coins: Number.isFinite(row.coins) ? row.coins : 0,
          reward: Number.isFinite(row.reward) ? row.reward : 0,
          episodeReward: Number.isFinite(row.episodeReward) ? row.episodeReward : 0,
          epsilon: Number.isFinite(row.epsilon) ? row.epsilon : 0,
          exploreCount: Number.isFinite(row.exploreCount) ? Math.max(0, row.exploreCount) : 0,
          exploitCount: Number.isFinite(row.exploitCount) ? Math.max(0, row.exploitCount) : 0,
          qStates: Number.isFinite(row.qStates) ? Math.max(0, row.qStates) : 0,
          qActions: Number.isFinite(row.qActions) ? Math.max(0, row.qActions) : 0,
          specialTapOpportunities: Number.isFinite(row.specialTapOpportunities) ? Math.max(0, row.specialTapOpportunities) : 0,
          specialTapUses: Number.isFinite(row.specialTapUses) ? Math.max(0, row.specialTapUses) : 0,
          specialTapSuccesses: Number.isFinite(row.specialTapSuccesses) ? Math.max(0, row.specialTapSuccesses) : 0,
          specialTapRewardSum: Number.isFinite(row.specialTapRewardSum) ? row.specialTapRewardSum : 0,
          specialTapDeltaScoreSum: Number.isFinite(row.specialTapDeltaScoreSum) ? row.specialTapDeltaScoreSum : 0,
          specialTapDeltaCoinsSum: Number.isFinite(row.specialTapDeltaCoinsSum) ? row.specialTapDeltaCoinsSum : 0,
          specialTapDeltaClearedSum: Number.isFinite(row.specialTapDeltaClearedSum) ? row.specialTapDeltaClearedSum : 0,
          actions: this.normalizeAiActionCounts(row.actions),
          activeItemsSnapshot: this.normalizeAiActiveItemsSnapshot(row.activeItemsSnapshot)
        }));
    }
    return stats;
  }

  normalizeAiEpsilonConfig(rawConfig) {
    const base = { start: 0.45, min: 0.05, decay: 0.997 };
    if (!rawConfig || typeof rawConfig !== "object" || Array.isArray(rawConfig)) {
      return base;
    }
    const start = Number.isFinite(rawConfig.start) ? rawConfig.start : base.start;
    const min = Number.isFinite(rawConfig.min) ? rawConfig.min : base.min;
    const decay = Number.isFinite(rawConfig.decay) ? rawConfig.decay : base.decay;
    const clampedStart = Math.min(1, Math.max(0, start));
    const clampedMin = Math.min(1, Math.max(0, min));
    const clampedDecay = Math.min(1, Math.max(0.9, decay));
    return {
      start: Math.max(clampedStart, clampedMin),
      min: Math.min(clampedMin, clampedStart),
      decay: clampedDecay
    };
  }

  normalizeAiSelectionCounts(rawCounts) {
    const base = { explore: 0, exploit: 0 };
    if (!rawCounts || typeof rawCounts !== "object" || Array.isArray(rawCounts)) {
      return base;
    }
    return {
      explore: Number.isFinite(rawCounts.explore) ? Math.max(0, rawCounts.explore) : 0,
      exploit: Number.isFinite(rawCounts.exploit) ? Math.max(0, rawCounts.exploit) : 0
    };
  }

  createEmptyAiLearningActionCounts() {
    return {
      chain: 0,
      bomb: 0,
      skill: 0,
      specialTap: 0
    };
  }

  createEmptyAiLearningSpecialTapStats() {
    return {
      opportunities: 0,
      uses: 0,
      successes: 0,
      rewardSum: 0,
      deltaScoreSum: 0,
      deltaCoinsSum: 0,
      deltaClearedSum: 0
    };
  }

  recordSpecialTapDeltaFromSnapshots(before, after) {
    if (!before || !after) {
      return;
    }
    if (!this.aiLearningEpisodeSpecialTapStats || typeof this.aiLearningEpisodeSpecialTapStats !== "object") {
      this.aiLearningEpisodeSpecialTapStats = this.createEmptyAiLearningSpecialTapStats();
    }
    this.aiLearningEpisodeSpecialTapStats.deltaScoreSum = (this.aiLearningEpisodeSpecialTapStats.deltaScoreSum || 0) + (after.score - before.score);
    this.aiLearningEpisodeSpecialTapStats.deltaCoinsSum = (this.aiLearningEpisodeSpecialTapStats.deltaCoinsSum || 0) + (after.coins - before.coins);
    this.aiLearningEpisodeSpecialTapStats.deltaClearedSum = (this.aiLearningEpisodeSpecialTapStats.deltaClearedSum || 0) + (after.totalCleared - before.totalCleared);
  }

  recordAiLearningRewardBySelection(action, reward) {
    if (!action || !Number.isFinite(reward)) {
      return;
    }
    if (action.selectionMode === "explore") {
      this.aiLearningStats.exploreRewardSum = (this.aiLearningStats.exploreRewardSum || 0) + reward;
      this.aiLearningStats.exploreActionCount = (this.aiLearningStats.exploreActionCount || 0) + 1;
    } else if (action.selectionMode === "exploit") {
      this.aiLearningStats.exploitRewardSum = (this.aiLearningStats.exploitRewardSum || 0) + reward;
      this.aiLearningStats.exploitActionCount = (this.aiLearningStats.exploitActionCount || 0) + 1;
    }
    this.aiLearningStats.averageExploreReward = (this.aiLearningStats.exploreActionCount || 0) > 0
      ? this.aiLearningStats.exploreRewardSum / this.aiLearningStats.exploreActionCount
      : 0;
    this.aiLearningStats.averageExploitReward = (this.aiLearningStats.exploitActionCount || 0) > 0
      ? this.aiLearningStats.exploitRewardSum / this.aiLearningStats.exploitActionCount
      : 0;
  }

  normalizeAiActionCounts(rawCounts) {
    const base = this.createEmptyAiLearningActionCounts();
    if (!rawCounts || typeof rawCounts !== "object" || Array.isArray(rawCounts)) {
      return base;
    }
    for (const key of Object.keys(base)) {
      const value = rawCounts[key];
      base[key] = Number.isFinite(value) ? Math.max(0, value) : 0;
    }
    return base;
  }

  normalizeAiActiveItemsSnapshot(rawSnapshot) {
    const snapshot = this.blankItemSelection();
    if (!rawSnapshot || typeof rawSnapshot !== "object" || Array.isArray(rawSnapshot)) {
      return snapshot;
    }
    for (const key of Object.keys(snapshot)) {
      snapshot[key] = !!rawSnapshot[key];
    }
    return snapshot;
  }

  hasAnyActiveItem(rawSnapshot) {
    if (!rawSnapshot || typeof rawSnapshot !== "object" || Array.isArray(rawSnapshot)) {
      return false;
    }
    return Object.values(rawSnapshot).some((value) => !!value);
  }

  countAiQTableActions() {
    let actions = 0;
    for (const entry of Object.values(this.aiQTable)) {
      if (!entry || !entry.actions || typeof entry.actions !== "object") {
        continue;
      }
      actions += Object.keys(entry.actions).length;
    }
    return actions;
  }

  recordAiLearningAction(actionType, success) {
    if (!success) {
      return;
    }
    if (!this.aiLearningEpisodeActions || typeof this.aiLearningEpisodeActions !== "object") {
      this.aiLearningEpisodeActions = this.createEmptyAiLearningActionCounts();
    }
    if (!Object.prototype.hasOwnProperty.call(this.aiLearningEpisodeActions, actionType)) {
      return;
    }
    this.aiLearningEpisodeActions[actionType] += 1;
  }

  saveAiLearningData() {
    if (this.tdkDevelopment) return;
    try {
      this.pruneAiQTableIfNeeded();
      // Backward-compatible guard: always persist newly added specialTap stats keys.
      this.aiLearningStats.specialTapRewardSum = Number.isFinite(this.aiLearningStats.specialTapRewardSum)
        ? this.aiLearningStats.specialTapRewardSum
        : 0;
      this.aiLearningStats.specialTapDeltaScoreSum = Number.isFinite(this.aiLearningStats.specialTapDeltaScoreSum)
        ? this.aiLearningStats.specialTapDeltaScoreSum
        : 0;
      this.aiLearningStats.specialTapDeltaCoinsSum = Number.isFinite(this.aiLearningStats.specialTapDeltaCoinsSum)
        ? this.aiLearningStats.specialTapDeltaCoinsSum
        : 0;
      this.aiLearningStats.specialTapDeltaClearedSum = Number.isFinite(this.aiLearningStats.specialTapDeltaClearedSum)
        ? this.aiLearningStats.specialTapDeltaClearedSum
        : 0;
      this.aiLearningStats.exploreRewardSum = Number.isFinite(this.aiLearningStats.exploreRewardSum)
        ? this.aiLearningStats.exploreRewardSum
        : 0;
      this.aiLearningStats.exploitRewardSum = Number.isFinite(this.aiLearningStats.exploitRewardSum)
        ? this.aiLearningStats.exploitRewardSum
        : 0;
      this.aiLearningStats.exploreActionCount = Number.isFinite(this.aiLearningStats.exploreActionCount)
        ? Math.max(0, this.aiLearningStats.exploreActionCount)
        : 0;
      this.aiLearningStats.exploitActionCount = Number.isFinite(this.aiLearningStats.exploitActionCount)
        ? Math.max(0, this.aiLearningStats.exploitActionCount)
        : 0;
      this.aiLearningStats.lastEpisodeReward = Number.isFinite(this.aiLearningStats.lastEpisodeReward)
        ? this.aiLearningStats.lastEpisodeReward
        : 0;
      const savedSpecialTapSuccesses = Number.isFinite(this.aiLearningStats.specialTapSuccesses)
        ? this.aiLearningStats.specialTapSuccesses
        : 0;
      this.aiLearningStats.averageRewardPerSpecialTapSuccess = savedSpecialTapSuccesses > 0
        ? this.aiLearningStats.specialTapRewardSum / savedSpecialTapSuccesses
        : 0;
      this.aiLearningStats.averageDeltaScorePerSpecialTapSuccess = savedSpecialTapSuccesses > 0
        ? this.aiLearningStats.specialTapDeltaScoreSum / savedSpecialTapSuccesses
        : 0;
      this.aiLearningStats.averageDeltaCoinsPerSpecialTapSuccess = savedSpecialTapSuccesses > 0
        ? this.aiLearningStats.specialTapDeltaCoinsSum / savedSpecialTapSuccesses
        : 0;
      this.aiLearningStats.averageDeltaClearedPerSpecialTapSuccess = savedSpecialTapSuccesses > 0
        ? this.aiLearningStats.specialTapDeltaClearedSum / savedSpecialTapSuccesses
        : 0;
      this.aiLearningStats.averageExploreReward = this.aiLearningStats.exploreActionCount > 0
        ? this.aiLearningStats.exploreRewardSum / this.aiLearningStats.exploreActionCount
        : 0;
      this.aiLearningStats.averageExploitReward = this.aiLearningStats.exploitActionCount > 0
        ? this.aiLearningStats.exploitRewardSum / this.aiLearningStats.exploitActionCount
        : 0;
      const recentExploitAdvantages = Array.isArray(this.aiLearningStats.recentExploitAdvantages)
        ? this.aiLearningStats.recentExploitAdvantages.filter((value) => Number.isFinite(value)).slice(-20)
        : [];
      this.aiLearningStats.recentExploitAdvantages = recentExploitAdvantages;
      this.aiLearningStats.movingAverageExploitAdvantage = recentExploitAdvantages.length > 0
        ? recentExploitAdvantages.reduce((sum, value) => sum + value, 0) / recentExploitAdvantages.length
        : 0;
      if (Array.isArray(this.aiLearningStats.recentEpisodes)) {
        this.aiLearningStats.recentEpisodes = this.aiLearningStats.recentEpisodes.map((entry) => ({
          ...entry,
          episodeReward: Number.isFinite(entry?.episodeReward) ? entry.episodeReward : 0,
          specialTapRewardSum: Number.isFinite(entry?.specialTapRewardSum) ? entry.specialTapRewardSum : 0,
          specialTapDeltaScoreSum: Number.isFinite(entry?.specialTapDeltaScoreSum) ? entry.specialTapDeltaScoreSum : 0,
          specialTapDeltaCoinsSum: Number.isFinite(entry?.specialTapDeltaCoinsSum) ? entry.specialTapDeltaCoinsSum : 0,
          specialTapDeltaClearedSum: Number.isFinite(entry?.specialTapDeltaClearedSum) ? entry.specialTapDeltaClearedSum : 0
        }));
      }
      localStorage.setItem(this.getAiLearningStorageKey(), JSON.stringify({
        qTable: this.aiQTable,
        episodeCount: this.aiEpisodeCount,
        stats: this.aiLearningStats
      }));
      this.debugAiLearning("[AI LEARNING] saved", {
        states: Object.keys(this.aiQTable).length,
        episodes: this.aiEpisodeCount
      });
    } catch (error) {
      console.warn("[AI LEARNING] save failed", error);
    }
  }

  debugLog(...args) {
    if (this.gameplayDebugLogs) {
      console.log(...args);
    }
  }

  debugAiLearning(...args) {
    if (this.aiLearningDebug) {
      console.log(...args);
    }
  }

  isAiBombCancelDebugEnabled() {
    return !!(this.aiBombCancelDebug || this.aiLearningDebug);
  }

  getAiBombCandidates() {
    return this.bombs.filter((bomb) => (
      bomb &&
      !bomb.dead &&
      !bomb.removing &&
      this.findBombAt(bomb.x, bomb.y) === bomb
    ));
  }

  getSequentialClearDebugState() {
    const info = this.pendingClear;
    return {
      hasPendingClear: !!info,
      source: info?.source || null,
      sequentialChain: !!info?.sequentialChain,
      bombCancelled: !!info?.bombCancelled,
      bombCancelPending: !!info?.pendingBombClears?.length,
      nextRemoveIndex: info?.nextRemoveIndex ?? null,
      chainLength: info?.chainLength ?? (info?.targets ? info.targets.length : null),
      targetsRemaining: info?.targets
        ? info.targets.filter((target) => target && !target.dead).length
        : null,
      pendingBombTargets: info?.pendingBombClears
        ? info.pendingBombClears.reduce((count, clear) => count + clear.targets.filter((target) => target && !target.dead).length, 0)
        : null,
      canBombCancel: this.canBombCancelActiveChain()
    };
  }

  describeAiBombTapFailure(bomb = null) {
    if (!bomb) {
      return "no-bomb-candidate";
    }
    if (bomb.dead) {
      return "bomb-dead";
    }
    if (bomb.removing) {
      return "bomb-removing";
    }
    if (this.findBombAt(bomb.x, bomb.y) !== bomb) {
      return "bomb-not-topmost-at-position";
    }
    if (!this.canAcceptBombInput()) {
      return "bomb-input-locked";
    }
    return null;
  }

  logAiBombCancelDebug(event, payload = {}) {
    if (!this.aiAutoPlay || !this.isAiBombCancelDebugEnabled()) {
      return;
    }
    this.aiBombCancelLogSeq += 1;
    console.log("[AI BOMB CANCEL DEBUG]", {
      seq: this.aiBombCancelLogSeq,
      event,
      strategy: this.aiCurrentStrategy || null,
      timeRemaining: Math.round((this.timeRemaining || 0) * 100) / 100,
      actionLock: !!this.actionLock,
      dragging: !!this.dragging,
      aiChainAnimating: !!this.aiChainAnimating,
      ...payload
    });
  }

  logAiBombDecision(event, {
    actionType,
    reason,
    bombCandidates = null,
    selectedBomb = null,
    longestChain = null,
    fastChain = null,
    handleTapResult = "not-run",
    tapExecuted = false,
    explodeBombCalled = false,
    failureReason = null
  } = {}) {
    const candidates = bombCandidates || this.getAiBombCandidates();
    this.logAiBombCancelDebug(event, {
      actionType,
      bombCandidateCount: candidates.length,
      bombSelectionReason: reason,
      selectedBomb: selectedBomb ? {
        id: selectedBomb.id,
        type: selectedBomb.bombType || "normal",
        x: Math.round(selectedBomb.x),
        y: Math.round(selectedBomb.y)
      } : null,
      sequentialClear: this.getSequentialClearDebugState(),
      bombCancelPending: !!this.pendingClear?.pendingBombClears?.length,
      handleTapResult,
      tapExecuted,
      explodeBombCalled,
      failureReason,
      longestChainLength: Array.isArray(longestChain) ? longestChain.length : null,
      fastChainLength: Array.isArray(fastChain) ? fastChain.length : null
    });
  }

  logBlockedAiBombCancelOpportunity(reason) {
    if (!this.aiAutoPlay || !this.isAiBombCancelDebugEnabled()) {
      return;
    }
    const sequentialClear = this.getSequentialClearDebugState();
    if (!sequentialClear.sequentialChain) {
      return;
    }
    const bombCandidates = this.getAiBombCandidates();
    if (!sequentialClear.bombCancelPending && bombCandidates.length === 0) {
      return;
    }
    const key = [
      reason,
      this.pendingClear?.source || "none",
      this.pendingClear?.chainLength ?? "n",
      sequentialClear.bombCancelled ? "cancelled" : "open",
      sequentialClear.bombCancelPending ? "pending" : "no-pending",
      bombCandidates.map((bomb) => bomb.id).join(",")
    ].join("|");
    if (this.aiBombCancelLastWindowKey === key) {
      return;
    }
    this.aiBombCancelLastWindowKey = key;
    const selectedBomb = bombCandidates[0] || null;
    this.logAiBombDecision("ai-step-blocked-during-sequential-clear", {
      actionType: "none",
      reason,
      bombCandidates,
      selectedBomb,
      handleTapResult: "not-run",
      tapExecuted: false,
      explodeBombCalled: false,
      failureReason: selectedBomb
        ? "ai-autoplay-step-returned-before-bomb-action"
        : "no-bomb-candidate-during-sequential-clear"
    });
  }

  tryAiBombCancelDuringSequentialClear() {
    const info = this.pendingClear;
    if (!info || info.source !== "chain" || !info.sequentialChain || info.bombCancelled || info.pendingBombClears?.length) {
      this.aiBombCancelAttemptClear = null;
      this.aiBombCancelAttemptBombId = null;
      return false;
    }
    const bomb = this.findAiBombTarget();
    if (!bomb) {
      return false;
    }
    if (this.aiBombCancelAttemptClear !== info) {
      this.aiBombCancelAttemptClear = info;
      this.aiBombCancelAttemptBombId = null;
    }
    if (this.aiBombCancelAttemptBombId === bomb.id) {
      return false;
    }
    this.aiBombCancelAttemptBombId = bomb.id;
    const beforeBombCancelled = !!info.bombCancelled;
    const beforeBombCancelPending = !!info.pendingBombClears?.length;
    this.explodeBomb(bomb);
    const afterInfo = this.pendingClear;
    const success = !!(
      bomb.dead ||
      afterInfo?.bombCancelled ||
      (!beforeBombCancelPending && afterInfo?.pendingBombClears?.length) ||
      (!beforeBombCancelled && afterInfo?.bombCancelled)
    );
    this.logAiBombDecision("ai-bomb-cancel-attempt", {
      actionType: "bomb-cancel",
      reason: success ? "sequential-clear-bomb-cancel-attempted" : "sequential-clear-bomb-cancel-no-transition",
      bombCandidates: [bomb],
      selectedBomb: bomb,
      handleTapResult: "not-run-direct-explodeBomb",
      tapExecuted: false,
      explodeBombCalled: true,
      failureReason: success ? null : "explodeBomb-did-not-change-cancel-state"
    });
    return true;
  }

  shouldAiLearningAutoRepeat() {
    return !!(
      this.aiAutoPlay &&
      this.aiLearningMode &&
      this.aiLearningAutoRepeat &&
      this.aiEpisodeCount < this.aiLearningMaxEpisodes
    );
  }

  isAiFastTrainingActive() {
    return !!(this.aiFastTrainingMode && this.aiAutoPlay && this.aiLearningMode);
  }

  isAiFastTrainingSimulationActive() {
    return !!(this.isAiFastTrainingActive() && this.state === "playing" && !this.paused);
  }

  clearAiLearningRestartTimer(logStop = false) {
    if (!this.aiLearningRestartTimer) {
      return;
    }
    clearTimeout(this.aiLearningRestartTimer);
    this.aiLearningRestartTimer = null;
    if (logStop) {
      console.log("[AI LEARNING] auto repeat stopped");
    }
  }

  scheduleAiLearningNextEpisode() {
    if (this.aiLearningRestartTimer) {
      return;
    }
    if (!this.shouldAiLearningAutoRepeat()) {
      if (this.aiAutoPlay && this.aiLearningMode && this.aiLearningAutoRepeat && !this.aiLearningAutoRepeatStoppedLogged) {
        console.log("[AI LEARNING] auto repeat stopped");
        this.aiLearningAutoRepeatStoppedLogged = true;
      }
      return;
    }
    this.aiLearningAutoRepeatStoppedLogged = false;
    const restartDelayMs = this.isAiFastTrainingActive() ? 50 : 1200;
    this.aiLearningRestartTimer = setTimeout(() => {
      this.aiLearningRestartTimer = null;
      if (!this.shouldAiLearningAutoRepeat() || this.state !== "result") {
        console.log("[AI LEARNING] auto repeat stopped");
        return;
      }
      console.log("[AI LEARNING] next episode start");
      this.startGame();
    }, restartDelayMs);
    console.log("[AI LEARNING] next episode scheduled");
  }

  pruneAiQTableIfNeeded() {
    const entries = Object.entries(this.aiQTable);
    const maxStates = Math.max(1, this.aiQTableMaxStates || 5000);
    if (entries.length <= maxStates) {
      return;
    }
    const targetSize = Math.max(1, Math.floor(maxStates * 0.9));
    const sorted = entries.sort(([, a], [, b]) => {
      const visitDiff = (a.visits || 0) - (b.visits || 0);
      if (visitDiff !== 0) {
        return visitDiff;
      }
      return (a.lastSeenEpisode || 0) - (b.lastSeenEpisode || 0);
    });
    const removeCount = entries.length - targetSize;
    const removed = sorted.slice(0, removeCount).map(([key]) => key);
    removed.forEach((key) => { delete this.aiQTable[key]; });
    this.debugAiLearning("[AI LEARNING] pruned QTable", {
      before: entries.length,
      after: Object.keys(this.aiQTable).length
    });
    this.debugAiLearning("[AI LEARNING] pruned states", removed);
  }

  getAiLearningStateEntry(stateKey) {
    if (!this.aiQTable[stateKey]) {
      this.aiQTable[stateKey] = {
        actions: {},
        visits: 0,
        lastSeenEpisode: this.aiEpisodeCount
      };
    }
    const entry = this.aiQTable[stateKey];
    if (!entry.actions || typeof entry.actions !== "object") {
      entry.actions = {};
    }
    entry.visits = (entry.visits || 0) + 1;
    entry.lastSeenEpisode = this.aiEpisodeCount;
    return entry;
  }

  getAiLearningEpsilon() {
    const cfg = this.normalizeAiEpsilonConfig(this.aiLearningStats.epsilonConfig);
    this.aiLearningStats.epsilonConfig = cfg;
    const epsilon = Math.max(cfg.min, cfg.start * Math.pow(cfg.decay, this.aiEpisodeCount));
    this.aiLearningStats.lastEpsilon = epsilon;
    return epsilon;
  }

  bucketValue(value, thresholds) {
    for (let i = 0; i < thresholds.length; i += 1) {
      if (value <= thresholds[i]) {
        return i;
      }
    }
    return thresholds.length;
  }

  getAiLearningChainCandidates() {
    const best = this.findBestAiChain();
    const short = this.findFastClearChain();
    const candidates = [];
    if (best.length >= 3) {
      candidates.push({ key: "chain:best", type: "chain", chain: best });
    }
    if (short.length >= 3) {
      candidates.push({ key: "chain:short", type: "chain", chain: short });
    }
    const randomPool = [best, short].filter((chain) => chain.length >= 3);
    if (randomPool.length) {
      const chain = randomPool[Math.floor(Math.random() * randomPool.length)];
      candidates.push({ key: "chain:random", type: "chain", chain });
    }
    return candidates;
  }

  getAiLearningStateFeatures(chainCandidates = this.getAiLearningChainCandidates()) {
    const typeCounts = new Map();
    let myTsumCount = 0;
    for (const tsum of this.tsums) {
      if (tsum.dead || tsum.removing || !this.isTsumInPlayArea(tsum)) {
        continue;
      }
      const typeId = this.boardState.getResolvedType(tsum).id;
      typeCounts.set(typeId, (typeCounts.get(typeId) || 0) + 1);
      if (typeId === this.myTsum.id) {
        myTsumCount += 1;
      }
    }
    const chainLengths = chainCandidates
      .filter((candidate) => candidate.type === "chain")
      .map((candidate) => candidate.chain.length);
    const maxChain = chainLengths.length ? Math.max(...chainLengths) : 0;
    const avgChain = chainLengths.length
      ? chainLengths.reduce((sum, length) => sum + length, 0) / chainLengths.length
      : 0;
    const sortedCounts = [...typeCounts.values()]
      .sort((a, b) => b - a)
      .slice(0, 5)
      .map((count) => this.bucketValue(count, [3, 6, 10, 14]));
    const skillRatio = this.skillSystem.maxCharge > 0
      ? this.skillSystem.charge / this.skillSystem.maxCharge
      : 0;
    return {
      timeBucket: this.bucketValue(this.timeRemaining, [10, 30, 50]),
      scoreBucket: this.bucketValue(this.score, [10000, 50000, 150000, 400000]),
      coinBucket: this.bucketValue(this.coinBonus, [10, 50, 150]),
      fever: this.feverSystem.active ? 1 : 0,
      skillReady: this.skillSystem.ready ? 1 : 0,
      bombBucket: this.bucketValue(this.bombs.filter((bomb) => !bomb.dead).length, [0, 1, 3]),
      typePattern: sortedCounts.join(",") || "none",
      chainCandidateBucket: this.bucketValue(chainCandidates.length, [0, 1, 3, 6]),
      maxChainBucket: this.bucketValue(maxChain, [2, 5, 8, 12]),
      avgChainBucket: this.bucketValue(avgChain, [2, 4, 7, 10]),
      myTsumBucket: this.bucketValue(myTsumCount, [3, 6, 10, 14]),
      skillGaugeBucket: this.skillSystem.ready ? 4 : this.bucketValue(skillRatio, [0.25, 0.5, 0.75])
    };
  }

  buildAiLearningStateKey(chainCandidates = this.getAiLearningChainCandidates()) {
    const f = this.getAiLearningStateFeatures(chainCandidates);
    return [
      `t${f.timeBucket}`,
      `s${f.scoreBucket}`,
      `c${f.coinBucket}`,
      `f${f.fever}`,
      `sk${f.skillReady}`,
      `b${f.bombBucket}`,
      `types:${f.typePattern}`,
      `cc${f.chainCandidateBucket}`,
      `mc${f.maxChainBucket}`,
      `ac${f.avgChainBucket}`,
      `my${f.myTsumBucket}`,
      `g${f.skillGaugeBucket}`
    ].join("|");
  }

  getAiLearningSkillDecisionFeatures() {
    let myTsumCount = 0;
    for (const tsum of this.tsums) {
      if (tsum.dead || tsum.removing || !this.isTsumInPlayArea(tsum)) {
        continue;
      }
      if (this.isMyTsumTypeId(this.boardState.getResolvedType(tsum).id)) {
        myTsumCount += 1;
      }
    }
    return {
      timeBucket: this.bucketValue(this.timeRemaining, [10, 30]),
      fever: this.feverSystem.active ? 1 : 0,
      bombBucket: this.bucketValue(this.bombs.filter((bomb) => !bomb.dead).length, [0, 2]),
      myTsumBucket: this.bucketValue(myTsumCount, [5, 10]),
      skillReady: this.skillSystem.ready ? 1 : 0
    };
  }

  buildAiLearningSkillDecisionStateKey() {
    const f = this.getAiLearningSkillDecisionFeatures();
    return [
      "skillDecision",
      `t${f.timeBucket}`,
      `f${f.fever}`,
      `b${f.bombBucket}`,
      `my${f.myTsumBucket}`,
      `sk${f.skillReady}`
    ].join("|");
  }

  getAiLearningCoronationFreezeDecisionFeatures() {
    const frozenNodes = this.boardState.getFrozenNodesByKind("coronationElsa");
    const frozenCount = frozenNodes.length;
    let maxFreezeLayer = 0;
    for (const node of frozenNodes) {
      const layer = this.boardState.getFrozenEntriesByKind(node, "coronationElsa").length;
      if (layer > maxFreezeLayer) {
        maxFreezeLayer = layer;
      }
    }

    // Approximate connected group sizes by adjacency with the same rule used in coronation tap propagation.
    const byId = new Map(frozenNodes.map((node) => [node.id, node]));
    const seen = new Set();
    let maxConnectedGroupSize = 0;
    for (const node of frozenNodes) {
      if (!node || seen.has(node.id)) {
        continue;
      }
      const queue = [node];
      let size = 0;
      while (queue.length) {
        const current = queue.shift();
        if (!current || seen.has(current.id)) {
          continue;
        }
        seen.add(current.id);
        size += 1;
        for (const candidate of frozenNodes) {
          if (!candidate || seen.has(candidate.id) || candidate.id === current.id || !byId.has(candidate.id)) {
            continue;
          }
          const connectedDistance = Math.max(
            this.boardState.getEffectiveRadius(current) + this.boardState.getEffectiveRadius(candidate) + 3,
            CORONATION_ELSA_ICE_CONNECT_DISTANCE
          );
          if (distance(current.x, current.y, candidate.x, candidate.y) <= connectedDistance) {
            queue.push(candidate);
          }
        }
      }
      if (size > maxConnectedGroupSize) {
        maxConnectedGroupSize = size;
      }
    }

    return {
      timeBucket: this.bucketValue(this.timeRemaining, [10, 30, 50]),
      fever: this.feverSystem.active ? 1 : 0,
      frozenCountBucket: this.bucketValue(frozenCount, [3, 8, 15, 25]),
      maxGroupBucket: this.bucketValue(maxConnectedGroupSize, [2, 5, 10, 18]),
      maxLayerBucket: this.bucketValue(maxFreezeLayer, [1, 2, 3]),
      skillReady: this.skillSystem.ready ? 1 : 0
    };
  }

  buildAiLearningCoronationFreezeDecisionStateKey() {
    const f = this.getAiLearningCoronationFreezeDecisionFeatures();
    return [
      "coronationFreezeDecision",
      `t${f.timeBucket}`,
      `f${f.fever}`,
      `ice${f.frozenCountBucket}`,
      `grp${f.maxGroupBucket}`,
      `lay${f.maxLayerBucket}`,
      `sk${f.skillReady}`
    ].join("|");
  }

  selectAiLearningCoronationFreezeDecisionAction(stateKey) {
    const candidates = [
      { key: "tapFreeze", type: "coronationFreezeDecision" },
      { key: "waitFreeze", type: "coronationFreezeDecision" }
    ];
    const epsilon = this.getAiLearningEpsilon();
    const entry = this.getAiLearningStateEntry(stateKey);
    this.debugAiLearning("[AI LEARNING] coronation freeze decision candidates", candidates.map((candidate) => ({
      key: candidate.key,
      q: entry.actions[candidate.key] || 0
    })), { epsilon });
    if (Math.random() < epsilon) {
      const randomAction = candidates[Math.floor(Math.random() * candidates.length)];
      this.debugAiLearning("[AI LEARNING] coronation freeze decision selected", randomAction.key, "explore");
      return { ...randomAction, selectionMode: "explore" };
    }
    const tapQ = entry.actions.tapFreeze || 0;
    const waitQ = entry.actions.waitFreeze || 0;
    if (Math.abs(tapQ - waitQ) <= 1e-9) {
      const tied = candidates[Math.floor(Math.random() * candidates.length)];
      this.debugAiLearning("[AI LEARNING] coronation freeze decision selected", tied.key, "exploit-tie-break");
      return { ...tied, selectionMode: "exploit" };
    }
    const best = tapQ > waitQ ? candidates[0] : candidates[1];
    this.debugAiLearning("[AI LEARNING] coronation freeze decision selected", best.key, "exploit");
    return { ...best, selectionMode: "exploit" };
  }

  selectAiLearningSkillDecisionAction(stateKey) {
    const candidates = [
      { key: "useSkill", type: "skillDecision" },
      { key: "holdSkill", type: "skillDecision" }
    ];
    const epsilon = this.getAiLearningEpsilon();
    const entry = this.getAiLearningStateEntry(stateKey);
    this.debugAiLearning("[AI LEARNING] skill decision candidates", candidates.map((candidate) => ({
      key: candidate.key,
      q: entry.actions[candidate.key] || 0
    })), { epsilon });
    if (Math.random() < epsilon) {
      const randomAction = candidates[Math.floor(Math.random() * candidates.length)];
      this.debugAiLearning("[AI LEARNING] skill decision selected", randomAction.key, "explore");
      return { ...randomAction, selectionMode: "explore" };
    }
    const useQ = entry.actions.useSkill || 0;
    const holdQ = entry.actions.holdSkill || 0;
    if (Math.abs(useQ - holdQ) <= 1e-9) {
      const tied = candidates[Math.floor(Math.random() * candidates.length)];
      this.debugAiLearning("[AI LEARNING] skill decision selected", tied.key, "exploit-tie-break");
      return { ...tied, selectionMode: "exploit" };
    }
    const best = useQ > holdQ ? candidates[0] : candidates[1];
    this.debugAiLearning("[AI LEARNING] skill decision selected", best.key, "exploit");
    return { ...best, selectionMode: "exploit" };
  }

  getAiLearningActionCandidates(chainCandidates = this.getAiLearningChainCandidates(), options = {}) {
    const candidates = [...chainCandidates];
    const specialTarget = this.findAiSpecialTapTarget({
      excludeCoronationFreezeSpecialTap: !!options.excludeCoronationFreezeSpecialTap
    });
    if (specialTarget) {
      candidates.push({ key: "special:tap", type: "specialTap", specialTarget });
    }
    const bomb = this.findAiBombTarget();
    if (bomb) {
      candidates.push({ key: "bomb:first", type: "bomb", bomb });
    }
    if (this.skillSystem.ready && !options.excludeSkill) {
      candidates.push({ key: "skill", type: "skill" });
    }
    return candidates;
  }

  selectAiLearningAction(stateKey, candidates) {
    if (!candidates.length) {
      return { key: "invalid:none", type: "invalid" };
    }
    const skillSelectionBonus = 0.28;
    const bombSelectionBonus = 0.12;
    const tieTolerance = 1e-9;
    const epsilon = this.getAiLearningEpsilon();
    const entry = this.getAiLearningStateEntry(stateKey);
    const candidateQList = candidates.map((candidate) => ({
      key: candidate.key,
      q: entry.actions[candidate.key] || 0,
      adjustedQ: (entry.actions[candidate.key] || 0)
        + (candidate.type === "skill" && this.skillSystem.ready ? skillSelectionBonus : 0)
        + (candidate.type === "bomb" ? bombSelectionBonus : 0)
    }));
    this.debugAiLearning("[AI LEARNING] candidates", candidateQList, { epsilon });
    if (Math.random() < epsilon) {
      const randomAction = candidates[Math.floor(Math.random() * candidates.length)];
      this.aiLearningEpisodeSelectionCounts.explore += 1;
      this.debugAiLearning("[AI LEARNING] action selected", randomAction.key, "explore");
      return { ...randomAction, selectionMode: "explore" };
    }
    let bestQ = candidateQList[0].adjustedQ;
    let bestIndices = [0];
    let best = candidates[0];
    for (let i = 1; i < candidates.length; i += 1) {
      const q = candidateQList[i].adjustedQ;
      if (q > bestQ + tieTolerance) {
        best = candidates[i];
        bestQ = q;
        bestIndices = [i];
      } else if (Math.abs(q - bestQ) <= tieTolerance) {
        bestIndices.push(i);
      }
    }
    if (bestIndices.length > 1) {
      const pickedIndex = bestIndices[Math.floor(Math.random() * bestIndices.length)];
      best = candidates[pickedIndex];
      this.aiLearningEpisodeSelectionCounts.exploit += 1;
      this.debugAiLearning("[AI LEARNING] action selected", best.key, "exploit-tie-break", {
        adjustedQ: bestQ,
        tied: bestIndices.map((index) => candidates[index].key),
        candidateQList
      });
      return { ...best, selectionMode: "exploit" };
    }
    this.aiLearningEpisodeSelectionCounts.exploit += 1;
    this.debugAiLearning("[AI LEARNING] action selected", best.key, "exploit", { adjustedQ: bestQ, candidateQList });
    return { ...best, selectionMode: "exploit" };
  }

  captureAiLearningSnapshot() {
    return {
      score: this.score,
      coins: this.coinBonus,
      bombs: this.bombs.filter((bomb) => !bomb.dead).length,
      fever: this.feverSystem.active,
      feverGauge: this.feverSystem.gauge,
      combo: this.comboSystem.combo,
      comboTimer: this.comboSystem.timer,
      skillCharge: this.skillSystem.charge,
      skillReady: this.skillSystem.ready,
      totalCleared: this.totalCleared,
      timeRemaining: this.timeRemaining
    };
  }

  applyAiLearningDelayedReward(baseReward) {
    if (!Number.isFinite(baseReward) || !Array.isArray(this.aiLearningDelayedBuffer) || this.aiLearningDelayedBuffer.length === 0) {
      return;
    }
    const decayWeights = [0.35, 0.2, 0.1];
    const rewards = this.aiLearningDelayedBuffer.slice().reverse();
    for (let i = 0; i < rewards.length && i < decayWeights.length; i += 1) {
      const entry = rewards[i];
      if (!entry || !entry.stateKey || !entry.actionKey) {
        continue;
      }
      const delayedReward = baseReward * decayWeights[i];
      if (!Number.isFinite(delayedReward) || delayedReward === 0) {
        continue;
      }
      this.updateAiQValue(entry.stateKey, entry.actionKey, delayedReward, entry.nextStateKey || entry.stateKey);
      this.recordAiLearningRewardBySelection({ selectionMode: entry.selectionMode || null }, delayedReward);
    }
  }

  enqueueAiLearningDelayedTransition(stateKey, actionKey, nextStateKey, selectionMode = null) {
    if (!stateKey || !actionKey) {
      return;
    }
    if (!Array.isArray(this.aiLearningDelayedBuffer)) {
      this.aiLearningDelayedBuffer = [];
    }
    this.aiLearningDelayedBuffer.push({
      stateKey,
      actionKey,
      nextStateKey: nextStateKey || stateKey,
      selectionMode
    });
    const maxSize = Math.max(1, this.aiLearningDelayedBufferSize || 4);
    if (this.aiLearningDelayedBuffer.length > maxSize) {
      this.aiLearningDelayedBuffer = this.aiLearningDelayedBuffer.slice(-maxSize);
    }
  }

  calculateAiLearningReward(before, after, action) {
    if (!before || !after || !action) {
      return 0;
    }
    let reward = 0;
    if (this.aiLearningObjective === "coin") {
      reward += Math.max(0, after.coins - before.coins) * 2.0;
      reward += Math.max(0, after.score - before.score) / 50000;
      reward += Math.max(0, after.totalCleared - before.totalCleared) * 0.05;
      reward += Math.max(0, after.bombs - before.bombs) * 1.5;
      reward += Math.max(0, (after.feverGauge || 0) - (before.feverGauge || 0)) * 0.015;
      reward += Math.max(0, (after.combo || 0) - (before.combo || 0)) * 0.2;
      if (!before.fever && after.fever) {
        reward += 2;
      }
      if ((before.combo || 0) > 0 && (after.combo || 0) === 0 && !after.fever) {
        reward -= 0.4;
      }
      if (!(before.skillReady) && after.skillReady) {
        reward += 0.2;
      }
      if (before.skillReady && after.skillReady && !after.fever) {
        reward += 0.03;
      }
      if ((after.bombs || 0) > 0 && (after.bombs || 0) <= 2) {
        reward += 0.06;
      }
      if ((after.bombs || 0) >= 4) {
        reward -= 0.25 * ((after.bombs || 0) - 3);
      }
      if (action.type === "skill" && action.success) {
        reward += 3.2;
      }
      if (action.type === "bomb" && action.success) {
        reward += 0.35;
      }
      if (action.type === "chain" && action.chainLength >= 3) {
        reward += action.chainLength * 0.1;
      }
      if (action.type === "noop") {
        reward -= 1;
      }
      if (!action.success) {
        reward -= 5;
      }
      reward -= Math.max(0, before.timeRemaining - after.timeRemaining) * 0.15;
      return reward;
    }
    reward += Math.max(0, after.score - before.score) / 1000;
    reward += Math.max(0, after.coins - before.coins) * 0.5;
    reward += Math.max(0, after.totalCleared - before.totalCleared) * 0.2;
    reward += Math.max(0, after.bombs - before.bombs) * 3;
    reward += Math.max(0, (after.feverGauge || 0) - (before.feverGauge || 0)) * 0.04;
    reward += Math.max(0, (after.combo || 0) - (before.combo || 0)) * 0.45;
    if (!before.fever && after.fever) {
      reward += 8;
    }
    if ((before.combo || 0) > 0 && (after.combo || 0) === 0 && !after.fever) {
      reward -= 0.8;
    }
    if (!(before.skillReady) && after.skillReady) {
      reward += 0.5;
    }
    if (before.skillReady && after.skillReady && !after.fever) {
      reward += 0.07;
    }
    if ((after.bombs || 0) > 0 && (after.bombs || 0) <= 2) {
      reward += 0.12;
    }
    if ((after.bombs || 0) >= 4) {
      reward -= 0.5 * ((after.bombs || 0) - 3);
    }
    if (action.type === "skill" && action.success) {
      reward += 6.3;
    }
    if (action.type === "bomb" && action.success) {
      reward += 0.8;
    }
    if (action.type === "chain" && action.chainLength >= 3) {
      reward += action.chainLength;
    }
    if (action.type === "noop") {
      reward -= 1;
    }
    if (!action.success) {
      reward -= 5;
    }
    reward -= Math.max(0, before.timeRemaining - after.timeRemaining) * 0.1;
    return reward;
  }

  getMaxAiQValue(stateKey) {
    const entry = this.aiQTable[stateKey];
    if (!entry || !entry.actions) {
      return 0;
    }
    const values = Object.entries(entry.actions)
      .filter(([actionKey]) => !String(actionKey).startsWith("special:"))
      .map(([, value]) => value)
      .filter((value) => Number.isFinite(value));
    return values.length ? Math.max(...values) : 0;
  }

  updateAiQValue(stateKey, actionKey, reward, nextStateKey) {
    if (!stateKey || !actionKey) {
      return;
    }
    const alpha = 0.15;
    const gamma = 0.9;
    const entry = this.getAiLearningStateEntry(stateKey);
    const current = entry.actions[actionKey] || 0;
    const nextMax = this.getMaxAiQValue(nextStateKey);
    const updated = current + alpha * (reward + gamma * nextMax - current);
    entry.actions[actionKey] = updated;
    this.aiLearningStats.lastReward = reward;
    this.debugAiLearning("[AI LEARNING] q update", {
      stateKey,
      actionKey,
      reward,
      current,
      updated
    });
  }

  calculateAiLearningSkillDecisionReward(before, after, decision) {
    if (!before || !after || !decision) {
      return 0;
    }
    const baseReward = this.calculateAiLearningReward(before, after, {
      key: decision.actionKey,
      type: "skillDecision",
      success: true
    });
    let reward = baseReward * 0.25;
    const scoreDelta = Math.max(0, after.score - before.score);
    const coinDelta = Math.max(0, after.coins - before.coins);
    const clearedDelta = Math.max(0, after.totalCleared - before.totalCleared);
    const keptSkillReady = before.skillReady && after.skillReady;
    const lowOutcome = scoreDelta <= 0 && coinDelta <= 0 && clearedDelta <= 0;
    if (decision.actionKey === "holdSkill" && keptSkillReady && lowOutcome) {
      reward -= this.aiLearningObjective === "coin" ? 0.08 : 0.18;
    }
    if (decision.actionKey === "useSkill" && after.skillReady) {
      reward -= 0.12;
    }
    return reward;
  }

  finalizePendingAiLearningSkillDecision(nextStateKey = null) {
    const pending = this.aiLearningPendingSkillDecision;
    if (!pending || !pending.stateKey || !pending.actionKey || !pending.snapshot) {
      this.aiLearningPendingSkillDecision = null;
      return;
    }
    const after = this.captureAiLearningSnapshot();
    const resolvedNextState = nextStateKey || this.buildAiLearningSkillDecisionStateKey();
    const reward = this.calculateAiLearningSkillDecisionReward(pending.snapshot, after, pending);
    this.updateAiQValue(pending.stateKey, pending.actionKey, reward, resolvedNextState);
    this.recordAiLearningRewardBySelection({ selectionMode: pending.selectionMode || null }, reward);
    this.aiLearningStats.totalReward = (this.aiLearningStats.totalReward || 0) + reward;
    this.debugAiLearning("[AI LEARNING] skill decision reward", {
      action: pending.actionKey,
      reward
    });
    this.aiLearningPendingSkillDecision = null;
  }

  finalizePendingAiLearningCoronationFreezeDecision(nextStateKey = null) {
    const pending = this.aiLearningPendingCoronationFreezeDecision;
    if (!pending || !pending.stateKey || !pending.actionKey || !pending.snapshot) {
      this.aiLearningPendingCoronationFreezeDecision = null;
      return;
    }
    const after = this.captureAiLearningSnapshot();
    const resolvedNextState = nextStateKey || this.buildAiLearningCoronationFreezeDecisionStateKey();
    const baseReward = this.calculateAiLearningReward(pending.snapshot, after, {
      key: pending.actionKey,
      type: "coronationFreezeDecision",
      success: true
    });
    const reward = baseReward * 0.25;
    this.updateAiQValue(pending.stateKey, pending.actionKey, reward, resolvedNextState);
    this.recordAiLearningRewardBySelection({ selectionMode: pending.selectionMode || null }, reward);
    this.aiLearningStats.totalReward = (this.aiLearningStats.totalReward || 0) + reward;
    this.debugAiLearning("[AI LEARNING] coronation freeze decision reward", {
      action: pending.actionKey,
      reward
    });
    this.aiLearningPendingCoronationFreezeDecision = null;
  }

  finalizePendingAiLearningReward(nextStateKey = null) {
    if (!this.aiLastState || !this.aiLastAction || !this.aiLastSnapshot) {
      return;
    }
    const after = this.captureAiLearningSnapshot();
    const resolvedNextState = nextStateKey || this.buildAiLearningStateKey();
    const reward = this.calculateAiLearningReward(this.aiLastSnapshot, after, this.aiLastAction);
    this.updateAiQValue(this.aiLastState, this.aiLastAction.key, reward, resolvedNextState);
    this.applyAiLearningDelayedReward(reward);
    this.enqueueAiLearningDelayedTransition(
      this.aiLastState,
      this.aiLastAction.key,
      resolvedNextState,
      this.aiLastAction.selectionMode || null
    );
    this.aiLearningStats.totalReward = (this.aiLearningStats.totalReward || 0) + reward;
    this.recordAiLearningRewardBySelection(this.aiLastAction, reward);
    if (this.aiLastAction?.type === "specialTap" && this.aiLastAction?.success) {
      this.recordSpecialTapDeltaFromSnapshots(this.aiLastSnapshot, after);
      this.aiLearningEpisodeSpecialTapStats.rewardSum = (this.aiLearningEpisodeSpecialTapStats.rewardSum || 0) + reward;
    }
    this.debugAiLearning("[AI LEARNING] reward", {
      action: this.aiLastAction.key,
      reward
    });
    this.aiLastState = null;
    this.aiLastAction = null;
    this.aiLastSnapshot = null;
  }

  executeAiLearningAction(action) {
    if (!action) {
      return { key: "invalid:none", type: "invalid", success: false };
    }
    if (action.type === "chain") {
      const bombCandidates = this.getAiBombCandidates();
      if (bombCandidates.length > 0) {
        this.logAiBombDecision("ai-learning-action-selected", {
          actionType: "chain",
          reason: `learning-selected-${action.key || "chain"}`,
          bombCandidates,
          selectedBomb: bombCandidates[0],
          longestChain: action.chain || null,
          failureReason: "learning-chain-selected-before-bomb"
        });
      }
      const success = this.startAiChainAnimation(action.chain);
      this.recordAiLearningAction("chain", success);
      return {
        key: action.key,
        type: "chain",
        success,
        chainLength: action.chain ? action.chain.length : 0
      };
    }
    if (action.type === "bomb") {
      const bombCandidates = this.getAiBombCandidates();
      if (!action.bomb || action.bomb.dead) {
        this.logAiBombDecision("ai-learning-bomb-selection-failed", {
          actionType: "bomb",
          reason: `learning-selected-${action.key || "bomb"}-but-target-invalid`,
          bombCandidates,
          selectedBomb: action.bomb || bombCandidates[0] || null,
          handleTapResult: "not-run",
          tapExecuted: false,
          explodeBombCalled: false,
          failureReason: this.describeAiBombTapFailure(action.bomb || bombCandidates[0] || null)
        });
        return { key: action.key, type: "bomb", success: false };
      }
      this.logAiBombDecision("ai-learning-action-selected", {
        actionType: "bomb",
        reason: `learning-selected-${action.key || "bomb"}`,
        bombCandidates,
        selectedBomb: action.bomb,
        handleTapResult: "not-run-direct-explodeBomb",
        tapExecuted: false,
        explodeBombCalled: true
      });
      this.explodeBomb(action.bomb);
      this.aiRunBombUses += 1;
      this.recordAiLearningAction("bomb", true);
      return { key: action.key, type: "bomb", success: true };
    }
    if (action.type === "skill") {
      const success = this.attemptSkillActivation(false);
      if (success) {
        this.aiRunSkillUses += 1;
      }
      this.recordAiLearningAction("skill", success);
      return { key: action.key, type: "skill", success };
    }
    if (action.type === "specialTap") {
      const result = this.tryAiSpecialTap(null, action.specialTarget || null);
      this.recordAiLearningAction("specialTap", result.success);
      return {
        ...result,
        key: action.key || result.key || "special:tap",
        type: "specialTap"
      };
    }
    return { key: action.key || "invalid:unknown", type: "invalid", success: false };
  }

  // Persist minimal progress (coins, plays)
  saveProgress() {
    if (!this.persistenceEnabled) {
      return;
    }
    try {
      const payload = {
        coins: Number.isFinite(this.coins) ? this.coins : 0,
        plays: Number.isFinite(this.plays) ? this.plays : 0,
        skillVisualsEnabled: this.skillVisualsEnabled !== false,
        renderQualityMode: normalizeRenderQualityMode(this.renderQualityMode),
        cheatSettings: normalizeCheatSettings(this.cheatSettings)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      // don't let storage errors break the game
      console.warn('saveProgress failed', err);
    }
  }

  // Compatibility convenience: load progress into instance state
  loadProgress() {
    const s = this.loadSave ? this.loadSave() : { coins: 0, plays: 0 };
    this.coins = Number.isFinite(s.coins) ? s.coins : 0;
    this.plays = Number.isFinite(s.plays) ? s.plays : 0;
    this.skillVisualsEnabled = s.skillVisualsEnabled !== false;
    this.renderQualityMode = normalizeRenderQualityMode(s.renderQualityMode);
    this.cheatSettings = normalizeCheatSettings(s.cheatSettings);
    this.refreshCheatSkillRequirements(true);
    return s;
  }

  isCheatActive() {
    return this.role === "player" && this.cheatSettings?.enabled === true;
  }

  getDefaultSkillCost(characterId = this.myTsum?.id, level = this.selectedSkillLevel) {
    const type = TSUM_TYPES.find((entry) => entry.id === characterId) || this.myTsum;
    const table = type ? SKILL_TABLES[type.skillType] : null;
    return table?.cost?.[clamp(Number(level) || 1, 1, 6) - 1] ?? 10;
  }

  getEffectiveSkillCost(characterId = this.myTsum?.id, pairMode = null, defaultCost = null) {
    const fallback = defaultCost ?? this.getDefaultSkillCost(characterId);
    return resolveSkillCost(this.cheatSettings, characterId, pairMode, fallback);
  }

  refreshCheatSkillRequirements(preserveRatio = true) {
    this.skillSystem?.refreshMaxCharge?.(preserveRatio);
    this.judyNickGaugeManager?.syncMaxCharge?.(preserveRatio);
  }

  updateCheatSettings(patch = {}, options = {}) {
    const previousEnabled = this.cheatSettings?.enabled === true;
    this.cheatSettings = normalizeCheatSettings({
      ...this.cheatSettings,
      ...patch,
      skillCosts: patch.skillCosts ?? this.cheatSettings?.skillCosts,
      coinCorrections: patch.coinCorrections ?? this.cheatSettings?.coinCorrections
    });
    this.cheatSpawnAccumulator = 0;
    this.refreshCheatTsumSizes();
    this.refreshCheatSkillRequirements(options.preserveRatio !== false);
    if (previousEnabled !== this.cheatSettings.enabled && this.state === "playing") {
      this.spawnReplacementTsums();
    }
    this.saveProgress();
    return this.cheatSettings;
  }

  convertBoardToMyTsum() {
    if (!this.isCheatActive() || !this.myTsum || this.state !== "playing" || this.timeUp ||
      this.actionLock || this.pendingClear || this.skillRuntime?.sessions?.length > 0 ||
      this.skillRuntime?.timingPauses?.length > 0 || this.skillRuntime?.isPresentationActive?.()) return 0;
    this.cancelActiveChain();
    const myTypes = this.getCheatMyTsumTypes();
    let count = 0;
    for (const tsum of this.tsums) {
      if (tsum.dead || tsum.removing || tsum.clearOccupying || tsum.isBomb) continue;
      // Replace the base type permanently; retain size, physics and freeze layers.
      this.boardState.transformLayer.delete(tsum.id);
      tsum.type = myTypes[count % myTypes.length];
      count += 1;
    }
    return count;
  }

  getCheatMyTsumTypes() {
    if (this.myTsum.id === "judyNick") {
      return ["judyNickJudy", "judyNickNickMate"].map((id) => TSUM_TYPES.find((type) => type.id === id));
    }
    return [this.myTsum];
  }

  getCheatChainDistanceMultiplier() {
    return this.isCheatActive?.() ? (this.cheatSettings.chainDistanceMultiplier ?? 1) : 1;
  }

  allowsCheatMixedChains() {
    return this.isCheatActive?.() === true && this.cheatSettings.allowMixedChains === true;
  }

  getConfiguredTsumRadius() {
    if (this.autoChainCapacity) return this.autoChainCapacity.radius;
    return this.isCheatActive() ? this.cheatSettings.tsumDiameter / 2 : TSUM_RADIUS;
  }

  refreshCheatTsumSizes() {
    const radius = this.getConfiguredTsumRadius();
    for (const tsum of this.tsums || []) {
      if (tsum?.isBomb) continue;
      const nextRadius = radius * (tsum.isLarge ? LARGE_TSUM_SCALE : 1);
      tsum.baseRadius = nextRadius;
      tsum.radius = nextRadius;
    }
  }

  setCheatSkillCost(characterId, pairMode, value) {
    const key = getSkillCostKey(characterId, pairMode);
    if (!key) return this.cheatSettings;
    return this.updateCheatSettings({
      skillCosts: {
        ...(this.cheatSettings?.skillCosts || {}),
        [key]: value
      }
    });
  }

  setCheatCoinCorrection(characterId, kind, route, value) {
    const key = getCoinCorrectionKey(characterId, kind, route);
    return this.updateCheatSettings({
      coinCorrections: {
        ...(this.cheatSettings?.coinCorrections || {}),
        [key]: value
      }
    });
  }

  getCheatCoinCorrection(kind, route, fallback = 0) {
    if (!this.isCheatActive()) return fallback;
    const key = getCoinCorrectionKey(this.myTsum?.id, kind, route);
    return Object.prototype.hasOwnProperty.call(this.cheatSettings.coinCorrections || {}, key)
      ? this.cheatSettings.coinCorrections[key]
      : fallback;
  }

  getCoinCorrectionControls() {
    const characterId = this.myTsum?.id || "";
    const levelIndex = clamp(Number(this.selectedSkillLevel) || 1, 1, 6) - 1;
    if (characterId === "coingain") {
      return [{ route: "coingainBase", label: "スキル中（0～+30）", defaultValue: 0, hint: "入力値を0～+30の全段階に加算" }];
    }
    const table = SKILL_TABLES[this.myTsum?.skillType] || {};
    const types = [];
    if (characterId === "judyNick") {
      const countTypes = table.countCoinCorrectionTypes?.[levelIndex] || [];
      const controls = countTypes.map((type, index) => ({
        route: `count${index + 1}`,
        label: `スキル中 カウント${index + 1}`,
        defaultValue: parseCoinCorrectionType(type)
      }));
      controls.push({
        route: "overlay",
        label: "スキル中 重ね消去",
        defaultValue: parseCoinCorrectionType(table.overlayCoinCorrectionType?.[levelIndex])
      });
      return controls;
    } else {
      for (const field of [
        "coinCorrectionType",
        "specialBombCoinCorrectionType",
        "manualCoinCorrectionType",
        "diagonalCoinCorrectionType"
      ]) {
        if (table[field]?.[levelIndex]) types.push(table[field][levelIndex]);
      }
    }
    return types.slice(0, 1).map((type) => ({
      route: "default",
      label: `スキル中（既定 ${parseCoinCorrectionType(type)}）`,
      defaultValue: parseCoinCorrectionType(type)
    }));
  }

  toggleCheat() {
    return this.updateCheatSettings({ enabled: !this.cheatSettings?.enabled }).enabled;
  }

  resetCheatSettings() {
    return this.updateCheatSettings(normalizeCheatSettings(), { preserveRatio: true });
  }

  requestCheatSettings() {
    if (!this.isCheatActive()) return false;
    this.onCheatSettingsRequested?.();
    return true;
  }

  // Reset minimal game state (used by menu flows)
  resetGame() {
    resetDopa(this);
    resetLaserWeave(this);
    this.skillRuntime.reset();
    this.boardState.reset();
    this.inputRouter.reset();
    this.paused = false;
    this.timeUp = false;
    this.itemSelection = this.blankItemSelection();
    this.activeItems = this.blankItemSelection();
    this.score = 0;
    this.displayedScore = 0;
    this.timeRemaining = 60;
    this.state = "title";
    this.skillRuntime?.clearHeldFinalBattleHookInput?.();
    this.tsums = [];
    this.bombs = [];
    this.pendingLargeTsumTypes = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.centerMessages = [];
    this.gameFeel?.reset({ skillReady: false });
    this.dragging = false;
    this.chain = [];
    this.chainSet = new Set();
    this.chainRule = null;
    this.aiAutoPlayTimer = 0;
    this.resetAiChainAnimationState();
    this.aiLastState = null;
    this.aiLastAction = null;
    this.aiLastSnapshot = null;
    this.aiLearningPendingSkillDecision = null;
    this.aiLearningPendingCoronationFreezeDecision = null;
    this.aiLearningEpisodeActions = this.createEmptyAiLearningActionCounts();
    this.aiLearningEpisodeSpecialTapStats = this.createEmptyAiLearningSpecialTapStats();
    this.actionLock = false;
    this.pendingClear = null;
    this.pendingChainClearQueue = [];
    this.deferredSkillInput = null;
    this.heldBombInput = null;
    this.consumedPointerIds = new Set();
    this.manualDragPointerId = null;
    this.manualDragPoint = null;
    this.skillChargeFlights = [];
    this.coinFlights = [];
    this.coinBonus = 0;
    this.displayedCoinBonus = 0;
    this.postChainCleanupSessionIds = [];
  }

  // Update stored high score meta (defensive)
  updateHighScore() {
    if (!this.persistenceEnabled) {
      return;
    }
    try {
      const metaKey = STORAGE_KEY + "_meta";
      const raw = localStorage.getItem(metaKey);
      const meta = raw ? JSON.parse(raw) : {};
      meta.highScore = Math.max(meta.highScore || 0, this.score || 0);
      localStorage.setItem(metaKey, JSON.stringify(meta));
    } catch (err) {
      console.warn('updateHighScore failed', err);
    }
  }


  render() {
    const measure = this.chainTelemetry ? performance.now() : 0;
    this.gameFeel?.capturePendingFrame(this.canvas);
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.ui.render(this.ctx);
    drawAutoChain(this.ctx, this);
    drawEvolution(this.ctx, this);
    if (this.chainTelemetry) this.chainTelemetry.sample("renderMs", performance.now() - measure);
  }

  tick(dt, shouldRender = true) {
    if (this.managedLoop && this.chainTelemetry) this.chainTelemetry.frame(performance.now());
    if (this.isAiFastTrainingSimulationActive()) {
      const maxSubsteps = 8;
      const speed = Math.max(1, this.aiFastTrainingSpeed || 1);
      this.aiFastTrainingSimAccumulator = Math.min(
        this.aiFastTrainingSimAccumulator + dt * speed,
        FIXED_STEP * maxSubsteps
      );
      let substeps = 0;
      while (
        this.aiFastTrainingSimAccumulator >= FIXED_STEP &&
        substeps < maxSubsteps &&
        this.isAiFastTrainingSimulationActive()
      ) {
        this.update(FIXED_STEP);
        this.aiFastTrainingSimAccumulator -= FIXED_STEP;
        substeps += 1;
      }
    } else {
      this.aiFastTrainingSimAccumulator = 0;
      this.update(dt);
    }
    if (shouldRender) {
      this.renderAccumulatorMs = Math.min(
        this.renderAccumulatorMs + Math.max(0, Number(dt) || 0) * 1000,
        1000
      );
      if (shouldRenderForQuality(this.renderAccumulatorMs, this.renderQualityMode)) {
        this.render();
        const intervalMs = this.getRenderQualityProfile().renderIntervalMs;
        this.renderAccumulatorMs = intervalMs > 0 ? this.renderAccumulatorMs % intervalMs : 0;
      }
    }
  }

  loop(timestamp) {
    if (this._destroyed) {
      return;
    }
    this.chainTelemetry?.frame(timestamp);
    const dt = Math.min((timestamp - this.lastFrame) / 1000, 0.05);
    this.lastFrame = timestamp;
    this.tick(dt, true);
    if (!this._destroyed) {
      this._rafId = requestAnimationFrame((ts) => this.loop(ts));
    }
  }

// (skill helpers moved to the end of the file)

  getPointerPosition(event, rect = null) {
    const canvasRect = rect || this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - canvasRect.left) / canvasRect.width) * this.width,
      y: ((event.clientY - canvasRect.top) / canvasRect.height) * this.height
    };
  }

  disableAiModesForStrongestMode() {
    this.aiAutoPlay = false;
    this.aiLearningMode = false;
    this.aiLearningAutoRepeat = false;
    this.aiTrainingMode = false;
    this.aiFastTrainingMode = false;
    this.cancelAiChainAnimation();
    this.clearAiLearningRestartTimer(true);
    this.aiLearningPendingSkillDecision = null;
    this.aiLearningPendingCoronationFreezeDecision = null;
    this.aiFastTrainingSimAccumulator = 0;
  }

  disableStrongestModeForAi() {
    this.strongestModeEnabled = false;
    this.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
    this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
    this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
    this.resetStrongestModeCoronationElsaSettleOpportunityState();
    this.resetStrongestModeCoronationElsaIceTapReadiness();
    this.resetStrongestModeCoronationElsaTracePlan();
  }

  startStrongestAutoStartIfRequested() {
    if (!this.strongestAutoStartRequested || (!this.coronationElsaDebug && !this.coronationElsaPerf)) {
      return;
    }
    this.strongestAutoStartRequested = false;
    const coronationElsaIndex = TSUM_TYPES.findIndex((type) => type.id === "coronationElsa");
    if (coronationElsaIndex >= 0) {
      this.selectedMyTsumIndex = coronationElsaIndex;
      this.myTsum = TSUM_TYPES[coronationElsaIndex];
      this.skillSystem.configure(this.myTsum, this.selectedSkillLevel);
    }
    this.itemSelection = this.blankItemSelection();
    this.disableAiModesForStrongestMode();
    this.strongestModeEnabled = true;
    if (this.state !== "playing") {
      this.startGame({ skipProgressSave: true });
      this.disableAiModesForStrongestMode();
      this.strongestModeEnabled = true;
    }
    this.logCodexCoronationPayload("[CODEXLOG STRONGEST AUTOSTART]", {
      enabled: this.strongestModeEnabled,
      state: this.state,
      myTsumId: this.myTsum?.id || null,
      coronationElsaDebug: this.coronationElsaDebug,
      aiAutoPlay: this.aiAutoPlay,
      aiLearningMode: this.aiLearningMode,
      aiLearningAutoRepeat: this.aiLearningAutoRepeat,
      aiTrainingMode: this.aiTrainingMode,
      aiFastTrainingMode: this.aiFastTrainingMode
    });
  }

  onPointerDown(event) {
    unlockLaserWeaveAudio(this);
    if (!this.inputEnabled) {
      return;
    }
    const pos = this.getPointerPosition(event);
    if (this.manualDragPointerId === null) {
      this.dragPointer = pos;
      this.manualDragPoint = null;
      this.manualDragPointerId = event.pointerId;
    }
    if (this.canvas.setPointerCapture) {
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch (error) {
      }
    }

    if (this.state === "title") {
      this.handleTitlePointer(pos);
      return;
    }
    if (this.state === "items") {
      this.handleItemsPointer(pos);
      return;
    }
    if (this.state === "result") {
      this.handleResultPointer(pos);
      return;
    }
    if (this.state !== "playing") {
      return;
    }
    if (rectContains(PAUSE_BUTTON_RECT, pos.x, pos.y)) {
      this.togglePause();
      return;
    }
    if (this.paused) {
      if (rectContains(this.getPauseSkillVisualToggleRect(), pos.x, pos.y)) {
        this.toggleSkillVisuals();
      } else if (rectContains(this.getPauseCheatToggleRect(), pos.x, pos.y)) {
        this.toggleCheat();
      } else if (rectContains(this.getPauseCheatSettingsRect(), pos.x, pos.y)) {
        this.requestCheatSettings();
      }
      return;
    }
    if (rectContains(SELECT_TSUM_BUTTON_RECT, pos.x, pos.y)) {
      if (this.battleController?.active) {
        this.battleController.abortBattle();
      }
      this.itemSelection = this.blankItemSelection();
      this.state = "title";
      this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
      return;
    }
    if (rectContains(DECOR_BUTTON_RECT, pos.x, pos.y)) {
      this.triggerFan();
      return;
    }
    if (this.myTsum?.id === 'paperFold' && [AI_AUTO_BUTTON_RECT, AI_LEARNING_BUTTON_RECT, AI_LEARNING_REPEAT_BUTTON_RECT, STRONGEST_MODE_BUTTON_RECT].some(rect => rectContains(rect, pos.x, pos.y))) {
      this.pushCenterMessage('ペーパーフォールドは手動操作専用です', '#ffffff', 1);
      return;
    }
    if (this.tdkDefinition?.id === this.myTsum?.id && !this.tdkDefinition.modes.cpu && [AI_AUTO_BUTTON_RECT, AI_LEARNING_BUTTON_RECT, AI_LEARNING_REPEAT_BUTTON_RECT].some(rect => rectContains(rect, pos.x, pos.y))) {
      this.pushCenterMessage('TDK: CPU未対応', '#ffffff', 1);
      return;
    }
    if (this.tdkDefinition?.id === this.myTsum?.id && !this.tdkDefinition.modes.strongest && rectContains(STRONGEST_MODE_BUTTON_RECT, pos.x, pos.y)) {
      this.pushCenterMessage('TDK: 最強モード未対応', '#ffffff', 1);
      return;
    }
    if (!this.battleContext?.active && rectContains(AI_AUTO_BUTTON_RECT, pos.x, pos.y)) {
      this.aiAutoPlay = !this.aiAutoPlay;
      if (this.aiAutoPlay) {
        this.disableStrongestModeForAi();
      } else {
        this.cancelAiChainAnimation();
        this.clearAiLearningRestartTimer(true);
        this.aiLearningPendingSkillDecision = null;
        this.aiLearningPendingCoronationFreezeDecision = null;
      }
      this.noteAction();
      console.log(`[AI] auto play ${this.aiAutoPlay ? "ON" : "OFF"}`);
      return;
    }
    if (!this.battleContext?.active && rectContains(STRONGEST_MODE_BUTTON_RECT, pos.x, pos.y)) {
      this.strongestModeEnabled = !this.strongestModeEnabled;
      if (this.strongestModeEnabled) {
        this.disableAiModesForStrongestMode();
      } else {
        this.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
        this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
        this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
        this.resetStrongestModeCoronationElsaSettleOpportunityState();
        this.resetStrongestModeCoronationElsaIceTapReadiness();
        this.resetStrongestModeCoronationElsaTracePlan();
      }
      this.noteAction();
      return;
    }
    if (!this.battleContext?.active && rectContains(AI_LEARNING_BUTTON_RECT, pos.x, pos.y)) {
      this.aiLearningMode = !this.aiLearningMode;
      this.aiLastState = null;
      this.aiLastAction = null;
      this.aiLastSnapshot = null;
      this.aiLearningPendingSkillDecision = null;
      this.aiLearningPendingCoronationFreezeDecision = null;
      this.aiLearningDelayedBuffer = [];
      if (this.aiLearningMode) {
        this.disableStrongestModeForAi();
      } else {
        this.clearAiLearningRestartTimer(true);
      }
      this.noteAction();
      console.log(`[AI LEARNING] ${this.aiLearningMode ? "ON" : "OFF"}`);
      return;
    }
    if (!this.battleContext?.active && rectContains(AI_LEARNING_REPEAT_BUTTON_RECT, pos.x, pos.y)) {
      this.aiLearningAutoRepeat = !this.aiLearningAutoRepeat;
      if (this.aiLearningAutoRepeat) {
        this.disableStrongestModeForAi();
      } else {
        this.clearAiLearningRestartTimer(true);
      }
      this.noteAction();
      console.log(`[AI LEARNING] auto repeat ${this.aiLearningAutoRepeat ? "ON" : "OFF"}`);
      return;
    }
    if (this.timeUp && !this.dragging) {
      return;
    }
    if (this.isCoingainInputLocked()) {
      this.cancelActiveInputForCoingainLock();
      return;
    }
    if (this.skillRuntime.captureHeldFinalBattleHookInput(pos, event.pointerId)) {
      return;
    }
    if (pointInCircle(SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5, SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h * 0.5, SKILL_BUTTON_RECT.w * 0.5, pos.x, pos.y)) {
      this.noteAction();
      this.attemptSkillActivation(false, this.getJudyNickSkillButtonModeAt(pos));
      return;
    }
    if (this.deferredSkillInput) {
      return;
    }
    if (getPaperFold(this)) {
      if (this.manualDragPointerId === event.pointerId) this.skillRuntime.dispatchTap(pos);
      return;
    }
    // A stationary contact must not own bomb input. Only an active trace does.
    const bomb = this.findBombAt(pos.x, pos.y);
    if (bomb && this.canAcceptBombInput() && !this.heldBombInput) {
      this.heldBombInput = { bomb, pointerId: event.pointerId };
      this.noteAction();
      return;
    }
    if (this.manualDragPointerId !== event.pointerId || this.heldBombInput || this.dragging || this.isGameplayInputLocked({ ignoreActionLock: true })) {
      return;
    }
    if (!this.actionLock && this.inputRouter.beginBubbleGesture(pos, event.pointerId)) {
      this.manualDragPoint = pos;
      this.noteAction();
      return;
    }
    if (!this.actionLock && this.inputRouter.handleTap(pos)) {
      this.noteAction();
      return;
    }
    if (this.actionLock && !this.canQueueChainDuringActiveClear()) {
      return;
    }
    if (bomb) {
      return;
    }
    this.manualDragPoint = pos;
    if (this.inputRouter.handleChainStart(pos)) {
      this.noteAction();
      return;
    }
    const tsum = this.findChainStartTsumAt(pos.x, pos.y);
    if (tsum) {
      if (!this.startChain(tsum, pos)) this.chainTelemetry?.count("startFailures");
    } else {
      this.chainTelemetry?.count("startFailures");
    }
  }

  canQueueChainDuringActiveClear() {
    return !!(
      this.actionLock &&
      this.pendingClear &&
      this.pendingClear.sequentialChain &&
      this.pendingClear.source === "chain"
    );
  }

  canBombCancelActiveChain() {
    return !!(
      this.pendingClear &&
      this.pendingClear.sequentialChain &&
      this.pendingClear.source === "chain" &&
      !this.pendingClear.bombCancelled
    );
  }

  canAcceptBombInput({ allowDeferred = false } = {}) {
    if (this.state !== "playing" || this.paused || this.timeUp || this.dragging || (!allowDeferred && this.deferredSkillInput) ||
      this.isCoingainInputLocked() || this.isGameplayInputLocked({ ignoreActionLock: true })) return false;
    if (!this.actionLock) return true;
    return ["chain", "bomb", "freeze", "bubble"].includes(this.pendingClear?.source);
  }

  resetAiChainAnimationState() {
    this.aiChainAnimating = false;
    this.aiPendingChain = [];
    this.aiChainStepIndex = 0;
    this.aiChainStepTimer = 0;
    this.aiChainFinishing = false;
  }

  cancelAiChainAnimation() {
    if (!this.aiChainAnimating) {
      return;
    }
    if (this.dragging) {
      this.dragging = false;
      this.chain.forEach((tsum) => { tsum.inChain = false; });
      this.chain = [];
      this.chainSet = new Set();
      this.chainTypeId = null;
      this.chainRule = null;
      this.chainBacktrackArmed = false;
      this.chainSelectedAt?.clear();
    }
    this.resetAiChainAnimationState();
    console.log("[AI] chain animation cancelled");
  }

  processDragPoint(pos, manualChainOnly = false, extendManualChain = true) {
    this.dragPointer = pos;
    if (this.state === "playing" && !this.paused && !this.isCoingainInputLocked()) {
      if (!manualChainOnly && this.inputRouter.handleDrag(pos)) {
        this.noteAction();
        return true;
      }
      if (extendManualChain && this.dragging) {
        this.noteAction();
        this.extendChain(pos);
      }
    }
    return false;
  }

  getManualDragPoints(event, rect) {
    const coalescedEvents = typeof event.getCoalescedEvents === "function"
      ? event.getCoalescedEvents()
      : [];
    const events = coalescedEvents.length > 0 ? coalescedEvents : [event];
    const points = events.map((sample) => this.getPointerPosition(sample, rect));
    const endPoint = this.getPointerPosition(event, rect);
    const lastPoint = points[points.length - 1];
    if (!lastPoint || lastPoint.x !== endPoint.x || lastPoint.y !== endPoint.y) {
      points.push(endPoint);
    }
    return points;
  }

  canFollowManualChain() {
    return this.state === "playing" && !this.paused && (!this.timeUp || this.dragging) &&
      !this.heldBombInput && !this.deferredSkillInput && !this.isCoingainInputLocked() &&
      !this.isGameplayInputLocked({ ignoreActionLock: true }) &&
      (this.dragging || !this.actionLock || this.canQueueChainDuringActiveClear());
  }

  advanceManualChainSegment(from, to) {
    if (!this.dragging) {
      if (from.x === to.x && from.y === to.y) return null;
      const { hits } = collectSegmentCandidates(
        from, to, this.tsums,
        (tsum) => this.getBodyRadius(tsum) * CHAIN_INPUT_TUNING.startRadiusScale,
        (tsum) => this.isManualChainTarget(tsum) && !isLaserWeaveHeld(this, tsum)
      );
      for (const { node, entry } of hits) {
        const contact = { x: from.x + (to.x - from.x) * entry, y: from.y + (to.y - from.y) * entry };
        if (!this.startChain(node, contact)) continue;
        return this.extendChainSegment(contact, to);
      }
      return null;
    }
    return this.extendChainSegment(from, to);
  }

  updateHeldChainAfterPhysics(previousPositions) {
    const pos = this.manualDragPoint;
    if (!pos || this.manualDragPointerId == null || this.aiChainAnimating ||
      getPaperFold(this) || this.chainRule?.mode === "finalBattleHook" || !this.canFollowManualChain()) return;
    if (!this.dragging) {
      const tsum = this.findChainStartTsumAt(pos.x, pos.y);
      if (tsum) this.startChain(tsum, pos);
      return;
    }
    if (this.extendChainSegment(pos, pos, 1, { previousPositions }).added) this.noteAction();
  }

  onPointerMove(event) {
    if (getPaperFold(this) && event.pointerId !== this.manualDragPointerId) return;
    if (this.heldBombInput) return;
    if (this.manualDragPointerId !== null && event.pointerId !== this.manualDragPointerId) {
      return;
    }
    if (this.deferredSkillInput) {
      return;
    }
    const measure = this.chainTelemetry ? performance.now() : 0;
    const rect = this.canvas.getBoundingClientRect();
    const pos = this.getPointerPosition(event, rect);
    if (getPaperFold(this)) {
      if (this.state === 'playing' && !this.paused && !this.isGameplayInputLocked({ ignoreActionLock: true })) {
        for (const point of this.getManualDragPoints(event, rect)) this.skillRuntime.dispatchDrag(point);
        this.manualDragPoint = pos;
        this.dragPointer = pos;
        this.noteAction();
      }
      return;
    }
    const moveDistance = this.manualDragPoint ? distance(this.manualDragPoint.x, this.manualDragPoint.y, pos.x, pos.y) : 0;
    this.inputRouter.trackBubbleGesture(pos, event.pointerId);
    const isManualGesture = this.manualDragPoint && this.manualDragPointerId === event.pointerId;
    if (!isManualGesture) {
      this.processDragPoint(pos);
      this.chainTelemetry?.move(measure, 1, moveDistance, performance.now() - measure, 0, 0, 0, 0);
      return;
    }
    if (this.processDragPoint(pos, false, false) || !this.canFollowManualChain()) {
      this.manualDragPoint = pos;
      this.chainTelemetry?.move(measure, 1, moveDistance, performance.now() - measure, 0, 0, 0, 0);
      return;
    }
    const points = this.getManualDragPoints(event, rect);
    const totals = { examined: 0, added: 0, crossed: 0, rejected: 0 };
    let previous = this.manualDragPoint;
    for (const point of points) {
      const result = this.advanceManualChainSegment(previous, point);
      previous = point;
      if (!result) continue;
      totals.examined += result.examined;
      totals.added += result.added;
      totals.crossed += result.crossed;
      totals.rejected += result.rejected;
    }
    this.manualDragPoint = pos;
    this.dragPointer = pos;
    if (this.dragging) this.noteAction();
    this.chainTelemetry?.move(measure, points.length, moveDistance, performance.now() - measure,
      totals.examined, totals.added, totals.crossed, totals.rejected);
  }

  onPointerUp(event) {
    if (this.consumedPointerIds?.delete(event.pointerId)) {
      if (this.manualDragPointerId === event.pointerId) {
        this.manualDragPointerId = null;
        this.manualDragPoint = null;
      }
      this.skillRuntime.releaseHeldFinalBattleHookInput(event.pointerId);
      if (event.type === "pointercancel" && this.deferredSkillInput) {
        this.deferredSkillInput.chain = null;
        this.deferredSkillInput.bomb = null;
      }
      return;
    }
    if (this.heldBombInput?.pointerId === event.pointerId) {
      const held = this.heldBombInput;
      this.heldBombInput = null;
      if (this.manualDragPointerId === event.pointerId) {
        this.manualDragPointerId = null;
        this.manualDragPoint = null;
      }
      if (event.type !== "pointercancel" && this.canAcceptBombInput()) {
        this.explodeBomb(held.bomb);
      }
      return;
    }
    if (event.pointerId !== this.manualDragPointerId) {
      return;
    }
    this.dragPointer = this.getPointerPosition(event);
    const finalSegmentStart = this.manualDragPoint;
    this.manualDragPoint = null;
    this.manualDragPointerId = null;
    this.skillRuntime.releaseHeldFinalBattleHookInput(event.pointerId);
    if (this.deferredSkillInput) {
      if (event.type === "pointercancel") {
        this.deferredSkillInput.chain = null;
        this.deferredSkillInput.bomb = null;
      }
      return;
    }
    if (this.state === "playing" && this.isCoingainInputLocked()) {
      return;
    }
    if (getPaperFold(this) && event.type === "pointercancel") {
      const d = getPaperFold(this).data;
      if (d.phase === 'drawing') { cancelPaperTrace(d); d.phase = 'ready'; }
      return;
    }
    if (this.paused && getPaperFold(this)) return;
    if (this.state === "playing" && this.inputRouter.handlePointerUp(this.dragPointer)) {
      return;
    }
    if (this.state === "playing" && this.inputRouter.finishBubbleGesture(
      this.dragPointer,
      event.pointerId,
      event.type === "pointercancel"
    )) {
      return;
    }
    if (this.state === "playing") {
      if (event.type === "pointercancel") {
        if (this.dragging) this.cancelActiveChain();
        return;
      }
      if (finalSegmentStart && this.canFollowManualChain()) {
        let previous = finalSegmentStart;
        for (const point of this.getManualDragPoints(event, this.canvas.getBoundingClientRect())) {
          if (previous.x !== point.x || previous.y !== point.y) this.advanceManualChainSegment(previous, point);
          previous = point;
        }
      }
      if (this.dragging) this.finishChain();
    }
  }

  handleTitlePointer(pos) {
    if (this.advancedSettingsOpen) {
      this.handleAdvancedSettingsPointer(pos);
      return;
    }
    if (rectContains(ADVANCED_SETTINGS_RECTS.entry, pos.x, pos.y)) {
      this.openAdvancedSettings();
      return;
    }
    const pageButtons = this.getTitlePageButtonRects();
    if (rectContains(pageButtons.previous, pos.x, pos.y)) {
      this.changeTitleCharacterPage(-1);
      return;
    }
    if (rectContains(pageButtons.next, pos.x, pos.y)) {
      this.changeTitleCharacterPage(1);
      return;
    }
    const modeRects = this.getTitleModeRects();
    if (rectContains(modeRects.solo, pos.x, pos.y)) {
      this.battleController?.setMode("solo");
      return;
    }
    if (rectContains(modeRects.battle, pos.x, pos.y)) {
      this.battleController?.setMode("battle");
      return;
    }
    if (rectContains(this.getTitleSkillVisualToggleRect(), pos.x, pos.y)) {
      this.toggleSkillVisuals();
      return;
    }
    if (rectContains(this.getTitleRenderQualityRect(), pos.x, pos.y)) {
      this.cycleRenderQualityMode();
      return;
    }
    if (rectContains(this.getTitleCheatToggleRect(), pos.x, pos.y)) {
      this.toggleCheat();
      return;
    }
    if (rectContains(this.getTitleCheatSettingsRect(), pos.x, pos.y)) {
      this.requestCheatSettings();
      return;
    }
    const selectable = this.getTitleCharacterPageTypes();
    const charRects = this.getTitleCharacterRects();
    for (let i = 0; i < charRects.length; i += 1) {
      if (rectContains(charRects[i], pos.x, pos.y)) {
        const selected = selectable[i];
        this.selectedMyTsumIndex = Math.max(0, TSUM_TYPES.findIndex((type) => type.id === selected.id));
        this.myTsum = TSUM_TYPES[this.selectedMyTsumIndex];
        if (this.myTsum.id === "autoChain") this.selectedSkillLevel = 6;
        this.skillSystem.configure(this.myTsum, this.selectedSkillLevel);
        return;
      }
    }

    const levelButtons = this.getLevelButtonRects();
    if (this.myTsum?.id === "autoChain" &&
      (rectContains(levelButtons.minus, pos.x, pos.y) || rectContains(levelButtons.plus, pos.x, pos.y))) return;
    if (rectContains(levelButtons.minus, pos.x, pos.y)) {
      this.selectedSkillLevel = clamp(this.selectedSkillLevel - 1, 1, 6);
      this.skillSystem.configure(TSUM_TYPES[this.selectedMyTsumIndex], this.selectedSkillLevel);
      return;
    }
    if (rectContains(levelButtons.plus, pos.x, pos.y)) {
      this.selectedSkillLevel = clamp(this.selectedSkillLevel + 1, 1, 6);
      this.skillSystem.configure(TSUM_TYPES[this.selectedMyTsumIndex], this.selectedSkillLevel);
      return;
    }
    if (rectContains(this.getTitlePlayRect(), pos.x, pos.y)) {
      this.itemSelection = this.blankItemSelection();
      this.state = "items";
      this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
    }
  }

  handleItemsPointer(pos) {
    if (rectContains(this.getItemsRenderQualityRect(), pos.x, pos.y)) {
      this.cycleRenderQualityMode();
      return;
    }
    if (rectContains(this.getItemsBackRect(), pos.x, pos.y)) {
      if (this.battleController) {
        this.battleController.returnToTitle();
      } else {
        this.state = "title";
        this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
      }
      return;
    }
    if (rectContains(this.getItemsPlayRect(), pos.x, pos.y)) {
      if (this.getSelectedItemCost() <= this.coins) {
        this.debugLog?.('プレイボタンクリック - アイテム選択:', this.itemSelection);
        if (this.battleController) {
          this.battleController.startSelectedMode();
        } else {
          this.startGame();
        }
      }
      return;
    }
    const itemRects = this.getItemRects();
    for (let i = 0; i < itemRects.length; i += 1) {
      if (!rectContains(itemRects[i], pos.x, pos.y)) {
        continue;
      }
      const item = ITEM_DEFS[i];
      const already = this.itemSelection[item.key];
      if (item.key === "reduce") {
        this.itemSelection.reduce3 = false;
      } else if (item.key === "reduce3") {
        this.itemSelection.reduce = false;
      }
      this.debugLog?.(`アイテムクリック: ${item.key}, 既選択: ${already}, locked: ${this.isItemLocked(item.key)}, cost: ${item.cost}`);
      if (already) {
        this.itemSelection[item.key] = false;
        this.debugLog?.(`${item.key} を未選択に`);
        return;
      }
      if (this.isItemLocked(item.key)) {
        this.debugLog?.(`${item.key} はロックされています`);
        return;
      }
      if (this.getSelectedItemCost() + item.cost <= this.coins) {
        this.itemSelection[item.key] = true;
        this.debugLog?.(`${item.key} を選択しました。更新後のアイテム:`, this.itemSelection);
      } else {
        this.debugLog?.(`${item.key} はコストが足りません。必要: ${item.cost}, 現在のコスト: ${this.getSelectedItemCost()}, 所持: ${this.coins}`);
      }
      return;
    }
  }

  handleResultPointer(pos) {
    if (rectContains(this.getResultRetryRect(), pos.x, pos.y)) {
      if (this.battleStats && this.battleController) {
        this.battleController.prepareRematch();
      }
      this.itemSelection = this.blankItemSelection();
      this.state = "items";
      this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
      return;
    }
    if (rectContains(this.getResultTitleRect(), pos.x, pos.y)) {
      if (this.battleController) {
        this.battleController.returnToTitle();
        return;
      }
      this.itemSelection = this.blankItemSelection();
      this.state = "title";
      this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
    }
  }

  getTitleCharacterRects() {
    const count = this.getTitleCharacterPageTypes().length;
    const cols = 5;
    const w = 62;
    const h = 62;
    const gapX = 5;
    const gapY = 8;
    const totalWidth = cols * w + Math.max(0, cols - 1) * gapX;
    const startX = (WIDTH - totalWidth) * 0.5;
    const startY = 228;
    return Array.from({ length: count }, (_, i) => ({
      x: startX + (i % cols) * (w + gapX),
      y: startY + Math.floor(i / cols) * (h + gapY),
      w,
      h
    }));
  }

  openAdvancedSettings() {
    this.advancedSettingsOpen = true;
    this.advancedSettingsSection = "developer";
    this.otherDebugExpanded = false;
    this.syncChainTelemetry();
  }

  closeAdvancedSettings() {
    this.advancedSettingsOpen = false;
    this.syncChainTelemetry();
  }

  handleAdvancedSettingsPointer(pos) {
    const hit = (rect) => rectContains(rect, pos.x, pos.y);
    if (hit(ADVANCED_SETTINGS_RECTS.close)) return this.closeAdvancedSettings();
    for (const section of ["game", "display", "developer"]) {
      if (hit(ADVANCED_SETTINGS_RECTS[section])) {
        this.advancedSettingsSection = section;
        return;
      }
    }
    if (this.advancedSettingsSection === "display") {
      if (hit(ADVANCED_SETTINGS_RECTS.renderQuality)) this.cycleRenderQualityMode();
      return;
    }
    if (this.advancedSettingsSection !== "developer") return;
    const currentDebugId = orderDebugEntries(DEBUG_ENTRIES)[0]?.id;
    if (currentDebugId === "chainTelemetry" && hit(ADVANCED_SETTINGS_RECTS.telemetry)) {
      this.setChainTelemetryEnabled(!this.advancedSettings.chainTelemetryEnabled);
    } else if (currentDebugId === "chainTelemetry" && hit(ADVANCED_SETTINGS_RECTS.overlay)) {
      this.setChainTelemetryOverlay(!this.advancedSettings.chainTelemetryOverlay);
    } else if (currentDebugId === "chainTelemetry" && hit(ADVANCED_SETTINGS_RECTS.reset)) {
      this.chainTelemetry?.reset();
    } else if (hit(ADVANCED_SETTINGS_RECTS.other)) {
      this.otherDebugExpanded = !this.otherDebugExpanded;
    }
  }

  syncChainTelemetry() {
    const enabled = this.role === "player" &&
      isChainTelemetryEnabled(this.advancedSettings, this.chainTelemetryQueryForced);
    if (enabled && !this.chainTelemetry) this.chainTelemetry = new ChainTelemetry();
    if (!enabled && this.chainTelemetry) {
      this.chainTelemetry.hide();
      this.chainTelemetry = null;
    }
    if (this.chainTelemetry) {
      if (this.advancedSettings?.chainTelemetryOverlay && !this.advancedSettingsOpen) this.chainTelemetry.show();
      else this.chainTelemetry.hide();
    }
    if (this.role === "player" && typeof window !== "undefined") window.chainTelemetry = this.chainTelemetry;
    return enabled;
  }

  setChainTelemetryEnabled(enabled) {
    this.advancedSettings ||= loadAdvancedSettings(null);
    this.advancedSettings.chainTelemetryEnabled = enabled === true;
    saveAdvancedSettings(this.advancedSettingsStorage, this.advancedSettings);
    return this.syncChainTelemetry();
  }

  setChainTelemetryOverlay(visible) {
    this.advancedSettings ||= loadAdvancedSettings(null);
    this.advancedSettings.chainTelemetryOverlay = visible === true;
    saveAdvancedSettings(this.advancedSettingsStorage, this.advancedSettings);
    this.syncChainTelemetry();
    return this.advancedSettings.chainTelemetryOverlay;
  }

  getTitleCharacterPageCount() {
    return Math.max(1, Math.ceil(this.getSelectableTsumTypes().length / TITLE_TSUMS_PER_PAGE));
  }

  getTitleCharacterPage() {
    return clamp(this.titleCharacterPage || 0, 0, this.getTitleCharacterPageCount() - 1);
  }

  getTitleCharacterPageTypes() {
    const start = this.getTitleCharacterPage() * TITLE_TSUMS_PER_PAGE;
    return this.getSelectableTsumTypes().slice(start, start + TITLE_TSUMS_PER_PAGE);
  }

  getTitlePageButtonRects() {
    return {
      previous: { x: 5, y: 256, w: 31, h: 76 },
      next: { x: WIDTH - 36, y: 256, w: 31, h: 76 }
    };
  }

  changeTitleCharacterPage(delta) {
    const current = this.getTitleCharacterPage();
    this.titleCharacterPage = clamp(current + delta, 0, this.getTitleCharacterPageCount() - 1);
  }

  getLevelButtonRects() {
    return {
      minus: { x: 48, y: 374, w: 52, h: 42 },
      plus: { x: WIDTH - 100, y: 374, w: 52, h: 42 }
    };
  }

  getTitlePlayRect() {
    return { x: 93, y: 644, w: 228, h: 64 };
  }

  getTitleSkillVisualToggleRect() {
    return { x: 48, y: 542, w: 160, h: 34 };
  }

  getTitleRenderQualityRect() {
    return { x: 216, y: 542, w: 150, h: 34 };
  }

  getTitleCheatToggleRect() {
    return { x: 48, y: 582, w: 160, h: 38 };
  }

  getTitleCheatSettingsRect() {
    return { x: 216, y: 582, w: 150, h: 38 };
  }

  getPauseSkillVisualToggleRect() {
    return { x: 92, y: 278, w: 230, h: 48 };
  }

  getPauseCheatToggleRect() {
    return { x: 48, y: 344, w: 160, h: 48 };
  }

  getPauseCheatSettingsRect() {
    return { x: 216, y: 344, w: 150, h: 48 };
  }

  getTitleModeRects() {
    return {
      solo: { x: 48, y: 478, w: 150, h: 34 },
      battle: { x: 216, y: 478, w: 150, h: 34 }
    };
  }

  getItemRects() {
    const rects = [];
    const startX = 27;
    const startY = 229;
    const colGap = 9;
    const rowGap = 10;
    const w = 83;
    const h = 118;
    for (let i = 0; i < ITEM_DEFS.length; i += 1) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      rects.push({
        x: startX + col * (w + colGap),
        y: startY + row * (h + rowGap),
        w,
        h
      });
    }
    return rects;
  }

  getItemsBackRect() {
    return { x: 28, y: 644, w: 126, h: 64 };
  }

  getItemsRenderQualityRect() {
    return { x: 92, y: 582, w: 230, h: 38 };
  }

  getItemsPlayRect() {
    return { x: 170, y: 644, w: 216, h: 64 };
  }

  getResultRetryRect() {
    return { x: 72, y: 604, w: 270, h: 52 };
  }

  getResultTitleRect() {
    return { x: 118, y: 666, w: 178, h: 40 };
  }

  getSelectedItemCost() {
    return ITEM_DEFS.reduce((sum, item) => sum + (this.itemSelection[item.key] ? item.cost : 0), 0);
  }

  isItemLocked(key) {
    if (key === "reduce") {
      return !!this.itemSelection.reduce3;
    }
    if (key === "reduce3") {
      return !!this.itemSelection.reduce;
    }
    return false;
  }

  getNamineSkillDuration(level) {
    return 3 + clamp(level, 1, 6) * 0.5;
  }

  isNamineLinkActive() {
    return this.namineSkillTimer > 0;
  }

  getSelectableTsumTypes() {
    return TSUM_TYPES.filter((type) => type.selectable !== false && type.skillType !== "auxiliary");
  }

  getBoardTypeLimit(items = this.activeItems || this.itemSelection) {
    if (items?.reduce3) {
      return 3;
    }
    if (items?.reduce) {
      return 4;
    }
    return 5;
  }

  getPairBoardTypes(maxTypes = this.getBoardTypeLimit()) {
    const pairJudy = TSUM_TYPES.find((type) => type.id === "judyNickJudy");
    const pairNick = TSUM_TYPES.find((type) => type.id === "judyNickNickMate");
    return this.getFixedBoardTypes([pairJudy, pairNick], maxTypes);
  }

  getFixedBoardTypes(requiredTypes, maxTypes) {
    const subIds = FIXED_SUB_TSUM_IDS_BY_MY_TSUM[this.myTsum.id]?.[maxTypes];
    if (!subIds) {
      throw new Error(`No fixed sub-Tsum board selection for ${this.myTsum.id} (${maxTypes} types)`);
    }

    const subTypes = subIds.map((id) => TSUM_TYPES.find((type) => type.id === id));
    const boardTypes = [...requiredTypes, ...subTypes];
    if (subTypes.some((type) => !type) || boardTypes.length !== maxTypes || !areBoardTypesColorCompatible(boardTypes)) {
      throw new Error(`Invalid fixed sub-Tsum board selection for ${this.myTsum.id} (${maxTypes} types)`);
    }
    return boardTypes;
  }

  getBoardTypes(maxTypes = this.getBoardTypeLimit()) {
    if (this.myTsum.id === "judyNick") {
      return this.getPairBoardTypes(maxTypes);
    }
    return this.getFixedBoardTypes([this.myTsum], maxTypes);
  }

  getBoardWeights(typeCount = this.availableTypes?.length || this.getBoardTypeLimit()) {
    if (typeCount <= 0) {
      return [];
    }
    if (this.myTsum.id === "judyNick") {
      if (typeCount === 3) {
        return [0.25, 0.25, 0.5];
      }
      if (typeCount === 4) {
        return [0.2, 0.2, 0.3, 0.3];
      }
      if (typeCount === 5) {
        return [0.18, 0.18, 0.2133, 0.2133, 0.2134];
      }
    } else {
      if (typeCount === 3) {
        return [0.5, 0.25, 0.25];
      }
      if (typeCount === 4) {
        return [0.4, 0.2, 0.2, 0.2];
      }
      if (typeCount === 5) {
        return [0.3, 0.175, 0.175, 0.175, 0.175];
      }
    }
    return Array.from({ length: typeCount }, () => 1 / typeCount);
  }

  isMyTsumTypeId(typeId) {
    if (this.myTsum.id === "judyNick") {
      return typeId === "judyNickJudy" || typeId === "judyNickNickMate";
    }
    return typeId === this.myTsum.id;
  }

  getActiveSkillSession(skillId) {
    return this.skillRuntime.getSessionsByHandlerId(skillId)[0] || null;
  }

  getJudyNickSession() {
    return this.getActiveSkillSession("judyNick");
  }

  getCoingainSession() {
    return this.getActiveSkillSession("coingain");
  }

  getCoingainData() {
    return this.getCoingainSession()?.data || null;
  }

  isCoingainCountingActive() {
    const data = this.getCoingainData();
    return !!data && data.countingActive !== false && data.phase !== COINGAIN_PHASE.INTRO && data.phase !== COINGAIN_PHASE.COMPLETE;
  }

  getCoingainCoinThreshold(stage = null) {
    const currentStage = Math.max(0, Math.floor(stage ?? this.getCoingainData()?.coinStage ?? 0));
    return 10 + currentStage * 10;
  }

  getCoingainCorrectionType(stage = null) {
    const requestedStage = clamp(
      Math.floor(stage ?? this.getCoingainData()?.coinStage ?? 0),
      0,
      COINGAIN_MAX_CORRECTION_STAGE
    );
    for (let candidate = requestedStage; candidate >= 0; candidate -= 1) {
      const key = `correction_${candidate}`;
      if (COIN_CORRECTION_TABLE[key]) {
        return key;
      }
    }
    return DEFAULT_COIN_CORRECTION_TYPE;
  }

  getCoingainStatus() {
    const session = this.getCoingainSession();
    const data = session?.data;
    if (!data || data.phase === COINGAIN_PHASE.COMPLETE) {
      return null;
    }
    const coinStage = clamp(Math.floor(data.coinStage || 0), 0, COINGAIN_MAX_CORRECTION_STAGE);
    const coinThreshold = this.getCoingainCoinThreshold(coinStage);
    const initialDurationMs = Math.max(1, data.initialDurationMs || 1);
    const effectRemainingMs = Math.max(0, data.effectRemainingMs || 0);
    return {
      active: true,
      phase: data.phase,
      coinStage,
      coinCount: Math.max(0, Math.floor(data.coinCount || 0)),
      coinThreshold,
      lotteryRemainder: Math.max(0, Math.floor(data.lotteryCount || 0)) % COINGAIN_LOTTERY_CLEAR_INTERVAL,
      pendingLotteryCount: Array.isArray(data.lotteryQueue) ? data.lotteryQueue.length : 0,
      lotteryDrawCount: Math.max(0, Math.floor(data.lotteryDrawCount || 0)),
      totalCleared: Math.max(0, Math.floor(data.totalCleared || 0)),
      remainingSec: effectRemainingMs / 1000,
      initialDurationSec: initialDurationMs / 1000,
      remainingRatio: clamp(effectRemainingMs / initialDurationMs, 0, 1),
      showFloorGauge: data.phase === COINGAIN_PHASE.ACTIVE && data.effectStarted,
      coinFlashRatio: clamp((data.coinFlashMs || 0) / 450, 0, 1)
    };
  }

  isCoingainTimerPaused() {
    const data = this.getCoingainData();
    return !!data && (
      data.phase === COINGAIN_PHASE.INTRO ||
      data.phase === COINGAIN_PHASE.LOTTERY ||
      data.phase === COINGAIN_PHASE.MINI_RESTORE ||
      data.phase === COINGAIN_PHASE.RESTORE
    );
  }

  isCoingainLotteryActive() {
    return this.getCoingainData()?.phase === COINGAIN_PHASE.LOTTERY;
  }

  getCoingainLotteryDisplay() {
    const data = this.getCoingainData();
    const lottery = data?.currentLottery;
    if (!data || data.phase !== COINGAIN_PHASE.LOTTERY || !lottery) {
      return null;
    }
    const durationMs = COINGAIN_LOTTERY_DURATION_MS;
    const elapsedMs = clamp(durationMs - Math.max(0, data.phaseRemainingMs || 0), 0, durationMs);
    return {
      active: true,
      mode: lottery.resultShown ? "result" : "roulette",
      outcomeType: lottery.type,
      progress: clamp(elapsedMs / COINGAIN_LOTTERY_SPIN_MS, 0, 1),
      rotation: elapsedMs * 0.022
    };
  }

  isCoingainInputLocked() {
    return this.isCoingainTimerPaused();
  }

  isCoingainPhysicsPaused() {
    return this.getCoingainData()?.phase === COINGAIN_PHASE.INTRO;
  }

  isCoingainSpawnPaused() {
    return this.getCoingainData()?.phase === COINGAIN_PHASE.INTRO;
  }

  cancelActiveInputForCoingainLock() {
    if (!this.dragging && (!Array.isArray(this.chain) || this.chain.length === 0)) {
      return;
    }
    this.dragging = false;
    this.chain.forEach((tsum) => { tsum.inChain = false; });
    this.chain = [];
    this.chainSet = new Set();
    this.chainTypeId = null;
    this.chainRule = null;
    this.chainBacktrackArmed = false;
    this.chainSelectedAt?.clear();
  }

  cancelActiveChain() {
    this.dragging = false;
    (this.chain || []).forEach((tsum) => { tsum.inChain = false; });
    this.chain = [];
    this.chainSet = new Set();
    this.chainTypeId = null;
    this.chainRule = null;
    this.chainBacktrackArmed = false;
    this.chainSelectedAt?.clear();
    this.gameFeel?.setChain(0);
  }

  finishActiveChainForCoingainLottery() {
    if (!this.dragging || !Array.isArray(this.chain) || this.chain.length < 2) {
      return false;
    }
    this.finishChain();
    return true;
  }

  getTargetBodyCount() {
    if (this.autoChainCapacity) return this.autoChainCapacity.count;
    let targetBodyCount = TARGET_TSUM_COUNT;
    if (this.isCheatActive?.()) {
      targetBodyCount = this.cheatSettings.boardTarget === CHEAT_SPECIAL.UNLIMITED
        ? Infinity
        : this.cheatSettings.boardTarget;
    } else {
      const data = this.getCoingainData();
      if (data?.miniActive) {
        targetBodyCount = skillValue("coingain", "miniTargetCount", data.level || this.selectedSkillLevel) || 90;
      }
    }
    if (this.getActiveSkillSession?.("perfumeAlice")) {
      return targetBodyCount + PERFUME_ALICE_TARGET_TSUM_BONUS;
    }
    return targetBodyCount;
  }

  applyCoingainMiniScaleToBody(body, session = this.getCoingainSession()) {
    if (!body || body.dead || !session?.data?.miniActive) {
      return;
    }
    const scale = skillValue("coingain", "miniScale", session.level || this.selectedSkillLevel) || 0.8;
    this.boardState.setScaleModifier({
      sessionId: session.id,
      nodeIds: [body.id],
      scale,
      radiusScale: scale
    });
  }

  applyCoingainMiniScaleToCurrentBodies(session = this.getCoingainSession()) {
    if (!session?.data?.miniActive) {
      return;
    }
    for (const body of this.getPhysicsBodies()) {
      this.applyCoingainMiniScaleToBody(body, session);
    }
  }

  clearCoingainMiniScale(session = this.getCoingainSession()) {
    if (!session) {
      return;
    }
    this.boardState.clearScaleBySource(session.id);
  }

  applyCoingainGlowToCurrentMyTsums(session = this.getCoingainSession()) {
    if (!session) {
      return;
    }
    const ids = getLiveTsums(this, (tsum) => this.isMyTsumTypeId(this.boardState.getResolvedType(tsum).id))
      .map((tsum) => tsum.id);
    if (!ids.length) {
      return;
    }
    this.boardState.addSpecialChainNodes(ids, {
      sessionId: session.id,
      kind: COINGAIN_SPECIAL_CHAIN_KIND,
      splashRadius: NAMINE_SPLASH_RADIUS
    });
  }

  removeBombsDirectly(bombs = []) {
    const removed = [];
    const seen = new Set();
    for (const bomb of bombs) {
      if (!bomb || bomb.dead || seen.has(bomb.id)) {
        continue;
      }
      seen.add(bomb.id);
      bomb.dead = true;
      removed.push(bomb);
      this.createShockwave(bomb.x, bomb.y, "rgba(255,210,72,0.45)", 4, 8, 0.22, 145);
      this.spawnExplosionSparks(bomb.x, bomb.y, BOMB_DATA[bomb.bombType]?.color || "#ffd66e", 8);
    }
    if (removed.length) {
      this.bombs = this.bombs.filter((bomb) => !bomb.dead);
    }
    return removed;
  }

  recordCoingainClear(info = {}, resolvedClearCount = 0) {
    const session = this.getCoingainSession();
    const data = session?.data;
    if (!data || data.countingActive === false) {
      return;
    }
    const clearCount = Math.max(0, Math.floor(info.coingainCountOverride ?? resolvedClearCount ?? 0));
    if (clearCount <= 0) {
      return;
    }
    const bombCount = Math.max(0, Math.floor(info.coingainBombCount || 0));
    data.totalCleared = Math.max(0, (data.totalCleared || 0) + clearCount);
    if (bombCount > 0) {
      const extendMs = (skillValue("coingain", "bombExtendSec", session.level) || 0) * 1000 * bombCount;
      data.effectRemainingMs = Math.max(0, (data.effectRemainingMs || 0) + extendMs);
      this.addFloatingText(WIDTH * 0.5, FIELD_TOP + 112, `+${(extendMs / 1000).toFixed(1)}s`, "#ffe487", 18, 0.58);
    }

    data.lotteryCount = Math.max(0, (data.lotteryCount || 0) + clearCount);
    while (data.lotteryCount >= COINGAIN_LOTTERY_CLEAR_INTERVAL) {
      data.lotteryCount -= COINGAIN_LOTTERY_CLEAR_INTERVAL;
      data.lotteryQueue.push({ id: data.nextLotteryId++ });
    }

    data.coinCount = Math.max(0, (data.coinCount || 0) + clearCount);
    while (data.coinStage < COINGAIN_MAX_CORRECTION_STAGE) {
      const threshold = this.getCoingainCoinThreshold(data.coinStage);
      if (data.coinCount < threshold) {
        break;
      }
      data.coinCount -= threshold;
      data.coinStage += 1;
      data.coinFlashMs = 450;
    }
    if (data.coinStage >= COINGAIN_MAX_CORRECTION_STAGE) {
      data.coinStage = COINGAIN_MAX_CORRECTION_STAGE;
      data.coinCount = Math.min(data.coinCount, this.getCoingainCoinThreshold(data.coinStage));
    }
  }

  recordCoingainDirectBombOnlyClear(bombs, x = WIDTH * 0.5, y = FIELD_CENTER_Y) {
    const clearCount = Array.isArray(bombs) ? bombs.length : 0;
    if (clearCount <= 0) {
      return 0;
    }
    this.totalCleared += clearCount;
    this.feverSystem.addClears(clearCount);
    const correctionType = this.getCoingainCorrectionType();
    this.addCoinBonus(this.getCoinsByClearCount(clearCount, this.myTsum.id, correctionType));
    this.comboSystem.recordAction();
    this.addFloatingText(x, y + 6, `${clearCount}`, "#fff4b8", 40, 0.8);
    this.recordCoingainClear({ coingainBombCount: clearCount }, clearCount);
    this.queueNaturalLargeTsum({
      source: "coingainBombOnly",
      physicalTsumCount: 0,
      effectiveClearCount: clearCount,
      clearedTypeCandidates: []
    });
    this.spawnReplacementTsums();
    return clearCount;
  }

  getJudyNickCountStage() {
    return clamp(this.getJudyNickSession()?.data?.countStage || 1, 1, 10);
  }

  getJudyNickReadySkillMode(preferredMode = null) {
    if (this.myTsum.id !== "judyNick" || !this.judyNickGaugeManager) {
      return null;
    }
    return this.judyNickGaugeManager.activateSkill(preferredMode);
  }

  getJudyNickSkillButtonModeAt(pos) {
    if (this.myTsum.id !== "judyNick") {
      return null;
    }
    const centerX = SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5;
    const centerY = SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h * 0.5;
    return (pos.x - centerX) + (pos.y - centerY) <= 0 ? "judy" : "nick";
  }

  isSkillReadyForActivation() {
    if (getAutoChainSession(this)) return false;
    if (this.myTsum.id === "judyNick") {
      return !!this.getJudyNickReadySkillMode();
    }
    if (
      this.myTsum.id === FINAL_BATTLE_HOOK_TYPE_ID
      && this.skillRuntime?.isFinalBattleHookActive?.()
    ) {
      return false;
    }
    if (this.myTsum.id === "coingain" && this.getCoingainSession()) {
      return false;
    }
    return this.skillSystem.ready;
  }

  getJudyNickSkillStatus() {
    const session = this.getJudyNickSession();
    if (!session) {
      return null;
    }
    const durationSec = skillValue("judyNick", "durationSec", session.level || this.selectedSkillLevel);
    const remainingSec = Math.max(0, session.remainingMs / 1000);
    const countStage = clamp(session.data?.countStage || 1, 1, 10);
    return {
      active: true,
      currentMode: session.data?.currentMode || "judy",
      durationSec,
      remainingSec,
      remainingRatio: durationSec > 0 ? clamp(remainingSec / durationSec, 0, 1) : 0,
      countStage,
      countLabel: countStage >= 10 ? "COUNT MAX" : `COUNT ${countStage}`
    };
  }

  isGastonLoopActive() {
    const session = this.getActiveSkillSession("gaston");
    return !!session?.data?.loopActive;
  }

  getCurrentGameplayPauseState() {
    if (this.dopaFlight) return { clockPaused: true, physicsPaused: true };
    const pauseState = resolveGameplayPauseState({
      pendingClear: this.pendingClear,
      coingainClockPaused: this.isCoingainTimerPaused(),
      coingainPhysicsPaused: this.isCoingainPhysicsPaused(),
      skillTimingState: this.skillRuntime?.getTimingPauseState?.() || null
    });
    if (isLaserWeaveFiring(this) || getEvolution(this)?.data.event || getEvolution(this)?.data.queue.length) pauseState.clockPaused = true;
    if (paperPhysicsPaused(this)) pauseState.physicsPaused = true;
    return pauseState;
  }

  getCurrentGameplayDelta(dt, pauseState = this.getCurrentGameplayPauseState()) {
    return getGameplayClockDelta(dt, pauseState);
  }

  isSkillPresentationActive() {
    return !!this.skillRuntime?.isPresentationActive?.();
  }

  getSkillPresentationState() {
    return this.skillRuntime?.getPresentationState?.() || null;
  }

  getSkillVisualState() {
    const presentation = this.skillRuntime?.getPresentationState?.();
    if (presentation) {
      const durationMs = Math.max(0, presentation.durationMs || 0);
      return {
        skillId: presentation.skillId,
        kind: "presentation",
        elapsedMs: clamp(durationMs - Math.max(0, presentation.remainingMs || 0), 0, durationMs),
        durationMs,
        activationData: presentation.presentationData ?? presentation.activationData ?? null,
        sequenceId: presentation.sequenceId || 0,
        centers: [],
        targetIds: []
      };
    }

    const clearVisual = this.pendingClear?.visual;
    if (clearVisual?.skillId && clearVisual.durationMs > 0) {
      const durationMs = clearVisual.durationMs;
      const remainingMs = Math.max(0, (this.pendingClear.timer || 0) * 1000);
      return {
        skillId: clearVisual.skillId,
        kind: clearVisual.kind,
        elapsedMs: clamp(durationMs - remainingMs, 0, durationMs),
        durationMs,
        activationData: clearVisual.activationData || null,
        sequenceId: clearVisual.sequenceId || 0,
        centers: (clearVisual.centers || []).map((center) => ({ ...center })),
        targetIds: (clearVisual.targetIds || []).slice()
      };
    }

    const pause = this.skillRuntime?.getVisualTimingState?.();
    if (!pause?.skillId || !(pause.durationMs > 0)) {
      return null;
    }
    return {
      skillId: pause.skillId,
      kind: pause.kind,
      elapsedMs: clamp(pause.durationMs - Math.max(0, pause.remainingMs || 0), 0, pause.durationMs),
      durationMs: pause.durationMs,
      activationData: pause.activationData || null,
      sequenceId: pause.sequenceId || 0,
      centers: (pause.centers || []).map((center) => ({ ...center })),
      targetIds: (pause.targetIds || []).slice()
    };
  }

  getSkillActiveVisualState() {
    return this.skillRuntime?.getActiveVisualState?.() || null;
  }

  isGameplayInputLocked({ ignoreActionLock = false } = {}) {
    return paperLocked(this) || evolutionLocked(this) || isLaserWeaveFiring(this) || (!!getLaserWeaveSession(this) && !!this.pendingClear) || !!this.dopaFlight || !!this.pendingClear?.meta?.dopa ||
      (!ignoreActionLock && !!this.actionLock) || !!this.skillRuntime?.isInputLocked?.();
  }

  beginDeferredSkillInput() {
    if (this.deferredSkillInput) return null;
    if (!this.dragging && !this.heldBombInput && !this.pendingClear?.sequentialChain) return null;
    const presentation = SKILL_TIMING_TABLE[this.myTsum.id]?.presentation;
    const moving = this.skillVisualsEnabled === false || presentation?.pausePhysics === false;
    const deferred = {
      skillId: this.myTsum.id,
      moving,
      ready: false,
      activationStarted: false,
      chain: this.dragging ? this.chain.slice() : null,
      chainWasValid: this.dragging && this.chain.length >= 3,
      bomb: this.heldBombInput?.bomb || null,
      bombPointerId: this.heldBombInput?.pointerId ?? null,
      clear: null,
      clearQueue: [],
      startedTargetIds: new Set()
    };
    if (this.dragging) this.cancelActiveChain();
    if (deferred.bomb) this.heldBombInput = null;
    if ((deferred.chain || deferred.bomb) && this.manualDragPointerId !== null) {
      this.consumedPointerIds?.add(this.manualDragPointerId);
    }
    if (deferred.bombPointerId !== null) this.consumedPointerIds?.add(deferred.bombPointerId);
    if (!moving && this.pendingClear?.sequentialChain) {
      deferred.clear = this.pendingClear;
      deferred.clearQueue = this.pendingChainClearQueue;
      deferred.startedTargetIds = new Set(this.pendingClear.targets.filter((target) => target.removing || target.dead).map((target) => target.id));
      this.pendingClear = null;
      this.pendingChainClearQueue = [];
      this.actionLock = false;
    }
    this.deferredSkillInput = deferred;
    return deferred;
  }

  restoreDeferredSkillInput(deferred) {
    if (!deferred || this.deferredSkillInput !== deferred) return;
    this.deferredSkillInput = null;
    if (deferred.clear) {
      this.pendingClear = deferred.clear;
      this.pendingChainClearQueue = deferred.clearQueue;
      this.actionLock = true;
    }
    if (deferred.chain) {
      this.dragging = true;
      this.chain = deferred.chain;
      this.chainSet = new Set(deferred.chain.map((tsum) => tsum.id));
      deferred.chain.forEach((tsum) => { tsum.inChain = true; });
      this.chainTypeId = this.boardState.getResolvedType(deferred.chain[0])?.id || null;
      this.chainRule = this.getChainBehaviorForStart(deferred.chain[0]);
    }
    if (deferred.bomb) this.heldBombInput = { bomb: deferred.bomb, pointerId: deferred.bombPointerId ?? this.manualDragPointerId };
    if (deferred.bombPointerId != null) this.consumedPointerIds?.delete(deferred.bombPointerId);
    if (this.manualDragPointerId !== null) this.consumedPointerIds?.delete(this.manualDragPointerId);
  }

  moveActiveClearAsideForSkill(skillId) {
    const deferred = this.deferredSkillInput;
    if (!deferred || deferred.skillId !== skillId) return;
    deferred.activationStarted = true;
    if (!this.pendingClear) return;
    if (!deferred.clear) {
      deferred.clear = this.pendingClear;
      deferred.clearQueue = this.pendingChainClearQueue;
      deferred.startedTargetIds = new Set(this.pendingClear.targets.filter((target) => target.removing || target.dead).map((target) => target.id));
    }
    this.pendingClear = null;
    this.pendingChainClearQueue = [];
    this.actionLock = false;
  }

  excludeDeferredClearTargets(targets) {
    const deferred = this.deferredSkillInput;
    if (!deferred || !targets?.length) return;
    const taken = new Set(targets.filter((target) => !deferred.startedTargetIds.has(target.id)).map((target) => target.id));
    this.pruneDeferredClearTargets(taken);
    for (const target of targets) {
      if (taken.has(target.id)) {
        target.clearOccupying = false;
        target.inChain = false;
      }
    }
  }

  pruneDeferredClearTargets(taken) {
    const deferred = this.deferredSkillInput;
    const info = deferred?.clear;
    if (!taken.size) return;
    const prune = (entry) => {
      if (entry.sequentialSplashGroupsByTrigger) {
        for (const [key, group] of entry.sequentialSplashGroupsByTrigger) {
          if (taken.has(key)) {
            for (const target of group) {
              if (!deferred.startedTargetIds.has(target.id)) taken.add(target.id);
            }
            entry.sequentialSplashGroupsByTrigger.delete(key);
          }
        }
      }
      const primary = entry.sequentialPrimaryTargets || entry.targets;
      const removedBeforeCursor = primary.slice(0, entry.nextRemoveIndex || 0).filter((target) => taken.has(target.id)).length;
      entry.targets = entry.targets.filter((target) => !taken.has(target.id));
      entry.sequentialPrimaryTargets = primary.filter((target) => !taken.has(target.id));
      entry.nextRemoveIndex = Math.max(0, (entry.nextRemoveIndex || 0) - removedBeforeCursor);
      entry.chainLength = entry.targets.length;
      if (entry.sequentialSplashGroupsByTrigger) {
        for (const [key, group] of entry.sequentialSplashGroupsByTrigger) {
          entry.sequentialSplashGroupsByTrigger.set(key, group.filter((target) => !taken.has(target.id)));
        }
      }
    };
    if (info) prune(info);
    deferred.clearQueue = deferred.clearQueue.filter((entry) => {
      prune(entry);
      return entry.targets.length > 0;
    });
    if (info && !info.targets.length && !info.pendingBombClears?.length) deferred.clear = null;
  }

  runDeferredInputAction(action, deferred) {
    if (!this.pendingClear) {
      action();
      return;
    }
    const primary = this.pendingClear;
    const primaryQueue = this.pendingChainClearQueue;
    this.pendingClear = null;
    this.pendingChainClearQueue = [];
    this.actionLock = false;
    try {
      action();
      deferred.clear = this.pendingClear;
      deferred.clearQueue = this.pendingChainClearQueue;
    } finally {
      this.pendingClear = primary;
      this.pendingChainClearQueue = primaryQueue;
      this.actionLock = true;
    }
  }

  updateDeferredSkillInput(dt) {
    const deferred = this.deferredSkillInput;
    if (!deferred?.ready) return;
    const skillBusy = !!(this.skillRuntime?.pendingActivation || this.skillRuntime?.timingPauses?.length || this.pendingClear);
    const taken = new Set([deferred.clear, ...deferred.clearQueue]
      .filter(Boolean)
      .flatMap((entry) => entry.targets)
      .filter((target) => (target.dead || target.removing) && !deferred.startedTargetIds.has(target.id))
      .map((target) => target.id));
    this.pruneDeferredClearTargets(taken);
    if (!deferred.clear && deferred.clearQueue.length && (deferred.moving || !skillBusy)) {
      const next = deferred.clearQueue.shift();
      const primary = this.pendingClear;
      const primaryQueue = this.pendingChainClearQueue;
      this.pendingClear = null;
      this.pendingChainClearQueue = deferred.clearQueue;
      this.clearPipeline.prepareSequentialChainClear(next);
      deferred.clear = this.pendingClear;
      deferred.clearQueue = this.pendingChainClearQueue;
      deferred.startedTargetIds = new Set(deferred.clear.targets.filter((target) => target.removing || target.dead).map((target) => target.id));
      this.pendingClear = primary;
      this.pendingChainClearQueue = primaryQueue;
      this.actionLock = !!(primary || deferred.clear);
    }
    if (deferred.moving || !skillBusy) {
      if (deferred.chain && !deferred.clear && (deferred.activationStarted || !this.pendingClear)) {
        const chain = deferred.chain.filter((tsum) => tsum && !tsum.dead && !tsum.removing && this.tsums.includes(tsum));
        deferred.chain = null;
        if (chain.length && deferred.chainWasValid) {
          this.runDeferredInputAction(() => {
            if (!this.inputRouter?.handleChainCommit?.(chain)) {
              this.resolveChain(chain, { committedBeforeSkill: true });
            }
          }, deferred);
        }
      }
      if (deferred.bomb && !deferred.clear && (deferred.activationStarted || !this.pendingClear)) {
        const bomb = deferred.bomb;
        deferred.bomb = null;
        if (!bomb.dead && this.bombs.includes(bomb)) {
          this.runDeferredInputAction(() => this.explodeBomb(bomb), deferred);
        }
      }
    }
    if (deferred.clear && (deferred.moving || !skillBusy)) {
      if (!this.pendingClear) {
        this.pendingClear = deferred.clear;
        this.pendingChainClearQueue = deferred.clearQueue;
        deferred.clear = null;
        deferred.clearQueue = [];
        this.actionLock = true;
      } else if (deferred.moving) {
        const primary = this.pendingClear;
        const primaryQueue = this.pendingChainClearQueue;
        this.pendingClear = deferred.clear;
        this.pendingChainClearQueue = deferred.clearQueue;
        if (!this.clearPipeline.updateSequentialChainClear(deferred.clear, dt)) {
          deferred.clear.timer -= dt;
          if (deferred.clear.timer <= 0) this.finalizePendingClear(deferred.clear);
        }
        if (this.pendingClear) {
          for (const target of this.pendingClear.targets) {
            if (target.removing || target.dead) deferred.startedTargetIds.add(target.id);
          }
        }
        deferred.clear = this.pendingClear;
        deferred.clearQueue = this.pendingChainClearQueue;
        this.pendingClear = primary;
        this.pendingChainClearQueue = primaryQueue;
        this.actionLock = !!(primary || deferred.clear);
      }
    }
    if (deferred.activationStarted && !deferred.chain && !deferred.bomb && !deferred.clear && !deferred.clearQueue.length && !skillBusy) {
      this.deferredSkillInput = null;
    }
  }

  getLiliaSession() {
    return this.getActiveSkillSession(LILIA_TYPE_ID);
  }

  getLiliaController() {
    return this.getLiliaSession()?.data?.controller || null;
  }

  isLiliaBat(tsum) {
    return isLiliaBatNode(tsum, this.getLiliaController());
  }

  getLiliaRenderPosition(tsum) {
    return this.getLiliaController()?.flight?.getPosition(tsum?.id) || null;
  }

  getLiliaSkillStatus() {
    const session = this.getLiliaSession();
    const controller = session?.data?.controller;
    if (!session || !controller) {
      return null;
    }
    const durationSec = LILIA_SKILL_DURATION[session.level] || 1;
    const remainingSec = Math.max(0, session.remainingMs / 1000);
    const flying = controller.flight.snapshot();
    return {
      active: controller.active,
      durationSec,
      remainingSec,
      remainingRatio: clamp(remainingSec / durationSec, 0, 1),
      transformedBaseTypeId: controller.transformedBaseTypeId,
      activeChainType: controller.activeChainType,
      chainLength: this.dragging ? this.chain.length : 0,
      holdTime: controller.flight.holdTime,
      flyingBatCount: flying.length,
      flying,
      lineClearCount: controller.lastClearCounts.line,
      auraClearCount: controller.lastClearCounts.aura,
      unionClearCount: controller.lastClearCounts.union,
      coinCorrection: LILIA_COIN_CORRECTION[session.level],
      tuning: LILIA_TUNING,
      chainedLilia: controller.activeChainType === LILIA_CHAIN_TYPE.LILIA ? this.chain.slice() : []
    };
  }

  flushPostChainCleanup() {
    if (!this.postChainCleanupSessionIds.length || this.dragging || this.pendingClear) {
      return;
    }
    const sessionIds = this.postChainCleanupSessionIds.slice();
    this.postChainCleanupSessionIds = [];
    sessionIds.forEach((sessionId) => this.boardState.clearBySource(sessionId));
  }

  getChainBehaviorForStart(tsum) {
    if (isLaserWeaveHeld(this, tsum)) return null;
    const typeId = this.boardState.getResolvedType(tsum).id;
    const perfumeAliceSession = this.getActiveSkillSession("perfumeAlice");
    if (perfumeAliceSession && typeId === this.myTsum.id) {
      return null;
    }
    const namineSession = this.getActiveSkillSession("namine");
    if (namineSession && (typeId === "namine" || typeId === "namineSora")) {
      return {
        mode: "namine",
        allowedTypeIds: new Set(["namine", "namineSora"])
      };
    }
    const jamilSession = this.getActiveSkillSession("jamilViper");
    if (jamilSession) {
      const startIsSpecial = isJamilHighScoreNode(this.boardState, tsum);
      if (typeId === this.myTsum.id && !startIsSpecial) {
        return {
          mode: "jamil",
          allowedTypeIds: new Set([this.myTsum.id]),
          subtypeId: null,
          startIsSpecial: false
        };
      }
      return {
        mode: "jamil",
        allowedTypeIds: new Set([typeId, this.myTsum.id]),
        subtypeId: typeId === this.myTsum.id ? null : typeId,
        startIsSpecial
      };
    }
    if ((this.getCoingainData()?.unlimitedRemainingMs || 0) > 0) {
      return {
        mode: "coingainUnlimited",
        allowedTypeIds: new Set([typeId]),
        unlimitedDistance: true
      };
    }
    return {
      mode: "normal",
      allowedTypeIds: new Set([typeId])
    };
  }

  canExtendActiveChain(last, candidate, margin = 0) {
    return this.canConnectWithChainRule(this.chainRule, last, candidate, margin);
  }

  canConnectWithChainRule(chainRule, last, candidate, margin = 0) {
    if (isLaserWeaveHeld(this, candidate)) return false;
    if (!chainRule) {
      return false;
    }
    const candidateTypeId = this.boardState.getResolvedType(candidate).id;
    const mixedChains = Game.prototype.allowsCheatMixedChains.call(this);
    if (!mixedChains && !chainRule.allowedTypeIds.has(candidateTypeId)) {
      return false;
    }
    const lastTypeId = this.boardState.getResolvedType(last).id;
    if (!mixedChains && chainRule.mode === "jamil") {
      const lastIsSpecial = isJamilHighScoreNode(this.boardState, last);
      const candidateIsSpecial = isJamilHighScoreNode(this.boardState, candidate);
      if (chainRule.subtypeId) {
        if (candidateTypeId === this.myTsum.id && !candidateIsSpecial) {
          return false;
        }
        if (lastTypeId === this.myTsum.id && lastIsSpecial && candidateTypeId === chainRule.subtypeId) {
          return false;
        }
      }
    }
    if (
      chainRule.mode === "namine" &&
      (lastTypeId === "namineSora" || candidateTypeId === "namineSora")
    ) {
      return true;
    }
    if (chainRule.unlimitedDistance) {
      return true;
    }
    const dLast = distance(last.x, last.y, candidate.x, candidate.y);
    const maxChainDist = Math.max(MAX_CHAIN_DIST * 0.65, (this.getBodyRadius(last) + this.getBodyRadius(candidate)) * 1.6);
    return dLast <= (maxChainDist + margin) * Game.prototype.getCheatChainDistanceMultiplier.call(this);
  }

  getChainConnectionSearchRadius(rule, from, maxRadius) {
    if (rule.unlimitedDistance || rule.mode === "namine") return Infinity;
    return Math.max(MAX_CHAIN_DIST * 0.65, (this.getBodyRadius(from) + maxRadius) * 1.6) * Game.prototype.getCheatChainDistanceMultiplier.call(this);
  }

  getCoronationElsaPlannerCacheKeys() {
    const geometryParts = [];
    const supportParts = [];
    for (const tsum of this.tsums) {
      const resolvedType = this.boardState.getResolvedType?.(tsum) || tsum?.type || null;
      const effectiveRadius = this.getBodyRadius?.(tsum)
        ?? this.boardState.getEffectiveRadius?.(tsum)
        ?? tsum?.radius
        ?? 0;
      const baseTraceEligible = !!(
        tsum &&
        !tsum.dead &&
        !tsum.removing &&
        !tsum.clearOccupying &&
        !tsum.inChain &&
        !this.boardState.hasBubble?.(tsum) &&
        this.isTsumInPlayArea?.(tsum)
      );
      const rule = baseTraceEligible ? this.getChainBehaviorForStart(tsum) : null;
      const ruleKey = rule?.allowedTypeIds?.size
        ? `${Array.from(rule.allowedTypeIds).sort().join(",")}:${rule.unlimitedDistance ? 1 : 0}`
        : "-";
      const geometry = [
        tsum?.id,
        tsum?.x,
        tsum?.y,
        resolvedType?.id,
        effectiveRadius,
        baseTraceEligible ? 1 : 0,
        ruleKey
      ].join(":");
      geometryParts.push(geometry);
      supportParts.push([
        geometry,
        tsum?.vx,
        tsum?.vy,
        this.boardState.isFrozen?.(tsum) ? 1 : 0,
        this.isBodyMotionLocked?.(tsum) ? 1 : 0,
        this.isBodySettled?.(tsum) ? 1 : 0,
        tsum?.clearOccupying ? 1 : 0
      ].join(":"));
    }
    return Object.freeze({
      geometryKey: geometryParts.join("\u001d"),
      supportKey: supportParts.join("\u001d"),
      frameRevision: this.strongestModeCoronationElsaPlannerFrameRevision || 0,
      freezeRevision: this.strongestModeCoronationElsaFreezeRevision || 0
    });
  }

  isCoronationElsaPlannerRevisionCurrent(revision) {
    return !!revision && (
      revision.frameRevision === (this.strongestModeCoronationElsaPlannerFrameRevision || 0) &&
      revision.freezeRevision === (this.strongestModeCoronationElsaFreezeRevision || 0)
    );
  }

  buildCoronationElsaPlannerContext(options = {}) {
    const level = options.level || this.selectedSkillLevel;
    if (options.profile) {
      return profileCoronationElsaPlanner(this, {
        ...options,
        level
      });
    }
    const clock = typeof options.now === "function" ? options.now : coronationElsaPlannerNowMs;
    const deadlineMs = Number.isFinite(options.deadlineMs) ? options.deadlineMs : Number.POSITIVE_INFINITY;
    const keys = this.getCoronationElsaPlannerCacheKeys();
    const flowSupportStartedAt = clock();
    let flowContext = null;
    let supportCacheHit = false;
    if (this.strongestModeCoronationElsaSupportCache?.key === keys.supportKey) {
      flowContext = this.strongestModeCoronationElsaSupportCache.value;
      supportCacheHit = true;
    } else {
      flowContext = this.getStrongestModeCoronationElsaFlowSafetyContext();
      this.strongestModeCoronationElsaSupportCache = Object.freeze({
        key: keys.supportKey,
        value: flowContext
      });
    }
    const flowSupportBuildMs = clock() - flowSupportStartedAt;
    const snapshotStartedAt = clock();
    const snapshot = buildCoronationElsaPlannerSnapshot(this, level, {
      flowContext,
      temporalPositions: this.strongestModeCoronationElsaTemporalPositions
    });
    const snapshotBuildMs = clock() - snapshotStartedAt;
    const adjacencyStartedAt = clock();
    let adjacency = null;
    let adjacencyCacheHit = false;
    if (this.strongestModeCoronationElsaAdjacencyCache?.key === keys.geometryKey) {
      adjacency = this.strongestModeCoronationElsaAdjacencyCache.value;
      adjacencyCacheHit = true;
    } else {
      if (this.strongestModeCoronationElsaAdjacencyWork?.key !== keys.geometryKey) {
        this.strongestModeCoronationElsaAdjacencyWork = { key: keys.geometryKey, continuation: {} };
      }
      adjacency = buildCoronationElsaPlannerAdjacency(this, snapshot, {
        shouldAbort: () => clock() >= deadlineMs,
        continuation: this.strongestModeCoronationElsaAdjacencyWork.continuation
      });
      if (!adjacency.aborted) {
        this.strongestModeCoronationElsaAdjacencyCache = Object.freeze({
          key: keys.geometryKey,
          value: adjacency
        });
      }
    }
    const adjacencyBuildMs = clock() - adjacencyStartedAt;
    return Object.freeze({
      snapshot,
      adjacency,
      initialState: snapshot.initialState,
      revision: Object.freeze({
        frameRevision: keys.frameRevision,
        freezeRevision: keys.freezeRevision,
        geometryKey: keys.geometryKey,
        supportKey: keys.supportKey
      }),
      diagnostics: Object.freeze({
        flowSupportBuildMs,
        snapshotBuildMs,
        adjacencyBuildMs,
        supportCacheHit,
        adjacencyCacheHit,
        contextBudgetExceeded: adjacency.aborted || clock() >= deadlineMs
      })
    });
  }

  planStrongestModeCoronationElsaAction(options = {}) {
    const clock = typeof options.now === "function" ? options.now : coronationElsaPlannerNowMs;
    const startedAt = clock();
    const deadlineMs = Number.isFinite(options.deadlineMs)
      ? options.deadlineMs
      : startedAt + CORONATION_ELSA_PLANNER_CONFIG.hardBudgetMs;
    this.strongestModeCoronationElsaPlannerFrameCallCount += 1;
    this.strongestModeCoronationElsaPlannerCallsSinceTrace += 1;
    const context = this.buildCoronationElsaPlannerContext({ clock, now: clock, deadlineMs });
    const searchKey = [context.revision.geometryKey, context.snapshot.coronationFrozenMask,
      context.snapshot.otherFrozenMask, context.snapshot.inflowUnsafeMask,
      context.snapshot.lineRadius, context.snapshot.surroundRadius, this.selectedSkillLevel,
      context.snapshot.initialState.freezeLayerCounts.join(",")].join("|");
    const oldSearch = this.strongestModeCoronationElsaProgressiveSearch;
    if (oldSearch?.key !== searchKey) {
      // Rotate starts even when moving geometry invalidates a suspended iterator.
      this.strongestModeCoronationElsaProgressiveSearch = {
        key: searchKey, continuation: { startOffset: oldSearch ? (oldSearch.continuation.nextStartIndex ?? oldSearch.continuation.startOffset ?? 0) + 1 : 0 }
      };
    }
    const solveStartedAt = clock();
    const solverDeadlineMs = Math.max(
      solveStartedAt,
      deadlineMs - CORONATION_ELSA_PLANNER_CONFIG.finalizationReserveMs
    );
    const basePlan = solveCoronationElsaStrongestModePlan(
      context.snapshot,
      context.adjacency,
      {
        ...(options.plannerOptions || {}),
        now: options.plannerOptions?.now || clock,
        continuation: this.strongestModeCoronationElsaProgressiveSearch.continuation,
        searchContinued: oldSearch?.key === searchKey,
        allowBudgetTap: Number.isFinite(this.strongestModeCoronationElsaBudgetWaitStartedAt) &&
          ((this.elapsed || 0) - this.strongestModeCoronationElsaBudgetWaitStartedAt) * 1000 >= CORONATION_ELSA_PLANNER_CONFIG.iceTapWaitMaxMs,
        deadlineMs: solverDeadlineMs,
        exactDeadlineMs: Math.min(solverDeadlineMs, startedAt + CORONATION_ELSA_PLANNER_CONFIG.exactBudgetMs),
        targetDeadlineMs: Math.min(solverDeadlineMs, startedAt + CORONATION_ELSA_PLANNER_CONFIG.targetBudgetMs)
      }
    );
    if (basePlan.action === "trace" || !context.snapshot.coronationFrozenMask) {
      this.strongestModeCoronationElsaBudgetWaitStartedAt = null;
    } else if (basePlan.waitReason === "WAIT_FOR_PLANNER_BUDGET" && !Number.isFinite(this.strongestModeCoronationElsaBudgetWaitStartedAt)) {
      this.strongestModeCoronationElsaBudgetWaitStartedAt = this.elapsed || 0;
    }
    const solveMs = clock() - solveStartedAt;
    this.updateStrongestModeCoronationElsaSettleWaveFromPlan(basePlan);
    const opportunity = evaluateCoronationElsaSettleOpportunity({
      plan: basePlan,
      episode: this.strongestModeCoronationElsaOpportunityEpisode,
      waveId: this.strongestModeCoronationElsaSettleWaveId,
      consumedWaveId: this.strongestModeCoronationElsaOpportunityConsumedWaveId,
      nowMs: Math.max(0, this.elapsed || 0) * 1000,
      physicsStepCount: this.strongestModeCoronationElsaPhysicsStepCount || 0,
      readinessWaitMs: CORONATION_ELSA_PLANNER_CONFIG.boardTraceReadinessWaitMaxMs,
      recoveryWaitMs: CORONATION_ELSA_PLANNER_CONFIG.traceRecoveryWaitMaxMs,
      stablePhysicsTicks: CORONATION_ELSA_PLANNER_CONFIG.tracePotentialStablePhysicsTicks,
      cycle: this.strongestModeCoronationElsaSettleOpportunityCycle
    });
    this.strongestModeCoronationElsaOpportunityEpisode = opportunity.episode;
    this.strongestModeCoronationElsaOpportunityConsumedWaveId = opportunity.consumedWaveId;
    this.strongestModeCoronationElsaSettleOpportunityCycle = Object.freeze({
      ...(opportunity.cycle || {}),
      pendingGeometryNodeCount: Math.max(0, basePlan.diagnostics?.pendingGeometryNodeCount || 0),
      futureTraceRelevantPendingCount: Math.max(0, basePlan.diagnostics?.futureTraceRelevantPendingCount || 0)
    });
    this.recordStrongestModeCoronationElsaOpportunityDecision(opportunity, basePlan);
    if (![STRONGEST_MODE_CORONATION_ELSA_SETTLE_OPPORTUNITY_WAIT_REASON, STRONGEST_MODE_CORONATION_ELSA_PRE_TAP_SETTLE_WAIT_REASON, STRONGEST_MODE_CORONATION_ELSA_BOARD_TRACE_READINESS_WAIT_REASON, STRONGEST_MODE_CORONATION_ELSA_TRACE_RECOVERY_WAIT_REASON].includes(opportunity.plan.waitReason)) {
      this.recordStrongestModeCoronationElsaPlannerDecision(opportunity.plan);
    } else if (basePlan.action === "trace") {
      // A newly-safe base trace releases any older inflow/refill wait before the
      // separate opportunity episode begins.
      this.recordStrongestModeCoronationElsaPlannerDecision(basePlan);
    }
    let plan = opportunity.plan;
    const liveById = new Map(this.tsums.map((tsum) => [String(tsum.id), tsum]));
    const chain = plan.action === "trace"
      ? plan.chainIds.map((id) => liveById.get(String(id))).filter(Boolean)
      : [];
    if (chain.length === plan.chainIds.length && chain.length >= 3) {
      Object.defineProperty(chain, "strongestModeCoronationElsaSource", {
        value: "planner",
        configurable: true
      });
      Object.defineProperty(chain, "strongestModeCoronationElsaPlan", {
        value: plan,
        configurable: true
      });
    }
    const validationStartedAt = clock();
    const validation = chain.length >= 3
      ? this.validateStrongestModeCoronationElsaPlannedChain(chain, { context })
      : null;
    const validationMs = clock() - validationStartedAt;
    const totalPlanActionMs = clock() - startedAt;
    this.strongestModeCoronationElsaPlannerBlockedTotalMs += Math.max(0, totalPlanActionMs);
    plan = Object.freeze({
      ...plan,
      diagnostics: Object.freeze({
        ...(plan.diagnostics || {}),
        ...context.diagnostics,
        solveMs,
        validationMs,
        totalPlanActionMs,
        plannerCallsThisFrame: this.strongestModeCoronationElsaPlannerFrameCallCount,
        over4ms: totalPlanActionMs > 4,
        over8ms: totalPlanActionMs > 8,
        over16ms: totalPlanActionMs > 16
      })
    });
    if (chain.length >= 3) {
      Object.defineProperty(chain, "strongestModeCoronationElsaPlan", {
        value: plan,
        configurable: true
      });
      Object.defineProperty(chain, "strongestModeCoronationElsaValidationToken", {
        value: Object.freeze({ context, revision: context.revision, validation }),
        configurable: true
      });
    }
    this.recordStrongestModeCoronationElsaPlannerRun(plan);
    if (this.coronationElsaDebug) {
      this.logCodexCoronationPayload("[CODEXLOG CORONATION TERMINAL PLANNER]", plan.diagnostics);
    }
    const tapTarget = plan.action === "tap"
      ? liveById.get(String(plan.tapNodeId)) || null
      : null;
    return Object.freeze({ plan, chain, tapTarget });
  }

  resetStrongestModeCoronationElsaSettleOpportunityState() {
    this.strongestModeCoronationElsaProgressiveSearch = null;
    this.strongestModeCoronationElsaAdjacencyWork = null;
    this.strongestModeCoronationElsaBudgetWaitStartedAt = null;
    this.strongestModeCoronationElsaSettleWaveId = 0;
    this.strongestModeCoronationElsaSettleWaveOpen = false;
    this.strongestModeCoronationElsaForceNextSpawnWave = false;
    this.strongestModeCoronationElsaOpportunityEpisode = null;
    this.strongestModeCoronationElsaOpportunityConsumedWaveId = null;
    this.strongestModeCoronationElsaOpportunitySuppressionRecordedWaveId = null;
    this.strongestModeCoronationElsaOpportunityPerfBaseline = null;
    this.strongestModeCoronationElsaTemporalPositions = new Map();
    this.strongestModeCoronationElsaFinalTraceWait = null;
    this.strongestModeCoronationElsaSettleOpportunityCycle = Object.freeze({
      readinessUsed: false,
      recoveryUsed: false,
      finalTraceWaitUsed: false,
      traceCount: 0
    });
  }

  resetStrongestModeCoronationElsaIceTapReadiness() {
    this.strongestModeCoronationElsaIceTapReadinessState = null;
    this.strongestModeCoronationElsaIceTapReadinessCache = null;
  }

  shouldWaitForStrongestModeCoronationElsaFinalTrace(chain) {
    const plan = chain?.strongestModeCoronationElsaPlan || null;
    const committedTraceCount = this.strongestModeCoronationElsaSettleOpportunityCycle?.traceCount || 0;
    const finalTraceThreshold = Math.max(1, (this.strongestModeCoronationElsaMinimumTraceCount || 4) - 1);
    if (
      !plan || plan.action !== "trace" || committedTraceCount < finalTraceThreshold ||
      this.strongestModeCoronationElsaSettleOpportunityCycle?.finalTraceWaitUsed ||
      Math.max(0, plan.maxAdditionalTraces || 0) > 1
    ) {
      this.strongestModeCoronationElsaFinalTraceWait = null;
      return false;
    }
    const token = chain.strongestModeCoronationElsaValidationToken || null;
    const context = token?.context;
    if (!context?.snapshot || !this.isCoronationElsaPlannerRevisionCurrent(token.revision)) return false;
    const chainIndices = chain.map((node) => getCoronationElsaPlannerNodeIndex(context.snapshot, node.id));
    if (chainIndices.some((index) => index < 0)) return false;
    const risk = evaluateCoronationElsaFinalTraceSettleRisk(context.snapshot, context.initialState, chainIndices);
    const physicsStepCount = this.strongestModeCoronationElsaPhysicsStepCount || 0;
    const signature = `${token.revision.freezeRevision}:${plan.chainIds.join(",")}`;
    const pending = this.strongestModeCoronationElsaFinalTraceWait;
    if (pending) {
      if (physicsStepCount <= pending.startedPhysicsStepCount) return true;
      const summary = this.getStrongestModeCoronationElsaSkillSummary?.();
      if (summary) {
        summary.finalTracePreWaitTotalMs += Math.max(0, ((this.elapsed || 0) * 1000) - pending.startedAtMs);
        summary.finalTracePreWaitPhysicsTicks += Math.max(0, physicsStepCount - pending.startedPhysicsStepCount);
        summary.finalTracePreWaitFreezeTargetGain += risk.freezeTargetCount - pending.freezeTargetCount;
      }
      this.strongestModeCoronationElsaFinalTraceWait = null;
      return false;
    }
    if (!risk.shouldWait) return false;
    this.strongestModeCoronationElsaFinalTraceWait = Object.freeze({
      signature,
      startedPhysicsStepCount: physicsStepCount,
      startedAtMs: Math.max(0, this.elapsed || 0) * 1000,
      freezeTargetCount: risk.freezeTargetCount
    });
    this.strongestModeCoronationElsaSettleOpportunityCycle = Object.freeze({
      ...this.strongestModeCoronationElsaSettleOpportunityCycle,
      finalTraceWaitUsed: true
    });
    this.strongestModeStepTimer = this.strongestModeStepInterval;
    const summary = this.getStrongestModeCoronationElsaSkillSummary?.();
    if (summary) {
      summary.finalTracePreWaitCount += 1;
      summary.finalTraceRelatedUnsettledCount = risk.relatedUnsettledCount;
      summary.finalTraceMaxVelocity = risk.maxVelocity;
      summary.finalTraceMaxPositionDelta = risk.maxPositionDelta;
    }
    return true;
  }

  evaluateStrongestModeCoronationElsaIceTapReadiness(specialTarget) {
    const target = specialTarget?.target || (
      Number.isFinite(specialTarget?.x) && Number.isFinite(specialTarget?.y)
        ? this.boardState.findFrozenGroupAt?.({ x: specialTarget.x, y: specialTarget.y })
        : null
    );
    if (!target || target.dead || target.removing || target.clearOccupying ||
      !this.tsums.includes(target) || !this.boardState.hasFreezeKind?.(target, "coronationElsa")) {
      const result = Object.freeze({
        ready: false,
        physicallyReady: false,
        blockReason: "NO_CORONATION_ICE_TARGET",
        stablePhysicsTicks: 0,
        requiredStablePhysicsTicks: CORONATION_ELSA_PLANNER_CONFIG.iceTapStablePhysicsTicks,
        physicsStepCount: this.strongestModeCoronationElsaPhysicsStepCount || 0
      });
      this.strongestModeCoronationElsaIceTapReadinessState = Object.freeze({
        key: "",
        blockedEver: true,
        stablePhysicsTicks: 0,
        lastPhysicsStepCount: result.physicsStepCount,
        lastStableTapImpactSignature: null,
        lastResult: result
      });
      return result;
    }

    const sessionId = this.getActiveSkillSession?.("coronationElsa")?.id || "no-session";
    const physicsStepCount = this.strongestModeCoronationElsaPhysicsStepCount || 0;
    const elapsedSec = Math.max(0, this.elapsed || 0);
    const cacheKey = `${sessionId}:${physicsStepCount}:${this.strongestModeCoronationElsaFreezeRevision || 0}:${String(target.id)}:${elapsedSec}`;
    if (this.strongestModeCoronationElsaIceTapReadinessCache?.key === cacheKey) {
      return this.strongestModeCoronationElsaIceTapReadinessCache.result;
    }
    const flowContext = this.getStrongestModeCoronationElsaFlowSafetyContext();
    const snapshot = buildCoronationElsaPlannerSnapshot(this, this.selectedSkillLevel, {
      flowContext,
      temporalPositions: this.strongestModeCoronationElsaTemporalPositions
    });
    const physical = evaluateCoronationElsaIceTapReadiness(snapshot, target.id, snapshot.initialState);
    const key = `${sessionId}:${this.strongestModeCoronationElsaFreezeRevision || 0}:${physical.componentSignature}`;
    const requiredStablePhysicsTicks = CORONATION_ELSA_PLANNER_CONFIG.iceTapStablePhysicsTicks;
    const previous = this.strongestModeCoronationElsaIceTapReadinessState?.key === key
      ? this.strongestModeCoronationElsaIceTapReadinessState
      : null;

    let blockedEver = previous?.blockedEver || false;
    let stablePhysicsTicks = previous?.stablePhysicsTicks || 0;
    let lastStableTapImpactSignature = previous?.lastStableTapImpactSignature || null;
    let ready = false;
    let blockReason = physical.blockReason;
    let initiallyStable = false;
    if (!physical.physicallyReady) {
      blockedEver = true;
      stablePhysicsTicks = 0;
      lastStableTapImpactSignature = null;
    } else if (!blockedEver) {
      ready = true;
      initiallyStable = true;
      blockReason = null;
    } else {
      const advancedPhysics = !previous || physicsStepCount > previous.lastPhysicsStepCount;
      if (advancedPhysics) {
        stablePhysicsTicks = lastStableTapImpactSignature === physical.tapImpactSignature
          ? stablePhysicsTicks + 1
          : 1;
        lastStableTapImpactSignature = physical.tapImpactSignature;
      }
      ready = stablePhysicsTicks >= requiredStablePhysicsTicks;
      blockReason = ready ? null : "WAIT_FOR_STABLE_PHYSICS_TICKS";
    }

    const waitState = this.strongestModeCoronationElsaIceTapReadinessState;
    const waitStartedElapsedSec = waitState?.sessionId === sessionId && Number.isFinite(waitState.waitStartedElapsedSec)
      ? waitState.waitStartedElapsedSec
      : (ready ? null : elapsedSec);
    const waitElapsedMs = waitStartedElapsedSec == null ? 0 : Math.max(0, (elapsedSec - waitStartedElapsedSec) * 1000);
    const waitLimitReached = !ready && waitElapsedMs + 1e-6 >= CORONATION_ELSA_PLANNER_CONFIG.iceTapWaitMaxMs;
    if (waitLimitReached) {
      ready = true;
      blockReason = null;
    }

    const result = Object.freeze({
      ...physical,
      ready,
      blockReason,
      initiallyStable,
      blockedEver,
      stablePhysicsTicks,
      requiredStablePhysicsTicks,
      physicsStepCount,
      waitElapsedMs,
      waitLimitReached
    });
    this.strongestModeCoronationElsaIceTapReadinessState = Object.freeze({
      key,
      sessionId,
      waitStartedElapsedSec,
      blockedEver,
      stablePhysicsTicks,
      lastPhysicsStepCount: physicsStepCount,
      lastStableTapImpactSignature,
      lastResult: result
    });
    this.strongestModeCoronationElsaIceTapReadinessCache = Object.freeze({ key: cacheKey, result });
    const summary = this.getStrongestModeCoronationElsaSkillSummary?.();
    if (summary) {
      summary.iceTapReady = ready;
      summary.iceTapWaitElapsedMs = waitElapsedMs;
      summary.iceTapWaitLimitReached = waitLimitReached;
      summary.iceTapBlockReason = blockReason;
      summary.iceTapStablePhysicsTicks = stablePhysicsTicks;
      summary.iceTapRequiredStablePhysicsTicks = requiredStablePhysicsTicks;
      summary.iceTapPhysicsStepCount = physicsStepCount;
      summary.iceTapRelevantUnstableCount = physical.relevantUnstableCount;
      summary.iceTapPendingGeometryCount = physical.pendingGeometryCount;
      summary.iceTapActiveInflowCount = physical.activeInflowCount;
      summary.iceTapRecentSpawnCount = physical.recentSpawnCount;
      summary.iceTapMeaningfulMotionCount = physical.meaningfulMotionCount;
      summary.iceTapPositionDeltaCount = physical.positionDeltaCount;
      summary.iceTapComponentNodeCount = physical.componentNodeCount;
      summary.iceTapImpactNodeCount = physical.tapImpactNodeCount;
      if (ready && summary.iceTapReadyPhysicsStepCount == null) {
        summary.iceTapReadyPhysicsStepCount = physicsStepCount;
        summary.iceTapReadyElapsedSec = Math.max(0, this.elapsed || 0);
      }
    }
    if (!ready && this.coronationElsaDebug) {
      this.logCodexCoronationPayload("[CODEXLOG CORONATION ICE TAP WAIT]", result);
    }
    return result;
  }

  beginStrongestModeCoronationElsaSettleWave({ force = false } = {}) {
    if (force || !this.strongestModeCoronationElsaSettleWaveOpen) {
      this.strongestModeCoronationElsaSettleWaveId += 1;
    }
    this.strongestModeCoronationElsaSettleWaveOpen = true;
    this.strongestModeCoronationElsaForceNextSpawnWave = false;
    return this.strongestModeCoronationElsaSettleWaveId;
  }

  updateStrongestModeCoronationElsaSettleWaveFromPlan(plan) {
    const activeInflowNodeCount = Math.max(0, plan?.diagnostics?.activeInflowNodeCount || 0);
    const futurePending = Math.max(0, plan?.diagnostics?.futureTraceRelevantPendingCount || 0);
    const settling = Math.max(0, plan?.diagnostics?.settlingOpportunityNodeCount || 0);
    const recent = Math.max(0, plan?.diagnostics?.recentSpawnCount || 0);
    if (activeInflowNodeCount === 0 && futurePending === 0 && settling === 0 && recent === 0 && !this.strongestModeCoronationElsaOpportunityEpisode) {
      this.strongestModeCoronationElsaSettleWaveOpen = false;
      return;
    }
    if ((activeInflowNodeCount > 0 || futurePending > 0 || settling > 0 || recent > 0) && this.strongestModeCoronationElsaSettleWaveId <= 0) {
      this.beginStrongestModeCoronationElsaSettleWave();
    }
  }

  findStrongestModeCoronationElsaPlannerChain() {
    const decision = this.planStrongestModeCoronationElsaAction();
    return decision.plan.action === "trace" ? decision.chain : [];
  }

  validateStrongestModeCoronationElsaPlannedChain(chain, options = {}) {
    if (!Array.isArray(chain) || chain.length < 3) {
      return Object.freeze({ valid: false, reason: "invalid-chain", unsafeNewlyFrozenCount: 0 });
    }
    const liveNodes = new Set(this.getStrongestModeChainNodes());
    if (!chain.every((node) => liveNodes.has(node))) {
      return Object.freeze({ valid: false, reason: "stale-node", unsafeNewlyFrozenCount: 0 });
    }
    const rule = this.getChainBehaviorForStart(chain[0]);
    if (!rule?.allowedTypeIds?.size) {
      return Object.freeze({ valid: false, reason: "invalid-rule", unsafeNewlyFrozenCount: 0 });
    }
    for (let index = 1; index < chain.length; index += 1) {
      if (!this.canConnectWithChainRule(rule, chain[index - 1], chain[index])) {
        return Object.freeze({ valid: false, reason: "disconnected", unsafeNewlyFrozenCount: 0 });
      }
    }
    const token = chain.strongestModeCoronationElsaValidationToken || null;
    if (token?.validation && this.isCoronationElsaPlannerRevisionCurrent(token.revision)) {
      return token.validation;
    }
    const suppliedContext = options.context || token?.context || null;
    const context = suppliedContext && this.isCoronationElsaPlannerRevisionCurrent(suppliedContext.revision)
      ? suppliedContext
      : this.buildCoronationElsaPlannerContext(options);
    const chainIndices = chain.map((node) => getCoronationElsaPlannerNodeIndex(context.snapshot, node.id));
    if (chainIndices.some((index) => index < 0)) {
      return Object.freeze({ valid: false, reason: "snapshot-mismatch", unsafeNewlyFrozenCount: 0 });
    }
    const safety = evaluateCoronationElsaFreezeTransitionSafety(
      context.snapshot,
      context.initialState,
      chainIndices
    );
    const unsafeNodeIds = context.snapshot.nodes
      .filter((node) => (safety.unsafeNewlyFrozenMask & (1n << BigInt(node.index))) !== 0n)
      .map((node) => node.id);
    return Object.freeze({
      valid: safety.freezeFlowSafe,
      reason: safety.freezeFlowSafe ? null : "unsafe-inflow-freeze",
      newlyFrozenCount: safety.newlyFrozenCount,
      unsafeNewlyFrozenCount: safety.unsafeNewlyFrozenCount,
      unsafeNodeIds: Object.freeze(unsafeNodeIds)
    });
  }

  isStrongestModeCoronationElsaPlannedChainValid(chain) {
    return this.validateStrongestModeCoronationElsaPlannedChain(chain).valid;
  }

  maybeProfileStrongestModeCoronationElsaPlanner() {
    if (!this.coronationElsaDebug) {
      return null;
    }
    const session = this.getActiveSkillSession("coronationElsa");
    if (!session) {
      return null;
    }
    const committedTraceCount = this.getStrongestModeCoronationElsaSkillSummary()?.chainCount || 0;
    const profileKey = `${session.id}:${committedTraceCount}`;
    if (this.strongestModeCoronationElsaPlannerProfileKey === profileKey) {
      return null;
    }
    this.strongestModeCoronationElsaPlannerProfileKey = profileKey;
    try {
      return this.buildCoronationElsaPlannerContext({
        profile: true,
        log: true,
        sessionId: session.id,
        committedTraceCount
      });
    } catch (error) {
      this.logCodexCoronationPayload("[CODEXLOG CORONATION PLANNER PROFILE ERROR]", {
        sessionId: session.id,
        committedTraceCount,
        message: error instanceof Error ? error.message : String(error)
      });
      return null;
    }
  }

  updateStrongestMode(dt) {
    if (this.isStrongestModeBusy()) {
      this.strongestModeStepTimer = 0;
      return;
    }
    const isCoronationElsaSkillActive = (
      this.myTsum?.id === "coronationElsa" &&
      !!this.getActiveSkillSession("coronationElsa")
    );
    if (isCoronationElsaSkillActive) {
      this.strongestModeCoronationElsaAfterChainTimer = Math.max(
        0,
        this.strongestModeCoronationElsaAfterChainTimer - dt
      );
    } else {
      this.strongestModeCoronationElsaAfterChainTimer = 0;
    }
    this.strongestModeStepTimer = Math.min(
      this.strongestModeStepInterval,
      this.strongestModeStepTimer + dt
    );
    if (this.strongestModeStepTimer < this.strongestModeStepInterval) {
      return;
    }
    this.strongestModeStepTimer = 0;
    this.performStrongestModeStep(dt);
  }

  isStrongestModeBusy() {
    return !!(
      this.state !== "playing" ||
      this.paused ||
      this.isCoingainInputLocked() ||
      this.isGameplayInputLocked({ ignoreActionLock: true }) ||
      this.timeUp ||
      this.actionLock ||
      this.dragging ||
      this.pendingClear ||
      this.tempLockTimer > 0
    );
  }

  shouldLogStrongestModeJudyNickJudyBubbleDebug(key) {
    if (!this.judyNickDebug) {
      return false;
    }
    const elapsed = Number.isFinite(this.elapsed) ? this.elapsed : 0;
    if (
      key === this.strongestModeJudyNickJudyBubbleDebugLastKey &&
      elapsed - this.strongestModeJudyNickJudyBubbleDebugLastElapsed < 0.35
    ) {
      return false;
    }
    this.strongestModeJudyNickJudyBubbleDebugLastKey = key;
    this.strongestModeJudyNickJudyBubbleDebugLastElapsed = elapsed;
    return true;
  }

  tryTapStrongestModeJudyNickJudyBubble(options = {}) {
    if (!this.strongestModeEnabled || this.myTsum?.id !== "judyNick") {
      this.strongestModeJudyNickJudyPreferLowerChainOnce = false;
      return false;
    }
    const busyBlocked = !!options.busyBlocked;
    const judyNickSession = this.getJudyNickSession();
    const currentMode = judyNickSession?.data?.currentMode || null;
    if (currentMode !== "judy") {
      this.strongestModeJudyNickJudyPreferLowerChainOnce = false;
      return false;
    }
    let judyBubbleTarget = null;
    let lowerHalfBubbleTarget = null;
    let lowestBubbleY = null;
    let passedThreshold = false;
    const halfFieldY = (FIELD_TOP + FIELD_BOTTOM) / 2;
    const bubbleNodes = this.boardState.getBubbleNodesBySession(judyNickSession.id);
    for (const tsum of bubbleNodes) {
      if (Number.isFinite(tsum?.y)) {
        lowestBubbleY = lowestBubbleY == null ? tsum.y : Math.max(lowestBubbleY, tsum.y);
      }
      if (
        tsum &&
        !tsum.dead &&
        !tsum.removing &&
        !tsum.inChain &&
        this.isTsumInPlayArea(tsum) &&
        tsum.y >= STRONGEST_MODE_JUDY_NICK_JUDY_EARLY_BUBBLE_Y &&
        (
          !judyBubbleTarget ||
          tsum.y < judyBubbleTarget.y
        )
      ) {
        passedThreshold = true;
        judyBubbleTarget = tsum;
        if (
          tsum.y >= halfFieldY &&
          (
            !lowerHalfBubbleTarget ||
            tsum.y > lowerHalfBubbleTarget.y
          )
        ) {
          lowerHalfBubbleTarget = tsum;
        }
      }
    }
    if (lowerHalfBubbleTarget) {
      judyBubbleTarget = lowerHalfBubbleTarget;
    }
    if (!judyBubbleTarget) {
      if (
        this.shouldLogStrongestModeJudyNickJudyBubbleDebug(
          `${busyBlocked ? "busy" : "scan"}:${bubbleNodes.length}:${Math.round(lowestBubbleY ?? -1)}:${passedThreshold ? 1 : 0}`
        )
      ) {
        console.log("[JUDY NICK DEBUG] strongest bubble tap", {
          bubbleCount: bubbleNodes.length,
          bubbleY: lowestBubbleY,
          threshold: STRONGEST_MODE_JUDY_NICK_JUDY_EARLY_BUBBLE_Y,
          passedThreshold,
          tapAttempted: false,
          tapSucceeded: false,
          busyBlocked,
          currentMode
        });
      }
      return false;
    }
    const tapSucceeded = this.inputRouter.handleTap({ x: judyBubbleTarget.x, y: judyBubbleTarget.y });
    if (
      this.shouldLogStrongestModeJudyNickJudyBubbleDebug(
        `${busyBlocked ? "busyTap" : "tap"}:${Math.round(judyBubbleTarget.y)}:${tapSucceeded ? 1 : 0}`
      )
    ) {
      console.log("[JUDY NICK DEBUG] strongest bubble tap", {
        bubbleCount: bubbleNodes.length,
        bubbleY: judyBubbleTarget.y,
        threshold: STRONGEST_MODE_JUDY_NICK_JUDY_EARLY_BUBBLE_Y,
        passedThreshold: true,
        tapAttempted: true,
        tapSucceeded,
        busyBlocked,
        currentMode
      });
    }
    if (tapSucceeded) {
      this.strongestModeJudyNickJudyPreferLowerChainOnce = true;
    }
    return tapSucceeded;
  }

  findStrongestModeJudyNickJudyLowerChain() {
    const halfFieldY = (FIELD_TOP + FIELD_BOTTOM) / 2;
    const isLowerChain = (chain) => (
      Array.isArray(chain) &&
      chain.length >= 3 &&
      (
        chain.reduce((sum, tsum) => sum + (tsum?.y || 0), 0) / chain.length >= halfFieldY ||
        chain.filter((tsum) => tsum?.y >= halfFieldY).length >= Math.ceil(chain.length / 2)
      )
    );
    const chain = this.findStrongestModeChain();
    if (isLowerChain(chain)) {
      return chain;
    }
    return this.findStrongestModeBestChain({
      minLength: 3,
      minY: halfFieldY
    });
  }

  performStrongestModeStep(dt = 0) {
    if (this.isStrongestModeBusy()) {
      return false;
    }
    const evolutionSkillActive = this.myTsum?.id === "evolutionTsum" && !!getEvolution(this);
    if (!evolutionSkillActive && this.isSkillReadyForActivation()) {
      return this.attemptSkillActivation(false);
    }
    const finalBattleHookSession = this.myTsum?.id === FINAL_BATTLE_HOOK_TYPE_ID
      ? this.getActiveSkillSession(FINAL_BATTLE_HOOK_TYPE_ID)
      : null;
    const isFinalBattleHookInputActive = !!(
      finalBattleHookSession?.data
      && finalBattleHookSession.data.phase === FINAL_BATTLE_HOOK_PHASE.ACTIVE_INPUT
      && finalBattleHookSession.data.remainingActiveMs > 0
    );
    if (isFinalBattleHookInputActive) {
      const chain = this.findStrongestModeFinalBattleHookThreeChain();
      if (!Array.isArray(chain) || chain.length !== 3) {
        return false;
      }
      return this.performStrongestModeChain(chain);
    }
    if (this.tryPerformStrongestModeFeverBombCancel()) {
      return true;
    }
    const isCoronationElsaSkillActive = (
      this.myTsum?.id === "coronationElsa" &&
      !!this.getActiveSkillSession("coronationElsa")
    );
    const judyNickSession = this.getJudyNickSession();
    const logCoronationElsaStop = (reason, specialTarget = null) => {
      if (this.strongestModeCoronationElsaStopLogged) {
        return;
      }
      const strategyChain = strongestSkillStrategies.coronationElsa(this, { track: false }) || [];
      const stableFallbackChain = this.findStrongestModeCoronationElsaBestPreviewChain({
        minLength: 3,
        maxLength: 6,
        minY: this.getStrongestModeCoronationElsaSafePlayableY(),
        filterNode: (tsum) => this.isStrongestModeCoronationElsaPracticalStableTsum(tsum)
      }) || [];
      const relaxedFallbackChain = this.findStrongestModeCoronationElsaBestPreviewChain({
        minLength: 3,
        maxLength: 6,
        minY: this.getStrongestModeCoronationElsaSafePlayableY()
      }) || [];
      const relaxedFallbackStableNodeCount = relaxedFallbackChain.filter((tsum) => (
        this.isStrongestModeCoronationElsaStableTsum(tsum)
      )).length;
      const coronationElsaStopLog = {
        reason,
        busy: this.isStrongestModeBusy(),
        actionLock: this.actionLock,
        pendingClear: !!this.pendingClear,
        dragging: this.dragging,
        tempLockTimer: this.tempLockTimer,
        noChainFrames: this.strongestModeCoronationElsaNoChainFrames,
        delayFrames: this.strongestModeCoronationElsaFreezeTapDelayFrames,
        playableCount: this.countStrongestModePlayableNodesBelowCeiling(),
        minPlayable: this.strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap,
        frozenCount: this.boardState.getFrozenNodesByKind("coronationElsa").length,
        strategyChainLength: strategyChain.length,
        stableFallbackChainLength: stableFallbackChain.length,
        relaxedFallbackChainLength: relaxedFallbackChain.length,
        relaxedFallbackStableNodeCount,
        relaxedFallbackUnstableNodeCount: Math.max(0, relaxedFallbackChain.length - relaxedFallbackStableNodeCount),
        fallbackChainLength: relaxedFallbackChain.length,
        searchDiagnostics: this.strongestModeCoronationElsaLastSearchDiagnostics || null,
        specialTargetType: specialTarget?.type || null,
        specialTargetEffect: specialTarget?.effectCount || 0
      };
      this.pushCodexDebugLog("[STRONGEST CORONATION STOP]", coronationElsaStopLog);
      this.logCodexCoronationPayload("[CODEXLOG CORONATION STOP]", coronationElsaStopLog);
      console.log("[STRONGEST CORONATION STOP]", coronationElsaStopLog);
      this.strongestModeCoronationElsaStopLogged = true;
    };
    const isJudyNickJudySkillActive = (
      this.myTsum?.id === "judyNick" &&
      judyNickSession?.data?.currentMode === "judy"
    );
    if (!isJudyNickJudySkillActive) {
      this.strongestModeJudyNickJudyPreferLowerChainOnce = false;
    }
    const performStrongestModeChainWithBombCancel = (chain) => {
      const bomb = this.findStrongestModeBombTarget(chain);
      const shouldDeferBombCancel = !!(
        bomb &&
        Array.isArray(chain) &&
        chain.length >= 7
      );
      if (shouldDeferBombCancel) {
        const stats = { performedLengths: [] };
        const chained = this.performStrongestModeChains(chain, {
          allowChainQueueDuringActiveClear: true,
          stats
        });
        if (
          chained &&
          stats.performedLengths.some((length) => length >= 7) &&
          this.isStrongestModeDeferredBombTargetValid(bomb)
        ) {
          const tapped = this.inputRouter.handleTap({ x: bomb.x, y: bomb.y });
          if (!tapped && this.actionLock && this.canBombCancelActiveChain()) {
            this.explodeBomb(bomb);
          }
        }
        return chained;
      }
      if (bomb) {
        this.explodeBomb(bomb);
        return true;
      }
      return this.performStrongestModeChains(chain);
    };
    if (!isCoronationElsaSkillActive) {
      this.strongestModeCoronationElsaStopLogged = false;
      this.strongestModeCoronationElsaNoTraceDurationSec = 0;
      this.strongestModeCoronationElsaWaitRecentSpawnSettle = false;
      this.strongestModeCoronationElsaPendingExtraFreezeTap = false;
      this.strongestModeCoronationElsaSuppressRelaxedFallback = false;
      this.strongestModeCoronationElsaSuppressSpecialTapFrames = 0;
      this.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
      this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
      this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
      this.strongestModeCoronationElsaLastChainStartElapsed = null;
      this.strongestModeCoronationElsaWaitStartElapsed = null;
      this.strongestModeCoronationElsaLastTierSearchDiagnostics = null;
      this.strongestModeCoronationElsaLastSearchDiagnostics = null;
      this.strongestModeCoronationElsaPlannerProfileKey = null;
      this.strongestModeCoronationElsaInflowWaitStartedAt = null;
      this.strongestModeCoronationElsaInflowWaitReason = null;
      this.resetStrongestModeCoronationElsaSettleOpportunityState();
      this.resetStrongestModeCoronationElsaIceTapReadiness();
      this.resetStrongestModeCoronationElsaTracePlan();
    }
    if (this.tryTapStrongestModeJudyNickJudyBubble()) {
      return true;
    }
    if (isJudyNickJudySkillActive && this.strongestModeJudyNickJudyPreferLowerChainOnce) {
      this.strongestModeJudyNickJudyPreferLowerChainOnce = false;
      const lowerChain = this.findStrongestModeJudyNickJudyLowerChain();
      if (Array.isArray(lowerChain) && lowerChain.length >= 3) {
        const chained = performStrongestModeChainWithBombCancel(lowerChain);
        if (chained) {
          return true;
        }
      }
    }
    if (this.normalizeStrongestModeBombCount(isCoronationElsaSkillActive ? 0 : 1)) {
      return true;
    }
    if (isCoronationElsaSkillActive) {
      const executeDecision = (decision, allowReplan) => {
        if (decision.plan.action === "wait" || decision.plan.action === "none") {
          return false;
        }
        if (decision.plan.action === "trace") {
          if (!this.isStrongestModeCoronationElsaPlannedChainValid(decision.chain)) {
            if (allowReplan) return executeDecision(this.planStrongestModeCoronationElsaAction(), false);
            return false;
          }
          if (this.shouldWaitForStrongestModeCoronationElsaFinalTrace?.(decision.chain)) return false;
          const traceCountBefore = this.strongestModeCoronationElsaSettleOpportunityCycle?.traceCount || 0;
          const traceStats = { performedLengths: [] };
          const chained = this.performStrongestModeChains(decision.chain, { stats: traceStats });
          const cycle = this.strongestModeCoronationElsaSettleOpportunityCycle;
          const summary = this.getStrongestModeCoronationElsaSkillSummary?.();
          if (chained && summary && traceCountBefore === 0 && !summary.firstTraceBoardReadiness) {
            const diagnostics = decision.plan?.diagnostics || {};
            summary.firstTraceBoardReadiness = Object.freeze({
              playableNodeCount: Math.max(0, diagnostics.playableNodeCount || 0),
              settledNodeCount: Math.max(0, diagnostics.settledNodeCount || 0),
              unsettledNodeCount: Math.max(0, diagnostics.unsettledNodeCount || 0),
              upperHalfSettledNodeCount: Math.max(0, diagnostics.upperHalfSettledNodeCount || 0),
              upperHalfPendingNodeCount: Math.max(0, diagnostics.upperHalfPendingNodeCount || 0),
              lowerHalfSettledNodeCount: Math.max(0, diagnostics.lowerHalfSettledNodeCount || 0),
              lowerHalfPendingNodeCount: Math.max(0, diagnostics.lowerHalfPendingNodeCount || 0)
            });
          }
          if (!chained && allowReplan && !this.isStrongestModeBusy()) {
            return executeDecision(this.planStrongestModeCoronationElsaAction(), false);
          }
          return chained;
        }
        if (decision.plan.action !== "tap" || !decision.tapTarget) return false;

        // Absolute final guard: a fresh snapshot must still have no legal trace.
        const confirmed = this.planStrongestModeCoronationElsaAction();
        if (confirmed.plan.action !== "tap") {
          return executeDecision(confirmed, false);
        }
        if (!confirmed.tapTarget) return false;
        this.strongestModeCoronationElsaPendingTapPrediction = confirmed.plan.terminal;
        return this.tryTapStrongestModeCoronationElsaFreezeTarget({
          type: "freeze",
          x: confirmed.tapTarget.x,
          y: confirmed.tapTarget.y,
          target: confirmed.tapTarget,
          effectCount: confirmed.plan.terminal?.effectiveClearCount || 0
        }, { planValidated: true });
      };
      return executeDecision(this.planStrongestModeCoronationElsaAction(), true);
    }
    const isJudyNickNickSkillActive = (
      this.myTsum?.id === "judyNick" &&
      judyNickSession?.data?.currentMode === "nick"
    );
    if (!isJudyNickNickSkillActive) {
      this.strongestModeJudyNickNickPendingFreezeTap = false;
    } else {
      const findJudyNickNickFreezeTarget = () => {
        const isNickFreezeTarget = (target) => {
          if (!target?.target) {
            return false;
          }
          const entry = this.boardState.getFrozenEntry(target.target);
          return (
            entry?.freezeKind === JUDY_NICK_MOVING_FREEZE_KIND &&
            entry?.sessionId === judyNickSession.id
          );
        };
        const specialTarget = this.findStrongestSpecialTapTarget();
        if (isNickFreezeTarget(specialTarget)) {
          return specialTarget;
        }
        let best = null;
        for (const tsum of this.boardState.getJudyNickMovingFrozenNodes(judyNickSession.id)) {
          const frozenInfo = this.boardState.getFrozenTapInfo(tsum);
          const effectCount = frozenInfo ? calculateEffectiveClearCount(frozenInfo) : 0;
          if (effectCount <= 0) {
            continue;
          }
          if (
            !best ||
            effectCount > best.effectCount ||
            (effectCount === best.effectCount && tsum.y < best.y)
          ) {
            best = {
              type: "freeze",
              x: tsum.x,
              y: tsum.y,
              target: tsum,
              effectCount
            };
          }
        }
        return best;
      };
      if (this.strongestModeJudyNickNickPendingFreezeTap) {
        const nickFreezeTarget = findJudyNickNickFreezeTarget();
        this.strongestModeJudyNickNickPendingFreezeTap = false;
        if (nickFreezeTarget) {
          return this.inputRouter.handleTap({ x: nickFreezeTarget.x, y: nickFreezeTarget.y });
        }
      }
      const chain = this.findStrongestModeChain();
      if (Array.isArray(chain) && chain.length >= 3) {
        const chained = this.performStrongestModeChain(chain);
        if (chained) {
          this.strongestModeJudyNickNickPendingFreezeTap = true;
        }
        return chained;
      }
      const nickFreezeTarget = findJudyNickNickFreezeTarget();
      if (nickFreezeTarget) {
        this.strongestModeJudyNickNickPendingFreezeTap = false;
        return this.inputRouter.handleTap({ x: nickFreezeTarget.x, y: nickFreezeTarget.y });
      }
    }
    this.strongestModeCoronationElsaNoChainFrames = 0;
    const specialTarget = this.findStrongestSpecialTapTarget();
    if (specialTarget) {
      return this.inputRouter.handleTap({ x: specialTarget.x, y: specialTarget.y });
    }
    return performStrongestModeChainWithBombCancel(this.findStrongestModeChain());
  }

  findStrongestSpecialTapTarget() {
    let best = null;
    const consider = (candidate) => {
      if (!candidate || candidate.effectCount <= 0) {
        return;
      }
      if (
        !best ||
        candidate.effectCount > best.effectCount ||
        (candidate.effectCount === best.effectCount && candidate.y < best.y)
      ) {
        best = candidate;
      }
    };
    for (const tsum of this.tsums) {
      if (!tsum || tsum.dead || tsum.removing) {
        continue;
      }
      if (this.boardState.isFrozen(tsum)) {
        const frozenInfo = this.boardState.getFrozenTapInfo(tsum);
        const effectCount = frozenInfo ? calculateEffectiveClearCount(frozenInfo) : 0;
        consider({
          type: "freeze",
          x: tsum.x,
          y: tsum.y,
          target: tsum,
          effectCount
        });
      }
      if (this.boardState.hasBubble(tsum) && this.isTsumInPlayArea(tsum)) {
        const targets = this.previewStrongestModeBubbleTargets(tsum);
        consider({
          type: "bubble",
          x: tsum.x,
          y: tsum.y,
          target: tsum,
          effectCount: targets.length
        });
      }
    }
    return best;
  }

  previewStrongestModeBubbleTargets(startNode) {
    if (!startNode || !this.boardState.hasBubble(startNode)) {
      return [];
    }
    const seen = new Set();
    const queue = [startNode];
    const targets = [];
    while (queue.length) {
      const source = queue.shift();
      if (!source || source.dead || source.removing) {
        continue;
      }
      const bubbleEntry = this.boardState.getBubbleEntry(source);
      if (!bubbleEntry) {
        continue;
      }
      for (const tsum of this.tsums) {
        if (!tsum || tsum.dead || tsum.removing || seen.has(tsum.id)) {
          continue;
        }
        if (distance(source.x, source.y, tsum.x, tsum.y) <= bubbleEntry.radius) {
          seen.add(tsum.id);
          targets.push(tsum);
          if (this.boardState.hasBubble(tsum)) {
            queue.push(tsum);
          }
        }
      }
    }
    return targets;
  }

  findStrongestModeBombTarget(nextChain = []) {
    const liveBombs = this.getStrongestModeValidBombs();
    if (liveBombs.length <= 0) {
      return null;
    }
    const nextChainCreatesBomb = Array.isArray(nextChain) &&
      nextChain.length >= 3 &&
      this.willStrongestModeChainCreateBomb(nextChain);
    if (liveBombs.length < 2 && !nextChainCreatesBomb) {
      return null;
    }
    return this.findStrongestModeBestBomb(liveBombs);
  }

  findStrongestModeBestBomb(bombs = this.getStrongestModeValidBombs()) {
    let best = null;
    for (const bomb of bombs) {
      const radius = bomb.effectRadius || BOMB_BLAST_RADIUS;
      let effectCount = 0;
      for (const tsum of this.tsums) {
        if (
          tsum &&
          !tsum.dead &&
          !tsum.removing &&
          this.isTsumInPlayArea(tsum) &&
          this.boardState.canBombAffectNode(tsum, bomb.bombType || "normal") &&
          distance(bomb.x, bomb.y, tsum.x, tsum.y) <= radius
        ) {
          effectCount += 1;
        }
      }
      if (
        !best ||
        effectCount > best.effectCount ||
        (effectCount === best.effectCount && bomb.y < best.bomb.y)
      ) {
        best = { bomb, effectCount };
      }
    }
    return best?.bomb || null;
  }

  tryPerformStrongestModeFeverBombCancel() {
    const validBombs = this.getStrongestModeValidBombs();
    if (!shouldUseStrongestModeFeverBombCancel({
      strongestModeEnabled: this.strongestModeEnabled,
      feverActive: this.feverSystem.active,
      feverGauge: this.feverSystem.gauge,
      activeSkillCount: this.skillRuntime.sessions.length,
      validBombCount: validBombs.length
    })) {
      return false;
    }

    const snapshotNodes = this.getStrongestModeChainNodes();
    if (snapshotNodes.length < 3) {
      return false;
    }
    const remainingSnapshotIds = new Set(snapshotNodes.map((tsum) => tsum.id));
    let reservedBomb = this.findStrongestModeBestBomb(validBombs);
    if (!reservedBomb) {
      return false;
    }

    const maxChains = Math.floor(snapshotNodes.length / 3);
    let performed = 0;
    const performedLengths = [];
    while (performed < maxChains) {
      const chain = this.findStrongestModeBestChain({
        minLength: 3,
        filterNode: (tsum) => remainingSnapshotIds.has(tsum.id)
      });
      if (
        !Array.isArray(chain) ||
        chain.length < 3 ||
        chain.some((tsum) => !remainingSnapshotIds.has(tsum.id))
      ) {
        break;
      }
      const chained = this.performStrongestModeChain(chain, {
        allowChainQueueDuringActiveClear: true
      });
      if (!chained) {
        break;
      }
      for (const tsum of chain) {
        remainingSnapshotIds.delete(tsum.id);
      }
      performedLengths.push(chain.length);
      performed += 1;
    }

    if (performed <= 0) {
      return false;
    }
    if (!this.isStrongestModeDeferredBombTargetValid(reservedBomb)) {
      reservedBomb = this.findStrongestModeBestBomb();
    }
    let bombCancelMethod = "unavailable";
    if (reservedBomb && this.isStrongestModeDeferredBombTargetValid(reservedBomb)) {
      const tapped = this.inputRouter.handleTap({ x: reservedBomb.x, y: reservedBomb.y });
      bombCancelMethod = tapped ? "tap" : "tap-failed";
      if (!tapped && this.canBombCancelActiveChain()) {
        this.explodeBomb(reservedBomb);
        bombCancelMethod = "direct";
      }
    }
    if (this.coronationElsaDebug || this.aiLearningDebug) {
      console.log("[STRONGEST FEVER BOMB CANCEL]", {
        feverGauge: this.feverSystem.gauge,
        snapshotNodeCount: snapshotNodes.length,
        chainCount: performed,
        chainLengths: performedLengths,
        bombId: reservedBomb?.id || null,
        bombCancelMethod
      });
    }
    return true;
  }

  isStrongestModeDeferredBombTargetValid(bomb) {
    return !!(
      bomb &&
      this.bombs.includes(bomb) &&
      !bomb.dead &&
      !bomb.removing &&
      this.findBombAt(bomb.x, bomb.y) === bomb
    );
  }

  getStrongestModeValidBombs() {
    return this.bombs.filter((bomb) => this.isStrongestModeDeferredBombTargetValid(bomb));
  }

  normalizeStrongestModeBombCount(targetBombCount = 1) {
    if (!this.strongestModeEnabled) {
      return false;
    }
    const liveBombs = this.getStrongestModeValidBombs();
    const targetCount = Math.max(0, targetBombCount);
    if (liveBombs.length <= targetCount) {
      return false;
    }
    const excessCount = liveBombs.length - targetCount;
    const bomb = liveBombs[excessCount - 1] || liveBombs[0];
    if (!bomb) {
      return false;
    }
    const tapped = this.inputRouter.handleTap({ x: bomb.x, y: bomb.y });
    if (tapped) {
      return true;
    }
    if (
      this.isStrongestModeDeferredBombTargetValid(bomb) &&
      (!this.actionLock || this.canBombCancelActiveChain())
    ) {
      this.explodeBomb(bomb);
      return true;
    }
    return false;
  }

  willStrongestModeChainCreateBomb(chain) {
    if (!Array.isArray(chain) || chain.length < 3) {
      return false;
    }
    const effectiveClearCount = calculateEffectiveClearCount({ targets: chain });
    const bombCountModifier = this.activeItems.bomb ? 1 : 0;
    const effectiveBombCount = getEffectiveBombCount(effectiveClearCount, bombCountModifier);
    const moanaSession = this.getActiveSkillSession("guidingMoana");
    if (moanaSession) {
      const threshold = skillValue("guidingMoana", "chainToSpecialBombMin", moanaSession.level);
      return effectiveBombCount >= threshold;
    }
    if (this.isGastonLoopActive()) {
      return effectiveBombCount >= 7;
    }
    return effectiveBombCount >= 7;
  }

  findStrongestModeChain() {
    const isCoronationElsaSkillActive = (
      this.myTsum?.id === "coronationElsa" &&
      !!this.getActiveSkillSession("coronationElsa")
    );
    const strategy = strongestSkillStrategies[this.myTsum?.id];
    const strategyChain = strategy ? strategy(this, { track: true }) : null;
    if (Array.isArray(strategyChain) && strategyChain.length >= 3) {
      if (isCoronationElsaSkillActive) {
        this.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
        this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
        if (!strategyChain.strongestModeCoronationElsaSource) {
          strategyChain.strongestModeCoronationElsaSource = "planner";
        }
      }
      return strategyChain;
    }
    const finalBattleHookSession = this.myTsum?.id === FINAL_BATTLE_HOOK_TYPE_ID
      ? this.getActiveSkillSession(FINAL_BATTLE_HOOK_TYPE_ID)
      : null;
    if (
      finalBattleHookSession?.data?.phase === FINAL_BATTLE_HOOK_PHASE.ACTIVE_INPUT
      && finalBattleHookSession.data.remainingActiveMs > 0
    ) {
      return [];
    }
    if (isCoronationElsaSkillActive) {
      return [];
    }
    return this.findStrongestModeBestChain({ minLength: 3 });
  }

  findStrongestModeCoronationElsaAnyTraceChain() {
    const chain = this.findStrongestModeBestChain({
      minLength: 3,
      maxLength: 6
    });
    if (Array.isArray(chain) && chain.length >= 3) {
      chain.strongestModeCoronationElsaSource = "anyTraceFallback";
      return chain;
    }
    return [];
  }

  findStrongestModeBestChain(options = {}) {
    const minLength = options.minLength || 3;
    const isAutoChainActive = getAutoChainSession(this)?.data.phase === "active";
    const maxLength = Math.min(Number.isFinite(options.maxLength) ? options.maxLength : Infinity,
      isAutoChainActive ? 9 : Infinity);
    const minY = Math.max(Number.isFinite(options.minY) ? options.minY : -Infinity,
      isAutoChainActive ? FIELD_CENTER_Y : -Infinity);
    const filterNode = typeof options.filterNode === "function" ? options.filterNode : null;
    const liveNodes = this.getStrongestModeChainNodes().filter((tsum) => (
      tsum.y >= minY &&
      (!filterNode || filterNode(tsum))
    ));
    let best = [];
    let bestScore = -Infinity;
    const previewCandidateLimit = 8;
    const previewCandidates = [];
    for (const start of liveNodes) {
      const rule = this.getChainBehaviorForStart(start);
      if (!rule || !rule.allowedTypeIds?.size) {
        continue;
      }
      if (options.preferredRuleMode && rule.mode !== options.preferredRuleMode) {
        continue;
      }
      if (options.requiredTypeIds && !options.requiredTypeIds.has(this.boardState.getResolvedType(start).id)) {
        continue;
      }
      const nodes = liveNodes.filter((tsum) => rule.allowedTypeIds.has(this.boardState.getResolvedType(tsum).id));
      const chain = this.findStrongestModeGreedyChain(start, nodes, rule, maxLength);
      if (chain.length < minLength) {
        continue;
      }
      const score = this.scoreStrongestModeChain(chain, options);
      if (score > bestScore) {
        best = chain;
        bestScore = score;
      }
    }
    return best;
  }

  isStrongestModeCoronationElsaEdgeStart(tsum, edgeBand = TSUM_RADIUS * 2) {
    if (!tsum || !Number.isFinite(tsum.x) || !Number.isFinite(tsum.y)) {
      return false;
    }
    return (
      Math.abs(tsum.x - FIELD_LEFT) <= edgeBand ||
      Math.abs(FIELD_RIGHT - tsum.x) <= edgeBand ||
      Math.abs(FIELD_BOTTOM - tsum.y) <= edgeBand
    );
  }

  getStrongestModeCoronationElsaStartDirections(tsum, edgeBand = TSUM_RADIUS * 2) {
    if (!this.isStrongestModeCoronationElsaEdgeStart(tsum, edgeBand)) {
      return [];
    }
    const directions = [];
    if (Math.abs(FIELD_BOTTOM - tsum.y) <= edgeBand) {
      directions.push("horizontal");
    }
    if (
      Math.abs(tsum.x - FIELD_LEFT) <= edgeBand ||
      Math.abs(FIELD_RIGHT - tsum.x) <= edgeBand
    ) {
      directions.push("vertical");
    }
    return directions;
  }

  getStrongestModeCoronationElsaDirectionalGeometry(chain, direction, options = {}) {
    if (!Array.isArray(chain) || chain.length < 2) {
      return null;
    }
    const start = chain[0];
    const end = chain[chain.length - 1];
    const endpointEdgeBand = Number.isFinite(options.endpointEdgeBand)
      ? options.endpointEdgeBand
      : TSUM_RADIUS * 2;
    const intermediateEdgeBand = Number.isFinite(options.intermediateEdgeBand)
      ? options.intermediateEdgeBand
      : TSUM_RADIUS * 4;
    const fullBoard = !!options.fullBoard;
    const startsAtLeft = Math.abs(start.x - FIELD_LEFT) <= endpointEdgeBand;
    const startsAtRight = Math.abs(FIELD_RIGHT - start.x) <= endpointEdgeBand;
    const startsAtBottom = Math.abs(FIELD_BOTTOM - start.y) <= endpointEdgeBand;
    let primarySpan = 0;
    let perpendicularSpan = 0;
    let maxPerpendicularSpan = 0;
    let lane = 0;
    let edge = null;
    let staysInEdgeLane = false;
    if (fullBoard && direction === "vertical") {
      primarySpan = Math.abs(end.y - start.y);
      perpendicularSpan = Math.abs(end.x - start.x);
      maxPerpendicularSpan = chain.reduce(
        (maximum, node) => Math.max(maximum, Math.abs(node.x - start.x)),
        0
      );
      lane = (start.x + end.x) * 0.5;
      staysInEdgeLane = true;
    } else if (fullBoard && direction === "horizontal") {
      primarySpan = Math.abs(end.x - start.x);
      perpendicularSpan = Math.abs(end.y - start.y);
      maxPerpendicularSpan = chain.reduce(
        (maximum, node) => Math.max(maximum, Math.abs(node.y - start.y)),
        0
      );
      lane = (start.y + end.y) * 0.5;
      staysInEdgeLane = true;
    } else if (direction === "vertical" && (startsAtLeft || startsAtRight)) {
      edge = startsAtLeft && startsAtRight
        ? (Math.abs(start.x - FIELD_LEFT) <= Math.abs(FIELD_RIGHT - start.x) ? "left" : "right")
        : (startsAtLeft ? "left" : "right");
      primarySpan = Math.abs(end.y - start.y);
      perpendicularSpan = Math.abs(end.x - start.x);
      maxPerpendicularSpan = chain.reduce(
        (maximum, node) => Math.max(maximum, Math.abs(node.x - start.x)),
        0
      );
      lane = (start.x + end.x) * 0.5;
      const endInEdgeLane = Math.abs(
        edge === "left" ? end.x - FIELD_LEFT : FIELD_RIGHT - end.x
      ) <= endpointEdgeBand;
      staysInEdgeLane = chain.every((node) => (
        Math.abs((edge === "left" ? node.x - FIELD_LEFT : FIELD_RIGHT - node.x)) <= intermediateEdgeBand
      )) && endInEdgeLane;
    } else if (direction === "horizontal" && startsAtBottom) {
      edge = "bottom";
      primarySpan = Math.abs(end.x - start.x);
      perpendicularSpan = Math.abs(end.y - start.y);
      maxPerpendicularSpan = chain.reduce(
        (maximum, node) => Math.max(maximum, Math.abs(node.y - start.y)),
        0
      );
      lane = (start.y + end.y) * 0.5;
      const endInEdgeLane = Math.abs(FIELD_BOTTOM - end.y) <= endpointEdgeBand;
      staysInEdgeLane = chain.every((node) => (
        Math.abs(FIELD_BOTTOM - node.y) <= intermediateEdgeBand
      )) && endInEdgeLane;
    } else {
      return null;
    }
    const alignmentRatio = primarySpan > 0 ? perpendicularSpan / primarySpan : Infinity;
    return {
      direction,
      edge,
      primarySpan,
      perpendicularSpan,
      maxPerpendicularSpan,
      alignmentRatio,
      lane,
      endpointEdgeBand,
      intermediateEdgeBand,
      fullBoard,
      staysInEdgeLane,
      valid: (
        staysInEdgeLane &&
        primarySpan >= TSUM_RADIUS * 2 &&
        alignmentRatio <= 0.35 &&
        (!fullBoard || maxPerpendicularSpan / primarySpan <= 0.35)
      )
    };
  }

  findStrongestModeCoronationElsaDirectionalChains(
    start,
    nodes,
    rule,
    maxLength,
    direction,
    adjacency = null,
    geometryOptions = {}
  ) {
    if (!start || !Array.isArray(nodes) || !rule || maxLength < 3) {
      return [];
    }
    const stateLimit = 256;
    const resultLimit = 8;
    const getNeighbors = (node) => {
      if (adjacency?.has(node.id)) {
        return adjacency.get(node.id);
      }
      return nodes.filter((candidate) => (
        candidate.id !== node.id && this.canConnectWithChainRule(rule, node, candidate)
      ));
    };
    const stack = [{ chain: [start], used: new Set([start.id]) }];
    const results = [];
    let exploredStateCount = 0;
    while (stack.length && exploredStateCount < stateLimit) {
      const state = stack.pop();
      exploredStateCount += 1;
      const current = state.chain[state.chain.length - 1];
      const geometry = this.getStrongestModeCoronationElsaDirectionalGeometry(
        state.chain,
        direction,
        geometryOptions
      );
      if (state.chain.length >= 3 && geometry?.valid) {
        const onward = getNeighbors(current).filter((candidate) => !state.used.has(candidate.id)).length;
        const searchScore = geometry.primarySpan * 2.2
          - geometry.maxPerpendicularSpan * 3.2
          + onward * 18
          + state.chain.length * 4;
        results.push({ chain: state.chain, geometry, searchScore });
      }
      if (state.chain.length >= maxLength) {
        continue;
      }
      const neighbors = getNeighbors(current)
        .filter((candidate) => !state.used.has(candidate.id))
        .sort((a, b) => String(a.id).localeCompare(String(b.id)));
      for (let index = neighbors.length - 1; index >= 0; index -= 1) {
        const candidate = neighbors[index];
        const chain = [...state.chain, candidate];
        const candidateGeometry = this.getStrongestModeCoronationElsaDirectionalGeometry(
          chain,
          direction,
          geometryOptions
        );
        if (!candidateGeometry?.staysInEdgeLane) {
          continue;
        }
        const used = new Set(state.used);
        used.add(candidate.id);
        stack.push({ chain, used });
      }
    }
    results.sort((a, b) => (
      b.searchScore - a.searchScore ||
      String(a.chain.map((tsum) => tsum.id).join("|")).localeCompare(String(b.chain.map((tsum) => tsum.id).join("|")))
    ));
    return results.slice(0, resultLimit);
  }

  findStrongestModeCoronationElsaBestPreviewChain(options = {}) {
    if (!options.searchTier) {
      const plannerSnapshot = options.plannerSnapshot || buildCoronationElsaPlannerSnapshot(
        this,
        this.selectedSkillLevel
      );
      const committedTraceCount = this.getStrongestModeCoronationElsaSkillSummary?.()?.chainCount || 0;
      const minimumTraceCount = this.strongestModeCoronationElsaMinimumTraceCount || 4;
      const needsMinimumTraces = committedTraceCount < minimumTraceCount;
      const tiers = [
        { searchTier: "primary58", endpointEdgeBand: TSUM_RADIUS * 2, intermediateEdgeBand: TSUM_RADIUS * 4 },
        { searchTier: "secondary116", endpointEdgeBand: TSUM_RADIUS * 4, intermediateEdgeBand: TSUM_RADIUS * 4 }
      ];
      if (needsMinimumTraces) {
        tiers.push(
          { searchTier: "tertiary174", endpointEdgeBand: TSUM_RADIUS * 6, intermediateEdgeBand: TSUM_RADIUS * 6 },
          { searchTier: "fullBoard", fullBoard: true }
        );
      }
      const diagnostics = {};
      let selected = [];
      let selectedTier = null;
      for (const tier of tiers) {
        const candidate = this.findStrongestModeCoronationElsaBestPreviewChain({
          ...options,
          ...tier,
          committedTraceCount,
          plannerSnapshot
        });
        diagnostics[tier.searchTier] = this.strongestModeCoronationElsaLastTierSearchDiagnostics || null;
        if (Array.isArray(candidate) && candidate.length >= (options.minLength || 3)) {
          selected = candidate;
          selectedTier = tier.searchTier;
          break;
        }
      }
      this.strongestModeCoronationElsaLastSearchDiagnostics = {
        selectedTier,
        committedTraceCount,
        needsMinimumTraces,
        primary: diagnostics.primary58 || null,
        secondary: diagnostics.secondary116 || null,
        tertiary: diagnostics.tertiary174 || null,
        fullBoard: diagnostics.fullBoard || null
      };
      return selected;
    }
    const plannerSnapshot = options.plannerSnapshot || buildCoronationElsaPlannerSnapshot(
      this,
      this.selectedSkillLevel
    );
    const searchStartedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    const searchTier = options.searchTier;
    const endpointEdgeBand = Number.isFinite(options.endpointEdgeBand)
      ? options.endpointEdgeBand
      : TSUM_RADIUS * 2;
    const intermediateEdgeBand = Number.isFinite(options.intermediateEdgeBand)
      ? options.intermediateEdgeBand
      : TSUM_RADIUS * 4;
    const fullBoard = !!options.fullBoard;
    const geometryOptions = { endpointEdgeBand, intermediateEdgeBand, fullBoard };
    const committedTraceCount = Number.isFinite(options.committedTraceCount)
      ? options.committedTraceCount
      : (this.getStrongestModeCoronationElsaSkillSummary?.()?.chainCount || 0);
    const minimumTraceCount = this.strongestModeCoronationElsaMinimumTraceCount || 4;
    const prioritizeNextCandidate = committedTraceCount + 1 < minimumTraceCount;
    const minLength = options.minLength || 3;
    const maxLength = Number.isFinite(options.maxLength) ? options.maxLength : Infinity;
    const minY = Number.isFinite(options.minY) ? options.minY : -Infinity;
    const filterNode = typeof options.filterNode === "function" ? options.filterNode : null;
    const potentialSourceNodes = this.getStrongestModeChainNodes().filter((tsum) => tsum.y >= minY);
    const liveNodes = potentialSourceNodes.filter((tsum) => (
      tsum.y >= minY &&
      (!filterNode || filterNode(tsum))
    ));
    const searchContextByRuleKey = new Map();
    const getSearchContext = (rule, sourceNodes = liveNodes) => {
      const allowedTypeKey = Array.from(rule.allowedTypeIds || []).sort().join(",");
      const ruleKey = `${rule.mode || "normal"}:${allowedTypeKey}:${rule.subtypeId || ""}:${rule.unlimitedDistance ? 1 : 0}`;
      const canReuse = sourceNodes === liveNodes;
      if (canReuse && searchContextByRuleKey.has(ruleKey)) {
        return searchContextByRuleKey.get(ruleKey);
      }
      const nodes = sourceNodes.filter((tsum) => rule.allowedTypeIds.has(this.boardState.getResolvedType(tsum).id));
      const adjacency = new Map(nodes.map((node) => [node.id, []]));
      for (let firstIndex = 0; firstIndex < nodes.length; firstIndex += 1) {
        for (let secondIndex = firstIndex + 1; secondIndex < nodes.length; secondIndex += 1) {
          const first = nodes[firstIndex];
          const second = nodes[secondIndex];
          if (this.canConnectWithChainRule(rule, first, second)) {
            adjacency.get(first.id).push(second);
          }
          if (this.canConnectWithChainRule(rule, second, first)) {
            adjacency.get(second.id).push(first);
          }
        }
      }
      for (const neighbors of adjacency.values()) {
        neighbors.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      }
      const context = { nodes, adjacency };
      if (canReuse) {
        searchContextByRuleKey.set(ruleKey, context);
      }
      return context;
    };
    const candidateKeys = new Set();
    const directionalCandidates = [];
    let edgeStartCount = 0;
    for (const start of liveNodes) {
      const directions = fullBoard
        ? ["vertical", "horizontal"]
        : this.getStrongestModeCoronationElsaStartDirections(start, endpointEdgeBand);
      if (!directions.length) {
        continue;
      }
      edgeStartCount += 1;
      const rule = this.getChainBehaviorForStart(start);
      if (!rule || !rule.allowedTypeIds?.size) {
        continue;
      }
      const searchContext = getSearchContext(rule);
      for (const direction of directions) {
        const directionalChains = this.findStrongestModeCoronationElsaDirectionalChains(
          start,
          searchContext.nodes,
          rule,
          maxLength,
          direction,
          searchContext.adjacency,
          geometryOptions
        );
        for (const directionalChain of directionalChains) {
          const chain = directionalChain.chain;
          if (chain.length < minLength) {
            continue;
          }
          const pathKey = `${direction}:${chain.map((tsum) => String(tsum.id)).join("|")}`;
          if (candidateKeys.has(pathKey)) {
            continue;
          }
          candidateKeys.add(pathKey);
          directionalCandidates.push({ ...directionalChain, direction, pathKey });
        }
      }
    }
    if (!directionalCandidates.length) {
      const searchEndedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
      this.strongestModeCoronationElsaLastTierSearchDiagnostics = {
        searchTier,
        filtered: !!filterNode,
        liveNodeCount: liveNodes.length,
        edgeStartCount,
        directionalCandidateCount: 0,
        previewCandidateCount: 0,
        frozenCount: this.boardState.getFrozenNodesByKind("coronationElsa").length,
        elapsedMs: searchEndedAt - searchStartedAt
      };
      return [];
    }
    directionalCandidates.sort((a, b) => b.searchScore - a.searchScore || a.pathKey.localeCompare(b.pathKey));
    const previewCandidateLimitPerDirection = 32;
    const previewCandidates = ["vertical", "horizontal"].flatMap((direction) => (
      directionalCandidates
        .filter((candidate) => candidate.direction === direction)
        .slice(0, previewCandidateLimitPerDirection)
    ));
    const lineRadius = plannerSnapshot.lineRadius;
    const existingFrozenNodes = this.boardState.getFrozenNodesByKind("coronationElsa");
    const rankByIceProximity = searchTier !== "primary58" && existingFrozenNodes.length > 0;
    const getEndpointIceDistance = (chain) => {
      if (!rankByIceProximity || !chain.length) {
        return null;
      }
      const start = chain[0];
      const end = chain[chain.length - 1];
      const nearestDistance = (node) => existingFrozenNodes.reduce(
        (nearest, frozen) => Math.min(nearest, distance(node.x, node.y, frozen.x, frozen.y)),
        Infinity
      );
      return Math.round(nearestDistance(start) + nearestDistance(end));
    };
    const isBetterWithoutNextPotential = (candidate, current) => {
      if (!current) {
        return true;
      }
      if (
        rankByIceProximity &&
        candidate.iceProximityDistancePx !== current.iceProximityDistancePx
      ) {
        return candidate.iceProximityDistancePx < current.iceProximityDistancePx;
      }
      return (
        candidate.predictedClearCount > current.predictedClearCount ||
        (
          candidate.predictedClearCount === current.predictedClearCount &&
          (
            candidate.lineTargetCount > current.lineTargetCount ||
            (
              candidate.lineTargetCount === current.lineTargetCount &&
              (
                candidate.newFrozenCount > current.newFrozenCount ||
                (
                  candidate.newFrozenCount === current.newFrozenCount &&
                  candidate.pathKey < current.pathKey
                )
              )
            )
          )
        )
      );
    };
    const laneCandidates = new Map();
    const evaluatedPreviewCandidates = [];
    for (const candidate of previewCandidates) {
      const preview = computeCoronationElsaFreezePreview(
        this,
        candidate.chain,
        this.selectedSkillLevel,
        plannerSnapshot
      );
      const newFrozenCount = preview.targets.reduce((count, tsum) => (
        count + (preview.priorFrozenIds.has(tsum.id) ? 0 : 1)
      ), 0);
      const evaluated = {
        ...candidate,
        preview,
        predictedClearCount: preview.targets.length,
        lineTargetCount: preview.lineTargets.length,
        newFrozenCount,
        iceProximityDistancePx: getEndpointIceDistance(candidate.chain),
        nextChainPotential: null
      };
      evaluatedPreviewCandidates.push(evaluated);
      const laneKey = `${candidate.direction}:${Math.round(candidate.geometry.lane / Math.max(1, lineRadius))}`;
      const current = laneCandidates.get(laneKey);
      if (isBetterWithoutNextPotential(evaluated, current)) {
        laneCandidates.set(laneKey, evaluated);
      }
    }
    const candidates = prioritizeNextCandidate
      ? evaluatedPreviewCandidates
      : Array.from(laneCandidates.values());
    const getNextChainPotential = (candidate) => {
      if (candidate.nextChainPotential != null) {
        return candidate.nextChainPotential;
      }
      const frozenIds = new Set(candidate.preview.targets.map((tsum) => tsum.id));
      // Stability controls when a trace may start, not whether a route will remain
      // after this freeze. Include currently moving Tsums in this read-only lookahead.
      const remainingNodes = potentialSourceNodes.filter((tsum) => !frozenIds.has(tsum.id));
      const remainingContexts = new Map();
      const getRemainingContext = (rule) => {
        const ruleKey = `${rule.mode || "normal"}:${Array.from(rule.allowedTypeIds || []).sort().join(",")}:${rule.subtypeId || ""}:${rule.unlimitedDistance ? 1 : 0}`;
        if (!remainingContexts.has(ruleKey)) {
          remainingContexts.set(ruleKey, getSearchContext(rule, remainingNodes));
        }
        return remainingContexts.get(ruleKey);
      };
      let potential = 0;
      const nextTiers = prioritizeNextCandidate ? [
        { endpointEdgeBand: TSUM_RADIUS * 2, intermediateEdgeBand: TSUM_RADIUS * 4, fullBoard: false },
        { endpointEdgeBand: TSUM_RADIUS * 4, intermediateEdgeBand: TSUM_RADIUS * 4, fullBoard: false },
        { endpointEdgeBand: TSUM_RADIUS * 6, intermediateEdgeBand: TSUM_RADIUS * 6, fullBoard: false },
        { endpointEdgeBand, intermediateEdgeBand, fullBoard: true }
      ] : [geometryOptions];
      for (const nextTier of nextTiers) {
        for (const start of remainingNodes) {
          const directions = nextTier.fullBoard
            ? ["vertical", "horizontal"]
            : this.getStrongestModeCoronationElsaStartDirections(start, nextTier.endpointEdgeBand);
          if (!directions.length) continue;
          const rule = this.getChainBehaviorForStart(start);
          if (!rule || !rule.allowedTypeIds?.size) continue;
          const searchContext = getRemainingContext(rule);
          for (const direction of directions) {
            const nextChains = this.findStrongestModeCoronationElsaDirectionalChains(
              start, searchContext.nodes, rule, maxLength, direction, searchContext.adjacency, nextTier
            );
            for (const nextChain of nextChains) {
              potential = Math.max(potential, nextChain.chain.length);
            }
          }
          if (potential >= maxLength) break;
        }
        if (potential >= 3) break;
      }
      candidate.nextChainPotential = potential;
      return potential;
    };
    let best = candidates[0];
    for (let index = 1; index < candidates.length; index += 1) {
      const candidate = candidates[index];
      if (prioritizeNextCandidate) {
        const candidatePreservesNext = getNextChainPotential(candidate) >= 3;
        const bestPreservesNext = getNextChainPotential(best) >= 3;
        if (candidatePreservesNext !== bestPreservesNext) {
          if (candidatePreservesNext) best = candidate;
          continue;
        }
      }
      if (
        rankByIceProximity &&
        candidate.iceProximityDistancePx !== best.iceProximityDistancePx
      ) {
        if (candidate.iceProximityDistancePx < best.iceProximityDistancePx) {
          best = candidate;
        }
        continue;
      }
      if (candidate.predictedClearCount !== best.predictedClearCount) {
        if (candidate.predictedClearCount > best.predictedClearCount) {
          best = candidate;
        }
        continue;
      }
      if (candidate.lineTargetCount !== best.lineTargetCount) {
        if (candidate.lineTargetCount > best.lineTargetCount) {
          best = candidate;
        }
        continue;
      }
      if (candidate.newFrozenCount !== best.newFrozenCount) {
        if (candidate.newFrozenCount > best.newFrozenCount) {
          best = candidate;
        }
        continue;
      }
      if (prioritizeNextCandidate) {
        const candidatePotential = getNextChainPotential(candidate);
        const bestPotential = getNextChainPotential(best);
        if (candidatePotential !== bestPotential) {
          if (candidatePotential > bestPotential) best = candidate;
          continue;
        }
      }
      if (candidate.pathKey < best.pathKey) {
        best = candidate;
      }
    }
    const searchEndedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    const searchElapsedMs = searchEndedAt - searchStartedAt;
    Object.defineProperty(best.chain, "strongestModeCoronationElsaPlan", {
      configurable: true,
      value: {
        searchTier,
        direction: best.direction,
        edge: best.geometry.edge,
        lane: best.geometry.lane,
        endpointEdgeBand,
        intermediateEdgeBand,
        iceProximityDistancePx: best.iceProximityDistancePx,
        directionalCandidateCount: directionalCandidates.length,
        previewCandidateCount: previewCandidates.length,
        searchElapsedMs,
        predictedClearCount: best.predictedClearCount,
        lineTargetCount: best.lineTargetCount,
        newFrozenCount: best.newFrozenCount,
        nextChainPotential: prioritizeNextCandidate ? getNextChainPotential(best) : null,
        preservesNextTrace: prioritizeNextCandidate ? getNextChainPotential(best) >= 3 : null,
        committedTraceCountBefore: committedTraceCount
      }
    });
    this.strongestModeCoronationElsaLastTierSearchDiagnostics = {
      searchTier,
      filtered: !!filterNode,
      liveNodeCount: liveNodes.length,
      edgeStartCount,
      directionalCandidateCount: directionalCandidates.length,
      previewCandidateCount: previewCandidates.length,
      frozenCount: existingFrozenNodes.length,
      rankByIceProximity,
      prioritizeNextCandidate,
      selectedNextChainPotential: prioritizeNextCandidate ? getNextChainPotential(best) : null,
      selectedIceProximityDistancePx: best.iceProximityDistancePx,
      elapsedMs: searchElapsedMs
    };
    return best.chain;
  }

  findStrongestModeCoronationElsaProximityChain(options = {}) {
    const minLength = options.minLength || 3;
    const maxLength = Number.isFinite(options.maxLength) ? options.maxLength : Infinity;
    const minY = Number.isFinite(options.minY) ? options.minY : -Infinity;
    const frozenSampleLimit = Number.isFinite(options.frozenSampleLimit) ? options.frozenSampleLimit : 20;
    const boardCenterX = (FIELD_LEFT + FIELD_RIGHT) * 0.5;
    const anchorSide = this.strongestModeCoronationElsaAnchorSide;
    const anchorSign = anchorSide === "left" ? 1 : (anchorSide === "right" ? -1 : 0);
    const tracePlan = this.strongestModeCoronationElsaTracePlan;
    const frozenNodes = this.boardState.getFrozenNodesByKind("coronationElsa").slice(0, Math.max(1, frozenSampleLimit));
    if (!frozenNodes.length) {
      return this.findStrongestModeBestChain(options);
    }
    const liveNodes = this.getStrongestModeChainNodes().filter((tsum) => (
      tsum.y >= minY &&
      this.isStrongestModeCoronationElsaPracticalStableTsum(tsum)
    ));
    let best = [];
    let bestScore = -Infinity;
    const previewCandidateLimit = 8;
    const previewCandidates = [];
    const plannerSnapshot = buildCoronationElsaPlannerSnapshot(this, this.selectedSkillLevel);
    for (const start of liveNodes) {
      const rule = this.getChainBehaviorForStart(start);
      if (!rule || !rule.allowedTypeIds?.size) {
        continue;
      }
      const nodes = liveNodes.filter((tsum) => rule.allowedTypeIds.has(this.boardState.getResolvedType(tsum).id));
      const chain = this.findStrongestModeGreedyChain(start, nodes, rule, maxLength);
      if (chain.length < minLength) {
        continue;
      }
      let proximityScore = 0;
      let maxNearest = 0;
      for (const node of chain) {
        let nearest = Infinity;
        for (const frozen of frozenNodes) {
          const d = distance(node.x, node.y, frozen.x, frozen.y);
          if (d < nearest) {
            nearest = d;
          }
        }
        proximityScore += 1000 / (nearest + 1);
        maxNearest = Math.max(maxNearest, nearest);
      }
      const geometry = this.getStrongestModeCoronationElsaChainGeometry(chain);
      const chainCenterX = geometry?.centerX ?? boardCenterX;
      const chainCenterY = geometry?.centerY ?? FIELD_CENTER_Y;
      const anchorPenalty = anchorSign !== 0 ? ((chainCenterX - boardCenterX) * anchorSign) * 0.05 : 0;
      const verticalSpan = geometry?.verticalSpan ?? 0;
      const horizontalSpan = geometry?.horizontalSpan ?? 0;
      const anchorParallelBonus = anchorSign !== 0 && verticalSpan > horizontalSpan ? 14 : 0;
      const farIcePenalty = Math.max(0, maxNearest - 115) * 0.18;
      let tracePlanBonus = 0;
      let tracePlanPenalty = 0;
      if (tracePlan && geometry) {
        const chainLine = tracePlan.direction === "vertical" ? chainCenterX : chainCenterY;
        const sameDirection = geometry.direction === tracePlan.direction;
        const laneStep = 48;
        const shiftSign = tracePlan.anchorSide === "left" ? 1 : -1;
        const targetLine = tracePlan.direction === "vertical"
          ? Math.max(FIELD_LEFT, Math.min(FIELD_RIGHT, (tracePlan.lastLine ?? tracePlan.anchorLine) + shiftSign * laneStep))
          : Math.max(FIELD_TOP, Math.min(FIELD_BOTTOM, (tracePlan.lastLine ?? tracePlan.anchorLine) + laneStep));
        const distanceToTargetLine = Math.abs(chainLine - targetLine);
        const distanceToAnchorLine = Math.abs(chainLine - tracePlan.anchorLine);
        tracePlanBonus += sameDirection ? 22 : 0;
        tracePlanBonus += Math.max(0, 80 - distanceToTargetLine) * 0.32;
        tracePlanBonus += Math.max(0, 130 - distanceToAnchorLine) * 0.08;
        tracePlanPenalty += Math.max(0, distanceToAnchorLine - 190) * 0.12;
      }
      const score = proximityScore + chain.length * 5 + anchorParallelBonus + tracePlanBonus
        - anchorPenalty - farIcePenalty - tracePlanPenalty;
      previewCandidates.push({ chain, score });
      previewCandidates.sort((a, b) => b.score - a.score);
      if (previewCandidates.length > previewCandidateLimit) {
        previewCandidates.length = previewCandidateLimit;
      }
      if (score > bestScore) {
        best = chain;
        bestScore = score;
      }
    }
    const findRemainingPotentialChainLength = (excludedIds) => {
      const remainingNodes = liveNodes.filter((tsum) => !excludedIds.has(tsum.id));
      let bestLength = 0;
      for (const start of remainingNodes) {
        const rule = this.getChainBehaviorForStart(start);
        if (!rule || !rule.allowedTypeIds?.size) {
          continue;
        }
        const nodes = remainingNodes.filter((tsum) => rule.allowedTypeIds.has(this.boardState.getResolvedType(tsum).id));
        const chain = this.findStrongestModeGreedyChain(start, nodes, rule, maxLength);
        if (chain.length > bestLength) {
          bestLength = chain.length;
          if (bestLength >= 4) {
            break;
          }
        }
      }
      return bestLength;
    };
    for (const candidate of previewCandidates) {
      const preview = computeCoronationElsaFreezePreview(
        this,
        candidate.chain,
        this.selectedSkillLevel,
        plannerSnapshot
      );
      const priorOverlapCount = preview.targets.filter((tsum) => preview.priorFrozenIds.has(tsum.id)).length;
      const newFrozenCount = preview.targets.length - priorOverlapCount;
      const excludedIds = new Set(candidate.chain.map((tsum) => tsum.id));
      const remainingPotentialLength = findRemainingPotentialChainLength(excludedIds);
      const nextCandidatePotential = (
        remainingPotentialLength >= 3
          ? 10 + (remainingPotentialLength >= 4 ? 4 : 0)
          : 0
      );
      const previewScore = (
        preview.lineTargets.length * 0.35 +
        preview.surroundTargets.length * 0.75 +
        priorOverlapCount * 0.85 +
        newFrozenCount * 0.18 +
        nextCandidatePotential
      );
      const finalScore = candidate.score + previewScore;
      if (finalScore > bestScore) {
        best = candidate.chain;
        bestScore = finalScore;
      }
    }
    return best;
  }

  findStrongestModeCoronationElsaLowerChain(options = {}) {
    const safeLowerY = Math.max(
      Number.isFinite(options.minY) ? options.minY : -Infinity,
      FIELD_CENTER_Y
    );
    return this.findStrongestModeBestChain({
      ...options,
      minY: safeLowerY,
      filterNode: (tsum) => this.isStrongestModeCoronationElsaPracticalStableTsum(tsum)
    });
  }

  findStrongestModeCoronationElsaEdgeChain(options = {}) {
    const minLength = options.minLength || 3;
    const maxLength = Number.isFinite(options.maxLength) ? options.maxLength : Infinity;
    const minY = Number.isFinite(options.minY) ? options.minY : -Infinity;
    const boardCenterX = (FIELD_LEFT + FIELD_RIGHT) * 0.5;
    const anchorSide = this.strongestModeCoronationElsaAnchorSide;
    const anchorX = anchorSide === "left" ? FIELD_LEFT : (anchorSide === "right" ? FIELD_RIGHT : null);
    const tracePlan = this.strongestModeCoronationElsaTracePlan;
    const liveNodes = this.getStrongestModeChainNodes().filter((tsum) => (
      tsum.y >= minY &&
      this.isStrongestModeCoronationElsaPracticalStableTsum(tsum)
    ));
    let best = [];
    let bestScore = -Infinity;
    let bestCenterX = boardCenterX;
    for (const start of liveNodes) {
      const rule = this.getChainBehaviorForStart(start);
      if (!rule || !rule.allowedTypeIds?.size) {
        continue;
      }
      const nodes = liveNodes.filter((tsum) => rule.allowedTypeIds.has(this.boardState.getResolvedType(tsum).id));
      const chain = this.findStrongestModeGreedyChain(start, nodes, rule, maxLength);
      if (chain.length < minLength) {
        continue;
      }
      const geometry = this.getStrongestModeCoronationElsaChainGeometry(chain);
      const chainCenterX = geometry?.centerX ?? boardCenterX;
      const chainCenterY = geometry?.centerY ?? FIELD_CENTER_Y;
      const verticalSpan = geometry?.verticalSpan ?? 0;
      const horizontalSpan = geometry?.horizontalSpan ?? 0;
      const edgeDistance = Math.min(
        Math.abs(chainCenterX - FIELD_LEFT),
        Math.abs(FIELD_RIGHT - chainCenterX)
      );
      const startEdgeDistance = Math.min(
        Math.abs((geometry?.startX ?? chainCenterX) - FIELD_LEFT),
        Math.abs(FIELD_RIGHT - (geometry?.startX ?? chainCenterX))
      );
      const edgeBonus = Math.max(0, 150 - edgeDistance) * (tracePlan ? 0.28 : 0.48);
      const startEdgeBonus = Math.max(0, 130 - startEdgeDistance) * (tracePlan ? 0.18 : 0.42);
      const verticalEdgeBonus = verticalSpan > horizontalSpan ? (tracePlan ? 16 : 34) : 0;
      const centerCrossPenalty = (
        Math.min(geometry?.startX ?? chainCenterX, geometry?.endX ?? chainCenterX) < boardCenterX &&
        Math.max(geometry?.startX ?? chainCenterX, geometry?.endX ?? chainCenterX) > boardCenterX
      ) ? (tracePlan ? 18 : 32) : 0;
      const score = anchorX == null
        ? Math.abs(chainCenterX - boardCenterX) + chain.length * 5 + edgeBonus + startEdgeBonus + verticalEdgeBonus - centerCrossPenalty
        : -Math.abs(chainCenterX - anchorX) + chain.length * 5 + edgeBonus + startEdgeBonus + verticalEdgeBonus - centerCrossPenalty;
      if (score > bestScore) {
        best = chain;
        bestScore = score;
        bestCenterX = chainCenterX;
      }
    }
    if (best.length >= minLength && anchorX == null) {
      this.strongestModeCoronationElsaAnchorSide = bestCenterX <= boardCenterX ? "left" : "right";
    }
    return best;
  }

  getStrongestModeCoronationElsaFlowSafetyContext() {
    const safePlayableY = this.getStrongestModeCoronationElsaSafePlayableY();
    const lowerPlayableNodeCount = this.countStrongestModePlayableNodesBelowCeiling();
    const physicsBodies = Object.freeze([...this.getPhysicsBodies()]);
    return Object.freeze({
      safePlayableY,
      lowerPlayableNodeCount,
      lowerBoardFilled: lowerPlayableNodeCount >= this.strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap,
      physicsBodies,
      supportStateByBody: buildStrongestModeCoronationElsaFlowSupportStates(this, physicsBodies)
    });
  }

  getStrongestModeCoronationElsaFlowSafetyState(tsum, context = null) {
    const flowContext = context || this.getStrongestModeCoronationElsaFlowSafetyContext();
    return classifyStrongestModeCoronationElsaFlowSafety(this, tsum, flowContext);
  }

  isStrongestModeCoronationElsaStableTsum(tsum) {
    if (!tsum || tsum.dead || tsum.removing || tsum.clearOccupying || tsum.inChain) {
      return false;
    }
    if (!this.isTsumInPlayArea(tsum)) {
      return false;
    }
    if (tsum.y < this.getStrongestModeCoronationElsaSafePlayableY()) {
      return false;
    }
    const flowState = classifyStrongestModeCoronationElsaFlowSafety(this, tsum);
    if (Number.isFinite(flowState.spawnAgeSec) && flowState.spawnAgeSec < this.strongestModeCoronationElsaStableMinSpawnAgeSec) {
      return false;
    }
    const velocityThreshold = this.strongestModeCoronationElsaStableVelocityThreshold;
    if (Math.abs(tsum.vx) > velocityThreshold || Math.abs(tsum.vy) > velocityThreshold) {
      return false;
    }
    return flowState.settled;
  }

  isStrongestModeCoronationElsaPracticalStableTsum(tsum) {
    if (!tsum || tsum.dead || tsum.removing || tsum.clearOccupying || tsum.inChain) {
      return false;
    }
    if (this.boardState.isFrozen(tsum) || this.boardState.hasBubble(tsum)) {
      return false;
    }
    if (!this.isTsumInPlayArea(tsum)) {
      return false;
    }
    if (tsum.y < this.getStrongestModeCoronationElsaSafePlayableY()) {
      return false;
    }
    const flowState = classifyStrongestModeCoronationElsaFlowSafety(this, tsum);
    if (flowState.recentSpawn) return false;
    const velocityThreshold = this.strongestModeCoronationElsaPracticalStableVelocityThreshold;
    return Math.abs(tsum.vx || 0) <= velocityThreshold && Math.abs(tsum.vy || 0) <= velocityThreshold;
  }

  isStrongestModeCoronationElsaSemiStableTsum(tsum) {
    if (!tsum || tsum.dead || tsum.removing || tsum.clearOccupying || tsum.inChain) {
      return false;
    }
    if (this.boardState.isFrozen(tsum) || this.boardState.hasBubble(tsum)) {
      return false;
    }
    if (!this.isTsumInPlayArea(tsum)) {
      return false;
    }
    if (tsum.y < this.getStrongestModeCoronationElsaSafePlayableY()) {
      return false;
    }
    const flowState = classifyStrongestModeCoronationElsaFlowSafety(this, tsum);
    if (Number.isFinite(flowState.spawnAgeSec) && flowState.spawnAgeSec < this.strongestModeCoronationElsaStableMinSpawnAgeSec) {
      return false;
    }
    const velocityThreshold = this.strongestModeCoronationElsaSemiStableVelocityThreshold;
    return Math.abs(tsum.vx || 0) <= velocityThreshold && Math.abs(tsum.vy || 0) <= velocityThreshold;
  }

  resetStrongestModeCoronationElsaTracePlan() {
    this.strongestModeCoronationElsaTracePlan = null;
  }

  getStrongestModeCoronationElsaChainGeometry(chain) {
    if (!Array.isArray(chain) || chain.length === 0) {
      return null;
    }
    let sumX = 0;
    let sumY = 0;
    for (const node of chain) {
      sumX += node.x;
      sumY += node.y;
    }
    const centerX = sumX / chain.length;
    const centerY = sumY / chain.length;
    const start = chain[0];
    const end = chain[chain.length - 1];
    const verticalSpan = Math.abs((end?.y ?? centerY) - (start?.y ?? centerY));
    const horizontalSpan = Math.abs((end?.x ?? centerX) - (start?.x ?? centerX));
    const direction = verticalSpan >= horizontalSpan ? "vertical" : "horizontal";
    const line = direction === "vertical" ? centerX : centerY;
    return {
      centerX,
      centerY,
      startX: start?.x ?? centerX,
      startY: start?.y ?? centerY,
      endX: end?.x ?? centerX,
      endY: end?.y ?? centerY,
      verticalSpan,
      horizontalSpan,
      direction,
      line
    };
  }

  recordStrongestModeCoronationElsaTracePlanChain(chain) {
    if (!this.strongestModeEnabled || this.myTsum?.id !== "coronationElsa") {
      return;
    }
    const geometry = this.getStrongestModeCoronationElsaChainGeometry(chain);
    if (!geometry) {
      return;
    }
    if (!this.strongestModeCoronationElsaTracePlan) {
      const boardCenterX = (FIELD_LEFT + FIELD_RIGHT) * 0.5;
      const anchorSide = geometry.centerX <= boardCenterX ? "left" : "right";
      this.strongestModeCoronationElsaTracePlan = {
        direction: geometry.direction,
        anchorLine: geometry.line,
        anchorSide,
        lastLine: geometry.line
      };
      this.strongestModeCoronationElsaAnchorSide = anchorSide;
      return;
    }
    this.strongestModeCoronationElsaTracePlan.lastLine = geometry.line;
  }

  getStrongestModeCoronationElsaNoChainDiagnostics() {
    const strategyChain = strongestSkillStrategies.coronationElsa(this, { track: false }) || [];
    const stableFallbackChain = this.findStrongestModeCoronationElsaBestPreviewChain({
      minLength: 3,
      maxLength: 6,
      minY: this.getStrongestModeCoronationElsaSafePlayableY(),
      filterNode: (tsum) => this.isStrongestModeCoronationElsaPracticalStableTsum(tsum)
    }) || [];
    const relaxedFallbackChain = this.findStrongestModeCoronationElsaBestPreviewChain({
      minLength: 3,
      maxLength: 6,
      minY: this.getStrongestModeCoronationElsaSafePlayableY()
    }) || [];
    const relaxedFallbackStableNodeCount = relaxedFallbackChain.filter((tsum) => (
      this.isStrongestModeCoronationElsaStableTsum(tsum)
    )).length;
    return {
      strategyChainLength: strategyChain.length,
      stableFallbackChainLength: stableFallbackChain.length,
      relaxedFallbackChainLength: relaxedFallbackChain.length,
      relaxedFallbackStableNodeCount,
      relaxedFallbackUnstableNodeCount: Math.max(0, relaxedFallbackChain.length - relaxedFallbackStableNodeCount)
    };
  }

  shouldWaitForStrongestModeCoronationElsaNoFreezeTarget(playableCount, frozenCount, diagnostics) {
    if (frozenCount > 0) {
      this.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
      return false;
    }
    const canWait = !!(
      diagnostics &&
      playableCount >= this.strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap &&
      diagnostics.strategyChainLength === 0 &&
      diagnostics.stableFallbackChainLength === 0 &&
      diagnostics.relaxedFallbackChainLength >= 3 &&
      diagnostics.relaxedFallbackStableNodeCount === 0 &&
      diagnostics.relaxedFallbackUnstableNodeCount > 0 &&
      this.strongestModeCoronationElsaNoFreezeTargetWaitFrames < this.strongestModeCoronationElsaNoFreezeTargetMaxWaitFrames
    );
    if (!canWait) {
      return false;
    }
    this.strongestModeCoronationElsaNoFreezeTargetWaitFrames += 1;
    return true;
  }

  shouldWaitForStrongestModeCoronationElsaEarlyFreezeTap(playableCount, frozenCount) {
    if (this.strongestModeCoronationElsaPendingExtraFreezeTap) {
      this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
      return false;
    }
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    const chainCount = summary?.chainCount || 0;
    const freezeApplyCount = summary?.freezeApplyCount || 0;
    if (frozenCount >= 35 || chainCount >= 4 || freezeApplyCount >= 4) {
      this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
      return false;
    }
    const canWait = !!(
      frozenCount > 0 &&
      playableCount >= this.strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap &&
      this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames < this.strongestModeCoronationElsaEarlyFreezeTapMaxWaitFrames
    );
    if (!canWait) {
      return false;
    }
    this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames += 1;
    return true;
  }

  tryTapStrongestModeCoronationElsaFreezeTarget(specialTarget, options = {}) {
    if (!options.planValidated) {
      const decision = this.planStrongestModeCoronationElsaAction?.();
      if (decision && decision.plan?.action !== "tap") return false;
      if (!decision) {
        const anyTraceChain = this.findStrongestModeCoronationElsaAnyTraceChain();
        if (Array.isArray(anyTraceChain) && anyTraceChain.length >= 3) return false;
      }
    }
    if (!specialTarget || specialTarget.type !== "freeze") {
      return false;
    }
    const readiness = this.evaluateStrongestModeCoronationElsaIceTapReadiness?.(specialTarget);
    if (!readiness?.ready) {
      if (options.planValidated) {
        this.strongestModeCoronationElsaPendingTapPrediction = null;
      }
      return false;
    }
    const target = specialTarget.target;
    const tapped = this.inputRouter.handleTap(
      { x: target?.x ?? specialTarget.x, y: target?.y ?? specialTarget.y },
      { frozenTarget: target || null }
    );
    if (!tapped) {
      if (options.planValidated) {
        this.strongestModeCoronationElsaPendingTapPrediction = null;
      }
      return false;
    }
    const summary = this.getStrongestModeCoronationElsaSkillSummary?.();
    if (summary) {
      summary.tapPendingGeometryCount = Math.max(0, this.strongestModeCoronationElsaSettleOpportunityCycle?.pendingGeometryNodeCount || 0);
      summary.tapFutureTraceRelevantPendingCount = Math.max(0, this.strongestModeCoronationElsaSettleOpportunityCycle?.futureTraceRelevantPendingCount || 0);
      summary.tracesBeforeTap = Math.max(0, this.strongestModeCoronationElsaSettleOpportunityCycle?.traceCount || 0);
      const physicsStepCount = this.strongestModeCoronationElsaPhysicsStepCount || 0;
      summary.finalTraceCommitToTapPhysicsTicks = summary.finalTraceCommitPhysicsStepCount == null
        ? null
        : Math.max(0, physicsStepCount - summary.finalTraceCommitPhysicsStepCount);
      summary.finalTraceCommitToTapMs = summary.finalTraceCommitElapsedSec == null
        ? null
        : Math.max(0, ((this.elapsed || 0) - summary.finalTraceCommitElapsedSec) * 1000);
      summary.iceTapReadyToTapPhysicsTicks = summary.iceTapReadyPhysicsStepCount == null
        ? null
        : Math.max(0, physicsStepCount - summary.iceTapReadyPhysicsStepCount);
    }
    this.strongestModeCoronationElsaNoChainFrames = 0;
    this.strongestModeCoronationElsaNoTraceDurationSec = 0;
    this.strongestModeCoronationElsaStopLogged = false;
    this.strongestModeCoronationElsaPendingExtraFreezeTap = false;
    this.strongestModeCoronationElsaSuppressRelaxedFallback = false;
    this.strongestModeCoronationElsaSuppressSpecialTapFrames = 0;
    this.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
    this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
    this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
    this.strongestModeCoronationElsaForceNextSpawnWave = true;
    this.resetStrongestModeCoronationElsaSettleOpportunityState?.();
    this.resetStrongestModeCoronationElsaIceTapReadiness?.();
    return true;
  }

  tryTapStrongestModeCoronationElsaCompletedIce(hasTraceCandidate = false) {
    if (this.strongestModeCoronationElsaPendingExtraFreezeTap) {
      return false;
    }
    const frozenCount = this.boardState.getFrozenNodesByKind("coronationElsa").length;
    const committedTraceCount = this.getStrongestModeCoronationElsaSkillSummary()?.chainCount || 0;
    const anyTraceChain = this.findStrongestModeCoronationElsaAnyTraceChain();
    const hasAnyTraceCandidate = (
      hasTraceCandidate ||
      (Array.isArray(anyTraceChain) && anyTraceChain.length >= 3)
    );
    if (!shouldTapStrongestModeCoronationElsaCompletedIce({
      frozenCount,
      noTraceDurationSec: this.strongestModeCoronationElsaNoTraceDurationSec,
      hasTraceCandidate: hasAnyTraceCandidate,
      committedTraceCount,
      minimumTraceCount: this.strongestModeCoronationElsaMinimumTraceCount || 4
    })) {
      return false;
    }
    const specialTarget = this.findStrongestSpecialTapTarget();
    if (!specialTarget || specialTarget.type !== "freeze") {
      return false;
    }
    return this.tryTapStrongestModeCoronationElsaFreezeTarget(specialTarget);
  }

  shouldWaitForStrongestModeCoronationElsaUnsafeFreezeTap(frozenCount, specialTarget) {
    if (this.strongestModeCoronationElsaPendingExtraFreezeTap) {
      this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
      return false;
    }
    if (
      frozenCount < 35 ||
      frozenCount >= 38 ||
      !specialTarget ||
      specialTarget.type !== "freeze"
    ) {
      this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
      return false;
    }
    const safeChain = this.findStrongestModeCoronationElsaSafeWaitReleaseChain();
    if (Array.isArray(safeChain) && safeChain.length >= 3) {
      this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
      return true;
    }
    if (this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames < this.strongestModeCoronationElsaUnsafeFreezeTapMaxWaitFrames) {
      this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames += 1;
      return true;
    }
    return false;
  }

  findStrongestModeCoronationElsaSafeWaitReleaseChain() {
    return this.findStrongestModeCoronationElsaBestPreviewChain({
      minLength: 3,
      maxLength: 6,
      minY: this.getStrongestModeCoronationElsaSafePlayableY(),
      filterNode: (tsum) => this.isStrongestModeCoronationElsaPracticalStableTsum(tsum)
    }) || [];
  }

  shouldRecordStrongestModeCoronationElsaSummary() {
    return !!(
      (this.coronationElsaDebug || this.coronationElsaPerf) &&
      this.strongestModeEnabled &&
      this.myTsum?.id === "coronationElsa"
    );
  }

  ensureCodexLogBuffer() {
    if (typeof window === "undefined") {
      return null;
    }
    if (!Array.isArray(window.__codexLogBuffer)) {
      window.__codexLogBuffer = [];
    }
    return window.__codexLogBuffer;
  }

  pushCodexDebugLog(label, payload = {}) {
    if (!this.coronationElsaDebug) {
      return;
    }
    const buffer = this.ensureCodexLogBuffer();
    if (!buffer) {
      return;
    }
    buffer.push({
      label,
      elapsed: this.elapsed,
      payload: { ...payload }
    });
    const maxCodexLogBufferEntries = 150;
    if (buffer.length > maxCodexLogBufferEntries) {
      buffer.splice(0, buffer.length - maxCodexLogBufferEntries);
    }
  }

  ensureCodexDebugOverlay() {
    if (!this.coronationElsaDebug || typeof document === "undefined") {
      return null;
    }
    if (this.codexDebugOverlay?.isConnected) {
      return this.codexDebugOverlay;
    }
    const overlay = document.createElement("pre");
    overlay.id = "codexDebugOverlay";
    overlay.style.position = "fixed";
    overlay.style.left = "8px";
    overlay.style.right = "8px";
    overlay.style.bottom = "8px";
    overlay.style.maxHeight = "180px";
    overlay.style.margin = "0";
    overlay.style.padding = "8px";
    overlay.style.zIndex = "9998";
    overlay.style.overflow = "hidden";
    overlay.style.pointerEvents = "none";
    overlay.style.background = "rgba(0, 0, 0, 0.72)";
    overlay.style.color = "#b9f7ff";
    overlay.style.border = "1px solid rgba(185, 247, 255, 0.45)";
    overlay.style.borderRadius = "6px";
    overlay.style.font = "11px Consolas, monospace";
    overlay.style.lineHeight = "1.35";
    overlay.style.whiteSpace = "pre-wrap";
    overlay.textContent = "[CODEXLOG overlay ready]";
    document.body.appendChild(overlay);
    this.codexDebugOverlay = overlay;
    return overlay;
  }

  appendCodexDebugOverlayLog(line) {
    const overlay = this.ensureCodexDebugOverlay();
    if (!overlay) {
      return;
    }
    this.codexDebugOverlayLines.push(line);
    const maxOverlayLines = 10;
    if (this.codexDebugOverlayLines.length > maxOverlayLines) {
      this.codexDebugOverlayLines.splice(0, this.codexDebugOverlayLines.length - maxOverlayLines);
    }
    overlay.textContent = this.codexDebugOverlayLines.join("\n");
  }

  logCodexCoronationPayload(prefix, payload = {}) {
    if (!this.coronationElsaDebug) {
      return;
    }
    const line = `${prefix} ${JSON.stringify(payload)}`;
    console.log(line);
    this.appendCodexDebugOverlayLog(line);
  }

  beginStrongestModeCoronationElsaSkillSummary(sessionId) {
    this.strongestModeCoronationElsaInflowWaitStartedAt = null;
    this.strongestModeCoronationElsaInflowWaitReason = null;
    if (!this.shouldRecordStrongestModeCoronationElsaSummary()) {
      return;
    }
    this.strongestModeCoronationElsaSkillSummary = {
      sessionId,
      skillStartedElapsedSec: Math.max(0, this.elapsed || 0),
      chainCount: 0,
      totalChainLength: 0,
      maxChainLength: 0,
      freezeApplyCount: 0,
      totalFreezeTargets: 0,
      totalNewFrozenCount: 0,
      maxFrozenCountDuringSkill: 0,
      frozenCountBeforeTap: 0,
      collectedFrozenCount: 0,
      actualClearTargetsCount: 0,
      playableLowWaitCount: 0,
      noChainCandidateCount: 0,
      busyAfterChainCount: 0,
      previewStrategyPickCount: 0,
      proximityStrategyPickCount: 0,
      fallbackStrategyPickCount: 0,
      performChainsCallCount: 0,
      chainAttemptCount: 0,
      chainSuccessCount: 0,
      chainCommittedCount: 0,
      strategyChainStartCount: 0,
      stableFallbackChainStartCount: 0,
      relaxedFallbackChainStartCount: 0,
      unknownChainStartCount: 0,
      unstableChainStartCount: 0,
      strategyUnstableChainStartCount: 0,
      stableFallbackUnstableChainStartCount: 0,
      relaxedFallbackUnstableChainStartCount: 0,
      unknownUnstableChainStartCount: 0,
      maxChainStartAbsVx: 0,
      maxChainStartAbsVy: 0,
      waitReleaseNoRecentSpawnsCount: 0,
      waitReleaseRequiredSettledCount: 0,
      minRecentSpawnWaitDuration: null,
      maxRecentSpawnWaitDuration: 0,
      minSecondsBetweenChainStarts: null,
      minFirstTsumAgeAtChainStart: null,
      minNewestSpawnAgeAtChainStart: null,
      plannerRunCount: 0,
      plannerExactRunCount: 0,
      plannerBeamRunCount: 0,
      plannerTotalSearchMs: 0,
      plannerMaxSearchMs: 0,
      plannerExactSearchSamplesMs: [],
      plannerBeamSearchSamplesMs: [],
      plannerTotalPlanActionSamplesMs: [],
      plannerFlowSupportBuildSamplesMs: [],
      plannerSnapshotBuildSamplesMs: [],
      plannerAdjacencyBuildSamplesMs: [],
      plannerSolveSamplesMs: [],
      plannerValidationSamplesMs: [],
      plannerOver4msCount: 0,
      plannerOver8msCount: 0,
      plannerOver16msCount: 0,
      plannerSupportCacheHitCount: 0,
      plannerAdjacencyCacheHitCount: 0,
      plannerCallsPerFrameMax: 0,
      traceExecutionSamplesMs: [],
      traceExecutionTotalMs: 0,
      traceExecutionMaxMs: 0,
      plannerCallsPerTraceSamples: [],
      plannerExploredStateCount: 0,
      plannerMemoHitCount: 0,
      plannerRootCandidateCount: 0,
      plannerRootDedupedCandidateCount: 0,
      plannerSafeTraceCandidateCount: 0,
      plannerUnsafeTraceCandidateCount: 0,
      plannerUnsafeTransitionRejectedCount: 0,
      plannerRootLegalTraceCandidateCount: 0,
      plannerRootSafeTraceCandidateCount: 0,
      plannerRootFlowBlockedTraceCandidateCount: 0,
      plannerFutureTemporarilyUnsafeCandidateCount: 0,
      plannerInflowUnsafeNodeCount: 0,
      plannerUpperInflowNodeCount: 0,
      plannerRecentSpawnCount: 0,
      plannerUnsettledNodeCount: 0,
      plannerStableSupportNodeCount: 0,
      plannerDynamicSupportNodeCount: 0,
      plannerGenuineFallSpaceNodeCount: 0,
      plannerSettlingOpportunityNodeCount: 0,
      plannerPendingGeometryNodeCount: 0,
      plannerStableSupportButUnsettledCount: 0,
      plannerSettlingOpportunityAboveSelectionCount: 0,
      plannerActiveInflowAboveSelectionCount: 0,
      plannerPendingGeometryAboveSelectionCount: 0,
      plannerSelectedCandidateVerticalSpan: 0,
      plannerLowerPlayableNodeCount: 0,
      plannerCalculatedMaxAdditionalTraces: 0,
      plannerSelectedRouteProjectedTotalTraces: 0,
      plannerSelectedFirstChainLength: 0,
      plannerSelectedNextFrozenCount: 0,
      plannerSelectedUnsafeNewlyFrozenCount: 0,
      plannerSelectedCandidateMinY: null,
      plannerSelectedCandidateMaxY: null,
      plannerSelectedCandidateMeanY: null,
      plannerSelectedCandidateUpperHalfNodeCount: 0,
      plannerSelectedCandidateLowerHalfNodeCount: 0,
      plannerActiveInflowMinY: null,
      plannerActiveInflowMaxY: null,
      plannerActiveInflowMeanY: null,
      plannerActiveInflowUpperHalfNodeCount: 0,
      plannerActiveInflowLowerHalfNodeCount: 0,
      waitForInflowCount: 0,
      waitForBoardRefillCount: 0,
      waitForInflowTotalDurationSec: 0,
      waitForInflowMinDurationSec: null,
      waitForInflowMaxDurationSec: 0,
      waitForInflowToSafeTraceCount: 0,
      opportunityWaitCount: 0,
      opportunityWaitCompletedCount: 0,
      opportunityWaitTotalDurationMs: 0,
      opportunityWaitMinDurationMs: null,
      opportunityWaitMaxDurationMs: 0,
      opportunityWaitReleaseReasonCounts: {},
      opportunityWaitRootCandidateIncreasedCount: 0,
      opportunityWaitRootSafeCandidateIncreasedCount: 0,
      opportunityWaitMaxAdditionalTracesIncreasedCount: 0,
      opportunityWaitSameWaveSuppressedCount: 0,
      primaryOpportunityWaitCount: 0,
      secondaryMicroWaitCount: 0,
      preTapSettleWaitCount: 0,
      preTapSettleWaitTotalMs: 0,
      preTapSettleWaitTraceRecoveredCount: 0,
      preTapSettleWaitTapCount: 0,
      boardTraceReadinessWaitCount: 0,
      traceRecoveryWaitCount: 0,
      traceRecoveryTraceRecoveredCount: 0,
      traceRecoveryTapCount: 0,
      traceWaitEvents: [],
      tapFutureTraceRelevantPendingCount: 0,
      totalSettleWaitMs: 0,
      waitBudgetRemainingMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityCycleWaitBudgetMs,
      tapPendingGeometryCount: 0,
      tracesBeforeTap: 0,
      finalTracePreWaitCount: 0,
      finalTracePreWaitTotalMs: 0,
      finalTracePreWaitPhysicsTicks: 0,
      finalTracePreWaitFreezeTargetGain: 0,
      finalTraceRelatedUnsettledCount: 0,
      finalTraceMaxVelocity: 0,
      finalTraceMaxPositionDelta: 0,
      finalTraceCommitPhysicsStepCount: null,
      finalTraceCommitElapsedSec: null,
      iceTapReadyPhysicsStepCount: null,
      iceTapReadyElapsedSec: null,
      finalTraceCommitToTapPhysicsTicks: null,
      finalTraceCommitToTapMs: null,
      iceTapReadyToTapPhysicsTicks: null,
      iceTapReady: false,
      iceTapBlockReason: null,
      iceTapStablePhysicsTicks: 0,
      iceTapRequiredStablePhysicsTicks: CORONATION_ELSA_PLANNER_CONFIG.iceTapStablePhysicsTicks,
      iceTapPhysicsStepCount: 0,
      iceTapRelevantUnstableCount: 0,
      iceTapPendingGeometryCount: 0,
      iceTapActiveInflowCount: 0,
      iceTapRecentSpawnCount: 0,
      iceTapMeaningfulMotionCount: 0,
      iceTapPositionDeltaCount: 0,
      iceTapComponentNodeCount: 0,
      iceTapImpactNodeCount: 0,
      firstTraceBoardReadiness: null,
      opportunityWaitWallClockSamplesMs: [],
      opportunityWaitGameplayDeltaSamplesMs: [],
      opportunityWaitPlannerBlockedSamplesMs: [],
      opportunityWaitPhysicsStepSamples: [],
      executedUnsafeTransitionCount: 0,
      plannerTerminalEffectiveClear: 0,
      plannerTerminalPredictedRawCoins: 0,
      actualIceTapEffectiveClear: 0,
      actualIceTapRawCoins: 0,
      plannerEffectiveClearDifference: 0,
      plannerRawCoinsDifference: 0,
      endedBy: null
    };
  }

  getStrongestModeCoronationElsaSkillSummary(sessionId = null) {
    const summary = this.strongestModeCoronationElsaSkillSummary;
    if (!summary) {
      return null;
    }
    if (sessionId && summary.sessionId !== sessionId) {
      return null;
    }
    return summary;
  }

  recordStrongestModeCoronationElsaChainCommit(sessionId, chainLength, freezeTargetCount, newFrozenCount, totalFrozenCount) {
    const summary = this.getStrongestModeCoronationElsaSkillSummary(sessionId);
    if (!summary) {
      return;
    }
    summary.chainCount += 1;
    summary.totalChainLength += Math.max(0, chainLength || 0);
    summary.maxChainLength = Math.max(summary.maxChainLength, chainLength || 0);
    summary.freezeApplyCount += 1;
    summary.totalFreezeTargets += Math.max(0, freezeTargetCount || 0);
    summary.totalNewFrozenCount += Math.max(0, newFrozenCount || 0);
    summary.maxFrozenCountDuringSkill = Math.max(summary.maxFrozenCountDuringSkill, totalFrozenCount || 0);
  }

  recordStrongestModeCoronationElsaPlannerRun(plan) {
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (!summary || !plan?.diagnostics) return;
    const diagnostics = plan.diagnostics;
    summary.plannerRunCount += 1;
    if (plan.mode === "progressive") summary.plannerProgressiveRunCount = (summary.plannerProgressiveRunCount || 0) + 1;
    if (diagnostics.searchContinued) summary.plannerSearchContinuedCount = (summary.plannerSearchContinuedCount || 0) + 1;
    if (diagnostics.budgetTapFallback) summary.plannerBudgetTapFallbackCount = (summary.plannerBudgetTapFallbackCount || 0) + 1;
    if (Number.isFinite(diagnostics.firstSafeCandidateMs)) summary.plannerFirstSafeCandidateMs = diagnostics.firstSafeCandidateMs;
    if (plan.mode === "exact") summary.plannerExactRunCount += 1;
    if (plan.mode === "beam") summary.plannerBeamRunCount += 1;
    if (plan.mode === "exact") summary.plannerExactSearchSamplesMs.push(Math.max(0, diagnostics.searchTimeMs || 0));
    if (plan.mode === "beam") summary.plannerBeamSearchSamplesMs.push(Math.max(0, diagnostics.searchTimeMs || 0));
    summary.plannerTotalSearchMs += Math.max(0, diagnostics.searchTimeMs || 0);
    summary.plannerMaxSearchMs = Math.max(summary.plannerMaxSearchMs, diagnostics.searchTimeMs || 0);
    summary.plannerTotalPlanActionSamplesMs.push(Math.max(0, diagnostics.totalPlanActionMs || 0));
    summary.plannerFlowSupportBuildSamplesMs.push(Math.max(0, diagnostics.flowSupportBuildMs || 0));
    summary.plannerSnapshotBuildSamplesMs.push(Math.max(0, diagnostics.snapshotBuildMs || 0));
    summary.plannerAdjacencyBuildSamplesMs.push(Math.max(0, diagnostics.adjacencyBuildMs || 0));
    summary.plannerSolveSamplesMs.push(Math.max(0, diagnostics.solveMs || diagnostics.searchTimeMs || 0));
    summary.plannerValidationSamplesMs.push(Math.max(0, diagnostics.validationMs || 0));
    if ((diagnostics.totalPlanActionMs || 0) > 4) summary.plannerOver4msCount += 1;
    if ((diagnostics.totalPlanActionMs || 0) > 8) summary.plannerOver8msCount += 1;
    if ((diagnostics.totalPlanActionMs || 0) > 16) summary.plannerOver16msCount += 1;
    if (diagnostics.supportCacheHit) summary.plannerSupportCacheHitCount += 1;
    if (diagnostics.adjacencyCacheHit) summary.plannerAdjacencyCacheHitCount += 1;
    summary.plannerCallsPerFrameMax = Math.max(
      summary.plannerCallsPerFrameMax,
      diagnostics.plannerCallsThisFrame || 0
    );
    summary.plannerExploredStateCount += Math.max(0, diagnostics.exploredStateCount || 0);
    summary.plannerMemoHitCount += Math.max(0, diagnostics.memoHitCount || 0);
    summary.plannerRootCandidateCount = diagnostics.rootCandidateCount || 0;
    summary.plannerRootDedupedCandidateCount = diagnostics.rootDedupedCandidateCount || 0;
    summary.plannerSafeTraceCandidateCount = diagnostics.safeTraceCandidateCount || 0;
    summary.plannerUnsafeTraceCandidateCount = diagnostics.unsafeTraceCandidateCount || 0;
    summary.plannerUnsafeTransitionRejectedCount += Math.max(0, diagnostics.unsafeTransitionRejectedCount || 0);
    summary.plannerRootLegalTraceCandidateCount = diagnostics.rootLegalTraceCandidateCount || 0;
    summary.plannerRootSafeTraceCandidateCount = diagnostics.rootSafeTraceCandidateCount || 0;
    summary.plannerRootFlowBlockedTraceCandidateCount = diagnostics.rootFlowBlockedTraceCandidateCount || 0;
    summary.plannerFutureTemporarilyUnsafeCandidateCount += Math.max(0, diagnostics.futureTemporarilyUnsafeCandidateCount || 0);
    summary.plannerInflowUnsafeNodeCount = diagnostics.inflowUnsafeNodeCount || 0;
    summary.plannerUpperInflowNodeCount = diagnostics.upperInflowNodeCount || 0;
    summary.plannerRecentSpawnCount = diagnostics.recentSpawnCount || 0;
    summary.plannerUnsettledNodeCount = diagnostics.unsettledNodeCount || 0;
    summary.plannerStableSupportNodeCount = diagnostics.stableSupportNodeCount || 0;
    summary.plannerDynamicSupportNodeCount = diagnostics.dynamicSupportNodeCount || 0;
    summary.plannerGenuineFallSpaceNodeCount = diagnostics.genuineFallSpaceNodeCount || 0;
    summary.plannerSettlingOpportunityNodeCount = diagnostics.settlingOpportunityNodeCount || 0;
    summary.plannerPendingGeometryNodeCount = diagnostics.pendingGeometryNodeCount || 0;
    summary.plannerStableSupportButUnsettledCount = diagnostics.stableSupportButUnsettledCount || 0;
    summary.plannerSettlingOpportunityAboveSelectionCount = diagnostics.settlingOpportunityAboveSelectionCount || 0;
    summary.plannerActiveInflowAboveSelectionCount = diagnostics.activeInflowAboveSelectionCount || 0;
    summary.plannerPendingGeometryAboveSelectionCount = diagnostics.pendingGeometryAboveSelectionCount || 0;
    summary.plannerSelectedCandidateVerticalSpan = diagnostics.selectedCandidateVerticalSpan || 0;
    summary.plannerLowerPlayableNodeCount = diagnostics.lowerPlayableNodeCount || 0;
    summary.plannerCalculatedMaxAdditionalTraces = diagnostics.calculatedMaxAdditionalTraces || 0;
    summary.plannerSelectedRouteProjectedTotalTraces = diagnostics.selectedRouteProjectedTotalTraces || 0;
    summary.plannerSelectedFirstChainLength = diagnostics.selectedFirstChainLength || 0;
    summary.plannerSelectedNextFrozenCount = diagnostics.selectedNextFrozenCount || 0;
    summary.plannerSelectedUnsafeNewlyFrozenCount = diagnostics.selectedUnsafeNewlyFrozenCount || 0;
    summary.plannerSelectedCandidateMinY = diagnostics.selectedCandidateMinY ?? null;
    summary.plannerSelectedCandidateMaxY = diagnostics.selectedCandidateMaxY ?? null;
    summary.plannerSelectedCandidateMeanY = diagnostics.selectedCandidateMeanY ?? null;
    summary.plannerSelectedCandidateUpperHalfNodeCount = diagnostics.selectedCandidateUpperHalfNodeCount || 0;
    summary.plannerSelectedCandidateLowerHalfNodeCount = diagnostics.selectedCandidateLowerHalfNodeCount || 0;
    summary.plannerActiveInflowMinY = diagnostics.activeInflowMinY ?? null;
    summary.plannerActiveInflowMaxY = diagnostics.activeInflowMaxY ?? null;
    summary.plannerActiveInflowMeanY = diagnostics.activeInflowMeanY ?? null;
    summary.plannerActiveInflowUpperHalfNodeCount = diagnostics.activeInflowUpperHalfNodeCount || 0;
    summary.plannerActiveInflowLowerHalfNodeCount = diagnostics.activeInflowLowerHalfNodeCount || 0;
    summary.plannerTerminalEffectiveClear = diagnostics.terminalEffectiveClear || 0;
    summary.plannerTerminalPredictedRawCoins = diagnostics.terminalPredictedRawCoins || 0;
  }

  recordStrongestModeCoronationElsaPlannerDecision(plan) {
    if (!plan) return;
    if (plan.waitReason === STRONGEST_MODE_CORONATION_ELSA_SETTLE_OPPORTUNITY_WAIT_REASON) return;
    if (plan.action === "wait") {
      if (!Number.isFinite(this.strongestModeCoronationElsaInflowWaitStartedAt)) {
        this.strongestModeCoronationElsaInflowWaitStartedAt = this.elapsed;
        this.strongestModeCoronationElsaInflowWaitReason = plan.waitReason || "WAIT_FOR_INFLOW";
        const summary = this.getStrongestModeCoronationElsaSkillSummary();
        if (summary) {
          if (this.strongestModeCoronationElsaInflowWaitReason === "WAIT_FOR_BOARD_REFILL") {
            summary.waitForBoardRefillCount += 1;
          } else {
            summary.waitForInflowCount += 1;
          }
        }
        if (this.coronationElsaDebug !== false) {
          this.logCodexCoronationPayload("[CODEXLOG CORONATION WAIT FOR INFLOW]", {
            event: "start",
            elapsed: this.elapsed,
            ...plan.diagnostics
          });
        }
      }
      return;
    }
    if (!Number.isFinite(this.strongestModeCoronationElsaInflowWaitStartedAt)) return;
    const durationSec = Math.max(0, this.elapsed - this.strongestModeCoronationElsaInflowWaitStartedAt);
    const waitReason = this.strongestModeCoronationElsaInflowWaitReason || "WAIT_FOR_INFLOW";
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (summary) {
      summary.waitForInflowTotalDurationSec += durationSec;
      summary.waitForInflowMinDurationSec = summary.waitForInflowMinDurationSec == null
        ? durationSec
        : Math.min(summary.waitForInflowMinDurationSec, durationSec);
      summary.waitForInflowMaxDurationSec = Math.max(summary.waitForInflowMaxDurationSec, durationSec);
      if (plan.action === "trace" && waitReason === "WAIT_FOR_INFLOW") {
        summary.waitForInflowToSafeTraceCount += 1;
      }
    }
    if (this.coronationElsaDebug !== false) {
      this.logCodexCoronationPayload("[CODEXLOG CORONATION WAIT FOR INFLOW]", {
        event: "release",
        releasedTo: plan.action,
        waitReason,
        durationSec,
        elapsed: this.elapsed,
        ...plan.diagnostics
      });
    }
    this.strongestModeCoronationElsaInflowWaitStartedAt = null;
    this.strongestModeCoronationElsaInflowWaitReason = null;
  }

  recordStrongestModeCoronationElsaOpportunityDecision(result, basePlan) {
    if (!result) return;
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (result.suppressedSameWave) {
      const waveId = this.strongestModeCoronationElsaSettleWaveId;
      if (this.strongestModeCoronationElsaOpportunitySuppressionRecordedWaveId !== waveId) {
        this.strongestModeCoronationElsaOpportunitySuppressionRecordedWaveId = waveId;
        if (summary) summary.opportunityWaitSameWaveSuppressedCount += 1;
      }
    }
    if (!result.event) return;
    if (result.event.type === "start") {
      this.strongestModeCoronationElsaOpportunitySuppressionRecordedWaveId = null;
      this.strongestModeCoronationElsaOpportunityPerfBaseline = Object.freeze({
        wallClockMs: coronationElsaPlannerNowMs(),
        gameplayDeltaSec: this.strongestModeCoronationElsaGameplayDeltaTotalSec || 0,
        plannerBlockedMs: this.strongestModeCoronationElsaPlannerBlockedTotalMs || 0,
        physicsStepCount: this.strongestModeCoronationElsaPhysicsStepCount || 0
      });
      if (summary) {
        summary.opportunityWaitCount += 1;
        if (result.event.kind === "readiness") summary.boardTraceReadinessWaitCount += 1;
        if (result.event.kind === "recovery") summary.traceRecoveryWaitCount += 1;
        summary.traceWaitEvents ||= [];
        summary.traceWaitEvents.push({
          phase: "start",
          kind: result.event.kind,
          maxAdditionalTraces: result.event.baselineMaxAdditionalTraces,
          futureTraceRelevantPendingCount: basePlan?.diagnostics?.futureTraceRelevantPendingCount || 0
        });
      }
      if (this.coronationElsaDebug !== false) {
        this.logCodexCoronationPayload("[CODEXLOG CORONATION SETTLE OPPORTUNITY]", {
          event: "start",
          elapsed: this.elapsed,
          ...result.event,
          ...(basePlan?.diagnostics || {})
        });
      }
      return;
    }
    if (result.event.type !== "release") return;
    if (summary) {
      const durationMs = Math.max(0, result.event.durationMs || 0);
      summary.opportunityWaitCompletedCount += 1;
      summary.opportunityWaitTotalDurationMs += durationMs;
      summary.totalSettleWaitMs += durationMs;
      if (result.event.kind === "pre-tap") {
        summary.preTapSettleWaitTotalMs += durationMs;
        if (result.plan?.action === "trace") summary.preTapSettleWaitTraceRecoveredCount += 1;
        if (result.plan?.action === "tap") summary.preTapSettleWaitTapCount += 1;
      }
      if (result.event.kind === "recovery") {
        if (result.plan?.action === "trace") summary.traceRecoveryTraceRecoveredCount += 1;
        if (result.plan?.action === "tap") summary.traceRecoveryTapCount += 1;
      }
      summary.traceWaitEvents ||= [];
      summary.traceWaitEvents.push({
        phase: "release",
        kind: result.event.kind,
        releaseReason: result.event.releaseReason,
        maxAdditionalTracesBefore: result.event.baselineMaxAdditionalTraces,
        maxAdditionalTracesAfter: result.event.currentMaxAdditionalTraces,
        releasedTo: result.plan?.action || null,
        durationMs
      });
      summary.waitBudgetRemainingMs = Math.max(0, CORONATION_ELSA_PLANNER_CONFIG.opportunityCycleWaitBudgetMs - (
        this.strongestModeCoronationElsaSettleOpportunityCycle?.totalWaitMs || 0
      ));
      summary.opportunityWaitMinDurationMs = summary.opportunityWaitMinDurationMs == null
        ? durationMs
        : Math.min(summary.opportunityWaitMinDurationMs, durationMs);
      summary.opportunityWaitMaxDurationMs = Math.max(summary.opportunityWaitMaxDurationMs, durationMs);
      summary.opportunityWaitReleaseReasonCounts[result.event.releaseReason] = (
        summary.opportunityWaitReleaseReasonCounts[result.event.releaseReason] || 0
      ) + 1;
      if (result.event.rootCandidateCountIncreased) summary.opportunityWaitRootCandidateIncreasedCount += 1;
      if (result.event.rootSafeCandidateCountIncreased) summary.opportunityWaitRootSafeCandidateIncreasedCount += 1;
      if (result.event.maxAdditionalTracesIncreased) summary.opportunityWaitMaxAdditionalTracesIncreasedCount += 1;
      const baseline = this.strongestModeCoronationElsaOpportunityPerfBaseline;
      if (baseline) {
        summary.opportunityWaitWallClockSamplesMs ||= [];
        summary.opportunityWaitGameplayDeltaSamplesMs ||= [];
        summary.opportunityWaitPlannerBlockedSamplesMs ||= [];
        summary.opportunityWaitPhysicsStepSamples ||= [];
        summary.opportunityWaitWallClockSamplesMs.push(Math.max(
          0,
          coronationElsaPlannerNowMs() - baseline.wallClockMs
        ));
        summary.opportunityWaitGameplayDeltaSamplesMs.push(Math.max(
          0,
          ((this.strongestModeCoronationElsaGameplayDeltaTotalSec || 0) - baseline.gameplayDeltaSec) * 1000
        ));
        summary.opportunityWaitPlannerBlockedSamplesMs.push(Math.max(
          0,
          (this.strongestModeCoronationElsaPlannerBlockedTotalMs || 0) - baseline.plannerBlockedMs
        ));
        summary.opportunityWaitPhysicsStepSamples.push(Math.max(
          0,
          (this.strongestModeCoronationElsaPhysicsStepCount || 0) - baseline.physicsStepCount
        ));
      }
    }
    this.strongestModeCoronationElsaOpportunityPerfBaseline = null;
    if (this.coronationElsaDebug !== false) {
      this.logCodexCoronationPayload("[CODEXLOG CORONATION SETTLE OPPORTUNITY]", {
        event: "release",
        elapsed: this.elapsed,
        releasedTo: result.plan?.action || null,
        ...result.event,
        ...(basePlan?.diagnostics || {})
      });
    }
  }

  recordStrongestModeCoronationElsaIceTapActual(stats = {}) {
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (!summary) return;
    const prediction = stats.prediction || {};
    summary.actualIceTapEffectiveClear = Math.max(0, stats.effectiveClearCount || 0);
    summary.actualIceTapRawCoins = Math.max(0, stats.rawCoins || 0);
    summary.plannerEffectiveClearDifference = summary.actualIceTapEffectiveClear - Math.max(0, prediction.effectiveClearCount || 0);
    summary.plannerRawCoinsDifference = summary.actualIceTapRawCoins - Math.max(0, prediction.rawCoins || 0);
  }

  recordStrongestModeCoronationElsaStrategyPick(type) {
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (!summary) {
      return;
    }
    if (type === "preview") {
      summary.previewStrategyPickCount += 1;
    } else if (type === "proximity") {
      summary.proximityStrategyPickCount += 1;
    } else {
      summary.fallbackStrategyPickCount += 1;
    }
  }

  recordStrongestModeCoronationElsaPlayableLowWait() {
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (summary) {
      summary.playableLowWaitCount += 1;
    }
  }

  recordStrongestModeCoronationElsaNoChainCandidate() {
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (summary) {
      summary.noChainCandidateCount += 1;
    }
  }

  recordStrongestModeCoronationElsaBusyAfterChain() {
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (summary) {
      summary.busyAfterChainCount += 1;
    }
  }

  recordStrongestModeCoronationElsaIceTapStats(stats = {}) {
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (!summary) {
      return;
    }
    summary.frozenCountBeforeTap = Math.max(0, stats.frozenCountBeforeTap || 0);
    summary.collectedFrozenCount = Math.max(0, stats.collectedFrozenCount || 0);
    summary.actualClearTargetsCount = Math.max(0, stats.actualClearTargetsCount || 0);
  }

  emitStrongestModeCoronationElsaSkillSummary(endedBy) {
    const summary = this.getStrongestModeCoronationElsaSkillSummary();
    if (!summary) {
      return;
    }
    if (Number.isFinite(this.strongestModeCoronationElsaInflowWaitStartedAt)) {
      this.recordStrongestModeCoronationElsaPlannerDecision({ action: "none", diagnostics: {} });
    }
    const chainCount = summary.chainCount || 0;
    const averageChainLength = chainCount > 0 ? Number((summary.totalChainLength / chainCount).toFixed(3)) : 0;
    const summarizeMs = (samples = []) => {
      if (!samples.length) return Object.freeze({ avg: 0, median: 0, p95: 0, max: 0 });
      const sorted = samples.slice().sort((a, b) => a - b);
      const percentile = (ratio) => sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1)];
      return Object.freeze({
        avg: Number((sorted.reduce((sum, value) => sum + value, 0) / sorted.length).toFixed(3)),
        median: Number(percentile(0.5).toFixed(3)),
        p95: Number(percentile(0.95).toFixed(3)),
        max: Number(sorted[sorted.length - 1].toFixed(3))
      });
    };
    summary.endedBy = endedBy || summary.endedBy || "unknown";
    const summaryPayload = {
      chainCount: summary.chainCount,
      averageChainLength,
      maxChainLength: summary.maxChainLength,
      freezeApplyCount: summary.freezeApplyCount,
      totalFreezeTargets: summary.totalFreezeTargets,
      totalNewFrozenCount: summary.totalNewFrozenCount,
      maxFrozenCountDuringSkill: summary.maxFrozenCountDuringSkill,
      frozenCountBeforeTap: summary.frozenCountBeforeTap,
      collectedFrozenCount: summary.collectedFrozenCount,
      actualClearTargetsCount: summary.actualClearTargetsCount,
      playableLowWaitCount: summary.playableLowWaitCount,
      noChainCandidateCount: summary.noChainCandidateCount,
      busyAfterChainCount: summary.busyAfterChainCount,
      previewStrategyPickCount: summary.previewStrategyPickCount,
      proximityStrategyPickCount: summary.proximityStrategyPickCount,
      fallbackStrategyPickCount: summary.fallbackStrategyPickCount,
      performChainsCallCount: summary.performChainsCallCount,
      chainAttemptCount: summary.chainAttemptCount,
      chainSuccessCount: summary.chainSuccessCount,
      chainCommittedCount: summary.chainCommittedCount,
      strategyChainStartCount: summary.strategyChainStartCount,
      stableFallbackChainStartCount: summary.stableFallbackChainStartCount,
      relaxedFallbackChainStartCount: summary.relaxedFallbackChainStartCount,
      unknownChainStartCount: summary.unknownChainStartCount,
      unstableChainStartCount: summary.unstableChainStartCount,
      strategyUnstableChainStartCount: summary.strategyUnstableChainStartCount,
      stableFallbackUnstableChainStartCount: summary.stableFallbackUnstableChainStartCount,
      relaxedFallbackUnstableChainStartCount: summary.relaxedFallbackUnstableChainStartCount,
      unknownUnstableChainStartCount: summary.unknownUnstableChainStartCount,
      maxChainStartAbsVx: summary.maxChainStartAbsVx,
      maxChainStartAbsVy: summary.maxChainStartAbsVy,
      waitReleaseNoRecentSpawnsCount: summary.waitReleaseNoRecentSpawnsCount,
      waitReleaseRequiredSettledCount: summary.waitReleaseRequiredSettledCount,
      minRecentSpawnWaitDuration: summary.minRecentSpawnWaitDuration,
      maxRecentSpawnWaitDuration: summary.maxRecentSpawnWaitDuration,
      minSecondsBetweenChainStarts: summary.minSecondsBetweenChainStarts,
      minFirstTsumAgeAtChainStart: summary.minFirstTsumAgeAtChainStart,
      minNewestSpawnAgeAtChainStart: summary.minNewestSpawnAgeAtChainStart,
      plannerMode: summary.plannerProgressiveRunCount > 0 ? "progressive" : (summary.plannerBeamRunCount > 0 ? "beam" : "exact"),
      plannerProgressiveRunCount: summary.plannerProgressiveRunCount || 0,
      plannerSearchContinuedCount: summary.plannerSearchContinuedCount || 0,
      plannerBudgetTapFallbackCount: summary.plannerBudgetTapFallbackCount || 0,
      plannerFirstSafeCandidateMs: summary.plannerFirstSafeCandidateMs ?? null,
      plannerRunCount: summary.plannerRunCount,
      plannerExactRunCount: summary.plannerExactRunCount,
      plannerBeamRunCount: summary.plannerBeamRunCount,
      plannerAverageSearchMs: summary.plannerRunCount > 0
        ? Number((summary.plannerTotalSearchMs / summary.plannerRunCount).toFixed(3))
        : 0,
      plannerMaxSearchMs: Number(summary.plannerMaxSearchMs.toFixed(3)),
      plannerExactSearchMs: summarizeMs(summary.plannerExactSearchSamplesMs),
      plannerBeamSearchMs: summarizeMs(summary.plannerBeamSearchSamplesMs),
      totalPlanActionMs: summarizeMs(summary.plannerTotalPlanActionSamplesMs),
      flowSupportBuildMs: summarizeMs(summary.plannerFlowSupportBuildSamplesMs),
      snapshotBuildMs: summarizeMs(summary.plannerSnapshotBuildSamplesMs),
      adjacencyBuildMs: summarizeMs(summary.plannerAdjacencyBuildSamplesMs),
      solveMs: summarizeMs(summary.plannerSolveSamplesMs),
      validationMs: summarizeMs(summary.plannerValidationSamplesMs),
      traceExecutionMs: summarizeMs(summary.traceExecutionSamplesMs),
      plannerOver4msCount: summary.plannerOver4msCount,
      plannerOver8msCount: summary.plannerOver8msCount,
      plannerOver16msCount: summary.plannerOver16msCount,
      plannerCallsPerFrameMax: summary.plannerCallsPerFrameMax,
      plannerCallsPerTrace: summarizeMs(summary.plannerCallsPerTraceSamples),
      plannerSupportCacheHitRate: summary.plannerRunCount > 0
        ? Number((summary.plannerSupportCacheHitCount / summary.plannerRunCount).toFixed(3))
        : 0,
      plannerAdjacencyCacheHitRate: summary.plannerRunCount > 0
        ? Number((summary.plannerAdjacencyCacheHitCount / summary.plannerRunCount).toFixed(3))
        : 0,
      opportunityWaitWallClockMs: summarizeMs(summary.opportunityWaitWallClockSamplesMs),
      opportunityWaitGameplayDeltaMs: summarizeMs(summary.opportunityWaitGameplayDeltaSamplesMs),
      opportunityWaitPlannerBlockedMs: summarizeMs(summary.opportunityWaitPlannerBlockedSamplesMs),
      opportunityWaitPhysicsUpdates: summarizeMs(summary.opportunityWaitPhysicsStepSamples),
      plannerExploredStateCount: summary.plannerExploredStateCount,
      plannerMemoHitCount: summary.plannerMemoHitCount,
      plannerRootCandidateCount: summary.plannerRootCandidateCount,
      plannerRootDedupedCandidateCount: summary.plannerRootDedupedCandidateCount,
      plannerSafeTraceCandidateCount: summary.plannerSafeTraceCandidateCount,
      plannerUnsafeTraceCandidateCount: summary.plannerUnsafeTraceCandidateCount,
      plannerUnsafeTransitionRejectedCount: summary.plannerUnsafeTransitionRejectedCount,
      plannerRootLegalTraceCandidateCount: summary.plannerRootLegalTraceCandidateCount,
      plannerRootSafeTraceCandidateCount: summary.plannerRootSafeTraceCandidateCount,
      plannerRootFlowBlockedTraceCandidateCount: summary.plannerRootFlowBlockedTraceCandidateCount,
      plannerFutureTemporarilyUnsafeCandidateCount: summary.plannerFutureTemporarilyUnsafeCandidateCount,
      plannerInflowUnsafeNodeCount: summary.plannerInflowUnsafeNodeCount,
      plannerUpperInflowNodeCount: summary.plannerUpperInflowNodeCount,
      plannerRecentSpawnCount: summary.plannerRecentSpawnCount,
      plannerUnsettledNodeCount: summary.plannerUnsettledNodeCount,
      plannerStableSupportNodeCount: summary.plannerStableSupportNodeCount,
      plannerDynamicSupportNodeCount: summary.plannerDynamicSupportNodeCount,
      plannerGenuineFallSpaceNodeCount: summary.plannerGenuineFallSpaceNodeCount,
      plannerLowerPlayableNodeCount: summary.plannerLowerPlayableNodeCount,
      plannerCalculatedMaxAdditionalTraces: summary.plannerCalculatedMaxAdditionalTraces,
      plannerSelectedRouteProjectedTotalTraces: summary.plannerSelectedRouteProjectedTotalTraces,
      plannerSelectedFirstChainLength: summary.plannerSelectedFirstChainLength,
      plannerSelectedNextFrozenCount: summary.plannerSelectedNextFrozenCount,
      plannerSelectedUnsafeNewlyFrozenCount: summary.plannerSelectedUnsafeNewlyFrozenCount,
      plannerSelectedCandidateMinY: summary.plannerSelectedCandidateMinY,
      plannerSelectedCandidateMaxY: summary.plannerSelectedCandidateMaxY,
      plannerSelectedCandidateMeanY: summary.plannerSelectedCandidateMeanY,
      plannerSelectedCandidateUpperHalfNodeCount: summary.plannerSelectedCandidateUpperHalfNodeCount,
      plannerSelectedCandidateLowerHalfNodeCount: summary.plannerSelectedCandidateLowerHalfNodeCount,
      plannerActiveInflowMinY: summary.plannerActiveInflowMinY,
      plannerActiveInflowMaxY: summary.plannerActiveInflowMaxY,
      plannerActiveInflowMeanY: summary.plannerActiveInflowMeanY,
      plannerActiveInflowUpperHalfNodeCount: summary.plannerActiveInflowUpperHalfNodeCount,
      plannerActiveInflowLowerHalfNodeCount: summary.plannerActiveInflowLowerHalfNodeCount,
      waitForInflowCount: summary.waitForInflowCount,
      waitForBoardRefillCount: summary.waitForBoardRefillCount,
      waitForInflowAverageDurationSec: (summary.waitForInflowCount + summary.waitForBoardRefillCount) > 0
        ? Number((summary.waitForInflowTotalDurationSec / (
          summary.waitForInflowCount + summary.waitForBoardRefillCount
        )).toFixed(3))
        : 0,
      waitForInflowMinDurationSec: summary.waitForInflowMinDurationSec,
      waitForInflowMaxDurationSec: summary.waitForInflowMaxDurationSec,
      waitForInflowToSafeTraceCount: summary.waitForInflowToSafeTraceCount,
      opportunityWaitCount: summary.opportunityWaitCount,
      opportunityWaitCompletedCount: summary.opportunityWaitCompletedCount,
      opportunityWaitAverageDurationMs: summary.opportunityWaitCompletedCount > 0
        ? Number((summary.opportunityWaitTotalDurationMs / summary.opportunityWaitCompletedCount).toFixed(3))
        : 0,
      opportunityWaitMinDurationMs: summary.opportunityWaitMinDurationMs,
      opportunityWaitMaxDurationMs: Number(summary.opportunityWaitMaxDurationMs.toFixed(3)),
      opportunityWaitReleaseReasonCounts: { ...summary.opportunityWaitReleaseReasonCounts },
      opportunityWaitRootCandidateIncreaseRate: summary.opportunityWaitCompletedCount > 0
        ? Number((summary.opportunityWaitRootCandidateIncreasedCount / summary.opportunityWaitCompletedCount).toFixed(3))
        : 0,
      opportunityWaitRootSafeCandidateIncreaseRate: summary.opportunityWaitCompletedCount > 0
        ? Number((summary.opportunityWaitRootSafeCandidateIncreasedCount / summary.opportunityWaitCompletedCount).toFixed(3))
        : 0,
      opportunityWaitMaxAdditionalTracesIncreaseRate: summary.opportunityWaitCompletedCount > 0
        ? Number((summary.opportunityWaitMaxAdditionalTracesIncreasedCount / summary.opportunityWaitCompletedCount).toFixed(3))
        : 0,
      opportunityWaitSameWaveSuppressedCount: summary.opportunityWaitSameWaveSuppressedCount,
      primaryOpportunityWaitCount: summary.primaryOpportunityWaitCount,
      secondaryMicroWaitCount: summary.secondaryMicroWaitCount,
      preTapSettleWaitCount: summary.preTapSettleWaitCount,
      preTapSettleWaitTotalMs: Number(summary.preTapSettleWaitTotalMs.toFixed(3)),
      preTapSettleWaitTraceRecoveredCount: summary.preTapSettleWaitTraceRecoveredCount,
      preTapSettleWaitTapCount: summary.preTapSettleWaitTapCount,
      boardTraceReadinessWaitCount: summary.boardTraceReadinessWaitCount,
      traceRecoveryWaitCount: summary.traceRecoveryWaitCount,
      traceRecoveryTraceRecoveredCount: summary.traceRecoveryTraceRecoveredCount,
      traceRecoveryTapCount: summary.traceRecoveryTapCount,
      totalSettleWaitMs: Number(summary.totalSettleWaitMs.toFixed(3)),
      waitBudgetRemainingMs: Number(summary.waitBudgetRemainingMs.toFixed(3)),
      settlingOpportunityNodeCount: summary.plannerSettlingOpportunityNodeCount,
      settlingOpportunityAboveSelectionCount: summary.plannerSettlingOpportunityAboveSelectionCount,
      pendingGeometryNodeCount: summary.plannerPendingGeometryNodeCount,
      pendingGeometryAboveSelectionCount: summary.plannerPendingGeometryAboveSelectionCount,
      stableSupportButUnsettledCount: summary.plannerStableSupportButUnsettledCount,
      activeInflowAboveSelectionCount: summary.plannerActiveInflowAboveSelectionCount,
      tapPendingGeometryCount: summary.tapPendingGeometryCount,
      tracesBeforeTap: summary.tracesBeforeTap,
      finalTracePreWaitCount: summary.finalTracePreWaitCount,
      finalTracePreWaitTotalMs: Number(summary.finalTracePreWaitTotalMs.toFixed(3)),
      finalTracePreWaitPhysicsTicks: summary.finalTracePreWaitPhysicsTicks,
      finalTracePreWaitFreezeTargetGain: summary.finalTracePreWaitFreezeTargetGain,
      finalTraceRelatedUnsettledCount: summary.finalTraceRelatedUnsettledCount,
      finalTraceMaxVelocity: Number(summary.finalTraceMaxVelocity.toFixed(3)),
      finalTraceMaxPositionDelta: Number(summary.finalTraceMaxPositionDelta.toFixed(3)),
      finalTraceCommitToTapPhysicsTicks: summary.finalTraceCommitToTapPhysicsTicks,
      finalTraceCommitToTapMs: summary.finalTraceCommitToTapMs == null ? null : Number(summary.finalTraceCommitToTapMs.toFixed(3)),
      iceTapReadyToTapPhysicsTicks: summary.iceTapReadyToTapPhysicsTicks,
      tapFutureTraceRelevantPendingCount: summary.tapFutureTraceRelevantPendingCount,
      iceTapReady: summary.iceTapReady,
      iceTapWaitElapsedMs: summary.iceTapWaitElapsedMs || 0,
      iceTapWaitLimitReached: !!summary.iceTapWaitLimitReached,
      iceTapBlockReason: summary.iceTapBlockReason,
      iceTapStablePhysicsTicks: summary.iceTapStablePhysicsTicks,
      iceTapRequiredStablePhysicsTicks: summary.iceTapRequiredStablePhysicsTicks,
      iceTapPhysicsStepCount: summary.iceTapPhysicsStepCount,
      iceTapRelevantUnstableCount: summary.iceTapRelevantUnstableCount,
      iceTapPendingGeometryCount: summary.iceTapPendingGeometryCount,
      iceTapActiveInflowCount: summary.iceTapActiveInflowCount,
      iceTapRecentSpawnCount: summary.iceTapRecentSpawnCount,
      iceTapMeaningfulMotionCount: summary.iceTapMeaningfulMotionCount,
      iceTapPositionDeltaCount: summary.iceTapPositionDeltaCount,
      iceTapComponentNodeCount: summary.iceTapComponentNodeCount,
      iceTapImpactNodeCount: summary.iceTapImpactNodeCount,
      firstTraceBoardReadiness: summary.firstTraceBoardReadiness,
      selectedCandidateVerticalSpan: summary.plannerSelectedCandidateVerticalSpan,
      executedUnsafeTransitionCount: summary.executedUnsafeTransitionCount,
      opportunityWaitMaxConfiguredMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs,
      plannerTerminalEffectiveClear: summary.plannerTerminalEffectiveClear,
      plannerTerminalPredictedRawCoins: summary.plannerTerminalPredictedRawCoins,
      actualTraceCount: summary.chainCount,
      tracesPerTap: summary.endedBy === "iceTap" ? summary.chainCount : null,
      oneTraceThenTap: summary.endedBy === "iceTap" && summary.chainCount === 1,
      fourOrMoreTraces: summary.endedBy === "iceTap" && summary.chainCount >= 4,
      actualIceTapEffectiveClear: summary.actualIceTapEffectiveClear,
      actualIceTapRawCoins: summary.actualIceTapRawCoins,
      skillDurationSec: Number(Math.max(0, (this.elapsed || 0) - summary.skillStartedElapsedSec).toFixed(3)),
      rawCoinsPerGameSecond: (this.elapsed || 0) > summary.skillStartedElapsedSec
        ? Number((summary.actualIceTapRawCoins / ((this.elapsed || 0) - summary.skillStartedElapsedSec)).toFixed(3))
        : 0,
      plannerEffectiveClearDifference: summary.plannerEffectiveClearDifference,
      plannerRawCoinsDifference: summary.plannerRawCoinsDifference,
      afterChainDelay: this.strongestModeCoronationElsaAfterChainDelay,
      recentSpawnLookbackSec: this.strongestModeCoronationElsaRecentSpawnLookbackSec,
      noRecentSpawnMinWaitSec: this.strongestModeCoronationElsaNoRecentSpawnMinWaitSec,
      noRecentSpawnMaxWaitSec: this.strongestModeCoronationElsaNoRecentSpawnMaxWaitSec,
      suppressSpecialTapFrames: this.strongestModeCoronationElsaSuppressSpecialTapFrames,
      stableMinSpawnAgeSec: this.strongestModeCoronationElsaStableMinSpawnAgeSec,
      stableVelocityThreshold: this.strongestModeCoronationElsaStableVelocityThreshold,
      endedBy: summary.endedBy
    };
    if (this.coronationElsaPerf && typeof document !== "undefined") {
      let output = document.getElementById("coronationElsaPerfResults");
      if (!output) {
        output = document.createElement("script");
        output.id = "coronationElsaPerfResults";
        output.type = "application/json";
        output.hidden = true;
        document.body.appendChild(output);
      }
      const samples = output.textContent ? JSON.parse(output.textContent) : [];
      const perfSample = {
        ...summaryPayload,
        rawSamples: {
          totalPlanActionMs: summary.plannerTotalPlanActionSamplesMs.slice(),
          exactSearchMs: summary.plannerExactSearchSamplesMs.slice(),
          beamSearchMs: summary.plannerBeamSearchSamplesMs.slice(),
          flowSupportBuildMs: summary.plannerFlowSupportBuildSamplesMs.slice(),
          snapshotBuildMs: summary.plannerSnapshotBuildSamplesMs.slice(),
          adjacencyBuildMs: summary.plannerAdjacencyBuildSamplesMs.slice(),
          solveMs: summary.plannerSolveSamplesMs.slice(),
          validationMs: summary.plannerValidationSamplesMs.slice(),
          traceExecutionMs: summary.traceExecutionSamplesMs.slice(),
          plannerCallsPerTrace: summary.plannerCallsPerTraceSamples.slice(),
          opportunityWaitWallClockMs: summary.opportunityWaitWallClockSamplesMs.slice(),
          opportunityWaitGameplayDeltaMs: summary.opportunityWaitGameplayDeltaSamplesMs.slice(),
          opportunityWaitPlannerBlockedMs: summary.opportunityWaitPlannerBlockedSamplesMs.slice(),
          opportunityWaitPhysicsUpdates: summary.opportunityWaitPhysicsStepSamples.slice(),
          traceWaitEvents: summary.traceWaitEvents.slice()
        }
      };
      if (samples.length < this.coronationElsaPerfTarget) samples.push(perfSample);
      output.textContent = JSON.stringify(samples);
      output.dataset.count = String(samples.length);
      output.dataset.target = String(this.coronationElsaPerfTarget);
    }
    if (this.coronationElsaDebug) {
      console.log("[CORONATION ELSA STRONGEST SUMMARY]", summaryPayload);
      this.logCodexCoronationPayload("[CODEXLOG CORONATION SKILL SUMMARY]", summaryPayload);
    }
    this.strongestModeCoronationElsaSkillSummary = null;
  }

  getStrongestModeChainNodes() {
    return this.tsums.filter((tsum) => (
      tsum &&
      !isLaserWeaveHeld(this, tsum) &&
      !tsum.dead &&
      !tsum.removing &&
      !tsum.clearOccupying &&
      !tsum.inChain &&
      !this.boardState.isFrozen(tsum) &&
      !this.boardState.hasBubble(tsum) &&
      this.isTsumInPlayArea(tsum)
    ));
  }

  findStrongestModeFinalBattleHookThreeChain() {
    const session = this.getActiveSkillSession(FINAL_BATTLE_HOOK_TYPE_ID);
    const data = session?.data;
    const angryHook = data?.angryHook;
    if (
      !data ||
      data.phase !== FINAL_BATTLE_HOOK_PHASE.ACTIVE_INPUT ||
      data.remainingActiveMs <= 0 ||
      !angryHook ||
      angryHook.dead ||
      angryHook.removing ||
      angryHook.inChain
    ) {
      return [];
    }
    const physicalHooks = this.getStrongestModeChainNodes()
      .filter((node) => (
        !node.virtual && this.boardState.getResolvedType(node)?.id === FINAL_BATTLE_HOOK_TYPE_ID
      ))
      .sort((left, right) => String(left.id).localeCompare(String(right.id)));
    return physicalHooks.length >= 2
      ? [physicalHooks[0], angryHook, physicalHooks[1]]
      : [];
  }

  countStrongestModePlayableNodesBelowCeiling() {
    const safePlayableY = this.getStrongestModeCoronationElsaSafePlayableY();
    let count = 0;
    for (const tsum of this.tsums) {
      if (!tsum || tsum.dead || tsum.removing) {
        continue;
      }
      if (this.isTsumInPlayArea(tsum) && tsum.y >= safePlayableY) {
        count += 1;
      }
    }
    for (const bomb of this.bombs) {
      if (!bomb || bomb.dead || bomb.removing) {
        continue;
      }
      if (this.isBodyRenderable(bomb) && bomb.y >= safePlayableY) {
        count += 1;
      }
    }
    return count;
  }

  getStrongestModeCoronationElsaRecentSpawnedTsums() {
    const lookback = Math.max(0, this.strongestModeCoronationElsaRecentSpawnLookbackSec || 0);
    const now = this.elapsed;
    return this.tsums.filter((tsum) => (
      tsum &&
      !tsum.dead &&
      !tsum.removing &&
      Number.isFinite(tsum.spawnedAtElapsed) &&
      (now - tsum.spawnedAtElapsed) <= lookback
    ));
  }

  shouldWaitForCoronationElsaRecentSpawnsToSettle() {
    if (!this.strongestModeCoronationElsaWaitRecentSpawnSettle) {
      return false;
    }
    if (!Number.isFinite(this.strongestModeCoronationElsaWaitStartElapsed)) {
      this.strongestModeCoronationElsaWaitStartElapsed = this.elapsed;
    }
    const safeWaitReleaseChain = this.findStrongestModeCoronationElsaSafeWaitReleaseChain();
    if (Array.isArray(safeWaitReleaseChain) && safeWaitReleaseChain.length >= 3) {
      this.strongestModeCoronationElsaWaitRecentSpawnSettle = false;
      this.strongestModeCoronationElsaWaitStartElapsed = null;
      this.strongestModeCoronationElsaSuppressRelaxedFallback = false;
      this.strongestModeCoronationElsaSuppressSpecialTapFrames = 0;
      return false;
    }
    const recentTsums = this.getStrongestModeCoronationElsaRecentSpawnedTsums();
    const logWaitRelease = (reason, settledCount, requiredSettled) => {
      const recentCount = recentTsums.length;
      let newestSpawnedAtElapsed = null;
      for (const tsum of recentTsums) {
        if (
          Number.isFinite(tsum?.spawnedAtElapsed) &&
          (newestSpawnedAtElapsed == null || tsum.spawnedAtElapsed > newestSpawnedAtElapsed)
        ) {
          newestSpawnedAtElapsed = tsum.spawnedAtElapsed;
        }
      }
      const waitDuration = Number.isFinite(this.strongestModeCoronationElsaWaitStartElapsed)
        ? this.elapsed - this.strongestModeCoronationElsaWaitStartElapsed
        : null;
      const summary = this.getStrongestModeCoronationElsaSkillSummary();
      if (summary) {
        if (reason === "no-recent-spawns") {
          summary.waitReleaseNoRecentSpawnsCount += 1;
        } else if (reason === "required-settled") {
          summary.waitReleaseRequiredSettledCount += 1;
        }
        if (Number.isFinite(waitDuration)) {
          summary.minRecentSpawnWaitDuration = (
            summary.minRecentSpawnWaitDuration == null
              ? waitDuration
              : Math.min(summary.minRecentSpawnWaitDuration, waitDuration)
          );
          summary.maxRecentSpawnWaitDuration = Math.max(summary.maxRecentSpawnWaitDuration || 0, waitDuration);
        }
      }
      const coronationElsaWaitReleaseLog = {
        reason,
        recentCount,
        settledCount,
        requiredSettled,
        unsettledCount: Math.max(0, recentCount - settledCount),
        playableCount: this.countStrongestModePlayableNodesBelowCeiling(),
        frozenCount: this.boardState.getFrozenNodesByKind("coronationElsa").length,
        waitDuration,
        newestSpawnAge: newestSpawnedAtElapsed == null ? null : this.elapsed - newestSpawnedAtElapsed,
        noChainFrames: this.strongestModeCoronationElsaNoChainFrames,
        suppressRelaxedFallback: !!this.strongestModeCoronationElsaSuppressRelaxedFallback,
        suppressSpecialTapFrames: this.strongestModeCoronationElsaSuppressSpecialTapFrames,
        pendingExtraFreezeTap: !!this.strongestModeCoronationElsaPendingExtraFreezeTap
      };
      this.pushCodexDebugLog("[CORONATION ELSA WAIT RELEASE]", coronationElsaWaitReleaseLog);
      this.logCodexCoronationPayload("[CODEXLOG CORONATION WAIT RELEASE]", coronationElsaWaitReleaseLog);
      console.log("[CORONATION ELSA WAIT RELEASE]", coronationElsaWaitReleaseLog);
    };
    const waitDuration = Number.isFinite(this.strongestModeCoronationElsaWaitStartElapsed)
      ? this.elapsed - this.strongestModeCoronationElsaWaitStartElapsed
      : 0;
    if (recentTsums.length === 0) {
      if (this.countStrongestModePlayableNodesBelowCeiling() < this.strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap) {
        return true;
      }
      if (waitDuration < this.strongestModeCoronationElsaNoRecentSpawnMinWaitSec) {
        return true;
      }
      const stableFallbackChain = this.findStrongestModeCoronationElsaBestPreviewChain({
        minLength: 3,
        maxLength: 6,
        minY: this.getStrongestModeCoronationElsaSafePlayableY(),
        filterNode: (tsum) => this.isStrongestModeCoronationElsaPracticalStableTsum(tsum)
      });
      if (!Array.isArray(stableFallbackChain) || stableFallbackChain.length < 3) {
        if (waitDuration < this.strongestModeCoronationElsaNoRecentSpawnMaxWaitSec) {
          return true;
        }
        logWaitRelease("no-recent-spawns-max-wait", 0, 0);
        this.strongestModeCoronationElsaNoChainFrames = 0;
        this.strongestModeCoronationElsaWaitRecentSpawnSettle = false;
        this.strongestModeCoronationElsaSuppressRelaxedFallback = true;
        this.strongestModeCoronationElsaSuppressSpecialTapFrames = this.strongestModeCoronationElsaSuppressSpecialTapMaxFrames;
        this.strongestModeCoronationElsaWaitStartElapsed = null;
        return true;
      }
      logWaitRelease("no-recent-spawns", 0, 0);
      this.strongestModeCoronationElsaWaitRecentSpawnSettle = false;
      this.strongestModeCoronationElsaSuppressRelaxedFallback = false;
      this.strongestModeCoronationElsaSuppressSpecialTapFrames = 0;
      this.strongestModeCoronationElsaWaitStartElapsed = null;
      return false;
    }
    if (waitDuration >= this.strongestModeCoronationElsaNoRecentSpawnMaxWaitSec) {
      logWaitRelease("recent-spawns-max-wait", 0, Math.min(3, recentTsums.length));
      this.strongestModeCoronationElsaWaitRecentSpawnSettle = false;
      this.strongestModeCoronationElsaSuppressRelaxedFallback = false;
      this.strongestModeCoronationElsaSuppressSpecialTapFrames = 0;
      this.strongestModeCoronationElsaWaitStartElapsed = null;
      return false;
    }
    const requiredSettled = Math.min(3, recentTsums.length);
    let settledCount = 0;
    for (const tsum of recentTsums) {
      const settled = typeof tsum.isSettled === "function"
        ? tsum.isSettled()
        : this.isBodySettled(tsum);
      if (!settled) {
        continue;
      }
      settledCount += 1;
      if (settledCount >= requiredSettled) {
        logWaitRelease("required-settled", settledCount, requiredSettled);
        this.strongestModeCoronationElsaWaitRecentSpawnSettle = false;
        this.strongestModeCoronationElsaWaitStartElapsed = null;
        return false;
      }
    }
    return true;
  }

  getStrongestModeCoronationElsaSafePlayableY() {
    return FIELD_TOP + (this.strongestModeCoronationElsaSafePlayableYOffset || 80);
  }

  findStrongestModeGreedyChain(start, nodes, rule, maxLength = Infinity) {
    const nodeSet = new Set(nodes.map((node) => node.id));
    if (!nodeSet.has(start.id)) {
      return [];
    }
    const chain = [start];
    const used = new Set([start.id]);
    let current = start;
    while (chain.length < maxLength) {
      let next = null;
      let nextScore = -Infinity;
      for (const candidate of nodes) {
        if (used.has(candidate.id) || !this.canConnectWithChainRule(rule, current, candidate)) {
          continue;
        }
        const onward = this.countStrongestModeOnwardConnections(candidate, nodes, rule, used);
        const candidateScore = onward * 1000 - distance(current.x, current.y, candidate.x, candidate.y);
        if (candidateScore > nextScore) {
          next = candidate;
          nextScore = candidateScore;
        }
      }
      if (!next) {
        break;
      }
      chain.push(next);
      used.add(next.id);
      current = next;
    }
    return chain;
  }

  countStrongestModeOnwardConnections(node, nodes, rule, used) {
    let count = 0;
    for (const candidate of nodes) {
      if (!candidate || used.has(candidate.id) || candidate.id === node.id) {
        continue;
      }
      if (this.canConnectWithChainRule(rule, node, candidate)) {
        count += 1;
      }
    }
    return count;
  }

  scoreStrongestModeChain(chain, options = {}) {
    let score = chain.length * 100;
    if (Number.isFinite(options.maxLength)) {
      score -= Math.abs(options.maxLength - chain.length) * 10;
    }
    if (options.requiredTypeIds && chain.some((tsum) => options.requiredTypeIds.has(this.boardState.getResolvedType(tsum).id))) {
      score += 50;
    }
    return score;
  }

  performStrongestModeChains(initialChain = [], options = {}) {
    const allowChainQueueDuringActiveClear = !!options.allowChainQueueDuringActiveClear;
    const stats = options.stats || null;
    const canAttemptChain = () => (
      !this.isStrongestModeBusy() ||
      (allowChainQueueDuringActiveClear && this.canQueueChainDuringActiveClear())
    );
    const maxChains = Math.max(1, this.strongestModeMaxChainsPerStep || 1);
    const isCoronationElsaSkillActive = (
      this.myTsum?.id === "coronationElsa" &&
      !!this.getActiveSkillSession("coronationElsa")
    );
    const maxChainsThisStep = isCoronationElsaSkillActive ? Math.min(maxChains, 2) : maxChains;
    const canContinueCoronationElsaChainSource = (source) => (
      source === "planner"
    );
    const coronationElsaSummary = isCoronationElsaSkillActive
      ? this.getStrongestModeCoronationElsaSkillSummary()
      : null;
    if (coronationElsaSummary) {
      coronationElsaSummary.performChainsCallCount += 1;
    }
    let chain = initialChain;
    let performed = 0;
    while (performed < maxChainsThisStep) {
      if (!Array.isArray(chain) || chain.length < 3 || !canAttemptChain()) {
        break;
      }
      const coronationElsaChainSource = chain.strongestModeCoronationElsaSource || null;
      if (coronationElsaSummary) {
        coronationElsaSummary.chainAttemptCount += 1;
      }
      const chainResult = {};
      const chainSucceeded = this.performStrongestModeChain(chain, {
        allowChainQueueDuringActiveClear,
        result: chainResult
      });
      if (chainSucceeded && coronationElsaSummary) {
        coronationElsaSummary.chainSuccessCount += 1;
      }
      if (chainSucceeded && isCoronationElsaSkillActive) {
        this.strongestModeCoronationElsaWaitRecentSpawnSettle = true;
        this.strongestModeCoronationElsaSuppressRelaxedFallback = false;
        this.strongestModeCoronationElsaSuppressSpecialTapFrames = 0;
        this.strongestModeCoronationElsaWaitStartElapsed = null;
        const cycle = this.strongestModeCoronationElsaSettleOpportunityCycle || {};
        this.strongestModeCoronationElsaSettleOpportunityCycle = Object.freeze({
          ...cycle,
          traceCount: Math.max(0, cycle.traceCount || 0) + 1
        });
        this.resetStrongestModeCoronationElsaIceTapReadiness?.();
        if (coronationElsaSummary) {
          coronationElsaSummary.finalTraceCommitPhysicsStepCount = this.strongestModeCoronationElsaPhysicsStepCount || 0;
          coronationElsaSummary.finalTraceCommitElapsedSec = Math.max(0, this.elapsed || 0);
          coronationElsaSummary.iceTapReadyPhysicsStepCount = null;
          coronationElsaSummary.iceTapReadyElapsedSec = null;
        }
      }
      if (!chainSucceeded) {
        break;
      }
      performed += 1;
      if (stats && Array.isArray(stats.performedLengths)) {
        stats.performedLengths.push(chainResult.committedLength ?? chain.length);
      }
      if (isCoronationElsaSkillActive) {
        if (
          !canContinueCoronationElsaChainSource(coronationElsaChainSource) ||
          performed >= maxChainsThisStep ||
          this.isStrongestModeBusy()
        ) {
          this.strongestModeCoronationElsaAfterChainTimer = this.strongestModeCoronationElsaAfterChainDelay;
          break;
        }
        const nextChain = this.findStrongestModeChain();
        const nextChainSource = nextChain?.strongestModeCoronationElsaSource || null;
        if (
          !Array.isArray(nextChain) ||
          nextChain.length < 3 ||
          !canContinueCoronationElsaChainSource(nextChainSource)
        ) {
          this.strongestModeCoronationElsaAfterChainTimer = this.strongestModeCoronationElsaAfterChainDelay;
          break;
        }
        chain = nextChain;
        continue;
      }
      if (!canAttemptChain()) {
        break;
      }
      chain = this.findStrongestModeChain();
    }
    return performed > 0;
  }

  performStrongestModeChain(chain, options = {}) {
    const traceExecutionStartedAt = coronationElsaPlannerNowMs();
    const allowChainQueueDuringActiveClear = !!options.allowChainQueueDuringActiveClear;
    const canAttemptChain = (
      !this.isStrongestModeBusy() ||
      (allowChainQueueDuringActiveClear && this.canQueueChainDuringActiveClear())
    );
    if (!Array.isArray(chain) || chain.length < 3 || !canAttemptChain) {
      return false;
    }
    if (getAutoChainSession(this)?.data.phase === "active" &&
      (chain.length > 9 || chain.some(node => !node || !(node.y >= FIELD_CENTER_Y)))) {
      return false;
    }
    if (
      this.myTsum?.id === FINAL_BATTLE_HOOK_TYPE_ID
      && chain.length === 3
      && chain[1]?.finalBattleHookAngry === true
    ) {
      const committed = this.skillRuntime.dispatchStrongestModeChain(chain);
      if (options.result) {
        options.result.committedLength = committed ? 3 : 0;
      }
      return committed;
    }
    const exactCoronationChain = this.myTsum?.id === "coronationElsa" && !!this.getActiveSkillSession?.("coronationElsa");
    if (exactCoronationChain || chain.strongestModeCoronationElsaSource === "planner") {
      if (new Set(chain.map((node) => node.id)).size !== chain.length) return false;
      const validation = this.validateStrongestModeCoronationElsaPlannedChain(chain);
      if (!validation.valid) return false;
      const summary = this.getStrongestModeCoronationElsaSkillSummary();
      if (summary && validation.unsafeNewlyFrozenCount > 0) {
        summary.executedUnsafeTransitionCount += 1;
      }
    }
    const coronationElsaPlan = chain.strongestModeCoronationElsaPlan || null;
    const shouldLogCoronationElsaCommit = !!(
      this.strongestModeEnabled &&
      this.coronationElsaDebug &&
      this.myTsum?.id === "coronationElsa" &&
      this.getActiveSkillSession("coronationElsa")
    );
    const committedTraceCountBefore = this.getStrongestModeCoronationElsaSkillSummary()?.chainCount || 0;
    const first = chain[0];
    if (
      this.strongestModeEnabled &&
      this.coronationElsaDebug &&
      this.myTsum?.id === "coronationElsa" &&
      this.getActiveSkillSession("coronationElsa")
    ) {
      const isSettled = typeof first?.isSettled === "function"
        ? first.isSettled()
        : this.isBodySettled(first);
      let stableNodeCount = 0;
      let maxAbsVx = 0;
      let maxAbsVy = 0;
      let newestSpawnAge = null;
      for (const node of chain) {
        if (this.isStrongestModeCoronationElsaStableTsum(node)) {
          stableNodeCount += 1;
        }
        maxAbsVx = Math.max(maxAbsVx, Math.abs(node?.vx || 0));
        maxAbsVy = Math.max(maxAbsVy, Math.abs(node?.vy || 0));
        if (Number.isFinite(node?.spawnedAtElapsed)) {
          const age = this.elapsed - node.spawnedAtElapsed;
          newestSpawnAge = newestSpawnAge == null ? age : Math.min(newestSpawnAge, age);
        }
      }
      const chainSource = chain.strongestModeCoronationElsaSource || "unknown";
      const unstableNodeCount = Math.max(0, chain.length - stableNodeCount);
      const relaxedFallbackStableNodeCount = stableNodeCount;
      const relaxedFallbackUnstableNodeCount = unstableNodeCount;
      const secondsSincePreviousChainStart = Number.isFinite(this.strongestModeCoronationElsaLastChainStartElapsed)
        ? this.elapsed - this.strongestModeCoronationElsaLastChainStartElapsed
        : null;
      const firstTsumAge = Number.isFinite(first?.spawnedAtElapsed)
        ? this.elapsed - first.spawnedAtElapsed
        : null;
      this.strongestModeCoronationElsaLastChainStartElapsed = this.elapsed;
      const coronationElsaSummary = this.getStrongestModeCoronationElsaSkillSummary();
      if (coronationElsaSummary) {
        if (chainSource === "strategy") {
          coronationElsaSummary.strategyChainStartCount += 1;
        } else if (chainSource === "stableFallback") {
          coronationElsaSummary.stableFallbackChainStartCount += 1;
        } else if (chainSource === "relaxedFallback") {
          coronationElsaSummary.relaxedFallbackChainStartCount += 1;
        } else {
          coronationElsaSummary.unknownChainStartCount += 1;
        }
        if (unstableNodeCount > 0) {
          coronationElsaSummary.unstableChainStartCount += 1;
          if (chainSource === "strategy") {
            coronationElsaSummary.strategyUnstableChainStartCount += 1;
          } else if (chainSource === "stableFallback") {
            coronationElsaSummary.stableFallbackUnstableChainStartCount += 1;
          } else if (chainSource === "relaxedFallback") {
            coronationElsaSummary.relaxedFallbackUnstableChainStartCount += 1;
          } else {
            coronationElsaSummary.unknownUnstableChainStartCount += 1;
          }
        }
        coronationElsaSummary.maxChainStartAbsVx = Math.max(
          coronationElsaSummary.maxChainStartAbsVx || 0,
          maxAbsVx
        );
        coronationElsaSummary.maxChainStartAbsVy = Math.max(
          coronationElsaSummary.maxChainStartAbsVy || 0,
          maxAbsVy
        );
        if (Number.isFinite(secondsSincePreviousChainStart)) {
          coronationElsaSummary.minSecondsBetweenChainStarts = (
            coronationElsaSummary.minSecondsBetweenChainStarts == null
              ? secondsSincePreviousChainStart
              : Math.min(coronationElsaSummary.minSecondsBetweenChainStarts, secondsSincePreviousChainStart)
          );
        }
        if (Number.isFinite(newestSpawnAge)) {
          coronationElsaSummary.minNewestSpawnAgeAtChainStart = (
            coronationElsaSummary.minNewestSpawnAgeAtChainStart == null
              ? newestSpawnAge
              : Math.min(coronationElsaSummary.minNewestSpawnAgeAtChainStart, newestSpawnAge)
          );
        }
        if (Number.isFinite(firstTsumAge)) {
          coronationElsaSummary.minFirstTsumAgeAtChainStart = (
            coronationElsaSummary.minFirstTsumAgeAtChainStart == null
              ? firstTsumAge
              : Math.min(coronationElsaSummary.minFirstTsumAgeAtChainStart, firstTsumAge)
          );
        }
      }
      const coronationElsaChainStartLog = {
        chainSource,
        chainLength: chain.length,
        plannerMode: chain.strongestModeCoronationElsaPlan?.mode || null,
        projectedTraces: chain.strongestModeCoronationElsaPlan?.maxAdditionalTraces || 0,
        totalPlanActionMs: chain.strongestModeCoronationElsaPlan?.diagnostics?.totalPlanActionMs || 0,
        firstTsumId: first?.id || null,
        vx: first?.vx ?? null,
        vy: first?.vy ?? null,
        isSettled,
        ageSinceSpawn: firstTsumAge,
        stableNodeCount,
        unstableNodeCount,
        relaxedFallbackStableNodeCount,
        relaxedFallbackUnstableNodeCount,
        maxAbsVx,
        maxAbsVy,
        newestSpawnAge,
        secondsSincePreviousChainStart,
        y: first?.y ?? null,
        dead: !!first?.dead,
        removing: !!first?.removing
      };
      this.pushCodexDebugLog("[CORONATION ELSA CHAIN START]", coronationElsaChainStartLog);
      this.logCodexCoronationPayload("[CODEXLOG CORONATION CHAIN START]", coronationElsaChainStartLog);
      console.log("[CORONATION ELSA CHAIN START]", coronationElsaChainStartLog);
    }
    const firstPosition = { x: chain[0].x, y: chain[0].y };
    const skillHandledStart = !exactCoronationChain && this.skillRuntime.dispatchChainStart(firstPosition);
    if (!skillHandledStart && !this.startChain(chain[0], firstPosition)) {
      return false;
    }
    for (let i = 1; i < chain.length; i += 1) {
      const position = { x: chain[i].x, y: chain[i].y };
      if (exactCoronationChain) {
        const node = chain[i];
        node.inChain = true;
        this.chain.push(node);
        this.chainSet.add(node.id);
        this.chainSelectedAt?.set(node.id, performance.now());
        this.dragPointer = position;
        this.gameFeel?.setChain(calculateVisualChainCount(this.chain), node.x, node.y);
      } else if (!this.skillRuntime.dispatchDrag(position)) {
        this.extendChain(position);
      }
    }
    const committedLength = this.chain.length;
    if (options.result) {
      options.result.committedLength = committedLength;
    }
    const coronationElsaSummary = this.getStrongestModeCoronationElsaSkillSummary();
    if (coronationElsaSummary) {
      coronationElsaSummary.chainCommittedCount += 1;
    }
    this.finishChain();
    if (coronationElsaSummary) {
      const traceExecutionMs = Math.max(0, coronationElsaPlannerNowMs() - traceExecutionStartedAt);
      coronationElsaSummary.traceExecutionSamplesMs.push(traceExecutionMs);
      coronationElsaSummary.traceExecutionTotalMs += traceExecutionMs;
      coronationElsaSummary.traceExecutionMaxMs = Math.max(
        coronationElsaSummary.traceExecutionMaxMs,
        traceExecutionMs
      );
      coronationElsaSummary.plannerCallsPerTraceSamples.push(
        this.strongestModeCoronationElsaPlannerCallsSinceTrace
      );
      this.strongestModeCoronationElsaPlannerLastTraceCallCount = this.strongestModeCoronationElsaPlannerCallsSinceTrace;
      this.strongestModeCoronationElsaPlannerCallsSinceTrace = 0;
    }
    if (shouldLogCoronationElsaCommit) {
      const commitLog = {
        plannedLength: chain.length,
        committedLength,
        committed: committedLength >= 3,
        shortened: committedLength !== chain.length,
        candidateTier: coronationElsaPlan?.searchTier || null,
        committedTraceCountBefore,
        committedTraceCountAfter: this.getStrongestModeCoronationElsaSkillSummary()?.chainCount || committedTraceCountBefore,
        nextChainPotential: coronationElsaPlan?.nextChainPotential ?? null,
        preservesNextTrace: coronationElsaPlan?.preservesNextTrace ?? null,
        iceProximityDistancePx: coronationElsaPlan?.iceProximityDistancePx ?? null
      };
      this.pushCodexDebugLog("[CORONATION ELSA CHAIN COMMIT]", commitLog);
      this.logCodexCoronationPayload("[CODEXLOG CORONATION CHAIN COMMIT]", commitLog);
      console.log("[CORONATION ELSA CHAIN COMMIT]", commitLog);
    }
    return committedLength >= 3;
  }

  startGame(options = {}) {
    resetDopa(this);
    resetLaserWeave(this);
    this.deferredSkillInput = null;
    this.heldBombInput = null;
    this.consumedPointerIds = new Set();
    this.manualDragPointerId = null;
    this.manualDragPoint = null;
    this.clearAiLearningRestartTimer();
    if (this.gameFeel) {
      this.gameFeel.enabled = this.role === "player" && !this.aiLearningMode;
    }
    this.itemSelection = this.normalizeItemSelection();
    const cost = options.skipCost ? 0 : this.getSelectedItemCost();
    this.activeItems = { ...this.itemSelection };
    this.debugLog?.('=== startGame() 開始 ===');
    this.debugLog?.('activeItems:', this.activeItems);
    this.debugLog?.('itemSelection:', this.itemSelection);
    this.debugLog?.('selectedアイテムコスト:', cost);
    if (this.persistenceEnabled) {
      this.coins -= cost;
    }
    if (this.persistenceEnabled && !options.skipProgressSave && this.saveProgress) this.saveProgress();

    this.tsums = [];
    this.bombs = [];
    this.pendingLargeTsumTypes = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.centerMessages = [];
    this.dragging = false;
    this.chain = [];
    this.chainSet.clear();
    this.chainTypeId = null;
    this.chainRule = null;
    this.inputRouter.reset();
    this.aiAutoPlayTimer = 0;
    this.resetAiChainAnimationState();
    this.aiLastState = null;
    this.aiLastAction = null;
    this.aiLastSnapshot = null;
    this.aiLearningPendingSkillDecision = null;
    this.aiLearningPendingCoronationFreezeDecision = null;
    this.aiLearningDelayedBuffer = [];
    this.aiLearningEpisodeActions = this.createEmptyAiLearningActionCounts();
    this.aiLearningEpisodeSpecialTapStats = this.createEmptyAiLearningSpecialTapStats();
    this.aiLearningEpisodeSelectionCounts = { explore: 0, exploit: 0 };
    this.aiLearningEpisodeRewardStart = Number.isFinite(this.aiLearningStats?.totalReward)
      ? this.aiLearningStats.totalReward
      : 0;
    this.actionLock = false;
    this.pendingClear = null;
    this.pendingChainClearQueue = [];
    this.skillChargeFlights = [];
    this.coinFlights = [];
    this.tempLockTimer = 0;
    this.cheatSpawnAccumulator = 0;
    this.runFinished = false;

    this.score = 0;
    this.displayedScore = 0;
    this.gameDuration = 60 + (this.activeItems.time ? 5 : 0);
    this.timeRemaining = this.gameDuration;
    this.timeUp = false;
    this.paused = false;
    this.fanCooldown = 0;
    this.fanPulse = 0;
    this.fanResponse = { lastAt: -Infinity, stack: 0, strength: 1, cooldownSec: 0 };
    this.nextChainScoreMultiplier = 1;
    this.lastActionAt = this.elapsed;
    this.totalCleared = 0;
    this.coinBonus = 0;
    this.displayedCoinBonus = 0;
    this.expBonus = 0;
    this.namineSkillTimer = 0;
    this.postChainCleanupSessionIds = [];
    this.myTsum = TSUM_TYPES[this.selectedMyTsumIndex];
    this.skillSystem.configure(this.myTsum, this.selectedSkillLevel);
    if (this.myTsum.id === 'paperFold') {
      this.disableAiModesForStrongestMode();
      this.disableStrongestModeForAi();
    }
    this.feverSystem.reset();
    this.comboSystem.reset();
    this.skillRuntime.reset();
    this.boardState.reset();
    this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });

    // Initialize dual gauge system for Judy & Nick
    if (this.myTsum.id === "judyNick") {
      this.judyNickGaugeManager = new JudyNickGaugeManager(this);
    } else {
      this.judyNickGaugeManager = null;
    }

    const boardTypeLimit = this.getBoardTypeLimit(this.activeItems);
    this.availableTypes = this.getBoardTypes(boardTypeLimit);
    this.currentWeights = this.getBoardWeights(this.availableTypes.length);
    this.debugLog?.('board types:', this.availableTypes.map((type) => type.id), 'count:', this.availableTypes.length);

    if (!this.isCheatActive()) {
      this.populateField();
    }
    this.refreshRenderBodies();
    if (this.aiAutoPlay && this.aiTrainingMode && !this.aiLearningMode) {
      this.pickAiStrategyForNextRun();
    }
    this.aiRunBombUses = 0;
    this.aiRunSkillUses = 0;
    this.aiRunMaxChain = 0;
    this.aiRunIndex += 1;
    this.state = "playing";
    this.noteAction();
  }

  // Select a tsum by id and skill level, prepare for item selection
  selectTsum(tsumId, skillLevel) {
    const type = TSUM_TYPES.find((t) => t.id === tsumId) || TSUM_TYPES[0];
    const idx = TSUM_TYPES.findIndex((t) => t.id === type.id);
    this.selectedMyTsumIndex = idx >= 0 ? idx : 0;
    this.myTsum = TSUM_TYPES[this.selectedMyTsumIndex];
    // save chosen skill level (default to 6 if unspecified)
    const level = type.id === "autoChain" ? 6
      : Number.isFinite(Number(skillLevel)) ? clamp(Number(skillLevel), 1, 6) : 6;
    this.currentSkillLevel = level;
    this.selectedSkillLevel = level;
    this.judyNickPreparedMode = "judy";
    // reset item selection for new tsum, but only if changing tsums
    this.itemSelection = this.blankItemSelection();
    // configure skill system for the new tsum using selected level
    if (this.skillSystem && typeof this.skillSystem.configure === 'function') {
      this.skillSystem.configure(this.myTsum, this.currentSkillLevel || 3);
    }
    // move to item selection screen instead of starting immediately
    this.state = "items";
    this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
  }

  populateField() {
    this.tsums.length = 0;
    const placed = [];
    const tsumRadius = this.getConfiguredTsumRadius();
    const spacingX = tsumRadius * 1.86;
    const spacingY = tsumRadius * 1.92;
    const usableWidth = FIELD_RIGHT - FIELD_LEFT - tsumRadius * 2;
    const cols = Math.max(1, Math.floor(usableWidth / spacingX));
    const totalRows = Math.ceil(TARGET_TSUM_COUNT / cols);
    const boardCenterX = (FIELD_LEFT + FIELD_RIGHT) * 0.5;
    const startX = boardCenterX - ((cols - 1) * spacingX) * 0.5;
    const bottomY = FIELD_BOTTOM - tsumRadius - 10;

    for (let row = 0; row < totalRows; row += 1) {
      const rowCount = Math.min(cols, TARGET_TSUM_COUNT - placed.length);
      const rowOffset = row % 2 === 0 ? 0 : spacingX * 0.5;
      const rowStartX = startX + rowOffset;
      const y = bottomY - row * spacingY;

      for (let col = 0; col < rowCount; col += 1) {
        if (placed.length >= TARGET_TSUM_COUNT) {
          break;
        }

        let x = rowStartX + col * spacingX;
        x = clamp(x, FIELD_LEFT + tsumRadius + 6, FIELD_RIGHT - tsumRadius - 6);

        const tsum = new Tsum(
          this,
          this.randomTsumType(),
          x + rand(-2.5, 2.5),
          y + rand(-2.5, 2.5),
          0,
          0
        );
        this.boardState.applyScaleModifiersToSpawn(tsum);
        tsum.bounce = 0;
        placed.push(tsum);
      }
    }

    this.tsums = placed;
  }

  createSpawnTsum(type, index = 0, total = TARGET_TSUM_COUNT, options = {}) {
    const tsumRadius = this.getConfiguredTsumRadius();
    const usableWidth = FIELD_RIGHT - FIELD_LEFT - tsumRadius * 2;
    const lanes = Math.max(4, Math.min(7, Math.ceil(Math.sqrt(total))));
    const lane = index % lanes;
    const laneCenter = FIELD_LEFT + tsumRadius + usableWidth * ((lane + 0.5) / lanes);
    const x = clamp(laneCenter + rand(-12, 12), FIELD_LEFT + tsumRadius, FIELD_RIGHT - tsumRadius);
    const row = Math.floor(index / lanes);
    const y = FIELD_TOP - tsumRadius * 1.45 - (row * tsumRadius * 2.35);
    const vx = (Math.random() - 0.5) * 2.2;
    const vy = Math.random() * 2;
    const tsum = new Tsum(this, type, x, y, vx, vy, options);
    tsum.spawnedAboveField = true;
    tsum.spawnedAtElapsed = this.elapsed;
    this.boardState.applyScaleModifiersToSpawn(tsum);
    this.tsums.push(tsum);
    const spawnResult = this.skillRuntime.dispatchSpawn(tsum);
    if (spawnResult?.replaceWithBombType && !getLaserWeaveSession(this)) {
      this.boardState.onNodesCleared([tsum]);
      this.tsums = this.tsums.filter((entry) => entry.id !== tsum.id);
      const bomb = new Bomb(this, spawnResult.replaceWithBombType, tsum.x, tsum.y, tsum.vx, tsum.vy);
      bomb.effectRadius = spawnResult.effectRadius || bomb.effectRadius;
      bomb.correctionType = spawnResult.correctionType || null;
      this.applyCoingainMiniScaleToBody(bomb);
      return bomb;
    }
    this.applyCoingainMiniScaleToBody(tsum);
    return tsum;
  }

  getLiveBodyCount() {
    return this.tsums.filter((tsum) => !tsum.dead && !tsum.removing).length + this.bombs.filter((bomb) => !bomb.dead).length;
  }

  getLiveBodyOccupancy() {
    const tsumOccupancy = this.tsums.reduce((sum, tsum) => (
      tsum.dead || tsum.removing ? sum : sum + getTsumOccupancyWeight(tsum)
    ), 0);
    const bombOccupancy = this.bombs.filter((bomb) => !bomb.dead).length;
    return tsumOccupancy + bombOccupancy;
  }

  getLiveNaturalLargeTsumCount() {
    return this.tsums.filter((tsum) => (
      tsum
      && !tsum.dead
      && tsum.isLarge
      && tsum.largeSpawnSource === "natural"
    )).length;
  }

  queueNaturalLargeTsum(clearEvent) {
    const effectiveClearCount = clearEvent?.effectiveClearCount || 0;
    const largeTsumChance = this.isCheatActive()
      ? this.cheatSettings.largeTsumChance / 100
      : this.largeTsumSpawnChance;
    if (!shouldSpawnLargeTsum(effectiveClearCount, this.random, largeTsumChance)) {
      return false;
    }
    const candidates = Array.isArray(clearEvent?.clearedTypeCandidates)
      ? clearEvent.clearedTypeCandidates.filter(Boolean)
      : [];
    const eventType = clearEvent?.type?.id ? clearEvent.type : null;
    const type = eventType || candidates[0] || this.randomTsumType();
    if (!type) {
      return false;
    }
    this.pendingLargeTsumTypes.push(type);
    return true;
  }

  spawnReplacementTsums() {
    if (this.autoChainCapacity) return 0;
    if (this.isCoingainSpawnPaused()) {
      return 0;
    }
    if (this.isCheatActive?.()) {
      return 0;
    }
    const targetOccupancy = this.getTargetBodyCount();
    let deficit = Math.max(0, targetOccupancy - this.getLiveBodyOccupancy());
    return Game.prototype.spawnTsumBatch.call(this, Math.ceil(deficit), targetOccupancy);
  }

  spawnTsumBatch(requestedCount, targetHint = requestedCount) {
    let remaining = Math.max(0, Math.floor(Number(requestedCount) || 0));
    let spawnIndex = 0;
    const maxSpawns = Math.max(0, remaining);
    let liveNaturalLargeCount = this.getLiveNaturalLargeTsumCount();
    while (remaining > 0 && spawnIndex < maxSpawns) {
      const pendingLargeType = this.pendingLargeTsumTypes.length > 0
        ? this.pendingLargeTsumTypes.shift()
        : null;
      const canSpawnLarge = canSpawnNaturalLargeTsum({
        hasPendingReservation: !!pendingLargeType,
        liveNaturalLargeCount,
        availableBodySlots: remaining
      });
      const type = canSpawnLarge ? pendingLargeType : this.randomTsumType();
      const body = this.createSpawnTsum(type, spawnIndex, Math.max(1, Math.ceil(targetHint)), {
        isLarge: canSpawnLarge,
        largeSpawnSource: canSpawnLarge ? "natural" : null
      });
      if (!body) {
        spawnIndex += 1;
        remaining -= 1;
        continue;
      }
      if (body.isBomb) {
        this.bombs.push(body);
      } else if (body.isLarge && body.largeSpawnSource === "natural") {
        liveNaturalLargeCount += 1;
      }
      spawnIndex += 1;
      remaining -= 1;
    }
    if (
      spawnIndex > 0
      && this.strongestModeEnabled
      && this.myTsum?.id === "coronationElsa"
      && this.getActiveSkillSession("coronationElsa")
    ) {
      this.beginStrongestModeCoronationElsaSettleWave({
        force: this.strongestModeCoronationElsaForceNextSpawnWave
      });
    }
    return spawnIndex;
  }

  updateCheatSpawnScheduler(dt) {
    if (!this.isCheatActive() || this.isCoingainSpawnPaused() || this.timeUp) {
      return 0;
    }
    const targetOccupancy = this.getTargetBodyCount();
    const spawnSettings = targetOccupancy === Infinity
      ? this.cheatSettings
      : { ...this.cheatSettings, boardTarget: targetOccupancy };
    const schedule = advanceSpawnSchedule({
      settings: spawnSettings,
      occupancy: this.getLiveBodyOccupancy(),
      accumulator: this.cheatSpawnAccumulator,
      dt,
      defaultTarget: TARGET_TSUM_COUNT
    });
    this.cheatSpawnAccumulator = schedule.accumulator;
    if (schedule.spawnCount <= 0) {
      return 0;
    }
    const targetHint = targetOccupancy === Infinity
      ? Math.max(TARGET_TSUM_COUNT, schedule.spawnCount)
      : targetOccupancy;
    return this.spawnTsumBatch(schedule.spawnCount, targetHint);
  }

  randomTsumType() {
    if (this.paperFoldBlockedTypeId) {
      const pool = this.availableTypes.map((type, i) => ({ type, weight: this.currentWeights[i] || 0 }))
        .filter(e => e.type.id !== this.paperFoldBlockedTypeId);
      // Conditional weights preserve the existing distribution after exclusion.
      if (this.isCheatActive() && this.cheatSettings.myTsumChance != null) {
        const myChance = this.cheatSettings.myTsumChance / 100;
        const subCount = this.availableTypes.filter(t => t.id !== this.myTsum.id).length;
        for (const e of pool) e.weight = e.type.id === this.myTsum.id ? myChance : (1 - myChance) / Math.max(1, subCount);
      }
      let roll = this.random() * pool.reduce((sum, e) => sum + e.weight, 0);
      for (const e of pool) { roll -= e.weight; if (roll < 0) return e.type; }
      return pool.at(-1)?.type || this.myTsum;
    }
    if (this.isCheatActive() && this.cheatSettings.myTsumChance != null) {
      const myTypes = this.getCheatMyTsumTypes();
      const myIds = new Set(myTypes.map((type) => type.id));
      const subTypes = this.availableTypes.filter((type) => !myIds.has(type.id));
      if (!subTypes.length) return myTypes[0];
      const roll = this.random();
      const myChance = this.cheatSettings.myTsumChance / 100;
      if (roll < myChance || myChance === 1) {
        return myTypes[Math.min(myTypes.length - 1, Math.floor(roll / myChance * myTypes.length))];
      }
      // A single draw assigns the remaining probability evenly to sub-Tsums.
      const index = Math.min(subTypes.length - 1, Math.floor((roll - myChance) / (1 - myChance) * subTypes.length));
      return subTypes[index];
    }
    return this.boardState.chooseSpawnType(
      this.availableTypes,
      this.currentWeights,
      this.availableTypes[this.availableTypes.length - 1]
    );
  }

  findTsumAt(x, y) {
    let candidate = null;
    let bestY = Infinity;
    for (const tsum of this.tsums) {
      if (tsum.dead || tsum.removing || tsum.clearOccupying || this.boardState.isFrozen(tsum) || !this.isTsumInPlayArea(tsum)) {
        continue;
      }
      if (distance(x, y, tsum.x, tsum.y) <= this.getBodyRadius(tsum) + CHAIN_INPUT_MARGIN && tsum.y < bestY) {
        bestY = tsum.y;
        candidate = tsum;
      }
    }
    return candidate;
  }

  findChainStartTsumAt(x, y) {
    let candidate = null;
    let bestDistance = Infinity;
    for (const tsum of this.tsums) {
      if (isLaserWeaveHeld(this, tsum)) continue;
      if (!this.isManualChainTarget(tsum)) continue;
      const d = distance(x, y, tsum.x, tsum.y);
      if (d <= this.getBodyRadius(tsum) * CHAIN_INPUT_TUNING.startRadiusScale && d < bestDistance) {
        candidate = tsum;
        bestDistance = d;
      }
    }
    return candidate;
  }

  isManualChainTarget(tsum, allowEntering = true) {
    return !tsum.dead && !tsum.removing && !tsum.clearOccupying &&
      !this.boardState.isFrozen(tsum) &&
      (this.isTsumInPlayArea(tsum) || (allowEntering && tsum.spawnedAboveField && tsum.y >= FIELD_TOP));
  }

  findBombAt(x, y) {
    for (let i = this.bombs.length - 1; i >= 0; i -= 1) {
      const bomb = this.bombs[i];
      if (!bomb.dead && !bomb.removing && distance(x, y, bomb.x, bomb.y) <= this.getBodyRadius(bomb) * 1.2) {
        return bomb;
      }
    }
    return null;
  }

  getSortedTsums(mode = "bottom") {
    const tsums = this.tsums.filter((tsum) => !tsum.dead);
    if (mode === "top") {
      return tsums.sort((a, b) => a.y - b.y);
    }
    return tsums.sort((a, b) => b.y - a.y);
  }

  refreshRenderTsums() {
    this.refreshRenderBodies();
  }

  getPhysicsBodies() {
    return [...this.tsums, ...this.bombs].filter(isBodyPhysicsActive);
  }

  getOccupyingBodies() {
    return [...this.tsums, ...this.bombs].filter(isBodyOccupying);
  }

  getBodyCollisionX(body) {
    return body.clearOccupying && typeof body.clearOccupyX === "number" ? body.clearOccupyX : body.x;
  }

  getBodyCollisionY(body) {
    return body.clearOccupying && typeof body.clearOccupyY === "number" ? body.clearOccupyY : body.y;
  }

  getRenderableBodies() {
    return [...this.tsums, ...this.bombs]
      .filter((body) => this.isBodyRenderable(body))
      .slice()
      .sort((a, b) => b.y - a.y);
  }

  isTsumInPlayArea(tsum) {
    if (!tsum || tsum.dead || tsum.removing) {
      return false;
    }
    return tsum.y - this.getBodyRadius(tsum) >= FIELD_TOP;
  }

  isBodyRenderable(body) {
    if (!isBodyVisible(body)) {
      return false;
    }
    if (body.isBomb) {
      return true;
    }
    return body.y + this.getBodyRadius(body) >= FIELD_TOP;
  }

  refreshRenderBodies() {
    const bodies = this.renderBodies;
    bodies.length = 0;
    for (const tsum of this.tsums) {
      if (this.isBodyRenderable(tsum)) bodies.push(tsum);
    }
    for (const bomb of this.bombs) {
      if (this.isBodyRenderable(bomb)) bodies.push(bomb);
    }
    bodies.sort((a, b) => b.y - a.y);
  }

  getFieldFloorY(x) {
    const centerX = (FIELD_LEFT + FIELD_RIGHT) * 0.5;
    const halfWidth = Math.max(1, (FIELD_RIGHT - FIELD_LEFT) * 0.5);
    const normalized = clamp((x - centerX) / halfWidth, -1, 1);
    const curveDepth = 8;
    return FIELD_BOTTOM - curveDepth * normalized * normalized;
  }

  isBodySettled(body, bodies = this.getPhysicsBodies()) {
    if (body?.physicsState) {
      return body.physicsState.sleeping === true;
    }
    if (Math.abs(body.vx) >= 0.1 || Math.abs(body.vy) >= 0.1) {
      return false;
    }

    const bodyRadius = this.getBodyRadius(body);
    const floorY = this.getFieldFloorY(body.x);
    if (body.y + bodyRadius >= floorY - 0.5) {
      return true;
    }

    for (const other of bodies) {
      if (other === body || other.dead || (other.removing && !other.clearOccupying) || (other.inChain && !other.clearOccupying)) {
        continue;
      }

      const bodyY = this.getBodyCollisionY(body);
      const otherY = this.getBodyCollisionY(other);
      const dx = this.getBodyCollisionX(other) - this.getBodyCollisionX(body);
      const dy = otherY - bodyY;
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
      const minDist = this.getBodyRadius(body) + this.getBodyRadius(other);
      const touching = dist <= minDist + 1.5;
      const supportedFromBelow = otherY > bodyY && dy > Math.abs(dx) * 0.2;

      if (touching && supportedFromBelow && Math.abs(other.vx) < 0.1 && Math.abs(other.vy) < 0.1) {
        return true;
      }
    }

    return false;
  }

  isBodyMotionLocked(body) {
    return !!(
      body &&
      !body.isBomb &&
      this.boardState &&
      this.boardState.isFreezeMovementLocked(body)
    );
  }

  attemptSkillActivation(fromKeyboard, preferredMode = null) {
    if (this.state !== "playing" || this.deferredSkillInput || this.isGameplayInputLocked({ ignoreActionLock: true })) {
      return false;
    }
    if (this.actionLock && !this.pendingClear?.sequentialChain) {
      return false;
    }
    if (this.paused || this.isCoingainInputLocked()) {
      return false;
    }
    if (this.myTsum.id === "judyNick") {
      const mode = this.getJudyNickReadySkillMode(preferredMode);
      if (!mode) {
        this.triggerSkillButtonFeedback("not-ready");
        this.addFloatingText(SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5, SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h + 20, "NOT READY", "#ff8787", 16, 0.55);
        return false;
      }
      this.judyNickPreparedMode = mode;
      const deferred = this.beginDeferredSkillInput?.() || null;
      const used = this.executeSkill(this.myTsum.id, this.selectedSkillLevel, { judyNickMode: mode });
      if (used) {
        if (deferred) {
          deferred.ready = true;
          this.updateDeferredSkillInput?.(0);
        }
        this.judyNickGaugeManager.consumeSkill(mode);
        this.skillSystem.consume();
        this.gameFeel?.emit('skill-activate');
        this.triggerSkillButtonFeedback("ready");
        if (fromKeyboard) {
          this.addFloatingText(SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5, SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h + 20, "SKILL!", "#ffe8a2", 16, 0.6);
        }
      }
      if (!used) this.restoreDeferredSkillInput?.(deferred);
      return used;
    }
    if (!this.skillSystem.ready) {
      this.triggerSkillButtonFeedback("not-ready");
      this.addFloatingText(SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5, SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h + 20, "NOT READY", "#ff8787", 16, 0.55);
      return false;
    }
    if (this.myTsum.id === "coingain" && this.getCoingainSession()) {
      this.triggerSkillButtonFeedback("not-ready");
      return false;
    }
    if (
      this.myTsum.id === FINAL_BATTLE_HOOK_TYPE_ID
      && this.skillRuntime?.isFinalBattleHookActive?.()
    ) {
      this.triggerSkillButtonFeedback("not-ready");
      return false;
    }
    const deferred = this.beginDeferredSkillInput?.() || null;
    const used = this.skillSystem.use();
    if (used) {
      if (deferred) {
        deferred.ready = true;
        this.updateDeferredSkillInput?.(0);
      }
      this.gameFeel?.emit('skill-activate');
      this.triggerSkillButtonFeedback("ready");
      if (fromKeyboard) {
        this.addFloatingText(SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5, SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h + 20, "SKILL!", "#ffe8a2", 16, 0.6);
      }
    }
    if (!used) this.restoreDeferredSkillInput?.(deferred);
    return used;
  }

  updateCheatAutoSkill() {
    if (
      !this.isCheatActive()
      || !this.cheatSettings.autoSkill
      || this.state !== "playing"
      || this.paused
      || this.timeUp
      || !this.isSkillReadyForActivation()
    ) {
      return false;
    }
    if (
      this.skillRuntime?.isPresentationActive?.()
      || this.skillRuntime?.sessions?.length > 0
      || this.skillRuntime?.timingPauses?.length > 0
      || this.actionLock
      || this.pendingClear
    ) {
      return false;
    }
    return this.attemptSkillActivation(false);
  }

  triggerSkillButtonFeedback(mode) {
    this.skillButtonFeedback = {
      mode,
      timer: 0.32,
      max: 0.32
    };
  }

  cancelInputForPause() {
    const paper = getPaperFold(this)?.data;
    if (paper?.phase === 'drawing') { cancelPaperTrace(paper); paper.phase = 'ready'; }
    this.heldBombInput = null;
    this.manualDragPointerId = null;
    this.manualDragPoint = null;
    this.skillRuntime?.clearHeldFinalBattleHookInput?.();
    this.inputRouter?.reset?.();
    if (this.deferredSkillInput) {
      this.deferredSkillInput.chain = null;
      this.deferredSkillInput.bomb = null;
    }
    this.cancelActiveChain();
  }

  togglePause() {
    if (this.state !== "playing" || this.timeUp) {
      return false;
    }
    const nextPaused = !this.paused;
    if (this.battleController?.active && this.role === "player") {
      this.battleController.setPaused(nextPaused);
    } else {
      this.paused = nextPaused;
      if (this.paused) this.cancelInputForPause();
    }
    this.noteAction();
    this.addFloatingText(PAUSE_BUTTON_RECT.x + PAUSE_BUTTON_RECT.w * 0.5, PAUSE_BUTTON_RECT.y + PAUSE_BUTTON_RECT.h + 18, this.paused ? "PAUSE" : "GO!", "#ffffff", 16, 0.4);
    return true;
  }

  toggleSkillVisuals() {
    this.skillVisualsEnabled = this.skillVisualsEnabled === false;
    if (!this.skillVisualsEnabled) {
      this.skillRuntime?.skipSkillVisualTiming?.();
      if (this.pendingClear?.visual?.skillId) {
        this.pendingClear.timer = 0;
        this.pendingClear.pauseClock = false;
        this.pendingClear.pausePhysics = false;
      }
    }
    this.saveProgress();
    return this.skillVisualsEnabled;
  }

  getRenderQualityProfile() {
    return getRenderQualityProfile(this.renderQualityMode);
  }

  setRenderQualityMode(mode, { persist = this.persistenceEnabled, sync = true } = {}) {
    const normalized = normalizeRenderQualityMode(mode);
    const changed = normalized !== this.renderQualityMode;
    this.renderQualityMode = normalized;
    const profile = this.getRenderQualityProfile();
    this.renderAccumulatorMs = profile.renderIntervalMs;
    if (profile.drawArtwork) {
      preloadTsumImages(TSUM_TYPES);
    } else {
      releaseTsumImages();
    }
    this.ui?.onRenderQualityChanged?.();
    if (this.canvas && this.ctx) {
      this.updateCanvasSize();
    }
    if (this.role === "player" && typeof document !== "undefined") {
      document.documentElement.dataset.renderQuality = normalized;
    }
    if (persist) {
      this.saveProgress();
    }
    if (sync) {
      this.battleController?.syncRenderQuality?.(normalized, this);
    }
    if (changed && this.ui) {
      this.render();
    }
    return normalized;
  }

  cycleRenderQualityMode() {
    return this.setRenderQualityMode(getNextRenderQualityMode(this.renderQualityMode));
  }

  triggerFan() {
    if (this.state !== "playing" || this.paused || this.isCoingainInputLocked() || this.isGameplayInputLocked() || this.fanCooldown > 0) {
      return false;
    }
    this.fanResponse = getNextFanResponse(this.fanResponse, this.elapsed);
    const strength = this.fanResponse.strength;
    const bodies = this.getPhysicsBodies();
    for (const body of bodies) {
      if (this.isBodyMotionLocked(body)) {
        body.vx = 0;
        body.vy = 0;
        continue;
      }
      wakePhysicsBody(body);
      body.vx += rand(-2.8, 2.8) * strength;
      body.vy -= rand(1.2, 3.2) * strength;
      if (!body.isBomb && body.physicsState) {
        body.physicsState.angularVelocity = clamp(
          body.physicsState.angularVelocity + rand(-1, 1) * TSUM_PHYSICS_TUNING.fan.angularKick * strength,
          -TSUM_PHYSICS_TUNING.maxAngularVelocity,
          TSUM_PHYSICS_TUNING.maxAngularVelocity
        );
      }
      body.bounce = 1;
    }
    this.fanCooldown = this.fanResponse.cooldownSec;
    this.fanPulse = 0.4;
    this.noteAction();
    this.addFloatingText(DECOR_BUTTON_RECT.x + DECOR_BUTTON_RECT.w * 0.5, DECOR_BUTTON_RECT.y - 14, "FAN!", "#ffffff", 18, 0.5);
    return true;
  }

  startChain(tsum, pos) {
    if (
      this.isGameplayInputLocked({ ignoreActionLock: true }) ||
      (this.actionLock && !this.canQueueChainDuringActiveClear())
    ) {
      return false;
    }
    const chainRule = this.getChainBehaviorForStart(tsum);
    if (!chainRule) {
      return false;
    }
    tsum.inChain = true;
    this.dragging = true;
    this.chain = [tsum];
    this.chainSet = new Set([tsum.id]);
    this.chainRule = chainRule;
    this.chainTypeId = this.boardState.getResolvedType(tsum).id;
    this.chainBacktrackArmed = false;
    this.chainSelectedAt ||= new Map();
    this.chainSelectedAt.clear();
    this.chainSelectedAt.set(tsum.id, performance.now());
    this.dragPointer = pos;
    this.gameFeel?.setChain(calculateVisualChainCount(this.chain), tsum.x, tsum.y);
    this.noteAction();
    return true;
  }

  extendChain(pos) {
    return Game.prototype.extendChainSegment.call(this, pos, pos, 1, { allowEntering: false });
  }

  extendChainSegment(from, to, maxAdded = Infinity, { previousPositions = null, allowEntering = true } = {}) {
    const stats = { examined: 0, added: 0, crossed: 0, rejected: 0 };
    if (!this.dragging || !this.chain.length || !from || !to) return stats;
    this.dragPointer = to;
    const current = this.chain[this.chain.length - 1];
    if (this.chain.length > 1) {
      const previous = this.chain[this.chain.length - 2];
      if (!this.chainBacktrackArmed && shouldArmBacktrack(from, to, current, this.getBodyRadius(current))) {
        this.chainBacktrackArmed = true;
      }
      if (this.chainBacktrackArmed && shouldBacktrack(from, to, current, previous, this.getBodyRadius(previous))) {
        current.inChain = false;
        this.chain.pop();
        this.chainSet.delete(current.id);
        this.chainSelectedAt?.delete(current.id);
        this.chainBacktrackArmed = false;
        this.chainTelemetry?.count("backtracks");
        this.gameFeel?.setChain(calculateVisualChainCount(this.chain), previous.x, previous.y);
        return stats;
      }
    }
    const extensionRadius = (tsum) => this.getBodyRadius(tsum) * CHAIN_INPUT_TUNING.extensionRadiusScale;
    const { hits, examined } = collectSegmentCandidates(
      from, to, this.tsums,
      extensionRadius,
      (tsum) => {
        if (tsum.inChain || !Game.prototype.isManualChainTarget.call(this, tsum, allowEntering)) return false;
        if (!previousPositions) return true;
        // In a physics update, only a target entering the held point can extend the trace.
        const previous = previousPositions.get(String(tsum.id));
        return previous && (previous.y < FIELD_TOP ||
          distance(previous.x, previous.y, to.x, to.y) > extensionRadius(tsum));
      },
      (tsum) => this.getBodyRadius(tsum) * CHAIN_INPUT_TUNING.endpointRadiusScale
    );
    stats.examined = examined;
    stats.crossed = hits.length;
    for (const { node: candidate } of hits) {
      const typeId = this.boardState.getResolvedType(candidate).id;
      const last = this.chain[this.chain.length - 1];
      if (candidate.inChain || (!Game.prototype.allowsCheatMixedChains.call(this) && typeId !== this.chainTypeId && !this.chainRule?.allowedTypeIds?.has(typeId)) ||
        !this.canExtendActiveChain(last, candidate, CHAIN_CONNECT_MARGIN)) {
        stats.rejected += 1;
        continue;
      }
      candidate.inChain = true;
      this.chain.push(candidate);
      this.chainSet.add(candidate.id);
      this.chainSelectedAt ||= new Map();
      this.chainSelectedAt.set(candidate.id, performance.now());
      this.chainBacktrackArmed = false;
      this.gameFeel?.setChain(calculateVisualChainCount(this.chain), candidate.x, candidate.y);
      stats.added += 1;
      if (stats.added >= maxAdded) break;
    }
    return stats;
  }

  finishChain() {
    const chain = this.chain.slice();
    this.dragging = false;
    this.chain = [];
    this.chainSet = new Set();
    this.chainTypeId = null;
    this.chainRule = null;
    this.chainBacktrackArmed = false;
    this.chainSelectedAt?.clear();
    this.gameFeel?.setChain(0);
    if (chain.length < 3) {
      chain.forEach((tsum) => { tsum.inChain = false; });
      this.flushPostChainCleanup();
      return;
    }
    if (this.inputRouter.handleChainCommit(chain)) {
      chain.forEach((tsum) => { tsum.inChain = false; });
      return;
    }
    this.resolveChain(chain);
  }

  resolveChain(chain, { committedBeforeSkill = false } = {}) {
    if (chain.length < 3 && !committedBeforeSkill) {
      chain.forEach((tsum) => { tsum.inChain = false; });
      return;
    }
    if (this.actionLock && !this.canQueueChainDuringActiveClear()) {
      chain.forEach((tsum) => { tsum.inChain = false; });
      return;
    }
    const last = chain[chain.length - 1];
    this.aiRunMaxChain = Math.max(this.aiRunMaxChain, chain.length);
    const handled = this.clearPipeline.beginClear({
      source: "chain",
      x: last.x,
      y: last.y,
      targets: chain,
      type: this.boardState.getResolvedType(chain[0]),
      chargeMultiplier: this.isGastonLoopActive() ? 0 : 1,
      correctionType: this.isGastonLoopActive() ? skillValue("gaston", "coinCorrectionType", this.selectedSkillLevel) : null
    });
    chain.forEach((tsum) => {
      if (!tsum.clearOccupying) {
        tsum.inChain = false;
      }
    });
    if (!handled) {
      this.actionLock = false;
    }
  }

  updateAiAutoPlay(dt) {
    if (!this.aiAutoPlay) {
      this.cancelAiChainAnimation();
      this.aiAutoPlayTimer = 0;
      return;
    }
    if (this.state !== "playing" || this.paused || this.timeUp || this.isGameplayInputLocked({ ignoreActionLock: true })) {
      this.cancelAiChainAnimation();
      this.aiAutoPlayTimer = 0;
      return;
    }
    if (this.aiChainAnimating) {
      this.updateAiChainAnimation(dt);
      return;
    }
    this.aiAutoPlayTimer = Math.min(this.aiAutoPlayInterval, this.aiAutoPlayTimer + dt);
    if (this.aiAutoPlayTimer < this.aiAutoPlayInterval) {
      return;
    }
    if (this.tryAiBombCancelDuringSequentialClear()) {
      this.aiAutoPlayTimer = 0;
      return;
    }
    if (this.actionLock || this.dragging || this.pendingClear) {
      if (this.actionLock || this.pendingClear) {
        this.logBlockedAiBombCancelOpportunity(
          this.pendingClear?.pendingBombClears?.length
            ? "bombCancelPending-active"
            : "actionLock-or-pendingClear-before-ai-action"
        );
      }
      return;
    }
    this.aiAutoPlayTimer = 0;
    this.performAiAutoPlayStep();
  }

  shouldAiUseSkillNow(longestChain = []) {
    if (!this.skillSystem.ready) {
      return false;
    }
    const liveBombCount = this.bombs.filter((bomb) => bomb && !bomb.dead && !bomb.removing).length;
    const chainLength = Array.isArray(longestChain) ? longestChain.length : 0;
    if (this.timeRemaining <= 8 || this.feverSystem.active) {
      return true;
    }
    if (liveBombCount >= 2) {
      return false;
    }
    if (chainLength >= 9) {
      return false;
    }
    return true;
  }

  findAiSpecialTapTarget(options = {}) {
    const excludeCoronationFreezeSpecialTap = !!options.excludeCoronationFreezeSpecialTap;
    let frozenTarget = null;
    let bubbleTarget = null;
    let frozenCandidateCount = 0;
    let frozenBestY = Infinity;
    let bubbleBestY = Infinity;
    for (const tsum of this.tsums) {
      if (!tsum || tsum.dead || tsum.removing) {
        continue;
      }
      if (this.boardState.isFrozen(tsum)) {
        const frozenEntry = this.boardState.getFrozenEntry(tsum);
        if (excludeCoronationFreezeSpecialTap && frozenEntry?.freezeKind === "coronationElsa") {
          continue;
        }
        const frozenInfo = this.boardState.getFrozenTapInfo(tsum);
        if (frozenInfo && frozenInfo.targets && frozenInfo.targets.length > 0) {
          frozenCandidateCount += 1;
          if (tsum.y < frozenBestY) {
            frozenBestY = tsum.y;
            frozenTarget = tsum;
          }
        }
      }
      if (
        !tsum.inChain &&
        this.boardState.hasBubble(tsum) &&
        this.isTsumInPlayArea(tsum) &&
        tsum.y < bubbleBestY
      ) {
        bubbleBestY = tsum.y;
        bubbleTarget = tsum;
      }
    }
    if (frozenTarget) {
      if (this.aiLearningDebug) {
        console.log("[AI DEBUG] special target freeze candidate", {
          freezeLayerSize: this.boardState.freezeLayer?.size || 0,
          frozenCandidateCount,
          target: {
            id: frozenTarget.id,
            x: frozenTarget.x,
            y: frozenTarget.y,
            dead: frozenTarget.dead,
            removing: frozenTarget.removing,
            inChain: frozenTarget.inChain,
            isFrozen: this.boardState.isFrozen(frozenTarget)
          }
        });
      }
      return { type: "freeze", x: frozenTarget.x, y: frozenTarget.y, target: frozenTarget };
    }
    if (bubbleTarget) {
      return { type: "bubble", x: bubbleTarget.x, y: bubbleTarget.y, target: bubbleTarget };
    }
    return null;
  }

  findAiCoronationFreezeTapTarget() {
    let frozenTarget = null;
    let frozenBestY = Infinity;
    for (const tsum of this.tsums) {
      if (!tsum || tsum.dead || tsum.removing) {
        continue;
      }
      if (!this.boardState.isFrozen(tsum)) {
        continue;
      }
      const frozenEntry = this.boardState.getFrozenEntry(tsum);
      if (frozenEntry?.freezeKind !== "coronationElsa") {
        continue;
      }
      const frozenInfo = this.boardState.getFrozenTapInfo(tsum);
      if (!frozenInfo || !Array.isArray(frozenInfo.targets) || frozenInfo.targets.length <= 0) {
        continue;
      }
      if (tsum.y < frozenBestY) {
        frozenBestY = tsum.y;
        frozenTarget = tsum;
      }
    }
    if (!frozenTarget) {
      return null;
    }
    return { type: "freeze", x: frozenTarget.x, y: frozenTarget.y, target: frozenTarget };
  }

  tryAiSpecialTap(strategy = null, target = null) {
    const specialTarget = target || this.findAiSpecialTapTarget();
    if (!specialTarget) {
      return { success: false, hadOpportunity: false, used: false };
    }
    const pos = { x: specialTarget.x, y: specialTarget.y };
    const frozenAtPos = specialTarget.type === "freeze"
      ? this.boardState.findFrozenGroupAt(pos)
      : null;
    if (this.aiLearningDebug && specialTarget.type === "freeze") {
      console.log("[AI DEBUG] special tap freeze before handleTap", {
        pos,
        findFrozenGroupAt: !!frozenAtPos,
        frozenId: frozenAtPos ? frozenAtPos.id : null
      });
    }
    const handled = this.inputRouter.handleTap(pos);
    if (this.aiLearningDebug && specialTarget.type === "freeze") {
      console.log("[AI DEBUG] special tap freeze after handleTap", {
        pos,
        handled
      });
    }
    if (handled) {
      this.noteAction();
      if (strategy) {
        console.log(`[AI AutoPlay] action=special-tap strategy=${strategy}`);
      } else if (!this.aiLearningMode || this.aiLearningDebug) {
        console.log("[AI] learning action=special-tap");
      }
      return {
        success: true,
        key: "special:tap",
        type: "specialTap",
        hadOpportunity: true,
        used: true
      };
    }
    return { success: false, hadOpportunity: true, used: true };
  }

  performAiAutoPlayStep() {
    if (this.state !== "playing" || this.paused || this.isCoingainInputLocked() || this.timeUp || this.isGameplayInputLocked() || this.dragging || this.pendingClear || this.aiChainAnimating) {
      return false;
    }
    if (this.aiLearningMode) {
      return this.performAiLearningStep();
    }
    const strategy = this.aiCurrentStrategy || "skillFirst";
    const longestChain = this.findBestAiChain();
    const fastChain = strategy === "fastClear" ? this.findFastClearChain() : [];
    const initialBombCandidates = this.getAiBombCandidates();
    const startChainWithDebug = (chain, reason) => {
      if (initialBombCandidates.length > 0) {
        this.logAiBombDecision("ai-action-selected", {
          actionType: "chain",
          reason,
          bombCandidates: initialBombCandidates,
          selectedBomb: initialBombCandidates[0],
          longestChain,
          fastChain,
          failureReason: "chain-selected-before-bomb"
        });
      }
      return this.startAiChainAnimation(chain);
    };
    const trySkill = () => {
      if (!this.shouldAiUseSkillNow(longestChain)) {
        return false;
      }
      this.noteAction();
      const used = this.attemptSkillActivation(false);
      if (used) {
        this.aiRunSkillUses += 1;
        if (initialBombCandidates.length > 0) {
          this.logAiBombDecision("ai-action-selected", {
            actionType: "skill",
            reason: "skill-priority-before-bomb",
            bombCandidates: initialBombCandidates,
            selectedBomb: initialBombCandidates[0],
            longestChain,
            fastChain,
            failureReason: "skill-selected-before-bomb"
          });
        }
        console.log(`[AI AutoPlay] action=skill strategy=${strategy}`);
      }
      return used;
    };
    const tryBomb = () => {
      const bombCandidates = this.getAiBombCandidates();
      const bomb = this.findAiBombTarget();
      if (!bomb) {
        if (bombCandidates.length > 0) {
          this.logAiBombDecision("ai-bomb-selection-failed", {
            actionType: "bomb",
            reason: "bomb-action-requested-but-no-valid-target",
            bombCandidates,
            selectedBomb: bombCandidates[0],
            longestChain,
            fastChain,
            failureReason: this.describeAiBombTapFailure(bombCandidates[0])
          });
        }
        return false;
      }
      this.logAiBombDecision("ai-action-selected", {
        actionType: "bomb",
        reason: "valid-bomb-candidate-selected",
        bombCandidates,
        selectedBomb: bomb,
        longestChain,
        fastChain,
        handleTapResult: "not-run-direct-explodeBomb",
        tapExecuted: false,
        explodeBombCalled: true
      });
      this.explodeBomb(bomb);
      this.aiRunBombUses += 1;
      console.log(`[AI AutoPlay] action=bomb type=${bomb.bombType || "normal"} strategy=${strategy}`);
      return true;
    };
    if (this.tryAiSpecialTap(strategy).success) {
      if (initialBombCandidates.length > 0) {
        this.logAiBombDecision("ai-action-selected", {
          actionType: "specialTap",
          reason: "special-tap-priority-before-bomb",
          bombCandidates: initialBombCandidates,
          selectedBomb: initialBombCandidates[0],
          longestChain,
          fastChain,
          failureReason: "special-tap-selected-before-bomb"
        });
      }
      return true;
    }
    if (strategy === "skillFirst") {
      if (trySkill()) {
        return true;
      }
      if (tryBomb()) {
        return true;
      }
      if (longestChain.length >= 3) {
        return startChainWithDebug(longestChain, "skillFirst-fallback-chain-after-bomb-check");
      }
    } else if (strategy === "bombFirst") {
      if (tryBomb()) {
        return true;
      }
      if (trySkill()) {
        return true;
      }
      if (longestChain.length >= 3) {
        return startChainWithDebug(longestChain, "bombFirst-fallback-chain-after-bomb-check");
      }
    } else if (strategy === "fastClear") {
      if (fastChain.length >= 3) {
        return startChainWithDebug(fastChain, "fastClear-priority-chain-before-bomb");
      }
      if (trySkill()) {
        return true;
      }
      if (tryBomb()) {
        return true;
      }
      if (longestChain.length >= 3) {
        return startChainWithDebug(longestChain, "fastClear-fallback-longest-chain-after-bomb-check");
      }
    } else {
      if (longestChain.length >= 3) {
        return startChainWithDebug(longestChain, "longestChain-priority-chain-before-bomb");
      }
      if (trySkill()) {
        return true;
      }
      if (tryBomb()) {
        return true;
      }
    }

    if (longestChain.length < 3) {
      console.log(`[AI AutoPlay] action=none reason=no-chain strategy=${strategy}`);
      return false;
    }
    return startChainWithDebug(longestChain, "default-fallback-chain");
  }

  performAiLearningStep() {
    const chainCandidates = this.getAiLearningChainCandidates();
    const stateKey = this.buildAiLearningStateKey(chainCandidates);
    this.finalizePendingAiLearningReward(stateKey);
    if (this.aiLearningPendingSkillDecision) {
      this.finalizePendingAiLearningSkillDecision(this.buildAiLearningSkillDecisionStateKey());
    }
    if (this.aiLearningPendingCoronationFreezeDecision) {
      this.finalizePendingAiLearningCoronationFreezeDecision(this.buildAiLearningCoronationFreezeDecisionStateKey());
    }

    if (!this.aiLearningEpisodeSpecialTapStats || typeof this.aiLearningEpisodeSpecialTapStats !== "object") {
      this.aiLearningEpisodeSpecialTapStats = this.createEmptyAiLearningSpecialTapStats();
    }
    let excludeSkillForThisStep = false;
    let excludeCoronationFreezeSpecialTap = false;
    if (this.aiLearningSkillDecisionEnabled && this.aiAutoPlay && this.aiLearningMode && this.skillSystem.ready) {
      const skillStateKey = this.buildAiLearningSkillDecisionStateKey();
      const skillDecision = this.selectAiLearningSkillDecisionAction(skillStateKey);
      const skillSnapshot = this.captureAiLearningSnapshot();
      this.aiLearningPendingSkillDecision = {
        stateKey: skillStateKey,
        actionKey: skillDecision.key,
        snapshot: skillSnapshot,
        selectionMode: skillDecision.selectionMode || null
      };
      if (skillDecision.key === "useSkill") {
        const success = this.attemptSkillActivation(false);
        if (success) {
          this.aiRunSkillUses += 1;
          this.recordAiLearningAction("skill", true);
          return true;
        }
        this.finalizePendingAiLearningSkillDecision(skillStateKey);
        return false;
      }
      excludeSkillForThisStep = true;
    }
    const canUseCoronationFreezeDecision = !!(
      this.aiLearningCoronationElsaFreezeDecisionEnabled &&
      this.aiAutoPlay &&
      this.aiLearningMode &&
      this.myTsum?.id === "coronationElsa" &&
      this.findAiCoronationFreezeTapTarget()
    );
    if (canUseCoronationFreezeDecision) {
      const freezeDecisionStateKey = this.buildAiLearningCoronationFreezeDecisionStateKey();
      const freezeDecision = this.selectAiLearningCoronationFreezeDecisionAction(freezeDecisionStateKey);
      this.aiLearningPendingCoronationFreezeDecision = {
        stateKey: freezeDecisionStateKey,
        actionKey: freezeDecision.key,
        snapshot: this.captureAiLearningSnapshot(),
        selectionMode: freezeDecision.selectionMode || null
      };
      if (freezeDecision.key === "waitFreeze") {
        excludeCoronationFreezeSpecialTap = true;
      }
    } else {
      this.aiLearningPendingCoronationFreezeDecision = null;
    }
    const candidates = this.getAiLearningActionCandidates(chainCandidates, {
      excludeSkill: excludeSkillForThisStep,
      excludeCoronationFreezeSpecialTap
    });
    const hasSpecialTapCandidate = candidates.some((candidate) => candidate.type === "specialTap");
    this.aiLearningEpisodeSpecialTapStats.opportunities += hasSpecialTapCandidate ? 1 : 0;
    const action = this.selectAiLearningAction(stateKey, candidates);
    const snapshot = this.captureAiLearningSnapshot();
    const result = this.executeAiLearningAction(action);
    if (action.type === "specialTap") {
      this.aiLearningEpisodeSpecialTapStats.uses += result.used ? 1 : 0;
      this.aiLearningEpisodeSpecialTapStats.successes += result.success ? 1 : 0;
    }

    this.aiLastState = stateKey;
    this.aiLastAction = {
      ...result,
      key: action.key,
      selectionMode: action.selectionMode || null
    };
    this.aiLastSnapshot = snapshot;

    if (!result.success) {
      const after = this.captureAiLearningSnapshot();
      const reward = this.calculateAiLearningReward(snapshot, after, this.aiLastAction);
      this.updateAiQValue(stateKey, action.key, reward, stateKey);
      this.applyAiLearningDelayedReward(reward);
      this.enqueueAiLearningDelayedTransition(
        stateKey,
        action.key,
        stateKey,
        this.aiLastAction?.selectionMode || null
      );
      this.aiLearningStats.totalReward = (this.aiLearningStats.totalReward || 0) + reward;
      this.recordAiLearningRewardBySelection(this.aiLastAction, reward);
      this.aiLastState = null;
      this.aiLastAction = null;
      this.aiLastSnapshot = null;
    }
    return result.success;
  }

  startAiChainAnimation(chain) {
    if (!Array.isArray(chain) || chain.length < 3) {
      return false;
    }
    if (this.dragging || this.actionLock || this.pendingClear || this.aiChainAnimating) {
      return false;
    }
    if (!this.startChain(chain[0], { x: chain[0].x, y: chain[0].y })) {
      return false;
    }
    this.aiPendingChain = chain.slice();
    this.aiChainAnimating = true;
    this.aiChainStepIndex = 1;
    this.aiChainStepTimer = this.aiChainStepDelay;
    this.aiChainFinishing = false;
    if (!this.aiLearningMode || this.aiLearningDebug) {
      console.log("[AI] chain animation start");
    }
    return true;
  }

  updateAiChainAnimation(dt) {
    if (!this.aiChainAnimating) {
      return;
    }
    if (!this.dragging) {
      this.resetAiChainAnimationState();
      return;
    }

    this.aiChainStepTimer -= dt;
    if (this.aiChainStepTimer > 0) {
      return;
    }

    if (!this.aiChainFinishing) {
      if (this.aiChainStepIndex < this.aiPendingChain.length) {
        const target = this.aiPendingChain[this.aiChainStepIndex];
        this.aiChainStepIndex += 1;
        this.extendChain({ x: target.x, y: target.y });
        if (!this.aiLearningMode || this.aiLearningDebug) {
          console.log("[AI] chain step");
        }
        this.aiChainStepTimer = this.aiChainStepDelay;
        if (this.aiChainStepIndex >= this.aiPendingChain.length) {
          this.aiChainFinishing = true;
          this.aiChainStepTimer = this.aiChainFinishDelay;
        }
        return;
      }
      this.aiChainFinishing = true;
      this.aiChainStepTimer = this.aiChainFinishDelay;
      return;
    }

    const committedLength = this.chain.length;
    this.finishChain();
    if (!this.aiLearningMode || this.aiLearningDebug) {
      console.log("[AI] chain finish");
    }
    if (committedLength >= 3) {
      if (!this.aiLearningMode || this.aiLearningDebug) {
        console.log(`[AI AutoPlay] action=chain length=${committedLength}`);
      }
    }
    this.resetAiChainAnimationState();
  }

  findAiBombTarget() {
    return this.bombs.find((bomb) => (
      bomb &&
      !bomb.dead &&
      !bomb.removing &&
      this.findBombAt(bomb.x, bomb.y) === bomb
    )) || null;
  }

  findBestAiChain() {
    const useCoronationIceScore = this.skillRuntime.getSessionsByHandlerId("coronationElsa").length > 0;
    const coronationPlannerSnapshot = useCoronationIceScore
      ? buildCoronationElsaPlannerSnapshot(this, this.selectedSkillLevel)
      : null;
    const scoreChain = (chain) => {
      if (!useCoronationIceScore || !Array.isArray(chain) || chain.length < 3) {
        return chain.length;
      }
      const preview = computeCoronationElsaFreezePreview(
        this,
        chain,
        this.selectedSkillLevel,
        coronationPlannerSnapshot
      );
      const predictedFreezeCount = preview.targets.length;
      const surroundExpansionCount = preview.surroundTargets.filter((tsum) => !preview.priorFrozenIds.has(tsum.id)).length;
      let overlapCount = 0;
      for (const count of preview.freezeCounts.values()) {
        if (count > 1) {
          overlapCount += (count - 1);
        }
      }
      const iceScore = predictedFreezeCount * 0.03 + surroundExpansionCount * 0.04 + overlapCount * 0.015;
      return chain.length + iceScore;
    };
    const normalBest = this.findBestAiChainNormal();
    const specialPlans = this.getAiSpecialChainSearchPlans();
    if (!specialPlans.length) {
      return normalBest;
    }
    let best = normalBest;
    let bestScore = scoreChain(best);
    for (const plan of specialPlans) {
      const adjacency = this.buildAiChainAdjacencyWithRule(plan.nodes, plan.rule);
      const chain = plan.nodes.length <= 12
        ? this.findExactAiChain(plan.nodes, adjacency)
        : this.findGreedyAiChain(plan.nodes, adjacency);
      if (!this.isAiChainConsistentWithStartRule(chain)) {
        continue;
      }
      const chainScore = scoreChain(chain);
      if (chainScore > bestScore) {
        best = chain;
        bestScore = chainScore;
      }
    }
    return best;
  }

  findBestAiChainNormal() {
    const groups = new Map();
    for (const tsum of this.tsums) {
      if (
        tsum.dead ||
        tsum.removing ||
        tsum.clearOccupying ||
        tsum.inChain ||
        this.boardState.isFrozen(tsum) ||
        this.boardState.hasBubble(tsum) ||
        !this.isTsumInPlayArea(tsum)
      ) {
        continue;
      }
      const typeId = this.boardState.getResolvedType(tsum).id;
      if (!this.getChainBehaviorForStart(tsum)) {
        continue;
      }
      if (!groups.has(typeId)) {
        groups.set(typeId, []);
      }
      groups.get(typeId).push(tsum);
    }

    let best = [];
    for (const nodes of groups.values()) {
      if (nodes.length < 3) {
        continue;
      }
      const adjacency = this.buildAiChainAdjacency(nodes);
      const chain = nodes.length <= 12
        ? this.findExactAiChain(nodes, adjacency)
        : this.findGreedyAiChain(nodes, adjacency);
      if (chain.length > best.length) {
        best = chain;
      }
    }
    return best;
  }

  getAiSpecialChainSearchPlans() {
    const liveTsums = this.tsums.filter((tsum) => !(
      tsum.dead ||
      tsum.removing ||
      tsum.clearOccupying ||
      tsum.inChain ||
      this.boardState.isFrozen(tsum) ||
      this.boardState.hasBubble(tsum) ||
      !this.isTsumInPlayArea(tsum)
    ));
    if (!liveTsums.length) {
      return [];
    }
    const byKey = new Map();
    for (const start of liveTsums) {
      const rule = this.getChainBehaviorForStart(start);
      if (!rule || rule.mode === "normal" || !rule.allowedTypeIds?.size) {
        continue;
      }
      const key = `${start.id}|${this.buildAiChainRuleKey(rule)}`;
      if (!byKey.has(key)) {
        byKey.set(key, {
          rule,
          startNode: start,
          nodes: []
        });
      }
    }
    const plans = [];
    for (const plan of byKey.values()) {
      const nodes = liveTsums.filter((tsum) => plan.rule.allowedTypeIds.has(this.boardState.getResolvedType(tsum).id));
      if (nodes.length >= 3 && nodes.some((tsum) => tsum.id === plan.startNode.id)) {
        plans.push({ ...plan, nodes });
      }
    }
    return plans;
  }

  buildAiChainRuleKey(rule) {
    if (!rule || !rule.allowedTypeIds) {
      return "invalid";
    }
    const allowed = [...rule.allowedTypeIds].sort().join(",");
    return [
      rule.mode || "normal",
      allowed,
      rule.subtypeId || "none",
      rule.startIsSpecial ? "special" : "normal"
    ].join("|");
  }

  isAiChainConsistentWithStartRule(chain) {
    if (!Array.isArray(chain) || chain.length < 2) {
      return true;
    }
    const startRule = this.getChainBehaviorForStart(chain[0]);
    if (!startRule) {
      return false;
    }
    for (let i = 1; i < chain.length; i += 1) {
      if (!this.canConnectWithChainRule(startRule, chain[i - 1], chain[i])) {
        return false;
      }
    }
    return true;
  }

  findFastClearChain() {
    const byType = new Map();
    for (const tsum of this.tsums) {
      if (
        tsum.dead ||
        tsum.removing ||
        tsum.clearOccupying ||
        tsum.inChain ||
        this.boardState.isFrozen(tsum) ||
        this.boardState.hasBubble(tsum) ||
        !this.isTsumInPlayArea(tsum)
      ) {
        continue;
      }
      const typeId = this.boardState.getResolvedType(tsum).id;
      if (!this.getChainBehaviorForStart(tsum)) {
        continue;
      }
      if (!byType.has(typeId)) {
        byType.set(typeId, []);
      }
      byType.get(typeId).push(tsum);
    }

    let best = [];
    let bestCost = Infinity;
    for (const nodes of byType.values()) {
      if (nodes.length < 3) {
        continue;
      }
      const adjacency = this.buildAiChainAdjacency(nodes);
      for (const a of nodes) {
        for (const b of adjacency.get(a.id) || []) {
          for (const c of adjacency.get(b.id) || []) {
            if (c.id === a.id) {
              continue;
            }
            const path = [a, b, c];
            const cost = distance(a.x, a.y, b.x, b.y) + distance(b.x, b.y, c.x, c.y);
            if (cost < bestCost) {
              bestCost = cost;
              best = path;
            }
          }
        }
      }
    }
    return best.length >= 3 ? best : this.findBestAiChain();
  }

  buildAiChainAdjacency(nodes) {
    const typeId = this.boardState.getResolvedType(nodes[0]).id;
    return this.buildAiChainAdjacencyWithRule(nodes, {
      mode: "normal",
      allowedTypeIds: new Set([typeId])
    });
  }

  buildAiChainAdjacencyWithRule(nodes, rule) {
    const adjacency = new Map(nodes.map((tsum) => [tsum.id, []]));
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        if (this.canConnectWithChainRule(rule, nodes[i], nodes[j])) {
          adjacency.get(nodes[i].id).push(nodes[j]);
          adjacency.get(nodes[j].id).push(nodes[i]);
        }
      }
    }
    for (const neighbors of adjacency.values()) {
      neighbors.sort((a, b) => a.y - b.y || a.x - b.x);
    }
    return adjacency;
  }

  findExactAiChain(nodes, adjacency) {
    let best = [];
    let steps = 0;
    const maxSteps = 5000;
    const visit = (node, path, visited) => {
      steps += 1;
      if (path.length > best.length) {
        best = path.slice();
      }
      if (steps >= maxSteps || best.length === nodes.length) {
        return;
      }
      for (const next of adjacency.get(node.id) || []) {
        if (visited.has(next.id)) {
          continue;
        }
        visited.add(next.id);
        path.push(next);
        visit(next, path, visited);
        path.pop();
        visited.delete(next.id);
        if (steps >= maxSteps || best.length === nodes.length) {
          return;
        }
      }
    };

    for (const start of nodes) {
      visit(start, [start], new Set([start.id]));
      if (steps >= maxSteps || best.length === nodes.length) {
        break;
      }
    }
    return best;
  }

  findGreedyAiChain(nodes, adjacency) {
    let best = [];
    for (const start of nodes) {
      const path = [start];
      const visited = new Set([start.id]);
      let current = start;
      while (true) {
        let nextNode = null;
        let nextScore = -1;
        let nextDistance = Infinity;
        for (const candidate of adjacency.get(current.id) || []) {
          if (visited.has(candidate.id)) {
            continue;
          }
          const onward = (adjacency.get(candidate.id) || []).filter((neighbor) => !visited.has(neighbor.id)).length;
          const candidateDistance = distance(current.x, current.y, candidate.x, candidate.y);
          if (onward > nextScore || (onward === nextScore && candidateDistance < nextDistance)) {
            nextNode = candidate;
            nextScore = onward;
            nextDistance = candidateDistance;
          }
        }
        if (!nextNode) {
          break;
        }
        visited.add(nextNode.id);
        path.push(nextNode);
        current = nextNode;
      }
      if (path.length > best.length) {
        best = path;
      }
    }
    return best;
  }

  explodeBomb(bomb) {
    if (!Game.prototype.canAcceptBombInput.call(this, { allowDeferred: true })) {
      return false;
    }
    if (!bomb || bomb.dead || bomb.removing || !this.bombs.includes(bomb)) return false;
    const canBombCancel = this.canBombCancelActiveChain();
    this.logAiBombCancelDebug("explodeBomb-called", {
      actionType: "bomb",
      bomb: bomb ? {
        id: bomb.id,
        type: bomb.bombType || "normal",
        dead: !!bomb.dead,
        removing: !!bomb.removing,
        x: Math.round(bomb.x),
        y: Math.round(bomb.y)
      } : null,
      sequentialClear: this.getSequentialClearDebugState(),
      bombCancelPending: !!this.pendingClear?.pendingBombClears?.length,
      canBombCancel,
      explodeBombCalled: true
    });
    let bombsToExplode = [bomb];
    let specialBombVisual = null;
    const skillTimingEnabled = this.skillVisualsEnabled !== false;
    if (bomb.bombType === "moanaSpecial") {
      bombsToExplode = this.bombs.filter((entry) => !entry.dead && entry.bombType === "moanaSpecial");
      const centers = bombsToExplode.map((entry) => ({ x: entry.x, y: entry.y }));
      const visualPause = !getLaserWeaveSession(this) ? this.skillRuntime.startTimingPause(SKILL_TIMING_TABLE.guidingMoana.specialBombClear, {
        kind: "specialBombClear",
        skillId: "guidingMoana",
        centers
      }) : null;
      specialBombVisual = {
        skillId: "guidingMoana",
        kind: "specialBombClear",
        durationMs: SKILL_TIMING_TABLE.guidingMoana.specialBombClear.durationMs,
        sequenceId: visualPause?.sequenceId || 0,
        centers
      };
    }
    bombsToExplode.forEach((entry) => { entry.dead = true; });
    this.bombs = this.bombs.filter((entry) => !entry.dead);
    let chainRemaining = [];
    let chainRemainingIds = new Set();
    const moanaSession = this.getActiveSkillSession("guidingMoana");
    const coingainBombCountBonus = this.isCoingainCountingActive() ? bombsToExplode.length : 0;
    const bombClearCountBonus = Math.max(moanaSession ? bombsToExplode.length : 0, coingainBombCountBonus);
    if (canBombCancel) {
      chainRemaining = this.clearPipeline.cancelSequentialChainWithBomb(bombClearCountBonus, {
        coingainBombCount: coingainBombCountBonus
      });
      chainRemainingIds = new Set(chainRemaining.map((tsum) => tsum.id));
    }
    const seen = new Set();
    const affected = [];
    for (const blast of bombsToExplode) {
      for (const tsum of this.tsums) {
        if (
          tsum.dead ||
          tsum.removing ||
          tsum.clearOccupying || tsum.inChain ||
          !this.isTsumInPlayArea(tsum) ||
          seen.has(tsum.id) ||
          !this.boardState.canBombAffectNode(tsum, blast.bombType)
        ) {
          continue;
        }
        if (distance(tsum.x, tsum.y, blast.x, blast.y) <= (blast.effectRadius || BOMB_BLAST_RADIUS)) {
          seen.add(tsum.id);
          affected.push(tsum);
        }
      }
    }

    const bombOnlyAffected = affected.filter((tsum) => !chainRemainingIds.has(tsum.id));

    this.applyBombEffect(bomb.bombType, bomb.x, bomb.y);
    this.gameFeel?.emit('bomb', {
      centers: bombsToExplode.map((entry) => ({ x: entry.x, y: entry.y })),
      chainLength: bombsToExplode.length,
      color: BOMB_DATA[bomb.bombType].color
    });
    bombsToExplode.forEach((entry, index) => {
      const escalation = Math.min(3, index);
      this.createShockwave(
        entry.x,
        entry.y,
        "rgba(255,200,0,0.6)",
        4.5 + escalation * 0.5,
        0,
        0.24 + escalation * 0.02,
        275 + escalation * 20
      );
      this.spawnExplosionSparks(entry.x, entry.y, BOMB_DATA[entry.bombType].color, 8 + escalation * 2);
    });

    if (bombOnlyAffected.length === 0 && chainRemaining.length === 0) {
      if (coingainBombCountBonus > 0) {
        this.totalCleared += coingainBombCountBonus;
        this.feverSystem.addClears(coingainBombCountBonus);
        this.addCoinBonus(this.getCoinsByClearCount(coingainBombCountBonus, this.myTsum.id, this.getCoingainCorrectionType()));
        this.recordCoingainClear({ coingainBombCount: coingainBombCountBonus }, coingainBombCountBonus);
        this.queueNaturalLargeTsum({
          source: "bomb",
          physicalTsumCount: 0,
          effectiveClearCount: coingainBombCountBonus,
          clearedTypeCandidates: []
        });
        this.spawnReplacementTsums();
      }
      this.addFloatingText(bomb.x, bomb.y - 20, BOMB_DATA[bomb.bombType].label, BOMB_DATA[bomb.bombType].color, 18, 0.8);
      this.logAiBombCancelDebug("explodeBomb-complete", {
        actionType: "bomb",
        reason: "bomb-exploded-no-clear-targets",
        affectedCount: affected.length,
        bombOnlyAffectedCount: bombOnlyAffected.length,
        chainRemainingCount: chainRemaining.length,
        sequentialClear: this.getSequentialClearDebugState(),
        bombCancelPending: !!this.pendingClear?.pendingBombClears?.length,
        explodeBombCalled: true
      });
      return;
    }

    if (bombOnlyAffected.length > 0) {
      const bombSpec = {
        source: "bomb",
        x: bomb.x,
        y: bomb.y,
        targets: bombOnlyAffected,
        // A cancelling bomb has already contributed its count to the chain.
        additionalClearCount: canBombCancel ? 0 : bombClearCountBonus,
        bombType: bomb.bombType,
        coingainBombCount: canBombCancel ? 0 : coingainBombCountBonus,
        correctionType: bomb.correctionType || null
      };
      if (bomb.bombType === "moanaSpecial" && !getLaserWeaveSession(this)) {
        bombSpec.timer = skillTimingEnabled ? SKILL_TIMING_TABLE.guidingMoana.specialBombClear.durationMs / 1000 : 0;
        bombSpec.pauseClock = skillTimingEnabled && SKILL_TIMING_TABLE.guidingMoana.specialBombClear.pauseClock;
        bombSpec.pausePhysics = skillTimingEnabled && SKILL_TIMING_TABLE.guidingMoana.specialBombClear.pausePhysics;
        bombSpec.visual = {
          ...specialBombVisual,
          targetIds: bombOnlyAffected.map((target) => target.id)
        };
      }
      this.clearPipeline.beginClear(bombSpec);
    }
    this.logAiBombCancelDebug("explodeBomb-complete", {
      actionType: "bomb",
      reason: canBombCancel ? "bomb-cancel-path-complete" : "normal-bomb-path-complete",
      affectedCount: affected.length,
      bombOnlyAffectedCount: bombOnlyAffected.length,
      chainRemainingCount: chainRemaining.length,
      sequentialClear: this.getSequentialClearDebugState(),
      bombCancelPending: !!this.pendingClear?.pendingBombClears?.length,
      explodeBombCalled: true
    });
    this.noteAction();
  }

  applyBombEffect(type, x, y) {
    if (type === "time") {
      this.timeRemaining += 2;
      this.timeUp = false;
      this.addFloatingText(x, y - 24, "+2 SEC", "#7af0ff", 24, 1);
    } else if (type === "star") {
      this.expBonus += 10;
      this.addFloatingText(x, y - 24, "EXP +10", "#ffe87e", 22, 1);
    } else if (type === "coin") {
      this.addCoinBonus(10);
      this.addFloatingText(x, y - 24, "COIN +10", "#ffd56b", 22, 1);
    } else if (type === "score") {
      this.nextChainScoreMultiplier = 2;
      this.addFloatingText(x, y - 24, "NEXT x2", "#ff7db1", 24, 1);
    } else if (type === "moanaSpecial") {
      this.addFloatingText(x, y - 24, "SPECIAL!", "#58cfff", 22, 0.95);
    } else {
      this.addFloatingText(x, y - 24, "BOMB!", "#aac8ff", 20, 0.9);
    }
  }

  executeSkill(type, level, activationData = null) {
    if (this.isGameplayInputLocked({ ignoreActionLock: true }) || (this.actionLock && this.deferredSkillInput?.skillId !== type)) {
      return false;
    }
    this.noteAction();
    return this.skillRuntime.activate(type, level, activationData);
  }

  chooseTransformTarget(level) {
    const counts = new Map();
    for (const tsum of this.tsums) {
      if (tsum.dead || tsum.removing || tsum.type.id === this.myTsum.id) {
        continue;
      }
      counts.set(tsum.type.id, (counts.get(tsum.type.id) || 0) + 1);
    }
    const entries = Array.from(counts.entries()).map(([typeId, count]) => ({
      type: this.availableTypes.find((entry) => entry.id === typeId) || TSUM_TYPES.find((entry) => entry.id === typeId),
      count
    }));
    if (!entries.length) {
      return null;
    }
    entries.sort((a, b) => b.count - a.count);
    if (level >= 6) {
      return entries[0].type;
    }
    if (Math.random() < level / 6) {
      return entries[0].type;
    }
    return entries[randInt(0, entries.length - 1)].type;
  }

  chooseRandomPresentType(excludedTypeId) {
    const seen = new Set();
    const types = [];
    for (const tsum of this.tsums) {
      if (tsum.dead || tsum.removing || tsum.type.id === excludedTypeId || seen.has(tsum.type.id)) {
        continue;
      }
      seen.add(tsum.type.id);
      types.push(tsum.type);
    }
    if (!types.length) {
      return null;
    }
    return types[randInt(0, types.length - 1)];
  }

  expandNamineSplashTargets(targets) {
    if (!this.isNamineLinkActive() || !targets.length) {
      return targets.slice();
    }

    const expanded = targets.slice();
    const seen = new Set(expanded.map((tsum) => tsum.id));
    const sources = targets.filter((tsum) => tsum.type.id === this.myTsum.id);
    if (!sources.length) {
      return expanded;
    }

    for (const tsum of this.tsums) {
      if (tsum.dead || tsum.removing || seen.has(tsum.id)) {
        continue;
      }
      for (const source of sources) {
        if (distance(source.x, source.y, tsum.x, tsum.y) <= NAMINE_SPLASH_RADIUS) {
          seen.add(tsum.id);
          expanded.push(tsum);
          break;
        }
      }
    }

    return expanded;
  }

  stepPhysicsFrame() {
    const activeBodies = this.physicsBodiesScratch;
    activeBodies.length = 0;
    for (const tsum of this.tsums) {
      if (isBodyPhysicsActive(tsum)) activeBodies.push(tsum);
    }
    for (const bomb of this.bombs) {
      if (isBodyPhysicsActive(bomb)) activeBodies.push(bomb);
    }
    // isBodyOccupying currently has the same lifecycle contract as
    // isBodyPhysicsActive, so the hot path can safely share one compact list.
    const occupyingBodies = activeBodies;
    const lockedBodies = new Set();
    const contactRadii = this.physicsContactRadiiScratch;
    contactRadii.length = activeBodies.length;
    for (let bodyIndex = 0; bodyIndex < activeBodies.length; bodyIndex += 1) {
      const body = activeBodies[bodyIndex];
      // A selected chain target must remain selectable, but it should still
      // follow the board as the pile settles. Only clearing targets and
      // explicit movement effects are position-locked.
      if (body.clearOccupying || this.isBodyMotionLocked(body)) {
        lockedBodies.add(body);
      }
      contactRadii[bodyIndex] = this.getPhysicsContactRadius(body);
    }
    const isLocked = (body) => lockedBodies.has(body);
    const getRadius = (body, index) => (
      Number.isInteger(index) ? contactRadii[index] : this.getPhysicsContactRadius(body)
    );
    const getX = (body) => this.getBodyCollisionX(body);
    const getY = (body) => this.getBodyCollisionY(body);
    const contactOptions = { getRadius, getX, getY, isLocked };
    const useBroadphase = shouldUseHighBodyCountBroadphase({
      cheatActive: this.isCheatActive(),
      bodyCount: occupyingBodies.length
    });
    const broadphase = this.physicsContactSpatialHash;
    const fullPairsPerPass = occupyingBodies.length * Math.max(0, occupyingBodies.length - 1) / 2;
    let broadphasePasses = 0;
    let broadphaseFallbacks = 0;
    let candidatePairs = 0;
    const forEachContactPair = (callback) => {
      if (useBroadphase) {
        const pairs = broadphase.build(occupyingBodies, contactOptions);
        broadphasePasses += 1;
        if (pairs) {
          candidatePairs += pairs.length / 2;
          for (let pairIndex = 0; pairIndex < pairs.length; pairIndex += 2) {
            const first = pairs[pairIndex];
            const second = pairs[pairIndex + 1];
            callback(occupyingBodies[first], occupyingBodies[second], first, second);
          }
          return;
        }
        broadphaseFallbacks += 1;
      }
      candidatePairs += fullPairsPerPass;
      for (let first = 0; first < occupyingBodies.length; first += 1) {
        for (let second = first + 1; second < occupyingBodies.length; second += 1) {
          callback(occupyingBodies[first], occupyingBodies[second], first, second);
        }
      }
    };
    const gravityMultiplier = (this.isCheatActive() ? this.cheatSettings.gravityMultiplier : 1)
      * (isLaserWeaveFiring(this) ? LASER_WEAVE_TUNING.refillGravity : 1)
      * (evolutionOverdrive(this) ? 2 : 1);
    const gravity = {
      x: TSUM_PHYSICS_TUNING.gravity.x * gravityMultiplier,
      y: GRAVITY * gravityMultiplier
    };

    beginTsumPhysicsStep(activeBodies);

    for (const body of activeBodies) {
      integrateTsumPhysicsBody(body, { gravity, locked: isLocked(body) });
      this.resolveFieldBoundary(body, { soft: true, locked: isLocked(body) });
    }

    for (let iter = 0; iter < TSUM_PHYSICS_TUNING.solverIterations; iter += 1) {
      forEachContactPair((a, b, first, second) => {
        contactOptions.radiusA = contactRadii[first];
        contactOptions.radiusB = contactRadii[second];
        const result = resolveTsumContactPair(a, b, contactOptions);
        if (result && result.normalImpulse > 0.15) {
          a.bounce = 1;
          b.bounce = 1;
        }
      });
      for (const body of activeBodies) {
        this.resolveFieldBoundary(body, { soft: true, locked: isLocked(body) });
      }
    }

    for (let iter = 0; iter < TSUM_PHYSICS_TUNING.emergencyProjectionIterations; iter += 1) {
      let projected = false;
      forEachContactPair((a, b, first, second) => {
        contactOptions.radiusA = contactRadii[first];
        contactOptions.radiusB = contactRadii[second];
        if (enforceEmergencyContactMinimum(a, b, contactOptions) > 0) {
          projected = true;
        }
      });
      let boundaryAdjusted = false;
      for (const body of activeBodies) {
        const prevX = body.x;
        const prevY = body.y;
        this.resolveFieldBoundary(body, { soft: true, locked: isLocked(body) });
        if (body.x !== prevX || body.y !== prevY) {
          boundaryAdjusted = true;
        }
      }
      if (!projected && !boundaryAdjusted) {
        break;
      }
    }

    for (const body of activeBodies) {
      this.resolveFieldBoundary(body, { soft: true, locked: isLocked(body) });
      finalizeTsumPhysicsBody(body, { locked: isLocked(body) });
    }
    this.physicsBroadphaseStats = Object.freeze({
      enabled: useBroadphase,
      bodyCount: occupyingBodies.length,
      passes: broadphasePasses,
      fallbacks: broadphaseFallbacks,
      fullPairCount: fullPairsPerPass * (
        TSUM_PHYSICS_TUNING.solverIterations + TSUM_PHYSICS_TUNING.emergencyProjectionIterations
      ),
      candidatePairCount: candidatePairs
    });
  }

  resolveFieldBoundary(tsum, options = {}) {
    const radius = options.soft ? this.getPhysicsContactRadius(tsum) : this.getBodyRadius(tsum);
    if (tsum && tsum.spawnedAboveField && tsum.y - radius >= FIELD_TOP) {
      tsum.spawnedAboveField = false;
    }
    if (options.soft) {
      const material = getBoundaryMaterial(tsum);
      const targetOffset = radius * material.targetDistanceRatio;
      const locked = options.locked === true;
      if (tsum.x < FIELD_LEFT + targetOffset) {
        resolveTsumBoundaryContact(tsum, {
          normal: { x: 1, y: 0 },
          penetration: FIELD_LEFT + targetOffset - tsum.x,
          radius,
          material,
          locked
        });
      }
      if (tsum.x > FIELD_RIGHT - targetOffset) {
        resolveTsumBoundaryContact(tsum, {
          normal: { x: -1, y: 0 },
          penetration: tsum.x - (FIELD_RIGHT - targetOffset),
          radius,
          material,
          locked
        });
      }
      const floorY = this.getFieldFloorY(tsum.x);
      if (tsum.y > floorY - targetOffset) {
        resolveTsumBoundaryContact(tsum, {
          normal: { x: 0, y: -1 },
          penetration: tsum.y - (floorY - targetOffset),
          radius,
          material,
          locked
        });
      }
      if (!evolutionOverdrive(this) && !tsum.spawnedAboveField && tsum.y < FIELD_TOP + targetOffset) {
        resolveTsumBoundaryContact(tsum, {
          normal: { x: 0, y: 1 },
          penetration: FIELD_TOP + targetOffset - tsum.y,
          radius,
          material,
          locked
        });
      }
      return;
    }
    if (tsum.x - radius < FIELD_LEFT) {
      tsum.x = FIELD_LEFT + radius;
      tsum.vx = Math.abs(tsum.vx) * RESTITUTION;
      tsum.bounce = 1;
    }
    if (tsum.x + radius > FIELD_RIGHT) {
      tsum.x = FIELD_RIGHT - radius;
      tsum.vx = -Math.abs(tsum.vx) * RESTITUTION;
      tsum.bounce = 1;
    }
    const floorY = this.getFieldFloorY(tsum.x);
    if (tsum.y + radius > floorY) {
      tsum.y = floorY - radius;
      tsum.vy = -Math.abs(tsum.vy) * RESTITUTION;
      tsum.vx *= FRICTION;
      tsum.bounce = 1;
      if (Math.abs(tsum.vy) < 0.5) {
        tsum.vy = 0;
      }
      if (Math.abs(tsum.vx) < 0.05) {
        tsum.vx = 0;
      }
    }
    if (!evolutionOverdrive(this) && tsum.y - radius < FIELD_TOP && !tsum.spawnedAboveField) {
      tsum.y = FIELD_TOP + radius;
      tsum.vy = Math.abs(tsum.vy) * RESTITUTION;
      tsum.bounce = 1;
    }
  }

  finalizePendingClear(info) {
    if (info.pendingBombClears?.length) return;
    this.clearPipeline.finalize(info);
  }

  chooseBombType(effectiveClearCount, bombCountModifier = this.activeItems.bomb ? 1 : 0) {
    return resolveBombGeneration({ effectiveClearCount, bombCountModifier }, this.random)?.bombType || null;
  }

  resolveGeneratedBombType(effectiveClearCount, clearEvent = {}) {
    if (getLaserWeaveSession(this)) return null;
    const disableStandardBomb = clearEvent.allowBomb === false
      || clearEvent.disableStandardBomb === true
      || clearEvent.source === "bomb"
      || clearEvent.source === "bubble";
    if (disableStandardBomb) {
      return null;
    }
    const bombCountModifier = (this.activeItems.bomb ? 1 : 0)
      + (Number.isFinite(clearEvent.bombCountModifier) ? clearEvent.bombCountModifier : 0);
    const effectiveBombCount = getEffectiveBombCount(effectiveClearCount, bombCountModifier);
    let forcedBombType = clearEvent.forcedBombType || null;
    const moanaSession = this.getActiveSkillSession("guidingMoana");
    if (!forcedBombType && moanaSession) {
      const threshold = skillValue("guidingMoana", "chainToSpecialBombMin", moanaSession.level);
      if (effectiveBombCount >= threshold) forcedBombType = "moanaSpecial";
    }
    if (!forcedBombType && this.isGastonLoopActive() && effectiveBombCount >= 7) {
      forcedBombType = "score";
    }
    return resolveBombGeneration({
      effectiveClearCount,
      bombCountModifier,
      forcedBombType,
      disableStandardBomb
    }, this.random)?.bombType || null;
  }

  getActiveMoanaCorrectionType() {
    const moanaSession = this.getActiveSkillSession("guidingMoana");
    if (!moanaSession) {
      return null;
    }
    return skillValue("guidingMoana", "specialBombCoinCorrectionType", moanaSession.level);
  }

  calculateChainScore(tsumScore, length) {
    const chainScore = this.getChainScore(length);
    const feverChainPart = this.feverSystem.active ? chainScore * 3 : chainScore;
    const baseScore = tsumScore * length + feverChainPart;
    const comboCount = this.comboSystem.previewNextCombo();
    const comboBonus = baseScore * ((comboCount + 10) / 100);
    let total = baseScore + comboBonus;
    if (this.nextChainScoreMultiplier > 1) {
      total *= this.nextChainScoreMultiplier;
      this.nextChainScoreMultiplier = 1;
    }
    return Math.round(total);
  }

  calculateMixedClearScore(length, targets) {
    const weightedScore = targets.reduce((sum, tsum) => (
      sum + this.boardState.getResolvedType(tsum).score * getTsumClearWeight(tsum)
    ), 0);
    const avgScore = weightedScore / Math.max(1, length);
    const chainScore = this.feverSystem.active ? this.getChainScore(Math.max(3, length)) * 3 : this.getChainScore(Math.max(3, length));
    const baseScore = avgScore * length + chainScore * 0.72;
    const comboCount = this.comboSystem.previewNextCombo();
    const comboBonus = baseScore * ((comboCount + 10) / 100);
    let total = baseScore + comboBonus;
    if (this.nextChainScoreMultiplier > 1) {
      total *= this.nextChainScoreMultiplier;
      this.nextChainScoreMultiplier = 1;
    }
    return Math.round(total);
  }

  getChainScore(length) {
    if (length < 3) {
      return 0;
    }
    let score = 300;
    let increment = 400;
    for (let current = 4; current <= length; current += 1) {
      score += increment;
      increment += 200;
    }
    return score;
  }

  getCoinsByClearCount(clearCount, tsumId = null, correctionTypeOverride = null, clearEvent = null) {
    const tsumType = tsumId 
      ? TSUM_TYPES.find((t) => t.id === tsumId) 
      : this.myTsum;
    if (!tsumType) {
      console.warn(`[COIN] No tsum type found for tsumId=${tsumId}, myTsum=${this.myTsum.id}`);
      return 0;
    }
    const { correctionType, table } = Game.prototype.getCoinCalculationContext.call(
      this,
      tsumType.id,
      correctionTypeOverride,
      clearEvent
    );
    if (!table) {
      console.error(`[COIN] Correction table not found for type: ${correctionType}`);
      return 0;
    }
    const clampedCount = clearEvent?.meta?.dopa ? Math.max(0, Math.floor(clearCount)) : clamp(clearCount, 0, 317);
    if (!Number.isFinite(table[clampedCount])) {
      console.error(`[COIN] No entry for clear count ${clampedCount} in table ${correctionType}`);
      return 0;
    }
    const coins = clearEvent?.applyLargeTsumCorrection
      ? calculateCorrectedClearCoins({
        coinTable: table,
        targets: clearEvent.targets || [],
        effectiveClearCountOverride: clampedCount,
        applyLargeTsumCorrection: true,
        completedLargeSteps: clearEvent.largeTsumCompletedSteps
      })
      : table[clampedCount];
    const baseCoins = COIN_CORRECTION_TABLE['correction_0'][clampedCount] || 0;
    this.debugLog?.(`[COIN] Tsum=${tsumType.id} Clears=${clearCount} Type=${correctionType} → Coins=${coins} (base=${baseCoins})`);
    return coins;
  }

  getCoinCalculationContext(tsumId = null, correctionTypeOverride = null, clearEvent = null) {
    const tsumType = tsumId
      ? TSUM_TYPES.find((entry) => entry.id === tsumId)
      : this.myTsum;
    if (!tsumType) {
      return { correctionType: DEFAULT_COIN_CORRECTION_TYPE, table: null };
    }
    const correctionType = correctionTypeOverride || tsumType.coinCorrectionType || DEFAULT_COIN_CORRECTION_TYPE;
    const defaultCorrection = parseCoinCorrectionType(correctionType);
    const correctionRoute = clearEvent?.coinCheatRoute || "default";
    const requestedCorrection = correctionTypeOverride && tsumType.id === "coingain"
      ? defaultCorrection + this.getCheatCoinCorrection("skill", "coingainBase", 0)
      : this.getCheatCoinCorrection(correctionTypeOverride ? "skill" : "normal", correctionRoute, defaultCorrection);
    const table = COIN_CORRECTION_TABLE[`correction_${requestedCorrection}`]
      || this.createCoinCorrectionTable(requestedCorrection);
    const paperMultiplier = clearEvent?.meta?.paperFoldMultiplier || 1;
    const resolvedTable = paperMultiplier === 1 ? table : Object.fromEntries(Object.entries(table).map(([count, coins]) => [count, Math.round(coins * paperMultiplier)]));
    return { correctionType: `correction_${requestedCorrection}`, table: clearEvent?.meta?.dopa ? getDopaCoinTable(table) : resolvedTable };
  }

  createCoinCorrectionTable(correction) {
    const base = COIN_CORRECTION_TABLE[DEFAULT_COIN_CORRECTION_TYPE];
    const table = { 0: 0 };
    for (let count = 1; count <= 317; count += 1) {
      const marginal = (Number(base[count]) || 0) - (Number(base[count - 1]) || 0);
      table[count] = table[count - 1] + (count < 4 ? marginal : Math.max(1, marginal + correction));
    }
    return table;
  }

  addScore(amount) {
    this.score += Math.round(amount);
  }

  addCoinBonus(amount, { displayImmediately = true } = {}) {
    const coins = Math.max(0, Math.round(Number(amount) || 0));
    this.coinBonus += coins;
    if (displayImmediately) {
      this.displayedCoinBonus += coins;
    }
    return coins;
  }

  addFloatingText(x, y, text, color, size = 24, life = 1) {
    this.floatingTexts.push({ x, y, text, color, size, life, maxLife: life, alpha: 1 });
  }

  createShockwave(x, y, color, lineWidth = 5, radius = 18, life = 0.45, growth = 240) {
    if (!this.getRenderQualityProfile().drawTransientEffects) {
      return;
    }
    this.shockwaves.push({ x, y, color, radius, lineWidth, growth, life, maxLife: life, alpha: 1 });
  }

  getTransientParticleAllowance(requested) {
    const profile = this.getRenderQualityProfile();
    if (!profile.drawTransientEffects || profile.particleScale <= 0) return 0;
    let active = this.gameFeel?.particles?.length || 0;
    for (const effect of this.floatingTexts) {
      if (effect.particle) active += 1;
    }
    const cap = Math.max(0, profile.maxGameFeelParticles || 0);
    return Math.min(
      Math.max(0, cap - active),
      Math.max(0, Math.round(requested * profile.particleScale))
    );
  }

  spawnExplosionSparks(x, y, color, count = 12) {
    const allowed = this.getTransientParticleAllowance(count);
    for (let i = 0; i < allowed; i += 1) {
      const angle = (Math.PI * 2 * i) / count + rand(-0.18, 0.18);
      const speed = rand(60, 160);
      this.floatingTexts.push({
        x,
        y,
        text: "•",
        color,
        size: rand(12, 18),
        life: 0.42,
        maxLife: 0.42,
        alpha: 0.95,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        particle: true
      });
    }
  }

  spawnPopParticles(x, y, color) {
    const allowed = this.getTransientParticleAllowance(10);
    for (let i = 0; i < allowed; i += 1) {
      this.floatingTexts.push({
        x: x + rand(-12, 12),
        y: y + rand(-10, 10),
        text: "*",
        color,
        size: rand(10, 18),
        life: 0.45,
        maxLife: 0.45,
        alpha: 0.9,
        vx: rand(-20, 20),
        vy: rand(-60, -20),
        particle: true
      });
    }
  }

  pushCenterMessage(text, color, life = 1) {
    this.centerMessages.push({
      text,
      color,
      x: WIDTH * 0.5,
      y: 304,
      life,
      maxLife: life,
      alpha: 1,
      scale: 0.8
    });
  }

  noteAction() {
    this.lastActionAt = this.elapsed;
  }

  getBodyRadius(body) {
    return (this.boardState ? this.boardState.getEffectiveRadius(body) : body.radius) * (body.dopaScale || 1);
  }

  getPhysicsContactRadius(body) {
    return getPhysicsContactRadius(body, (entry) => this.getBodyRadius(entry));
  }

  wakeBodiesSupportedBy(body) {
    return wakeSupportedBodies(body, this.getPhysicsBodies(), {
      getRadius: (entry) => this.getPhysicsContactRadius(entry)
    });
  }

  isIdleForGaugeDrain() {
    return !this.dragging && !this.actionLock && this.elapsed - this.lastActionAt > 0.45;
  }

  pendingCoinsEstimate() {
    // Return only the accurate coins from getCoinsByClearCount (stored in coinBonus)
    // No longer mix with score-based calculations
    return this.coinBonus;
  }

  rollCoinMultiplier() {
    const roll = Math.random();
    if (roll < 0.8) {
      return rand(1.1, 1.5);
    }
    if (roll < 0.98) {
      return rand(1.5, 2.4);
    }
    if (roll < 0.998) {
      return rand(2.4, 8);
    }
    return rand(10, 51);
  }

  finishRun() {
    if (getPaperFold(this)) return;
    if (getAutoChainSession(this)) { updateAutoChainClock(this); return; }
    if (this.state !== "playing" || this.runFinished) {
      return;
    }
    if (isLaserWeaveFiring(this)) return;
    const laserSession = getLaserWeaveSession(this);
    if (laserSession) { finishLaserWeaveAtTimeUp(this); return; }
    if (this.pendingClear) return;
    if (this.deferredSkillInput) return;
    if ((this.coinFlights?.length || 0) > 0) {
      return;
    }
    this.runFinished = true;
    this.heldBombInput = null;
    if (this.persistenceEnabled) {
      this.plays += 1;
    }
    const baseScore = Math.round(this.score);
    const finalScore = this.activeItems.score ? Math.round(baseScore * 1.1) : baseScore;
    // Use only coinBonus (which contains getCoinsByClearCount results, not score-based calculation)
    const baseCoins = this.coinBonus;
    const coinMultiplier = this.activeItems.coin ? this.rollCoinMultiplier() : 1;
    const finalCoins = Math.max(1, Math.round(baseCoins * coinMultiplier));
    const expBase = Math.round(this.totalCleared * 1.2 + this.comboSystem.maxCombo * 0.8 + this.feverSystem.feverCount * 30 + this.expBonus);
    const exp = this.activeItems.exp ? Math.round(expBase * 1.1) : expBase;

    if (this.persistenceEnabled) {
      this.coins += finalCoins;
    }
    this.debugLog?.(`[FINISH] Score=${finalScore} BaseCoins=${baseCoins} Multiplier=${coinMultiplier} Final=${finalCoins} TotalCoins=${this.coins}`);
    if (this.persistenceEnabled && this.saveProgress) this.saveProgress();
    this.resultStats = {
      finalScore,
      finalCoins,
      coinMultiplier,
      maxCombo: this.comboSystem.maxCombo,
      feverCount: this.feverSystem.feverCount,
      exp,
      totalCleared: this.totalCleared,
      itemCost: ITEM_DEFS.reduce((sum, item) => sum + (this.activeItems[item.key] ? item.cost : 0), 0),
      scoreBaseText: `Base ${formatNumber(baseScore)}`
    };
    this.gameFeel?.emit('result', { stats: this.resultStats });

    if (this.onRunFinished && this.onRunFinished(this.resultStats, this)) {
      this.state = "battleWaiting";
      return;
    }

    if (this.aiAutoPlay && this.aiTrainingMode && !this.aiLearningMode) {
      const strategy = this.aiCurrentStrategy || "skillFirst";
      const row = {
        run: this.aiTrainingData.history.length + 1,
        score: finalScore,
        coins: finalCoins,
        maxChain: this.aiRunMaxChain,
        bombUses: this.aiRunBombUses,
        skillUses: this.aiRunSkillUses,
        strategy
      };
      this.aiTrainingData.history.push(row);
      const stat = this.ensureAiStrategyStat(strategy);
      stat.plays += 1;
      stat.scoreSum += finalScore;
      stat.coinSum += finalCoins;
      this.saveAiTrainingData();

      if (this.aiTrainingData.history.length % 10 === 0) {
        const recent = this.aiTrainingData.history.slice(-10);
        const summary = this.aiStrategyNames.map((name) => {
          const rows = recent.filter((entry) => entry.strategy === name);
          const avgScore = rows.length ? rows.reduce((sum, entry) => sum + entry.score, 0) / rows.length : 0;
          const avgCoins = rows.length ? rows.reduce((sum, entry) => sum + entry.coins, 0) / rows.length : 0;
          return {
            strategy: name,
            plays: rows.length,
            avgScore: Math.round(avgScore),
            avgCoins: Number(avgCoins.toFixed(2))
          };
        });
        console.table(summary);
      }
    }

    if (this.aiAutoPlay && this.aiLearningMode) {
      const finalState = this.buildAiLearningStateKey();
      const finalSkillDecisionState = this.buildAiLearningSkillDecisionStateKey();
      const finalFreezeDecisionState = this.buildAiLearningCoronationFreezeDecisionStateKey();
      if (this.aiLearningPendingSkillDecision) {
        this.finalizePendingAiLearningSkillDecision(finalSkillDecisionState);
      }
      if (this.aiLearningPendingCoronationFreezeDecision) {
        this.finalizePendingAiLearningCoronationFreezeDecision(finalFreezeDecisionState);
      }
      let terminalReward = 0;
      if (this.aiLastState && this.aiLastAction && this.aiLastSnapshot) {
        const after = this.captureAiLearningSnapshot();
        const terminalBonus = this.aiLearningObjective === "coin" ? finalCoins * 1.0 : finalScore / 10000;
        terminalReward = this.calculateAiLearningReward(this.aiLastSnapshot, after, this.aiLastAction) + terminalBonus;
        this.updateAiQValue(this.aiLastState, this.aiLastAction.key, terminalReward, finalState);
        this.applyAiLearningDelayedReward(terminalReward);
        this.enqueueAiLearningDelayedTransition(
          this.aiLastState,
          this.aiLastAction.key,
          finalState,
          this.aiLastAction.selectionMode || null
        );
        this.aiLearningStats.totalReward = (this.aiLearningStats.totalReward || 0) + terminalReward;
        this.recordAiLearningRewardBySelection(this.aiLastAction, terminalReward);
        if (this.aiLastAction?.type === "specialTap" && this.aiLastAction?.success) {
          this.recordSpecialTapDeltaFromSnapshots(this.aiLastSnapshot, after);
          this.aiLearningEpisodeSpecialTapStats.rewardSum = (this.aiLearningEpisodeSpecialTapStats.rewardSum || 0) + terminalReward;
        }
        this.aiLastState = null;
        this.aiLastAction = null;
        this.aiLastSnapshot = null;
      }
      this.aiEpisodeCount += 1;
      this.aiLearningStats.episodes = this.aiEpisodeCount;
      this.aiLearningStats.bestScore = Math.max(this.aiLearningStats.bestScore || 0, finalScore);
      this.aiLearningStats.bestCoins = Math.max(this.aiLearningStats.bestCoins || 0, finalCoins);
      this.aiLearningStats.scoreSum = (this.aiLearningStats.scoreSum || 0) + finalScore;
      this.aiLearningStats.coinSum = (this.aiLearningStats.coinSum || 0) + finalCoins;
      this.aiLearningStats.averageScore = this.aiLearningStats.scoreSum / Math.max(1, this.aiLearningStats.episodes);
      this.aiLearningStats.averageCoins = this.aiLearningStats.coinSum / Math.max(1, this.aiLearningStats.episodes);
      const episodeRewardStart = Number.isFinite(this.aiLearningEpisodeRewardStart)
        ? this.aiLearningEpisodeRewardStart
        : 0;
      const episodeReward = (this.aiLearningStats.totalReward || 0) - episodeRewardStart;
      this.aiLearningStats.lastEpisodeReward = episodeReward;
      this.aiLearningStats.averageReward = (this.aiLearningStats.totalReward || 0) / Math.max(1, this.aiLearningStats.episodes);
      const selectionTotals = this.normalizeAiSelectionCounts(this.aiLearningStats.selectionTotals);
      selectionTotals.explore += this.aiLearningEpisodeSelectionCounts.explore || 0;
      selectionTotals.exploit += this.aiLearningEpisodeSelectionCounts.exploit || 0;
      this.aiLearningStats.selectionTotals = selectionTotals;
      const aggregated = this.normalizeAiActionCounts(this.aiLearningStats.actionCounts);
      for (const key of Object.keys(aggregated)) {
        aggregated[key] += this.aiLearningEpisodeActions[key] || 0;
      }
      this.aiLearningStats.actionCounts = aggregated;
      this.aiLearningStats.specialTapOpportunities = (this.aiLearningStats.specialTapOpportunities || 0) + (this.aiLearningEpisodeSpecialTapStats.opportunities || 0);
      this.aiLearningStats.specialTapUses = (this.aiLearningStats.specialTapUses || 0) + (this.aiLearningEpisodeSpecialTapStats.uses || 0);
      this.aiLearningStats.specialTapSuccesses = (this.aiLearningStats.specialTapSuccesses || 0) + (this.aiLearningEpisodeSpecialTapStats.successes || 0);
      this.aiLearningStats.specialTapRewardSum = (this.aiLearningStats.specialTapRewardSum || 0) + (this.aiLearningEpisodeSpecialTapStats.rewardSum || 0);
      this.aiLearningStats.specialTapDeltaScoreSum = (this.aiLearningStats.specialTapDeltaScoreSum || 0) + (this.aiLearningEpisodeSpecialTapStats.deltaScoreSum || 0);
      this.aiLearningStats.specialTapDeltaCoinsSum = (this.aiLearningStats.specialTapDeltaCoinsSum || 0) + (this.aiLearningEpisodeSpecialTapStats.deltaCoinsSum || 0);
      this.aiLearningStats.specialTapDeltaClearedSum = (this.aiLearningStats.specialTapDeltaClearedSum || 0) + (this.aiLearningEpisodeSpecialTapStats.deltaClearedSum || 0);
      const totalSpecialTapSuccesses = this.aiLearningStats.specialTapSuccesses || 0;
      const totalSpecialTapRewardSum = this.aiLearningStats.specialTapRewardSum || 0;
      this.aiLearningStats.averageRewardPerSpecialTapSuccess = totalSpecialTapSuccesses > 0
        ? totalSpecialTapRewardSum / totalSpecialTapSuccesses
        : 0;
      this.aiLearningStats.averageDeltaScorePerSpecialTapSuccess = totalSpecialTapSuccesses > 0
        ? this.aiLearningStats.specialTapDeltaScoreSum / totalSpecialTapSuccesses
        : 0;
      this.aiLearningStats.averageDeltaCoinsPerSpecialTapSuccess = totalSpecialTapSuccesses > 0
        ? this.aiLearningStats.specialTapDeltaCoinsSum / totalSpecialTapSuccesses
        : 0;
      this.aiLearningStats.averageDeltaClearedPerSpecialTapSuccess = totalSpecialTapSuccesses > 0
        ? this.aiLearningStats.specialTapDeltaClearedSum / totalSpecialTapSuccesses
        : 0;
      const exploitAdvantage = (this.aiLearningStats.averageExploitReward || 0) - (this.aiLearningStats.averageExploreReward || 0);
      const recentExploitAdvantages = Array.isArray(this.aiLearningStats.recentExploitAdvantages)
        ? this.aiLearningStats.recentExploitAdvantages.slice(-19)
        : [];
      recentExploitAdvantages.push(exploitAdvantage);
      this.aiLearningStats.recentExploitAdvantages = recentExploitAdvantages;
      this.aiLearningStats.movingAverageExploitAdvantage = recentExploitAdvantages.length > 0
        ? recentExploitAdvantages.reduce((sum, value) => sum + value, 0) / recentExploitAdvantages.length
        : 0;
      const qStateCount = Object.keys(this.aiQTable).length;
      const qActionCount = this.countAiQTableActions();
      const activeItemsSnapshot = this.normalizeAiActiveItemsSnapshot(this.activeItems);
      this.aiLearningStats.qStateCount = qStateCount;
      this.aiLearningStats.qActionCount = qActionCount;
      const recent = Array.isArray(this.aiLearningStats.recentEpisodes) ? this.aiLearningStats.recentEpisodes.slice(-9) : [];
      recent.push({
        episode: this.aiEpisodeCount,
        score: finalScore,
        coins: finalCoins,
        reward: terminalReward,
        episodeReward,
        epsilon: this.aiLearningStats.lastEpsilon || this.getAiLearningEpsilon(),
        exploreCount: this.aiLearningEpisodeSelectionCounts.explore || 0,
        exploitCount: this.aiLearningEpisodeSelectionCounts.exploit || 0,
        specialTapOpportunities: this.aiLearningEpisodeSpecialTapStats.opportunities || 0,
        specialTapUses: this.aiLearningEpisodeSpecialTapStats.uses || 0,
        specialTapSuccesses: this.aiLearningEpisodeSpecialTapStats.successes || 0,
        specialTapRewardSum: this.aiLearningEpisodeSpecialTapStats.rewardSum || 0,
        specialTapDeltaScoreSum: this.aiLearningEpisodeSpecialTapStats.deltaScoreSum || 0,
        specialTapDeltaCoinsSum: this.aiLearningEpisodeSpecialTapStats.deltaCoinsSum || 0,
        specialTapDeltaClearedSum: this.aiLearningEpisodeSpecialTapStats.deltaClearedSum || 0,
        qStates: qStateCount,
        qActions: qActionCount,
        actions: { ...this.aiLearningEpisodeActions },
        activeItemsSnapshot
      });
      const normalizedRecent = recent.map((entry) => ({
        ...entry,
        activeItemsSnapshot: this.normalizeAiActiveItemsSnapshot(entry.activeItemsSnapshot)
      }));
      this.aiLearningStats.recentEpisodes = normalizedRecent;
      let recentItemSplit = null;
      if (this.aiLearningDebug) {
        const withItems = normalizedRecent.filter((entry) => this.hasAnyActiveItem(entry.activeItemsSnapshot));
        const withoutItems = normalizedRecent.filter((entry) => !this.hasAnyActiveItem(entry.activeItemsSnapshot));
        const averageScoreWithItems = withItems.length
          ? Math.round(withItems.reduce((sum, entry) => sum + entry.score, 0) / withItems.length)
          : null;
        const averageScoreWithoutItems = withoutItems.length
          ? Math.round(withoutItems.reduce((sum, entry) => sum + entry.score, 0) / withoutItems.length)
          : null;
        const averageRewardWithItems = withItems.length
          ? Number((withItems.reduce((sum, entry) => sum + entry.reward, 0) / withItems.length).toFixed(3))
          : null;
        const averageRewardWithoutItems = withoutItems.length
          ? Number((withoutItems.reduce((sum, entry) => sum + entry.reward, 0) / withoutItems.length).toFixed(3))
          : null;
        recentItemSplit = {
          itemEpisodeCount: withItems.length,
          nonItemEpisodeCount: withoutItems.length,
          averageScoreWithItems,
          averageScoreWithoutItems,
          averageRewardWithItems,
          averageRewardWithoutItems
        };
      }
      this.saveAiLearningData();
      this.debugAiLearning("[AI LEARNING] episode", {
        episode: this.aiEpisodeCount,
        score: finalScore,
        coins: finalCoins,
        bestScore: this.aiLearningStats.bestScore,
        bestCoins: this.aiLearningStats.bestCoins,
        averageScore: Math.round(this.aiLearningStats.averageScore),
        averageCoins: Number(this.aiLearningStats.averageCoins.toFixed(2)),
        episodeReward: Number(episodeReward.toFixed(3)),
        totalReward: Number((this.aiLearningStats.totalReward || 0).toFixed(3)),
        averageReward: Number((this.aiLearningStats.averageReward || 0).toFixed(3)),
        selectionTotals: this.aiLearningStats.selectionTotals,
        episodeSelectionCounts: this.aiLearningEpisodeSelectionCounts,
        episodeSpecialTap: this.aiLearningEpisodeSpecialTapStats,
        totalSpecialTap: {
          opportunities: this.aiLearningStats.specialTapOpportunities || 0,
          uses: this.aiLearningStats.specialTapUses || 0,
          successes: this.aiLearningStats.specialTapSuccesses || 0
        },
        episodeActions: this.aiLearningEpisodeActions,
        totalActions: this.aiLearningStats.actionCounts,
        qStates: qStateCount,
        qActions: qActionCount,
        recentEpisodes: this.aiLearningStats.recentEpisodes,
        recentItemSplit
      });
      this.aiLearningEpisodeActions = this.createEmptyAiLearningActionCounts();
      this.aiLearningEpisodeSpecialTapStats = this.createEmptyAiLearningSpecialTapStats();
      this.aiLearningEpisodeSelectionCounts = { explore: 0, exploit: 0 };
      this.aiLearningEpisodeRewardStart = Number.isFinite(this.aiLearningStats.totalReward)
        ? this.aiLearningStats.totalReward
        : 0;
      this.scheduleAiLearningNextEpisode();
    }

    this.state = "result";
    const perfSampleCount = this.coronationElsaPerf && typeof document !== "undefined"
      ? Number(document.getElementById("coronationElsaPerfResults")?.dataset?.count || 0)
      : 0;
    const shouldRestartCoronationElsaPerf = !!(
      this.coronationElsaPerf && perfSampleCount < this.coronationElsaPerfTarget
    );
    const willAutoRestart = (
      (this.aiAutoPlay && !this.aiLearningMode) ||
      this.shouldAiLearningAutoRepeat() ||
      shouldRestartCoronationElsaPerf
    );
    if (!willAutoRestart) {
      this.itemSelection = this.blankItemSelection();
    }

    if (this.aiAutoPlay && !this.aiLearningMode) {
      this.clearAiLearningRestartTimer();
      this.aiLearningRestartTimer = setTimeout(() => {
        this.aiLearningRestartTimer = null;
        if (this.aiAutoPlay && !this.aiLearningMode && this.state === "result") {
          this.startGame();
        }
      }, 280);
    } else if (shouldRestartCoronationElsaPerf) {
      this.clearAiLearningRestartTimer();
      this.aiLearningRestartTimer = setTimeout(() => {
        this.aiLearningRestartTimer = null;
        if (this.coronationElsaPerf && this.state === "result") {
          this.startGame({ skipProgressSave: true });
          this.disableAiModesForStrongestMode();
          this.strongestModeEnabled = true;
        }
      }, 280);
    }
  }

  update(dt) {
    // PHOTON LOOM uses the same simulation cadence at every render quality.
    // Substeps interleave gravity and delayed hit selection, so a slow frame
    // cannot resolve a burst against a board that has skipped its refill.
    if (getLaserWeaveSession(this) && !this.photonSimulationStepping) {
      if (this.paused) { this.laserWeaveAudio?.stop(); return; }
      this.photonSimulationAccumulator = (this.photonSimulationAccumulator || 0) + Math.max(0, dt);
      this.photonSimulationStepping = true;
      try {
        while (this.photonSimulationAccumulator + 1e-9 >= LASER_WEAVE_TUNING.simulationStepSec) {
          this.photonSimulationAccumulator -= LASER_WEAVE_TUNING.simulationStepSec;
          this.update(LASER_WEAVE_TUNING.simulationStepSec);
        }
      } finally { this.photonSimulationStepping = false; }
      return;
    }
    // DOPA owns presentation time until the last flyer stops. Do not advance
    // clocks, background, pending clears, gravity, refills, AI or other effects.
    if (this.state === "playing" && this.dopaFlight) {
      if (!this.paused) {
        this.dopaFlight.update(dt);
        completeDopaFlight(this);
        this.refreshRenderBodies();
      }
      return;
    }
    if (this.dopaVisual && !this.paused) {
      this.dopaVisual.life -= dt;
      if (this.dopaVisual.life <= 0) this.dopaVisual = null;
    }
    const gameFeelEnabled = this.role === "player" && !this.aiLearningMode;
    if (this.gameFeel && this.gameFeel.enabled !== gameFeelEnabled) {
      this.gameFeel.enabled = gameFeelEnabled;
      this.gameFeel.reset({ skillReady: this.isSkillReadyForActivation() });
    }
    const evolutionFrame = getEvolution(this);
    this.elapsed += evolutionFrame ? 0 : dt;
    this.strongestModeCoronationElsaPlannerFrameRevision += 1;
    this.strongestModeCoronationElsaPlannerLastFrameCallCount = this.strongestModeCoronationElsaPlannerFrameCallCount;
    this.strongestModeCoronationElsaPlannerFrameCallCount = 0;
    this.displayedScore = lerp(this.displayedScore, this.score, clamp(dt * 8, 0, 1));
    this.updateEffects(dt);
    updateLaserWeaveVisuals(this, dt);
    this.gameFeel?.update(dt);
    if (this.skillButtonFeedback.timer > 0) {
      this.skillButtonFeedback.timer = Math.max(0, this.skillButtonFeedback.timer - dt);
      if (this.skillButtonFeedback.timer <= 0) {
        this.skillButtonFeedback.mode = "idle";
      }
    }
    if (this.state !== "playing") {
      return;
    }

    if (this.paused) {
      return;
    }

    // Coin collection is presentation time: it continues through skill timing
    // pauses, but respects the player's manual pause.
    this.updateCoinFlights?.(dt);
    if (
      this.timeUp &&
      !this.dragging &&
      !this.actionLock &&
      !this.pendingClear &&
      !isLaserWeaveFiring(this) &&
      !getLaserWeaveSession(this) &&
      !getPaperFold(this) &&
      (this.coinFlights?.length || 0) > 0
    ) {
      return;
    }

    updateEvolutionRaw(this, dt);
    const evolutionClockPaused = !!(getEvolution(this)?.data.event || getEvolution(this)?.data.queue.length);
    if (evolutionFrame && !evolutionClockPaused) this.elapsed += dt;
    if (this.fanCooldown > 0) {
      this.fanCooldown = Math.max(0, this.fanCooldown - (evolutionClockPaused ? 0 : dt));
    }
    this.fanPulse = Math.max(0, this.fanPulse - dt * 2.4);
    const gameplayPauseState = this.getCurrentGameplayPauseState();
    const gameplayDt = this.getCurrentGameplayDelta(dt, gameplayPauseState);
    this.skillRuntime.updateRaw(dt * 1000);
    this.strongestModeCoronationElsaGameplayDeltaTotalSec += Math.max(0, gameplayDt || 0);
    if (this.isCoingainInputLocked()) {
      this.cancelActiveInputForCoingainLock();
    }

    if (!this.timeUp) {
      this.timeRemaining -= gameplayDt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.timeUp = true;
        finishLaserWeaveAtTimeUp(this);
      }
    }

    if (this.tempLockTimer > 0) {
      this.tempLockTimer -= evolutionClockPaused ? 0 : dt;
      if (this.tempLockTimer <= 0) {
        this.tempLockTimer = 0;
        this.actionLock = false;
      }
    }

    if (this.pendingClear) {
      if (!this.clearPipeline.updateSequentialChainClear(this.pendingClear, dt)) {
        this.pendingClear.timer -= dt;
        if (this.pendingClear.timer <= 0) {
          this.finalizePendingClear(this.pendingClear);
        }
      }
    }
    this.updateDeferredSkillInput?.(dt);
    if (this.dopaFlight) return;

    this.updateCheatSpawnScheduler?.(gameplayDt);

    updateAutoChainClock(this);

    if (!gameplayPauseState.physicsPaused && !this.autoChainCapacity) {
      const positionsBeforePhysics = new Map(this.tsums.map((tsum) => [String(tsum.id), {
        x: Number(tsum.x) || 0,
        y: Number(tsum.y) || 0
      }]));
      this.strongestModeCoronationElsaTemporalPositions = positionsBeforePhysics;
      this.physicsAccumulator += dt / FIXED_STEP;
      let steps = 0;
      const physicsMeasure = this.chainTelemetry ? performance.now() : 0;
      while (this.physicsAccumulator >= 1 && steps < 5) {
        this.stepPhysicsFrame();
        this.strongestModeCoronationElsaPhysicsStepCount += 1;
        this.physicsAccumulator -= 1;
        steps += 1;
      }
      if (this.chainTelemetry && steps) this.chainTelemetry.sample("physicsMs", performance.now() - physicsMeasure);
      if (steps && this.manualDragPoint) this.updateHeldChainAfterPhysics(positionsBeforePhysics);
      for (const tsum of this.tsums) {
        tsum.update(dt);
      }
      for (const bomb of this.bombs) {
        bomb.update(dt);
      }
    } else {
      for (const tsum of this.tsums) {
        if (tsum.removing) {
          tsum.update(dt);
        }
      }
    }
    if (this.pendingClear) {
      this.clearPipeline.emitCoinFlightsForDisappearedTargets?.(this.pendingClear);
    }
    this.bombs = this.bombs.filter((bomb) => !bomb.dead);
    if (this.pendingClear) {
      this.clearPipeline.queueMyTsumSkillChargeFlights(this.pendingClear);
    }
    this.updateSkillChargeFlights((isLaserWeaveFiring(this) ? dt : gameplayDt) * 1000);
    updateLaserWeaveGameplay(this, dt);
    this.skillRuntime.update(gameplayDt * 1000);
    this.skillRuntime.resumeHeldFinalBattleHookInput?.();
    this.skillSystem.update(evolutionClockPaused ? gameplayDt : dt);
    this.gameFeel?.syncSkillReady(this.isSkillReadyForActivation());
    this.updateCheatAutoSkill?.();
    this.feverSystem.update(gameplayDt, isLaserWeaveFiring(this) ? dt : gameplayDt);
    this.comboSystem.update(gameplayDt);
    this.refreshRenderBodies();
    if (this.strongestModeEnabled) {
      this.updateStrongestMode(gameplayDt);
    }
    this.updateAiAutoPlay(gameplayDt);

    if (this.timeRemaining > 0) {
      this.timeUp = false;
    }

    if (this.timeUp && !evolutionLocked(this) && !this.dragging && !this.actionLock && !this.pendingClear && !this.deferredSkillInput) {
      this.finishRun();
    }
  }

  updateEffects(dt) {
    this.floatingTexts = this.floatingTexts.filter((text) => {
      text.life -= dt;
      const t = clamp(text.life / text.maxLife, 0, 1);
      text.alpha = t;
      text.y -= (text.particle ? 18 : 34) * dt;
      if (text.vx) {
        text.x += text.vx * dt;
      }
      if (text.vy) {
        text.y += text.vy * dt;
      }
      return text.life > 0;
    });

    this.shockwaves = this.shockwaves.filter((wave) => {
      wave.life -= dt;
      wave.radius += (wave.growth || 240) * dt;
      wave.alpha = clamp(wave.life / wave.maxLife, 0, 1);
      return wave.life > 0;
    });

    this.centerMessages = this.centerMessages.filter((msg) => {
      msg.life -= dt;
      const t = clamp(msg.life / msg.maxLife, 0, 1);
      msg.alpha = t;
      msg.scale = 1 + (1 - t) * 0.18 + Math.sin(this.elapsed * 12) * 0.03;
      msg.y -= 10 * dt;
      return msg.life > 0;
    });
  }

  getSkillGaugeCenter() {
    return {
      x: SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5,
      y: SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h * 0.5
    };
  }

  getFeverGaugeCenter() {
    return {
      x: WIDTH * 0.5,
      y: 648
    };
  }

  enqueueSkillChargeFlight(startX, startY, tsumType, chargeMultiplier = 1, judyNickGaugePayload = null) {
    // TDK permits zero recovery; legacy flight application treats zero as one.
    if (chargeMultiplier === 0 && tsumDefinitions.some(d => d.id === tsumType?.id)) return;
    const destination = judyNickGaugePayload ? "skill" : (this.skillSystem.ready ? "fever" : "skill");
    const target = destination === "skill" ? this.getSkillGaugeCenter() : this.getFeverGaugeCenter();
    this.skillChargeFlights.push({
      startX,
      startY,
      targetX: target.x,
      targetY: target.y,
      elapsedMs: 0,
      duration: 700,
      destination,
      tsumType,
      chargeMultiplier,
      judyNickGaugePayload,
      applied: false
    });
  }

  updateSkillChargeFlights(dtMs = 0) {
    if (!this.skillChargeFlights.length) {
      return;
    }
    this.skillChargeFlights = this.skillChargeFlights.filter((flight) => {
      flight.elapsedMs = Math.max(0, (flight.elapsedMs || 0) + Math.max(0, dtMs || 0));
      const progress = clamp(flight.elapsedMs / flight.duration, 0, 1);
      if (progress >= 1 && !flight.applied) {
        if (flight.destination === "skill" && !this.skillSystem.ready) {
          this.skillSystem.addCharge(flight.chargeMultiplier || 1);
        }
        if (flight.judyNickGaugePayload && this.judyNickGaugeManager) {
          const payload = flight.judyNickGaugePayload;
          this.judyNickGaugeManager.onClear(
            payload.typeId,
            1,
            payload.chargeMultiplier,
            payload.context
          );
        }
        flight.applied = true;
      }
      return progress < 1;
    });
  }

  enqueueCoinFlights(startX, startY, count = 0) {
    const coinCount = Math.max(0, Math.floor(Number(count) || 0));
    const effectLimit = Math.max(
      0,
      Math.floor(Number(this.getRenderQualityProfile()?.maxCoinFlightEffectsPerTsum) || 0)
    );
    const effectCount = Math.min(coinCount, effectLimit);
    // Coin rewards have already been calculated in ClearPipeline.  Omitted
    // flights are presentation-only, so reflect them in the HUD immediately.
    this.displayedCoinBonus += coinCount - effectCount;
    const radius = this.getConfiguredTsumRadius() * COIN_FLIGHT_DIAMETER_RATIO;
    for (let index = 0; index < effectCount; index += 1) {
      this.coinFlights.push(createCoinFlight({
        startX,
        startY,
        targetX: COIN_HUD_ICON_CENTER.x,
        targetY: COIN_HUD_ICON_CENTER.y,
        radius,
        rng: this.random
      }));
    }
  }

  updateCoinFlights(dtSec = 0) {
    if (!this.coinFlights.length) {
      return;
    }
    this.coinFlights = this.coinFlights.filter((flight) => {
      const sample = advanceCoinFlight(flight, dtSec);
      if (sample.arrived && !flight.applied) {
        flight.applied = true;
        this.displayedCoinBonus += 1;
      }
      return !sample.arrived;
    });
  }

  getDisplayedRunCoins() {
    return Math.max(0, Math.round(Number(this.displayedCoinBonus) || 0));
  }
}

// --- GAME CLASS PART 1 LOADED ---

function nearestTsums(game, pos, limit, filterFn = () => true) {
  return game.tsums
    .filter((tsum) => !tsum.dead && !tsum.removing && game.isTsumInPlayArea(tsum) && filterFn(tsum))
    .sort((a, b) => distance(a.x, a.y, pos.x, pos.y) - distance(b.x, b.y, pos.x, pos.y))
    .slice(0, limit);
}

function countTypes(game, predicate = () => true) {
  const counts = new Map();
  for (const tsum of game.tsums) {
    if (tsum.dead || tsum.removing || !game.isTsumInPlayArea(tsum) || !predicate(tsum)) {
      continue;
    }
    const typeId = game.boardState.getResolvedType(tsum).id;
    counts.set(typeId, (counts.get(typeId) || 0) + 1);
  }
  return counts;
}

const SkillRegistry = {};

const skillValue = (skillId, key, level) => {
  const table = SKILL_TABLES[skillId];
  if (!table || !table[key]) {
    return 0;
  }
  return table[key][clamp(level, 1, 6) - 1];
};

function getLiveTsums(game, predicate = () => true) {
  return game.tsums.filter((tsum) => !tsum.dead && !tsum.removing && game.isTsumInPlayArea(tsum) && predicate(tsum));
}

function buildCoronationElsaFreezeLayerHistogram(board, nodes = null) {
  const histogram = {};
  const targetNodes = Array.isArray(nodes) ? nodes : board.getFrozenNodesByKind("coronationElsa");
  for (const node of targetNodes) {
    const layerCount = board.getFrozenEntriesByKind(node, "coronationElsa").length;
    if (layerCount > 0) {
      histogram[layerCount] = (histogram[layerCount] || 0) + 1;
    }
  }
  return histogram;
}

function pickRandomNodes(nodes, count) {
  const pool = nodes.slice();
  const picked = [];
  while (pool.length && picked.length < count) {
    const index = randInt(0, pool.length - 1);
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

function nearestNode(game, pos, predicate = () => true) {
  let candidate = null;
  let best = Infinity;
  for (const tsum of game.tsums) {
    if (tsum.dead || tsum.removing || !game.isTsumInPlayArea(tsum) || !predicate(tsum)) {
      continue;
    }
    const d = distance(pos.x, pos.y, tsum.x, tsum.y);
    if (d < best) {
      best = d;
      candidate = tsum;
    }
  }
  return candidate;
}

function collectNodesNearCenters(game, centers, radius, predicate = () => true) {
  const seen = new Set();
  const result = [];
  for (const tsum of game.tsums) {
    if (tsum.dead || tsum.removing || !predicate(tsum)) {
      continue;
    }
    for (const center of centers) {
      if (distance(center.x, center.y, tsum.x, tsum.y) <= radius) {
        if (!seen.has(tsum.id)) {
          seen.add(tsum.id);
          result.push(tsum);
        }
        break;
      }
    }
  }
  return result;
}

function pickMostCommonType(game, excludedTypeId = null) {
  const counts = countTypes(game, (tsum) => {
    const typeId = game.boardState.getResolvedType(tsum).id;
    return !excludedTypeId || typeId !== excludedTypeId;
  });
  const entries = Array.from(counts.entries())
    .map(([typeId, count]) => ({
      type: TSUM_TYPES.find((entry) => entry.id === typeId),
      count
    }))
    .filter((entry) => entry.type);
  entries.sort((a, b) => b.count - a.count);
  return entries.length ? entries[0].type : null;
}

function pickRandomBoardSubType(game) {
  const candidates = game.getBoardTypes()
    .filter((type) => type && type.id !== game.myTsum.id);
  if (!candidates.length) {
    return null;
  }
  const random = typeof game.random === "function" ? game.random : Math.random;
  return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))];
}

function computeCoronationElsaFreezePreview(game, chain, level, plannerSnapshot = null) {
  if (!game || !Array.isArray(chain) || chain.length < 1) {
    return {
      radius: 0,
      lineRadius: 0,
      priorFrozen: [],
      priorFrozenIds: new Set(),
      lineTargets: [],
      surroundTargets: [],
      targets: [],
      freezeCounts: new Map()
    };
  }
  const snapshot = plannerSnapshot || buildCoronationElsaPlannerSnapshot(game, level);
  const liveById = new Map(game.tsums.map((tsum) => [String(tsum.id), tsum]));
  const chainIndices = chain.map((tsum) => getCoronationElsaPlannerNodeIndex(snapshot, tsum.id));
  if (chainIndices.some((index) => index < 0)) {
    return {
      radius: snapshot.freezeRadius,
      lineRadius: snapshot.lineRadius,
      priorFrozen: [],
      priorFrozenIds: new Set(),
      lineTargets: [],
      surroundTargets: [],
      targets: [],
      freezeCounts: new Map()
    };
  }
  const simulation = simulateCoronationElsaFreeze(snapshot, snapshot.initialState, chainIndices);
  const mapIndicesToLiveTsums = (indices) => indices
    .map((index) => liveById.get(String(snapshot.nodes[index].id)))
    .filter(Boolean);
  const lineTargets = mapIndicesToLiveTsums(simulation.lineTargetIndices);
  const priorFrozen = mapIndicesToLiveTsums(simulation.priorFrozenIndices);
  const priorFrozenIds = new Set(priorFrozen.map((tsum) => tsum.id));
  const surroundTargets = mapIndicesToLiveTsums(simulation.surroundTargetIndices);
  const targets = mapIndicesToLiveTsums(simulation.targetIndices);
  const freezeCounts = new Map();
  for (let index = 0; index < simulation.reasonCounts.length; index += 1) {
    const count = simulation.reasonCounts[index];
    if (count > 0) {
      freezeCounts.set(snapshot.nodes[index].id, count);
    }
  }
  return {
    radius: snapshot.freezeRadius,
    lineRadius: snapshot.lineRadius,
    priorFrozen,
    priorFrozenIds,
    lineTargets,
    surroundTargets,
    targets,
    freezeCounts,
    simulation,
    plannerSnapshot: snapshot
  };
}

function freezeAroundChain(ctx, session, chain, radius, freezeKind, persist = true, extraSpec = {}) {
  const combined = new Map();
  chain.forEach((tsum) => combined.set(tsum.id, tsum));
  collectNodesNearCenters(ctx.game, chain, radius).forEach((tsum) => combined.set(tsum.id, tsum));
  const targets = Array.from(combined.values());
  if (!targets.length) {
    return [];
  }
  ctx.applyFreeze(targets.map((tsum) => tsum.id), {
    sessionId: session.id,
    groupId: ctx.board.nextGroupId(freezeKind),
    freezeKind,
    persist,
    ...extraSpec
  });
  return targets;
}

function isJamilHighScoreNode(board, node) {
  const entry = board.getSpecialChainEntry(node);
  return !!(entry && entry.kind === "jamilHighScore");
}

function createMoanaSpecialBomb(game, x, y, level) {
  const bomb = new Bomb(game, "moanaSpecial", x, y, rand(-1.2, 1.2), rand(0.3, 1.2));
  bomb.effectRadius = BOMB_BLAST_RADIUS * skillValue("guidingMoana", "specialBombRadiusMultiplier", level);
  bomb.correctionType = skillValue("guidingMoana", "specialBombCoinCorrectionType", level);
  game.applyCoingainMiniScaleToBody?.(bomb);
  return bomb;
}

function attachSequentialSplashGroups(request, primaryTargets, splashGroups, game, sourceLabel = "unknown") {
  if (!Array.isArray(primaryTargets) || !primaryTargets.length || !Array.isArray(splashGroups) || !splashGroups.length) {
    return;
  }
  request.sequentialPrimaryTargets = primaryTargets;
  request.sequentialSplashGroups = splashGroups;
  if (game?.sequentialSplashClearDebug) {
    const primaryIdSet = new Set(primaryTargets.map((tsum) => tsum.id));
    const triggerInPrimary = splashGroups.every((group) => primaryIdSet.has(group.triggerId));
    console.log("[SEQUENTIAL SPLASH DEBUG] onAugmentClear", {
      source: sourceLabel,
      primaryCount: primaryTargets.length,
      targetsCount: request.targets.length,
      groupCount: splashGroups.length,
      groupSizes: splashGroups.map((group) => group.targets.length),
      triggerInPrimary
    });
  }
}

// --- skill handlers ---
export const coronationElsaSkillHandler = {
  id: "coronationElsa",
  tables: SKILL_TABLES.coronationElsa,
  onActivate(ctx) {
    ctx.game.pushCenterMessage("FREEZE!", "#dff5ff", 0.95);
    ctx.game.strongestModeCoronationElsaAfterChainTimer = 0;
    ctx.game.strongestModeCoronationElsaNoTraceDurationSec = 0;
    ctx.game.strongestModeCoronationElsaWaitRecentSpawnSettle = false;
    ctx.game.strongestModeCoronationElsaWaitStartElapsed = null;
    ctx.game.strongestModeCoronationElsaPendingExtraFreezeTap = false;
    ctx.game.strongestModeCoronationElsaSuppressRelaxedFallback = false;
    ctx.game.strongestModeCoronationElsaSuppressSpecialTapFrames = 0;
    ctx.game.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
    ctx.game.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
    ctx.game.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
    ctx.game.strongestModeCoronationElsaLastChainStartElapsed = null;
    ctx.game.strongestModeCoronationElsaAnchorSide = null;
    ctx.game.strongestModeCoronationElsaPlannerProfileKey = null;
    ctx.game.strongestModeCoronationElsaPendingTapPrediction = null;
    ctx.game.strongestModeCoronationElsaInflowWaitStartedAt = null;
    ctx.game.strongestModeCoronationElsaInflowWaitReason = null;
    ctx.game.resetStrongestModeCoronationElsaSettleOpportunityState();
    ctx.game.resetStrongestModeCoronationElsaIceTapReadiness();
    ctx.game.beginStrongestModeCoronationElsaSettleWave({ force: true });
    ctx.game.resetStrongestModeCoronationElsaTracePlan();
    const session = ctx.createSession({
      remainingMs: skillValue("coronationElsa", "durationSec", ctx.level) * 1000,
      cleanupOnEnd: false,
      data: {}
    });
    ctx.game.beginStrongestModeCoronationElsaSkillSummary(session.id);
    return session;
  },
  onChainCommit(ctx, session, chain) {
    const end = chain[chain.length - 1];
    const preview = computeCoronationElsaFreezePreview(ctx.game, chain, ctx.level);
    const targets = preview.targets;
    if (!targets.length) {
      return false;
    }
    const multiReasonOverlapCount = Array.from(preview.freezeCounts.values())
      .filter((count) => count > 1)
      .length;
    const newFrozenCount = targets.filter((tsum) => !preview.priorFrozenIds.has(tsum.id)).length;
    const freezeIds = targets.map((tsum) => tsum.id);
    ctx.applyFreeze(freezeIds, {
      sessionId: session.id,
      groupId: ctx.board.nextGroupId("coronationElsa"),
      freezeKind: "coronationElsa",
      persist: true,
      clearWeight: 1,
      correctionType: skillValue("coronationElsa", "coinCorrectionType", ctx.level),
      chargeMultiplier: skillValue("coronationElsa", "chargeMultiplier", ctx.level)
    });
    ctx.game.recordStrongestModeCoronationElsaChainCommit(
      session.id,
      chain.length,
      targets.length,
      newFrozenCount,
      ctx.board.getFrozenNodesByKind("coronationElsa").length
    );
    ctx.game.recordStrongestModeCoronationElsaTracePlanChain(chain);
    if (ctx.game.coronationElsaDebug) {
      console.log("[CORONATION ELSA DEBUG] chain freeze", {
        boardAliveCount: getLiveTsums(ctx.game).length,
        chainCount: chain.length,
        chainFreezeCount: chain.length,
        lineFreezeCount: preview.lineTargets.length,
        surroundFreezeCount: preview.surroundTargets.length,
        duplicatedInSameChainCount: multiReasonOverlapCount,
        newFrozenCount,
        totalFrozenCount: ctx.board.getFrozenNodesByKind("coronationElsa").length,
        freezeLayerHistogram: buildCoronationElsaFreezeLayerHistogram(ctx.board)
      });
    }
    ctx.game.createShockwave(end.x, end.y, "rgba(185,235,255,0.45)", 4, 12, 0.22, 110);
    return true;
  },
  onEnd(ctx) {
    ctx?.game?.emitStrongestModeCoronationElsaSkillSummary("skillEnd");
    if (ctx?.game) {
      ctx.game.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
      ctx.game.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
      ctx.game.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
      ctx.game.strongestModeCoronationElsaNoTraceDurationSec = 0;
      ctx.game.strongestModeCoronationElsaPlannerProfileKey = null;
      ctx.game.strongestModeCoronationElsaPendingTapPrediction = null;
      ctx.game.strongestModeCoronationElsaInflowWaitStartedAt = null;
      ctx.game.strongestModeCoronationElsaInflowWaitReason = null;
      ctx.game.resetStrongestModeCoronationElsaSettleOpportunityState();
      ctx.game.resetStrongestModeCoronationElsaIceTapReadiness();
    }
    ctx?.game?.resetStrongestModeCoronationElsaTracePlan();
  },
  cleanupBySession() {
  }
};

SkillRegistry.coronationElsa = coronationElsaSkillHandler;

SkillRegistry.captainLightyear = {
  id: "captainLightyear",
  tables: SKILL_TABLES.captainLightyear,
  onActivate(ctx) {
    ctx.game.pushCenterMessage("BLAST!", "#fff1ab", 0.9);
    return ctx.createSession({
      remainingMs: skillValue("captainLightyear", "inactivitySec", ctx.level) * 1000,
      cleanupOnEnd: false,
      data: {
        remainingShots: skillValue("captainLightyear", "tapCount", ctx.level)
      }
    });
  },
  onTap(ctx, session, pos) {
    if (session.data.remainingShots <= 0 || ctx.game.actionLock) {
      return false;
    }
    const radius = skillValue("captainLightyear", "eraseRadius", ctx.level);
    const targets = getLiveTsums(ctx.game, (tsum) => distance(tsum.x, tsum.y, pos.x, pos.y) <= radius);
    session.data.remainingShots -= 1;
    const isFinalShot = session.data.remainingShots <= 0;
    const skillTimingEnabled = ctx.game.skillVisualsEnabled !== false;
    ctx.game.createShockwave(pos.x, pos.y, "rgba(255,230,140,0.7)", 5, 16, 0.28, 180);
    if (targets.length) {
      ctx.clear.beginClear({
        source: "skill",
        targets,
        x: pos.x,
        y: pos.y,
        allowBomb: false,
        ...(isFinalShot ? {
          timer: skillTimingEnabled ? SKILL_TIMING_TABLE.captainLightyear.finalClear.durationMs / 1000 : 0,
          pauseClock: skillTimingEnabled && SKILL_TIMING_TABLE.captainLightyear.finalClear.pauseClock,
          pausePhysics: skillTimingEnabled && SKILL_TIMING_TABLE.captainLightyear.finalClear.pausePhysics,
          visual: {
            skillId: "captainLightyear",
            kind: "finalClear",
            durationMs: SKILL_TIMING_TABLE.captainLightyear.finalClear.durationMs,
            sequenceId: ctx.runtime?.createVisualSequenceId?.() || 0,
            centers: [{ x: pos.x, y: pos.y }],
            targetIds: targets.map((target) => target.id)
          }
        } : {}),
        correctionType: skillValue("captainLightyear", "coinCorrectionType", ctx.level),
        scoreMultiplier: skillValue("captainLightyear", "scoreMultiplier", ctx.level),
        chargeMultiplier: skillValue("captainLightyear", "chargeMultiplier", ctx.level)
      });
    } else {
      ctx.game.addFloatingText(pos.x, pos.y - 18, "MISS", "#ffffff", 18, 0.45);
      if (isFinalShot) {
        ctx.runtime.startTimingPause(SKILL_TIMING_TABLE.captainLightyear.finalClear, {
          kind: "finalClear",
          skillId: "captainLightyear",
          centers: [{ x: pos.x, y: pos.y }]
        });
      }
    }
    if (isFinalShot) {
      ctx.runtime.endSession(session, "manual");
    }
    return true;
  },
  onEnd() {
  },
  cleanupBySession() {
  }
};

// finalize: expose SkillRegistry and export Game
Game.SkillRegistry = SkillRegistry;
export { ClearPipeline, Game, InputRouter, SkillRuntimeManager };
// --- ensure namine skill exists and is selectable ---
SkillRegistry.namine = {
  id: "namine",
  tables: SKILL_TABLES.namine,
  onActivate(ctx) {
    const duration = skillValue("namine", "durationSec", ctx.level) || 4.0;
    const sourceType = pickRandomBoardSubType(ctx.game);
    ctx.game.pushCenterMessage("NAMINE!", "#ffd2ff", 0.92);
    ctx.game.namineSkillTimer = duration;
    const session = ctx.createSession({
      remainingMs: duration * 1000,
      cleanupOnEnd: false,
      data: {
        sourceTypeId: sourceType?.id || null
      }
    });
    if (sourceType) {
      const targets = getLiveTsums(ctx.game, (tsum) => ctx.board.getResolvedType(tsum).id === sourceType.id);
      if (targets.length) {
        ctx.transformNodes(targets.map((tsum) => tsum.id), {
          sessionId: session.id,
          toTypeId: "namineSora",
          kind: "namineSora"
        });
      }
    }
    return session;
  },
  onTick(ctx, session) {
    ctx.game.namineSkillTimer = Math.max(0, session.remainingMs / 1000);
  },
  onSpawn(ctx, session, node) {
    if (session.data.sourceTypeId && ctx.board.getResolvedType(node).id === session.data.sourceTypeId) {
      ctx.transformNodes([node.id], {
        sessionId: session.id,
        toTypeId: "namineSora",
        kind: "namineSora"
      });
    }
    return null;
  },
  onAugmentClear(ctx, session, request) {
    if (request.source !== "chain") {
      return request;
    }
    const primaryTargets = Array.isArray(request.sequentialPrimaryTargets) && request.sequentialPrimaryTargets.length
      ? request.sequentialPrimaryTargets.slice()
      : request.targets.slice();
    const familyNodes = request.targets.filter((tsum) => {
      const typeId = ctx.board.getResolvedType(tsum).id;
      return typeId === "namine" || typeId === "namineSora";
    });
    if (!familyNodes.length) {
      return request;
    }
    const seen = new Set(request.targets.map((tsum) => tsum.id));
    const splashGroups = [];
    for (const source of familyNodes) {
      const expanded = collectNodesNearCenters(
        ctx.game,
        [source],
        skillValue("namine", "splashRadius", ctx.level),
        (tsum) => !seen.has(tsum.id)
      );
      const groupTargets = [];
      for (const target of expanded) {
        seen.add(target.id);
        request.targets.push(target);
        groupTargets.push(target);
      }
      if (groupTargets.length) {
        splashGroups.push({ triggerId: source.id, targets: groupTargets });
      }
    }
    attachSequentialSplashGroups(request, primaryTargets, splashGroups, ctx.game, "namine");
    request.correctionType = skillValue("namine", "coinCorrectionType", ctx.level);
    request.chargeMultiplier = skillValue("namine", "chargeMultiplier", ctx.level);
    return request;
  },
  onEnd(ctx, session) {
    ctx.game.namineSkillTimer = 0;
    if (ctx.game.dragging && ctx.game.chainRule?.mode === "namine") {
      ctx.game.postChainCleanupSessionIds.push(session.id);
      return;
    }
    ctx.clearBySource(session.id);
  },
  cleanupBySession() {}
};

 

SkillRegistry.gaston = {
  id: "gaston",
  tables: SKILL_TABLES.gaston,
  onActivate(ctx) {
    const session = ctx.createSession({
      remainingMs: skillValue("gaston", "loopSec", ctx.level) * 1000,
      cleanupOnEnd: false,
      data: {
        spawnHandleId: null,
        loopActive: false
      }
    });
    const targets = getLiveTsums(ctx.game, (tsum) => Math.abs(tsum.y - FIELD_CENTER_Y) <= skillValue("gaston", "initialLineHalfHeight", ctx.level));
    const activateLoop = () => {
      if (session.data.loopActive) {
        return;
      }
      const handle = ctx.setSpawnModifier({
        sessionId: session.id,
        mode: "gastonLoop",
        myTypeId: ctx.game.myTsum.id,
        targetPopulation: TARGET_TSUM_COUNT,
        rate: skillValue("gaston", "myTsumSpawnRate", ctx.level)
      });
      session.data.spawnHandleId = handle.id;
      session.data.loopActive = true;
      ctx.game.pushCenterMessage("GASTON!", "#ffe6d7", 0.9);
    };
    if (targets.length) {
      const skillTimingEnabled = ctx.game.skillVisualsEnabled !== false;
      ctx.clear.beginClear({
        source: "skill",
        targets,
        x: WIDTH * 0.5,
        y: FIELD_CENTER_Y,
        allowBomb: false,
        timer: skillTimingEnabled ? undefined : 0,
        pauseClock: skillTimingEnabled && SKILL_TIMING_TABLE.gaston.initialClear.pauseClock,
        pausePhysics: skillTimingEnabled,
        visual: {
          skillId: "gaston",
          kind: "initialClear",
          sequenceId: ctx.runtime?.createVisualSequenceId?.() || 0,
          centers: [{ x: WIDTH * 0.5, y: FIELD_CENTER_Y }],
          targetIds: targets.map((target) => target.id)
        },
        correctionType: skillValue("gaston", "coinCorrectionType", ctx.level),
        onFinalize: activateLoop
      });
    } else {
      activateLoop();
    }
    return session;
  },
  onEnd(ctx, session) {
    session.data.loopActive = false;
    if (session.data.spawnHandleId) {
      ctx.removeSpawnModifier(session.data.spawnHandleId);
    }
  },
  cleanupBySession() {
  }
};

SkillRegistry.guidingMoana = {
  id: "guidingMoana",
  tables: SKILL_TABLES.guidingMoana,
  onActivate(ctx) {
    const session = ctx.createSession({
      remainingMs: skillValue("guidingMoana", "durationSec", ctx.level) * 1000,
      cleanupOnEnd: false,
      data: {
        blockedTypeId: null,
        spawnHandleId: null
      }
    });
    const removedType = pickMostCommonType(ctx.game, ctx.game.myTsum.id);
    const spawnCenterBomb = () => {
      const bomb = createMoanaSpecialBomb(ctx.game, WIDTH * 0.5, FIELD_CENTER_Y, ctx.level);
      bomb.vx = 0;
      bomb.vy = 0;
      ctx.game.bombs.push(bomb);
      ctx.game.addFloatingText(WIDTH * 0.5, FIELD_TOP + 42, "SPECIAL BOMB", "#8de7ff", 14, 0.55);
    };
    if (removedType) {
      session.data.blockedTypeId = removedType.id;
      if (skillValue("guidingMoana", "removedTypeSpawnBlock", ctx.level)) {
        const handle = ctx.setSpawnModifier({
          sessionId: session.id,
          blockedTypeId: removedType.id
        });
        session.data.spawnHandleId = handle.id;
      }
      const targets = getLiveTsums(ctx.game, (tsum) => ctx.board.getResolvedType(tsum).id === removedType.id);
      if (targets.length) {
        const skillTimingEnabled = ctx.game.skillVisualsEnabled !== false;
        ctx.clear.beginClear({
          source: "skill",
          targets,
          x: WIDTH * 0.5,
          y: FIELD_TOP + 72,
          allowBomb: false,
          timer: skillTimingEnabled ? SKILL_TIMING_TABLE.guidingMoana.initialClear.durationMs / 1000 : 0,
          pauseClock: skillTimingEnabled && SKILL_TIMING_TABLE.guidingMoana.initialClear.pauseClock,
          pausePhysics: skillTimingEnabled && SKILL_TIMING_TABLE.guidingMoana.initialClear.pausePhysics,
          visual: {
            skillId: "guidingMoana",
            kind: "initialClear",
            durationMs: SKILL_TIMING_TABLE.guidingMoana.initialClear.durationMs,
            sequenceId: ctx.runtime?.createVisualSequenceId?.() || 0,
            centers: [{ x: WIDTH * 0.5, y: FIELD_CENTER_Y }],
            targetIds: targets.map((target) => target.id)
          },
          onFinalize: spawnCenterBomb
        });
      } else {
        ctx.runtime.startTimingPause(SKILL_TIMING_TABLE.guidingMoana.initialClear, {
          kind: "initialClear",
          skillId: "guidingMoana",
          onComplete: spawnCenterBomb
        });
      }
    } else {
      ctx.runtime.startTimingPause(SKILL_TIMING_TABLE.guidingMoana.initialClear, {
        kind: "initialClear",
        skillId: "guidingMoana",
        onComplete: spawnCenterBomb
      });
    }
    ctx.game.pushCenterMessage("MOANA!", "#bdf5ff", 0.9);
    return session;
  },
  onSpawn(ctx, session) {
    if (Math.random() < skillValue("guidingMoana", "specialBombSpawnChance", ctx.level)) {
      return {
        replaceWithBombType: "moanaSpecial",
        effectRadius: BOMB_BLAST_RADIUS * skillValue("guidingMoana", "specialBombRadiusMultiplier", ctx.level),
        correctionType: skillValue("guidingMoana", "specialBombCoinCorrectionType", ctx.level)
      };
    }
    return null;
  },
  onEnd(ctx, session) {
    if (session.data.spawnHandleId) {
      ctx.removeSpawnModifier(session.data.spawnHandleId);
    }
  },
  cleanupBySession() {
  }
};

SkillRegistry.perfumeAlice = {
  id: "perfumeAlice",
  tables: SKILL_TABLES.perfumeAlice,
  onActivate(ctx) {
    const session = ctx.createSession({
      remainingMs: skillValue("perfumeAlice", "durationSec", ctx.level) * 1000,
      cleanupOnEnd: false,
      data: {}
    });
    ctx.setScaleModifier({
      sessionId: session.id,
      typeId: ctx.game.myTsum.id,
      scale: skillValue("perfumeAlice", "aliceScale", ctx.level),
      radiusScale: skillValue("perfumeAlice", "aliceHitRadiusScale", ctx.level)
    });
    ctx.game.pushCenterMessage("MINI!", "#ffe4ef", 0.88);
    return session;
  },
  onAugmentClear(ctx, session, request) {
    if (request.source !== "chain") {
      return request;
    }
    request.chargeMultiplier = skillValue("perfumeAlice", "chargeMultiplier", ctx.level);
    const primaryTargets = Array.isArray(request.sequentialPrimaryTargets) && request.sequentialPrimaryTargets.length
      ? request.sequentialPrimaryTargets.slice()
      : request.targets.slice();
    const clearedIds = new Set(request.targets.map((target) => target.id));
    const clearedNeighbors = request.targets.filter(
      (target) => ctx.board.getResolvedType(target).id !== ctx.game.myTsum.id
    );
    if (!clearedNeighbors.length) {
      return request;
    }
    const adjacentAlices = ctx.game.tsums.filter((tsum) => {
      if (
        tsum.dead ||
        tsum.removing ||
        tsum.clearOccupying ||
        !ctx.game.isTsumInPlayArea(tsum) ||
        clearedIds.has(tsum.id) ||
        ctx.board.getResolvedType(tsum).id !== ctx.game.myTsum.id
      ) {
        return false;
      }
      return clearedNeighbors.some((neighbor) => (
        distance(neighbor.x, neighbor.y, tsum.x, tsum.y) <=
        ctx.game.getBodyRadius(neighbor) + ctx.game.getBodyRadius(tsum) + CHAIN_CONNECT_MARGIN
      ));
    });
    if (!adjacentAlices.length) {
      return request;
    }
    const splashGroupsByTrigger = new Map();
    for (const alice of adjacentAlices) {
      const trigger = clearedNeighbors.find((neighbor) => (
        distance(neighbor.x, neighbor.y, alice.x, alice.y) <=
        ctx.game.getBodyRadius(neighbor) + ctx.game.getBodyRadius(alice) + CHAIN_CONNECT_MARGIN
      ));
      if (trigger) {
        const group = splashGroupsByTrigger.get(trigger.id) || { triggerId: trigger.id, targets: [] };
        group.targets.push(alice);
        splashGroupsByTrigger.set(trigger.id, group);
      }
    }
    request.targets = request.targets.concat(adjacentAlices);
    attachSequentialSplashGroups(request, primaryTargets, Array.from(splashGroupsByTrigger.values()), ctx.game, "perfumeAlice");
    request.skillBonus = (request.skillBonus || 0) + adjacentAlices.length * 40;
    request.correctionType = skillValue("perfumeAlice", "coinCorrectionType", ctx.level);
    return request;
  },
  onEnd(ctx, session) {
    ctx.clearScaleBySource(session.id);
  },
  cleanupBySession() {
  }
};

SkillRegistry.jamilViper = {
  id: "jamilViper",
  tables: SKILL_TABLES.jamilViper,
  onActivate(ctx) {
    const session = ctx.createSession({
      remainingMs: skillValue("jamilViper", "durationSec", ctx.level) * 1000,
      cleanupOnEnd: false,
      data: {}
    });
    const ids = getLiveTsums(ctx.game, (tsum) => ctx.board.getResolvedType(tsum).id === ctx.game.myTsum.id)
      .map((tsum) => tsum.id);
    ctx.addSpecialChainNodes(ids, {
      sessionId: session.id,
      kind: "jamilHighScore",
      scoreMultiplier: skillValue("jamilViper", "scoreMultiplier", ctx.level),
      chargeMultiplier: skillValue("jamilViper", "chargeMultiplier", ctx.level),
      correctionType: skillValue("jamilViper", "coinCorrectionType", ctx.level),
      splashRadius: skillValue("jamilViper", "splashRadius", ctx.level)
    });
    ctx.game.pushCenterMessage("JAMIL!", "#f0dbff", 0.92);
    return session;
  },
  onSpawn(ctx, session, node) {
    if (ctx.board.getResolvedType(node).id !== ctx.game.myTsum.id) {
      return null;
    }
    ctx.addSpecialChainNodes([node.id], {
      sessionId: session.id,
      kind: "jamilHighScore",
      scoreMultiplier: skillValue("jamilViper", "scoreMultiplier", ctx.level),
      chargeMultiplier: skillValue("jamilViper", "chargeMultiplier", ctx.level),
      correctionType: skillValue("jamilViper", "coinCorrectionType", ctx.level),
      splashRadius: skillValue("jamilViper", "splashRadius", ctx.level)
    });
    return null;
  },
  onAugmentClear(ctx, session, request) {
    if (request.source !== "chain") {
      return request;
    }
    const primaryTargets = Array.isArray(request.sequentialPrimaryTargets) && request.sequentialPrimaryTargets.length
      ? request.sequentialPrimaryTargets.slice()
      : request.targets.slice();
    const specials = request.targets
      .map((tsum) => ({ tsum, entry: ctx.board.getSpecialChainEntry(tsum) }))
      .filter(({ entry }) => entry && entry.kind === "jamilHighScore" && entry.sessionId === session.id);
    if (!specials.length) {
      return request;
    }
    const seen = new Set(request.targets.map((tsum) => tsum.id));
    let maxScoreMultiplier = 1;
    let chargeMultiplier = 1;
    let correctionType = null;
    const sequentialSplashGroups = [];
    for (const { tsum, entry } of specials) {
      const expanded = collectNodesNearCenters(
        ctx.game,
        [tsum],
        entry.splashRadius,
        (candidate) => !seen.has(candidate.id)
      );
      const groupTargets = [];
      for (const target of expanded) {
        seen.add(target.id);
        request.targets.push(target);
        groupTargets.push(target);
      }
      if (groupTargets.length) {
        sequentialSplashGroups.push({ triggerId: tsum.id, targets: groupTargets });
      }
      maxScoreMultiplier = Math.max(maxScoreMultiplier, entry.scoreMultiplier);
      chargeMultiplier = Math.min(chargeMultiplier, entry.chargeMultiplier ?? 1);
      correctionType = correctionType || entry.correctionType;
    }
    attachSequentialSplashGroups(request, primaryTargets, sequentialSplashGroups, ctx.game, "jamilViper");
    request.scoreMultiplier *= maxScoreMultiplier;
    request.chargeMultiplier *= chargeMultiplier;
    request.correctionType = correctionType;
    return request;
  },
  onEnd(ctx, session) {
    ctx.clearBySource(session.id);
  },
  cleanupBySession() {
  }
};

SkillRegistry.snowQueenElsa = {
  id: "snowQueenElsa",
  tables: SKILL_TABLES.snowQueenElsa,
  onActivate(ctx) {
    ctx.game.pushCenterMessage("ICE!", "#e1f7ff", 0.9);
    return ctx.createSession({
      remainingMs: skillValue("snowQueenElsa", "durationSec", ctx.level) * 1000,
      cleanupOnEnd: false,
      data: {}
    });
  },
  onChainCommit(ctx, session, chain) {
    const frozen = freezeAroundChain(
      ctx,
      session,
      chain,
      skillValue("snowQueenElsa", "freezeRadius", ctx.level),
      "snowQueen",
      true,
      {
        correctionType: skillValue("snowQueenElsa", "coinCorrectionType", ctx.level)
      }
    );
    if (frozen.length) {
      const last = chain[chain.length - 1];
      ctx.game.createShockwave(last.x, last.y, "rgba(205,245,255,0.7)", 5, 18, 0.26, 140);
    }
    return true;
  },
  onEnd() {
  },
  cleanupBySession() {
  }
};

function coingainActualDtMs(game, data) {
  const nowMs = game.elapsed * 1000;
  const lastMs = Number.isFinite(data.lastTickElapsedMs) ? data.lastTickElapsedMs : nowMs;
  data.lastTickElapsedMs = nowMs;
  return Math.max(0, nowMs - lastMs);
}

function coingainUniqueTypeIds(game) {
  const ids = [];
  const seen = new Set();
  for (const tsum of game.tsums) {
    if (!tsum || tsum.dead || tsum.removing) {
      continue;
    }
    const typeId = game.boardState.getResolvedType(tsum)?.id;
    if (!typeId || seen.has(typeId)) {
      continue;
    }
    seen.add(typeId);
    ids.push(typeId);
  }
  return ids;
}

function coingainPickReducedTypeId(game) {
  const candidates = coingainUniqueTypeIds(game).filter((typeId) => !game.isMyTsumTypeId(typeId));
  return candidates.length ? candidates[randInt(0, candidates.length - 1)] : null;
}

function coingainRandomTypeId(typeIds, fallbackId) {
  const pool = Array.isArray(typeIds) && typeIds.length ? typeIds : [fallbackId].filter(Boolean);
  return pool.length ? pool[randInt(0, pool.length - 1)] : fallbackId;
}

function coingainTransformNodesRandomly(ctx, session, nodes, typeIds) {
  for (const node of nodes) {
    if (!node || node.dead || node.removing) {
      continue;
    }
    ctx.transformNodes([node.id], {
      sessionId: session.id,
      toTypeId: coingainRandomTypeId(typeIds, ctx.game.myTsum.id),
      kind: "coingainTransform"
    });
  }
}

function coingainStartPhase(ctx, session, phase, durationMs) {
  session.data.phase = phase;
  session.data.phaseRemainingMs = Math.max(0, durationMs || 0);
  if (ctx.game.isCoingainInputLocked()) {
    ctx.game.cancelActiveInputForCoingainLock();
  }
}

function coingainCanStartAction(game) {
  return !game.pendingClear && (!game.actionLock || game.canQueueChainDuringActiveClear());
}

function coingainIsRandomClearOutcome(action) {
  return action?.type === "centerClear" || action?.type === "largeCenterClear";
}

function coingainIsRandomClearBusy(game) {
  return !!(
    game.pendingClear ||
    game.actionLock ||
    game.dragging ||
    game.aiChainAnimating ||
    (Array.isArray(game.pendingChainClearQueue) && game.pendingChainClearQueue.length > 0)
  );
}

function coingainRegisterRandomClearRetry(ctx, action, reason, result = null) {
  action.randomClearRetryCount = Math.max(0, Math.floor(action.randomClearRetryCount || 0)) + 1;
  if (action.randomClearRetryCount < COINGAIN_RANDOM_CLEAR_RETRY_LIMIT) {
    return false;
  }
  if (ctx.game.coingainDebug && !action.randomClearRetryLimitLogged) {
    console.log("[COINGAIN DEBUG] random clear retry limit", {
      type: action.type,
      reason,
      retryCount: action.randomClearRetryCount,
      liveTargetCount: result?.liveTargetCount || 0,
      handled: !!result?.handled
    });
    action.randomClearRetryLimitLogged = true;
  }
  return true;
}

function coingainNormalizeClearTargets(game, targets) {
  const stats = {
    candidateCount: Array.isArray(targets) ? targets.length : 0,
    validTargetCount: 0,
    duplicateCount: 0,
    missingBodyCount: 0,
    deadCount: 0,
    removingCount: 0,
    bombCount: 0,
    clearOccupyingCount: 0,
    inChainCount: 0,
    outOfPlayCount: 0
  };
  if (!Array.isArray(targets) || !game) {
    return { targets: [], stats };
  }
  const currentTsums = new Set(Array.isArray(game.tsums) ? game.tsums : []);
  const seen = new Set();
  const result = [];
  for (const tsum of targets) {
    if (!tsum || !currentTsums.has(tsum)) {
      stats.missingBodyCount += 1;
      continue;
    }
    if (seen.has(tsum.id)) {
      stats.duplicateCount += 1;
      continue;
    }
    seen.add(tsum.id);
    if (tsum.dead) {
      stats.deadCount += 1;
      continue;
    }
    if (tsum.removing) {
      stats.removingCount += 1;
      continue;
    }
    if (tsum.isBomb) {
      stats.bombCount += 1;
      continue;
    }
    if (tsum.clearOccupying) {
      stats.clearOccupyingCount += 1;
      continue;
    }
    if (tsum.inChain) {
      stats.inChainCount += 1;
      continue;
    }
    if (typeof game.isTsumInPlayArea === "function" && !game.isTsumInPlayArea(tsum)) {
      stats.outOfPlayCount += 1;
      continue;
    }
    result.push(tsum);
  }
  stats.validTargetCount = result.length;
  return { targets: result, stats };
}

function coingainDirectClear(ctx, session, targets, bombs, x, y, options = {}) {
  const normalized = coingainNormalizeClearTargets(ctx.game, targets);
  const liveTargets = normalized.targets;
  const removedBombs = ctx.game.removeBombsDirectly(Array.isArray(bombs) ? bombs : []);
  const effectiveTotalCount = calculateEffectiveClearCount({
    targets: liveTargets,
    additionalClearCount: removedBombs.length
  });
  const result = {
    candidateCount: normalized.stats.candidateCount,
    liveTargetCount: liveTargets.length,
    validTargetCount: liveTargets.length,
    invalidTargetStats: normalized.stats,
    handled: false,
    clearCount: removedBombs.length
  };
  if (liveTargets.length > 0) {
    const handled = ctx.clear.beginClear({
      source: options.source || "coingain",
      targets: liveTargets,
      x,
      y,
      allowBomb: options.allowBomb !== false,
      additionalClearCount: removedBombs.length,
      coingainCountOverride: effectiveTotalCount,
      coingainBombCount: removedBombs.length,
      correctionType: ctx.game.getCoingainCorrectionType(),
      chargeMultiplier: COINGAIN_CHARGE_MULTIPLIER
    });
    result.handled = handled;
    result.clearCount = handled ? effectiveTotalCount : removedBombs.length;
    if (!handled) {
      const postNormalize = coingainNormalizeClearTargets(ctx.game, liveTargets);
      result.postValidTargetCount = postNormalize.stats.validTargetCount;
      result.postInvalidTargetStats = postNormalize.stats;
    }
    return result;
  }
  if (removedBombs.length > 0) {
    ctx.game.recordCoingainDirectBombOnlyClear(removedBombs, x, y);
    result.handled = true;
  }
  return result;
}

function coingainRunRandomClear(ctx, session, minCount, maxCount, label) {
  const x = WIDTH * 0.5;
  const y = FIELD_CENTER_Y;
  const liveTargets = coingainNormalizeClearTargets(
    ctx.game,
    getLiveTsums(ctx.game, (tsum) => !tsum.clearOccupying && !tsum.inChain)
  ).targets;
  const targetCount = Math.min(
    liveTargets.length,
    Math.max(0, Math.floor(minCount + Math.random() * (maxCount - minCount + 1)))
  );
  for (let i = liveTargets.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [liveTargets[i], liveTargets[j]] = [liveTargets[j], liveTargets[i]];
  }
  const targets = liveTargets.slice(0, targetCount);
  const result = coingainDirectClear(ctx, session, targets, [], x, y, { source: label || "coingain" });
  const lottery = session?.data?.currentLottery;
  if (ctx.game.coingainDebug && (!lottery?.randomClearDebugLogged || result.handled || result.liveTargetCount === 0)) {
    console.log("[COINGAIN DEBUG] random clear", {
      clearType: label || "coingain",
      targetCount: result.liveTargetCount,
      handled: result.handled
    });
    if (lottery) {
      lottery.randomClearDebugLogged = true;
    }
  }
  return result;
}

function coingainRunAllClearStep(ctx, session) {
  const targets = getLiveTsums(ctx.game);
  const bombs = ctx.game.bombs.filter((bomb) => !bomb.dead);
  return coingainDirectClear(ctx, session, targets, bombs, WIDTH * 0.5, FIELD_CENTER_Y, {
    source: "coingainAllClear"
  });
}

function coingainRunNonBombClear(ctx, session) {
  const targets = getLiveTsums(ctx.game);
  return coingainDirectClear(ctx, session, targets, [], WIDTH * 0.5, FIELD_CENTER_Y, {
    source: "coingainNonBombClear"
  });
}

function coingainActivateMini(ctx, session) {
  if (session.data.miniActive) {
    return false;
  }
  session.data.miniActive = true;
  ctx.game.applyCoingainMiniScaleToCurrentBodies(session);
  ctx.game.spawnReplacementTsums();
  return true;
}

function coingainStartRestore(ctx, session) {
  const data = session.data;
  data.countingActive = false;
  data.pendingGlowOnPhaseEnd = false;
  data.pendingUnlimitedOnPhaseEnd = false;
  data.unlimitedRemainingMs = 0;
  coingainTransformNodesRandomly(ctx, session, ctx.game.tsums, data.originalTypeIds);
  coingainStartPhase(ctx, session, COINGAIN_PHASE.RESTORE, 500);
}

function coingainStartEnding(ctx, session) {
  const data = session.data;
  data.countingActive = false;
  if (data.miniActive) {
    coingainStartPhase(ctx, session, COINGAIN_PHASE.MINI_RESTORE, 500);
    return;
  }
  coingainStartRestore(ctx, session);
}

function coingainFinish(ctx, session) {
  const data = session.data;
  if (data.cleanedUp) {
    return;
  }
  data.cleanedUp = true;
  data.phase = COINGAIN_PHASE.COMPLETE;
  data.countingActive = false;
  ctx.board.commitTransforms(session.id);
  if (data.spawnHandleId) {
    ctx.removeSpawnModifier(data.spawnHandleId);
    data.spawnHandleId = null;
  }
  ctx.clearBySource(session.id);
  ctx.runtime.endSession(session, "complete");
}

function coingainPickLotteryOutcome() {
  let roll = Math.random() * 100;
  for (const outcome of COINGAIN_LOTTERY_OUTCOMES) {
    if (roll < outcome.chance) {
      return outcome;
    }
    roll -= outcome.chance;
  }
  return { type: "miss", message: "ハズレ", color: "#d8d0ba" };
}

function coingainApplyLotteryOutcome(ctx, session, outcome) {
  const data = session.data;
  switch (outcome.type) {
    case "mini":
      coingainActivateMini(ctx, session);
      break;
    case "extend":
      data.effectRemainingMs += (skillValue("coingain", "lotteryExtendSec", session.level) || session.level || 1) * 1000;
      break;
    case "glow":
      data.pendingGlowOnPhaseEnd = true;
      break;
    case "nonBombClear":
      return coingainRunNonBombClear(ctx, session);
    case "unlimitedChain":
      data.pendingUnlimitedOnPhaseEnd = true;
      break;
    case "largeCenterClear":
      return coingainRunRandomClear(ctx, session, 16, 22, "coingainLargeCenterRandom");
    case "centerClear":
      return coingainRunRandomClear(ctx, session, 8, 12, "coingainCenterRandom");
    default:
      break;
  }
  return { handled: true, liveTargetCount: 0 };
}

function coingainBeginLotteryOutcome(ctx, session, outcome) {
  const data = session.data;
  if (!outcome) {
    return false;
  }
  if (outcome.type === "mini" && data.miniActive) {
    return false;
  }
  ctx.game.finishActiveChainForCoingainLottery();
  data.lotteryDrawCount = Math.max(0, Math.floor(data.lotteryDrawCount || 0)) + 1;
  data.currentLottery = {
    type: outcome.type,
    remainingSteps: outcome.type === "allClear" ? Math.max(1, session.level || ctx.level || 1) : 0,
    waitMs: 0,
    applied: false,
    resultShown: false,
    message: outcome.message,
    color: outcome.color
  };
  coingainStartPhase(ctx, session, COINGAIN_PHASE.LOTTERY, COINGAIN_LOTTERY_DURATION_MS);
  return true;
}

function coingainProcessLotteryQueue(ctx, session) {
  const data = session.data;
  if (!coingainCanStartAction(ctx.game) || data.phase !== COINGAIN_PHASE.ACTIVE || !data.lotteryQueue.length) {
    return false;
  }
  data.lotteryQueue.shift();
  const outcome = coingainPickLotteryOutcome();
  if (!outcome) {
    return true;
  }
  coingainBeginLotteryOutcome(ctx, session, outcome);
  return true;
}

function coingainUpdateLottery(ctx, session, actualDtMs) {
  const data = session.data;
  const action = data.currentLottery || {};
  data.phaseRemainingMs = Math.max(0, (data.phaseRemainingMs || 0) - actualDtMs);
  if (!action.resultShown && data.phaseRemainingMs <= COINGAIN_LOTTERY_RESULT_MS) {
    action.resultShown = true;
    ctx.game.pushCenterMessage(action.message, action.color, 0.72);
  }
  if (!action.applied) {
    const isRandomClear = coingainIsRandomClearOutcome(action);
    if (isRandomClear && coingainIsRandomClearBusy(ctx.game)) {
      if (!coingainRegisterRandomClearRetry(ctx, action, "busy")) {
        return;
      }
      action.applied = true;
      return;
    }
    if (ctx.game.pendingClear || ctx.game.actionLock) {
      return;
    }
    const result = coingainApplyLotteryOutcome(ctx, session, action);
    if (isRandomClear && result?.liveTargetCount > 0 && !result.handled) {
      if (ctx.game.coingainDebug && !action.handledFalseDebugLogged) {
        const stats = result.postInvalidTargetStats || result.invalidTargetStats || {};
        console.log("[COINGAIN DEBUG] lottery clear not handled", {
          type: action.type,
          retryCount: action.randomClearRetryCount || 0,
          candidateCount: result.candidateCount || 0,
          liveTargetCount: result.liveTargetCount || 0,
          validTargetCount: result.postValidTargetCount ?? result.validTargetCount ?? 0,
          deadCount: stats.deadCount || 0,
          removingCount: stats.removingCount || 0,
          clearOccupyingCount: stats.clearOccupyingCount || 0,
          inChainCount: stats.inChainCount || 0
        });
        action.handledFalseDebugLogged = true;
      }
      if (!coingainRegisterRandomClearRetry(ctx, action, "beginClearFalse", result)) {
        return;
      }
    }
    action.applied = true;
  }
  if (action.type === "allClear") {
    if (!ctx.game.pendingClear && !ctx.game.actionLock) {
      action.waitMs = Math.max(0, (action.waitMs || 0) - actualDtMs);
      if (action.remainingSteps > 0 && action.waitMs <= 0) {
        coingainRunAllClearStep(ctx, session);
        action.remainingSteps -= 1;
        action.waitMs = 200;
      }
    }
    if (action.remainingSteps > 0 || ctx.game.pendingClear || ctx.game.actionLock) {
      return;
    }
  }
  if (data.phaseRemainingMs > 0 || ctx.game.pendingClear) {
    return;
  }
  if (data.pendingGlowOnPhaseEnd) {
    data.pendingGlowOnPhaseEnd = false;
    ctx.game.applyCoingainGlowToCurrentMyTsums(session);
  }
  if (data.pendingUnlimitedOnPhaseEnd) {
    data.pendingUnlimitedOnPhaseEnd = false;
    data.unlimitedRemainingMs = Math.max(0, data.unlimitedRemainingMs || 0) + (skillValue("coingain", "unlimitedChainSec", session.level) || 3) * 1000;
  }
  data.currentLottery = null;
  data.phase = COINGAIN_PHASE.ACTIVE;
}

SkillRegistry.coingain = {
  id: "coingain",
  tables: SKILL_TABLES.coingain,
  onActivate(ctx) {
    const originalTypeIds = coingainUniqueTypeIds(ctx.game);
    const reducedTypeId = coingainPickReducedTypeId(ctx.game);
    const remainingTypeIds = originalTypeIds.filter((typeId) => typeId !== reducedTypeId);
    const durationMs = (skillValue("coingain", "durationSec", ctx.level) || 6) * 1000;
    const session = ctx.createSession({
      remainingMs: Infinity,
      cleanupOnEnd: false,
      data: {
        level: ctx.level,
        phase: COINGAIN_PHASE.INTRO,
        phaseRemainingMs: 500,
        effectStarted: false,
        effectRemainingMs: durationMs,
        initialDurationMs: durationMs,
        originalTypeIds: originalTypeIds.length ? originalTypeIds : [ctx.game.myTsum.id],
        reducedTypeId,
        remainingTypeIds: remainingTypeIds.length ? remainingTypeIds : [ctx.game.myTsum.id],
        spawnHandleId: null,
        coinStage: 0,
        coinCount: 0,
        coinFlashMs: 0,
        lotteryCount: 0,
        lotteryDrawCount: 0,
        lotteryQueue: [],
        nextLotteryId: 1,
        totalCleared: 0,
        miniActive: false,
        unlimitedRemainingMs: 0,
        pendingGlowOnPhaseEnd: false,
        pendingUnlimitedOnPhaseEnd: false,
        currentLottery: null,
        countingActive: true,
        cleanedUp: false,
        lastTickElapsedMs: ctx.game.elapsed * 1000
      }
    });
    if (reducedTypeId) {
      const handle = ctx.setSpawnModifier({
        sessionId: session.id,
        blockedTypeId: reducedTypeId
      });
      session.data.spawnHandleId = handle.id;
      const targets = getLiveTsums(ctx.game, (tsum) => ctx.board.getResolvedType(tsum).id === reducedTypeId);
      coingainTransformNodesRandomly(ctx, session, targets, session.data.remainingTypeIds);
    }
    ctx.game.pushCenterMessage("COINGAIN!", "#ffe279", 0.72);
    return session;
  },
  onTick(ctx, session) {
    const data = session.data;
    const actualDtMs = coingainActualDtMs(ctx.game, data);
    data.coinFlashMs = Math.max(0, (data.coinFlashMs || 0) - actualDtMs);
    if (data.phase !== COINGAIN_PHASE.ACTIVE) {
      ctx.game.cancelActiveInputForCoingainLock();
    }
    if (data.phase === COINGAIN_PHASE.INTRO) {
      data.phaseRemainingMs = Math.max(0, (data.phaseRemainingMs || 0) - actualDtMs);
      if (data.phaseRemainingMs <= 0) {
        ctx.board.commitTransforms(session.id);
        data.effectStarted = true;
        data.phase = COINGAIN_PHASE.ACTIVE;
      }
      return;
    }
    if (data.phase === COINGAIN_PHASE.LOTTERY) {
      coingainUpdateLottery(ctx, session, actualDtMs);
      return;
    }
    if (data.phase === COINGAIN_PHASE.MINI_RESTORE) {
      data.phaseRemainingMs = Math.max(0, (data.phaseRemainingMs || 0) - actualDtMs);
      if (data.phaseRemainingMs <= 0) {
        data.miniActive = false;
        ctx.game.clearCoingainMiniScale(session);
        coingainStartRestore(ctx, session);
      }
      return;
    }
    if (data.phase === COINGAIN_PHASE.RESTORE) {
      data.phaseRemainingMs = Math.max(0, (data.phaseRemainingMs || 0) - actualDtMs);
      if (data.phaseRemainingMs <= 0) {
        coingainFinish(ctx, session);
      }
      return;
    }
    if (data.phase !== COINGAIN_PHASE.ACTIVE) {
      return;
    }
    data.unlimitedRemainingMs = Math.max(0, (data.unlimitedRemainingMs || 0) - actualDtMs);
    data.effectRemainingMs = Math.max(0, (data.effectRemainingMs || 0) - actualDtMs);
    if (coingainProcessLotteryQueue(ctx, session)) {
      return;
    }
    if (data.effectRemainingMs <= 0 && !data.lotteryQueue.length && !ctx.game.pendingClear) {
      coingainStartEnding(ctx, session);
    }
  },
  onSpawn(ctx, session, node) {
    const data = session.data;
    if (!data || !node) {
      return null;
    }
    if (data.phase === COINGAIN_PHASE.RESTORE) {
      ctx.transformNodes([node.id], {
        sessionId: session.id,
        toTypeId: coingainRandomTypeId(data.originalTypeIds, ctx.game.myTsum.id),
        kind: "coingainRestore"
      });
    } else if (data.reducedTypeId && node.type.id === data.reducedTypeId) {
      ctx.transformNodes([node.id], {
        sessionId: session.id,
        toTypeId: coingainRandomTypeId(data.remainingTypeIds, ctx.game.myTsum.id),
        kind: "coingainSpawnTransform"
      });
    }
    ctx.game.applyCoingainMiniScaleToBody(node, session);
    return null;
  },
  onAugmentClear(ctx, session, request) {
    if (!ctx.game.isCoingainCountingActive()) {
      return request;
    }
    if (request.source === "chain") {
      const primaryTargets = Array.isArray(request.sequentialPrimaryTargets) && request.sequentialPrimaryTargets.length
        ? request.sequentialPrimaryTargets.slice()
        : request.targets.slice();
      const glowingSources = request.targets
        .map((tsum) => ({ tsum, entry: ctx.board.getSpecialChainEntry(tsum) }))
        .filter(({ entry }) => entry && entry.kind === COINGAIN_SPECIAL_CHAIN_KIND && entry.sessionId === session.id);
      if (glowingSources.length) {
        const seen = new Set(request.targets.map((tsum) => tsum.id));
        const splashGroups = [];
        for (const { tsum, entry } of glowingSources) {
          const expanded = collectNodesNearCenters(
            ctx.game,
            [tsum],
            entry.splashRadius || NAMINE_SPLASH_RADIUS,
            (candidate) => !seen.has(candidate.id)
          );
          const groupTargets = [];
          for (const target of expanded) {
            seen.add(target.id);
            request.targets.push(target);
            groupTargets.push(target);
          }
          if (groupTargets.length) {
            splashGroups.push({ triggerId: tsum.id, targets: groupTargets });
          }
        }
        attachSequentialSplashGroups(request, primaryTargets, splashGroups, ctx.game, "coingain");
      }
    }
    request.correctionType = ctx.game.getCoingainCorrectionType();
    request.chargeMultiplier = COINGAIN_CHARGE_MULTIPLIER;
    return request;
  },
  onEnd(ctx, session) {
    const data = session.data || {};
    if (data.cleanedUp) {
      return;
    }
    data.cleanedUp = true;
    data.countingActive = false;
    if (data.spawnHandleId) {
      ctx.removeSpawnModifier(data.spawnHandleId);
    }
    ctx.clearBySource(session.id);
  },
  cleanupBySession() {
  }
};

registerJudyNickSkill({
  SkillRegistry,
  skillValue,
  getLiveTsums,
  movingFreezeKind: JUDY_NICK_MOVING_FREEZE_KIND
});

registerLiliaSkill({
  SkillRegistry,
  skillValue
});

registerDopaSkill({ SkillRegistry, skillValue });
registerLaserWeaveSkill({ SkillRegistry, skillValue });

registerFinalBattleHookSkill({
  SkillRegistry,
  chainInputMargin: CHAIN_INPUT_MARGIN,
  chainConnectMargin: CHAIN_CONNECT_MARGIN
});

registerDefinitions(tsumDefinitions, SkillRegistry, TSUM_TYPES);
