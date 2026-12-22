import {
  FIELD_CENTER_Y,
  FIELD_TOP,
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  TSUM_RADIUS,
  distance
} from '../config.js';
import {
  CORONATION_ELSA_PLANNER_CONFIG,
  buildCoronationElsaPlannerAdjacency,
  buildCoronationElsaPlannerSnapshot,
  createCoronationElsaSpatialQuery,
  evaluateCoronationElsaFinalTraceSettleRisk,
  evaluateCoronationElsaIceTapReadiness,
  evaluateCoronationElsaFreezeTransitionSafety,
  getCoronationElsaPlannerNodeIndex,
  profileCoronationElsaPlanner,
  solveCoronationElsaStrongestModePlan
} from '../coronationElsaPlanner.js';
import {
  STRONGEST_MODE_CORONATION_ELSA_BOARD_TRACE_READINESS_WAIT_REASON,
  STRONGEST_MODE_CORONATION_ELSA_PRE_TAP_SETTLE_WAIT_REASON,
  STRONGEST_MODE_CORONATION_ELSA_SETTLE_OPPORTUNITY_WAIT_REASON,
  STRONGEST_MODE_CORONATION_ELSA_TRACE_RECOVERY_WAIT_REASON,
  evaluateCoronationElsaSettleOpportunity,
  shouldTapStrongestModeCoronationElsaCompletedIce
} from '../strongestModeLogic.js';
import { computeCoronationElsaFreezePreview } from '../skills/skillHelpers.js';
import { strongestSkillStrategies } from './strongestModeController.js';

export const CORONATION_ELSA_ICE_CONNECT_DISTANCE = 78;
export const coronationElsaPlannerNowMs = () => (
  typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now()
);

export const buildStrongestModeCoronationElsaFlowSupportStates = (game, physicsBodies = null) => {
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

class CoronationElsaStrongestMixin {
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
}

export function installCoronationElsaStrongestMethods(GameClass) {
  for (const key of Object.getOwnPropertyNames(CoronationElsaStrongestMixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(
      GameClass.prototype,
      key,
      Object.getOwnPropertyDescriptor(CoronationElsaStrongestMixin.prototype, key)
    );
  }
}
