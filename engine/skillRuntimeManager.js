import { randInt } from '../config.js';
import { getAutoChainSession } from '../tsums/autoChain/skill.js';
import { resolveJudyNickActivationMode } from '../judyNick.js';
import { FINAL_BATTLE_HOOK_TYPE_ID } from '../finalBattleHook.js';
import { isSkillActiveVisualSupported } from '../skillActiveVisuals.js';
import { SKILL_TIMING_TABLE } from '../gameplayTiming.js';
import { SkillRegistry } from './shared.js';

export class SkillRuntimeManager {
  constructor(game, board) {
    this.game = game;
    this.board = board;
    this.sessions = [];
    this.nextSessionId = 0;
    this.nextVisualSequenceId = 0;
    this.pendingActivation = null;
    this.timingPauses = [];
    this.heldFinalBattleHookInput = null;
  }

  reset() {
    this.pendingActivation = null;
    this.timingPauses = [];
    this.heldFinalBattleHookInput = null;
    for (const session of this.sessions.slice()) {
      this.endSession(session, "replaced", { skipEndPause: true });
    }
    this.nextSessionId = 0;
    this.nextVisualSequenceId = 0;
  }

  createSessionId(handlerId) {
    this.nextSessionId += 1;
    return `${handlerId}_${this.nextSessionId}`;
  }

  createVisualSequenceId() {
    this.nextVisualSequenceId += 1;
    return this.nextVisualSequenceId;
  }

  createContext(handler, level, existingSession = null, activationData = null) {
    let createdSession = existingSession;
    return {
      level,
      activationData,
      game: this.game,
      board: this.board,
      clear: this.game.clearPipeline,
      runtime: this,
      rng: { float: Math.random, int: randInt },
      createSession: (spec = {}) => {
        createdSession = {
          id: spec.id || this.createSessionId(handler.id),
          handlerId: handler.id,
          level,
          remainingMs: spec.remainingMs ?? 0,
          cleanupOnEnd: spec.cleanupOnEnd !== false,
          data: spec.data || {},
          schedules: [],
          ...spec
        };
        return createdSession;
      },
      applyFreeze: (nodeIds, spec) => this.board.applyFreeze(nodeIds, spec),
      clearFrozenGroup: (groupId) => this.board.clearFrozenGroup(groupId),
      applyBubble: (nodeIds, spec) => this.board.applyBubble(nodeIds, spec),
      burstBubble: (nodeId, spec = {}) => {
        this.board.removeBubble(nodeId, spec.bubbleId || null, spec.sessionId || null);
      },
      transformNodes: (nodeIds, spec) => this.board.transformNodes(nodeIds, spec),
      setSpawnModifier: (spec) => this.board.setSpawnModifier(spec),
      removeSpawnModifier: (handleId) => this.board.removeSpawnModifier(handleId),
      addSpecialChainNodes: (nodeIds, spec) => this.board.addSpecialChainNodes(nodeIds, spec),
      setScaleModifier: (spec) => this.board.setScaleModifier(spec),
      clearScaleBySource: (sessionId) => this.board.clearScaleBySource(sessionId),
      clearBySource: (sessionId) => this.board.clearBySource(sessionId),
      schedule: (intervalMs, cb) => {
        if (!createdSession) {
          return null;
        }
        const handle = { id: this.board.nextHandleId("timer"), intervalMs, remainingMs: intervalMs, cb };
        createdSession.schedules.push(handle);
        return handle;
      }
    };
  }

  activate(skillId, level, activationData = null) {
    const handler = SkillRegistry[skillId];
    if (
      !handler
      || this.pendingActivation
      || this.isInputLocked()
      || (skillId === FINAL_BATTLE_HOOK_TYPE_ID && this.isFinalBattleHookActive())
    ) {
      return false;
    }
    const presentation = SKILL_TIMING_TABLE[skillId]?.presentation;
    if (this.game?.skillVisualsEnabled !== false && presentation && presentation.durationMs > 0) {
      const currentJudyNickMode = skillId === "judyNick"
        ? this.getSessionsByHandlerId("judyNick")[0]?.data?.currentMode || null
        : null;
      const presentationData = skillId === "judyNick"
        ? {
            ...(activationData || {}),
            judyNickMode: resolveJudyNickActivationMode(currentJudyNickMode, activationData?.judyNickMode),
            judyNickExistingMode: currentJudyNickMode
          }
        : activationData;
      this.pendingActivation = {
        skillId,
        level,
        activationData,
        presentationData,
        sequenceId: this.createVisualSequenceId(),
        remainingMs: presentation.durationMs,
        durationMs: presentation.durationMs,
        pauseClock: presentation.pauseClock === true,
        pausePhysics: presentation.pausePhysics === true
      };
      return true;
    }
    return this.activateNow(skillId, level, activationData);
  }

  activateNow(skillId, level, activationData = null) {
    const handler = SkillRegistry[skillId];
    if (!handler || (skillId === "autoChain" && (level !== 6 || getAutoChainSession(this.game))) || (skillId === FINAL_BATTLE_HOOK_TYPE_ID && this.isFinalBattleHookActive())) {
      return false;
    }
    this.game.moveActiveClearAsideForSkill?.(skillId);
    const ctx = this.createContext(handler, level, null, activationData);
    const session = handler.onActivate(ctx);
    if (!session) {
      return false;
    }
    if (!this.sessions.some((entry) => entry.id === session.id)) {
      this.sessions.push(session);
    }
    if (
      skillId === FINAL_BATTLE_HOOK_TYPE_ID
      && this.heldFinalBattleHookInput?.activationSequenceId != null
    ) {
      this.heldFinalBattleHookInput.sessionId = session.id;
      this.heldFinalBattleHookInput.activationSequenceId = null;
    }
    return true;
  }

  getPresentationState() {
    return this.pendingActivation ? { ...this.pendingActivation } : null;
  }

  getVisualTimingState() {
    const pause = this.timingPauses[this.timingPauses.length - 1];
    return pause ? { ...pause } : null;
  }

  getActiveVisualState() {
    const session = this.sessions
      .slice()
      .reverse()
      .find((entry) => isSkillActiveVisualSupported(entry?.handlerId));
    if (!session) {
      return null;
    }
    const data = session.data || {};
    return {
      sessionId: session.id,
      skillId: session.handlerId,
      remainingMs: session.remainingMs,
      mode: session.handlerId === "judyNick" ? (data.currentMode === "nick" ? "nick" : "judy") : null,
      remainingShots: session.handlerId === "captainLightyear"
        ? Math.max(0, Math.floor(Number(data.remainingShots) || 0))
        : null,
      phase: session.handlerId === "gaston"
        ? (data.loopActive ? "active" : "initialClear")
        : (typeof data.phase === "string" ? data.phase : "active")
    };
  }

  isPresentationActive() {
    return !!this.pendingActivation;
  }

  isInputLocked() {
    if (getAutoChainSession(this.game)?.data.phase === "finish") return true;
    return !!this.pendingActivation || this.timingPauses.length > 0;
  }

  isFinalBattleHookActive() {
    return this.pendingActivation?.skillId === FINAL_BATTLE_HOOK_TYPE_ID
      || this.getSessionsByHandlerId(FINAL_BATTLE_HOOK_TYPE_ID).length > 0;
  }

  captureHeldFinalBattleHookInput(pos, pointerId) {
    if (!pos || pointerId == null) return false;
    const pendingActivation = this.pendingActivation;
    const activeSession = this.getSessionsByHandlerId(FINAL_BATTLE_HOOK_TYPE_ID).at(-1);
    const isHookPresentation = pendingActivation?.skillId === FINAL_BATTLE_HOOK_TYPE_ID;
    const isHookTimingPause = this.timingPauses.some((pause) => pause.skillId === FINAL_BATTLE_HOOK_TYPE_ID);
    const isHookClearPresentation = this.game?.pendingClear?.visual?.skillId === FINAL_BATTLE_HOOK_TYPE_ID;
    if (!isHookPresentation && !(activeSession && (isHookTimingPause || isHookClearPresentation))) {
      return false;
    }
    this.heldFinalBattleHookInput = {
      pointerId,
      pos: { x: pos.x, y: pos.y },
      activationSequenceId: isHookPresentation ? pendingActivation.sequenceId : null,
      sessionId: activeSession?.id || null
    };
    return true;
  }

  releaseHeldFinalBattleHookInput(pointerId) {
    if (this.heldFinalBattleHookInput?.pointerId === pointerId) {
      this.heldFinalBattleHookInput = null;
    }
  }

  clearHeldFinalBattleHookInput() {
    this.heldFinalBattleHookInput = null;
  }

  resumeHeldFinalBattleHookInput() {
    const held = this.heldFinalBattleHookInput;
    if (!held) return false;
    if (this.game?.manualDragPointerId !== held.pointerId) {
      this.heldFinalBattleHookInput = null;
      return false;
    }
    if (
      this.game?.state !== 'playing'
      || this.game?.paused
      || this.game?.timeUp
      || this.game?.actionLock
      || this.game?.pendingClear
      || this.isInputLocked()
    ) {
      return false;
    }
    const session = this.getSessionsByHandlerId(FINAL_BATTLE_HOOK_TYPE_ID)
      .find((entry) => entry.id === held.sessionId);
    this.heldFinalBattleHookInput = null;
    if (!session) return false;
    const started = this.game.inputRouter?.handleChainStart(held.pos) === true;
    if (started) {
      this.game.noteAction?.();
    }
    return started;
  }

  getTimingPauseState() {
    const phases = this.pendingActivation
      ? [this.pendingActivation, ...this.timingPauses]
      : this.timingPauses;
    return {
      pauseClock: phases.some((phase) => phase.pauseClock === true),
      pausePhysics: phases.some((phase) => phase.pausePhysics === true)
    };
  }

  startTimingPause(spec, metadata = {}) {
    if (!spec || !(spec.durationMs > 0)) {
      return null;
    }
    if (metadata.skillId && this.game?.skillVisualsEnabled === false) {
      if (typeof metadata.onComplete === "function") {
        metadata.onComplete();
      }
      return null;
    }
    const pause = {
      ...metadata,
      sequenceId: metadata.sequenceId ?? this.createVisualSequenceId(),
      remainingMs: spec.durationMs,
      durationMs: spec.durationMs,
      pauseClock: spec.pauseClock === true,
      pausePhysics: spec.pausePhysics === true
    };
    this.timingPauses.push(pause);
    return pause;
  }

  skipSkillVisualTiming() {
    const activation = this.pendingActivation;
    this.pendingActivation = null;
    const pauses = this.timingPauses.splice(0);
    if (activation) {
      this.activateNow(activation.skillId, activation.level, activation.activationData);
    }
    for (const pause of pauses) {
      if (typeof pause.onComplete === "function") {
        pause.onComplete();
      }
    }
  }

  updateRaw(dtMs) {
    const rawDtMs = Math.max(0, Number(dtMs) || 0);
    if (this.pendingActivation) {
      this.pendingActivation.remainingMs -= rawDtMs;
      if (this.pendingActivation.remainingMs <= 0) {
        const activation = this.pendingActivation;
        this.pendingActivation = null;
        this.activateNow(activation.skillId, activation.level, activation.activationData);
      }
    }
    for (const pause of this.timingPauses) {
      pause.remainingMs -= rawDtMs;
    }
    const completedPauses = this.timingPauses.filter((pause) => pause.remainingMs <= 0);
    this.timingPauses = this.timingPauses.filter((pause) => pause.remainingMs > 0);
    for (const pause of completedPauses) {
      if (typeof pause.onComplete === "function") {
        pause.onComplete();
      }
    }
  }

  getSessionsByHandlerId(handlerId) {
    return this.sessions.filter((session) => session.handlerId === handlerId);
  }

  endSession(session, reason = "timeout", { skipEndPause = false } = {}) {
    if (!session || session._ending || !this.sessions.some((entry) => entry.id === session.id)) {
      return;
    }
    if (reason === 'timeout' && session.handlerId === 'evolutionTsum' &&
        (this.game.dragging || this.game.pendingClear || this.game.pendingChainClearQueue?.length || session.data.queue.length || session.data.event)) {
      session.data.expired = true;
      session.remainingMs = 0;
      return;
    }
    const handler = SkillRegistry[session.handlerId];
    session._ending = true;
    if (handler && handler.onEnd) {
      handler.onEnd(this.createContext(handler, session.level, session), session, reason);
    }
    if (this.heldFinalBattleHookInput?.sessionId === session.id) {
      this.heldFinalBattleHookInput = null;
    }
    if (session.cleanupOnEnd !== false && handler && handler.cleanupBySession) {
      handler.cleanupBySession(this.createContext(handler, session.level, session), session.id);
    }
    this.sessions = this.sessions.filter((entry) => entry.id !== session.id);
    if (!skipEndPause && reason === "timeout") {
      this.startTimingPause(SKILL_TIMING_TABLE[session.handlerId]?.endPause, {
        kind: "skillEnd",
        skillId: session.handlerId
      });
    }
  }

  update(dtMs) {
    for (const session of this.sessions.slice()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler) {
        continue;
      }
      if (handler.onTick) {
        handler.onTick(this.createContext(handler, session.level, session), session, dtMs);
      }
      for (const timer of session.schedules || []) {
        timer.remainingMs -= dtMs;
        while (timer.remainingMs <= 0) {
          timer.remainingMs += timer.intervalMs;
          timer.cb(this.createContext(handler, session.level, session), session);
        }
      }
      if (Number.isFinite(session.remainingMs)) {
        session.remainingMs -= dtMs;
        if (session.remainingMs <= 0) {
          this.endSession(session, "timeout");
        }
      }
    }
  }

  dispatchTap(pos) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onTap) {
        continue;
      }
      const handled = handler.onTap(this.createContext(handler, session.level, session), session, pos);
      if (handled) {
        return true;
      }
    }
    return false;
  }

  dispatchChainStart(pos) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onChainStart) {
        continue;
      }
      if (handler.onChainStart(this.createContext(handler, session.level, session), session, pos)) {
        return true;
      }
    }
    return false;
  }

  dispatchDrag(pos) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onDrag) {
        continue;
      }
      if (handler.onDrag(this.createContext(handler, session.level, session), session, pos)) {
        return true;
      }
    }
    return false;
  }

  dispatchStrongestModeChain(chain) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onStrongestModeChain) {
        continue;
      }
      if (handler.onStrongestModeChain(
        this.createContext(handler, session.level, session),
        session,
        chain
      )) {
        return true;
      }
    }
    return false;
  }

  dispatchPointerUp(pos) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onPointerUp) {
        continue;
      }
      if (handler.onPointerUp(this.createContext(handler, session.level, session), session, pos)) {
        return true;
      }
    }
    return false;
  }

  dispatchChainCommit(chain) {
    for (const session of this.sessions.slice().reverse()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onChainCommit) {
        continue;
      }
      if (handler.onChainCommit(this.createContext(handler, session.level, session), session, chain)) {
        return true;
      }
    }
    return false;
  }

  augmentClear(request) {
    let nextRequest = request;
    for (const session of this.sessions.slice()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onAugmentClear) {
        continue;
      }
      nextRequest = handler.onAugmentClear(this.createContext(handler, session.level, session), session, nextRequest) || nextRequest;
    }
    return nextRequest;
  }

  dispatchSpawn(node) {
    let result = null;
    for (const session of this.sessions.slice()) {
      const handler = SkillRegistry[session.handlerId];
      if (!handler || !handler.onSpawn) {
        continue;
      }
      const nextResult = handler.onSpawn(this.createContext(handler, session.level, session), session, node);
      if (nextResult) {
        result = nextResult;
      }
    }
    return result;
  }
}

