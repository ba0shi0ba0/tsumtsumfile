import { getPaperFold, cancelPaperTrace } from '../tsums/paperFold/skill.js';
import { WIDTH, PAUSE_BUTTON_RECT, SELECT_TSUM_BUTTON_RECT, SKILL_BUTTON_RECT, DECOR_BUTTON_RECT, AI_AUTO_BUTTON_RECT, STRONGEST_MODE_BUTTON_RECT, AI_LEARNING_BUTTON_RECT, AI_LEARNING_REPEAT_BUTTON_RECT, TSUM_TYPES, ITEM_DEFS, clamp, distance, rectContains, pointInCircle } from '../config.js';
import { CHAIN_INPUT_TUNING, collectSegmentCandidates } from '../chainInput.js';
import { isLaserWeaveHeld, unlockLaserWeaveAudio } from '../laserWeave.js';
import { ADVANCED_SETTINGS_RECTS, DEBUG_ENTRIES, orderDebugEntries } from '../advancedSettings.js';

const TITLE_TSUMS_PER_PAGE = 10;

class ScreenInputMixin {
  onPointerDown(event) {
    unlockLaserWeaveAudio(this);
    this.gameAudio?.unlock();
    if (!this.inputEnabled) {
      return;
    }
    const pos = this.getPointerPosition(event);
    if (this.manualDragPointerId === null) {
      this.dragPointer = pos;
      this.manualDragPoint = null;
      this.manualDragPointerId = event.pointerId;
    }
    if (this.canvas.setPointerCapture) {
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch (error) {
      }
    }

    if (this.state === "title") {
      this.handleTitlePointer(pos);
      return;
    }
    if (this.state === "items") {
      this.handleItemsPointer(pos);
      return;
    }
    if (this.state === "result") {
      this.handleResultPointer(pos);
      return;
    }
    if (this.state !== "playing") {
      return;
    }
    if (rectContains(PAUSE_BUTTON_RECT, pos.x, pos.y)) {
      this.togglePause();
      return;
    }
    if (this.paused) {
      if (rectContains(this.getPauseSkillVisualToggleRect(), pos.x, pos.y)) {
        this.toggleSkillVisuals();
      } else if (rectContains(this.getPauseCheatToggleRect(), pos.x, pos.y)) {
        this.toggleCheat();
      } else if (rectContains(this.getPauseCheatSettingsRect(), pos.x, pos.y)) {
        this.requestCheatSettings();
      } else if (rectContains(this.getPauseSfxToggleRect(), pos.x, pos.y)) {
        this.toggleSfxMuted();
      }
      return;
    }
    if (rectContains(SELECT_TSUM_BUTTON_RECT, pos.x, pos.y)) {
      if (this.battleController?.active) {
        this.battleController.abortBattle();
      }
      this.itemSelection = this.blankItemSelection();
      this.state = "title";
      this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
      return;
    }
    if (rectContains(DECOR_BUTTON_RECT, pos.x, pos.y)) {
      this.triggerFan();
      return;
    }
    if (this.myTsum?.id === 'paperFold' && [AI_AUTO_BUTTON_RECT, AI_LEARNING_BUTTON_RECT, AI_LEARNING_REPEAT_BUTTON_RECT, STRONGEST_MODE_BUTTON_RECT].some(rect => rectContains(rect, pos.x, pos.y))) {
      this.pushCenterMessage('ペーパーフォールドは手動操作専用です', '#ffffff', 1);
      return;
    }
    if (this.tdkDefinition?.id === this.myTsum?.id && !this.tdkDefinition.modes.cpu && [AI_AUTO_BUTTON_RECT, AI_LEARNING_BUTTON_RECT, AI_LEARNING_REPEAT_BUTTON_RECT].some(rect => rectContains(rect, pos.x, pos.y))) {
      this.pushCenterMessage('TDK: CPU未対応', '#ffffff', 1);
      return;
    }
    if (this.tdkDefinition?.id === this.myTsum?.id && !this.tdkDefinition.modes.strongest && rectContains(STRONGEST_MODE_BUTTON_RECT, pos.x, pos.y)) {
      this.pushCenterMessage('TDK: 最強モード未対応', '#ffffff', 1);
      return;
    }
    if (!this.battleContext?.active && rectContains(AI_AUTO_BUTTON_RECT, pos.x, pos.y)) {
      this.aiAutoPlay = !this.aiAutoPlay;
      if (this.aiAutoPlay) {
        this.disableStrongestModeForAi();
      } else {
        this.cancelAiChainAnimation();
        this.clearAiLearningRestartTimer(true);
        this.aiLearningPendingSkillDecision = null;
        this.aiLearningPendingCoronationFreezeDecision = null;
      }
      this.noteAction();
      console.log(`[AI] auto play ${this.aiAutoPlay ? "ON" : "OFF"}`);
      return;
    }
    if (!this.battleContext?.active && rectContains(STRONGEST_MODE_BUTTON_RECT, pos.x, pos.y)) {
      this.strongestModeEnabled = !this.strongestModeEnabled;
      if (this.strongestModeEnabled) {
        this.disableAiModesForStrongestMode();
      } else {
        this.strongestModeCoronationElsaNoFreezeTargetWaitFrames = 0;
        this.strongestModeCoronationElsaEarlyFreezeTapWaitFrames = 0;
        this.strongestModeCoronationElsaUnsafeFreezeTapWaitFrames = 0;
        this.resetStrongestModeCoronationElsaSettleOpportunityState();
        this.resetStrongestModeCoronationElsaIceTapReadiness();
        this.resetStrongestModeCoronationElsaTracePlan();
      }
      this.noteAction();
      return;
    }
    if (!this.battleContext?.active && rectContains(AI_LEARNING_BUTTON_RECT, pos.x, pos.y)) {
      this.aiLearningMode = !this.aiLearningMode;
      this.aiLastState = null;
      this.aiLastAction = null;
      this.aiLastSnapshot = null;
      this.aiLearningPendingSkillDecision = null;
      this.aiLearningPendingCoronationFreezeDecision = null;
      this.aiLearningDelayedBuffer = [];
      if (this.aiLearningMode) {
        this.disableStrongestModeForAi();
      } else {
        this.clearAiLearningRestartTimer(true);
      }
      this.noteAction();
      console.log(`[AI LEARNING] ${this.aiLearningMode ? "ON" : "OFF"}`);
      return;
    }
    if (!this.battleContext?.active && rectContains(AI_LEARNING_REPEAT_BUTTON_RECT, pos.x, pos.y)) {
      this.aiLearningAutoRepeat = !this.aiLearningAutoRepeat;
      if (this.aiLearningAutoRepeat) {
        this.disableStrongestModeForAi();
      } else {
        this.clearAiLearningRestartTimer(true);
      }
      this.noteAction();
      console.log(`[AI LEARNING] auto repeat ${this.aiLearningAutoRepeat ? "ON" : "OFF"}`);
      return;
    }
    if (this.timeUp && !this.dragging) {
      return;
    }
    if (this.isCoingainInputLocked()) {
      this.cancelActiveInputForCoingainLock();
      return;
    }
    if (this.skillRuntime.captureHeldFinalBattleHookInput(pos, event.pointerId)) {
      return;
    }
    if (pointInCircle(SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5, SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h * 0.5, SKILL_BUTTON_RECT.w * 0.5, pos.x, pos.y)) {
      this.noteAction();
      this.attemptSkillActivation(false, this.getJudyNickSkillButtonModeAt(pos));
      return;
    }
    if (this.deferredSkillInput) {
      return;
    }
    if (getPaperFold(this)) {
      if (this.manualDragPointerId === event.pointerId) this.skillRuntime.dispatchTap(pos);
      return;
    }
    // A stationary contact must not own bomb input. Only an active trace does.
    const bomb = this.findBombAt(pos.x, pos.y);
    if (bomb && this.canAcceptBombInput() && !this.heldBombInput) {
      this.heldBombInput = { bomb, pointerId: event.pointerId };
      this.noteAction();
      return;
    }
    if (this.manualDragPointerId !== event.pointerId || this.heldBombInput || this.dragging || this.isGameplayInputLocked({ ignoreActionLock: true })) {
      return;
    }
    if (!this.actionLock && this.inputRouter.beginBubbleGesture(pos, event.pointerId)) {
      this.manualDragPoint = pos;
      this.noteAction();
      return;
    }
    if (!this.actionLock && this.inputRouter.handleTap(pos)) {
      this.noteAction();
      return;
    }
    if (this.actionLock && !this.canQueueChainDuringActiveClear()) {
      return;
    }
    if (bomb) {
      return;
    }
    this.manualDragPoint = pos;
    if (this.inputRouter.handleChainStart(pos)) {
      this.noteAction();
      return;
    }
    const tsum = this.findChainStartTsumAt(pos.x, pos.y);
    if (tsum) {
      if (!this.startChain(tsum, pos)) this.chainTelemetry?.count("startFailures");
    } else {
      this.chainTelemetry?.count("startFailures");
    }
  }

  processDragPoint(pos, manualChainOnly = false, extendManualChain = true) {
    this.dragPointer = pos;
    if (this.state === "playing" && !this.paused && !this.isCoingainInputLocked()) {
      if (!manualChainOnly && this.inputRouter.handleDrag(pos)) {
        this.noteAction();
        return true;
      }
      if (extendManualChain && this.dragging) {
        this.noteAction();
        this.extendChain(pos);
      }
    }
    return false;
  }

  getManualDragPoints(event, rect) {
    const coalescedEvents = typeof event.getCoalescedEvents === "function"
      ? event.getCoalescedEvents()
      : [];
    const events = coalescedEvents.length > 0 ? coalescedEvents : [event];
    const points = events.map((sample) => this.getPointerPosition(sample, rect));
    const endPoint = this.getPointerPosition(event, rect);
    const lastPoint = points[points.length - 1];
    if (!lastPoint || lastPoint.x !== endPoint.x || lastPoint.y !== endPoint.y) {
      points.push(endPoint);
    }
    return points;
  }

  canFollowManualChain() {
    return this.state === "playing" && !this.paused && (!this.timeUp || this.dragging) &&
      !this.heldBombInput && !this.deferredSkillInput && !this.isCoingainInputLocked() &&
      !this.isGameplayInputLocked({ ignoreActionLock: true }) &&
      (this.dragging || !this.actionLock || this.canQueueChainDuringActiveClear());
  }

  advanceManualChainSegment(from, to) {
    if (!this.dragging) {
      if (from.x === to.x && from.y === to.y) return null;
      const { hits } = collectSegmentCandidates(
        from, to, this.tsums,
        (tsum) => this.getBodyRadius(tsum) * CHAIN_INPUT_TUNING.startRadiusScale,
        (tsum) => this.isManualChainTarget(tsum) && !isLaserWeaveHeld(this, tsum)
      );
      for (const { node, entry } of hits) {
        const contact = { x: from.x + (to.x - from.x) * entry, y: from.y + (to.y - from.y) * entry };
        if (!this.startChain(node, contact)) continue;
        return this.extendChainSegment(contact, to);
      }
      return null;
    }
    return this.extendChainSegment(from, to);
  }

  updateHeldChainAfterPhysics(previousPositions) {
    const pos = this.manualDragPoint;
    if (!pos || this.manualDragPointerId == null || this.aiChainAnimating ||
      getPaperFold(this) || this.chainRule?.mode === "finalBattleHook" || !this.canFollowManualChain()) return;
    if (!this.dragging) {
      const tsum = this.findChainStartTsumAt(pos.x, pos.y);
      if (tsum) this.startChain(tsum, pos);
      return;
    }
    if (this.extendChainSegment(pos, pos, 1, { previousPositions }).added) this.noteAction();
  }

  onPointerMove(event) {
    if (getPaperFold(this) && event.pointerId !== this.manualDragPointerId) return;
    if (this.heldBombInput) return;
    if (this.manualDragPointerId !== null && event.pointerId !== this.manualDragPointerId) {
      return;
    }
    if (this.deferredSkillInput) {
      return;
    }
    const measure = this.chainTelemetry ? performance.now() : 0;
    const rect = this.canvas.getBoundingClientRect();
    const pos = this.getPointerPosition(event, rect);
    if (getPaperFold(this)) {
      if (this.state === 'playing' && !this.paused && !this.isGameplayInputLocked({ ignoreActionLock: true })) {
        for (const point of this.getManualDragPoints(event, rect)) this.skillRuntime.dispatchDrag(point);
        this.manualDragPoint = pos;
        this.dragPointer = pos;
        this.noteAction();
      }
      return;
    }
    const moveDistance = this.manualDragPoint ? distance(this.manualDragPoint.x, this.manualDragPoint.y, pos.x, pos.y) : 0;
    this.inputRouter.trackBubbleGesture(pos, event.pointerId);
    const isManualGesture = this.manualDragPoint && this.manualDragPointerId === event.pointerId;
    if (!isManualGesture) {
      this.processDragPoint(pos);
      this.chainTelemetry?.move(measure, 1, moveDistance, performance.now() - measure, 0, 0, 0, 0);
      return;
    }
    if (this.processDragPoint(pos, false, false) || !this.canFollowManualChain()) {
      this.manualDragPoint = pos;
      this.chainTelemetry?.move(measure, 1, moveDistance, performance.now() - measure, 0, 0, 0, 0);
      return;
    }
    const points = this.getManualDragPoints(event, rect);
    const totals = { examined: 0, added: 0, crossed: 0, rejected: 0 };
    let previous = this.manualDragPoint;
    for (const point of points) {
      const result = this.advanceManualChainSegment(previous, point);
      previous = point;
      if (!result) continue;
      totals.examined += result.examined;
      totals.added += result.added;
      totals.crossed += result.crossed;
      totals.rejected += result.rejected;
    }
    this.manualDragPoint = pos;
    this.dragPointer = pos;
    if (this.dragging) this.noteAction();
    this.chainTelemetry?.move(measure, points.length, moveDistance, performance.now() - measure,
      totals.examined, totals.added, totals.crossed, totals.rejected);
  }

  onPointerUp(event) {
    if (this.consumedPointerIds?.delete(event.pointerId)) {
      if (this.manualDragPointerId === event.pointerId) {
        this.manualDragPointerId = null;
        this.manualDragPoint = null;
      }
      this.skillRuntime.releaseHeldFinalBattleHookInput(event.pointerId);
      if (event.type === "pointercancel" && this.deferredSkillInput) {
        this.deferredSkillInput.chain = null;
        this.deferredSkillInput.bomb = null;
      }
      return;
    }
    if (this.heldBombInput?.pointerId === event.pointerId) {
      const held = this.heldBombInput;
      this.heldBombInput = null;
      if (this.manualDragPointerId === event.pointerId) {
        this.manualDragPointerId = null;
        this.manualDragPoint = null;
      }
      if (event.type !== "pointercancel" && this.canAcceptBombInput()) {
        this.explodeBomb(held.bomb);
      }
      return;
    }
    if (event.pointerId !== this.manualDragPointerId) {
      return;
    }
    this.dragPointer = this.getPointerPosition(event);
    const finalSegmentStart = this.manualDragPoint;
    this.manualDragPoint = null;
    this.manualDragPointerId = null;
    this.skillRuntime.releaseHeldFinalBattleHookInput(event.pointerId);
    if (this.deferredSkillInput) {
      if (event.type === "pointercancel") {
        this.deferredSkillInput.chain = null;
        this.deferredSkillInput.bomb = null;
      }
      return;
    }
    if (this.state === "playing" && this.isCoingainInputLocked()) {
      return;
    }
    if (getPaperFold(this) && event.type === "pointercancel") {
      const d = getPaperFold(this).data;
      if (d.phase === 'drawing') { cancelPaperTrace(d); d.phase = 'ready'; }
      return;
    }
    if (this.paused && getPaperFold(this)) return;
    if (this.state === "playing" && this.inputRouter.handlePointerUp(this.dragPointer)) {
      return;
    }
    if (this.state === "playing" && this.inputRouter.finishBubbleGesture(
      this.dragPointer,
      event.pointerId,
      event.type === "pointercancel"
    )) {
      return;
    }
    if (this.state === "playing") {
      if (event.type === "pointercancel") {
        if (this.dragging) this.cancelActiveChain();
        return;
      }
      if (finalSegmentStart && this.canFollowManualChain()) {
        let previous = finalSegmentStart;
        for (const point of this.getManualDragPoints(event, this.canvas.getBoundingClientRect())) {
          if (previous.x !== point.x || previous.y !== point.y) this.advanceManualChainSegment(previous, point);
          previous = point;
        }
      }
      if (this.dragging) this.finishChain();
    }
  }

  handleTitlePointer(pos) {
    if (this.advancedSettingsOpen) {
      this.handleAdvancedSettingsPointer(pos);
      return;
    }
    if (rectContains(ADVANCED_SETTINGS_RECTS.entry, pos.x, pos.y)) {
      this.openAdvancedSettings();
      return;
    }
    const pageButtons = this.getTitlePageButtonRects();
    if (rectContains(pageButtons.previous, pos.x, pos.y)) {
      this.changeTitleCharacterPage(-1);
      return;
    }
    if (rectContains(pageButtons.next, pos.x, pos.y)) {
      this.changeTitleCharacterPage(1);
      return;
    }
    const modeRects = this.getTitleModeRects();
    if (rectContains(modeRects.solo, pos.x, pos.y)) {
      this.battleController?.setMode("solo");
      return;
    }
    if (rectContains(modeRects.battle, pos.x, pos.y)) {
      this.battleController?.setMode("battle");
      return;
    }
    if (rectContains(this.getTitleSkillVisualToggleRect(), pos.x, pos.y)) {
      this.toggleSkillVisuals();
      return;
    }
    if (rectContains(this.getTitleRenderQualityRect(), pos.x, pos.y)) {
      this.cycleRenderQualityMode();
      return;
    }
    if (rectContains(this.getTitleCheatToggleRect(), pos.x, pos.y)) {
      this.toggleCheat();
      return;
    }
    if (rectContains(this.getTitleCheatSettingsRect(), pos.x, pos.y)) {
      this.requestCheatSettings();
      return;
    }
    const selectable = this.getTitleCharacterPageTypes();
    const charRects = this.getTitleCharacterRects();
    for (let i = 0; i < charRects.length; i += 1) {
      if (rectContains(charRects[i], pos.x, pos.y)) {
        const selected = selectable[i];
        this.selectedMyTsumIndex = Math.max(0, TSUM_TYPES.findIndex((type) => type.id === selected.id));
        this.myTsum = TSUM_TYPES[this.selectedMyTsumIndex];
        if (this.myTsum.id === "autoChain") this.selectedSkillLevel = 6;
        this.skillSystem.configure(this.myTsum, this.selectedSkillLevel);
        return;
      }
    }

    const levelButtons = this.getLevelButtonRects();
    if (this.myTsum?.id === "autoChain" &&
      (rectContains(levelButtons.minus, pos.x, pos.y) || rectContains(levelButtons.plus, pos.x, pos.y))) return;
    if (rectContains(levelButtons.minus, pos.x, pos.y)) {
      this.selectedSkillLevel = clamp(this.selectedSkillLevel - 1, 1, 6);
      this.skillSystem.configure(TSUM_TYPES[this.selectedMyTsumIndex], this.selectedSkillLevel);
      return;
    }
    if (rectContains(levelButtons.plus, pos.x, pos.y)) {
      this.selectedSkillLevel = clamp(this.selectedSkillLevel + 1, 1, 6);
      this.skillSystem.configure(TSUM_TYPES[this.selectedMyTsumIndex], this.selectedSkillLevel);
      return;
    }
    if (rectContains(this.getTitlePlayRect(), pos.x, pos.y)) {
      this.itemSelection = this.blankItemSelection();
      this.state = "items";
      this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
    }
  }

  handleItemsPointer(pos) {
    if (rectContains(this.getItemsRenderQualityRect(), pos.x, pos.y)) {
      this.cycleRenderQualityMode();
      return;
    }
    if (rectContains(this.getItemsBackRect(), pos.x, pos.y)) {
      if (this.battleController) {
        this.battleController.returnToTitle();
      } else {
        this.state = "title";
        this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
      }
      return;
    }
    if (rectContains(this.getItemsPlayRect(), pos.x, pos.y)) {
      if (this.getSelectedItemCost() <= this.coins) {
        this.debugLog?.('プレイボタンクリック - アイテム選択:', this.itemSelection);
        if (this.battleController) {
          this.battleController.startSelectedMode();
        } else {
          this.startGame();
        }
      }
      return;
    }
    const itemRects = this.getItemRects();
    for (let i = 0; i < itemRects.length; i += 1) {
      if (!rectContains(itemRects[i], pos.x, pos.y)) {
        continue;
      }
      const item = ITEM_DEFS[i];
      const already = this.itemSelection[item.key];
      if (item.key === "reduce") {
        this.itemSelection.reduce3 = false;
      } else if (item.key === "reduce3") {
        this.itemSelection.reduce = false;
      }
      this.debugLog?.(`アイテムクリック: ${item.key}, 既選択: ${already}, locked: ${this.isItemLocked(item.key)}, cost: ${item.cost}`);
      if (already) {
        this.itemSelection[item.key] = false;
        this.debugLog?.(`${item.key} を未選択に`);
        return;
      }
      if (this.isItemLocked(item.key)) {
        this.debugLog?.(`${item.key} はロックされています`);
        return;
      }
      if (this.getSelectedItemCost() + item.cost <= this.coins) {
        this.itemSelection[item.key] = true;
        this.debugLog?.(`${item.key} を選択しました。更新後のアイテム:`, this.itemSelection);
      } else {
        this.debugLog?.(`${item.key} はコストが足りません。必要: ${item.cost}, 現在のコスト: ${this.getSelectedItemCost()}, 所持: ${this.coins}`);
      }
      return;
    }
  }

  handleResultPointer(pos) {
    if (rectContains(this.getResultRetryRect(), pos.x, pos.y)) {
      if (this.battleStats && this.battleController) {
        this.battleController.prepareRematch();
      }
      this.itemSelection = this.blankItemSelection();
      this.state = "items";
      this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
      return;
    }
    if (rectContains(this.getResultTitleRect(), pos.x, pos.y)) {
      if (this.battleController) {
        this.battleController.returnToTitle();
        return;
      }
      this.itemSelection = this.blankItemSelection();
      this.state = "title";
      this.gameFeel?.reset({ skillReady: this.isSkillReadyForActivation() });
    }
  }

  getTitleCharacterRects() {
    const count = this.getTitleCharacterPageTypes().length;
    const cols = 5;
    const w = 62;
    const h = 62;
    const gapX = 5;
    const gapY = 8;
    const totalWidth = cols * w + Math.max(0, cols - 1) * gapX;
    const startX = (WIDTH - totalWidth) * 0.5;
    const startY = 228;
    return Array.from({ length: count }, (_, i) => ({
      x: startX + (i % cols) * (w + gapX),
      y: startY + Math.floor(i / cols) * (h + gapY),
      w,
      h
    }));
  }

  openAdvancedSettings() {
    this.advancedSettingsOpen = true;
    this.advancedSettingsSection = "developer";
    this.otherDebugExpanded = false;
    this.syncChainTelemetry();
  }

  closeAdvancedSettings() {
    this.advancedSettingsOpen = false;
    this.syncChainTelemetry();
  }

  handleAdvancedSettingsPointer(pos) {
    const hit = (rect) => rectContains(rect, pos.x, pos.y);
    if (hit(ADVANCED_SETTINGS_RECTS.close)) return this.closeAdvancedSettings();
    for (const section of ["game", "display", "developer"]) {
      if (hit(ADVANCED_SETTINGS_RECTS[section])) {
        this.advancedSettingsSection = section;
        return;
      }
    }
    if (this.advancedSettingsSection === "display") {
      if (hit(ADVANCED_SETTINGS_RECTS.renderQuality)) this.cycleRenderQualityMode();
      return;
    }
    if (this.advancedSettingsSection !== "developer") return;
    const currentDebugId = orderDebugEntries(DEBUG_ENTRIES)[0]?.id;
    if (currentDebugId === "chainTelemetry" && hit(ADVANCED_SETTINGS_RECTS.telemetry)) {
      this.setChainTelemetryEnabled(!this.advancedSettings.chainTelemetryEnabled);
    } else if (currentDebugId === "chainTelemetry" && hit(ADVANCED_SETTINGS_RECTS.overlay)) {
      this.setChainTelemetryOverlay(!this.advancedSettings.chainTelemetryOverlay);
    } else if (currentDebugId === "chainTelemetry" && hit(ADVANCED_SETTINGS_RECTS.reset)) {
      this.chainTelemetry?.reset();
    } else if (hit(ADVANCED_SETTINGS_RECTS.other)) {
      this.otherDebugExpanded = !this.otherDebugExpanded;
    }
  }

  getTitleCharacterPageCount() {
    return Math.max(1, Math.ceil(this.getSelectableTsumTypes().length / TITLE_TSUMS_PER_PAGE));
  }

  getTitleCharacterPage() {
    return clamp(this.titleCharacterPage || 0, 0, this.getTitleCharacterPageCount() - 1);
  }

  getTitleCharacterPageTypes() {
    const start = this.getTitleCharacterPage() * TITLE_TSUMS_PER_PAGE;
    return this.getSelectableTsumTypes().slice(start, start + TITLE_TSUMS_PER_PAGE);
  }

  getTitlePageButtonRects() {
    return {
      previous: { x: 5, y: 256, w: 31, h: 76 },
      next: { x: WIDTH - 36, y: 256, w: 31, h: 76 }
    };
  }

  changeTitleCharacterPage(delta) {
    const current = this.getTitleCharacterPage();
    this.titleCharacterPage = clamp(current + delta, 0, this.getTitleCharacterPageCount() - 1);
  }

  getLevelButtonRects() {
    return {
      minus: { x: 48, y: 374, w: 52, h: 42 },
      plus: { x: WIDTH - 100, y: 374, w: 52, h: 42 }
    };
  }

  getTitlePlayRect() {
    return { x: 93, y: 644, w: 228, h: 64 };
  }

  getTitleSkillVisualToggleRect() {
    return { x: 48, y: 542, w: 160, h: 34 };
  }

  getTitleRenderQualityRect() {
    return { x: 216, y: 542, w: 150, h: 34 };
  }

  getTitleCheatToggleRect() {
    return { x: 48, y: 582, w: 160, h: 38 };
  }

  getTitleCheatSettingsRect() {
    return { x: 216, y: 582, w: 150, h: 38 };
  }

  getPauseSkillVisualToggleRect() {
    return { x: 92, y: 278, w: 230, h: 48 };
  }

  getPauseCheatToggleRect() {
    return { x: 48, y: 344, w: 160, h: 48 };
  }

  getPauseCheatSettingsRect() {
    return { x: 216, y: 344, w: 150, h: 48 };
  }

  getPauseSfxToggleRect() {
    return { x: 92, y: 410, w: 230, h: 48 };
  }

  getTitleModeRects() {
    return {
      solo: { x: 48, y: 478, w: 150, h: 34 },
      battle: { x: 216, y: 478, w: 150, h: 34 }
    };
  }

  getItemRects() {
    const rects = [];
    const startX = 27;
    const startY = 229;
    const colGap = 9;
    const rowGap = 10;
    const w = 83;
    const h = 118;
    for (let i = 0; i < ITEM_DEFS.length; i += 1) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      rects.push({
        x: startX + col * (w + colGap),
        y: startY + row * (h + rowGap),
        w,
        h
      });
    }
    return rects;
  }

  getItemsBackRect() {
    return { x: 28, y: 644, w: 126, h: 64 };
  }

  getItemsRenderQualityRect() {
    return { x: 92, y: 582, w: 230, h: 38 };
  }

  getItemsPlayRect() {
    return { x: 170, y: 644, w: 216, h: 64 };
  }

  getResultRetryRect() {
    return { x: 72, y: 604, w: 270, h: 52 };
  }

  getResultTitleRect() {
    return { x: 118, y: 666, w: 178, h: 40 };
  }

  getSelectedItemCost() {
    return ITEM_DEFS.reduce((sum, item) => sum + (this.itemSelection[item.key] ? item.cost : 0), 0);
  }

  isItemLocked(key) {
    if (key === "reduce") {
      return !!this.itemSelection.reduce3;
    }
    if (key === "reduce3") {
      return !!this.itemSelection.reduce;
    }
    return false;
  }

}

export function installScreenInputMethods(GameClass) {
  for (const key of Object.getOwnPropertyNames(ScreenInputMixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(
      GameClass.prototype,
      key,
      Object.getOwnPropertyDescriptor(ScreenInputMixin.prototype, key)
    );
  }
}
