import { drawPaperFold, hidePaperBody } from './tsums/paperFold/visuals.js';
import {
  WIDTH,
  HEIGHT,
  APP_VERSION,
  HUD_HEIGHT,
  FIELD_CENTER_X,
  FIELD_TOP,
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_HEIGHT,
  TSUM_RADIUS,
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
  ITEM_DEFS,
  clamp,
  lerp,
  rand,
  randInt,
  distance,
  formatNumber,
  rectContains,
  easeOutCubic,
  easeOutBack,
  pointInCircle,
  makeRoundedRectPath,
  makeEllipsePath,
  drawGlossButton,
  drawStarPath
} from './config.js';
import { drawLiliaBat } from './lilia.js';
import { drawFinalBattleHookOverlay } from './finalBattleHook.js';
import { drawDopaBackdrop, drawDopaForeground } from './dopa.js';
import { drawLaserWeave, getLaserWeaveSession, isLaserWeaveFiring } from './laserWeave.js';
import { drawTsumArtwork, preloadTsumImages } from './tsumImages.js';
import { drawSkillPresentation, drawSkillSecondaryVisual } from './skillPresentationVisuals.js';
import {
  getSkillActiveThemeId,
  resolveSkillActiveVisualFrame,
  drawSkillActiveBackdrop,
  drawSkillActiveFieldBackground,
  drawSkillActiveForeground
} from './skillActiveVisuals.js';
import { drawGameFeelField, drawGameFeelHud } from './gameFeel.js';
import { sampleCoinFlight } from './coinFlights.js';
import { ADVANCED_SETTINGS_RECTS, DEBUG_ENTRIES, isChainTelemetryEnabled, orderDebugEntries } from './advancedSettings.js';

let sharedFeltTexture = null;

export class UIRenderer {
  constructor(game) {
    this.game = game;
    this.feltTexture = this.profile().drawTextures
      ? sharedFeltTexture || (sharedFeltTexture = this.createFeltTexture())
      : null;
    preloadTsumImages(TSUM_TYPES, { enabled: this.profile().drawArtwork });
    this.activeSkillVisualTransition = null;
    this.currentActiveSkillVisualFrame = null;
    this.gradientCaches = new WeakMap();
  }

  getCachedGradient(ctx, key, factory) {
    if (!ctx || typeof ctx !== "object") {
      return factory(ctx);
    }
    let cache = this.gradientCaches.get(ctx);
    if (!cache) {
      cache = new Map();
      this.gradientCaches.set(ctx, cache);
    }
    if (cache.has(key)) {
      return cache.get(key);
    }
    const gradient = factory(ctx);
    cache.set(key, gradient);
    return gradient;
  }

  onRenderQualityChanged() {
    if (this.profile().drawTextures && !this.feltTexture) {
      this.feltTexture = sharedFeltTexture || (sharedFeltTexture = this.createFeltTexture());
    }
  }

  profile() {
    return this.game.getRenderQualityProfile?.() || {
      drawArtwork: true,
      drawTextures: true,
      drawDecorations: true,
      drawBodyShadows: true,
      drawTransientEffects: true,
      useRichSurfaces: true,
      particleScale: 1,
      skillVisualDetail: "full",
      activeSkillVisualDetail: "full"
    };
  }

  render(ctx) {
    this.currentActiveSkillVisualFrame = this.resolveActiveSkillVisualFrame();
    this.drawBackdrop(ctx);
    drawSkillActiveBackdrop(ctx, this.currentActiveSkillVisualFrame);
    if (this.game.state === "title") {
      this.drawTitleScreen(ctx);
    } else if (this.game.state === "items") {
      this.drawItemScreen(ctx);
    } else if (this.game.state === "playing" || this.game.state === "battleWaiting") {
      this.drawGameScreen(ctx);
    } else if (this.game.state === "result") {
      this.drawResultScreen(ctx);
    }
    this.drawVersion(ctx);
  }

  drawVersion(ctx) {
    const isSelectionScreen = this.game.state === "title" || this.game.state === "items";
    ctx.save();
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.font = '700 9px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.shadowColor = "rgba(0,24,54,0.75)";
    ctx.shadowBlur = 2;
    ctx.fillText(`v${APP_VERSION}`, WIDTH - (isSelectionScreen ? 20 : 7), isSelectionScreen ? 64 : 139);
    ctx.restore();
  }

  createFeltTexture() {
    const texture = document.createElement("canvas");
    texture.width = WIDTH;
    texture.height = HEIGHT;
    const tctx = texture.getContext("2d");
    tctx.clearRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 5200; i += 1) {
      const bright = i % 3 !== 0;
      tctx.fillStyle = bright ? "rgba(224,255,255,0.038)" : "rgba(0,70,126,0.032)";
      tctx.beginPath();
      tctx.arc(rand(0, WIDTH), rand(0, HEIGHT), rand(0.35, 1.2), 0, Math.PI * 2);
      tctx.fill();
    }
    for (let i = 0; i < 520; i += 1) {
      const x = rand(0, WIDTH);
      const y = rand(0, HEIGHT);
      tctx.strokeStyle = i % 4 === 0
        ? "rgba(0,64,114,0.032)"
        : "rgba(225,255,255,0.034)";
      tctx.lineWidth = rand(0.35, 0.85);
      tctx.beginPath();
      tctx.moveTo(x, y);
      tctx.lineTo(x + rand(-10, 10), y + rand(-2.5, 2.5));
      tctx.stroke();
    }
    return texture;
  }

  drawStitchedRoundedRect(ctx, x, y, w, h, radius, alpha = 0.62) {
    if (!this.profile().drawDecorations) {
      return;
    }
    ctx.save();
    ctx.setLineDash([1.5, 3.2]);
    ctx.lineCap = "round";
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = `rgba(226,255,255,${alpha})`;
    ctx.shadowBlur = 2;
    ctx.shadowColor = "rgba(116,244,255,0.45)";
    makeRoundedRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();
    ctx.restore();
  }

  drawBackdrop(ctx) {
    const profile = this.profile();
    if (!profile.useRichSurfaces) {
      ctx.fillStyle = "#087ca8";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      return;
    }
    const g = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    g.addColorStop(0, "#7EF2FF");
    g.addColorStop(0.16, "#35D4EE");
    g.addColorStop(0.48, "#13B2DC");
    g.addColorStop(0.78, "#0B93C5");
    g.addColorStop(1, "#0774AE");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    if (!profile.drawDecorations) {
      return;
    }

    ctx.save();
    ctx.globalAlpha = 0.2;
    const topGlow = ctx.createLinearGradient(0, 0, 0, 190);
    topGlow.addColorStop(0, "rgba(255,255,255,0.82)");
    topGlow.addColorStop(0.55, "rgba(255,255,255,0.16)");
    topGlow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, WIDTH, 190);
    ctx.globalAlpha = 0.3;
    const sideShade = ctx.createLinearGradient(0, 0, WIDTH, 0);
    sideShade.addColorStop(0, "rgba(0,72,140,0.58)");
    sideShade.addColorStop(0.22, "rgba(255,255,255,0)");
    sideShade.addColorStop(0.78, "rgba(255,255,255,0)");
    sideShade.addColorStop(1, "rgba(0,72,140,0.56)");
    ctx.fillStyle = sideShade;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = 1;
    if (profile.drawTextures) {
      ctx.drawImage(this.feltTexture, 0, 0);
    }
    ctx.restore();

    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = "rgba(121,255,255,0.38)";
    ctx.strokeStyle = "rgba(226,255,255,0.48)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(WIDTH * 0.5, -80, 306, 0.12, Math.PI - 0.12);
    ctx.stroke();
    ctx.setLineDash([1.5, 4]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(234,255,255,0.62)";
    ctx.beginPath();
    ctx.arc(WIDTH * 0.5, -76, 302, 0.12, Math.PI - 0.12);
    ctx.stroke();
    ctx.restore();
  }

  drawDisneyLogo(ctx) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.shadowBlur = 6;
    ctx.shadowColor = "rgba(255,255,255,0.35)";
    ctx.font = 'italic 18px "Brush Script MT", "Segoe Script", cursive';
    ctx.fillText("Disney", WIDTH * 0.5, 22);
    ctx.restore();
  }

  drawTsumTsumLogo(ctx) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = '900 20px "Trebuchet MS", sans-serif';
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.5;
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.shadowColor = "rgba(0,42,92,0.42)";
    ctx.strokeStyle = "#ffffff";
    const grad = ctx.createLinearGradient(WIDTH * 0.5 - 52, 0, WIDTH * 0.5 + 52, 0);
    grad.addColorStop(0, "#ff5b5b");
    grad.addColorStop(0.2, "#ff9f47");
    grad.addColorStop(0.4, "#ffe95f");
    grad.addColorStop(0.6, "#7df07d");
    grad.addColorStop(0.8, "#6ab9ff");
    grad.addColorStop(1, "#af73ff");
    ctx.strokeText("TsumTsum", WIDTH * 0.5, HEIGHT - 10);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = grad;
    ctx.fillText("TsumTsum", WIDTH * 0.5, HEIGHT - 10);
    ctx.restore();
  }

  drawFieldShell(ctx) {
    const shellTop = FIELD_TOP - 12;
    const shellBottom = FIELD_BOTTOM + 10;
    const topLipY = FIELD_TOP + 8;
    const bottomLipY = FIELD_BOTTOM - 7;
    const profile = this.profile();

    if (!profile.drawDecorations) {
      ctx.save();
      ctx.fillStyle = profile.useRichSurfaces ? "rgba(0,58,120,0.5)" : "#12355f";
      ctx.fillRect(0, FIELD_TOP - 4, WIDTH, FIELD_HEIGHT + 8);
      ctx.strokeStyle = "rgba(190,248,255,0.7)";
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, FIELD_TOP - 2.5, WIDTH - 3, FIELD_HEIGHT + 5);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 5;
    ctx.shadowColor = "rgba(0,38,92,0.58)";
    const shellGrad = ctx.createLinearGradient(0, shellTop, 0, shellBottom);
    shellGrad.addColorStop(0, "rgba(176,255,255,0.4)");
    shellGrad.addColorStop(0.12, "rgba(24,203,225,0.34)");
    shellGrad.addColorStop(0.54, "rgba(0,96,163,0.2)");
    shellGrad.addColorStop(1, "rgba(0,52,124,0.54)");
    ctx.fillStyle = shellGrad;
    ctx.beginPath();
    ctx.moveTo(-12, topLipY);
    ctx.quadraticCurveTo(FIELD_CENTER_X, shellTop, WIDTH + 12, topLipY);
    ctx.lineTo(WIDTH + 12, bottomLipY);
    ctx.quadraticCurveTo(FIELD_CENTER_X, shellBottom, -12, bottomLipY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    const topGradient = ctx.createLinearGradient(0, FIELD_TOP, WIDTH, FIELD_TOP);
    if (this.game.feverSystem.active) {
      const shift = (this.game.elapsed * 120) % 360;
      topGradient.addColorStop(0, `hsl(${shift}, 100%, 72%)`);
      topGradient.addColorStop(0.5, `hsl(${(shift + 90) % 360}, 100%, 75%)`);
      topGradient.addColorStop(1, `hsl(${(shift + 180) % 360}, 100%, 72%)`);
    } else {
      topGradient.addColorStop(0, "rgba(221,255,255,0.76)");
      topGradient.addColorStop(0.5, "rgba(88,247,255,0.86)");
      topGradient.addColorStop(1, "rgba(13,173,216,0.68)");
    }
    ctx.shadowBlur = 14;
    ctx.shadowColor = "rgba(109,250,255,0.58)";
    ctx.lineCap = "round";
    ctx.lineWidth = 9;
    ctx.strokeStyle = topGradient;
    ctx.beginPath();
    ctx.moveTo(-8, topLipY);
    ctx.quadraticCurveTo(FIELD_CENTER_X, FIELD_TOP - 13, WIDTH + 8, topLipY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, bottomLipY);
    ctx.quadraticCurveTo(FIELD_CENTER_X, FIELD_BOTTOM + 12, WIDTH + 8, bottomLipY);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.lineCap = "round";
    ctx.setLineDash([1.5, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(235,255,255,0.7)";
    ctx.beginPath();
    ctx.moveTo(8, FIELD_TOP + 20);
    ctx.quadraticCurveTo(FIELD_CENTER_X, FIELD_TOP + 4, WIDTH - 8, FIELD_TOP + 20);
    ctx.stroke();
    ctx.strokeStyle = "rgba(169,250,255,0.5)";
    ctx.beginPath();
    ctx.moveTo(8, FIELD_BOTTOM - 18);
    ctx.quadraticCurveTo(FIELD_CENTER_X, FIELD_BOTTOM - 2, WIDTH - 8, FIELD_BOTTOM - 18);
    ctx.stroke();
    ctx.restore();
  }

  drawCoingainFloorGauge(ctx, bottomLipY) {
    const status = this.game.getCoingainStatus?.();
    if (!status?.active) {
      return;
    }

    const progress = clamp(status.lotteryRemainder / 30, 0, 1);
    const pendingCount = Math.max(0, Math.floor(status.pendingLotteryCount || 0));
    const gauge = { x: 8, y: FIELD_TOP + 116, w: 16, h: 116 };
    const fillH = gauge.h * progress;
    ctx.save();
    ctx.shadowBlur = 8;
    ctx.shadowColor = "rgba(255,210,72,0.34)";
    makeRoundedRectPath(ctx, gauge.x, gauge.y, gauge.w, gauge.h, 7);
    ctx.fillStyle = "rgba(70,48,8,0.62)";
    ctx.fill();
    const grad = ctx.createLinearGradient(gauge.x, gauge.y + gauge.h, gauge.x, gauge.y);
    grad.addColorStop(0, "#ff9f1a");
    grad.addColorStop(0.55, "#ffd645");
    grad.addColorStop(1, "#fff6b8");
    makeRoundedRectPath(ctx, gauge.x + 3, gauge.y + gauge.h - fillH + 3, gauge.w - 6, Math.max(0, fillH - 6), 4);
    ctx.fillStyle = grad;
    ctx.fill();
    makeRoundedRectPath(ctx, gauge.x, gauge.y, gauge.w, gauge.h, 7);
    ctx.strokeStyle = "rgba(255,234,144,0.58)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (pendingCount > 0) {
      ctx.fillStyle = "#fff7c7";
      ctx.font = '900 11px "Trebuchet MS", sans-serif';
      ctx.fillText(`待×${pendingCount}`, gauge.x + gauge.w * 0.5, gauge.y - 12);
    }
    ctx.fillStyle = "#fff7c7";
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`×${Math.max(0, Math.floor(status.lotteryDrawCount || 0))}`, gauge.x + gauge.w * 0.5, gauge.y + gauge.h + 15);
    ctx.restore();
  }

  drawFieldContents(ctx) {
    const profile = this.profile();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-14, FIELD_TOP + 18);
    ctx.quadraticCurveTo(FIELD_CENTER_X, FIELD_TOP - 4, WIDTH + 14, FIELD_TOP + 18);
    ctx.lineTo(WIDTH + 14, FIELD_BOTTOM - 16);
    ctx.quadraticCurveTo(FIELD_CENTER_X, FIELD_BOTTOM + 7, -14, FIELD_BOTTOM - 16);
    ctx.closePath();
    ctx.clip();
    if (profile.useRichSurfaces) {
      ctx.fillStyle = this.getCachedGradient(ctx, "fieldFill", (context) => {
        const fillGrad = context.createLinearGradient(0, FIELD_TOP - 8, 0, FIELD_BOTTOM + 10);
        fillGrad.addColorStop(0, "#315E91");
        fillGrad.addColorStop(0.14, "#183F74");
        fillGrad.addColorStop(0.48, "#0B285E");
        fillGrad.addColorStop(0.84, "#071E50");
        fillGrad.addColorStop(1, "#092C67");
        return fillGrad;
      });
    } else {
      ctx.fillStyle = "#10284f";
    }
    ctx.fillRect(0, FIELD_TOP - 10, WIDTH, FIELD_HEIGHT + 22);

    if (profile.drawDecorations) {
      ctx.save();
      ctx.fillStyle = this.getCachedGradient(ctx, "fieldInnerShade", (context) => {
        const innerShade = context.createRadialGradient(FIELD_CENTER_X, FIELD_TOP + 70, 18, FIELD_CENTER_X, (FIELD_TOP + FIELD_BOTTOM) * 0.54, FIELD_HEIGHT * 0.82);
        innerShade.addColorStop(0, "rgba(144,235,255,0.16)");
        innerShade.addColorStop(0.34, "rgba(68,183,230,0.03)");
        innerShade.addColorStop(1, "rgba(0,5,34,0.42)");
        return innerShade;
      });
      ctx.fillRect(0, FIELD_TOP - 10, WIDTH, FIELD_HEIGHT + 22);
      ctx.restore();
    }

    if (profile.drawTextures && this.feltTexture) {
      ctx.save();
      ctx.globalCompositeOperation = "soft-light";
      ctx.globalAlpha = 0.24;
      ctx.drawImage(this.feltTexture, 0, FIELD_TOP - 10, WIDTH, FIELD_HEIGHT + 22, 0, FIELD_TOP - 10, WIDTH, FIELD_HEIGHT + 22);
      ctx.restore();
    }

    if (profile.drawDecorations) {
      ctx.save();
      ctx.fillStyle = this.getCachedGradient(ctx, "fieldSideShade", (context) => {
        const sideShade = context.createLinearGradient(0, 0, WIDTH, 0);
        sideShade.addColorStop(0, "rgba(0,8,34,0.24)");
        sideShade.addColorStop(0.16, "rgba(0,40,92,0.04)");
        sideShade.addColorStop(0.84, "rgba(0,40,92,0.04)");
        sideShade.addColorStop(1, "rgba(0,8,34,0.24)");
        return sideShade;
      });
      ctx.fillRect(0, FIELD_TOP - 10, WIDTH, FIELD_HEIGHT + 22);
      ctx.restore();
    }

    const feelState = this.game.gameFeel?.getRenderState();
    if (feelState?.chain.level >= 4 && profile.drawTransientEffects) {
      ctx.fillStyle = `rgba(0,5,22,${(0.06 * (profile.gameFeelScale || 0)).toFixed(3)})`;
      ctx.fillRect(0, FIELD_TOP - 10, WIDTH, FIELD_HEIGHT + 22);
    }

    this.drawFeverBackdropOverlay(ctx);
    drawSkillActiveFieldBackground(ctx, this.currentActiveSkillVisualFrame);
    drawDopaBackdrop(ctx, this.game);

    const bodies = this.game.renderBodies.length ? this.game.renderBodies : this.game.getRenderableBodies();
    for (const body of bodies) {
      if (hidePaperBody(this.game, body)) continue;
      if (body.isBomb) {
        body.draw(ctx);
      } else {
        body.draw(ctx, this.game.chainSet.has(body.id), this.game.elapsed);
      }
    }
    if (profile.drawTransientEffects) {
      this.drawSkillChargeFlights(ctx);
    }

    drawPaperFold(ctx, this.game);
    this.drawLiliaSkillOverlay(ctx);
    drawFinalBattleHookOverlay(ctx, this.game);
    this.drawChain(ctx);
    drawSkillActiveForeground(ctx, this.currentActiveSkillVisualFrame);
    drawDopaForeground(ctx, this.game, { hideResult: true });
    drawLaserWeave(ctx, this.game, profile);

    if (profile.drawDecorations) {
      ctx.save();
      const rimHighlight = ctx.createLinearGradient(0, FIELD_TOP, 0, FIELD_TOP + 120);
      rimHighlight.addColorStop(0, "rgba(255,255,255,0.2)");
      rimHighlight.addColorStop(0.42, "rgba(101,230,255,0.06)");
      rimHighlight.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = rimHighlight;
      ctx.fillRect(0, FIELD_TOP - 2, WIDTH, 104);
      ctx.restore();
    }

    ctx.restore();
  }

  drawTopHUDReal(ctx) {
    const timerX = 50;
    const timerY = 64;
    const timerRadius = 42;
    const timerRatio = clamp(this.game.timeRemaining / this.game.gameDuration, 0, 1);
    const urgentTimer = this.game.state === "playing" && !this.game.timeUp && !this.game.paused && this.game.timeRemaining > 0 && this.game.timeRemaining <= 10;
    const criticalTimer = urgentTimer && this.game.timeRemaining <= 5;
    const beat = urgentTimer ? Math.max(0, Math.sin((this.game.elapsed || 0) * (criticalTimer ? 13 : 8))) : 0;
    const timerScale = 1 + beat * (criticalTimer ? 0.08 : 0.035);
    ctx.save();
    if (urgentTimer) {
      ctx.translate(timerX, timerY);
      ctx.scale(timerScale, timerScale);
      ctx.translate(-timerX, -timerY);
    }
    ctx.shadowBlur = criticalTimer ? 18 : 14;
    ctx.shadowOffsetY = 5;
    ctx.shadowColor = criticalTimer ? "rgba(255,75,75,0.62)" : "rgba(0,74,135,0.36)";
    ctx.fillStyle = this.getCachedGradient(ctx, "hudTimer", (context) => {
      const timerGrad = context.createRadialGradient(timerX - 10, timerY - 12, 4, timerX, timerY, timerRadius);
      timerGrad.addColorStop(0, "#F8FFFF");
      timerGrad.addColorStop(0.25, "#89F7FF");
      timerGrad.addColorStop(0.7, "#19B9DE");
      timerGrad.addColorStop(1, "#0572B4");
      return timerGrad;
    });
    ctx.beginPath();
    ctx.arc(timerX, timerY, timerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "rgba(220,253,255,0.72)";
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(timerX, timerY, timerRadius - 3, 0, Math.PI * 2);
    ctx.clip();
    const timerSheen = ctx.createLinearGradient(timerX, timerY - timerRadius, timerX, timerY);
    timerSheen.addColorStop(0, "rgba(255,255,255,0.42)");
    timerSheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = timerSheen;
    ctx.beginPath();
    ctx.ellipse(timerX, timerY - timerRadius * 0.42, timerRadius * 0.72, timerRadius * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,255,255,0.24)";
    ctx.beginPath();
    ctx.arc(timerX, timerY, timerRadius - 12, -Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = this.game.timeRemaining <= 10 ? (criticalTimer ? "#ff5b5b" : "#ff816e") : "#fff176";
    ctx.shadowBlur = criticalTimer ? 10 : 5;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(timerX, timerY, timerRadius - 12, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * timerRatio);
    ctx.stroke();
    ctx.shadowBlur = 2;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = criticalTimer ? "#fff0eb" : "#ffffff";
    ctx.shadowBlur = 2;
    ctx.shadowColor = "rgba(0,0,0,0.4)";
    ctx.font = '900 31px "Trebuchet MS", sans-serif';
    ctx.fillText(`${Math.ceil(this.game.timeRemaining)}`, timerX, timerY - 3);
    ctx.font = '800 9px "Trebuchet MS", sans-serif';
    ctx.fillText(isLaserWeaveFiring(this.game) ? "HOLD" : "TIME", timerX, timerY + 22);
    ctx.restore();

    const scoreX = 108;
    const scoreY = 26;
    const scoreW = 218;
    const scoreH = 37;
    ctx.save();
    ctx.shadowBlur = 11;
    ctx.shadowOffsetY = 3;
    ctx.shadowColor = "rgba(0,49,112,0.34)";
    makeRoundedRectPath(ctx, scoreX, scoreY, scoreW, scoreH, scoreH * 0.5);
    ctx.fillStyle = this.getCachedGradient(ctx, "hudScorePanel", (context) => {
      const scoreGrad = context.createLinearGradient(scoreX, scoreY, scoreX, scoreY + scoreH);
      scoreGrad.addColorStop(0, "rgba(88,151,220,0.92)");
      scoreGrad.addColorStop(0.45, "rgba(25,78,162,0.9)");
      scoreGrad.addColorStop(1, "rgba(16,46,116,0.94)");
      return scoreGrad;
    });
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save();
    makeRoundedRectPath(ctx, scoreX + 2, scoreY + 2, scoreW - 4, scoreH * 0.46, scoreH * 0.35);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "rgba(195,248,255,0.58)";
    makeRoundedRectPath(ctx, scoreX, scoreY, scoreW, scoreH, scoreH * 0.5);
    ctx.stroke();
    this.drawStitchedRoundedRect(ctx, scoreX + 5, scoreY + 4, scoreW - 10, scoreH - 8, (scoreH - 8) * 0.5, 0.52);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.shadowBlur = 2;
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.font = '800 9px "Trebuchet MS", sans-serif';
    ctx.fillText("SCORE", scoreX + scoreW * 0.5, scoreY + 9);
    const scorePulse = this.game.scoreHudPulse || 0;
    ctx.save();
    ctx.translate(scoreX + scoreW * 0.5, scoreY + 26);
    if (scorePulse > 0.01) {
      const sScale = 1 + scorePulse * 0.13;
      ctx.scale(sScale, sScale);
      ctx.shadowBlur = 10 * scorePulse;
      ctx.shadowColor = "rgba(255,235,120,0.85)";
    }
    ctx.fillStyle = scorePulse > 0.25 ? "#fff8b8" : "#fffce3";
    ctx.font = '900 21px "Trebuchet MS", sans-serif';
    ctx.fillText(formatNumber(this.game.displayedScore), 0, 0);
    ctx.restore();
    ctx.restore();

    const coinX = 147;
    const coinY = 68;
    const coinW = 154;
    const coinH = 27;
    ctx.save();
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
    ctx.shadowColor = "rgba(0,61,118,0.24)";
    makeRoundedRectPath(ctx, coinX, coinY, coinW, coinH, coinH * 0.5);
    ctx.fillStyle = this.getCachedGradient(ctx, "hudCoinPanel", (context) => {
      const coinPanelGrad = context.createLinearGradient(coinX, coinY, coinX, coinY + coinH);
      coinPanelGrad.addColorStop(0, "rgba(58,174,213,0.84)");
      coinPanelGrad.addColorStop(0.55, "rgba(14,114,166,0.9)");
      coinPanelGrad.addColorStop(1, "rgba(6,76,128,0.94)");
      return coinPanelGrad;
    });
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save();
    makeRoundedRectPath(ctx, coinX + 2, coinY + 1.5, coinW - 4, coinH * 0.44, coinH * 0.34);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(186,248,255,0.52)";
    ctx.lineWidth = 1.6;
    makeRoundedRectPath(ctx, coinX, coinY, coinW, coinH, coinH * 0.5);
    ctx.stroke();
    this.drawStitchedRoundedRect(ctx, coinX + 4, coinY + 3, coinW - 8, coinH - 6, (coinH - 6) * 0.5, 0.42);
    ctx.fillStyle = this.getCachedGradient(ctx, "hudCoinIcon", (context) => {
      const coinGrad = context.createRadialGradient(COIN_HUD_ICON_CENTER.x - 3, COIN_HUD_ICON_CENTER.y - 3, 2, COIN_HUD_ICON_CENTER.x, COIN_HUD_ICON_CENTER.y, 11);
      coinGrad.addColorStop(0, "#fff7be");
      coinGrad.addColorStop(0.55, "#FFD700");
      coinGrad.addColorStop(1, "#E88C00");
      return coinGrad;
    });
    const coinPulse = this.game.coinHudPulse || 0;
    ctx.save();
    if (coinPulse > 0.01) {
      const cScale = 1 + coinPulse * 0.18;
      ctx.translate(COIN_HUD_ICON_CENTER.x, COIN_HUD_ICON_CENTER.y);
      ctx.scale(cScale, cScale);
      ctx.translate(-COIN_HUD_ICON_CENTER.x, -COIN_HUD_ICON_CENTER.y);
      ctx.shadowBlur = 10 * coinPulse;
      ctx.shadowColor = "rgba(255,220,80,0.85)";
    }
    ctx.beginPath();
    ctx.arc(COIN_HUD_ICON_CENTER.x, COIN_HUD_ICON_CENTER.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,248,195,0.85)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(COIN_HUD_ICON_CENTER.x, COIN_HUD_ICON_CENTER.y, 8.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#7d4300";
    ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", COIN_HUD_ICON_CENTER.x, COIN_HUD_ICON_CENTER.y + 0.5);
    ctx.restore();
    ctx.save();
    ctx.translate(coinX + 42, coinY + 14);
    if (coinPulse > 0.01) {
      const ctScale = 1 + coinPulse * 0.12;
      ctx.scale(ctScale, ctScale);
    }
    ctx.fillStyle = coinPulse > 0.25 ? "#ffe982" : "#ffffff";
    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(formatNumber(this.game.getDisplayedRunCoins()), 0, 0);
    ctx.restore();
    ctx.restore();

    if (this.game.role !== "cpu") {
      drawGlossButton(ctx, PAUSE_BUTTON_RECT.x - 2, PAUSE_BUTTON_RECT.y - 1, PAUSE_BUTTON_RECT.w + 4, PAUSE_BUTTON_RECT.h + 4, 16, "#FFF27A", "#F0A000", "rgba(255,255,255,0.68)", "rgba(155,100,0,0.28)");
      ctx.save();
      if (this.game.paused) {
        ctx.globalAlpha = 0.8;
      }
      ctx.fillStyle = "#ffffff";
      ctx.shadowBlur = 3;
      ctx.shadowColor = "rgba(125,78,0,0.34)";
      makeRoundedRectPath(ctx, PAUSE_BUTTON_RECT.x + 15, PAUSE_BUTTON_RECT.y + 13, 7, 22, 3);
      ctx.fill();
      makeRoundedRectPath(ctx, PAUSE_BUTTON_RECT.x + 29, PAUSE_BUTTON_RECT.y + 13, 7, 22, 3);
      ctx.fill();
      ctx.restore();

      this.drawButton(ctx, SELECT_TSUM_BUTTON_RECT, "TSUM", {
        fill: "#1f8cbe",
        glow: "#8beaff",
        subtitle: "",
        size: 9,
        alpha: 0.52
      });
    }
    this.drawCoingainStatusPanel(ctx);
    this.drawBattleStatusPanel(ctx);
  }

  resolveActiveSkillVisualFrame() {
    const state = this.game.getSkillActiveVisualState?.() || null;
    if (!state) {
      this.activeSkillVisualTransition = null;
      return null;
    }
    const nowMs = Math.max(0, Number(this.game.elapsed) || 0) * 1000;
    const requestedThemeId = getSkillActiveThemeId(state);
    let transition = this.activeSkillVisualTransition;
    if (!transition || transition.sessionId !== state.sessionId) {
      transition = {
        sessionId: state.sessionId,
        themeId: requestedThemeId,
        previousThemeId: null,
        themeStartedAtMs: nowMs,
        modeChangedAtMs: -Infinity
      };
    } else if (transition.themeId !== requestedThemeId) {
      const isJudyNickSwitch = state.skillId === 'judyNick' && transition.themeId && requestedThemeId;
      transition = {
        ...transition,
        previousThemeId: isJudyNickSwitch ? transition.themeId : null,
        themeId: requestedThemeId,
        themeStartedAtMs: isJudyNickSwitch ? transition.themeStartedAtMs : nowMs,
        modeChangedAtMs: isJudyNickSwitch ? nowMs : -Infinity
      };
    }
    this.activeSkillVisualTransition = transition;
    if (!requestedThemeId) return null;
    return resolveSkillActiveVisualFrame(state, {
      detail: this.profile().activeSkillVisualDetail,
      visibleElapsedMs: nowMs - transition.themeStartedAtMs,
      previousThemeId: transition.previousThemeId,
      modeSwitchElapsedMs: nowMs - transition.modeChangedAtMs,
      animationMs: nowMs
    });
  }

  drawBattleStatusPanel(ctx) {
    const battle = this.game.battleContext;
    if (!battle?.active || this.game.role !== "player" || !battle.opponent) {
      return;
    }
    const opponentScore = Math.max(0, battle.opponent.displayedScore || battle.opponent.score || 0);
    const playerScore = Math.max(0, this.game.displayedScore || this.game.score || 0);
    const difference = Math.round(playerScore - opponentScore);
    const maxScore = Math.max(1, playerScore, opponentScore);
    const playerRatio = clamp(playerScore / maxScore, 0, 1);
    const panel = { x: 91, y: 101, w: 232, h: 34 };
    ctx.save();
    makeRoundedRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 12);
    ctx.fillStyle = "rgba(5,35,83,0.9)";
    ctx.fill();
    ctx.strokeStyle = difference >= 0 ? "rgba(130,255,210,0.8)" : "rgba(255,139,152,0.8)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textBaseline = "middle";
    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`CPU ${formatNumber(opponentScore)}`, panel.x + 10, panel.y + 11);
    ctx.textAlign = "right";
    ctx.fillStyle = difference >= 0 ? "#8dffd3" : "#ff9ba8";
    ctx.fillText(`${difference >= 0 ? "+" : "-"}${formatNumber(Math.abs(difference))}`, panel.x + panel.w - 10, panel.y + 11);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    makeRoundedRectPath(ctx, panel.x + 10, panel.y + 22, panel.w - 20, 6, 3);
    ctx.fill();
    ctx.fillStyle = difference >= 0 ? "#65e8b5" : "#ff8797";
    makeRoundedRectPath(ctx, panel.x + 10, panel.y + 22, (panel.w - 20) * playerRatio, 6, 3);
    ctx.fill();
    ctx.restore();
  }

  drawCoingainStatusPanel(ctx) {
    const status = this.game.getCoingainStatus?.();
    if (!status) {
      return;
    }

    const panel = { x: 95, y: 101, w: 224, h: 30 };
    const flash = clamp(status.coinFlashRatio || 0, 0, 1);
    const scale = 1 + flash * 0.09;
    const cx = panel.x + panel.w * 0.5;
    const cy = panel.y + panel.h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    ctx.shadowBlur = 9 + flash * 18;
    ctx.shadowColor = "rgba(255,211,72,0.68)";
    makeRoundedRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 15);
    const panelGrad = ctx.createLinearGradient(panel.x, panel.y, panel.x, panel.y + panel.h);
    panelGrad.addColorStop(0, "rgba(88,60,8,0.92)");
    panelGrad.addColorStop(0.55, "rgba(148,97,6,0.9)");
    panelGrad.addColorStop(1, "rgba(79,49,0,0.94)");
    ctx.fillStyle = panelGrad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = flash > 0 ? "rgba(255,246,174,0.88)" : "rgba(255,234,144,0.34)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff7c7";
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.fillText(`COIN補正:+${status.coinStage}`, panel.x + 13, panel.y + 12);

    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = '700 9px "Trebuchet MS", sans-serif';
    ctx.fillText(`${status.coinCount}/${status.coinThreshold}`, panel.x + 142, panel.y + 22);

    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = '900 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`${status.remainingSec.toFixed(1)}s`, panel.x + panel.w - 12, panel.y + 12);
    ctx.restore();
  }

  getJudyNickGaugeInfo() {
    if (this.game.myTsum?.id !== "judyNick") {
      return null;
    }
    return this.game.judyNickGaugeManager?.getGaugeInfo?.() || null;
  }

  drawJudyNickSkillButtonGauge(ctx, radius) {
    const gaugeInfo = this.getJudyNickGaugeInfo();
    if (!gaugeInfo) {
      return false;
    }
    const judyRatio = clamp(gaugeInfo.judy?.ratio || 0, 0, 1);
    const nickRatio = clamp(gaugeInfo.nick?.ratio || 0, 0, 1);
    const drawDiagonalClip = (side) => {
      ctx.beginPath();
      if (side === "judy") {
        ctx.moveTo(-radius, -radius);
        ctx.lineTo(radius, -radius);
        ctx.lineTo(-radius, radius);
      } else {
        ctx.moveTo(radius, radius);
        ctx.lineTo(radius, -radius);
        ctx.lineTo(-radius, radius);
      }
      ctx.closePath();
      ctx.clip();
    };
    const drawDiagonalGauge = (side, ratio, colorA, colorB, ready) => {
      if (ratio <= 0) {
        return;
      }
      const fillSize = radius * 2 * ratio;
      const grad = ctx.createLinearGradient(-radius, -radius, radius, radius);
      grad.addColorStop(0, ready ? "#fff5a8" : colorA);
      grad.addColorStop(1, ready ? "#ffbf3d" : colorB);
      ctx.save();
      drawDiagonalClip(side);
      ctx.fillStyle = grad;
      ctx.fillRect(-radius, radius - fillSize, fillSize, fillSize);
      ctx.restore();
    };
    const drawPairBadge = (label, x, y, fill, stroke) => {
      ctx.save();
      ctx.shadowBlur = 5;
      ctx.shadowColor = stroke;
      const badgeGrad = ctx.createRadialGradient(x - 3, y - 4, 2, x, y, 11);
      badgeGrad.addColorStop(0, "#ffffff");
      badgeGrad.addColorStop(1, fill);
      ctx.fillStyle = badgeGrad;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#1c2240";
      ctx.font = '800 8.5px "Trebuchet MS", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x, y + 0.5);
      ctx.restore();
    };

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();
    drawDiagonalGauge("judy", judyRatio, "#84c4ff", "#366ca8", !!gaugeInfo.judy?.isReady);
    drawDiagonalGauge("nick", nickRatio, "#ffb26a", "#b46221", !!gaugeInfo.nick?.isReady);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();
    const diagonalEdge = radius / Math.SQRT2 - 1;
    ctx.strokeStyle = "rgba(12,14,36,0.72)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-diagonalEdge, diagonalEdge);
    ctx.lineTo(diagonalEdge, -diagonalEdge);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.58)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-diagonalEdge, diagonalEdge);
    ctx.lineTo(diagonalEdge, -diagonalEdge);
    ctx.stroke();
    ctx.restore();

    drawPairBadge("JU", -11, -11, "#9ed4ff", "#4f9dd8");
    drawPairBadge("NI", 11, 11, "#ffc078", "#c57930");
    return true;
  }

  drawBottomHUDReal(ctx) {
    const skillReady = this.game.isSkillReadyForActivation();
    const judyNickGaugeInfo = this.getJudyNickGaugeInfo();
    const skillProgress = !judyNickGaugeInfo && this.game.skillSystem.maxCharge > 0
      ? clamp(this.game.skillSystem.charge / this.game.skillSystem.maxCharge, 0, 1)
      : 0;
    const skillCenterX = SKILL_BUTTON_RECT.x + SKILL_BUTTON_RECT.w * 0.5;
    const skillCenterY = SKILL_BUTTON_RECT.y + SKILL_BUTTON_RECT.h * 0.5;
    const fanCenterX = DECOR_BUTTON_RECT.x + DECOR_BUTTON_RECT.w * 0.5;
    const fanCenterY = DECOR_BUTTON_RECT.y + DECOR_BUTTON_RECT.h * 0.5;
    const skillRadius = SKILL_BUTTON_RECT.w * 0.5;
    const fanRadius = DECOR_BUTTON_RECT.w * 0.5;
    const pulse = skillReady ? 16 : 12;
    const feelState = this.game.gameFeel?.getRenderState();
    const readyRatio = feelState?.skillReady.maxLife > 0 ? feelState.skillReady.life / feelState.skillReady.maxLife : 0;
    const activateRatio = feelState?.skillActivate.maxLife > 0 ? feelState.skillActivate.life / feelState.skillActivate.maxLife : 0;
    const skillPop = 1 + Math.sin(Math.max(readyRatio, activateRatio) * Math.PI) * (readyRatio > 0 ? 0.12 : 0.07);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-8, 608);
    ctx.quadraticCurveTo(WIDTH * 0.5, 632, WIDTH + 8, 608);
    ctx.lineTo(WIDTH + 8, HEIGHT + 4);
    ctx.lineTo(-8, HEIGHT + 4);
    ctx.closePath();
    const trayGrad = ctx.createLinearGradient(0, 608, 0, HEIGHT);
    trayGrad.addColorStop(0, "rgba(104,234,255,0.22)");
    trayGrad.addColorStop(0.36, "rgba(12,146,204,0.38)");
    trayGrad.addColorStop(1, "rgba(4,72,138,0.58)");
    ctx.fillStyle = trayGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(210,255,255,0.44)";
    ctx.lineWidth = 2.4;
    ctx.shadowBlur = 6;
    ctx.shadowColor = "rgba(131,255,255,0.32)";
    ctx.beginPath();
    ctx.moveTo(-8, 608);
    ctx.quadraticCurveTo(WIDTH * 0.5, 632, WIDTH + 8, 608);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(skillCenterX, skillCenterY);
    ctx.scale(skillPop, skillPop);
    ctx.shadowBlur = skillReady ? pulse : 10;
    ctx.shadowColor = skillReady ? "#fff06f" : "rgba(0,51,113,0.44)";
    ctx.fillStyle = this.getCachedGradient(ctx, `skillButtonBase:${skillRadius}`, (context) => {
      const skillGrad = context.createLinearGradient(0, -skillRadius, 0, skillRadius);
      skillGrad.addColorStop(0, "#5C92DA");
      skillGrad.addColorStop(0.34, "#2D63B4");
      skillGrad.addColorStop(0.72, "#173D8E");
      skillGrad.addColorStop(1, "#10245E");
      return skillGrad;
    });
    ctx.beginPath();
    ctx.arc(0, 0, skillRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (judyNickGaugeInfo) {
      this.drawJudyNickSkillButtonGauge(ctx, skillRadius - 4);
    } else if (skillProgress > 0) {
      const gaugeKey = skillReady ? `skillGaugeReady:${skillRadius}` : `skillGaugeCharging:${skillRadius}`;
      ctx.fillStyle = this.getCachedGradient(ctx, gaugeKey, (context) => {
        const gaugeGrad = context.createRadialGradient(-8, -10, 4, 0, 0, skillRadius);
        gaugeGrad.addColorStop(0, skillReady ? "#fff5a8" : "#e8ffff");
        gaugeGrad.addColorStop(1, skillReady ? "#ffbf3d" : "#4fc8ff");
        return gaugeGrad;
      });
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, skillRadius - 4, -Math.PI / 2, -Math.PI / 2 + skillProgress * Math.PI * 2);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.38)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, -skillRadius * 0.36, skillRadius * 0.48, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    if (!judyNickGaugeInfo) {
      this.drawCharacterBubble(ctx, this.game.myTsum, 0, 1, skillRadius * 0.64, false);
    }
    ctx.strokeStyle = skillReady ? "rgba(255,242,120,0.88)" : "rgba(203,247,255,0.42)";
    ctx.lineWidth = skillReady ? 3.6 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, skillRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([1.5, 3.5]);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "rgba(229,255,255,0.65)";
    ctx.beginPath();
    ctx.arc(0, 0, skillRadius - 5, 0, Math.PI * 2);
    ctx.stroke();
    if (skillReady && this.profile().drawTransientEffects !== false) {
      const auraPulse = 0.5 + 0.5 * Math.sin((this.game.elapsed || 0) * 8);
      ctx.save();
      ctx.rotate((this.game.elapsed || 0) * 1.4);
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = `rgba(255,240,120,${(0.45 + auraPulse * 0.4).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, skillRadius + 5 + auraPulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.46)";
    ctx.font = '700 9px "Trebuchet MS", sans-serif';
    ctx.fillText("[SPACE]", skillCenterX, Math.min(704, skillCenterY + skillRadius + 8));
    if (this.game.namineSkillTimer > 0) {
      ctx.fillStyle = "#fff3dc";
      ctx.font = '700 9px "Trebuchet MS", sans-serif';
      ctx.fillText(`LINK ${this.game.namineSkillTimer.toFixed(1)}s`, skillCenterX, skillCenterY - skillRadius - 10);
    } else if (skillReady && this.profile().drawTransientEffects !== false) {
      const bob = Math.sin((this.game.elapsed || 0) * 9) * 2;
      const bx = skillCenterX;
      const by = skillCenterY - skillRadius - 12 + bob;
      ctx.fillStyle = "rgba(26, 20, 52, 0.86)";
      ctx.strokeStyle = "#ffe57a";
      ctx.lineWidth = 1.6;
      makeRoundedRectPath(ctx, bx - 27, by - 9, 54, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff4a8";
      ctx.font = '800 10px "Trebuchet MS", sans-serif';
      ctx.fillText("READY!", bx, by + 0.5);
    }
    ctx.restore();

    this.drawJudyNickStatusPanel(ctx);

    const feverRect = { x: 99, y: 646, w: 216, h: 34 };
    ctx.save();
    ctx.shadowBlur = 11;
    ctx.shadowOffsetY = 3;
    ctx.shadowColor = this.game.feverSystem.active ? "rgba(255,220,80,0.62)" : "rgba(0,42,96,0.42)";
    makeRoundedRectPath(ctx, feverRect.x, feverRect.y, feverRect.w, feverRect.h, feverRect.h * 0.5);
    const feverBase = ctx.createLinearGradient(feverRect.x, feverRect.y, feverRect.x, feverRect.y + feverRect.h);
    feverBase.addColorStop(0, "#145b9c");
    feverBase.addColorStop(0.45, "#083b79");
    feverBase.addColorStop(1, "#042152");
    ctx.fillStyle = feverBase;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const fillWidth = feverRect.w * clamp(this.game.feverSystem.gauge / 100, 0, 1);
    if (fillWidth > 1) {
      ctx.save();
      makeRoundedRectPath(ctx, feverRect.x + 2, feverRect.y + 2, feverRect.w - 4, feverRect.h - 4, (feverRect.h - 4) * 0.5);
      ctx.clip();
      const shift = (Date.now() * 0.001) % 1;
      const feverGrad = ctx.createLinearGradient(feverRect.x + shift * 90, feverRect.y, feverRect.x + feverRect.w + shift * 90, feverRect.y);
      feverGrad.addColorStop(0, "#FF6E3B");
      feverGrad.addColorStop(0.5, "#FFEB59");
      feverGrad.addColorStop(1, "#FF9C38");
      makeRoundedRectPath(ctx, feverRect.x + 2, feverRect.y + 2, Math.max(8, fillWidth - 4), feverRect.h - 4, (feverRect.h - 4) * 0.5);
      ctx.fillStyle = feverGrad;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    makeRoundedRectPath(ctx, feverRect.x + 6, feverRect.y + 3, feverRect.w - 12, feverRect.h * 0.42, (feverRect.h * 0.42) * 0.5);
    const feverGloss = ctx.createLinearGradient(0, feverRect.y + 3, 0, feverRect.y + feverRect.h * 0.45);
    feverGloss.addColorStop(0, "rgba(255,255,255,0.42)");
    feverGloss.addColorStop(1, "rgba(255,255,255,0.02)");
    ctx.fillStyle = feverGloss;
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = this.game.feverSystem.active ? "rgba(255,244,158,0.85)" : "rgba(174,244,255,0.62)";
    ctx.lineWidth = 2.6;
    makeRoundedRectPath(ctx, feverRect.x, feverRect.y, feverRect.w, feverRect.h, feverRect.h * 0.5);
    ctx.stroke();
    this.drawStitchedRoundedRect(ctx, feverRect.x + 5, feverRect.y + 4, feverRect.w - 10, feverRect.h - 8, (feverRect.h - 8) * 0.5, 0.48);
    const feverScale = this.game.feverSystem.active ? 1 + Math.sin(this.game.elapsed * 8) * 0.06 : 1;
    ctx.translate(WIDTH * 0.5, feverRect.y + feverRect.h * 0.5 + 0.5);
    ctx.scale(feverScale, feverScale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,32,78,0.72)";
    ctx.fillStyle = this.game.feverSystem.active ? "#fff082" : "#ffffff";
    ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.strokeText("FEVER", 0, 0);
    ctx.fillText("FEVER", 0, 0);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = this.game.fanCooldown > 0 ? 0.88 : 1;
    drawGlossButton(ctx, fanCenterX - fanRadius, fanCenterY - fanRadius, fanRadius * 2, fanRadius * 2, 24, "#FFF06C", "#EDA000", "rgba(255,255,255,0.68)", this.game.fanPulse > 0 ? "rgba(255,230,128,0.54)" : "rgba(150,80,0,0.26)");
    ctx.restore();
    ctx.save();
    ctx.translate(fanCenterX, fanCenterY);
    ctx.scale(1.14, 1.14);
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.rotate((Math.PI * 0.5 * i) + Math.PI * 0.25);
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(10, -8, 8, -18);
      ctx.quadraticCurveTo(0, -13, -8, -18);
      ctx.quadraticCurveTo(-10, -8, 0, -2);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (this.game.battleContext?.active || this.game.role === "cpu") {
      return;
    }

    const aiOn = !!this.game.aiAutoPlay;
    this.drawButton(ctx, AI_AUTO_BUTTON_RECT, `AI ${aiOn ? "ON" : "OFF"}`, {
      fill: aiOn ? "#35c987" : "#4d5d76",
      glow: aiOn ? "#8dffd3" : "#6f7f98",
      subtitle: "",
      size: 8,
      alpha: aiOn ? 0.3 : 0.08
    });

    const learningOn = !!this.game.aiLearningMode;
    this.drawButton(ctx, AI_LEARNING_BUTTON_RECT, `LRN ${learningOn ? "ON" : "OFF"}`, {
      fill: learningOn ? "#2b9fd8" : "#435269",
      glow: learningOn ? "#7ee4ff" : "#66748a",
      subtitle: "",
      size: 8,
      alpha: learningOn ? 0.3 : 0.08
    });

    const repeatOn = !!this.game.aiLearningAutoRepeat;
    this.drawButton(ctx, AI_LEARNING_REPEAT_BUTTON_RECT, `REP ${repeatOn ? "ON" : "OFF"}`, {
      fill: repeatOn ? "#38b07b" : "#46556a",
      glow: repeatOn ? "#9fffd3" : "#68778c",
      subtitle: "",
      size: 8,
      alpha: repeatOn ? 0.3 : 0.08
    });

    const strongestOn = !!this.game.strongestModeEnabled;
    this.drawButton(ctx, STRONGEST_MODE_BUTTON_RECT, `最強 ${strongestOn ? "ON" : "OFF"}`, {
      fill: strongestOn ? "#b14dd8" : "#4f4c6d",
      glow: strongestOn ? "#efb8ff" : "#757191",
      subtitle: "",
      size: 8,
      alpha: strongestOn ? 0.3 : 0.08
    });

    if (this.game.aiLearningMode) {
      ctx.save();
      const stats = this.game.aiLearningStats || {};
      const epsilon = typeof this.game.getAiLearningEpsilon === "function" ? this.game.getAiLearningEpsilon() : 0;
      const qSize = this.game.aiQTable ? Object.keys(this.game.aiQTable).length : 0;
      const autoRepeat = this.game.aiLearningAutoRepeat ? "ON" : "OFF";
      const maxEpisodes = Number.isFinite(this.game.aiLearningMaxEpisodes) ? this.game.aiLearningMaxEpisodes : "INF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.font = '700 8px "Trebuchet MS", sans-serif';
      ctx.fillText(`EP ${stats.episodes || 0}/${maxEpisodes}  Q ${qSize}  EPS ${epsilon.toFixed(2)}  BEST ${formatNumber(stats.bestScore || 0)}  AUTO ${autoRepeat}`, WIDTH * 0.5, 696);
      ctx.restore();
    } else {
      this.drawCoinEfficiencyBadge(ctx);
    }
  }

  drawCoinEfficiencyBadge(ctx) {
    if (this.game.state !== "playing") {
      return;
    }
    const elapsedSec = Math.max(0, Number(this.game.runElapsedSec) || 0);
    const coinsPerMinute = typeof this.game.getCoinsPerMinute === "function"
      ? this.game.getCoinsPerMinute()
      : 0;
    const badgeW = 158;
    const badgeH = 21;
    const badgeX = WIDTH * 0.5 - badgeW * 0.5;
    const badgeY = 684.5;
    const cy = badgeY + badgeH * 0.5;

    ctx.save();
    ctx.globalAlpha = 0.92;
    makeRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, badgeH * 0.5);
    const bgGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX, badgeY + badgeH);
    bgGrad.addColorStop(0, "rgba(18, 92, 146, 0.72)");
    bgGrad.addColorStop(1, "rgba(6, 48, 92, 0.82)");
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(190, 246, 255, 0.42)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Small gold coin icon
    const iconX = badgeX + 12;
    ctx.fillStyle = "#ffd94a";
    ctx.beginPath();
    ctx.arc(iconX, cy, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 250, 210, 0.85)";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = "#7d4300";
    ctx.font = '900 7.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", iconX, cy + 0.4);

    // Label
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(222, 248, 255, 0.88)";
    ctx.font = '700 9.5px "Trebuchet MS", sans-serif';
    ctx.fillText("コイン/分", badgeX + 22, cy + 0.5);

    // Value
    ctx.textAlign = "right";
    ctx.fillStyle = elapsedSec > 0 ? "#fff1a3" : "rgba(255,255,255,0.65)";
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    const valueText = elapsedSec > 0 ? `${formatNumber(coinsPerMinute)}` : "--";
    ctx.fillText(valueText, badgeX + badgeW - 10, cy + 0.5);
    ctx.restore();
  }

  drawJudyNickStatusPanel(ctx) {
    const status = this.game.getJudyNickSkillStatus();
    if (!status) {
      return;
    }

    const panel = { x: 88, y: 584, w: 238, h: 34 };
    const countPill = { x: panel.x + panel.w - 74, y: panel.y + 5, w: 64, h: 24 };
    const gauge = { x: panel.x + 12, y: panel.y + 18, w: 138, h: 8 };
    const gaugeFill = gauge.w * clamp(status.remainingRatio, 0, 1);
    const modeColor = status.currentMode === "nick" ? "#8fe7ff" : "#7ce8d9";
    const modeColorDark = status.currentMode === "nick" ? "#5fa7ff" : "#47b7ff";

    ctx.save();
    makeRoundedRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 17);
    ctx.fillStyle = "rgba(18,32,72,0.9)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.24)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = '700 9px "Trebuchet MS", sans-serif';
    ctx.fillText("PAIR TIME", gauge.x, panel.y + 9);

    makeRoundedRectPath(ctx, gauge.x, gauge.y, gauge.w, gauge.h, 4);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    if (gaugeFill > 1) {
      const grad = ctx.createLinearGradient(gauge.x, gauge.y, gauge.x + gauge.w, gauge.y);
      grad.addColorStop(0, modeColor);
      grad.addColorStop(1, modeColorDark);
      makeRoundedRectPath(ctx, gauge.x, gauge.y, gaugeFill, gauge.h, 4);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    makeRoundedRectPath(ctx, gauge.x, gauge.y, gauge.w, gauge.h, 4);
    ctx.stroke();

    ctx.textAlign = "right";
    ctx.fillStyle = "#f3fbff";
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.fillText(`${status.remainingSec.toFixed(1)}s`, panel.x + panel.w - 84, panel.y + 9);

    makeRoundedRectPath(ctx, countPill.x, countPill.y, countPill.w, countPill.h, 12);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff7d6";
    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillText(status.countLabel, countPill.x + countPill.w * 0.5, countPill.y + countPill.h * 0.5 + 0.5);
    ctx.restore();
  }

  drawComboDisplay(ctx) {
    const comboCount = this.game.comboSystem.combo;
    if (comboCount <= 0) {
      return;
    }
    const window = this.game.comboSystem.comboWindowFor(comboCount);
    const timerRatio = window > 0 ? clamp(this.game.comboSystem.timer / window, 0, 1) : 1;
    const isProtected = !!(this.game.activeItems.combo || this.game.feverSystem.active);
    const alpha = isProtected ? 1 : 0.35 + timerRatio * 0.65;
    const feelCombo = this.game.gameFeel?.combo;
    const milestoneRatio = feelCombo?.maxLife > 0 ? feelCombo.life / feelCombo.maxLife : 0;
    const milestoneLevel = milestoneRatio > 0 ? feelCombo.level : 0;
    const heatTier = comboCount >= 100 ? 4 : comboCount >= 50 ? 3 : comboCount >= 30 ? 2 : comboCount >= 20 ? 1 : 0;
    const photonActive = !!getLaserWeaveSession(this.game);
    const scale = photonActive ? 1 : 1 + this.game.comboSystem.pulse * 0.14 + Math.sin(milestoneRatio * Math.PI) * (milestoneLevel >= 5 ? 0.3 : milestoneLevel * 0.035);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(WIDTH * 0.5, photonActive ? 124 : 145);
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(0,0,0,0.82)";
    const milestoneColors = ["#ffffff", "#fff2a0", "#ffe06e", "#ffbd72", "#8de8ff", "#fff6bd"];
    const heatColors = ["#ffffff", "#fff2a0", "#ffd56b", "#8de8ff", "#fff6bd"];
    ctx.fillStyle = milestoneLevel > 0 ? milestoneColors[milestoneLevel] : heatColors[heatTier];
    if ((milestoneLevel > 0 || heatTier > 0) && !photonActive) {
      ctx.shadowBlur = 8 + Math.max(milestoneLevel, heatTier) * 3;
      ctx.shadowColor = ctx.fillStyle;
    }
    ctx.font = `900 ${photonActive ? 18 : milestoneLevel >= 5 ? 42 : 32}px "Trebuchet MS", sans-serif`;
    const text = milestoneLevel >= 5
      ? `${comboCount} COMBO!`
      : `COMBO x${comboCount}`;
    ctx.strokeText(text, 0, 0);
    ctx.fillText(text, 0, 0);
    if (!photonActive) {
      const barW = 92;
      const barH = 4;
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      makeRoundedRectPath(ctx, -barW * 0.5, 20, barW, barH, 2);
      ctx.fill();
      const fillW = barW * (isProtected ? 1 : timerRatio);
      if (fillW > 0.5) {
        ctx.fillStyle = isProtected ? "#ffe678" : (timerRatio < 0.3 ? "#ff7e6e" : "#7cf2ff");
        makeRoundedRectPath(ctx, -barW * 0.5, 20, fillW, barH, 2);
        ctx.fill();
      }
      if (heatTier > 0) {
        const tags = ["", "HOT!", "SUPER!", "AMAZING!", "LEGEND!"];
        ctx.font = '800 10px "Trebuchet MS", sans-serif';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = heatColors[heatTier];
        ctx.strokeText(tags[heatTier], 0, -21);
        ctx.fillText(tags[heatTier], 0, -21);
      }
    }
    ctx.restore();
  }

  drawFeverBanner(ctx) {
    const profile = this.profile();
    if (profile.drawTransientEffects && this.game.feverSystem.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.4, this.game.feverSystem.flash * 0.4) * (profile.flashScale ?? 1);
      ctx.fillStyle = "rgba(255,220,0,0.4)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.restore();
    }

    if (this.game.feverSystem.bannerTimer <= 0) {
      return;
    }

    const feverFeel = this.game.gameFeel?.feverStart;
    const feverFeelElapsed = feverFeel?.maxLife > 0 ? feverFeel.maxLife - feverFeel.life : 1;
    if (feverFeelElapsed < 0.07) {
      return;
    }

    const total = 1.3;
    const elapsed = total - this.game.feverSystem.bannerTimer;
    let y = 350;
    let alpha = 1;
    if (elapsed < 0.4) {
      const t = easeOutBack(elapsed / 0.4);
      y = lerp(500, 350, t);
    } else {
      const t = clamp((elapsed - 0.4) / 0.6, 0, 1);
      alpha = 1 - t;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(WIDTH * 0.5, y);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 56px "Trebuchet MS", sans-serif';
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#ffffff";
    const grad = ctx.createLinearGradient(-110, 0, 110, 0);
    grad.addColorStop(0, "#ff5b5b");
    grad.addColorStop(0.2, "#ff9f47");
    grad.addColorStop(0.4, "#ffe95f");
    grad.addColorStop(0.6, "#7df07d");
    grad.addColorStop(0.8, "#6ab9ff");
    grad.addColorStop(1, "#af73ff");
    ctx.strokeText("FEVER!", 0, 0);
    ctx.fillStyle = grad;
    ctx.fillText("FEVER!", 0, 0);
    ctx.restore();
  }

  drawGlassPanel(ctx, x, y, w, h, radius = 24, alpha = 0.68) {
    const profile = this.profile();
    ctx.save();
    makeRoundedRectPath(ctx, x, y, w, h, radius);
    if (profile.useRichSurfaces) {
      const panelGradient = ctx.createLinearGradient(x, y, x, y + h);
      panelGradient.addColorStop(0, `rgba(255,255,255,${(alpha * 0.22).toFixed(3)})`);
      panelGradient.addColorStop(1, `rgba(7,18,34,${alpha.toFixed(3)})`);
      ctx.fillStyle = panelGradient;
    } else {
      ctx.fillStyle = `rgba(7,27,53,${Math.max(0.72, alpha).toFixed(3)})`;
    }
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  drawButton(ctx, rect, label, options = {}) {
    const {
      fill = "#4c8ef7",
      glow = fill,
      textColor = "#ffffff",
      alpha = 1,
      subtitle = "",
      disabled = false,
      size = 22
    } = options;

    ctx.save();
    ctx.globalAlpha = disabled ? 0.4 : alpha;
    const profile = this.profile();
    ctx.shadowBlur = profile.drawDecorations && !disabled ? 18 : 0;
    ctx.shadowColor = glow;
    makeRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 20);
    if (profile.useRichSurfaces) {
      const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
      grad.addColorStop(0, "rgba(255,255,255,0.24)");
      grad.addColorStop(0.15, fill);
      grad.addColorStop(1, "rgba(6,17,30,0.9)");
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = fill;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = textColor;
    ctx.font = `700 ${size}px "Trebuchet MS", sans-serif`;
    ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.47);
    if (subtitle) {
      ctx.globalAlpha *= 0.82;
      ctx.font = '600 11px "Trebuchet MS", sans-serif';
      ctx.fillText(subtitle, rect.x + rect.w * 0.5, rect.y + rect.h - 12);
    }
    ctx.restore();
  }

  drawCharacterBubble(ctx, type, x, y, r, selected, level) {
    const profile = this.profile();
    ctx.save();
    const pulse = selected ? 1 + Math.sin(this.game.elapsed * 6) * 0.02 : 1;
    const rr = r * pulse;
    ctx.translate(x, y);
    ctx.shadowBlur = profile.drawBodyShadows ? (selected ? 22 : 10) : 0;
    ctx.shadowColor = selected ? type.accent : "rgba(0,0,0,0.22)";
    if (profile.useRichSurfaces) {
      const grad = ctx.createRadialGradient(-rr * 0.38, -rr * 0.4, rr * 0.18, 0, 0, rr * 1.06);
      grad.addColorStop(0, type.light);
      grad.addColorStop(0.48, type.color);
      grad.addColorStop(1, type.dark);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = type.color;
    }
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = selected ? 4 : 2;
    ctx.strokeStyle = selected ? "rgba(255,255,255,0.98)" : "rgba(255,255,255,0.24)";
    ctx.stroke();
    const hasArtwork = drawTsumArtwork(ctx, type, 0, 0, rr * 0.92, { enabled: profile.drawArtwork });
    if (!hasArtwork) {
      ctx.font = `${Math.round(rr * 0.98)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(type.emoji, 0, rr * 0.12);
    }
    if (level != null) {
      ctx.fillStyle = "rgba(7,16,30,0.84)";
      makeRoundedRectPath(ctx, -rr * 0.6, rr * 0.62, rr * 1.2, 18, 9);
      ctx.fill();
      ctx.fillStyle = "#fff2cb";
      ctx.font = '700 11px "Trebuchet MS", sans-serif';
      ctx.fillText(`Lv${level}`, 0, rr * 0.62 + 9.5);
    }
    ctx.restore();
  }

  drawSkillChargeFlights(ctx) {
    if (!Array.isArray(this.game.skillChargeFlights) || this.game.skillChargeFlights.length === 0) {
      return;
    }
    for (const flight of this.game.skillChargeFlights) {
      const t = clamp((flight.elapsedMs || 0) / flight.duration, 0, 1);
      const eased = 1 - ((1 - t) ** 3);
      const x = lerp(flight.startX, flight.targetX, eased);
      const y = lerp(flight.startY, flight.targetY, eased) - Math.sin(t * Math.PI) * 18;
      const alpha = 0.95 - t * 0.25;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      this.drawCharacterBubble(ctx, flight.tsumType, x, y, 0.4 * 22, false);
      ctx.restore();
    }
  }

  drawCoinFlights(ctx) {
    if (!Array.isArray(this.game.coinFlights) || this.game.coinFlights.length === 0) {
      return;
    }
    for (const flight of this.game.coinFlights) {
      const sample = sampleCoinFlight(flight);
      const radius = flight.radius || TSUM_RADIUS * 0.475;
      ctx.save();
      ctx.translate(sample.x, sample.y);
      ctx.scale(sample.scaleX, 1);
      ctx.shadowBlur = 8;
      ctx.shadowColor = "rgba(255,184,0,0.72)";
      const gradient = ctx.createRadialGradient(-radius * 0.32, -radius * 0.38, radius * 0.08, 0, 0, radius);
      gradient.addColorStop(0, "#fffbd0");
      gradient.addColorStop(0.28, "#ffe86b");
      gradient.addColorStop(0.72, "#ffc21f");
      gradient.addColorStop(1, "#e88700");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.2, radius * 0.12);
      ctx.strokeStyle = "rgba(255,247,164,0.9)";
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      if (sample.scaleX > 0.32) {
        ctx.fillStyle = "rgba(255,255,224,0.94)";
        ctx.font = `900 ${Math.max(8, radius * 0.9)}px "Trebuchet MS", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", 0, 0.5);
      }
      ctx.restore();
    }
  }

  drawFitText(ctx, text, x, y, maxWidth, baseSize = 16, minSize = 11, weight = 900, align = "left") {
    const content = String(text || "");
    let size = baseSize;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    while (size > minSize) {
      ctx.font = `${weight} ${size}px "Trebuchet MS", "Yu Gothic", sans-serif`;
      if (ctx.measureText(content).width <= maxWidth) break;
      size -= 0.5;
    }
    ctx.font = `${weight} ${size}px "Trebuchet MS", "Yu Gothic", sans-serif`;
    ctx.fillText(content, x, y, maxWidth);
  }

  drawGlossyActionButton(ctx, rect, label, options = {}) {
    const {
      top = "#ffc247",
      mid = "#ff7e17",
      bot = "#d94a00",
      border = "#fff0b8",
      textColor = "#ffffff",
      subtitle = "",
      disabled = false,
      size = 18,
      radius = Math.min(20, rect.h * 0.45)
    } = options;
    const profile = this.profile();
    ctx.save();
    ctx.globalAlpha = disabled ? 0.42 : 1;
    if (profile.drawDecorations && !disabled) {
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.shadowColor = "rgba(0,38,84,0.42)";
    }
    makeRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, radius);
    if (profile.useRichSurfaces) {
      const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
      grad.addColorStop(0, top);
      grad.addColorStop(0.52, mid);
      grad.addColorStop(1, bot);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = mid;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    if (profile.useRichSurfaces) {
      makeRoundedRectPath(ctx, rect.x + 3, rect.y + 3, rect.w - 6, rect.h * 0.44, Math.max(6, radius - 3));
      const sheen = ctx.createLinearGradient(0, rect.y + 3, 0, rect.y + rect.h * 0.47);
      sheen.addColorStop(0, "rgba(255,255,255,0.44)");
      sheen.addColorStop(1, "rgba(255,255,255,0.04)");
      ctx.fillStyle = sheen;
      ctx.fill();
    }

    ctx.strokeStyle = border;
    ctx.lineWidth = 2.4;
    makeRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, radius);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const labelY = subtitle ? rect.y + rect.h * 0.41 : rect.y + rect.h * 0.51;
    ctx.font = `900 ${size}px "Trebuchet MS", "Yu Gothic", sans-serif`;
    if (textColor === "#ffffff") {
      ctx.lineJoin = "round";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,32,74,0.45)";
      ctx.strokeText(label, rect.x + rect.w * 0.5, labelY, rect.w - 10);
    }
    ctx.fillStyle = textColor;
    ctx.fillText(label, rect.x + rect.w * 0.5, labelY, rect.w - 10);

    if (subtitle) {
      ctx.font = '800 10.5px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillStyle = textColor === "#ffffff" ? "rgba(255,250,225,0.94)" : textColor;
      ctx.fillText(subtitle, rect.x + rect.w * 0.5, rect.y + rect.h - 13, rect.w - 12);
    }
    ctx.restore();
  }

  drawSelectionTopBar(ctx) {
    const profile = this.profile();
    const pills = [
      { x: 14, w: 98, kind: "level", value: "0%" },
      { x: 119, w: 174, kind: "coin", value: formatNumber(this.game.coins) },
      { x: 300, w: 100, kind: "ruby", value: "0" }
    ];

    for (const pill of pills) {
      ctx.save();
      ctx.shadowBlur = profile.drawDecorations ? 9 : 0;
      ctx.shadowOffsetY = 3;
      ctx.shadowColor = "rgba(0,42,92,0.44)";
      makeRoundedRectPath(ctx, pill.x, 12, pill.w, 44, 22);
      if (profile.useRichSurfaces) {
        const g = ctx.createLinearGradient(0, 12, 0, 56);
        g.addColorStop(0, "#1d6ba4");
        g.addColorStop(0.5, "#114d84");
        g.addColorStop(1, "#0a3663");
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = "#12497a";
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      if (profile.useRichSurfaces) {
        makeRoundedRectPath(ctx, pill.x + 3, 14, pill.w - 6, 18, 12);
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.fill();
      }
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "#85f4ff";
      makeRoundedRectPath(ctx, pill.x, 12, pill.w, 44, 22);
      ctx.stroke();
      this.drawStitchedRoundedRect(ctx, pill.x + 5, 17, pill.w - 10, 34, 17, 0.58);

      const iconX = pill.x + 22;
      const iconY = 34;
      if (pill.kind === "level") {
        ctx.save();
        ctx.translate(iconX, iconY);
        ctx.fillStyle = "#ffd036";
        ctx.strokeStyle = "#fff4ad";
        ctx.lineWidth = 2;
        drawStarPath(ctx, 5, 15.5, 7.2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        if (profile.useRichSurfaces) {
          const iconGrad = ctx.createRadialGradient(iconX - 5, iconY - 6, 2, iconX, iconY, 16);
          if (pill.kind === "coin") {
            iconGrad.addColorStop(0, "#fff5b8");
            iconGrad.addColorStop(0.5, "#ffc629");
            iconGrad.addColorStop(1, "#e88600");
          } else {
            iconGrad.addColorStop(0, "#ffd0dc");
            iconGrad.addColorStop(0.48, "#ff6289");
            iconGrad.addColorStop(1, "#d9255c");
          }
          ctx.fillStyle = iconGrad;
        } else {
          ctx.fillStyle = pill.kind === "coin" ? "#e8a600" : "#df4168";
        }
        ctx.beginPath();
        ctx.arc(iconX, iconY, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = pill.kind === "ruby" ? "#ffffff" : "#7b4300";
      ctx.font = `900 ${pill.kind === "ruby" ? 16 : 14}px "Trebuchet MS", sans-serif`;
      if (pill.kind === "level") {
        ctx.fillText("0", iconX, iconY + 1);
      } else if (pill.kind === "coin") {
        ctx.fillText("C", iconX, iconY + 1);
      } else {
        ctx.fillText("◆", iconX, iconY);
      }

      ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${pill.kind === "coin" ? 19 : 17}px "Trebuchet MS", sans-serif`;
      ctx.fillText(pill.value, pill.x + 44, iconY + 1, pill.w - 52);
      ctx.restore();
    }
  }

  drawSelectionShell(ctx, title, instruction, height = 552) {
    const profile = this.profile();
    ctx.save();
    ctx.shadowBlur = profile.drawDecorations ? 16 : 0;
    ctx.shadowOffsetY = 6;
    ctx.shadowColor = "rgba(0,44,96,0.44)";
    makeRoundedRectPath(ctx, 14, 68, 386, height, 28);
    if (profile.useRichSurfaces) {
      const shell = ctx.createLinearGradient(14, 68, 400, 68 + height);
      shell.addColorStop(0, "#38d9f7");
      shell.addColorStop(0.5, "#14b0e0");
      shell.addColorStop(1, "#0a87c0");
      ctx.fillStyle = shell;
    } else {
      ctx.fillStyle = "#129ad0";
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "#8cf4ff";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    this.drawStitchedRoundedRect(ctx, 20, 74, 374, height - 12, 22, 0.72);

    ctx.fillStyle = "rgba(250,254,255,0.97)";
    ctx.fillRect(18, 96, 378, 56);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#085786";
    ctx.font = '900 28px "Trebuchet MS", "Yu Gothic", sans-serif';
    ctx.fillText(title, WIDTH * 0.5, 124);

    makeRoundedRectPath(ctx, 42, 165, 330, 46, 23);
    ctx.fillStyle = "#0a4378";
    ctx.fill();
    this.drawStitchedRoundedRect(ctx, 47, 170, 320, 36, 18, 0.58);
    ctx.fillStyle = "#6bf0ff";
    ctx.font = '800 17px "Trebuchet MS", "Yu Gothic", sans-serif';
    ctx.fillText(instruction, WIDTH * 0.5, 188);
    ctx.restore();
  }

  drawTitleScreen(ctx) {
    this.drawSelectionTopBar(ctx);

    const profile = this.profile();
    const featured = TSUM_TYPES[this.game.selectedMyTsumIndex];

    // Bright cyan/sky-blue stitched outer shell
    ctx.save();
    ctx.shadowBlur = profile.drawDecorations ? 16 : 0;
    ctx.shadowOffsetY = 6;
    ctx.shadowColor = "rgba(0,44,96,0.42)";
    makeRoundedRectPath(ctx, 14, 66, 386, 556, 28);
    if (profile.useRichSurfaces) {
      const shell = ctx.createLinearGradient(14, 66, 400, 622);
      shell.addColorStop(0, "#38d9f7");
      shell.addColorStop(0.5, "#15b2e2");
      shell.addColorStop(1, "#0b8bc4");
      ctx.fillStyle = shell;
    } else {
      ctx.fillStyle = "#129ad0";
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "#8cf4ff";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    this.drawStitchedRoundedRect(ctx, 20, 72, 374, 544, 22, 0.72);
    ctx.restore();

    // Top Hero Stage (deep blue showcase)
    const stageX = 26;
    const stageY = 78;
    const stageW = 362;
    const stageH = 188;
    ctx.save();
    makeRoundedRectPath(ctx, stageX, stageY, stageW, stageH, 22);
    if (profile.useRichSurfaces) {
      const stageGrad = ctx.createLinearGradient(stageX, stageY, stageX, stageY + stageH);
      stageGrad.addColorStop(0, "#1c5ba0");
      stageGrad.addColorStop(0.52, "#0f3d78");
      stageGrad.addColorStop(1, "#082652");
      ctx.fillStyle = stageGrad;
    } else {
      ctx.fillStyle = "#0e3a72";
    }
    ctx.fill();
    if (profile.useRichSurfaces) {
      const spot = ctx.createRadialGradient(96, 146, 10, 96, 146, 62);
      spot.addColorStop(0, "rgba(130,242,255,0.42)");
      spot.addColorStop(0.65, "rgba(68,188,255,0.12)");
      spot.addColorStop(1, "rgba(15,61,120,0)");
      ctx.fillStyle = spot;
      ctx.beginPath();
      ctx.arc(96, 146, 62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#6ceeff";
    ctx.lineWidth = 2.6;
    makeRoundedRectPath(ctx, stageX, stageY, stageW, stageH, 22);
    ctx.stroke();
    this.drawStitchedRoundedRect(ctx, stageX + 5, stageY + 5, stageW - 10, stageH - 10, 17, 0.45);
    ctx.restore();

    // Hero Left: Large selected Tsum + MyTsum badge
    this.drawCharacterBubble(ctx, featured, 96, 150, 42, true);
    ctx.save();
    makeRoundedRectPath(ctx, 36, 86, 68, 20, 10);
    const badgeGrad = ctx.createLinearGradient(36, 86, 36, 106);
    badgeGrad.addColorStop(0, "#fff48a");
    badgeGrad.addColorStop(1, "#ffb31a");
    ctx.fillStyle = badgeGrad;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#633000";
    ctx.font = '900 10.5px "Trebuchet MS", "Yu Gothic", sans-serif';
    ctx.fillText("マイツム", 70, 96.5);
    ctx.restore();

    // Hero Right: Full character name (auto-fit, never truncated) & skill summary
    const infoX = 152;
    const infoMaxW = 222;
    ctx.save();
    ctx.shadowBlur = 4;
    ctx.shadowColor = "rgba(0,18,48,0.68)";
    ctx.fillStyle = "#ffffff";
    this.drawFitText(ctx, featured.name, infoX, 108, infoMaxW, 18, 12, 900, "left");
    ctx.shadowBlur = 0;

    // Skill summary pill
    makeRoundedRectPath(ctx, infoX, 124, infoMaxW, 24, 12);
    ctx.fillStyle = "rgba(8,28,62,0.72)";
    ctx.fill();
    ctx.strokeStyle = "rgba(110,235,255,0.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#ffe97a";
    this.drawFitText(ctx, `スキル：${featured.skillName}`, infoX + 10, 136, infoMaxW - 20, 11.5, 9.5, 800, "left");

    // Compact stat chips (Score & Skill Charge)
    const maxCharge = this.game.skillSystem?.maxCharge || 0;
    const chipY = 158;
    makeRoundedRectPath(ctx, infoX, chipY, 106, 22, 11);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    ctx.fillStyle = "#c8f7ff";
    ctx.font = '800 10.5px "Trebuchet MS", "Yu Gothic", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`スコア ${featured.score}`, infoX + 53, chipY + 11.5);

    makeRoundedRectPath(ctx, infoX + 112, chipY, 110, 22, 11);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    ctx.fillStyle = "#ffe896";
    ctx.fillText(maxCharge > 0 ? `必要ツム ${maxCharge}` : "スキル準備OK", infoX + 167, chipY + 11.5);

    if (featured.description) {
      ctx.fillStyle = "rgba(215,246,255,0.88)";
      this.drawFitText(ctx, featured.description, infoX + 2, 194, infoMaxW - 4, 10, 8.5, 600, "left");
    } else {
      ctx.fillStyle = "rgba(195,240,255,0.8)";
      ctx.textAlign = "left";
      ctx.font = '700 10px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillText("下のコレクションからマイツムを選択", infoX + 2, 194, infoMaxW - 4);
    }
    ctx.restore();

    // Hero Bottom: Skill Lv 1-6 bar with - / + buttons
    const { minus, plus } = this.game.getLevelButtonRects();
    const isAutoChain = featured.id === "autoChain";
    ctx.save();
    makeRoundedRectPath(ctx, 38, 212, 338, 42, 21);
    ctx.fillStyle = "rgba(4,22,54,0.78)";
    ctx.fill();
    ctx.strokeStyle = "rgba(116,238,255,0.52)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#aeeeff";
    ctx.font = '800 11px "Trebuchet MS", "Yu Gothic", sans-serif';
    ctx.fillText("スキルLv", WIDTH * 0.5 - 32, 226);
    ctx.fillStyle = "#fff280";
    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.fillText(`${this.game.selectedSkillLevel}`, WIDTH * 0.5 + 14, 226);
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillText("/ 6", WIDTH * 0.5 + 34, 226);

    // 6-segment skill level gauge pips
    const segCount = 6;
    const segW = 20;
    const segGap = 4;
    const segTotalW = segCount * segW + (segCount - 1) * segGap;
    const segStartX = WIDTH * 0.5 - segTotalW * 0.5;
    for (let s = 0; s < segCount; s += 1) {
      const lit = s < this.game.selectedSkillLevel;
      makeRoundedRectPath(ctx, segStartX + s * (segW + segGap), 239, segW, 7, 3.5);
      ctx.fillStyle = lit ? "#ffd83b" : "rgba(255,255,255,0.18)";
      ctx.fill();
    }
    ctx.restore();

    this.drawGlossyActionButton(ctx, minus, "−", {
      top: "#4cc4f5",
      mid: "#1b80c4",
      bot: "#0d528c",
      border: "#a8f3ff",
      size: 22,
      radius: 17,
      disabled: isAutoChain || this.game.selectedSkillLevel <= 1
    });
    this.drawGlossyActionButton(ctx, plus, "＋", {
      top: "#fff078",
      mid: "#f6b21a",
      bot: "#d87d00",
      border: "#fff8c4",
      textColor: "#5e3100",
      size: 22,
      radius: 17,
      disabled: isAutoChain || this.game.selectedSkillLevel >= 6
    });

    // Middle Section: "ツムツムコレクション" ribbon
    const page = this.game.getTitleCharacterPage();
    const pageCount = this.game.getTitleCharacterPageCount();
    ctx.save();
    makeRoundedRectPath(ctx, 24, 274, 366, 30, 15);
    const ribbonGrad = ctx.createLinearGradient(24, 274, 24, 304);
    ribbonGrad.addColorStop(0, "#ffffff");
    ribbonGrad.addColorStop(1, "#dcf8ff");
    ctx.fillStyle = ribbonGrad;
    ctx.fill();
    ctx.strokeStyle = "#86f3ff";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#085282";
    ctx.font = '900 14.5px "Trebuchet MS", "Yu Gothic", sans-serif';
    ctx.fillText("ツムツムコレクション", WIDTH * 0.5 - 12, 289.5);

    makeRoundedRectPath(ctx, 336, 279, 46, 20, 10);
    ctx.fillStyle = "#0f5c96";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
    ctx.fillText(`${page + 1} / ${pageCount}`, 359, 289.5);
    ctx.restore();

    // 4x2 Character Grid (no cramped name text inside cards)
    const charRects = this.game.getTitleCharacterRects();
    const selectable = this.game.getTitleCharacterPageTypes();
    for (let i = 0; i < charRects.length; i += 1) {
      const rect = charRects[i];
      const type = selectable[i];
      const selected = type.id === featured.id;

      ctx.save();
      makeRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 16);
      if (selected) {
        const selGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        selGrad.addColorStop(0, "#fff899");
        selGrad.addColorStop(0.55, "#ffd93b");
        selGrad.addColorStop(1, "#f2a914");
        ctx.fillStyle = selGrad;
      } else if (profile.useRichSurfaces) {
        const cardGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        cardGrad.addColorStop(0, "#248bc9");
        cardGrad.addColorStop(1, "#10558e");
        ctx.fillStyle = cardGrad;
      } else {
        ctx.fillStyle = "#145d96";
      }
      ctx.fill();

      if (profile.useRichSurfaces) {
        makeRoundedRectPath(ctx, rect.x + 3, rect.y + 3, rect.w - 6, rect.h * 0.36, 12);
        ctx.fillStyle = selected ? "rgba(255,255,255,0.36)" : "rgba(255,255,255,0.14)";
        ctx.fill();
      }

      ctx.strokeStyle = selected ? "#ffffff" : "rgba(155,244,255,0.72)";
      ctx.lineWidth = selected ? 3.2 : 2;
      makeRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 16);
      ctx.stroke();
      this.drawStitchedRoundedRect(ctx, rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, 12, selected ? 0.85 : 0.46);
      ctx.restore();

      if (selected) {
        ctx.save();
        makeRoundedRectPath(ctx, rect.x + 6, rect.y + 7, rect.w - 12, 19, 9.5);
        const pillGrad = ctx.createLinearGradient(rect.x, rect.y + 7, rect.x, rect.y + 26);
        pillGrad.addColorStop(0, "#ff6842");
        pillGrad.addColorStop(1, "#d92f16");
        ctx.fillStyle = pillGrad;
        ctx.fill();
        ctx.strokeStyle = "#fff5cc";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.font = '900 9.5px "Trebuchet MS", "Yu Gothic", sans-serif';
        ctx.fillText("マイツム", rect.x + rect.w * 0.5, rect.y + 17);
        ctx.restore();
        this.drawCharacterBubble(ctx, type, rect.x + rect.w * 0.5, rect.y + 68, 26, true);
      } else {
        this.drawCharacterBubble(ctx, type, rect.x + rect.w * 0.5, rect.y + 56, 27, false);
      }
    }

    const pageButtons = this.game.getTitlePageButtonRects();
    this.drawTitlePageArrow(ctx, pageButtons.previous, "left", page > 0);
    this.drawTitlePageArrow(ctx, pageButtons.next, "right", page < pageCount - 1);

    // Page indicator dots
    if (pageCount > 1) {
      ctx.save();
      const dotY = 578;
      const dotSpacing = 18;
      const startDotX = WIDTH * 0.5 - ((pageCount - 1) * dotSpacing) * 0.5;
      for (let p = 0; p < pageCount; p += 1) {
        const active = p === page;
        const dx = startDotX + p * dotSpacing;
        if (active) {
          makeRoundedRectPath(ctx, dx - 9, dotY - 4.5, 18, 9, 4.5);
          ctx.fillStyle = "#ffe55e";
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(dx, dotY, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Subtle non-default status indicators (only shown when customized in 詳細設定)
    const activeFlags = [];
    if (this.game.isCheatActive?.() === true) activeFlags.push("チートON");
    if (profile.id !== "normal") activeFlags.push(`軽量化:${profile.label}`);
    if (this.game.skillVisualsEnabled === false) activeFlags.push("演出OFF");
    if (this.game.gameAudio?.isMuted?.() === true) activeFlags.push("効果音OFF");
    if (activeFlags.length > 0) {
      ctx.save();
      const flagText = activeFlags.join(" / ");
      makeRoundedRectPath(ctx, 56, 592, 302, 20, 10);
      ctx.fillStyle = "rgba(5,32,68,0.62)";
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#d8f8ff";
      ctx.font = '700 10px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillText(flagText, WIDTH * 0.5, 602.5, 290);
      ctx.restore();
    }

    // Bottom Dock: Left = Mode Toggle, Center = Big Orange 決定, Right = 詳細設定
    const modeRects = this.game.getTitleModeRects();
    const battleMode = this.game.gameMode === "battle";
    this.drawGlossyActionButton(ctx, modeRects.solo, "ひとりで", {
      top: battleMode ? "#567996" : "#40d2f5",
      mid: battleMode ? "#3b5873" : "#1596cf",
      bot: battleMode ? "#263c52" : "#0b6396",
      border: battleMode ? "rgba(185,220,240,0.48)" : "#b2f8ff",
      size: 11.5,
      radius: 14
    });
    this.drawGlossyActionButton(ctx, modeRects.battle, "CPUと対戦", {
      top: battleMode ? "#ff7ca0" : "#567996",
      mid: battleMode ? "#e64370" : "#3b5873",
      bot: battleMode ? "#b51e4b" : "#263c52",
      border: battleMode ? "#ffd0de" : "rgba(185,220,240,0.48)",
      size: 11.5,
      radius: 14
    });

    this.drawGlossyActionButton(ctx, this.game.getTitlePlayRect(), "決定", {
      top: "#ffc247",
      mid: "#ff7e17",
      bot: "#d94a00",
      border: "#fff0b8",
      textColor: "#ffffff",
      subtitle: "アイテム選択へ",
      size: 24,
      radius: 22
    });

    this.drawGlossyActionButton(ctx, ADVANCED_SETTINGS_RECTS.entry, "詳細設定", {
      top: "#44b5e6",
      mid: "#1b7ab8",
      bot: "#0f4e82",
      border: "#a3f2ff",
      subtitle: "演出・軽量化",
      size: 13,
      radius: 18
    });

    if (this.profile().drawDecorations) {
      this.drawTsumTsumLogo(ctx);
    }
    if (this.game.advancedSettingsOpen) this.drawAdvancedSettings(ctx);
  }

  drawAdvancedSettings(ctx) {
    const game = this.game;
    const r = ADVANCED_SETTINGS_RECTS;
    const section = game.advancedSettingsSection || "developer";
    ctx.save();
    ctx.fillStyle = "rgba(0,18,43,0.74)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    makeRoundedRectPath(ctx, 19, 96, 376, 548, 25);
    ctx.fillStyle = "#084274";
    ctx.fill();
    ctx.strokeStyle = "#7cf0ff";
    ctx.lineWidth = 3.2;
    ctx.stroke();
    this.drawStitchedRoundedRect(ctx, 27, 104, 360, 532, 20, 0.55);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 23px "Trebuchet MS", "Yu Gothic", sans-serif';
    ctx.fillText("詳細設定", 40, 137);
    this.drawButton(ctx, r.close, "閉じる", { fill: "#3c6582", size: 12 });

    for (const [key, label] of [["game", "ゲーム"], ["display", "表示"], ["developer", "Developer"]]) {
      this.drawButton(ctx, r[key], label, {
        fill: section === key ? "#149abb" : "#2c536c",
        glow: section === key ? "#75eaff" : "#33586e",
        size: key === "developer" ? 12 : 15
      });
    }

    if (section === "game") {
      this.drawGlassPanel(ctx, 42, 249, 330, 232, 18, 0.72);
      ctx.fillStyle = "#c9f4ff";
      ctx.font = '700 15px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillText("ゲーム・演出設定", 61, 270);
      const visualsEnabled = game.skillVisualsEnabled !== false;
      this.drawButton(ctx, r.skillVisuals, `スキル演出：${visualsEnabled ? "ON" : "OFF"}`, {
        fill: visualsEnabled ? "#14a89b" : "#4c5f76",
        glow: visualsEnabled ? "#7fffe9" : "#71849a",
        size: 15
      });
      const sfxMuted = game.gameAudio?.isMuted?.() === true;
      this.drawButton(ctx, r.sfxToggle, `効果音 (SFX)：${sfxMuted ? "OFF" : "ON"}`, {
        fill: sfxMuted ? "#4c5f76" : "#1b87d6",
        glow: sfxMuted ? "#71849a" : "#85e0ff",
        size: 15
      });
      const cheatEnabled = game.isCheatActive?.() === true;
      this.drawButton(ctx, r.cheatToggle, `チート：${cheatEnabled ? "ON" : "OFF"}`, {
        fill: cheatEnabled ? "#d64cff" : "#4c5f76",
        glow: cheatEnabled ? "#f1a6ff" : "#71849a",
        size: 14
      });
      this.drawButton(ctx, r.cheatSettings, "チート設定", {
        fill: cheatEnabled ? "#7f55d9" : "#39495d",
        glow: cheatEnabled ? "#cbb7ff" : "#516277",
        size: 14,
        disabled: !cheatEnabled
      });
    } else if (section === "display") {
      this.drawGlassPanel(ctx, 42, 249, 330, 154, 18, 0.7);
      ctx.fillStyle = "#c9f4ff";
      ctx.font = '700 15px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillText("表示", 61, 277);
      this.drawButton(ctx, r.renderQuality, `軽量化：${this.profile().label || "通常"}`, {
        fill: "#28718c", size: 16
      });
    } else {
      const entries = orderDebugEntries(DEBUG_ENTRIES);
      const current = entries[0];
      const other = entries.slice(1);
      ctx.fillStyle = "#90eaff";
      ctx.font = '800 13px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillText("現在のデバッグ", 48, 250);
      this.drawGlassPanel(ctx, 42, 266, 330, 205, 18, 0.78);
      ctx.fillStyle = "#ffe892";
      ctx.font = '800 11px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillText("現在 / QA", 57, 286);
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 17px "Trebuchet MS", sans-serif';
      ctx.fillText(current?.label || "Debug Tool", 57, 311);
      ctx.fillStyle = "#b9e9f6";
      ctx.font = '500 12px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillText(current?.description || "", 57, 332);
      if (current?.id === "chainTelemetry") {
        const enabled = isChainTelemetryEnabled(game.advancedSettings, game.chainTelemetryQueryForced);
        this.drawButton(ctx, r.telemetry, game.chainTelemetryQueryForced && !game.advancedSettings?.chainTelemetryEnabled
          ? "計測 URLでON" : `計測 ${enabled ? "ON" : "OFF"}`, {
          fill: enabled ? "#169b86" : "#4a5f73", size: 14
        });
        this.drawButton(ctx, r.overlay, `表示 ${game.advancedSettings?.chainTelemetryOverlay ? "ON" : "OFF"}`, {
          fill: game.advancedSettings?.chainTelemetryOverlay ? "#287ca4" : "#4a5f73", size: 14
        });
        this.drawButton(ctx, r.reset, "計測値をリセット", { fill: "#365e79", size: 14 });
      }
      this.drawButton(ctx, r.other, `その他のデバッグ  ${game.otherDebugExpanded ? "▲" : "▼"}`, {
        fill: "#294f69", size: 14
      });
      if (game.otherDebugExpanded) {
        ctx.fillStyle = "#c1eaf6";
        ctx.font = '600 12px "Trebuchet MS", "Yu Gothic", sans-serif';
        if (other.length) {
          for (let i = 0; i < Math.min(3, other.length); i += 1) {
            ctx.fillText(other[i].label, 61, 555 + i * 23);
          }
        } else {
          ctx.fillText("Physics / Render / Skill / AI などを追加予定", 61, 559);
        }
      }
    }
    ctx.restore();
  }

  drawTitlePageArrow(ctx, rect, direction, enabled) {
    const centerX = rect.x + rect.w * 0.5;
    const centerY = rect.y + rect.h * 0.5;
    ctx.save();
    ctx.globalAlpha = enabled ? 1 : 0.34;
    ctx.shadowBlur = enabled ? 10 : 0;
    ctx.shadowColor = "rgba(255,210,64,0.62)";
    const gradient = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    gradient.addColorStop(0, enabled ? "#fff57a" : "#78a7bc");
    gradient.addColorStop(0.5, enabled ? "#ffb92e" : "#527a91");
    gradient.addColorStop(1, enabled ? "#e87812" : "#35566d");
    makeRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 13);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = enabled ? "#fff9be" : "#a2c3d0";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    if (direction === "left") {
      ctx.moveTo(centerX + 5, centerY - 11);
      ctx.lineTo(centerX - 6, centerY);
      ctx.lineTo(centerX + 5, centerY + 11);
    } else {
      ctx.moveTo(centerX - 5, centerY - 11);
      ctx.lineTo(centerX + 6, centerY);
      ctx.lineTo(centerX - 5, centerY + 11);
    }
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "rgba(113,68,0,0.42)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  drawItemScreen(ctx) {
    this.drawSelectionTopBar(ctx);
    this.drawSelectionShell(ctx, "アイテムセット", "使用するアイテムを選んでね！", 554);

    const profile = this.profile();
    const itemRects = this.game.getItemRects();
    const selectedCost = this.game.getSelectedItemCost();
    for (let i = 0; i < itemRects.length; i += 1) {
      const item = ITEM_DEFS[i];
      const rect = itemRects[i];
      const selected = !!this.game.itemSelection[item.key];
      const locked = this.game.isItemLocked(item.key) && !selected;
      const affordable = !locked && (selected || selectedCost + item.cost <= this.game.coins);

      ctx.save();
      makeRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 18);
      if (selected) {
        const selGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        selGrad.addColorStop(0, "#fff89c");
        selGrad.addColorStop(0.55, "#ffd93d");
        selGrad.addColorStop(1, "#f2a914");
        ctx.fillStyle = selGrad;
      } else if (profile.useRichSurfaces) {
        const cardGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        cardGrad.addColorStop(0, affordable ? "#238ac8" : "#154672");
        cardGrad.addColorStop(1, affordable ? "#0f548c" : "#0b2c4e");
        ctx.fillStyle = cardGrad;
      } else {
        ctx.fillStyle = selected ? "#e9b924" : "#124c80";
      }
      ctx.fill();
      if (profile.useRichSurfaces) {
        makeRoundedRectPath(ctx, rect.x + 3, rect.y + 3, rect.w - 6, rect.h * 0.36, 14);
        ctx.fillStyle = selected ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.14)";
        ctx.fill();
      }
      ctx.strokeStyle = selected ? "#ffffff" : "rgba(155,244,255,0.68)";
      ctx.lineWidth = selected ? 3.2 : 2;
      makeRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 18);
      ctx.stroke();
      this.drawStitchedRoundedRect(ctx, rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, 14, selected ? 0.85 : 0.45);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = affordable ? 1 : locked ? 0.4 : 0.5;
      ctx.font = '700 28px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.icon, rect.x + rect.w * 0.5, rect.y + 34);
      ctx.fillStyle = selected ? "#5b2b00" : "#ffffff";
      ctx.font = '900 14px "Trebuchet MS", sans-serif';
      ctx.fillText(item.label, rect.x + rect.w * 0.5, rect.y + 68);
      ctx.fillStyle = selected ? "#7a3b00" : "#ffe263";
      ctx.font = '900 10.5px "Trebuchet MS", sans-serif';
      ctx.fillText(item.cost === 0 ? "FREE" : `${formatNumber(item.cost)} COIN`, rect.x + rect.w * 0.5, rect.y + 88);
      if (selected) {
        makeRoundedRectPath(ctx, rect.x + 12, rect.y + 98, rect.w - 24, 15, 7.5);
        ctx.fillStyle = "#e64222";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = '900 9.5px "Trebuchet MS", "Yu Gothic", sans-serif';
        ctx.fillText("選択中", rect.x + rect.w * 0.5, rect.y + 106);
      } else if (locked) {
        ctx.fillStyle = "rgba(255,255,255,0.72)";
        ctx.font = '800 9.5px "Trebuchet MS", "Yu Gothic", sans-serif';
        ctx.fillText("同時選択不可", rect.x + rect.w * 0.5, rect.y + 106);
      } else if (!affordable) {
        ctx.fillStyle = "rgba(255,255,255,0.68)";
        ctx.font = '800 9.5px "Trebuchet MS", "Yu Gothic", sans-serif';
        ctx.fillText("コイン不足", rect.x + rect.w * 0.5, rect.y + 106);
      }
      ctx.restore();
    }

    const selectedType = TSUM_TYPES[this.game.selectedMyTsumIndex];
    ctx.save();
    makeRoundedRectPath(ctx, 30, 486, 354, 72, 20);
    const barGrad = ctx.createLinearGradient(30, 486, 30, 558);
    barGrad.addColorStop(0, "#195394");
    barGrad.addColorStop(1, "#092a59");
    ctx.fillStyle = barGrad;
    ctx.fill();
    ctx.strokeStyle = "#6cebff";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    this.drawStitchedRoundedRect(ctx, 35, 491, 344, 62, 16, 0.45);
    ctx.restore();

    this.drawCharacterBubble(ctx, selectedType, 68, 522, 24, true, this.game.selectedSkillLevel);
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    this.drawFitText(ctx, selectedType.name, 104, 507, 266, 14, 11, 900, "left");
    ctx.fillStyle = "#6fefff";
    this.drawFitText(ctx, `スキルLv ${this.game.selectedSkillLevel} ・ ${selectedType.skillName}`, 104, 526, 266, 11, 9.5, 700, "left");
    ctx.fillStyle = "#ffe978";
    ctx.font = '800 11px "Trebuchet MS", "Yu Gothic", sans-serif';
    ctx.fillText(`使用コイン：${formatNumber(selectedCost)}`, 104, 545);
    ctx.restore();

    const qualityProfile = this.profile();
    this.drawGlossyActionButton(ctx, this.game.getItemsRenderQualityRect(), `軽量化：${qualityProfile.label}`, {
      top: qualityProfile.id === "normal" ? "#3db6e8" : qualityProfile.id === "light" ? "#2ed1b2" : "#6c87a3",
      mid: qualityProfile.id === "normal" ? "#1c80bd" : qualityProfile.id === "light" ? "#129e88" : "#4b647d",
      bot: qualityProfile.id === "normal" ? "#0f5388" : qualityProfile.id === "light" ? "#0a6b5f" : "#33475c",
      border: "#9ff2ff",
      size: 13
    });

    this.drawGlossyActionButton(ctx, this.game.getItemsBackRect(), "もどる", {
      top: "#fff078",
      mid: "#f6b21a",
      bot: "#d87d00",
      border: "#fff8c4",
      textColor: "#5e3100",
      subtitle: "キャラ選択",
      size: 19
    });

    this.drawGlossyActionButton(ctx, this.game.getItemsPlayRect(), "スタート", {
      top: "#ffc247",
      mid: "#ff7e17",
      bot: "#d94a00",
      border: "#fff0b8",
      textColor: "#ffffff",
      subtitle: "ゲームをはじめる",
      size: 24,
      disabled: this.game.getSelectedItemCost() > this.game.coins
    });
    if (this.profile().drawDecorations) {
      this.drawTsumTsumLogo(ctx);
    }
  }

  drawGameScreen(ctx) {
    const profile = this.profile();
    const feelState = this.game.gameFeel?.getRenderState();
    if (profile.drawDecorations) {
      this.drawDisneyLogo(ctx);
    }
    this.drawFieldShell(ctx);
    ctx.save();
    ctx.translate(feelState?.shakeX || 0, feelState?.shakeY || 0);
    if (feelState?.hitStopActive && feelState.snapshotCanvas) {
      const snapshot = feelState.snapshotCanvas;
      const sourceTop = Math.round((FIELD_TOP / HEIGHT) * snapshot.height);
      const sourceHeight = Math.round((FIELD_HEIGHT / HEIGHT) * snapshot.height);
      ctx.drawImage(snapshot, 0, sourceTop, snapshot.width, sourceHeight, 0, FIELD_TOP, WIDTH, FIELD_HEIGHT);
      drawSkillActiveForeground(ctx, this.currentActiveSkillVisualFrame);
    } else {
      this.drawFieldContents(ctx);
    }
    drawGameFeelField(ctx, feelState, { left: 0, right: WIDTH, top: FIELD_TOP, bottom: FIELD_BOTTOM });
    ctx.restore();
    this.drawSkillVisualLayer(ctx);
    this.drawActiveFeverFrame(ctx);
    if (this.game.role === "cpu") {
      this.drawCpuStatusFooter(ctx);
    } else {
      this.drawBottomHUDReal(ctx);
    }
    this.drawTopHUDReal(ctx);
    this.drawCoinFlights(ctx);
    this.drawComboDisplay(ctx);
    if (profile.drawTransientEffects) {
      this.drawShockwaves(ctx);
      this.drawFloatingTexts(ctx);
    }
    this.drawFeverBanner(ctx);
    this.drawSkillActivateCutIn(ctx);
    this.drawLastSecondsTension(ctx);
    this.drawCenterMessages(ctx);
    if (this.game.dopaVisual) drawDopaForeground(ctx, this.game, { resultOnly: true });
    this.drawCoingainLotteryOverlay(ctx);
    this.drawCoingainLotteryRoulette(ctx);
    this.drawCoingainFloorGauge(ctx);
    drawGameFeelHud(ctx, feelState, {
      width: WIDTH,
      height: HEIGHT,
      skillRect: SKILL_BUTTON_RECT,
      feverRect: { x: 99, y: 646, w: 216, h: 34 },
      feverGauge: this.game.feverSystem.gauge,
      feverActive: this.game.feverSystem.active
    });
    this.drawPauseOverlay(ctx);
    this.drawGameOverOverlay(ctx);
  }

  drawFeverBackdropOverlay(ctx) {
    if (!this.game.feverSystem?.active) return;
    const profile = this.profile();
    if (!profile.drawDecorations) return;
    const t = this.game.elapsed || 0;
    const scale = profile.gameFeelScale ?? 1;
    if (scale <= 0) return;
    ctx.save();
    const glow = ctx.createRadialGradient(FIELD_CENTER_X, FIELD_TOP + FIELD_HEIGHT * 0.45, 24, FIELD_CENTER_X, FIELD_TOP + FIELD_HEIGHT * 0.45, 250);
    glow.addColorStop(0, `rgba(255, 232, 118, ${(0.14 * scale).toFixed(3)})`);
    glow.addColorStop(0.55, `rgba(98, 224, 255, ${(0.08 * scale).toFixed(3)})`);
    glow.addColorStop(1, "rgba(15, 32, 84, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, FIELD_TOP, WIDTH, FIELD_HEIGHT);
    // Deterministic rising fever sparkles behind Tsums
    for (let i = 0; i < 12; i += 1) {
      const speed = 28 + (i % 4) * 14;
      const px = ((i * 73 + Math.sin(t * 1.3 + i) * 26) % (WIDTH - 40)) + 20;
      const py = FIELD_BOTTOM - (((t * speed + i * 57) % (FIELD_HEIGHT + 24)) - 12);
      const r = 3 + (i % 3) * 2.2;
      const alpha = (0.14 + 0.12 * Math.sin(t * 4 + i)) * scale;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255, 240, 140, ${alpha.toFixed(3)})` : `rgba(130, 245, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSkillActivateCutIn(ctx) {
    if (this.game.skillVisualsEnabled === false) return;
    const profile = this.profile();
    if (!profile.drawTransientEffects || profile.skillVisualDetail === "minimal") return;
    const cutIn = this.game.gameFeel?.skillCutIn;
    if (!cutIn || cutIn.life <= 0 || cutIn.maxLife <= 0) return;
    const elapsed = cutIn.maxLife - cutIn.life;
    const ratio = clamp(cutIn.life / cutIn.maxLife, 0, 1);
    const slideIn = easeOutCubic(clamp(elapsed / 0.14, 0, 1));
    const fadeOut = clamp(ratio / 0.28, 0, 1);
    const bandY = 236;
    const bandH = 52;
    const offsetX = (1 - slideIn) * -WIDTH * 0.55;
    ctx.save();
    ctx.globalAlpha = fadeOut * 0.92 * (profile.gameFeelScale ?? 1);
    ctx.translate(offsetX, 0);
    const grad = ctx.createLinearGradient(0, bandY, WIDTH, bandY + bandH);
    grad.addColorStop(0, "rgba(12, 24, 64, 0.92)");
    grad.addColorStop(0.5, "rgba(34, 62, 138, 0.88)");
    grad.addColorStop(1, "rgba(12, 24, 64, 0.2)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, bandY, WIDTH, bandH);
    ctx.fillStyle = cutIn.color || "#ffe57a";
    ctx.fillRect(0, bandY, WIDTH, 3);
    ctx.fillRect(0, bandY + bandH - 3, WIDTH, 3);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#fff4b0";
    ctx.fillText("SKILL ACTIVATE!", WIDTH * 0.5, bandY + 15);
    ctx.font = '900 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#ffffff";
    ctx.shadowBlur = 10;
    ctx.shadowColor = cutIn.color || "#ffe57a";
    ctx.fillText(cutIn.label || "SKILL!", WIDTH * 0.5, bandY + 35);
    ctx.restore();
  }

  drawLastSecondsTension(ctx) {
    if (this.game.state !== "playing" || this.game.timeUp || this.game.paused) return;
    const remaining = this.game.timeRemaining;
    if (remaining <= 0 || remaining > 10) return;
    const profile = this.profile();
    if (!profile.drawTransientEffects) return;
    const critical = remaining <= 5;
    const pulse = 0.5 + 0.5 * Math.sin((this.game.elapsed || 0) * (critical ? 12 : 6));
    const alpha = (critical ? 0.14 + pulse * 0.16 : 0.06 + pulse * 0.07) * (profile.gameFeelScale ?? 1);
    ctx.save();
    ctx.strokeStyle = critical ? `rgba(255, 72, 72, ${alpha.toFixed(3)})` : `rgba(255, 148, 86, ${alpha.toFixed(3)})`;
    ctx.lineWidth = critical ? 12 : 8;
    ctx.strokeRect(4, FIELD_TOP + 2, WIDTH - 8, FIELD_HEIGHT - 4);
    ctx.restore();
  }

  drawActiveFeverFrame(ctx) {
    if (!this.game.feverSystem?.active) return;
    if (!this.currentActiveSkillVisualFrame && !this.profile().drawDecorations) return;
    const shift = (this.game.elapsed * 120) % 360;
    const gradient = ctx.createLinearGradient(0, FIELD_TOP, WIDTH, FIELD_TOP);
    gradient.addColorStop(0, `hsl(${shift}, 100%, 72%)`);
    gradient.addColorStop(0.5, `hsl(${(shift + 90) % 360}, 100%, 75%)`);
    gradient.addColorStop(1, `hsl(${(shift + 180) % 360}, 100%, 72%)`);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = this.currentActiveSkillVisualFrame ? 9 : 5;
    ctx.globalAlpha = this.currentActiveSkillVisualFrame ? 1 : 0.65;
    ctx.strokeStyle = gradient;
    ctx.shadowBlur = 14;
    ctx.shadowColor = "rgba(255,235,120,0.58)";
    ctx.beginPath();
    ctx.moveTo(-8, FIELD_TOP + 8);
    ctx.quadraticCurveTo(FIELD_CENTER_X, FIELD_TOP - 13, WIDTH + 8, FIELD_TOP + 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, FIELD_BOTTOM - 7);
    ctx.quadraticCurveTo(FIELD_CENTER_X, FIELD_BOTTOM + 12, WIDTH + 8, FIELD_BOTTOM - 7);
    ctx.stroke();
    ctx.restore();
  }

  drawCpuStatusFooter(ctx) {
    const skillProgress = this.game.skillSystem.maxCharge > 0
      ? clamp(this.game.skillSystem.charge / this.game.skillSystem.maxCharge, 0, 1)
      : 0;
    const feverProgress = clamp(this.game.feverSystem.gauge / 100, 0, 1);
    this.drawGlassPanel(ctx, 30, 614, WIDTH - 60, 92, 22, 0.58);
    const rows = [
      { label: "SKILL", value: skillProgress, color: "#74cfff", y: 642 },
      { label: "FEVER", value: feverProgress, color: "#ffd95d", y: 679 }
    ];
    for (const row of rows) {
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 11px "Trebuchet MS", sans-serif';
      ctx.fillText(row.label, 48, row.y);
      makeRoundedRectPath(ctx, 104, row.y - 7, 250, 14, 7);
      ctx.fillStyle = "rgba(255,255,255,0.13)";
      ctx.fill();
      if (row.value > 0) {
        makeRoundedRectPath(ctx, 104, row.y - 7, 250 * row.value, 14, 7);
        ctx.fillStyle = row.color;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawCoingainLotteryOverlay(ctx) {
    if (!this.game.isCoingainLotteryActive?.()) {
      return;
    }
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.fillRect(FIELD_LEFT, FIELD_TOP, FIELD_RIGHT - FIELD_LEFT, FIELD_HEIGHT);
    ctx.restore();
  }

  drawCoingainLotteryRoulette(ctx) {
    const display = this.game.getCoingainLotteryDisplay?.();
    if (!display || (display.mode !== "roulette" && display.mode !== "result")) {
      return;
    }
    const segments = [
      { type: "allClear", chance: 1, tone: "rainbow" },
      { type: "mini", chance: 3, tone: "gold" },
      { type: "extend", chance: 3, tone: "gold" },
      { type: "glow", chance: 3, tone: "gold" },
      { type: "nonBombClear", chance: 3, tone: "gold" },
      { type: "unlimitedChain", chance: 5, tone: "silver" },
      { type: "largeCenterClear", chance: 5, tone: "silver" },
      { type: "centerClear", chance: 10, tone: "copper" },
      { type: "miss", chance: 67, tone: "gray" }
    ];
    const cx = FIELD_CENTER_X;
    const cy = FIELD_TOP + FIELD_HEIGHT * 0.48;
    const radius = 76;
    const pointerAngle = -Math.PI * 0.5;
    const target = segments.find((segment) => segment.type === display.outcomeType) || segments[segments.length - 1];
    let chanceStart = 0;
    for (const segment of segments) {
      if (segment === target) {
        break;
      }
      chanceStart += segment.chance;
    }
    const targetCenterAngle = pointerAngle + ((chanceStart + target.chance * 0.5) / 100) * Math.PI * 2;
    const finalRotation = pointerAngle - targetCenterAngle;
    const spin = display.mode === "roulette" ? Math.PI * 2 * 4.65 * (1 - easeOutCubic(display.progress)) : 0;
    const rotation = finalRotation + spin;
    const toneColors = {
      gold: ["#fff3a0", "#f4c33d", "#ad7213"],
      silver: ["#f8fbff", "#cbd3df", "#7d8795"],
      copper: ["#ffd39b", "#b87237", "#70411f"],
      gray: ["#c7ccd4", "#818892", "#4e5560"]
    };

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.38)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    const outerGlow = ctx.createRadialGradient(cx, cy, radius * 0.62, cx, cy, radius + 16);
    outerGlow.addColorStop(0, "rgba(255,248,198,0.12)");
    outerGlow.addColorStop(0.72, "rgba(255,224,97,0.34)");
    outerGlow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.translate(cx, cy);
    ctx.rotate(rotation);

    let start = pointerAngle;
    for (const segment of segments) {
      const end = start + (segment.chance / 100) * Math.PI * 2;
      const gradient = ctx.createRadialGradient(0, 0, radius * 0.18, 0, 0, radius);
      if (segment.tone === "rainbow") {
        gradient.addColorStop(0, "#fff7bd");
        gradient.addColorStop(0.18, "#ff5874");
        gradient.addColorStop(0.36, "#ffd64f");
        gradient.addColorStop(0.54, "#58e27f");
        gradient.addColorStop(0.72, "#4fa5ff");
        gradient.addColorStop(1, "#b55cff");
      } else {
        const colors = toneColors[segment.tone];
        gradient.addColorStop(0, colors[0]);
        gradient.addColorStop(0.58, colors[1]);
        gradient.addColorStop(1, colors[2]);
      }
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.54)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      start = end;
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius + 1, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,248,196,0.95)";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 8, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(54,40,20,0.9)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,241,171,0.86)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius - 18);
    ctx.lineTo(cx - 13, cy - radius + 7);
    ctx.lineTo(cx + 13, cy - radius + 7);
    ctx.closePath();
    ctx.fillStyle = "#fff8c5";
    ctx.fill();
    ctx.strokeStyle = "rgba(88,43,0,0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius - 14);
    ctx.lineTo(cx, cy - radius + 19);
    ctx.strokeStyle = "#fff8c5";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius - 14);
    ctx.lineTo(cx, cy - radius + 19);
    ctx.strokeStyle = "rgba(88,43,0,0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  drawPauseOverlay(ctx) {
    if (!this.game.paused) {
      return;
    }
    ctx.save();
    ctx.fillStyle = "rgba(8,16,36,0.34)";
    ctx.fillRect(FIELD_LEFT, FIELD_TOP, FIELD_RIGHT - FIELD_LEFT, FIELD_HEIGHT);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(0,0,0,0.72)";
    ctx.fillStyle = "#ffffff";
    ctx.font = '900 34px "Trebuchet MS", sans-serif';
    ctx.strokeText("PAUSED", WIDTH * 0.5, FIELD_CENTER_X - 8);
    ctx.fillText("PAUSED", WIDTH * 0.5, FIELD_CENTER_X - 8);
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeText("Tap the pause button to resume", WIDTH * 0.5, FIELD_CENTER_X + 28);
    ctx.fillText("Tap the pause button to resume", WIDTH * 0.5, FIELD_CENTER_X + 28);
    ctx.restore();
    const rect = this.game.getPauseSkillVisualToggleRect();
    const enabled = this.game.skillVisualsEnabled !== false;
    this.drawButton(ctx, rect, `全スキル演出 ${enabled ? "ON" : "OFF"}`, {
      fill: enabled ? "#14a89b" : "#4c5f76",
      glow: enabled ? "#7fffe9" : "#71849a",
      subtitle: enabled ? "タップでOFF" : "タップでON",
      size: 15
    });
    const cheatEnabled = this.game.isCheatActive?.() === true;
    this.drawButton(ctx, this.game.getPauseCheatToggleRect(), `チート ${cheatEnabled ? "ON" : "OFF"}`, {
      fill: cheatEnabled ? "#d64cff" : "#4c5f76",
      glow: cheatEnabled ? "#f1a6ff" : "#71849a",
      subtitle: "タップで切替",
      size: 14
    });
    this.drawButton(ctx, this.game.getPauseCheatSettingsRect(), "チート設定", {
      fill: cheatEnabled ? "#7f55d9" : "#39495d",
      glow: cheatEnabled ? "#cbb7ff" : "#516277",
      subtitle: cheatEnabled ? "項目を変更" : "ONで設定可能",
      size: 13,
      disabled: !cheatEnabled
    });
    const sfxMuted = this.game.gameAudio?.isMuted?.() === true;
    this.drawButton(ctx, this.game.getPauseSfxToggleRect(), `効果音 ${sfxMuted ? "OFF" : "ON"}`, {
      fill: sfxMuted ? "#4c5f76" : "#1b87d6",
      glow: sfxMuted ? "#71849a" : "#85e0ff",
      subtitle: "タップ / Mキーで切替",
      size: 14
    });
  }

  drawGameBoard(ctx) {
    ctx.save();
    const fieldGradient = ctx.createLinearGradient(0, FIELD_TOP, 0, HEIGHT);
    fieldGradient.addColorStop(0, "#183a61");
    fieldGradient.addColorStop(0.46, "#102c4f");
    fieldGradient.addColorStop(1, "#0b1e39");
    makeRoundedRectPath(ctx, 10, FIELD_TOP - 2, WIDTH - 20, HEIGHT - FIELD_TOP - 8, 28);
    ctx.fillStyle = fieldGradient;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.07;
    for (let i = 0; i < 9; i += 1) {
      ctx.beginPath();
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.arc(46 + i * 42, FIELD_TOP + 48 + (i % 3) * 108, 18 + (i % 2) * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const orderedTsums = this.game.renderTsums.length ? this.game.renderTsums : this.game.getSortedTsums("bottom");
    for (const tsum of orderedTsums) {
      tsum.draw(ctx, this.game.chainSet.has(tsum.id), this.game.elapsed);
    }
  }

  drawBombs(ctx) {
    for (const bomb of this.game.bombs) {
      bomb.draw(ctx);
    }
  }

  drawChain(ctx) {
    if (!this.game.dragging || this.game.chain.length === 0) {
      return;
    }

    const anticipation = this.game.gameFeel?.chain?.level || 0;
    const visualCount = this.game.gameFeel?.chain?.count || this.game.chain.length;
    const bombThreshold = this.game.activeItems?.plusBomb ? 6 : 7;
    const bombReady = visualCount >= bombThreshold;
    const profile = this.profile();
    const chainColors = ["#ffffff", "#fff5aa", "#ffe36f", "#ffbd66", "#ff8d78"];
    const activeColor = bombReady ? (anticipation >= 3 ? chainColors[anticipation] : "#ffe775") : chainColors[anticipation];
    const pulseWave = 0.5 + 0.5 * Math.sin((this.game.elapsed || 0) * 18);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (this.game.chain.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(this.game.chain[0].x, this.game.chain[0].y);
      for (let i = 1; i < this.game.chain.length; i += 1) {
        ctx.lineTo(this.game.chain[i].x, this.game.chain[i].y);
      }
      if (profile.useRichSurfaces) {
        ctx.strokeStyle = bombReady
          ? `rgba(255,230,105,${0.36 + pulseWave * 0.14})`
          : (anticipation > 0 ? `rgba(255,235,120,${0.28 + anticipation * 0.08})` : "rgba(255,255,200,0.3)");
        ctx.lineWidth = 14 + anticipation * 2 + (bombReady ? 3 + pulseWave * 2 : 0);
        ctx.shadowBlur = profile.drawBodyShadows ? 12 + anticipation * 4 + (bombReady ? 6 : 0) : 0;
        ctx.shadowColor = activeColor;
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 6 + anticipation * 0.75 + (bombReady ? 1 : 0);
      ctx.stroke();
    }

    ctx.shadowBlur = profile.drawBodyShadows ? 10 + anticipation * 3 : 0;
    ctx.shadowColor = bombReady ? "rgba(255,235,120,0.98)" : "rgba(255,255,255,0.95)";
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 3 + anticipation * 0.35;
    for (const tsum of this.game.chain) {
      ctx.beginPath();
      ctx.arc(tsum.x, tsum.y, tsum.radius + 4 + (bombReady ? pulseWave * 1.5 : 0), 0, Math.PI * 2);
      ctx.stroke();
    }

    if (bombReady && profile.drawTransientEffects !== false) {
      const tip = this.game.chain[this.game.chain.length - 1];
      const badgeX = Math.max(46, Math.min(368, tip.x));
      const badgeY = Math.max(106, tip.y - tip.radius - 22 - pulseWave * 2);
      ctx.shadowBlur = profile.drawBodyShadows ? 10 : 0;
      ctx.shadowColor = "rgba(255,220,80,0.85)";
      ctx.fillStyle = "rgba(25, 20, 48, 0.88)";
      ctx.strokeStyle = "#ffe57a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect?.(badgeX - 34, badgeY - 12, 68, 24, 12);
      if (!ctx.roundRect) {
        ctx.rect(badgeX - 34, badgeY - 12, 68, 24);
      }
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff4a8";
      ctx.font = '800 11px "Trebuchet MS", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("BOMB!", badgeX, badgeY + 0.5);
    }
    ctx.restore();
  }

  drawLiliaSkillOverlay(ctx) {
    const status = this.game.getLiliaSkillStatus?.();
    if (!status?.active) {
      return;
    }
    const bats = status.flying || [];
    ctx.save();

    if (this.game.liliaDebug && bats.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(bats[0].x, bats[0].y);
      for (let index = 1; index < bats.length; index += 1) {
        ctx.lineTo(bats[index].x, bats[index].y);
      }
      if (status.tuning.closeBatLoop && bats.length > 2) {
        ctx.closePath();
      }
      ctx.strokeStyle = "rgba(255,94,194,0.16)";
      ctx.lineWidth = status.tuning.batLineRadius * 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    if (bats.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(bats[0].x, bats[0].y);
      for (let index = 1; index < bats.length; index += 1) {
        ctx.lineTo(bats[index].x, bats[index].y);
      }
      if (status.tuning.closeBatLoop && bats.length > 2) {
        ctx.closePath();
      }
      ctx.strokeStyle = "rgba(255,167,226,0.92)";
      ctx.shadowColor = "#ff58be";
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    for (const bat of bats) {
      if (!bat.virtual) {
        continue;
      }
      ctx.save();
      ctx.translate(bat.x, bat.y);
      if (this.profile().useRichSurfaces) {
        ctx.shadowColor = "rgba(255,88,190,0.72)";
        ctx.shadowBlur = this.profile().drawBodyShadows ? 10 : 0;
        drawLiliaBat(ctx, TSUM_RADIUS * 0.78, false);
      } else {
        ctx.fillStyle = "#7550ad";
        ctx.beginPath();
        ctx.arc(0, 0, TSUM_RADIUS * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = '800 9px "Trebuchet MS", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("BAT", 0, 1);
      }
      ctx.restore();
    }

    if (this.game.liliaDebug) {
      ctx.strokeStyle = "rgba(126,255,243,0.7)";
      ctx.fillStyle = "#d8fffb";
      ctx.lineWidth = 1.5;
      ctx.font = '700 10px Consolas, monospace';
      ctx.textAlign = "center";
      for (const bat of bats) {
        ctx.beginPath();
        ctx.moveTo(bat.x, bat.y);
        ctx.lineTo(bat.x + bat.vx * 0.18, bat.y + bat.vy * 0.18);
        ctx.stroke();
        ctx.fillText(String(bat.chainIndex), bat.x, bat.y - 20);
      }
      ctx.strokeStyle = "rgba(255,224,116,0.6)";
      for (const node of status.chainedLilia || []) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, status.tuning.liliaAuraRadius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const gauge = { x: 116, y: FIELD_TOP + 7, w: 182, h: 8 };
    ctx.fillStyle = "rgba(27,12,41,0.7)";
    makeRoundedRectPath(ctx, gauge.x, gauge.y, gauge.w, gauge.h, 4);
    ctx.fill();
    ctx.fillStyle = "#ff78c7";
    makeRoundedRectPath(ctx, gauge.x, gauge.y, gauge.w * status.remainingRatio, gauge.h, 4);
    ctx.fill();

    if (this.game.liliaDebug) {
      const lines = [
        `Lilia Skill Active  ${status.remainingSec.toFixed(2)}s`,
        `Bat Base  ${status.transformedBaseTypeId || "none"}`,
        `Chain  ${status.activeChainType}  len=${status.chainLength}`,
        `Hold ${status.holdTime.toFixed(2)}s  Flying=${status.flyingBatCount}`,
        `Clear line=${status.lineClearCount} aura=${status.auraClearCount} union=${status.unionClearCount}`,
        `Coin correction ${status.coinCorrection >= 0 ? "+" : ""}${status.coinCorrection}`
      ];
      ctx.fillStyle = "rgba(15,7,25,0.78)";
      makeRoundedRectPath(ctx, 8, FIELD_TOP + 20, 284, 78, 7);
      ctx.fill();
      ctx.fillStyle = "#ffd8f0";
      ctx.font = '10px Consolas, monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      lines.forEach((line, index) => ctx.fillText(line, 14, FIELD_TOP + 25 + index * 12));
    }
    ctx.restore();
  }

  drawHUD(ctx) {
    this.drawGlassPanel(ctx, 10, 10, WIDTH - 20, HUD_HEIGHT - 18, 28, 0.78);

    ctx.save();
    const feverGlow = this.game.feverSystem.active ? this.game.feverSystem.flash * 0.5 : 0;
    if (feverGlow > 0) {
      ctx.fillStyle = `rgba(255, 236, 132, ${feverGlow.toFixed(3)})`;
      makeRoundedRectPath(ctx, 10, 10, WIDTH - 20, HUD_HEIGHT - 18, 28);
      ctx.fill();
    }
    ctx.restore();

    const myTsum = TSUM_TYPES[this.game.selectedMyTsumIndex];
    this.drawCharacterBubble(ctx, myTsum, 56, 62, 28, true, this.game.selectedSkillLevel);
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.fillText("SKILL", 18, 30);
    ctx.restore();

    const pipsX = 95;
    const pipsY = 43;
    const pipGap = 11;
    if (!this.getJudyNickGaugeInfo()) {
      const pipCount = Number.isFinite(this.game.skillSystem.maxCharge)
        ? Math.min(20, Math.max(0, Math.ceil(this.game.skillSystem.maxCharge)))
        : 0;
      const filledPips = pipCount > 0 && this.game.skillSystem.maxCharge > 0
        ? Math.round(pipCount * clamp(this.game.skillSystem.charge / this.game.skillSystem.maxCharge, 0, 1))
        : 0;
      for (let i = 0; i < pipCount; i += 1) {
        const filled = i < filledPips;
        ctx.save();
        ctx.fillStyle = filled ? "#ffe07d" : "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.arc(pipsX + i * pipGap, pipsY, 4.2, 0, Math.PI * 2);
        ctx.fill();
        if (filled) {
          ctx.shadowBlur = 10;
          ctx.shadowColor = "#ffe07d";
          ctx.fill();
        }
        ctx.restore();
      }
    }

    const feedback = this.game.skillButtonFeedback;
    const feedbackStrength = feedback.max > 0 ? feedback.timer / feedback.max : 0;
    const skillRect = { ...SKILL_BUTTON_RECT };
    if (feedback.mode === "not-ready" && feedback.timer > 0) {
      skillRect.x += Math.sin(this.game.elapsed * 60) * 4 * feedbackStrength;
    }
    const skillReady = this.game.isSkillReadyForActivation();
    let skillFill = skillReady ? "#ff8f6b" : "#516888";
    let skillGlow = skillReady ? "#ffc663" : "#516888";
    if (feedback.mode === "ready" && feedback.timer > 0) {
      skillFill = "#f2c861";
      skillGlow = "#ffe7a0";
    } else if (feedback.mode === "not-ready" && feedback.timer > 0) {
      skillFill = "#d65d65";
      skillGlow = "#ff9d9d";
    }

    this.drawButton(ctx, skillRect, "SKILL", {
      fill: skillFill,
      glow: skillGlow,
      subtitle: this.game.skillSystem.displayName,
      size: 22,
      alpha: skillReady ? 1 : 0.84
    });
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = '700 11px "Trebuchet MS", sans-serif';
    ctx.fillText("[SPACE]", skillRect.x + skillRect.w * 0.5, skillRect.y + skillRect.h + 14);
    if (this.game.namineSkillTimer > 0) {
      ctx.fillStyle = "#fff0d5";
      ctx.font = '700 10px "Trebuchet MS", sans-serif';
      ctx.fillText(`LINK ${this.game.namineSkillTimer.toFixed(1)}s`, skillRect.x + skillRect.w * 0.5, skillRect.y - 10);
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.fillText("SCORE", WIDTH * 0.5, 24);
    ctx.font = '800 28px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#fff6d1";
    ctx.fillText(formatNumber(this.game.displayedScore), WIDTH * 0.5, 54);
    const comboScale = 1 + this.game.comboSystem.pulse * 0.08;
    ctx.translate(WIDTH * 0.5, 96);
    ctx.scale(comboScale, comboScale);
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 24px "Trebuchet MS", sans-serif';
    ctx.fillText(`COMBO x ${this.game.comboSystem.combo}`, 0, 0);
    ctx.restore();

    ctx.save();
    const timerX = WIDTH - 62;
    const timerY = 76;
    const timerRadius = 36;
    const timerRatio = clamp(this.game.timeRemaining / this.game.gameDuration, 0, 1);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.arc(timerX, timerY, timerRadius, -Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    const timerColor = this.game.timeRemaining <= 10 ? "#ff7a6d" : "#7ae1ff";
    ctx.strokeStyle = timerColor;
    ctx.shadowBlur = 16;
    ctx.shadowColor = timerColor;
    ctx.beginPath();
    ctx.arc(timerX, timerY, timerRadius, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * timerRatio);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${Math.ceil(this.game.timeRemaining)}`, timerX, timerY - 2);
    ctx.font = '600 11px "Trebuchet MS", sans-serif';
    ctx.fillText(isLaserWeaveFiring(this.game) ? "HOLD" : "TIME", timerX, timerY + 18);
    ctx.restore();

    ctx.save();
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd66e";
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    ctx.fillText(`COIN ${formatNumber(this.game.coins + this.game.getDisplayedRunCoins())}`, WIDTH - 18, 28);
    ctx.restore();

    const gaugeRect = { x: 20, y: 176, w: WIDTH - 40, h: 22 };
    ctx.save();
    makeRoundedRectPath(ctx, gaugeRect.x, gaugeRect.y, gaugeRect.w, gaugeRect.h, 11);
    ctx.fillStyle = "rgba(255,255,255,0.13)";
    ctx.fill();
    const fillW = gaugeRect.w * clamp(this.game.feverSystem.gauge / 100, 0, 1);
    if (fillW > 2) {
      const feverGradient = ctx.createLinearGradient(gaugeRect.x, gaugeRect.y, gaugeRect.x + gaugeRect.w, gaugeRect.y);
      feverGradient.addColorStop(0, this.game.feverSystem.active ? "#ffe77f" : "#53e4ff");
      feverGradient.addColorStop(0.4, this.game.feverSystem.active ? "#ff9d5f" : "#7fe99a");
      feverGradient.addColorStop(0.7, this.game.feverSystem.active ? "#ff6fc8" : "#f5db77");
      feverGradient.addColorStop(1, this.game.feverSystem.active ? "#8d7dff" : "#ff9966");
      makeRoundedRectPath(ctx, gaugeRect.x, gaugeRect.y, fillW, gaugeRect.h, 11);
      ctx.fillStyle = feverGradient;
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.24)";
    ctx.lineWidth = 2;
    makeRoundedRectPath(ctx, gaugeRect.x, gaugeRect.y, gaugeRect.w, gaugeRect.h, 11);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = '700 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(this.game.feverSystem.active ? "FEVER TIME" : "FEVER GAUGE", gaugeRect.x + 10, gaugeRect.y + gaugeRect.h * 0.5);
    ctx.restore();
  }

  drawFloatingTexts(ctx) {
    for (const text of this.game.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = text.alpha;
      ctx.fillStyle = text.color;
      ctx.font = `900 ${text.size}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(2, text.size * 0.16);
      ctx.strokeStyle = "rgba(0,0,0,0.82)";
      ctx.strokeText(text.text, text.x, text.y);
      ctx.fillText(text.text, text.x, text.y);
      ctx.restore();
    }
  }

  drawShockwaves(ctx) {
    for (const wave of this.game.shockwaves) {
      ctx.save();
      ctx.globalAlpha = wave.alpha;
      ctx.strokeStyle = wave.color;
      ctx.lineWidth = wave.lineWidth;
      ctx.shadowBlur = 18;
      ctx.shadowColor = wave.color;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawCenterMessages(ctx) {
    for (const msg of this.game.centerMessages) {
      ctx.save();
      ctx.globalAlpha = msg.alpha;
      ctx.translate(msg.x, msg.y);
      ctx.scale(msg.scale, msg.scale);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowBlur = 24;
      ctx.shadowColor = msg.color;
      ctx.fillStyle = msg.color;
      ctx.font = '900 46px "Trebuchet MS", sans-serif';
      ctx.fillText(msg.text, 0, 0);
      ctx.restore();
    }
  }

  drawGameOverOverlay(ctx) {
    if (!this.game.timeUp || this.game.state !== "playing") {
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.18 + Math.sin(this.game.elapsed * 8) * 0.04;
    ctx.fillStyle = "#ffffff";
    ctx.font = '900 44px "Trebuchet MS", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TIME UP", WIDTH * 0.5, FIELD_TOP + FIELD_HEIGHT * 0.5);
    ctx.restore();
  }

  drawResultScreen(ctx) {
    if (this.game.battleStats && this.game.role === "player") {
      this.drawBattleResultScreen(ctx);
      return;
    }
    const resultPresentation = this.game.gameFeel?.getResultPresentation(this.game.resultStats) || {
      score: this.game.resultStats.finalScore,
      scoreScale: 1,
      revealedStats: 5
    };
    this.drawGlassPanel(ctx, 18, 16, 378, 704, 30, 0.76);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = '900 34px "Trebuchet MS", sans-serif';
    ctx.fillText("RESULT", WIDTH * 0.5, 56);
    ctx.font = '600 13px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "rgba(255,255,255,0.76)";
    ctx.fillText("One more run is only a tap away", WIDTH * 0.5, 84);
    ctx.restore();

    this.drawGlassPanel(ctx, 38, 110, 338, 134, 26, 0.52);
    const isNewRecord = !!this.game.resultStats.isNewRecord;
    const grade = this.game.resultStats.grade || "";
    const celebElapsed = resultPresentation.elapsed ?? 1;
    if (isNewRecord && celebElapsed >= 0.72 && this.profile().drawTransientEffects !== false) {
      ctx.save();
      const confettiT = celebElapsed - 0.72;
      const palette = ["#ffe57a", "#7ef6ff", "#ff9bb8", "#a8ff9e"];
      for (let i = 0; i < 14; i += 1) {
        const cx = 56 + ((i * 23 + Math.sin(confettiT * 3 + i) * 14) % 302);
        const cy = 118 + ((confettiT * (48 + (i % 4) * 16) + i * 19) % 118);
        ctx.fillStyle = palette[i % palette.length];
        ctx.globalAlpha = 0.75;
        ctx.fillRect(cx, cy, 5, 3);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff4c9";
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillText("FINAL SCORE", WIDTH * 0.5, 138);
    if (isNewRecord && celebElapsed >= 0.72) {
      ctx.save();
      const nrPulse = 1 + Math.sin((this.game.elapsed || 0) * 8) * 0.05;
      ctx.translate(WIDTH * 0.5 + 102, 136);
      ctx.scale(nrPulse, nrPulse);
      ctx.fillStyle = "#ff5d7a";
      ctx.strokeStyle = "#fff3a8";
      ctx.lineWidth = 1.6;
      makeRoundedRectPath(ctx, -48, -11, 96, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 10px "Trebuchet MS", sans-serif';
      ctx.fillText("NEW RECORD!", 0, 0.5);
      ctx.restore();
    }
    if (grade && celebElapsed >= 0.72) {
      ctx.save();
      const gradeColors = { "S+": "#fff27a", S: "#ffd86b", A: "#7ef6ff", B: "#a8ffbe", C: "#dce6f5" };
      const gColor = gradeColors[grade] || "#ffffff";
      ctx.translate(72, 142);
      ctx.fillStyle = "rgba(15, 25, 56, 0.84)";
      ctx.strokeStyle = gColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = gColor;
      ctx.font = '900 15px "Trebuchet MS", sans-serif';
      ctx.fillText(grade, 0, 1);
      ctx.restore();
    }
    ctx.translate(WIDTH * 0.5, 186);
    ctx.scale(resultPresentation.scoreScale, resultPresentation.scoreScale);
    if (resultPresentation.scoreScale > 1) {
      const burst = (resultPresentation.scoreScale - 1) / 0.12;
      ctx.save();
      ctx.globalAlpha = burst * 0.55;
      ctx.strokeStyle = "#ffe58a";
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i += 1) {
        const angle = (Math.PI * 2 * i) / 10;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 70, Math.sin(angle) * 28);
        ctx.lineTo(Math.cos(angle) * 94, Math.sin(angle) * 42);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.font = '900 38px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#ffffff";
    if (resultPresentation.scoreScale > 1) {
      ctx.shadowBlur = 22;
      ctx.shadowColor = "#ffe17a";
    }
    ctx.fillText(formatNumber(resultPresentation.score), 0, 0);
    ctx.restore();
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    const scoreBoostText = this.game.activeItems.score ? " (+Score item applied)" : "";
    ctx.fillText(`${this.game.resultStats.scoreBaseText}${scoreBoostText}`, WIDTH * 0.5, 220);
    ctx.restore();

    this.drawGlassPanel(ctx, 38, 266, 338, 256, 26, 0.58);
    const stats = [
      { label: "Coins Earned", value: `${formatNumber(this.game.resultStats.finalCoins)}${this.game.resultStats.coinMultiplier > 1 ? `  x${this.game.resultStats.coinMultiplier.toFixed(1)}` : ""}`, color: "#ffd66e" },
      { label: "Max Combo", value: `x${formatNumber(this.game.resultStats.maxCombo)}`, color: "#ffffff" },
      { label: "Fever Count", value: String(this.game.resultStats.feverCount), color: "#ffef99" },
      { label: "EXP Gained", value: formatNumber(this.game.resultStats.exp), color: "#9fd5ff" },
      { label: "Tsums Cleared", value: formatNumber(this.game.resultStats.totalCleared), color: "#c6ffcf" }
    ];
    for (let i = 0; i < stats.length; i += 1) {
      const y = 304 + i * 44;
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(62, y - 16, 290, 32);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.font = '700 14px "Trebuchet MS", sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(stats[i].label, 76, y);
      ctx.fillStyle = stats[i].color;
      ctx.font = '800 20px "Trebuchet MS", sans-serif';
      ctx.textAlign = "right";
      if (i < resultPresentation.revealedStats) {
        ctx.fillText(stats[i].value, 338, y);
      } else {
        ctx.globalAlpha = 0.32;
        ctx.fillText("—", 338, y);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.76)";
    ctx.font = '600 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`Coin Bank: ${formatNumber(this.game.coins)}`, WIDTH * 0.5, 546);
    ctx.fillText(`Selected items cost: ${formatNumber(this.game.resultStats.itemCost)}`, WIDTH * 0.5, 566);
    ctx.restore();

    this.drawButton(ctx, this.game.getResultRetryRect(), "PLAY AGAIN", {
      fill: "#ff7f67",
      glow: "#ffba5b",
      subtitle: "Back to items"
    });
    this.drawButton(ctx, this.game.getResultTitleRect(), "TITLE", {
      fill: "#3e618f",
      subtitle: "Character select",
      size: 22
    });
  }

  drawSkillVisualLayer(ctx) {
    if (this.game.skillVisualsEnabled === false) return;
    const state = this.game.getSkillVisualState?.();
    if (!state) return;
    const profile = this.profile();
    if (profile.skillVisualDetail === "minimal") {
      this.drawMinimalSkillVisual(ctx, state);
      return;
    }
    const options = { particleScale: profile.particleScale };
    if (state.kind === "presentation") {
      drawSkillPresentation(ctx, this.game, state, options);
    } else {
      drawSkillSecondaryVisual(ctx, this.game, state, options);
    }
  }

  drawMinimalSkillVisual(ctx, state) {
    const progress = state.durationMs > 0 ? clamp(state.elapsedMs / state.durationMs, 0, 1) : 1;
    const isPresentation = state.kind === "presentation";
    ctx.save();
    if (isPresentation) {
      ctx.fillStyle = "rgba(5,15,34,0.7)";
      ctx.fillRect(0, FIELD_TOP, WIDTH, FIELD_HEIGHT);
    }
    const targets = new Set(state.targetIds || []);
    if (targets.size > 0) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      for (const body of this.game.getRenderableBodies?.() || []) {
        if (!targets.has(body.id)) continue;
        ctx.beginPath();
        ctx.arc(body.x, body.y, (body.radius || TSUM_RADIUS) + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = "#8defff";
    ctx.lineWidth = 3;
    for (const center of state.centers || []) {
      ctx.beginPath();
      ctx.arc(center.x, center.y, 24 + progress * 42, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isPresentation) {
      const selectedType = TSUM_TYPES[this.game.selectedMyTsumIndex] || this.game.myTsum;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = '900 24px "Trebuchet MS", "Yu Gothic", sans-serif';
      ctx.fillText(selectedType?.skillName || this.game.skillSystem?.displayName || "SKILL", WIDTH * 0.5, FIELD_CENTER_Y - 12);
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillRect(72, FIELD_CENTER_Y + 22, WIDTH - 144, 8);
      ctx.fillStyle = "#55e7ff";
      ctx.fillRect(72, FIELD_CENTER_Y + 22, (WIDTH - 144) * progress, 8);
    }
    ctx.restore();
  }

  drawBattleResultScreen(ctx) {
    const battle = this.game.battleStats;
    const resultPresentation = this.game.gameFeel?.getResultPresentation(this.game.resultStats) || {
      score: battle.playerScore,
      scoreScale: 1,
      revealedStats: 5
    };
    const outcomeLabels = {
      win: { title: "VICTORY!", color: "#8dffd3" },
      loss: { title: "DEFEAT", color: "#ff9baa" },
      draw: { title: "DRAW", color: "#fff09a" }
    };
    const outcome = outcomeLabels[battle.outcome] || outcomeLabels.draw;
    const difficulty = battle.difficulty === "strongest" ? "STRONGEST" : String(battle.difficulty || "strongest").toUpperCase();
    const adjustment = battle.adaptiveMultiplier < 1
      ? "CPU SPEED +10%"
      : battle.adaptiveMultiplier > 1
        ? "CPU SPEED -10%"
        : "NO ADJUSTMENT";

    this.drawGlassPanel(ctx, 18, 16, 378, 704, 30, 0.78);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowBlur = 20;
    ctx.shadowColor = outcome.color;
    ctx.fillStyle = outcome.color;
    ctx.font = '900 42px "Trebuchet MS", sans-serif';
    ctx.fillText(outcome.title, WIDTH * 0.5, 72);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`VS CPU / ${difficulty} / ${adjustment}`, WIDTH * 0.5, 108);
    ctx.restore();

    this.drawGlassPanel(ctx, 38, 138, 338, 178, 26, 0.54);
    const scoreRows = [
      { label: "PLAYER", value: resultPresentation.score, color: "#8dffd3", y: 184, scale: resultPresentation.scoreScale },
      { label: "CPU", value: battle.cpuScore, color: "#ffb0bc", y: 246 }
    ];
    for (const row of scoreRows) {
      ctx.save();
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(255,255,255,0.74)";
      ctx.font = '800 15px "Trebuchet MS", sans-serif';
      ctx.fillText(row.label, 68, row.y);
      ctx.textAlign = "right";
      ctx.fillStyle = row.color;
      ctx.font = '900 30px "Trebuchet MS", sans-serif';
      if (row.scale > 1) {
        ctx.translate(346, row.y);
        ctx.scale(row.scale, row.scale);
        ctx.shadowBlur = 18;
        ctx.shadowColor = row.color;
        ctx.fillText(formatNumber(row.value), 0, 0);
      } else {
        ctx.fillText(formatNumber(row.value), 346, row.y);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 14px "Trebuchet MS", sans-serif';
    const diff = battle.scoreDifference || 0;
    ctx.fillText(`SCORE DIFF ${diff >= 0 ? "+" : "-"}${formatNumber(Math.abs(diff))}`, WIDTH * 0.5, 292);
    ctx.restore();

    this.drawGlassPanel(ctx, 38, 340, 338, 178, 26, 0.56);
    const record = battle.record || {};
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd974";
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText("WIN BONUS", WIDTH * 0.5, 376);
    ctx.fillStyle = battle.bonus > 0 ? "#fff5a8" : "rgba(255,255,255,0.65)";
    ctx.font = '900 34px "Trebuchet MS", sans-serif';
    const displayedBonus = resultPresentation.revealedStats >= 1 ? battle.bonus : 0;
    ctx.fillText(`+${formatNumber(displayedBonus)} COINS`, WIDTH * 0.5, 416);
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillText(`Record  ${record.wins || 0}W  ${record.losses || 0}L  ${record.draws || 0}D`, WIDTH * 0.5, 464);
    ctx.fillText(`Win streak: ${record.streak || 0}   Coin Bank: ${formatNumber(this.game.coins)}`, WIDTH * 0.5, 492);
    ctx.restore();

    this.drawButton(ctx, this.game.getResultRetryRect(), "REMATCH", {
      fill: "#ff7f67",
      glow: "#ffba5b",
      subtitle: "Back to items"
    });
    this.drawButton(ctx, this.game.getResultTitleRect(), "TITLE", {
      fill: "#3e618f",
      subtitle: "Character select",
      size: 22
    });
  }
}
