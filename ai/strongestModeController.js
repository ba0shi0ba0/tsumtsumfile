import {
  FIELD_CENTER_Y,
  FIELD_TOP,
  FIELD_BOTTOM,
  BOMB_BLAST_RADIUS,
  TSUM_TYPES,
  distance
} from '../config.js';
import { getAutoChainSession } from '../tsums/autoChain/skill.js';
import { getEvolution } from '../tsums/evolutionTsum/skill.js';
import { FINAL_BATTLE_HOOK_PHASE, FINAL_BATTLE_HOOK_TYPE_ID } from '../finalBattleHook.js';
import { calculateEffectiveClearCount, getEffectiveBombCount } from '../bombLogic.js';
import { shouldUseStrongestModeFeverBombCancel } from '../strongestModeLogic.js';
import { calculateVisualChainCount } from '../gameFeel.js';
import { isLaserWeaveHeld } from '../laserWeave.js';
import { JUDY_NICK_MOVING_FREEZE_KIND, skillValue } from '../engine/shared.js';
import { coronationElsaPlannerNowMs } from './coronationElsaStrongest.js';

export const STRONGEST_MODE_JUDY_NICK_JUDY_EARLY_BUBBLE_Y = FIELD_TOP + 80;

export const strongestSkillStrategies = {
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

class StrongestModeMixin {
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
}

export function installStrongestModeMethods(GameClass) {
  for (const key of Object.getOwnPropertyNames(StrongestModeMixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(
      GameClass.prototype,
      key,
      Object.getOwnPropertyDescriptor(StrongestModeMixin.prototype, key)
    );
  }
}
