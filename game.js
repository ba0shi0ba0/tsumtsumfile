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
import { GameAudio } from './audio/gameAudio.js';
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
import {
  COINGAIN_CHARGE_MULTIPLIER,
  COINGAIN_LOTTERY_CLEAR_INTERVAL,
  COINGAIN_LOTTERY_DURATION_MS,
  COINGAIN_LOTTERY_OUTCOMES,
  COINGAIN_LOTTERY_RESULT_MS,
  COINGAIN_LOTTERY_SPIN_MS,
  COINGAIN_MAX_CORRECTION_STAGE,
  COINGAIN_PHASE,
  COINGAIN_RANDOM_CLEAR_RETRY_LIMIT,
  COINGAIN_SPECIAL_CHAIN_KIND,
  JUDY_NICK_MOVING_FREEZE_KIND,
  SkillRegistry,
  skillValue
} from './engine/shared.js';
import {
  computeCoronationElsaFreezePreview,
  countTypes,
  getLiveTsums,
  isJamilHighScoreNode
} from './skills/skillHelpers.js';
import { coronationElsaSkillHandler, registerLegacySkills } from './skills/legacySkills.js';
import { Tsum, Bomb, SkillSystem, FeverSystem, ComboSystem } from './engine/tsum.js';
import { BoardStateService } from './engine/boardStateService.js';
import { SkillRuntimeManager } from './engine/skillRuntimeManager.js';
import { ClearPipeline } from './engine/clearPipeline.js';
import { InputRouter } from './engine/inputRouter.js';
import { CORONATION_ELSA_ICE_CONNECT_DISTANCE, installCoronationElsaStrongestMethods } from './ai/coronationElsaStrongest.js';
import { installStrongestModeMethods } from './ai/strongestModeController.js';
import { installAiLearningMethods } from './ai/aiLearningManager.js';
import { installAiAutoPlayMethods } from './ai/aiAutoPlayController.js';
import { installScreenInputMethods } from './ui/screenInputController.js';
import { installRunLifecycleMethods } from './engine/runLifecycle.js';

const TITLE_TSUMS_PER_PAGE = 8;
const CHAIN_INPUT_MARGIN = 4;
const CHAIN_CONNECT_MARGIN = 4;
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
    this.runElapsedSec = 0;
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

    this.gameAudio = new GameAudio(this);
    this.gameFeel = new GameFeelController({
      enabled: this.role === "player",
      getQualityProfile: () => this.getRenderQualityProfile(),
      getExternalParticleCount: () => {
        let count = 0;
        for (const effect of this.floatingTexts || []) {
          if (effect.particle) count += 1;
        }
        return count;
      },
      onEvent: (type, payload) => this.handleGameFeelEvent(type, payload)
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
    this.scoreHudPulse = 0;
    this.coinHudPulse = 0;
    this._lastHudScore = 0;
    this._lastHudCoins = 0;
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
      const tag = event?.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.code === "Space" || event.key === " ") {
        unlockLaserWeaveAudio(this);
        this.gameAudio?.unlock();
        event.preventDefault();
        if (this.state === "playing" && !this.isCoingainInputLocked()) {
          this.attemptSkillActivation(true);
        }
      } else if ((event.code === "KeyM" || event.key === "m" || event.key === "M") && !event.ctrlKey && !event.metaKey && !event.altKey) {
        this.toggleSfxMuted();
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
    this.gameAudio?.destroy();
  }

  applyVisualRadialImpulse(cx, cy, radius = 165, strength = 6.5) {
    if (this.role !== "player" || this.aiLearningMode) return;
    const profile = this.getRenderQualityProfile?.();
    if (profile && profile.gameFeelScale <= 0) return;
    const scale = profile ? profile.gameFeelScale : 1;
    const r = Math.max(24, Number(radius) || 165);
    const power = (Number(strength) || 6.5) * scale;
    for (const tsum of this.tsums || []) {
      if (!tsum || tsum.dead || tsum.removing || tsum.inChain) continue;
      const dx = tsum.x - cx;
      const dy = tsum.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= 0.001 || dist >= r) continue;
      const falloff = (1 - dist / r) ** 1.5;
      tsum.applyVisualShock?.((dx / dist) * power * falloff, (dy / dist) * power * falloff);
    }
  }

  handleGameFeelEvent(type, payload = {}) {
    if (type === "clear") {
      this.gameAudio?.playClear(payload.count, {
        source: payload.source,
        isBombCancel: !!payload.isBombCancel
      });
      if ((payload.count || 0) >= 15) {
        this.applyVisualRadialImpulse(payload.x || WIDTH * 0.5, payload.y || FIELD_CENTER_Y, 175, payload.count >= 25 ? 8 : 5.5);
      }
    } else if (type === "bomb") {
      this.gameAudio?.playBomb(payload.bombType || "normal", payload.chainLength || 1);
      const centers = Array.isArray(payload.centers) ? payload.centers : [];
      for (const center of centers) {
        this.applyVisualRadialImpulse(center.x, center.y, BOMB_BLAST_RADIUS * 1.9, 7.5);
      }
    } else if (type === "bomb-cancel") {
      this.gameAudio?.playBombCancel();
      this.applyVisualRadialImpulse(payload.x || WIDTH * 0.5, payload.y || FIELD_CENTER_Y, 160, 5);
    } else if (type === "combo") {
      this.gameAudio?.playComboMilestone(payload.level || 1);
    } else if (type === "skill-ready") {
      this.gameAudio?.playSkillReady();
    } else if (type === "skill-activate") {
      this.gameAudio?.playSkillActivate();
    } else if (type === "fever-start") {
      this.gameAudio?.playFeverStart();
    } else if (type === "result") {
      this.gameAudio?.playResultFanfare({
        isNewRecord: Boolean(payload?.isNewRecord || payload?.stats?.isNewRecord)
      });
    }
  }

  toggleSfxMuted() {
    const muted = this.gameAudio?.toggleMuted?.() ?? false;
    if (this.state === "playing") {
      this.pushCenterMessage?.(muted ? "効果音 OFF" : "効果音 ON", muted ? "#cbd8e6" : "#fff3a8", 0.7);
    }
    return muted;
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

  hasAnyActiveItem(rawSnapshot) {
    if (!rawSnapshot || typeof rawSnapshot !== "object" || Array.isArray(rawSnapshot)) {
      return false;
    }
    return Object.values(rawSnapshot).some((value) => !!value);
  }

  debugLog(...args) {
    if (this.gameplayDebugLogs) {
      console.log(...args);
    }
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

  bucketValue(value, thresholds) {
    for (let i = 0; i < thresholds.length; i += 1) {
      if (value <= thresholds[i]) {
        return i;
      }
    }
    return thresholds.length;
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

  getStoredHighScore() {
    if (!this.persistenceEnabled) {
      return 0;
    }
    try {
      const metaKey = STORAGE_KEY + "_meta";
      const raw = localStorage.getItem(metaKey);
      if (!raw) return 0;
      const meta = JSON.parse(raw);
      return Math.max(0, Number(meta?.highScore) || 0);
    } catch {
      return 0;
    }
  }

  // Reset minimal game state (used by menu flows)
  updateHighScore(scoreOverride = null) {
    if (!this.persistenceEnabled) {
      return;
    }
    try {
      const metaKey = STORAGE_KEY + "_meta";
      const raw = localStorage.getItem(metaKey);
      const meta = raw ? JSON.parse(raw) : {};
      const candidate = Number.isFinite(scoreOverride) ? scoreOverride : (this.score || 0);
      meta.highScore = Math.max(meta.highScore || 0, candidate);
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

  canQueueChainDuringActiveClear() {
    return !!(
      this.actionLock &&
      this.pendingClear &&
      this.pendingClear.sequentialChain &&
      this.pendingClear.source === "chain"
    );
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
        this.gameFeel?.emit('skill-activate', { label: this.myTsum?.name || 'SKILL!', color: this.myTsum?.color || '#ffe57a' });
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
      this.gameFeel?.emit('skill-activate', { label: this.myTsum?.name || 'SKILL!', color: this.myTsum?.color || '#ffe57a' });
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
    const startVisualCount = calculateVisualChainCount(this.chain);
    this.gameFeel?.setChain(startVisualCount, tsum.x, tsum.y);
    this.gameAudio?.playChainLink(startVisualCount, { bombReady: startVisualCount >= (this.activeItems?.plusBomb ? 6 : 7) });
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
        const backCount = calculateVisualChainCount(this.chain);
        this.gameFeel?.setChain(backCount, previous.x, previous.y);
        this.gameAudio?.playChainBacktrack(backCount);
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
      const nextVisualCount = calculateVisualChainCount(this.chain);
      this.gameFeel?.setChain(nextVisualCount, candidate.x, candidate.y);
      this.gameAudio?.playChainLink(nextVisualCount, { bombReady: nextVisualCount >= (this.activeItems?.plusBomb ? 6 : 7) });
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
    const hudDecay = Math.exp(-Math.max(0, dt) * 11);
    this.scoreHudPulse = (this.scoreHudPulse || 0) * hudDecay;
    this.coinHudPulse = (this.coinHudPulse || 0) * hudDecay;
    if (this.scoreHudPulse < 0.01) this.scoreHudPulse = 0;
    if (this.coinHudPulse < 0.01) this.coinHudPulse = 0;
    if (this.score > (this._lastHudScore || 0)) {
      this.scoreHudPulse = 1;
    }
    this._lastHudScore = this.score;
    const displayedRunCoins = this.getDisplayedRunCoins ? this.getDisplayedRunCoins() : (this.displayedCoinBonus || 0);
    if (displayedRunCoins > (this._lastHudCoins || 0)) {
      this.coinHudPulse = 1;
    }
    this._lastHudCoins = displayedRunCoins;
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

    if (!this.timeUp) {
      this.runElapsedSec = (Number(this.runElapsedSec) || 0) + Math.max(0, dt);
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
      if (this.timeRemaining <= 5) {
        this.gameAudio?.playCountdownTick(this.timeRemaining);
      }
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

  getCoinsPerMinute() {
    const elapsedSec = Math.max(0, Number(this.runElapsedSec) || 0);
    if (elapsedSec <= 0) {
      return 0;
    }
    const coins = this.getDisplayedRunCoins();
    return Math.round((coins / elapsedSec) * 60);
  }
}


// finalize: expose SkillRegistry and export Game
installCoronationElsaStrongestMethods(Game);
installStrongestModeMethods(Game);
installAiLearningMethods(Game);
installAiAutoPlayMethods(Game);
installScreenInputMethods(Game);
installRunLifecycleMethods(Game);
Game.SkillRegistry = SkillRegistry;
export { ClearPipeline, Game, InputRouter, SkillRuntimeManager, coronationElsaSkillHandler };

registerLegacySkills();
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
