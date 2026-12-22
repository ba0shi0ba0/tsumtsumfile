import {
  WIDTH,
  FIELD_CENTER_Y,
  FIELD_TOP,
  BOMB_BLAST_RADIUS,
  NAMINE_SPLASH_RADIUS,
  TARGET_TSUM_COUNT,
  TSUM_TYPES,
  SKILL_TABLES,
  clamp,
  distance,
  rand,
  randInt
} from '../config.js';
import { calculateEffectiveClearCount } from '../bombLogic.js';
import { SKILL_TIMING_TABLE } from '../gameplayTiming.js';
import {
  COINGAIN_CHARGE_MULTIPLIER,
  COINGAIN_LOTTERY_DURATION_MS,
  COINGAIN_LOTTERY_OUTCOMES,
  COINGAIN_LOTTERY_RESULT_MS,
  COINGAIN_PHASE,
  COINGAIN_RANDOM_CLEAR_RETRY_LIMIT,
  COINGAIN_SPECIAL_CHAIN_KIND,
  SkillRegistry,
  skillValue
} from '../engine/shared.js';
import {
  attachSequentialSplashGroups,
  buildCoronationElsaFreezeLayerHistogram,
  collectNodesNearCenters,
  computeCoronationElsaFreezePreview,
  countTypes,
  createMoanaSpecialBomb,
  freezeAroundChain,
  getLiveTsums,
  isJamilHighScoreNode,
  nearestNode,
  nearestTsums,
  pickMostCommonType,
  pickRandomBoardSubType,
  pickRandomNodes
} from './skillHelpers.js';

const CHAIN_CONNECT_MARGIN = 4;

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


export function registerLegacySkills() {
  // Legacy skills are registered onto shared SkillRegistry at module load.
  return SkillRegistry;
}
