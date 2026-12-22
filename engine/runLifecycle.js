import { getPaperFold } from '../tsums/paperFold/skill.js';
import { getAutoChainSession, updateAutoChainClock } from '../tsums/autoChain/skill.js';
import { BOMB_BLAST_RADIUS, STORAGE_KEY, PAUSE_BUTTON_RECT, TSUM_TYPES, ITEM_DEFS, BOMB_DATA, distance, formatNumber } from '../config.js';
import { JudyNickGaugeManager } from '../judyNick.js';
import { normalizeRenderQualityMode } from '../renderQuality.js';
import { normalizeCheatSettings } from '../cheatSettings.js';
import { SKILL_TIMING_TABLE } from '../gameplayTiming.js';
import { resetDopa } from '../dopa.js';
import { getLaserWeaveSession, isLaserWeaveFiring, resetLaserWeave, finishLaserWeaveAtTimeUp } from '../laserWeave.js';
import { resolveResultGrade } from '../gameFeel.js';

class RunLifecycleMixin {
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
    this.runElapsedSec = 0;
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
  findBombAt(x, y) {
    for (let i = this.bombs.length - 1; i >= 0; i -= 1) {
      const bomb = this.bombs[i];
      if (!bomb.dead && !bomb.removing && distance(x, y, bomb.x, bomb.y) <= this.getBodyRadius(bomb) * 1.2) {
        return bomb;
      }
    }
    return null;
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

  explodeBomb(bomb) {
    if (!RunLifecycleMixin.prototype.canAcceptBombInput.call(this, { allowDeferred: true })) {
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
      bombType: bomb.bombType,
      color: BOMB_DATA[bomb.bombType].color
    });
    if (canBombCancel && chainRemaining.length > 0) {
      this.gameFeel?.emit('bomb-cancel', {
        x: bomb.x,
        y: bomb.y,
        count: chainRemaining.length
      });
      this.addFloatingText(bomb.x, bomb.y - 34, "FAST!", "#7ef6ff", 20, 0.55);
    }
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

    const previousBestScore = this.getStoredHighScore?.() || 0;
    const isNewRecord = Boolean(this.persistenceEnabled && finalScore > 0 && finalScore > previousBestScore);
    if (this.persistenceEnabled) {
      this.coins += finalCoins;
      if (isNewRecord) {
        this.updateHighScore?.(finalScore);
      }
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
      scoreBaseText: `Base ${formatNumber(baseScore)}`,
      isNewRecord,
      previousBestScore,
      grade: resolveResultGrade(finalScore)
    };
    this.gameFeel?.emit('result', { stats: this.resultStats, isNewRecord });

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

}

export function installRunLifecycleMethods(GameClass) {
  for (const key of Object.getOwnPropertyNames(RunLifecycleMixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(
      GameClass.prototype,
      key,
      Object.getOwnPropertyDescriptor(RunLifecycleMixin.prototype, key)
    );
  }
}
