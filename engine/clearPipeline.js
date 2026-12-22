import {
  WIDTH,
  FIELD_CENTER_Y,
  FIELD_TOP,
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  TSUM_RADIUS,
  BOMB_BLAST_RADIUS,
  clamp,
  distance,
  formatNumber
} from '../config.js';
import { getAutoChainSession } from '../tsums/autoChain/skill.js';
import { getEvolution, evolutionLocked } from '../tsums/evolutionTsum/skill.js';
import {
  LARGE_TSUM_CLEAR_WEIGHT,
  calculateEffectiveClearCount,
  getTsumSkillChargeWeight
} from '../bombLogic.js';
import { buildCoinFlightAwardPlan } from '../coinFlights.js';
import { getLaserWeaveSession } from '../laserWeave.js';
import { Tsum, Bomb } from './tsum.js';
import { skillValue } from './shared.js';

export class ClearPipeline {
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
        const existing = sequentialSplashGroupsByTrigger.get(group.triggerId);
        sequentialSplashGroupsByTrigger.set(
          group.triggerId,
          existing ? existing.concat(uniqueGroupTargets) : uniqueGroupTargets
        );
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
        if (target) {
          const skippedSplash = info.sequentialSplashGroupsByTrigger?.get(target.id) || [];
          for (const splashTarget of skippedSplash) {
            if (splashTarget && !splashTarget.dead && !splashTarget.removing) {
              splashTarget.beginRemove();
            }
          }
        }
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
    if (!info.bombCancelled && info.nextRemoveIndex >= primaryTargets.length) {
      for (const target of info.targets) {
        if (target && !target.dead && !target.removing) {
          target.beginRemove();
        }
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
      ...spec,
      scoreMultiplier: spec.scoreMultiplier ?? 1,
      coinMultiplier: spec.coinMultiplier ?? 1,
      chargeMultiplier: spec.chargeMultiplier ?? 1,
      allowBomb: spec.allowBomb !== false,
      timer: spec.timer ?? (spec.source === "chain" ? 0.18 : 0.16)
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

