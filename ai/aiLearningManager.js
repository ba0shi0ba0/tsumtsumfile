import { STORAGE_KEY, TSUM_TYPES, distance } from '../config.js';
import { CORONATION_ELSA_ICE_CONNECT_DISTANCE } from './coronationElsaStrongest.js';

class AiLearningMixin {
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

  debugAiLearning(...args) {
    if (this.aiLearningDebug) {
      console.log(...args);
    }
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

}

export function installAiLearningMethods(GameClass) {
  for (const key of Object.getOwnPropertyNames(AiLearningMixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(
      GameClass.prototype,
      key,
      Object.getOwnPropertyDescriptor(AiLearningMixin.prototype, key)
    );
  }
}
