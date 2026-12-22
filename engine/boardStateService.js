import { TSUM_TYPES, distance } from '../config.js';
import {
  buildCoronationElsaPlannerSnapshot,
  evaluateCoronationElsaTapComponents,
  getCoronationElsaPlannerNodeIndex
} from '../coronationElsaPlanner.js';
import {
  CORONATION_ELSA_FREEZE_STACK_STYLES,
  JUDY_NICK_MOVING_FREEZE_KIND
} from './shared.js';
import { buildCoronationElsaFreezeLayerHistogram } from '../skills/skillHelpers.js';

export class BoardStateService {

  constructor(game) {
    this.game = game;
    // initialize layers and modifiers used by methods
    this.freezeLayer = new Map();
    this.bubbleLayer = new Map();
    this.transformLayer = new Map();
    this.specialChainLayer = new Map();
    this.nodeScaleLayer = new Map();
    this.spawnModifierLayer = new Map();
    this.typeScaleModifiers = new Map();
    this.freezeGroups = new Map();
    this._nextGroupCounter = 1;
    this._nextHandleCounter = 1;
  }

  reset() {
    this.freezeLayer.clear();
    this.bubbleLayer.clear();
    this.transformLayer.clear();
    this.specialChainLayer.clear();
    this.nodeScaleLayer.clear();
    this.spawnModifierLayer.clear();
    this.typeScaleModifiers.clear();
    this.freezeGroups.clear();
    this._nextGroupCounter = 1;
    this._nextHandleCounter = 1;
    this.game.strongestModeCoronationElsaFreezeRevision = (
      this.game.strongestModeCoronationElsaFreezeRevision || 0
    ) + 1;
  }

  getEffectiveRadius(node) {
    const base = node.isBomb ? node.radius : node.baseRadius || node.radius;
    return base * this.getRadiusScale(node);
  }

  isFrozen(node) {
    return !!this.getLastEntry(this.freezeLayer, node.id);
  }

  getFrozenEntry(node) {
    return this.getLastEntry(this.freezeLayer, node.id);
  }

  getFreezeVisualStyle(node) {
    const entries = this.freezeLayer.get(node.id) || [];
    let coronationFreezeCount = 0;
    for (const entry of entries) {
      if (entry.freezeKind === "coronationElsa") {
        coronationFreezeCount += 1;
      }
    }
    if (coronationFreezeCount <= 1) {
      return null;
    }
    return CORONATION_ELSA_FREEZE_STACK_STYLES[Math.min(coronationFreezeCount, 5)] || null;
  }

  isMovingFrozen(node) {
    const entry = this.getFrozenEntry(node);
    return !!entry && entry.motionMode === "moving";
  }

  isFreezeMovementLocked(node) {
    const entry = this.getFrozenEntry(node);
    return !!entry && entry.motionMode !== "moving";
  }

  hasBubble(node) {
    return !!this.getLastEntry(this.bubbleLayer, node.id);
  }

  getBubbleEntry(node) {
    return this.getLastEntry(this.bubbleLayer, node.id);
  }

  getSpecialChainEntry(node) {
    return this.getLastEntry(this.specialChainLayer, node.id);
  }

  applyFreeze(nodeIds, spec = {}) {
    return this.applyFreezeEntries(nodeIds, spec, {
      freezeKind: "generic",
      persist: true,
      motionMode: "locked"
    });
  }

  applyMovingFreeze(nodeIds, spec = {}) {
    return this.applyFreezeEntries(nodeIds, spec, {
      freezeKind: JUDY_NICK_MOVING_FREEZE_KIND,
      persist: false,
      motionMode: "moving"
    });
  }

  applyFreezeEntries(nodeIds, spec = {}, defaults = {}) {
    const groupId = spec.groupId || this.nextGroupId("freeze");
    const freezeKind = spec.freezeKind || defaults.freezeKind || "generic";
    const persist = typeof spec.persist === "boolean" ? spec.persist : defaults.persist !== false;
    const motionMode = spec.motionMode || defaults.motionMode || "locked";
    const members = new Set(this.freezeGroups.get(groupId) || []);
    let changed = false;
    for (const nodeId of nodeIds) {
      const node = this.getNodeById(nodeId);
      if (!node || node.dead || node.removing) {
        continue;
      }
      const entries = this.getLayerEntries(this.freezeLayer, nodeId)
        .filter((entry) => !(entry.sessionId === spec.sessionId && entry.groupId === groupId));
      entries.push({
        ...spec,
        sessionId: spec.sessionId,
        groupId,
        freezeKind,
        persist,
        motionMode
      });
      this.setLayerEntries(this.freezeLayer, nodeId, entries);
      members.add(nodeId);
      changed = true;
    }
    this.freezeGroups.set(groupId, members);
    if (changed) this.game.strongestModeCoronationElsaFreezeRevision += 1;
    return groupId;
  }

  getFrozenGroupNodes(groupId) {
    const ids = Array.from(this.freezeGroups.get(groupId) || []);
    return ids
      .map((nodeId) => this.getNodeById(nodeId))
      .filter((node) => node && !node.dead && !node.removing);
  }

  clearFrozenGroup(groupId) {
    const nodes = this.getFrozenGroupNodes(groupId);
    for (const node of nodes) {
      const entries = this.getLayerEntries(this.freezeLayer, node.id).filter((entry) => entry.groupId !== groupId);
      this.setLayerEntries(this.freezeLayer, node.id, entries);
    }
    this.freezeGroups.delete(groupId);
    if (nodes.length) this.game.strongestModeCoronationElsaFreezeRevision += 1;
    return nodes;
  }

  findFrozenGroupAt(pos) {
    let candidate = null;
    let bestY = Infinity;
    for (const tsum of this.game.tsums) {
      if (tsum.dead || tsum.removing || !this.isFrozen(tsum)) {
        continue;
      }
      if (distance(pos.x, pos.y, tsum.x, tsum.y) <= this.getEffectiveRadius(tsum) && tsum.y < bestY) {
        bestY = tsum.y;
        candidate = tsum;
      }
    }
    return candidate;
  }

  applyBubble(nodeIds, spec) {
    const bubbleIds = [];
    for (const nodeId of nodeIds) {
      const node = this.getNodeById(nodeId);
      if (!node || node.dead || node.removing) {
        continue;
      }
      const bubbleId = spec.bubbleId || this.nextGroupId("bubble");
      const entries = this.getLayerEntries(this.bubbleLayer, nodeId).filter((entry) => !(entry.sessionId === spec.sessionId && entry.bubbleId === bubbleId));
      entries.push({
        ...spec,
        sessionId: spec.sessionId,
        bubbleId,
        radius: spec.radius
      });
      this.setLayerEntries(this.bubbleLayer, nodeId, entries);
      bubbleIds.push(bubbleId);
    }
    return bubbleIds;
  }

  findBubbleAt(pos) {
    let candidate = null;
    let bestY = Infinity;
    for (const tsum of this.game.tsums) {
      if (tsum.dead || tsum.removing || !this.hasBubble(tsum)) {
        continue;
      }
      if (distance(pos.x, pos.y, tsum.x, tsum.y) <= this.getEffectiveRadius(tsum) && tsum.y < bestY) {
        bestY = tsum.y;
        candidate = { node: tsum, entry: this.getBubbleEntry(tsum) };
      }
    }
    return candidate;
  }

  removeBubble(nodeId, bubbleId = null, sessionId = null) {
    const entries = this.getLayerEntries(this.bubbleLayer, nodeId).filter((entry) => {
      if (bubbleId && entry.bubbleId !== bubbleId) {
        return true;
      }
      if (sessionId && entry.sessionId !== sessionId) {
        return true;
      }
      return false;
    });
    this.setLayerEntries(this.bubbleLayer, nodeId, entries);
  }

  hasFreezeKind(node, freezeKind) {
    return this.getLayerEntries(this.freezeLayer, node.id).some((entry) => entry.freezeKind === freezeKind);
  }

  getFrozenEntriesByKind(node, freezeKind) {
    return this.getLayerEntries(this.freezeLayer, node.id).filter((entry) => entry.freezeKind === freezeKind);
  }

  getFrozenNodesByKind(freezeKind, sessionId = null) {
    return this.game.tsums.filter((tsum) => {
      if (tsum.dead || tsum.removing) {
        return false;
      }
      return this.getLayerEntries(this.freezeLayer, tsum.id).some((entry) => (
        entry.freezeKind === freezeKind &&
        (!sessionId || entry.sessionId === sessionId)
      ));
    });
  }

  getJudyNickMovingFrozenNodes(sessionId = null) {
    return this.getFrozenNodesByKind(JUDY_NICK_MOVING_FREEZE_KIND, sessionId);
  }

  getBubbleNodesBySession(sessionId) {
    return this.game.tsums.filter((tsum) => {
      if (tsum.dead || tsum.removing) {
        return false;
      }
      return this.getLayerEntries(this.bubbleLayer, tsum.id).some((entry) => entry.sessionId === sessionId);
    });
  }

  canBombAffectNode(node, bombType = "normal") {
    if (!node || node.dead || node.removing) {
      return false;
    }
    const frozenEntries = this.getLayerEntries(this.freezeLayer, node.id);
    if (frozenEntries.some((entry) => entry.bombImmune && bombType === "normal")) {
      return false;
    }
    return true;
  }

  getFrozenTapInfo(node) {
    if (!node) {
      return null;
    }
    const entry = this.getFrozenEntry(node);
    if (!entry) {
      return null;
    }
    if (entry.freezeKind === "coronationElsa") {
      return this.getCoronationFrozenTapInfo(node);
    }
    if (entry.freezeKind === "snowQueen") {
      return this.getFreezeKindTapInfo("snowQueen");
    }
    if (entry.freezeKind === JUDY_NICK_MOVING_FREEZE_KIND) {
      return this.getJudyNickMovingFreezeTapInfo(entry.sessionId);
    }
    const targets = this.getFrozenGroupNodes(entry.groupId);
    return {
      targets,
      correctionType: entry.correctionType,
      chargeMultiplier: entry.chargeMultiplier,
      scoreMultiplier: entry.scoreMultiplier,
      effectiveClearCountOverride: entry.effectiveClearCountOverride ?? entry.clearCountOverride,
      additionalClearCount: entry.additionalClearCount || 0,
      type: targets[0] ? this.getResolvedType(targets[0]) : null
    };
  }

  getFreezeKindTapInfo(freezeKind, sessionId = null) {
    const targets = this.getFrozenNodesByKind(freezeKind, sessionId);
    const sample = targets[0] ? this.getFrozenEntriesByKind(targets[0], freezeKind).slice(-1)[0] : null;
    return {
      targets,
      correctionType: sample?.correctionType,
      coinCheatRoute: sample?.coinCheatRoute,
      chargeMultiplier: sample?.chargeMultiplier,
      scoreMultiplier: sample?.scoreMultiplier,
      additionalClearCount: sample?.additionalClearCount || 0,
      type: targets[0] ? this.getResolvedType(targets[0]) : null
    };
  }

  getJudyNickMovingFreezeTapInfo(sessionId = null) {
    return this.getFreezeKindTapInfo(JUDY_NICK_MOVING_FREEZE_KIND, sessionId);
  }

  getCoronationFrozenTapInfo(startNode) {
    if (!startNode || !this.hasFreezeKind(startNode, "coronationElsa")) {
      return null;
    }
    const snapshot = buildCoronationElsaPlannerSnapshot(this.game, this.game.selectedSkillLevel);
    const startIndex = getCoronationElsaPlannerNodeIndex(snapshot, startNode.id);
    const evaluation = evaluateCoronationElsaTapComponents(snapshot, snapshot.initialState);
    const component = evaluation.components.find((entry) => entry.componentIndices.includes(startIndex));
    if (!component) {
      return null;
    }
    const liveById = new Map(this.game.tsums.map((node) => [String(node.id), node]));
    const targets = component.targetIndices
      .map((index) => liveById.get(String(snapshot.nodes[index].id)))
      .filter(Boolean);
    let correctionType = null;
    let chargeMultiplier = null;
    const componentNodes = component.componentIndices
      .map((index) => liveById.get(String(snapshot.nodes[index].id)))
      .filter(Boolean);
    for (const node of componentNodes) {
      const entries = this.getFrozenEntriesByKind(node, "coronationElsa");
      for (const freezeEntry of entries) {
        correctionType = correctionType || freezeEntry.correctionType;
        if (chargeMultiplier == null && typeof freezeEntry.chargeMultiplier === "number") {
          chargeMultiplier = freezeEntry.chargeMultiplier;
        }
      }
    }

    const freezeLayerHistogramOfTappedGroup = buildCoronationElsaFreezeLayerHistogram(this, componentNodes);

    return {
      targets,
      correctionType,
      chargeMultiplier,
      additionalClearCount: component.additionalClearCount,
      type: targets[0] ? this.getResolvedType(targets[0]) : null,
      connectedFrozenCount: component.connectedFrozenCount,
      splashNormalCount: component.splashNormalCount,
      freezeLayerBonus: component.freezeLayerBonus,
      targetsCount: component.physicalTargetCount,
      freezeLayerHistogramOfTappedGroup
    };
  }

  transformNodes(nodeIds, spec) {
    for (const nodeId of nodeIds) {
      const node = this.getNodeById(nodeId);
      if (!node || node.dead || node.removing) {
        continue;
      }
      const entries = this.getLayerEntries(this.transformLayer, nodeId).filter((entry) => entry.sessionId !== spec.sessionId);
      entries.push({
        sessionId: spec.sessionId,
        toTypeId: spec.toTypeId,
        kind: spec.kind || "transform"
      });
      this.setLayerEntries(this.transformLayer, nodeId, entries);
    }
  }

  commitTransforms(sessionId) {
    for (const tsum of this.game.tsums) {
      const entries = this.getLayerEntries(this.transformLayer, tsum.id);
      const commitEntry = entries.find((entry) => entry.sessionId === sessionId);
      if (!commitEntry) {
        continue;
      }
      tsum.type = TSUM_TYPES.find((type) => type.id === commitEntry.toTypeId) || tsum.type;
      this.setLayerEntries(this.transformLayer, tsum.id, entries.filter((entry) => entry.sessionId !== sessionId));
    }
  }

  addSpecialChainNodes(nodeIds, spec) {
    for (const nodeId of nodeIds) {
      const node = this.getNodeById(nodeId);
      if (!node || node.dead || node.removing) {
        continue;
      }
      const entries = this.getLayerEntries(this.specialChainLayer, nodeId).filter((entry) => entry.sessionId !== spec.sessionId);
      entries.push({
        sessionId: spec.sessionId,
        kind: spec.kind,
        scoreMultiplier: spec.scoreMultiplier || 1,
        chargeMultiplier: spec.chargeMultiplier || 1,
        correctionType: spec.correctionType || null,
        coinMultiplier: spec.coinMultiplier || 1,
        splashRadius: spec.splashRadius || 0
      });
      this.setLayerEntries(this.specialChainLayer, nodeId, entries);
    }
  }

  setScaleModifier(spec) {
    const handleId = spec.handleId || this.nextHandleId("scale");
    if (spec.nodeIds && spec.nodeIds.length) {
      for (const nodeId of spec.nodeIds) {
        const node = this.getNodeById(nodeId);
        if (!node || node.dead || node.removing) {
          continue;
        }
        const entries = this.getLayerEntries(this.nodeScaleLayer, nodeId).filter((entry) => entry.sessionId !== spec.sessionId);
        entries.push({
          sessionId: spec.sessionId,
          handleId,
          scale: spec.scale,
          radiusScale: spec.radiusScale
        });
        this.setLayerEntries(this.nodeScaleLayer, nodeId, entries);
      }
    }
    if (spec.typeId) {
      this.typeScaleModifiers.set(handleId, {
        sessionId: spec.sessionId,
        typeId: spec.typeId,
        scale: spec.scale,
        radiusScale: spec.radiusScale
      });
    }
    return { id: handleId };
  }

  applyScaleModifiersToSpawn(tsum) {
    for (const modifier of this.typeScaleModifiers.values()) {
      if (modifier.typeId !== tsum.type.id) {
        continue;
      }
      const entries = this.getLayerEntries(this.nodeScaleLayer, tsum.id);
      entries.push({
        sessionId: modifier.sessionId,
        handleId: modifier.handleId || modifier.sessionId,
        scale: modifier.scale,
        radiusScale: modifier.radiusScale
      });
      this.setLayerEntries(this.nodeScaleLayer, tsum.id, entries);
    }
  }

  setSpawnModifier(spec) {
    const handleId = spec.handleId || this.nextHandleId("spawn");
    this.spawnModifierLayer.set(handleId, { ...spec, id: handleId });
    return { id: handleId };
  }

  removeSpawnModifier(handleId) {
    this.spawnModifierLayer.delete(handleId);
  }

  getTypePopulation(typeId) {
    let count = 0;
    for (const tsum of this.game.tsums) {
      if (tsum.dead || tsum.removing) {
        continue;
      }
      if (this.getResolvedType(tsum).id === typeId) {
        count += 1;
      }
    }
    return count;
  }

  chooseSpawnType(types, weights, fallbackType) {
    // Defensive: ensure we have a types array
    if (!types || !types.length) {
      types = TSUM_TYPES || [];
    }
    weights = weights || [];

    let pool = types.map((type, index) => ({ type, weight: weights[index] || 0 }));
    const blockedIds = new Set();
    const modifiers = this.spawnModifierLayer || new Map();
    for (const modifier of modifiers.values()) {
      if (modifier.blockedTypeId) {
        blockedIds.add(modifier.blockedTypeId);
      }
      if (modifier.blockedTypeIds) {
        modifier.blockedTypeIds.forEach((typeId) => blockedIds.add(typeId));
      }
    }
    pool = pool.filter((entry) => !blockedIds.has(entry.type && entry.type.id));
    if (!pool.length) {
      pool = types.map((type, index) => ({ type, weight: weights[index] || 0 }));
    }

    for (const modifier of modifiers.values()) {
      if (modifier.mode === "gastonLoop" && modifier.myTypeId) {
        if (this.getTypePopulation(modifier.myTypeId) < modifier.targetPopulation) {
          return (TSUM_TYPES || []).find((type) => type.id === modifier.myTypeId) || fallbackType;
        }
        const myEntry = pool.find((entry) => (entry.type && entry.type.id) === modifier.myTypeId);
        if (myEntry) {
          myEntry.weight = Math.max(myEntry.weight, modifier.rate);
          const others = pool.filter((entry) => (entry.type && entry.type.id) !== modifier.myTypeId);
          const remain = Math.max(0.01, 1 - myEntry.weight);
          const othersSum = others.reduce((sum, entry) => sum + entry.weight, 0) || 1;
          for (const entry of others) {
            entry.weight = remain * (entry.weight / othersSum);
          }
        }
      }
    }

    const total = pool.reduce((sum, entry) => sum + entry.weight, 0) || 1;
    let roll = Math.random() * total;
    for (const entry of pool) {
      roll -= entry.weight;
      if (roll <= 0) {
        return entry.type;
      }
    }
    return pool.length ? pool[pool.length - 1].type : fallbackType;
  }

  clearBySource(sessionId) {
    const layeredMaps = [this.freezeLayer, this.bubbleLayer, this.transformLayer, this.specialChainLayer, this.nodeScaleLayer];
    for (const layer of layeredMaps) {
      for (const [nodeId, entries] of layer.entries()) {
        this.setLayerEntries(layer, nodeId, entries.filter((entry) => entry.sessionId !== sessionId));
      }
    }
    for (const [groupId, members] of this.freezeGroups.entries()) {
      const retained = Array.from(members).filter((nodeId) => this.getLayerEntries(this.freezeLayer, nodeId).some((entry) => entry.groupId === groupId));
      if (retained.length) {
        this.freezeGroups.set(groupId, new Set(retained));
      } else {
        this.freezeGroups.delete(groupId);
      }
    }
    for (const [handleId, modifier] of this.typeScaleModifiers.entries()) {
      if (modifier.sessionId === sessionId) {
        this.typeScaleModifiers.delete(handleId);
      }
    }
    for (const [handleId, modifier] of this.spawnModifierLayer.entries()) {
      if (modifier.sessionId === sessionId) {
        this.spawnModifierLayer.delete(handleId);
      }
    }
  }

  clearScaleBySource(sessionId) {
    for (const [nodeId, entries] of this.nodeScaleLayer.entries()) {
      this.setLayerEntries(this.nodeScaleLayer, nodeId, entries.filter((entry) => entry.sessionId !== sessionId));
    }
    for (const [handleId, modifier] of this.typeScaleModifiers.entries()) {
      if (modifier.sessionId === sessionId) {
        this.typeScaleModifiers.delete(handleId);
      }
    }
  }

  onNodesCleared(nodes) {
    const clearedIds = new Set(nodes.map((node) => node.id));
    for (const nodeId of clearedIds) {
      this.freezeLayer.delete(nodeId);
      this.bubbleLayer.delete(nodeId);
      this.transformLayer.delete(nodeId);
      this.specialChainLayer.delete(nodeId);
      this.nodeScaleLayer.delete(nodeId);
    }
    for (const [groupId, members] of this.freezeGroups.entries()) {
      const retained = Array.from(members).filter((nodeId) => !clearedIds.has(nodeId));
      if (retained.length) {
        this.freezeGroups.set(groupId, new Set(retained));
      } else {
        this.freezeGroups.delete(groupId);
      }
    }
  }

  getLayerEntries(layer, nodeId) {
    if (!layer) return [];
    const entries = layer.get(nodeId);
    return Array.isArray(entries) ? entries.slice() : [];
  }

  setLayerEntries(layer, nodeId, entries) {
    if (!layer) return;
    if (!entries || !entries.length) {
      layer.delete(nodeId);
    } else {
      layer.set(nodeId, entries.slice());
    }
  }

  getLastEntry(layer, nodeId) {
    const entries = this.getLayerEntries(layer, nodeId);
    return entries.length ? entries[entries.length - 1] : null;
  }

  getNodeById(id) {
    if (!id) return null;
    const byTsum = (this.game.tsums || []).find((t) => t.id === id);
    if (byTsum) return byTsum;
    const byBomb = (this.game.bombs || []).find((b) => b.id === id);
    return byBomb || null;
  }

  nextGroupId(prefix = "g") {
    const id = `${prefix}_${this._nextGroupCounter}`;
    this._nextGroupCounter += 1;
    return id;
  }

  nextHandleId(prefix = "h") {
    const id = `${prefix}_${this._nextHandleCounter}`;
    this._nextHandleCounter += 1;
    return id;
  }

  getRadiusScale(node) {
    let scale = 1;
    if (!node) return scale;
    const entries = this.getLayerEntries(this.nodeScaleLayer, node.id);
    for (const e of entries) {
      if (typeof e.radiusScale === 'number') {
        scale *= e.radiusScale;
      }
    }
    for (const mod of this.typeScaleModifiers.values()) {
      if (mod.typeId === (node.type && node.type.id) && typeof mod.radiusScale === 'number') {
        scale *= mod.radiusScale;
      }
    }
    return scale;
  }

  getVisualScale(node) {
    let scale = 1;
    if (!node) return scale;
    const entries = this.getLayerEntries(this.nodeScaleLayer, node.id);
    for (const e of entries) {
      if (typeof e.scale === 'number') {
        scale *= e.scale;
      }
    }
    for (const mod of this.typeScaleModifiers.values()) {
      if (mod.typeId === (node.type && node.type.id) && typeof mod.scale === 'number') {
        scale *= mod.scale;
      }
    }
    return scale;
  }

  getResolvedType(node) {
    if (!node) return null;
    const transformEntries = this.getLayerEntries(this.transformLayer, node.id);
    if (transformEntries.length) {
      const last = transformEntries[transformEntries.length - 1];
      if (last && last.toTypeId) {
        return TSUM_TYPES.find((t) => t.id === last.toTypeId) || node.type;
      }
    }
    return node.type;
  }
}

