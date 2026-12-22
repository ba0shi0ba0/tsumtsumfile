import { distance } from '../config.js';
import { buildCoronationElsaPlannerSnapshot } from '../coronationElsaPlanner.js';
import { computeCoronationElsaFreezePreview } from '../skills/skillHelpers.js';

class AiAutoPlayMixin {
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

}

export function installAiAutoPlayMethods(GameClass) {
  for (const key of Object.getOwnPropertyNames(AiAutoPlayMixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(
      GameClass.prototype,
      key,
      Object.getOwnPropertyDescriptor(AiAutoPlayMixin.prototype, key)
    );
  }
}
