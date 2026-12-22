import {
  BOMB_BLAST_RADIUS,
  TSUM_TYPES,
  distance,
  rand,
  randInt
} from '../config.js';
import {
  buildCoronationElsaPlannerSnapshot,
  getCoronationElsaPlannerNodeIndex,
  simulateCoronationElsaFreeze
} from '../coronationElsaPlanner.js';
import { skillValue } from '../engine/shared.js';
import { Bomb } from '../engine/tsum.js';

export function nearestTsums(game, pos, limit, filterFn = () => true) {
  return game.tsums
    .filter((tsum) => !tsum.dead && !tsum.removing && game.isTsumInPlayArea(tsum) && filterFn(tsum))
    .sort((a, b) => distance(a.x, a.y, pos.x, pos.y) - distance(b.x, b.y, pos.x, pos.y))
    .slice(0, limit);
}

export function countTypes(game, predicate = () => true) {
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

export function getLiveTsums(game, predicate = () => true) {
  return game.tsums.filter((tsum) => !tsum.dead && !tsum.removing && game.isTsumInPlayArea(tsum) && predicate(tsum));
}

export function buildCoronationElsaFreezeLayerHistogram(board, nodes = null) {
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

export function pickRandomNodes(nodes, count) {
  const pool = nodes.slice();
  const picked = [];
  while (pool.length && picked.length < count) {
    const index = randInt(0, pool.length - 1);
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

export function nearestNode(game, pos, predicate = () => true) {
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

export function collectNodesNearCenters(game, centers, radius, predicate = () => true) {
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

export function pickMostCommonType(game, excludedTypeId = null) {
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

export function pickRandomBoardSubType(game) {
  const candidates = game.getBoardTypes()
    .filter((type) => type && type.id !== game.myTsum.id);
  if (!candidates.length) {
    return null;
  }
  const random = typeof game.random === "function" ? game.random : Math.random;
  return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))];
}

export function computeCoronationElsaFreezePreview(game, chain, level, plannerSnapshot = null) {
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

export function freezeAroundChain(ctx, session, chain, radius, freezeKind, persist = true, extraSpec = {}) {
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

export function isJamilHighScoreNode(board, node) {
  const entry = board.getSpecialChainEntry(node);
  return !!(entry && entry.kind === "jamilHighScore");
}

export function createMoanaSpecialBomb(game, x, y, level) {
  const bomb = new Bomb(game, "moanaSpecial", x, y, rand(-1.2, 1.2), rand(0.3, 1.2));
  bomb.effectRadius = BOMB_BLAST_RADIUS * skillValue("guidingMoana", "specialBombRadiusMultiplier", level);
  bomb.correctionType = skillValue("guidingMoana", "specialBombCoinCorrectionType", level);
  game.applyCoingainMiniScaleToBody?.(bomb);
  return bomb;
}

export function attachSequentialSplashGroups(request, primaryTargets, splashGroups, game, sourceLabel = "unknown") {
  if (!Array.isArray(primaryTargets) || !primaryTargets.length || !Array.isArray(splashGroups) || !splashGroups.length) {
    return;
  }
  if (!Array.isArray(request.sequentialPrimaryTargets) || !request.sequentialPrimaryTargets.length) {
    request.sequentialPrimaryTargets = primaryTargets;
  }
  request.sequentialSplashGroups = Array.isArray(request.sequentialSplashGroups) && request.sequentialSplashGroups.length
    ? request.sequentialSplashGroups.concat(splashGroups)
    : splashGroups;
  if (game?.sequentialSplashClearDebug) {
    const primaryIdSet = new Set(request.sequentialPrimaryTargets.map((tsum) => tsum.id));
    const triggerInPrimary = request.sequentialSplashGroups.every((group) => primaryIdSet.has(group.triggerId));
    console.log("[SEQUENTIAL SPLASH DEBUG] onAugmentClear", {
      source: sourceLabel,
      primaryCount: request.sequentialPrimaryTargets.length,
      targetsCount: request.targets.length,
      groupCount: request.sequentialSplashGroups.length,
      groupSizes: request.sequentialSplashGroups.map((group) => group.targets.length),
      triggerInPrimary
    });
  }
}

