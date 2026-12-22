import assert from "node:assert/strict";
import test from "node:test";

import { FIELD_BOTTOM, FIELD_LEFT, FIELD_RIGHT, TSUM_RADIUS } from "./config.js";
import { Game, InputRouter } from "./game.js";
import {
  FEVER_ENTRY_CLEAR_COUNT,
  STRONGEST_MODE_CORONATION_ELSA_SETTLE_OPPORTUNITY_WAIT_REASON,
  evaluateCoronationElsaSettleOpportunity,
  getFeverClearsRemaining,
  shouldTapStrongestModeCoronationElsaCompletedIce,
  shouldUseStrongestModeFeverBombCancel
} from "./strongestModeLogic.js";
import { CORONATION_ELSA_PLANNER_CONFIG } from "./coronationElsaPlanner.js";
import { FINAL_BATTLE_HOOK_PHASE, FINAL_BATTLE_HOOK_TYPE_ID } from "./finalBattleHook.js";

test("strongest mode does not reactivate the staged evolution skill during its active session", () => {
  const game = Object.create(Game.prototype);
  let activations = 0;
  game.myTsum = { id: "evolutionTsum" };
  game.skillRuntime = { sessions: [{ handlerId: "evolutionTsum", data: { event: null, queue: [] } }] };
  game.isStrongestModeBusy = () => false;
  game.isSkillReadyForActivation = () => true;
  game.attemptSkillActivation = () => { activations += 1; return true; };
  game.tryPerformStrongestModeFeverBombCancel = () => false;
  game.getJudyNickSession = () => null;
  game.tryTapStrongestModeJudyNickJudyBubble = () => false;
  game.resetStrongestModeCoronationElsaSettleOpportunityState = () => {};
  game.resetStrongestModeCoronationElsaIceTapReadiness = () => {};
  game.resetStrongestModeCoronationElsaTracePlan = () => {};
  game.normalizeStrongestModeBombCount = () => false;
  game.findStrongestSpecialTapTarget = () => null;
  game.findStrongestModeChain = () => [{ id: 1 }, { id: 2 }, { id: 3 }];
  game.findStrongestModeBombTarget = () => null;
  game.performStrongestModeChains = () => true;

  assert.equal(game.performStrongestModeStep(), true);
  assert.equal(activations, 0);
});

const gaugeAfterClears = (count) => (count / FEVER_ENTRY_CLEAR_COUNT) * 100;

const makeOpportunityPlan = (overrides = {}) => Object.freeze({
  mode: "exact",
  action: "trace",
  chainIds: Object.freeze(["lower-a", "lower-b", "lower-c"]),
  tapNodeId: null,
  maxAdditionalTraces: overrides.maxAdditionalTraces ?? 1,
  diagnostics: Object.freeze({
    rootLegalTraceCandidateCount: 2,
    rootSafeTraceCandidateCount: 1,
    rootFlowBlockedTraceCandidateCount: 1,
    recentSpawnCount: 3,
    activeInflowNodeCount: 3,
    upperInflowNodeCount: 3,
    selectedUnsafeNewlyFrozenCount: 0,
    selectedCandidateMeanY: 410,
    selectedCandidateUpperHalfNodeCount: 0,
    selectedCandidateLowerHalfNodeCount: 3,
    activeInflowMeanY: 170,
    settlingOpportunityNodeCount: 3,
    pendingGeometryNodeCount: 3,
    settlingOpportunityAboveSelectionCount: 3,
    activeInflowAboveSelectionCount: 0,
    pendingGeometryAboveSelectionCount: 3,
    pendingGeometryAboveFrozenMeanCount: 3,
    futureTraceRelevantPendingCount: 3,
    selectedCandidateVerticalSpan: 0,
    terminalPredictedRawCoins: 1,
    ...(overrides.diagnostics || {})
  }),
  ...overrides,
  diagnostics: Object.freeze({
    rootLegalTraceCandidateCount: 2,
    rootSafeTraceCandidateCount: 1,
    rootFlowBlockedTraceCandidateCount: 1,
    recentSpawnCount: 3,
    activeInflowNodeCount: 3,
    upperInflowNodeCount: 3,
    selectedUnsafeNewlyFrozenCount: 0,
    selectedCandidateMeanY: 410,
    selectedCandidateUpperHalfNodeCount: 0,
    selectedCandidateLowerHalfNodeCount: 3,
    activeInflowMeanY: 170,
    settlingOpportunityNodeCount: 3,
    pendingGeometryNodeCount: 3,
    settlingOpportunityAboveSelectionCount: 3,
    activeInflowAboveSelectionCount: 0,
    pendingGeometryAboveSelectionCount: 3,
    pendingGeometryAboveFrozenMeanCount: 3,
    futureTraceRelevantPendingCount: 3,
    selectedCandidateVerticalSpan: 0,
    terminalPredictedRawCoins: 1,
    ...(overrides.diagnostics || {})
  })
});

test("Coronation Elsa opportunity wait starts on a lower safe trace and releases when the upper route improves", () => {
  const frame0 = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan(), waveId: 1, nowMs: 0,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  assert.equal(frame0.plan.action, "wait");
  assert.equal(frame0.plan.waitReason, "WAIT_FOR_BOARD_TRACE_READINESS");
  assert.equal(frame0.event.type, "start");

  const frame2 = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({
      maxAdditionalTraces: 2,
      diagnostics: { rootSafeTraceCandidateCount: 2, activeInflowNodeCount: 1 }
    }),
    episode: frame0.episode,
    waveId: 1,
    consumedWaveId: frame0.consumedWaveId,
    nowMs: 1000 / 30,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  assert.equal(frame2.plan.action, "trace");
  assert.equal(frame2.event.releaseReason, "MAX_ADDITIONAL_TRACES_IMPROVED");
  assert.equal(frame2.event.maxAdditionalTracesIncreased, true);
});

test("Coronation Elsa opportunity wait does not start when pending geometry is not above the selection", () => {
  const result = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({ diagnostics: {
      activeInflowNodeCount: 0, upperInflowNodeCount: 0,
      settlingOpportunityAboveSelectionCount: 0,
      activeInflowAboveSelectionCount: 0,
      pendingGeometryAboveSelectionCount: 0,
      futureTraceRelevantPendingCount: 0
    } }),
    waveId: 1,
    nowMs: 0,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  assert.equal(result.plan.action, "trace");
  assert.equal(result.episode, null);
});

test("Coronation Elsa opportunity wait always releases to the fresh safe trace at 66.7 ms", () => {
  const started = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan(), waveId: 7, nowMs: 100,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  const beforeCap = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan(), episode: started.episode, waveId: 7,
    consumedWaveId: 7, nowMs: 166,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  assert.equal(beforeCap.plan.action, "wait");
  const atCap = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan(), episode: started.episode, waveId: 7,
    consumedWaveId: 7, nowMs: 100 + CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  assert.equal(atCap.plan.action, "trace");
  assert.deepEqual(atCap.plan.chainIds, ["lower-a", "lower-b", "lower-c"]);
  assert.equal(atCap.event.releaseReason, "MAX_WAIT_REACHED");
});

test("Coronation Elsa opportunity timeout never promotes the still-unsafe upper route", () => {
  const started = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan(), waveId: 3, nowMs: 0,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  const freshSafeOnly = makeOpportunityPlan({
    chainIds: Object.freeze(["safe-lower-a", "safe-lower-b", "safe-lower-c"]),
    diagnostics: { selectedUnsafeNewlyFrozenCount: 0, rootFlowBlockedTraceCandidateCount: 2 }
  });
  const released = evaluateCoronationElsaSettleOpportunity({
    plan: freshSafeOnly, episode: started.episode, waveId: 3, consumedWaveId: 3,
    nowMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  assert.equal(released.plan.action, "trace");
  assert.deepEqual(released.plan.chainIds, ["safe-lower-a", "safe-lower-b", "safe-lower-c"]);
  assert.equal(released.plan.diagnostics.selectedUnsafeNewlyFrozenCount, 0);
});

test("Coronation Elsa board readiness waits only for a future trace-relevant first board", () => {
  const started = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan(), nowMs: 0, readinessWaitMs: 100
  });
  assert.equal(started.plan.action, "wait");
  assert.equal(started.plan.waitReason, "WAIT_FOR_BOARD_TRACE_READINESS");
  const improved = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({ maxAdditionalTraces: 2 }), episode: started.episode,
    cycle: started.cycle, nowMs: 16, physicsStepCount: 1, readinessWaitMs: 100
  });
  assert.equal(improved.plan.action, "trace");
  assert.equal(improved.event.releaseReason, "MAX_ADDITIONAL_TRACES_IMPROVED");
  assert.equal(evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({ diagnostics: { futureTraceRelevantPendingCount: 0 } }), readinessWaitMs: 100
  }).plan.action, "trace");
});

test("Coronation Elsa trace recovery waits without a selected trace and remains bounded", () => {
  const base = {
    action: "tap", chainIds: Object.freeze([]), maxAdditionalTraces: 0,
    diagnostics: {
      rootLegalTraceCandidateCount: 0,
      rootSafeTraceCandidateCount: 0,
      selectedCandidateMeanY: null,
      pendingGeometryAboveSelectionCount: 0,
      futureTraceRelevantPendingCount: 2
    }
  };
  const options = { nowMs: 0, recoveryWaitMs: 20 };
  for (const traceCount of [1, 2]) {
    const started = evaluateCoronationElsaSettleOpportunity({
      ...options, plan: makeOpportunityPlan(base), cycle: { traceCount }
    });
    assert.equal(started.plan.action, "wait");
    assert.equal(started.plan.waitReason, "WAIT_FOR_TRACE_RECOVERY");
    // If a fresh snapshot gets a legal chain, never tap it.
    const recovered = evaluateCoronationElsaSettleOpportunity({
      ...options, nowMs: 10, episode: started.episode, cycle: started.cycle,
      plan: makeOpportunityPlan({ maxAdditionalTraces: 1 }), physicsStepCount: 1
    });
    assert.equal(recovered.plan.action, "trace");
  }
  const started = evaluateCoronationElsaSettleOpportunity({ ...options, plan: makeOpportunityPlan(base), cycle: { traceCount: 2 } });
  const exhausted = evaluateCoronationElsaSettleOpportunity({ ...options, nowMs: 50, physicsStepCount: 2, plan: makeOpportunityPlan(base), episode: started.episode, cycle: started.cycle });
  assert.equal(exhausted.plan.action, "tap");
  assert.equal(evaluateCoronationElsaSettleOpportunity({
    ...options, plan: makeOpportunityPlan(base), cycle: { traceCount: 4 }
  }).plan.action, "tap");
});

test("Coronation Elsa recovery requires two stable physics ticks before TAP", () => {
  const started = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({ action: "tap", maxAdditionalTraces: 0 }), nowMs: 0, recoveryWaitMs: 30, cycle: { traceCount: 1 }
  });
  const stillWaiting = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({ action: "tap", maxAdditionalTraces: 0, diagnostics: { futureTraceRelevantPendingCount: 2 } }),
    episode: started.episode, cycle: started.cycle, nowMs: 10, physicsStepCount: 1, recoveryWaitMs: 30
  });
  assert.equal(stillWaiting.plan.action, "wait");
  const secondStableTick = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({ action: "tap", maxAdditionalTraces: 0, diagnostics: { futureTraceRelevantPendingCount: 2 } }),
    episode: stillWaiting.episode, cycle: stillWaiting.cycle, nowMs: 20, physicsStepCount: 2, recoveryWaitMs: 30
  });
  assert.equal(secondStableTick.plan.action, "wait");
  const stable = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({ action: "tap", maxAdditionalTraces: 0, diagnostics: { futureTraceRelevantPendingCount: 2 } }),
    episode: secondStableTick.episode, cycle: secondStableTick.cycle, nowMs: 30, physicsStepCount: 3, recoveryWaitMs: 30
  });
  assert.equal(stable.plan.action, "tap");
});

test("Coronation Elsa trace potential does not become stable while relevant positions keep changing", () => {
  const firstPlan = makeOpportunityPlan({
    action: "tap",
    maxAdditionalTraces: 0,
    diagnostics: { futureTraceRelevantPendingCount: 2, futureTraceRelevantMotionSignature: "a:100:200" }
  });
  const started = evaluateCoronationElsaSettleOpportunity({
    plan: firstPlan, nowMs: 0, recoveryWaitMs: 50, stablePhysicsTicks: 2, cycle: { traceCount: 1 }
  });
  const moving = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan({
      action: "tap",
      maxAdditionalTraces: 0,
      diagnostics: { futureTraceRelevantPendingCount: 2, futureTraceRelevantMotionSignature: "a:100:205" }
    }),
    episode: started.episode,
    cycle: started.cycle,
    nowMs: 10,
    physicsStepCount: 1,
    recoveryWaitMs: 50,
    stablePhysicsTicks: 2
  });
  assert.equal(moving.plan.action, "wait");
  assert.equal(moving.episode.stableTickCount, 0);
});

test("Coronation Elsa settle cycle rearms after a tap", () => {
  const first = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan(), waveId: 1, nowMs: 0,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  const harness = {};
  Game.prototype.resetStrongestModeCoronationElsaSettleOpportunityState.call(harness);
  Game.prototype.beginStrongestModeCoronationElsaSettleWave.call(harness, { force: true });
  const firstWaveId = harness.strongestModeCoronationElsaSettleWaveId;
  Object.assign(harness, {
    strongestModeEnabled: true,
    myTsum: { id: "coronationElsa" },
    pendingLargeTsumTypes: [],
    bombs: [],
    occupancy: 0,
    isCoingainSpawnPaused: () => false,
    getTargetBodyCount: () => 1,
    getLiveBodyOccupancy() { return this.occupancy; },
    getLiveNaturalLargeTsumCount: () => 0,
    randomTsumType: () => ({ id: "red" }),
    createSpawnTsum() { this.occupancy += 1; return { isBomb: false }; },
    getActiveSkillSession: () => ({}),
    beginStrongestModeCoronationElsaSettleWave(options) {
      return Game.prototype.beginStrongestModeCoronationElsaSettleWave.call(this, options);
    }
  });
  const tapHarness = {
    ...harness,
    inputRouter: { handleTap: () => true },
    evaluateStrongestModeCoronationElsaIceTapReadiness: () => ({ ready: true }),
    strongestModeCoronationElsaNoChainFrames: 0,
    strongestModeCoronationElsaNoTraceDurationSec: 0,
    strongestModeCoronationElsaStopLogged: false,
    strongestModeCoronationElsaPendingExtraFreezeTap: false,
    strongestModeCoronationElsaSuppressRelaxedFallback: false,
    strongestModeCoronationElsaSuppressSpecialTapFrames: 0,
    strongestModeCoronationElsaNoFreezeTargetWaitFrames: 0,
    strongestModeCoronationElsaEarlyFreezeTapWaitFrames: 0,
    strongestModeCoronationElsaUnsafeFreezeTapWaitFrames: 0
  };
  assert.equal(Game.prototype.tryTapStrongestModeCoronationElsaFreezeTarget.call(
    tapHarness,
    { type: "freeze", x: 10, y: 10 },
    { planValidated: true }
  ), true);
  assert.equal(tapHarness.strongestModeCoronationElsaForceNextSpawnWave, true);
  harness.strongestModeCoronationElsaForceNextSpawnWave = tapHarness.strongestModeCoronationElsaForceNextSpawnWave;
  Game.prototype.spawnReplacementTsums.call(harness);
  assert.equal(harness.strongestModeCoronationElsaSettleWaveId, firstWaveId + 1);
  const newWave = evaluateCoronationElsaSettleOpportunity({
    plan: makeOpportunityPlan(),
    waveId: harness.strongestModeCoronationElsaSettleWaveId,
    consumedWaveId: first.consumedWaveId,
    nowMs: 250,
    maxWaitMs: CORONATION_ELSA_PLANNER_CONFIG.opportunityWaitMaxMs
  });
  assert.equal(newWave.plan.action, "wait");
  assert.equal(newWave.event.type, "start");
});

test("fever remaining clear count includes five and excludes four or fewer", () => {
  assert.equal(getFeverClearsRemaining(gaugeAfterClears(23)), 6);
  assert.equal(getFeverClearsRemaining(gaugeAfterClears(24)), 5);
  assert.equal(getFeverClearsRemaining(gaugeAfterClears(25)), 4);
  assert.equal(getFeverClearsRemaining(100), 0);
});

test("fever bomb cancel eligibility requires strongest mode, no fever, no skill, and a bomb", () => {
  const eligible = {
    strongestModeEnabled: true,
    feverActive: false,
    feverGauge: gaugeAfterClears(24),
    activeSkillCount: 0,
    validBombCount: 1
  };
  assert.equal(shouldUseStrongestModeFeverBombCancel(eligible), true);
  assert.equal(shouldUseStrongestModeFeverBombCancel({ ...eligible, strongestModeEnabled: false }), false);
  assert.equal(shouldUseStrongestModeFeverBombCancel({ ...eligible, feverActive: true }), false);
  assert.equal(shouldUseStrongestModeFeverBombCancel({ ...eligible, activeSkillCount: 1 }), false);
  assert.equal(shouldUseStrongestModeFeverBombCancel({ ...eligible, validBombCount: 0 }), false);
  assert.equal(shouldUseStrongestModeFeverBombCancel({ ...eligible, feverGauge: gaugeAfterClears(25) }), false);
});

test("Coronation Elsa taps completed ice at 38 frozen Tsums or after 0.15 seconds with no trace", () => {
  assert.equal(shouldTapStrongestModeCoronationElsaCompletedIce({ frozenCount: 38, noTraceDurationSec: 0, committedTraceCount: 4 }), true);
  assert.equal(shouldTapStrongestModeCoronationElsaCompletedIce({ frozenCount: 37, noTraceDurationSec: 0.149, committedTraceCount: 4 }), false);
  assert.equal(shouldTapStrongestModeCoronationElsaCompletedIce({ frozenCount: 0, noTraceDurationSec: 0.15, committedTraceCount: 4 }), true);
  assert.equal(shouldTapStrongestModeCoronationElsaCompletedIce({
    frozenCount: 38,
    noTraceDurationSec: 0.15,
    hasTraceCandidate: true,
    committedTraceCount: 4
  }), false);
  assert.equal(shouldTapStrongestModeCoronationElsaCompletedIce({
    frozenCount: 38,
    noTraceDurationSec: 1,
    committedTraceCount: 3
  }), false);
});

test("Coronation Elsa any-trace fallback keeps no position, direction, or stability filter", () => {
  const chain = [
    { id: "moving-top-1", x: 180, y: 150, vx: 8, vy: -7 },
    { id: "moving-top-2", x: 210, y: 175, vx: -6, vy: 9 },
    { id: "moving-top-3", x: 240, y: 200, vx: 5, vy: 4 }
  ];
  let receivedOptions = null;
  const harness = {
    findStrongestModeBestChain(options) {
      receivedOptions = options;
      return chain;
    }
  };

  const selected = Game.prototype.findStrongestModeCoronationElsaAnyTraceChain.call(harness);

  assert.equal(selected, chain);
  assert.deepEqual(receivedOptions, { minLength: 3, maxLength: 6 });
  assert.equal(selected.strongestModeCoronationElsaSource, "anyTraceFallback");
});

test("Coronation Elsa chain selection uses the terminal planner result", () => {
  const chain = [
    { id: "central-1" },
    { id: "central-2" },
    { id: "central-3" }
  ];
  const harness = {
    myTsum: { id: "coronationElsa" },
    strongestModeCoronationElsaNoFreezeTargetWaitFrames: 4,
    strongestModeCoronationElsaEarlyFreezeTapWaitFrames: 4,
    getActiveSkillSession: () => ({}),
    findStrongestModeCoronationElsaPlannerChain: () => {
      chain.strongestModeCoronationElsaSource = "planner";
      return chain;
    }
  };

  const selected = Game.prototype.findStrongestModeChain.call(harness);

  assert.equal(selected, chain);
  assert.equal(selected.strongestModeCoronationElsaSource, "planner");
  assert.equal(harness.strongestModeCoronationElsaNoFreezeTargetWaitFrames, 0);
  assert.equal(harness.strongestModeCoronationElsaEarlyFreezeTapWaitFrames, 0);
});

test("Coronation Elsa common ice-tap guard refuses every freeze target while a legal trace exists", () => {
  let tapped = false;
  const harness = {
    findStrongestModeCoronationElsaAnyTraceChain: () => [{ id: 1 }, { id: 2 }, { id: 3 }],
    inputRouter: {
      handleTap() {
        tapped = true;
        return true;
      }
    }
  };

  assert.equal(
    Game.prototype.tryTapStrongestModeCoronationElsaFreezeTarget.call(
      harness,
      { type: "freeze", x: 20, y: 30 }
    ),
    false
  );
  assert.equal(tapped, false);
});

test("Coronation Elsa completed ice revalidates the board before both 38-count and 0.15-second taps", () => {
  for (const { frozenCount, noTraceDurationSec } of [
    { frozenCount: 38, noTraceDurationSec: 0 },
    { frozenCount: 10, noTraceDurationSec: 0.15 }
  ]) {
    let specialTargetRequested = false;
    const harness = {
      strongestModeCoronationElsaPendingExtraFreezeTap: false,
      strongestModeCoronationElsaNoTraceDurationSec: noTraceDurationSec,
      strongestModeCoronationElsaMinimumTraceCount: 4,
      boardState: {
        getFrozenNodesByKind: () => Array.from({ length: frozenCount }, (_, index) => ({ id: index }))
      },
      getStrongestModeCoronationElsaSkillSummary: () => ({ chainCount: 4 }),
      findStrongestModeCoronationElsaAnyTraceChain: () => [{ id: 1 }, { id: 2 }, { id: 3 }],
      findStrongestSpecialTapTarget() {
        specialTargetRequested = true;
        return { type: "freeze", x: 20, y: 30 };
      }
    };

    assert.equal(
      Game.prototype.tryTapStrongestModeCoronationElsaCompletedIce.call(harness),
      false
    );
    assert.equal(specialTargetRequested, false);
  }
});

test("Coronation Elsa completed-ice path cannot bypass physical ICE_TAP_READY", () => {
  let tapCount = 0;
  const harness = {
    strongestModeCoronationElsaPendingExtraFreezeTap: false,
    strongestModeCoronationElsaNoTraceDurationSec: 0.2,
    strongestModeCoronationElsaMinimumTraceCount: 4,
    strongestModeCoronationElsaPendingTapPrediction: null,
    boardState: { getFrozenNodesByKind: () => Array.from({ length: 38 }, (_, id) => ({ id })) },
    getStrongestModeCoronationElsaSkillSummary: () => ({ chainCount: 5 }),
    findStrongestModeCoronationElsaAnyTraceChain: () => [],
    findStrongestSpecialTapTarget: () => ({ type: "freeze", x: 20, y: 30, target: { id: "ice" } }),
    planStrongestModeCoronationElsaAction: () => ({ plan: { action: "tap" }, chain: [], tapTarget: { id: "ice" } }),
    evaluateStrongestModeCoronationElsaIceTapReadiness: () => ({ ready: false }),
    inputRouter: { handleTap: () => { tapCount += 1; return true; } },
    tryTapStrongestModeCoronationElsaFreezeTarget(specialTarget, options) {
      return Game.prototype.tryTapStrongestModeCoronationElsaFreezeTarget.call(this, specialTarget, options);
    }
  };
  assert.equal(Game.prototype.tryTapStrongestModeCoronationElsaCompletedIce.call(harness), false);
  assert.equal(tapCount, 0);
});

test("Coronation Elsa common ice-tap path taps only after confirming no legal trace", () => {
  const taps = [];
  const harness = {
    strongestModeCoronationElsaNoChainFrames: 12,
    strongestModeCoronationElsaNoTraceDurationSec: 0.2,
    strongestModeCoronationElsaStopLogged: true,
    strongestModeCoronationElsaPendingExtraFreezeTap: true,
    strongestModeCoronationElsaSuppressRelaxedFallback: true,
    strongestModeCoronationElsaSuppressSpecialTapFrames: 3,
    strongestModeCoronationElsaNoFreezeTargetWaitFrames: 4,
    strongestModeCoronationElsaEarlyFreezeTapWaitFrames: 5,
    strongestModeCoronationElsaUnsafeFreezeTapWaitFrames: 6,
    findStrongestModeCoronationElsaAnyTraceChain: () => [],
    evaluateStrongestModeCoronationElsaIceTapReadiness: () => ({ ready: true }),
    inputRouter: {
      handleTap(pos) {
        taps.push(pos);
        return true;
      }
    }
  };

  assert.equal(
    Game.prototype.tryTapStrongestModeCoronationElsaFreezeTarget.call(
      harness,
      { type: "freeze", x: 20, y: 30 }
    ),
    true
  );
  assert.deepEqual(taps, [{ x: 20, y: 30 }]);
  assert.equal(harness.strongestModeCoronationElsaNoChainFrames, 0);
  assert.equal(harness.strongestModeCoronationElsaNoTraceDurationSec, 0);
  assert.equal(harness.strongestModeCoronationElsaPendingExtraFreezeTap, false);
});

const makeCoronationElsaIceTapReadinessHarness = ({ moving = true } = {}) => {
  const ice = { id: "ice", x: 150, y: 420, vx: 0, vy: 0, radius: 29, type: { id: "red" } };
  const falling = { id: "falling", x: 155, y: moving ? 380 : 190, vx: 0, vy: moving ? 14 : 0, radius: 29, type: { id: "blue" } };
  const nodes = [ice, falling];
  const flowStates = new Map([
    ["ice", { settled: true, stableSupport: true }],
    ["falling", moving
      ? { settled: false, activeInflow: true, inflowUnsafe: true, dynamicSupport: true }
      : { settled: true, stableSupport: true }]
  ]);
  const frozenIds = new Set(["ice"]);
  const boardState = {
    hasBubble: () => false,
    isFrozen: (node) => frozenIds.has(node.id),
    hasFreezeKind: (node, kind) => kind === "coronationElsa" && frozenIds.has(node.id),
    getFrozenEntriesByKind: (node, kind) => (
      kind === "coronationElsa" && frozenIds.has(node.id)
        ? [{ freezeKind: kind, correctionType: "correction_0" }]
        : []
    ),
    getFrozenNodesByKind: () => [ice],
    getResolvedType: (node) => node.type,
    getEffectiveRadius: (node) => node.radius,
    findFrozenGroupAt: () => ice
  };
  const harness = Object.assign(Object.create(Game.prototype), {
    tsums: nodes,
    boardState,
    selectedSkillLevel: 6,
    myTsum: { id: "coronationElsa" },
    elapsed: 10,
    strongestModeCoronationElsaFreezeRevision: 1,
    strongestModeCoronationElsaPhysicsStepCount: 10,
    strongestModeCoronationElsaTemporalPositions: new Map([["falling", { x: 155, y: moving ? 365 : 190 }]]),
    strongestModeCoronationElsaIceTapReadinessState: null,
    coronationElsaDebug: false,
    isTsumInPlayArea: () => true,
    getBodyRadius: (node) => node.radius,
    isMyTsumTypeId: (typeId) => typeId === "red",
    getActiveSkillSession: () => ({ id: "session-1" }),
    getStrongestModeCoronationElsaFlowSafetyContext: () => ({
      safePlayableY: 220,
      lowerPlayableNodeCount: 45,
      lowerBoardFilled: true
    }),
    getStrongestModeCoronationElsaFlowSafetyState(node) {
      return {
        spawnAgeSec: 10,
        recentSpawn: false,
        upperInflow: false,
        activeInflow: false,
        inflowUnsafe: false,
        dynamicSupport: false,
        genuineFallSpace: false,
        ...(flowStates.get(node.id) || {})
      };
    },
    getStrongestModeCoronationElsaSkillSummary: () => null
  });
  return { harness, ice, falling, flowStates };
};

test("Coronation Elsa ICE_TAP_READY blocks planValidated TAP after four traces while upper ice-relevant motion remains", () => {
  const { harness, ice } = makeCoronationElsaIceTapReadinessHarness();
  let tapCount = 0;
  Object.assign(harness, {
    strongestModeCoronationElsaSettleOpportunityCycle: { traceCount: 4 },
    strongestModeCoronationElsaPendingTapPrediction: { effectiveClearCount: 8 },
    inputRouter: { handleTap: () => { tapCount += 1; return true; } }
  });
  assert.equal(Game.prototype.tryTapStrongestModeCoronationElsaFreezeTarget.call(
    harness,
    { type: "freeze", x: ice.x, y: ice.y, target: ice },
    { planValidated: true }
  ), false);
  assert.equal(tapCount, 0);
  assert.equal(harness.strongestModeCoronationElsaPendingTapPrediction, null);
  assert.equal(harness.strongestModeCoronationElsaIceTapReadinessState.lastResult.activeInflowCount, 1);
});

test("Coronation Elsa ICE_TAP_READY requires one distinct stable physics tick after motion", () => {
  const { harness, ice, falling, flowStates } = makeCoronationElsaIceTapReadinessHarness();
  const target = { type: "freeze", x: ice.x, y: ice.y, target: ice };
  const blocked = Game.prototype.evaluateStrongestModeCoronationElsaIceTapReadiness.call(harness, target);
  assert.equal(blocked.ready, false);
  harness.strongestModeCoronationElsaPhysicsStepCount += 1;
  const stillMoving = Game.prototype.evaluateStrongestModeCoronationElsaIceTapReadiness.call(harness, target);
  assert.equal(stillMoving.ready, false);
  assert.equal(stillMoving.stablePhysicsTicks, 0);

  falling.vy = 0;
  flowStates.set("falling", { settled: true, stableSupport: true });
  harness.strongestModeCoronationElsaTemporalPositions = new Map([["falling", { x: falling.x, y: falling.y }]]);
  harness.strongestModeCoronationElsaPhysicsStepCount += 1;
  const ready = Game.prototype.evaluateStrongestModeCoronationElsaIceTapReadiness.call(harness, target);
  assert.equal(ready.ready, true);
  assert.equal(ready.stablePhysicsTicks, 1);
  const duplicate = Game.prototype.evaluateStrongestModeCoronationElsaIceTapReadiness.call(harness, target);
  assert.equal(duplicate, ready);
});

test("Coronation Elsa ICE_TAP_READY adds no fixed wait to an initially stable board", () => {
  const { harness, ice } = makeCoronationElsaIceTapReadinessHarness({ moving: false });
  const ready = Game.prototype.evaluateStrongestModeCoronationElsaIceTapReadiness.call(harness, {
    type: "freeze", x: ice.x, y: ice.y, target: ice
  });
  assert.equal(ready.ready, true);
  assert.equal(ready.initiallyStable, true);
  assert.equal(ready.stablePhysicsTicks, 0);
});

test("Coronation Elsa consumes moving ice after 100ms without restarting for component or refill changes", () => {
  const { harness, ice, falling } = makeCoronationElsaIceTapReadinessHarness();
  const target = { type: "freeze", target: ice };
  assert.equal(harness.evaluateStrongestModeCoronationElsaIceTapReadiness(target).ready, false);
  harness.elapsed += 0.06;
  harness.strongestModeCoronationElsaPhysicsStepCount += 1;
  harness.strongestModeCoronationElsaFreezeRevision += 1;
  falling.y += 2;
  assert.equal(harness.evaluateStrongestModeCoronationElsaIceTapReadiness(target).ready, false);
  // Expiry must work even if physics did not advance on this call.
  harness.elapsed += 0.04;
  const ready = harness.evaluateStrongestModeCoronationElsaIceTapReadiness(target);
  assert.equal(ready.ready, true);
  assert.equal(ready.physicallyReady, false);
  assert.equal(ready.waitLimitReached, true);
  assert.ok(Math.abs(ready.waitElapsedMs - 100) < 1e-6);
  ice.removing = true;
  assert.equal(harness.evaluateStrongestModeCoronationElsaIceTapReadiness(target).ready, false);
});

test("Coronation Elsa ice wait starts fresh for a new skill session", () => {
  const { harness, ice } = makeCoronationElsaIceTapReadinessHarness();
  const target = { type: "freeze", target: ice };
  harness.evaluateStrongestModeCoronationElsaIceTapReadiness(target);
  harness.elapsed += 0.15;
  harness.getActiveSkillSession = () => ({ id: "new-session" });
  const result = harness.evaluateStrongestModeCoronationElsaIceTapReadiness(target);
  assert.equal(result.ready, false);
  assert.equal(result.waitElapsedMs, 0);
});

test("Coronation Elsa commits planned identities when smaller overlapping Tsums would intercept coordinate input", () => {
  const planned = [
    { id: "a", x: 100, y: 300, type: { id: "red" } },
    { id: "b", x: 101, y: 300, type: { id: "red" } },
    { id: "c", x: 102, y: 300, type: { id: "red" } }
  ];
  const intercept = { id: "intercept", x: 101, y: 299.9, type: { id: "red" } };
  let committed;
  const harness = Object.assign(Object.create(Game.prototype), {
    myTsum: { id: "coronationElsa" },
    tsums: [intercept, ...planned],
    boardState: { getResolvedType: (node) => node.type },
    getActiveSkillSession: () => ({ id: "session" }),
    isStrongestModeBusy: () => false,
    validateStrongestModeCoronationElsaPlannedChain: (chain) => ({ valid: chain.every((node) => !node.removing) }),
    isGameplayInputLocked: () => false,
    getChainBehaviorForStart: () => ({ allowedTypeIds: new Set(["red"]) }),
    getStrongestModeCoronationElsaSkillSummary: () => null,
    noteAction() {},
    skillRuntime: {
      dispatchChainStart() { assert.fail("exact Coronation chain must not use coordinate input"); },
      dispatchDrag() { assert.fail("exact Coronation chain must not use coordinate input"); }
    },
    inputRouter: { handleChainCommit(chain) { committed = chain; return true; } },
    flushPostChainCleanup() {}
  });
  assert.equal(harness.performStrongestModeChain(planned), true);
  assert.deepEqual(committed, planned);
  assert.equal(intercept.inChain, undefined);
  assert.ok(planned.every((node) => node.inChain === false));
  planned[1].removing = true;
  committed = null;
  assert.equal(harness.performStrongestModeChain(planned), false);
  assert.equal(committed, null);
});

test("InputRouter taps the selected Coronation ice identity and rejects its removal rather than switching components", () => {
  const selected = { id: "selected", x: 100, y: 400 };
  const intercept = { id: "intercept", x: 100, y: 399 };
  let tapped;
  const router = Object.assign(Object.create(InputRouter.prototype), {
    game: {
      tsums: [intercept, selected], myTsum: { id: "red" },
      getLiveTsumCount: () => 2,
      pushCodexDebugLog() {}, logCodexCoronationPayload() {}
    },
    board: {
      findFrozenGroupAt: () => intercept,
      hasFreezeKind: () => true,
      getFrozenEntry: () => ({ freezeKind: "generic" }),
      getFrozenTapInfo(node) { tapped = node; return { targets: [node] }; }
    },
    clear: { beginClear: () => true }
  });
  assert.equal(router.handleTap({ x: 100, y: 400 }, { frozenTarget: selected }), true);
  assert.equal(tapped, selected);
  selected.removing = true;
  tapped = null;
  assert.equal(router.handleTap({ x: 100, y: 400 }, { frozenTarget: selected }), false);
  assert.equal(tapped, null);
});

test("Coronation Elsa InputRouter cannot bypass ICE_TAP_READY", () => {
  const frozen = { id: "ice", x: 100, y: 400 };
  let tapInfoRequested = false;
  const router = Object.assign(Object.create(InputRouter.prototype), {
    game: {
      strongestModeEnabled: true,
      myTsum: { id: "coronationElsa" },
      getActiveSkillSession: () => null,
      evaluateStrongestModeCoronationElsaIceTapReadiness: () => ({ ready: false })
    },
    board: {
      findFrozenGroupAt: () => frozen,
      getFrozenEntry: () => ({ freezeKind: "coronationElsa" }),
      getFrozenTapInfo() {
        tapInfoRequested = true;
        return { targets: [frozen] };
      }
    }
  });
  assert.equal(InputRouter.prototype.handleTap.call(router, { x: 100, y: 400 }), false);
  assert.equal(tapInfoRequested, false);
});

const makeCoronationElsaStepHarness = () => ({
  myTsum: { id: "coronationElsa" },
  strongestModeCoronationElsaPendingExtraFreezeTap: false,
  strongestModeCoronationElsaAfterChainTimer: 0,
  strongestModeCoronationElsaNoTraceDurationSec: 0,
  strongestModeCoronationElsaNoChainFrames: 10,
  strongestModeCoronationElsaFreezeTapDelayFrames: 10,
  strongestModeCoronationElsaMinimumTraceCount: 4,
  strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap: 35,
  strongestModeCoronationElsaMinFrozenBeforeLowPlayableTap: 25,
  strongestModeCoronationElsaSuppressSpecialTapFrames: 0,
  strongestModeCoronationElsaNoFreezeTargetWaitFrames: 0,
  strongestModeCoronationElsaEarlyFreezeTapWaitFrames: 0,
  strongestModeCoronationElsaUnsafeFreezeTapWaitFrames: 0,
  isStrongestModeBusy: () => false,
  isSkillReadyForActivation: () => false,
  tryPerformStrongestModeFeverBombCancel: () => false,
  getActiveSkillSession: (id) => (id === "coronationElsa" ? {} : null),
  getJudyNickSession: () => null,
  tryTapStrongestModeJudyNickJudyBubble: () => false,
  normalizeStrongestModeBombCount: () => false,
  shouldWaitForCoronationElsaRecentSpawnsToSettle: () => false,
  getStrongestModeCoronationElsaSkillSummary: () => ({ chainCount: 4 }),
  performStrongestModeChains: () => false,
  countStrongestModePlayableNodesBelowCeiling: () => 45,
  boardState: { getFrozenNodesByKind: () => Array.from({ length: 35 }, (_, index) => ({ id: index })) },
  recordStrongestModeCoronationElsaPlayableLowWait: () => {},
  recordStrongestModeCoronationElsaNoChainCandidate: () => {},
  shouldWaitForStrongestModeCoronationElsaEarlyFreezeTap: () => false,
  shouldWaitForStrongestModeCoronationElsaUnsafeFreezeTap: () => false,
  getStrongestModeCoronationElsaNoChainDiagnostics: () => ({}),
  shouldWaitForStrongestModeCoronationElsaNoFreezeTarget: () => false
});

test("Coronation Elsa planner always traces before attempting remaining ice", () => {
  const chain = [{ id: 1 }, { id: 2 }, { id: 3 }];
  let performedChain = null;
  let iceGuardCalled = false;
  const harness = {
    ...makeCoronationElsaStepHarness(),
    planStrongestModeCoronationElsaAction: () => ({
      plan: { action: "trace" },
      chain,
      tapTarget: null
    }),
    isStrongestModeCoronationElsaPlannedChainValid: () => true,
    performStrongestModeChains(selected) {
      performedChain = selected;
      return true;
    },
    findStrongestSpecialTapTarget: () => ({ type: "freeze", x: 20, y: 30 }),
    tryTapStrongestModeCoronationElsaFreezeTarget() {
      iceGuardCalled = true;
      return true;
    }
  };

  assert.equal(Game.prototype.performStrongestModeStep.call(harness), true);
  assert.equal(performedChain, chain);
  assert.equal(iceGuardCalled, false);
});

test("Coronation Elsa outer step does not double-count traces reported by the executor", () => {
  const chain = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const harness = {
    ...makeCoronationElsaStepHarness(),
    strongestModeCoronationElsaSettleOpportunityCycle: { traceCount: 1 },
    planStrongestModeCoronationElsaAction: () => ({ plan: { action: "trace" }, chain, tapTarget: null }),
    isStrongestModeCoronationElsaPlannedChainValid: () => true,
    performStrongestModeChains(_chain, { stats }) {
      stats.performedLengths.push(3, 3);
      return true;
    }
  };
  assert.equal(Game.prototype.performStrongestModeStep.call(harness), true);
  assert.equal(harness.strongestModeCoronationElsaSettleOpportunityCycle.traceCount, 1);
});

test("Coronation Elsa settle opportunity WAIT performs no trace or ice tap and retries on the next frame", () => {
  let planCalls = 0;
  let chainCalls = 0;
  let tapCalls = 0;
  const harness = {
    ...makeCoronationElsaStepHarness(),
    planStrongestModeCoronationElsaAction() {
      planCalls += 1;
      return {
        plan: { action: "wait", waitReason: STRONGEST_MODE_CORONATION_ELSA_SETTLE_OPPORTUNITY_WAIT_REASON },
        chain: [],
        tapTarget: { id: "ice", x: 20, y: 30 }
      };
    },
    performStrongestModeChains() {
      chainCalls += 1;
      return true;
    },
    tryTapStrongestModeCoronationElsaFreezeTarget() {
      tapCalls += 1;
      return true;
    }
  };

  assert.equal(Game.prototype.performStrongestModeStep.call(harness), false);
  assert.equal(Game.prototype.performStrongestModeStep.call(harness), false);
  assert.equal(planCalls, 2);
  assert.equal(chainCalls, 0);
  assert.equal(tapCalls, 0);
});

test("Coronation Elsa cancels a blocked TAP and traces when the next post-physics plan finds a safe chain", () => {
  const chain = [{ id: "a" }, { id: "b" }, { id: "c" }];
  let planCalls = 0;
  let tapCalls = 0;
  let traced = false;
  const harness = {
    ...makeCoronationElsaStepHarness(),
    planStrongestModeCoronationElsaAction() {
      planCalls += 1;
      if (planCalls <= 2) {
        return { plan: { action: "tap", terminal: { effectiveClearCount: 8 } }, chain: [], tapTarget: { id: "ice", x: 20, y: 30 } };
      }
      return { plan: { action: "trace" }, chain, tapTarget: null };
    },
    tryTapStrongestModeCoronationElsaFreezeTarget() {
      tapCalls += 1;
      return false;
    },
    isStrongestModeCoronationElsaPlannedChainValid: () => true,
    performStrongestModeChains() {
      traced = true;
      return true;
    }
  };
  assert.equal(Game.prototype.performStrongestModeStep.call(harness), false);
  assert.equal(Game.prototype.performStrongestModeStep.call(harness), true);
  assert.equal(tapCalls, 1);
  assert.equal(traced, true);
});

test("Coronation Elsa planner immediately taps only after a second no-trace confirmation", () => {
  const target = { id: "ice", x: 20, y: 30 };
  let guardedTarget = null;
  let planCalls = 0;
  const harness = {
    ...makeCoronationElsaStepHarness(),
    planStrongestModeCoronationElsaAction: () => {
      planCalls += 1;
      return {
        plan: { action: "tap", terminal: { effectiveClearCount: 8, rawCoins: 2 } },
        chain: [],
        tapTarget: target
      };
    },
    tryTapStrongestModeCoronationElsaFreezeTarget(selected) {
      guardedTarget = selected;
      return true;
    }
  };

  assert.equal(Game.prototype.performStrongestModeStep.call(harness), true);
  assert.equal(planCalls, 2);
  assert.deepEqual(guardedTarget, {
    type: "freeze",
    x: 20,
    y: 30,
    target,
    effectCount: 8
  });
});

test("Coronation Elsa discards an invalid planned route and replans once from the live board", () => {
  const staleChain = [{ id: "stale-1" }, { id: "stale-2" }, { id: "stale-3" }];
  const freshChain = [{ id: "fresh-1" }, { id: "fresh-2" }, { id: "fresh-3" }];
  let planCalls = 0;
  let performedChain = null;
  const harness = {
    ...makeCoronationElsaStepHarness(),
    planStrongestModeCoronationElsaAction() {
      planCalls += 1;
      return {
        plan: { action: "trace" },
        chain: planCalls === 1 ? staleChain : freshChain,
        tapTarget: null
      };
    },
    isStrongestModeCoronationElsaPlannedChainValid: (chain) => chain === freshChain,
    performStrongestModeChains(chain) {
      performedChain = chain;
      return true;
    }
  };

  assert.equal(Game.prototype.performStrongestModeStep.call(harness), true);
  assert.equal(planCalls, 2);
  assert.equal(performedChain, freshChain);
});

test("Coronation Elsa planner cache separates freeze support from chain geometry", () => {
  const frozenIds = new Set();
  const tsums = [
    { id: "a", x: 100, y: 300, vx: 0, vy: 0, radius: 26, type: { id: "elsa" } },
    { id: "b", x: 150, y: 300, vx: 0, vy: 0, radius: 26, type: { id: "elsa" } },
    { id: "c", x: 200, y: 300, vx: 0, vy: 0, radius: 26, type: { id: "elsa" } }
  ];
  const harness = {
    tsums,
    strongestModeCoronationElsaPlannerFrameRevision: 1,
    strongestModeCoronationElsaFreezeRevision: 0,
    boardState: {
      getResolvedType: (node) => node.type,
      hasBubble: () => false,
      isFrozen: (node) => frozenIds.has(node.id)
    },
    getBodyRadius: (node) => node.radius,
    isTsumInPlayArea: () => true,
    getChainBehaviorForStart: () => ({ allowedTypeIds: new Set(["elsa"]), unlimitedDistance: false }),
    isBodyMotionLocked: () => false,
    isBodySettled: () => true
  };

  const initial = Game.prototype.getCoronationElsaPlannerCacheKeys.call(harness);
  frozenIds.add("a");
  harness.strongestModeCoronationElsaFreezeRevision += 1;
  const freezeOnly = Game.prototype.getCoronationElsaPlannerCacheKeys.call(harness);
  assert.equal(freezeOnly.geometryKey, initial.geometryKey);
  assert.notEqual(freezeOnly.supportKey, initial.supportKey);

  tsums[0].x += 1;
  const moved = Game.prototype.getCoronationElsaPlannerCacheKeys.call(harness);
  assert.notEqual(moved.geometryKey, freezeOnly.geometryKey);
  assert.notEqual(moved.supportKey, freezeOnly.supportKey);
});

test("Coronation Elsa validation token reuses context only while its revision is current", () => {
  const chain = [
    { id: "a", x: 100, y: 300 },
    { id: "b", x: 150, y: 300 },
    { id: "c", x: 200, y: 300 }
  ];
  const cachedValidation = Object.freeze({ valid: true, reason: null, unsafeNewlyFrozenCount: 0 });
  const snapshotNodes = chain.map((node, index) => ({
    ...node,
    index,
    dead: false,
    removing: false,
    inPlay: true
  }));
  const context = Object.freeze({
    snapshot: Object.freeze({
      nodes: Object.freeze(snapshotNodes),
      indexById: Object.freeze({ a: 0, b: 1, c: 2 }),
      lineRadius: 1,
      surroundRadius: 1,
      inflowUnsafeMask: 0n,
      activeInflowMask: 0n,
      otherFrozenMask: 0n,
      initialState: Object.freeze({ frozenMask: 0n, freezeLayerCounts: Object.freeze([0, 0, 0]) })
    }),
    initialState: Object.freeze({ frozenMask: 0n, freezeLayerCounts: Object.freeze([0, 0, 0]) }),
    revision: Object.freeze({ frameRevision: 1, freezeRevision: 0 })
  });
  Object.defineProperty(chain, "strongestModeCoronationElsaValidationToken", {
    value: Object.freeze({ context, revision: context.revision, validation: cachedValidation })
  });
  let contextBuilds = 0;
  const harness = {
    strongestModeCoronationElsaPlannerFrameRevision: 1,
    strongestModeCoronationElsaFreezeRevision: 0,
    getStrongestModeChainNodes: () => chain,
    getChainBehaviorForStart: () => ({ allowedTypeIds: new Set(["elsa"]) }),
    canConnectWithChainRule: () => true,
    isCoronationElsaPlannerRevisionCurrent: Game.prototype.isCoronationElsaPlannerRevisionCurrent,
    buildCoronationElsaPlannerContext: () => {
      contextBuilds += 1;
      return context;
    }
  };

  assert.equal(Game.prototype.validateStrongestModeCoronationElsaPlannedChain.call(harness, chain), cachedValidation);
  assert.equal(Game.prototype.validateStrongestModeCoronationElsaPlannedChain.call(harness, chain), cachedValidation);
  assert.equal(contextBuilds, 0);

  harness.strongestModeCoronationElsaPlannerFrameRevision = 2;
  const refreshed = Game.prototype.validateStrongestModeCoronationElsaPlannedChain.call(harness, chain);
  assert.equal(refreshed.valid, true);
  assert.equal(contextBuilds, 1);
});

test("Coronation Elsa records one WAIT episode and releases it to a safe trace", () => {
  const summary = {
    waitForInflowCount: 0,
    waitForInflowTotalDurationSec: 0,
    waitForInflowMinDurationSec: null,
    waitForInflowMaxDurationSec: 0,
    waitForInflowToSafeTraceCount: 0
  };
  const logs = [];
  const harness = {
    elapsed: 4,
    strongestModeCoronationElsaInflowWaitStartedAt: null,
    getStrongestModeCoronationElsaSkillSummary: () => summary,
    logCodexCoronationPayload(prefix, payload) {
      logs.push({ prefix, payload });
    }
  };

  Game.prototype.recordStrongestModeCoronationElsaPlannerDecision.call(harness, {
    action: "wait",
    diagnostics: { activeInflowNodeCount: 3 }
  });
  harness.elapsed = 4.1;
  Game.prototype.recordStrongestModeCoronationElsaPlannerDecision.call(harness, {
    action: "wait",
    diagnostics: { activeInflowNodeCount: 2 }
  });
  harness.elapsed = 4.25;
  Game.prototype.recordStrongestModeCoronationElsaPlannerDecision.call(harness, {
    action: "trace",
    diagnostics: { safeTraceCandidateCount: 1 }
  });

  assert.equal(summary.waitForInflowCount, 1);
  assert.equal(summary.waitForInflowTotalDurationSec, 0.25);
  assert.equal(summary.waitForInflowMinDurationSec, 0.25);
  assert.equal(summary.waitForInflowMaxDurationSec, 0.25);
  assert.equal(summary.waitForInflowToSafeTraceCount, 1);
  assert.equal(harness.strongestModeCoronationElsaInflowWaitStartedAt, null);
  assert.deepEqual(logs.map((entry) => entry.payload.event), ["start", "release"]);
  assert.equal(logs[1].payload.releasedTo, "trace");
});

test("Coronation Elsa records opportunity telemetry separately from inflow waits", () => {
  const summary = {
    opportunityWaitCount: 0,
    opportunityWaitCompletedCount: 0,
    opportunityWaitTotalDurationMs: 0,
    opportunityWaitMinDurationMs: null,
    opportunityWaitMaxDurationMs: 0,
    opportunityWaitReleaseReasonCounts: {},
    opportunityWaitRootCandidateIncreasedCount: 0,
    opportunityWaitRootSafeCandidateIncreasedCount: 0,
    opportunityWaitMaxAdditionalTracesIncreasedCount: 0,
    opportunityWaitSameWaveSuppressedCount: 0
  };
  const harness = {
    elapsed: 5,
    strongestModeCoronationElsaSettleWaveId: 2,
    strongestModeCoronationElsaOpportunitySuppressionRecordedWaveId: null,
    strongestModeCoronationElsaInflowWaitStartedAt: null,
    strongestModeCoronationElsaInflowWaitReason: null,
    getStrongestModeCoronationElsaSkillSummary: () => summary,
    logCodexCoronationPayload() {}
  };
  Game.prototype.recordStrongestModeCoronationElsaOpportunityDecision.call(harness, {
    event: { type: "start", waveId: 2 },
    plan: { action: "wait" },
    suppressedSameWave: false
  }, { diagnostics: {} });
  Game.prototype.recordStrongestModeCoronationElsaPlannerDecision.call(harness, {
    action: "wait",
    waitReason: STRONGEST_MODE_CORONATION_ELSA_SETTLE_OPPORTUNITY_WAIT_REASON,
    diagnostics: {}
  });
  assert.equal(harness.strongestModeCoronationElsaInflowWaitStartedAt, null);

  Game.prototype.recordStrongestModeCoronationElsaOpportunityDecision.call(harness, {
    event: {
      type: "release",
      releaseReason: "MAX_ADDITIONAL_TRACES_IMPROVED",
      durationMs: 50,
      rootCandidateCountIncreased: true,
      rootSafeCandidateCountIncreased: true,
      maxAdditionalTracesIncreased: true
    },
    plan: { action: "trace" },
    suppressedSameWave: false
  }, { diagnostics: {} });
  assert.equal(summary.opportunityWaitCount, 1);
  assert.equal(summary.opportunityWaitCompletedCount, 1);
  assert.equal(summary.opportunityWaitTotalDurationMs, 50);
  assert.equal(summary.opportunityWaitMinDurationMs, 50);
  assert.equal(summary.opportunityWaitMaxDurationMs, 50);
  assert.equal(summary.opportunityWaitReleaseReasonCounts.MAX_ADDITIONAL_TRACES_IMPROVED, 1);
  assert.equal(summary.opportunityWaitRootCandidateIncreasedCount, 1);
  assert.equal(summary.opportunityWaitRootSafeCandidateIncreasedCount, 1);
  assert.equal(summary.opportunityWaitMaxAdditionalTracesIncreasedCount, 1);
});

test("Coronation Elsa replans the second trace in the same step and stops after two", () => {
  const firstChain = [{ id: "first-1" }, { id: "first-2" }, { id: "first-3" }];
  const secondChain = [{ id: "second-1" }, { id: "second-2" }, { id: "second-3" }];
  firstChain.strongestModeCoronationElsaSource = "planner";
  secondChain.strongestModeCoronationElsaSource = "planner";
  const performed = [];
  const observedTraceCounts = [];
  let replans = 0;
  const harness = {
    myTsum: { id: "coronationElsa" },
    strongestModeMaxChainsPerStep: 2,
    strongestModeCoronationElsaAfterChainDelay: 0.1,
    isStrongestModeBusy: () => false,
    canQueueChainDuringActiveClear: () => false,
    getActiveSkillSession: () => ({}),
    getStrongestModeCoronationElsaSkillSummary: () => null,
    strongestModeCoronationElsaSettleOpportunityCycle: { traceCount: 0 },
    resetStrongestModeCoronationElsaIceTapReadiness() {},
    performStrongestModeChain(chain, options) {
      performed.push(chain);
      options.result.committedLength = chain.length;
      return true;
    },
    findStrongestModeChain() {
      replans += 1;
      observedTraceCounts.push(this.strongestModeCoronationElsaSettleOpportunityCycle.traceCount);
      return secondChain;
    }
  };

  assert.equal(Game.prototype.performStrongestModeChains.call(harness, firstChain), true);
  assert.deepEqual(performed, [firstChain, secondChain]);
  assert.equal(replans, 1);
  assert.deepEqual(observedTraceCounts, [1]);
  assert.equal(harness.strongestModeCoronationElsaSettleOpportunityCycle.traceCount, 2);
});

const makeCoronationElsaNode = (id, x, y) => ({
  id,
  x,
  y,
  dead: false,
  removing: false,
  clearOccupying: false,
  inChain: false,
  type: { id: "test" }
});

const makeCoronationElsaPreviewHarness = ({ nodes, chainsByStart, frozenNodes = [], committedTraceCount = 0 }) => ({
  tsums: [...nodes, ...frozenNodes],
  selectedSkillLevel: 6,
  strongestModeCoronationElsaMinimumTraceCount: 4,
  boardState: {
    getFrozenNodesByKind: () => frozenNodes,
    getResolvedType: (node) => node.type
  },
  getStrongestModeChainNodes: () => nodes,
  getStrongestModeCoronationElsaSkillSummary: () => ({ chainCount: committedTraceCount }),
  getChainBehaviorForStart(start) {
    return chainsByStart.has(start.id) ? { allowedTypeIds: new Set(["test"]) } : null;
  },
  canConnectWithChainRule: () => true,
  findStrongestModeGreedyChain(start) {
    return chainsByStart.get(start.id) || [];
  },
  isStrongestModeCoronationElsaEdgeStart: Game.prototype.isStrongestModeCoronationElsaEdgeStart,
  getStrongestModeCoronationElsaStartDirections: Game.prototype.getStrongestModeCoronationElsaStartDirections,
  getStrongestModeCoronationElsaDirectionalGeometry: Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry,
  findStrongestModeCoronationElsaBestPreviewChain: Game.prototype.findStrongestModeCoronationElsaBestPreviewChain,
  findStrongestModeCoronationElsaDirectionalChains(
    start,
    nodes,
    rule,
    maxLength,
    direction,
    adjacency,
    geometryOptions
  ) {
    const entry = chainsByStart.get(start.id);
    const availableIds = new Set(nodes.map((node) => node.id));
    if (
      !entry ||
      entry.direction !== direction ||
      !entry.chain.every((node) => availableIds.has(node.id))
    ) {
      return [];
    }
    const geometry = Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry.call(
      this,
      entry.chain,
      direction,
      geometryOptions
    );
    return geometry?.valid ? [{ chain: entry.chain, geometry, searchScore: entry.searchScore || 0 }] : [];
  },
  isTsumInPlayArea: () => true
});

const makeCoronationElsaPracticalStableHarness = () => ({
  elapsed: 1,
  strongestModeCoronationElsaPracticalStableMinSpawnAgeSec: 0.3,
  strongestModeCoronationElsaPracticalStableVelocityThreshold: 1,
  boardState: {
    isFrozen: () => false,
    hasBubble: () => false
  },
  isTsumInPlayArea: () => true,
  getStrongestModeCoronationElsaSafePlayableY: () => 220
});

test("Coronation Elsa practical stability accepts non-contact Tsums at 1 velocity", () => {
  const harness = makeCoronationElsaPracticalStableHarness();
  const tsum = {
    ...makeCoronationElsaNode("practical-stable", 207, 360),
    vx: 1,
    vy: -1,
    spawnedAtElapsed: 0,
    isSettled: () => false
  };

  assert.equal(
    Game.prototype.isStrongestModeCoronationElsaPracticalStableTsum.call(harness, tsum),
    true
  );
  assert.equal(
    Game.prototype.isStrongestModeCoronationElsaPracticalStableTsum.call(harness, { ...tsum, vx: 1.0001 }),
    false
  );
  assert.equal(
    Game.prototype.isStrongestModeCoronationElsaPracticalStableTsum.call(harness, {
      ...tsum,
      vx: 0,
      vy: 0,
      spawnedAtElapsed: harness.elapsed - 0.299
    }),
    false
  );
});

test("Coronation Elsa active inflow excludes a moving Tsum already supported from below", () => {
  const supportY = FIELD_BOTTOM - 29;
  const moving = { id: "moving", x: 150, y: supportY - 58, vx: 2, vy: 2, radius: 29, spawnedAtElapsed: 0 };
  const support = { id: "support", x: 150, y: supportY, vx: 0, vy: 0, radius: 29, spawnedAtElapsed: 0 };
  const harness = {
    elapsed: 1,
    strongestModeCoronationElsaPracticalStableMinSpawnAgeSec: 0.3,
    strongestModeCoronationElsaPracticalStableVelocityThreshold: 1,
    strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap: 35,
    isTsumInPlayArea: () => true,
    boardState: { isFrozen: () => false, hasBubble: () => false },
    getBodyRadius: (body) => body.radius,
    getBodyCollisionX: (body) => body.x,
    getBodyCollisionY: (body) => body.y,
    getFieldFloorY: () => FIELD_BOTTOM,
    getPhysicsBodies: () => [moving, support],
    isBodySettled: () => false
  };
  const context = {
    safePlayableY: 220,
    lowerPlayableNodeCount: 45,
    lowerBoardFilled: true,
    physicsBodies: [moving, support]
  };
  const supported = Game.prototype.getStrongestModeCoronationElsaFlowSafetyState.call(harness, moving, context);

  context.physicsBodies = [moving];
  const falling = Game.prototype.getStrongestModeCoronationElsaFlowSafetyState.call(harness, moving, context);

  assert.equal(supported.supportKind, "stable");
  assert.equal(supported.inflowUnsafe, false);
  assert.equal(supported.naturalFallSpace, false);
  assert.equal(supported.activeInflow, false);
  assert.equal(falling.naturalFallSpace, true);
  assert.equal(falling.activeInflow, true);
  assert.equal(falling.inflowUnsafe, true);
});

test("Coronation Elsa marks an unsupported descending support column as dynamic inflow", () => {
  const upper = { id: "upper", x: 150, y: 260, vx: 0, vy: 2, radius: 29, spawnedAtElapsed: 0 };
  const lower = { id: "lower", x: 150, y: 318, vx: 0, vy: 2, radius: 29, spawnedAtElapsed: 0 };
  const harness = {
    elapsed: 1,
    strongestModeCoronationElsaPracticalStableMinSpawnAgeSec: 0.3,
    strongestModeCoronationElsaPracticalStableVelocityThreshold: 1,
    strongestModeCoronationElsaMinPlayableNodesBeforeFreezeTap: 35,
    isTsumInPlayArea: () => true,
    boardState: { isFrozen: () => false, hasBubble: () => false },
    getBodyRadius: (body) => body.radius,
    getBodyCollisionX: (body) => body.x,
    getBodyCollisionY: (body) => body.y,
    getFieldFloorY: () => FIELD_BOTTOM,
    getPhysicsBodies: () => [upper, lower],
    isBodySettled: () => false
  };
  const context = {
    safePlayableY: 220,
    lowerPlayableNodeCount: 20,
    lowerBoardFilled: false,
    physicsBodies: [upper, lower]
  };

  const upperState = Game.prototype.getStrongestModeCoronationElsaFlowSafetyState.call(harness, upper, context);
  const lowerState = Game.prototype.getStrongestModeCoronationElsaFlowSafetyState.call(harness, lower, context);

  assert.equal(upperState.supportKind, "dynamic");
  assert.equal(upperState.activeInflow, true);
  assert.equal(upperState.inflowUnsafe, true);
  assert.equal(lowerState.supportKind, "fall-space");
  assert.equal(lowerState.activeInflow, true);
  assert.equal(lowerState.inflowUnsafe, true);
});

test("Coronation Elsa preview rejects a chain containing a practically unstable Tsum", () => {
  const chain = [
    { ...makeCoronationElsaNode("stable-start", 20, 500), vx: 0, vy: 0, spawnedAtElapsed: 0 },
    { ...makeCoronationElsaNode("unstable-middle", 25, 440), vx: 1.0001, vy: 0, spawnedAtElapsed: 0 },
    { ...makeCoronationElsaNode("stable-end", 30, 380), vx: 0, vy: 0, spawnedAtElapsed: 0 }
  ];
  const harness = makeCoronationElsaPreviewHarness({
    nodes: chain,
    chainsByStart: new Map([[chain[0].id, { chain, direction: "vertical" }]])
  });
  Object.assign(harness, makeCoronationElsaPracticalStableHarness());
  harness.boardState = {
    ...harness.boardState,
    getFrozenNodesByKind: () => [],
    getResolvedType: (node) => node.type
  };
  harness.isStrongestModeCoronationElsaPracticalStableTsum = function practicalStable(tsum) {
    return Game.prototype.isStrongestModeCoronationElsaPracticalStableTsum.call(this, tsum);
  };

  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6,
    filterNode: (tsum) => harness.isStrongestModeCoronationElsaPracticalStableTsum(tsum)
  });

  assert.deepEqual(selected, []);
});

test("Coronation Elsa recent-spawn wait always releases at 0.7 seconds", () => {
  const recentTsum = { id: "recent", spawnedAtElapsed: 0.4, isSettled: () => false };
  const harness = {
    elapsed: 0.699,
    strongestModeCoronationElsaWaitRecentSpawnSettle: true,
    strongestModeCoronationElsaWaitStartElapsed: 0,
    strongestModeCoronationElsaNoRecentSpawnMaxWaitSec: 0.7,
    strongestModeCoronationElsaSuppressRelaxedFallback: false,
    strongestModeCoronationElsaSuppressSpecialTapFrames: 0,
    strongestModeCoronationElsaNoChainFrames: 0,
    findStrongestModeCoronationElsaSafeWaitReleaseChain: () => [],
    getStrongestModeCoronationElsaRecentSpawnedTsums: () => [recentTsum],
    getStrongestModeCoronationElsaSkillSummary: () => null,
    countStrongestModePlayableNodesBelowCeiling: () => 45,
    boardState: { getFrozenNodesByKind: () => [] },
    pushCodexDebugLog: () => {},
    logCodexCoronationPayload: () => {}
  };

  assert.equal(Game.prototype.shouldWaitForCoronationElsaRecentSpawnsToSettle.call(harness), true);
  harness.elapsed = 0.7;
  assert.equal(Game.prototype.shouldWaitForCoronationElsaRecentSpawnsToSettle.call(harness), false);
  assert.equal(harness.strongestModeCoronationElsaWaitRecentSpawnSettle, false);
});

test("Coronation Elsa edge starts include exactly two Tsum radii and exclude top-only or central starts", () => {
  const harness = {};
  const edgeBand = TSUM_RADIUS * 2;
  assert.equal(Game.prototype.isStrongestModeCoronationElsaEdgeStart.call(
    harness,
    makeCoronationElsaNode("left-limit", FIELD_LEFT + edgeBand, 300)
  ), true);
  assert.equal(Game.prototype.isStrongestModeCoronationElsaEdgeStart.call(
    harness,
    makeCoronationElsaNode("right-limit", FIELD_RIGHT - edgeBand, 300)
  ), true);
  assert.equal(Game.prototype.isStrongestModeCoronationElsaEdgeStart.call(
    harness,
    makeCoronationElsaNode("bottom-limit", 207, FIELD_BOTTOM - edgeBand)
  ), true);
  assert.equal(Game.prototype.isStrongestModeCoronationElsaEdgeStart.call(
    harness,
    makeCoronationElsaNode("outside-limit", FIELD_LEFT + edgeBand + 0.001, 300)
  ), false);
  assert.equal(Game.prototype.isStrongestModeCoronationElsaEdgeStart.call(
    harness,
    makeCoronationElsaNode("top-only", 207, 145)
  ), false);
});

test("Coronation Elsa maps bottom starts to horizontal and side starts to vertical searches", () => {
  const harness = {
    isStrongestModeCoronationElsaEdgeStart: Game.prototype.isStrongestModeCoronationElsaEdgeStart
  };
  assert.deepEqual(
    Game.prototype.getStrongestModeCoronationElsaStartDirections.call(
      harness,
      makeCoronationElsaNode("bottom", 207, FIELD_BOTTOM - 20)
    ),
    ["horizontal"]
  );
  assert.deepEqual(
    Game.prototype.getStrongestModeCoronationElsaStartDirections.call(
      harness,
      makeCoronationElsaNode("left", FIELD_LEFT + 20, 320)
    ),
    ["vertical"]
  );
  assert.deepEqual(
    Game.prototype.getStrongestModeCoronationElsaStartDirections.call(
      harness,
      makeCoronationElsaNode("corner", FIELD_LEFT + 20, FIELD_BOTTOM - 20)
    ),
    ["horizontal", "vertical"]
  );
});

test("Coronation Elsa directional geometry requires 58 pixels of progress within 35 percent tilt", () => {
  const left = makeCoronationElsaNode("left", 20, 400);
  const verticalValid = [left, makeCoronationElsaNode("vertical-valid", 40, 320)];
  const verticalTilted = [left, makeCoronationElsaNode("vertical-tilted", 55, 320)];
  const verticalShort = [left, makeCoronationElsaNode("vertical-short", 20, 343)];
  assert.equal(
    Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry.call({}, verticalValid, "vertical").valid,
    true
  );
  assert.equal(
    Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry.call({}, verticalTilted, "vertical").valid,
    false
  );
  assert.equal(
    Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry.call({}, verticalShort, "vertical").valid,
    false
  );

  const bottom = makeCoronationElsaNode("bottom", 200, 560);
  const horizontalValid = [bottom, makeCoronationElsaNode("horizontal-valid", 280, 535)];
  const horizontalTilted = [bottom, makeCoronationElsaNode("horizontal-tilted", 280, 530)];
  assert.equal(
    Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry.call({}, horizontalValid, "horizontal").valid,
    true
  );
  assert.equal(
    Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry.call({}, horizontalTilted, "horizontal").valid,
    false
  );
});

test("Coronation Elsa directional search builds a valid parallel chain from connected Tsums", () => {
  const nodes = [
    makeCoronationElsaNode("left", 20, 500),
    makeCoronationElsaNode("mid", 25, 440),
    makeCoronationElsaNode("top", 30, 380)
  ];
  const harness = {
    canConnectWithChainRule: (rule, from, to) => Math.hypot(from.x - to.x, from.y - to.y) <= 70,
    getStrongestModeCoronationElsaDirectionalGeometry: Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry,
    countStrongestModeOnwardConnections: Game.prototype.countStrongestModeOnwardConnections
  };
  const chains = Game.prototype.findStrongestModeCoronationElsaDirectionalChains.call(
    harness,
    nodes[0],
    nodes,
    { allowedTypeIds: new Set(["test"]) },
    6,
    "vertical"
  );
  assert.deepEqual(chains[0].chain.map((node) => node.id), ["left", "mid", "top"]);
  assert.equal(chains[0].geometry.valid, true);
});

test("Coronation Elsa rejects a chain whose middle Tsums snake out of the edge lane", () => {
  const chain = [
    makeCoronationElsaNode("left-start", 20, 500),
    makeCoronationElsaNode("center-detour", 207, 440),
    makeCoronationElsaNode("left-end", 25, 380)
  ];
  const geometry = Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry.call(
    {},
    chain,
    "vertical"
  );
  assert.equal(geometry.staysInEdgeLane, false);
  assert.equal(geometry.valid, false);
});

test("Coronation Elsa deterministic search keeps a connected detour inside the edge lane", () => {
  const nodes = [
    makeCoronationElsaNode("left-start", 20, 500),
    makeCoronationElsaNode("edge-detour", 55, 450),
    makeCoronationElsaNode("left-end", 25, 390)
  ];
  const allowedLinks = new Set(["left-start:edge-detour", "edge-detour:left-end"]);
  const harness = {
    canConnectWithChainRule: (rule, from, to) => allowedLinks.has(`${from.id}:${to.id}`),
    getStrongestModeCoronationElsaDirectionalGeometry: Game.prototype.getStrongestModeCoronationElsaDirectionalGeometry,
    countStrongestModeOnwardConnections: Game.prototype.countStrongestModeOnwardConnections
  };
  const chains = Game.prototype.findStrongestModeCoronationElsaDirectionalChains.call(
    harness,
    nodes[0],
    nodes,
    { allowedTypeIds: new Set(["test"]) },
    6,
    "vertical"
  );
  assert.deepEqual(chains[0].chain.map((node) => node.id), ["left-start", "edge-detour", "left-end"]);
});

test("Coronation Elsa primary search keeps endpoints within 58 pixels and allows middle Tsums within 116 pixels", () => {
  const chain = [
    makeCoronationElsaNode("primary-start", 20, 500),
    makeCoronationElsaNode("primary-middle", 100, 450),
    makeCoronationElsaNode("primary-end", 25, 390)
  ];
  const harness = makeCoronationElsaPreviewHarness({
    nodes: chain,
    chainsByStart: new Map([[chain[0].id, { chain, direction: "vertical" }]])
  });

  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });

  assert.deepEqual(selected.map((node) => node.id), chain.map((node) => node.id));
  assert.equal(selected.strongestModeCoronationElsaPlan.searchTier, "primary58");
  assert.equal(selected.strongestModeCoronationElsaPlan.intermediateEdgeBand, TSUM_RADIUS * 4);
});

test("Coronation Elsa secondary search expands endpoints to 116 pixels when primary has no candidate", () => {
  const chain = [
    makeCoronationElsaNode("secondary-start", 90, 500),
    makeCoronationElsaNode("secondary-middle", 105, 445),
    makeCoronationElsaNode("secondary-end", 95, 385)
  ];
  const harness = makeCoronationElsaPreviewHarness({
    nodes: chain,
    chainsByStart: new Map([[chain[0].id, { chain, direction: "vertical" }]])
  });

  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });

  assert.deepEqual(selected.map((node) => node.id), chain.map((node) => node.id));
  assert.equal(selected.strongestModeCoronationElsaPlan.searchTier, "secondary116");
});

test("Coronation Elsa secondary search prioritizes endpoints nearest existing ice", () => {
  const left = [
    makeCoronationElsaNode("near-start", 90, 500),
    makeCoronationElsaNode("near-middle", 100, 445),
    makeCoronationElsaNode("near-end", 95, 385)
  ];
  const right = [
    makeCoronationElsaNode("far-start", 324, 500),
    makeCoronationElsaNode("far-middle", 314, 445),
    makeCoronationElsaNode("far-end", 319, 385)
  ];
  const rightExtras = [
    makeCoronationElsaNode("far-extra-1", 330, 330),
    makeCoronationElsaNode("far-extra-2", 335, 275)
  ];
  const frozen = makeCoronationElsaNode("existing-ice", 80, 410);
  const harness = makeCoronationElsaPreviewHarness({
    nodes: [...left, ...right, ...rightExtras],
    frozenNodes: [frozen],
    chainsByStart: new Map([
      [left[0].id, { chain: left, direction: "vertical" }],
      [right[0].id, { chain: right, direction: "vertical" }]
    ])
  });

  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });

  assert.deepEqual(selected.map((node) => node.id), left.map((node) => node.id));
  assert.equal(selected.strongestModeCoronationElsaPlan.searchTier, "secondary116");
  assert.ok(Number.isFinite(selected.strongestModeCoronationElsaPlan.iceProximityDistancePx));
});

test("Coronation Elsa preview selects the largest predicted clear without edge-direction bonuses", () => {
  const left = [
    makeCoronationElsaNode("left-start", 20, 270),
    makeCoronationElsaNode("left-mid", 20, 330),
    makeCoronationElsaNode("left-end", 20, 390)
  ];
  const right = [
    makeCoronationElsaNode("right-start", 394, 270),
    makeCoronationElsaNode("right-mid", 394, 330),
    makeCoronationElsaNode("right-end", 394, 390)
  ];
  const rightLineExtras = [
    makeCoronationElsaNode("right-extra-1", 380, 450),
    makeCoronationElsaNode("right-extra-2", 382, 510)
  ];
  const nodes = [...left, ...right, ...rightLineExtras];
  const harness = makeCoronationElsaPreviewHarness({
    nodes,
    chainsByStart: new Map([
      [left[0].id, { chain: left, direction: "vertical" }],
      [right[0].id, { chain: right, direction: "vertical" }]
    ])
  });

  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });

  assert.deepEqual(selected.map((node) => node.id), right.map((node) => node.id));
});

test("Coronation Elsa prioritizes a candidate that leaves another legal trace before the fourth commit", () => {
  const highClearBottom = [
    makeCoronationElsaNode("high-start", 140, FIELD_BOTTOM - 20),
    makeCoronationElsaNode("high-mid", 200, FIELD_BOTTOM - 20),
    makeCoronationElsaNode("high-end", 260, FIELD_BOTTOM - 20)
  ];
  const preservingSide = [
    makeCoronationElsaNode("preserve-start", FIELD_LEFT + 20, FIELD_BOTTOM - 20),
    makeCoronationElsaNode("preserve-mid", FIELD_LEFT + 20, FIELD_BOTTOM - 80),
    makeCoronationElsaNode("preserve-end", FIELD_LEFT + 20, FIELD_BOTTOM - 140)
  ];
  const highLineExtras = [
    makeCoronationElsaNode("high-extra-1", 300, FIELD_BOTTOM - 20),
    makeCoronationElsaNode("high-extra-2", 350, FIELD_BOTTOM - 20)
  ];
  const nodes = [...highClearBottom, ...preservingSide, ...highLineExtras];
  const harness = makeCoronationElsaPreviewHarness({
    nodes,
    chainsByStart: new Map([
      [highClearBottom[0].id, { chain: highClearBottom, direction: "horizontal" }],
      [preservingSide[0].id, { chain: preservingSide, direction: "vertical" }]
    ]),
    committedTraceCount: 1
  });
  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });
  assert.deepEqual(selected.map((node) => node.id), preservingSide.map((node) => node.id));
  assert.equal(selected.strongestModeCoronationElsaPlan.preservesNextTrace, true);
  assert.ok(selected.strongestModeCoronationElsaPlan.nextChainPotential >= 3);
});

test("Coronation Elsa preview re-evaluates vertical and horizontal directions from the current board", () => {
  const vertical = [
    makeCoronationElsaNode("side-start", 20, 440),
    makeCoronationElsaNode("side-mid", 25, 380),
    makeCoronationElsaNode("side-end", 30, 320)
  ];
  const horizontal = [
    makeCoronationElsaNode("bottom-start", 140, 560),
    makeCoronationElsaNode("bottom-mid", 200, 555),
    makeCoronationElsaNode("bottom-end", 260, 550)
  ];
  const verticalLineExtras = [
    makeCoronationElsaNode("vertical-extra-1", 35, 260),
    makeCoronationElsaNode("vertical-extra-2", 40, 220)
  ];
  const nodes = [...vertical, ...horizontal, ...verticalLineExtras];
  const harness = makeCoronationElsaPreviewHarness({
    nodes,
    chainsByStart: new Map([
      [vertical[0].id, { chain: vertical, direction: "vertical" }],
      [horizontal[0].id, { chain: horizontal, direction: "horizontal" }]
    ])
  });

  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });

  assert.deepEqual(selected.map((node) => node.id), vertical.map((node) => node.id));
});

test("Coronation Elsa preview does not use full-board fallback after four committed traces", () => {
  const central = [
    makeCoronationElsaNode("center-start", 207, 280),
    makeCoronationElsaNode("center-mid", 207, 340),
    makeCoronationElsaNode("center-end", 207, 400)
  ];
  const harness = makeCoronationElsaPreviewHarness({
    nodes: central,
    chainsByStart: new Map([[central[0].id, { chain: central, direction: "vertical" }]]),
    committedTraceCount: 4
  });

  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });

  assert.deepEqual(selected, []);
});

test("Coronation Elsa expands to 174 pixels before four committed traces", () => {
  const chain = [
    makeCoronationElsaNode("tertiary-start", FIELD_LEFT + 145, 500),
    makeCoronationElsaNode("tertiary-mid", FIELD_LEFT + 150, 440),
    makeCoronationElsaNode("tertiary-end", FIELD_LEFT + 148, 380)
  ];
  const harness = makeCoronationElsaPreviewHarness({
    nodes: chain,
    chainsByStart: new Map([[chain[0].id, { chain, direction: "vertical" }]])
  });
  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });
  assert.deepEqual(selected.map((node) => node.id), chain.map((node) => node.id));
  assert.equal(selected.strongestModeCoronationElsaPlan.searchTier, "tertiary174");
});

test("Coronation Elsa uses a parallel full-board chain only before four committed traces", () => {
  const chain = [
    makeCoronationElsaNode("center-start", 207, 500),
    makeCoronationElsaNode("center-mid", 210, 440),
    makeCoronationElsaNode("center-end", 212, 380)
  ];
  const harness = makeCoronationElsaPreviewHarness({
    nodes: chain,
    chainsByStart: new Map([[chain[0].id, { chain, direction: "vertical" }]])
  });
  const selected = Game.prototype.findStrongestModeCoronationElsaBestPreviewChain.call(harness, {
    minLength: 3,
    maxLength: 6
  });
  assert.deepEqual(selected.map((node) => node.id), chain.map((node) => node.id));
  assert.equal(selected.strongestModeCoronationElsaPlan.searchTier, "fullBoard");
});

test("fever bomb cancel queues every snapshot chain once and ignores later nodes", () => {
  const snapshotNodes = Array.from({ length: 6 }, (_, index) => ({ id: `snapshot-${index}` }));
  const laterNodes = Array.from({ length: 3 }, (_, index) => ({ id: `later-${index}` }));
  const chains = [snapshotNodes.slice(0, 3), snapshotNodes.slice(3, 6), laterNodes];
  const bomb = { id: "bomb-best", x: 40, y: 50, dead: false, removing: false };
  const performed = [];
  const taps = [];
  const harness = {
    strongestModeEnabled: true,
    feverSystem: { active: false, gauge: 0 },
    skillRuntime: { sessions: [] },
    getStrongestModeValidBombs: () => [bomb],
    findStrongestModeBestBomb: () => bomb,
    getStrongestModeChainNodes: () => snapshotNodes,
    findStrongestModeBestChain(options) {
      return chains.find((chain) => chain.every((node) => options.filterNode(node))) || [];
    },
    performStrongestModeChain(chain) {
      performed.push(chain.map((node) => node.id));
      chains.splice(chains.indexOf(chain), 1);
      return true;
    },
    isStrongestModeDeferredBombTargetValid: (target) => target === bomb && !target.dead,
    inputRouter: {
      handleTap(pos) {
        taps.push(pos);
        return true;
      }
    },
    canBombCancelActiveChain: () => true,
    explodeBomb() {
      assert.fail("direct bomb fallback should not run when the tap succeeds");
    }
  };

  const result = Game.prototype.tryPerformStrongestModeFeverBombCancel.call(harness);

  assert.equal(result, true);
  assert.deepEqual(performed, [
    ["snapshot-0", "snapshot-1", "snapshot-2"],
    ["snapshot-3", "snapshot-4", "snapshot-5"]
  ]);
  assert.deepEqual(taps, [{ x: 40, y: 50 }]);
});

test("fever bomb cancel does not consume a bomb when the snapshot has no chain", () => {
  const bomb = { id: "bomb", x: 10, y: 20, dead: false, removing: false };
  let tapped = false;
  const harness = {
    strongestModeEnabled: true,
    feverSystem: { active: false, gauge: 0 },
    skillRuntime: { sessions: [] },
    getStrongestModeValidBombs: () => [bomb],
    findStrongestModeBestBomb: () => bomb,
    getStrongestModeChainNodes: () => [{ id: "one" }, { id: "two" }],
    inputRouter: { handleTap() { tapped = true; return true; } }
  };

  assert.equal(Game.prototype.tryPerformStrongestModeFeverBombCancel.call(harness), false);
  assert.equal(tapped, false);
});

test("fever bomb cancel reselects a bomb when the reservation becomes invalid", () => {
  const nodes = [{ id: "one" }, { id: "two" }, { id: "three" }];
  const reserved = { id: "reserved", x: 10, y: 20 };
  const replacement = { id: "replacement", x: 30, y: 40 };
  let selectionCount = 0;
  let tappedBomb = null;
  const harness = {
    strongestModeEnabled: true,
    feverSystem: { active: false, gauge: 0 },
    skillRuntime: { sessions: [] },
    getStrongestModeValidBombs: () => [reserved, replacement],
    findStrongestModeBestBomb() {
      selectionCount += 1;
      return selectionCount === 1 ? reserved : replacement;
    },
    getStrongestModeChainNodes: () => nodes,
    findStrongestModeBestChain: () => nodes,
    performStrongestModeChain: () => true,
    isStrongestModeDeferredBombTargetValid: (bomb) => bomb === replacement,
    inputRouter: {
      handleTap(pos) {
        tappedBomb = pos;
        return true;
      }
    },
    canBombCancelActiveChain: () => true
  };

  assert.equal(Game.prototype.tryPerformStrongestModeFeverBombCancel.call(harness), true);
  assert.equal(selectionCount, 2);
  assert.deepEqual(tappedBomb, { x: 30, y: 40 });
});

test("strongest mode best bomb chooses the largest effect and preserves other bombs", () => {
  const low = { id: "low", x: 0, y: 20, effectRadius: 10, bombType: "normal" };
  const high = { id: "high", x: 50, y: 20, effectRadius: 20, bombType: "normal" };
  const tsums = [
    { id: "a", x: 50, y: 20 },
    { id: "b", x: 60, y: 20 },
    { id: "c", x: 70, y: 20 }
  ];
  const harness = {
    tsums,
    isTsumInPlayArea: () => true,
    boardState: { canBombAffectNode: () => true }
  };

  assert.equal(Game.prototype.findStrongestModeBestBomb.call(harness, [low, high]), high);
});

function makeFinalBattleHookNode(id, x, y, extra = {}) {
  return {
    id,
    x,
    y,
    radius: 29,
    type: { id: FINAL_BATTLE_HOOK_TYPE_ID },
    dead: false,
    removing: false,
    virtual: false,
    ...extra
  };
}

function makeFinalBattleHookStrongestHarness({ nodes, phase = FINAL_BATTLE_HOOK_PHASE.ACTIVE_INPUT, remainingActiveMs = 500 } = {}) {
  const angryHook = makeFinalBattleHookNode("angry", 207, 360, {
    virtual: true,
    finalBattleHookAngry: true
  });
  const fallback = [
    makeFinalBattleHookNode("fallback-a", 40, 180, { type: { id: "sub" } }),
    makeFinalBattleHookNode("fallback-b", 90, 180, { type: { id: "sub" } }),
    makeFinalBattleHookNode("fallback-c", 140, 180, { type: { id: "sub" } })
  ];
  const session = {
    data: { phase, remainingActiveMs, angryHook }
  };
  const harness = {
    myTsum: { id: FINAL_BATTLE_HOOK_TYPE_ID },
    boardState: { getResolvedType: (node) => node.type },
    getActiveSkillSession: (skillId) => skillId === FINAL_BATTLE_HOOK_TYPE_ID ? session : null,
    getStrongestModeChainNodes: () => nodes || [],
    getBodyRadius: (node) => node.radius,
    findStrongestModeBestChain: () => fallback,
    findStrongestModeFinalBattleHookThreeChain: Game.prototype.findStrongestModeFinalBattleHookThreeChain
  };
  return { harness, angryHook, fallback };
}

test("Final Battle Hook strongest mode prioritizes an exact three-node chain through Angry Hook", () => {
  const first = makeFinalBattleHookNode("first", 60, 500);
  const second = makeFinalBattleHookNode("second", 360, 500);
  const { harness, angryHook } = makeFinalBattleHookStrongestHarness({ nodes: [first, second] });

  const chain = Game.prototype.findStrongestModeChain.call(harness);

  assert.deepEqual(chain, [first, angryHook, second]);
  assert.equal(chain.length, 3);
});

test("Final Battle Hook strongest mode deterministically selects only two identities when extra Hooks intervene", () => {
  const last = makeFinalBattleHookNode("z-last", 40, 360);
  const first = makeFinalBattleHookNode("a-first", 125, 360);
  const second = makeFinalBattleHookNode("b-second", 207, 360);
  const { harness, angryHook } = makeFinalBattleHookStrongestHarness({ nodes: [last, second, first] });

  assert.deepEqual(
    Game.prototype.findStrongestModeFinalBattleHookThreeChain.call(harness),
    [first, angryHook, second]
  );
});

test("Final Battle Hook strongest mode does not fall back while active and fewer than two Hooks exist", () => {
  const only = makeFinalBattleHookNode("only", 60, 500);
  const { harness } = makeFinalBattleHookStrongestHarness({ nodes: [only] });

  assert.deepEqual(Game.prototype.findStrongestModeChain.call(harness), []);
});

test("Final Battle Hook strongest mode falls back outside its active input window", () => {
  const first = makeFinalBattleHookNode("first", 60, 500);
  const second = makeFinalBattleHookNode("second", 360, 500);
  const { harness, fallback } = makeFinalBattleHookStrongestHarness({
    nodes: [first, second],
    phase: FINAL_BATTLE_HOOK_PHASE.SLASH_VISUAL
  });

  assert.deepEqual(Game.prototype.findStrongestModeChain.call(harness), fallback);
  harness.getActiveSkillSession = () => null;
  assert.deepEqual(Game.prototype.findStrongestModeChain.call(harness), fallback);
});

test("Final Battle Hook active input retries its three-chain before bombs or other strongest actions", () => {
  const first = makeFinalBattleHookNode("first", 60, 500);
  const second = makeFinalBattleHookNode("second", 360, 500);
  const { harness, angryHook } = makeFinalBattleHookStrongestHarness({ nodes: [first] });
  const calls = [];
  harness.isStrongestModeBusy = () => false;
  harness.isSkillReadyForActivation = () => false;
  harness.tryPerformStrongestModeFeverBombCancel = () => {
    calls.push("fever-bomb");
    return true;
  };
  harness.normalizeStrongestModeBombCount = () => {
    calls.push("normalize-bombs");
    return true;
  };
  harness.performStrongestModeChain = (chain) => {
    calls.push(chain.map((entry) => entry.id));
    return true;
  };

  assert.equal(Game.prototype.performStrongestModeStep.call(harness), false);
  assert.deepEqual(calls, []);

  harness.getStrongestModeChainNodes = () => [first, second];
  assert.equal(Game.prototype.performStrongestModeStep.call(harness), true);
  assert.deepEqual(calls, [["first", angryHook.id, "second"]]);
});

function withHeadlessStrongestGame(t, tsumId, { skillVisualsEnabled = true } = {}) {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  globalThis.window = {
    devicePixelRatio: 1,
    addEventListener() {},
    removeEventListener() {},
    location: { search: "" }
  };
  globalThis.document = {
    documentElement: { dataset: {} },
    addEventListener() {},
    removeEventListener() {}
  };
  const canvas = {
    style: {},
    getContext: () => ({ setTransform() {} }),
    getBoundingClientRect: () => ({ width: 414, height: 736 }),
    addEventListener() {},
    removeEventListener() {}
  };
  const game = new Game(canvas, {
    role: "cpu",
    inputEnabled: false,
    persistenceEnabled: false,
    managedLoop: true,
    renderQualityMode: "light"
  });
  t.after(() => {
    game.destroy?.();
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete globalThis.window;
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else delete globalThis.document;
  });
  game.selectTsum(tsumId, 6);
  game.skillVisualsEnabled = skillVisualsEnabled;
  game.strongestModeEnabled = true;
  game.startGame();
  game.skillSystem.charge = game.skillSystem.cost || 20;
  return game;
}

test("strongest mode executes skills without throwing or freezing for Coronation Elsa, Guiding Moana, Gaston, and Namine", (t) => {
  const cases = [
    { id: "coronationElsa", skillVisualsEnabled: false, frames: 600 },
    { id: "guidingMoana", skillVisualsEnabled: false, frames: 600 },
    { id: "gaston", skillVisualsEnabled: true, frames: 480 },
    { id: "namine", skillVisualsEnabled: false, frames: 600 }
  ];
  for (const entry of cases) {
    const game = withHeadlessStrongestGame(t, entry.id, { skillVisualsEnabled: entry.skillVisualsEnabled });
    let skillActivations = 0;
    const origActivate = game.attemptSkillActivation.bind(game);
    game.attemptSkillActivation = (...args) => {
      const ok = origActivate(...args);
      if (ok) skillActivations += 1;
      return ok;
    };
    let lastScore = 0;
    let lastProgressFrame = 0;
    for (let f = 0; f < entry.frames; f++) {
      if (game.state !== "playing") break;
      game.update(1 / 60);
      if (game.score !== lastScore) {
        lastScore = game.score;
        lastProgressFrame = f;
      }
      assert.ok(
        f - lastProgressFrame < 300,
        `${entry.id} stalled in strongest mode at frame ${f} (pendingClear=${JSON.stringify(game.pendingClear?.source || null)}, timer=${game.pendingClear?.timer})`
      );
    }
    assert.ok(skillActivations >= 1, `${entry.id} should activate skill at least once`);
    assert.ok(game.score > 0, `${entry.id} should score during strongest mode`);
  }
});

test("ClearPipeline.buildPreparedClear preserves default timer when spec.timer is explicitly undefined", (t) => {
  const game = withHeadlessStrongestGame(t, "gaston", { skillVisualsEnabled: true });
  const target = game.tsums[0];
  const prepared = game.clearPipeline.buildPreparedClear({
    source: "skill",
    targets: [target],
    timer: undefined
  });
  assert.ok(prepared);
  assert.equal(Number.isFinite(prepared.timer), true);
  assert.ok(prepared.timer > 0);
});
