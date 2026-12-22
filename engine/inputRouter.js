import { distance } from '../config.js';
import { FINAL_BATTLE_HOOK_TYPE_ID } from '../finalBattleHook.js';
import { calculateEffectiveClearCount } from '../bombLogic.js';
import { getLiveTsums } from '../skills/skillHelpers.js';

export class InputRouter {
  constructor(game, board, runtime, clear) {
    this.game = game;
    this.board = board;
    this.runtime = runtime;
    this.clear = clear;
    this.pendingBubbleGesture = null;
  }

  beginBubbleGesture(pos, pointerId) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    const bubble = this.board.findBubbleAt(pos);
    if (!bubble || this.board.getResolvedType(bubble.node)?.id !== "judyNickJudy") {
      return false;
    }
    if (!this.game.startChain(bubble.node, pos)) {
      return false;
    }
    this.pendingBubbleGesture = {
      pointerId,
      node: bubble.node,
      start: { x: pos.x, y: pos.y },
      dragged: false
    };
    return true;
  }

  trackBubbleGesture(pos, pointerId) {
    const pending = this.pendingBubbleGesture;
    if (!pending || pending.pointerId !== pointerId) {
      return false;
    }
    if (distance(pending.start.x, pending.start.y, pos.x, pos.y) >= 8) {
      pending.dragged = true;
    }
    return true;
  }

  finishBubbleGesture(pos, pointerId, cancelled = false) {
    const pending = this.pendingBubbleGesture;
    if (!pending || pending.pointerId !== pointerId) {
      return false;
    }
    this.pendingBubbleGesture = null;
    const isTap = !cancelled && !pending.dragged && (this.game.chain?.length || 0) <= 1;
    if (!isTap) {
      if (cancelled) {
        this.game.cancelActiveChain();
        return true;
      }
      return false;
    }
    this.game.cancelActiveChain();
    return this.handleTap({ x: pending.node.x, y: pending.node.y });
  }

  reset() {
    this.pendingBubbleGesture = null;
  }

  handleTap(pos, { frozenTarget = null } = {}) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    if (frozenTarget && (frozenTarget.dead || frozenTarget.removing || frozenTarget.clearOccupying ||
      !this.game.tsums.includes(frozenTarget) || !this.board.hasFreezeKind(frozenTarget, "coronationElsa"))) return false;
    const frozen = frozenTarget || this.board.findFrozenGroupAt(pos);
    if (frozen) {
      const frozenEntry = this.board.getFrozenEntry(frozen);
      const isCoronationElsaFrozenTap = frozenEntry?.freezeKind === "coronationElsa";
      if (
        isCoronationElsaFrozenTap &&
        this.game.strongestModeEnabled &&
        this.game.myTsum?.id === "coronationElsa"
      ) {
        const readiness = this.game.evaluateStrongestModeCoronationElsaIceTapReadiness?.({
          type: "freeze",
          x: frozen.x,
          y: frozen.y,
          target: frozen
        });
        if (!readiness?.ready) {
          return false;
        }
      }
      const coronationFrozenCountBeforeTap = isCoronationElsaFrozenTap
        ? this.board.getFrozenNodesByKind("coronationElsa").length
        : 0;
      const frozenInfo = this.board.getFrozenTapInfo(frozen);
      if (!frozenInfo || !frozenInfo.targets.length) {
        return false;
      }
      if (isCoronationElsaFrozenTap) {
        frozenInfo.coronationElsaPlannerPrediction = this.game.strongestModeCoronationElsaPendingTapPrediction || null;
        this.game.strongestModeCoronationElsaPendingTapPrediction = null;
        const coronationElsaIceTapLog = {
          coronationFrozenCountBeforeTap,
          collectedFrozenCount: frozenInfo.connectedFrozenCount ?? 0,
          targetsCount: frozenInfo.targetsCount ?? frozenInfo.targets.length,
          actualClearTargetsCount: frozenInfo.targets.length,
          pendingExtraFreezeTap: !!this.game.strongestModeCoronationElsaPendingExtraFreezeTap
        };
        this.game.pushCodexDebugLog("[CORONATION ELSA TEMP DEBUG] ice tap before clear", coronationElsaIceTapLog);
        this.game.logCodexCoronationPayload(
          "[CODEXLOG CORONATION ICE TAP BEFORE CLEAR]",
          coronationElsaIceTapLog
        );
        console.log("[CORONATION ELSA TEMP DEBUG] ice tap before clear", coronationElsaIceTapLog);
        this.game.recordStrongestModeCoronationElsaIceTapStats({
          frozenCountBeforeTap: coronationFrozenCountBeforeTap,
          collectedFrozenCount: frozenInfo.connectedFrozenCount ?? 0,
          actualClearTargetsCount: frozenInfo.targets.length
        });
      }
      if (this.game.coronationElsaDebug && frozenEntry?.freezeKind === "coronationElsa") {
        console.log("[CORONATION ELSA DEBUG] freeze tap clear", {
          boardAliveCount: getLiveTsums(this.game).length,
          connectedFrozenCount: frozenInfo.connectedFrozenCount ?? 0,
          splashNormalCount: frozenInfo.splashNormalCount ?? 0,
          targetsCount: frozenInfo.targetsCount ?? frozenInfo.targets.length,
          freezeLayerBonus: frozenInfo.freezeLayerBonus ?? 0,
          effectiveClearCount: calculateEffectiveClearCount(frozenInfo),
          actualClearTargetsCount: frozenInfo.targets.length,
          freezeLayerHistogramOfTappedGroup: frozenInfo.freezeLayerHistogramOfTappedGroup || {}
        });
      }
      const handled = this.clear.beginClear({
        source: "freeze",
        targets: frozenInfo.targets,
        x: pos.x,
        y: pos.y,
        // Ice stacks increase the clear/coin count, but the bomb roll follows
        // ordinary chain rules and is based only on the Tsums that disappear.
        bombEffectiveClearCount: frozenInfo.targets.length,
        type: frozenInfo.type || this.game.myTsum,
        correctionType: frozenInfo.correctionType,
        coinCheatRoute: frozenInfo.coinCheatRoute,
        chargeMultiplier: frozenInfo.chargeMultiplier,
        scoreMultiplier: frozenInfo.scoreMultiplier,
        effectiveClearCountOverride: frozenInfo.effectiveClearCountOverride,
        additionalClearCount: frozenInfo.additionalClearCount,
        coronationElsaPlannerPrediction: frozenInfo.coronationElsaPlannerPrediction || null,
        coronationElsaIceTapDebug: isCoronationElsaFrozenTap
      });
      return handled;
    }

    const bubble = this.board.findBubbleAt(pos);
    if (bubble) {
      return this.clear.beginClear({
        source: "bubble",
        targets: [bubble.node],
        x: bubble.node.x,
        y: bubble.node.y,
        allowBomb: false,
        type: this.board.getResolvedType(bubble.node)
      });
    }

    return this.runtime.dispatchTap(pos);
  }

  handleChainStart(pos) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    return this.runtime.dispatchChainStart(pos);
  }

  handleDrag(pos) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    return this.runtime.dispatchDrag(pos);
  }

  handlePointerUp(pos) {
    if (this.game.isGameplayInputLocked?.({ ignoreActionLock: true })) {
      return false;
    }
    return this.runtime.dispatchPointerUp(pos);
  }

  handleChainCommit(chain) {
    return this.runtime.dispatchChainCommit(chain);
  }
}

