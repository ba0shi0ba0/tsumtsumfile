import {
  TSUM_RADIUS,
  TSUM_TYPES,
  BOMB_DATA,
  SKILL_TABLES,
  clamp,
  lerp,
  rand,
  drawStarPath
} from '../config.js';
import { drawLiliaBat } from '../lilia.js';
import { drawTsumArtwork } from '../tsumImages.js';
import { getRenderQualityProfile } from '../renderQuality.js';
import { reconcileGaugeCharge } from '../cheatSettings.js';
import {
  LARGE_TSUM_CLEAR_WEIGHT,
  LARGE_TSUM_OCCUPANCY_WEIGHT,
  LARGE_TSUM_SCALE
} from '../bombLogic.js';
import { beginBodyRemovalState } from '../bodyLifecycle.js';
import {
  getFrozenOverlayRenderGeometry,
  getTsumRenderDeformation,
  initializeTsumPhysicsState,
  updateTsumVisualPhysicsState
} from '../tsumPhysics.js';
import { CHAIN_INPUT_TUNING } from '../chainInput.js';
import { DOPA_TUNING } from '../dopa.js';
import { COINGAIN_SPECIAL_CHAIN_KIND, drawFreezeOverlay } from './shared.js';

export class Tsum {
        constructor(game, type, x, y, vx = 0, vy = 0, options = {}) {
          this.game = game;
          this.type = type;
          this.id = `${type.id}_${Math.random().toString(36).slice(2, 10)}`;
          this.isLarge = !!options.isLarge;
          this.largeSpawnSource = this.isLarge ? (options.largeSpawnSource || "skill") : null;
          this.clearWeight = this.isLarge ? LARGE_TSUM_CLEAR_WEIGHT : 1;
          this.occupancyWeight = this.isLarge ? LARGE_TSUM_OCCUPANCY_WEIGHT : 1;
          this.radius = game.getConfiguredTsumRadius() * (this.isLarge ? LARGE_TSUM_SCALE : 1);
          this.baseRadius = this.radius;
          this.x = x;
          this.y = y;
          this.vx = vx;
          this.vy = vy;
          this.damping = 0.995;
          this.scale = 1;
          this.alpha = 1;
          this.inChain = false;
          this.clearOccupying = false;
          this.clearOccupyX = null;
          this.clearOccupyY = null;
          this.removing = false;
          this.dead = false;
          this.removeTimer = 0;
          this.removeDuration = 0.18;
          this.removeDx = rand(-2.5, 2.5);
          this.removeDy = rand(-5.8, -2.8);
          this.bounce = 0;
          this.largeClearProgress = 0;
          initializeTsumPhysicsState(this, { seed: this.id });
        }

        isSettled() {
          return this.game.isBodySettled(this);
        }

        beginRemove() {
          this.game.wakeBodiesSupportedBy?.(this);
          beginBodyRemovalState(this);
          this.removeTimer = 0;
          this.removeDx += this.vx * 0.3;
          this.removeDy += this.vy * 0.15;
        }

        update(dt) {
          if (this.dead) {
            return;
          }
          const frameScale = dt * 60;
          if (this.removing) {
            this.removeTimer += dt;
            const t = clamp(this.removeTimer / this.removeDuration, 0, 1);
            this.scale = 1 + t * 0.55;
            this.alpha = 1 - t;
            this.x += this.removeDx * frameScale;
            this.y += this.removeDy * frameScale;
            this.removeDy += 0.12 * frameScale;
            if (t >= 1) {
              this.dead = true;
              this.clearOccupying = false;
              this.clearOccupyX = null;
              this.clearOccupyY = null;
              this.inChain = false;
              this.removing = false;
            }
            return;
          }

          this.scale = lerp(this.scale, 1, clamp(dt * 14, 0, 1));
          this.alpha = lerp(this.alpha, 1, clamp(dt * 14, 0, 1));
          this.bounce = Math.max(0, this.bounce - dt * 3.4);
          if (this.visualShockX || this.visualShockY) {
            const shockDecay = Math.exp(-dt * 18);
            this.visualShockX = Math.abs(this.visualShockX) < 0.08 ? 0 : this.visualShockX * shockDecay;
            this.visualShockY = Math.abs(this.visualShockY) < 0.08 ? 0 : this.visualShockY * shockDecay;
          }
          updateTsumVisualPhysicsState(this, dt);
        }

        applyVisualShock(dx, dy) {
          this.visualShockX = clamp((this.visualShockX || 0) + dx, -10, 10);
          this.visualShockY = clamp((this.visualShockY || 0) + dy, -10, 10);
        }

        draw(ctx, highlighted, time) {
          if (this.dead) {
            return;
          }
          const displayType = this.game.boardState ? this.game.boardState.getResolvedType(this) : this.type;
          const liliaBat = this.game.isLiliaBat ? this.game.isLiliaBat(this) : false;
          const renderPosition = this.game.getLiliaRenderPosition?.(this) || this;
          const extraScale = this.game.boardState ? this.game.boardState.getVisualScale(this) : 1;
          const isMyTsum = this.game.isMyTsumTypeId(displayType.id);
          const renderProfile = this.game.getRenderQualityProfile();
          const anticipation = highlighted && renderProfile.gameFeelScale > 0 ? (this.game.gameFeel?.chain?.level || 0) : 0;
          const pulseAmount = 0.02 + anticipation * 0.005;
          const selectedAt = highlighted ? this.game.chainSelectedAt?.get(this.id) : null;
          const selectionAge = selectedAt == null ? Infinity : performance.now() - selectedAt;
          const selectionPulse = Math.max(0, 1 - selectionAge / CHAIN_INPUT_TUNING.selectionPulseMs) *
            (CHAIN_INPUT_TUNING.selectionPulseScale - 1);
          const pulse = highlighted ? 1 + Math.sin(time * 16 + this.x * 0.03) * pulseAmount + selectionPulse : 1;
          const deformation = liliaBat || !renderProfile.useBodyDeformation
            ? { angle: 0, compression: 0, contactAngle: 0, motionStretch: 0, motionAngle: 0 }
            : getTsumRenderDeformation(this);
          const visualRadius = this.baseRadius * this.scale * extraScale * pulse * (this.dopaScale || 1);
          const r = this.dopaScale ? Math.min(visualRadius, DOPA_TUNING.maxVisualDiameter * 0.5) : visualRadius;
          const frozenEntry = this.game.boardState?.getFrozenEntry(this) || null;
          const drawLogicalCoronationFreeze = frozenEntry?.freezeKind === "coronationElsa";

          ctx.save();
          ctx.translate(renderPosition.x + (this.visualShockX || 0), renderPosition.y + (this.visualShockY || 0));
          ctx.globalAlpha = this.alpha;
          ctx.shadowBlur = renderProfile.drawBodyShadows ? (highlighted ? 28 : 12) : 0;
          ctx.shadowColor = highlighted ? "rgba(255,255,255,0.95)" : "rgba(0,0,0,0.22)";
          ctx.rotate(deformation.contactAngle);
          ctx.scale(1 - deformation.compression, 1 + deformation.compression * 0.55);
          ctx.rotate(-deformation.contactAngle);
          ctx.rotate(deformation.motionAngle);
          ctx.scale(1 - deformation.motionStretch * 0.3, 1 + deformation.motionStretch);
          ctx.rotate(-deformation.motionAngle);
          ctx.rotate(deformation.angle);

          const hasArtwork = !liliaBat && drawTsumArtwork(ctx, displayType, 0, 0, r, {
            fit: "cover",
            enabled: renderProfile.drawArtwork
          });
          if (liliaBat) {
            if (renderProfile.useRichSurfaces) {
              drawLiliaBat(ctx, r, highlighted);
            } else {
              ctx.fillStyle = "#7550ad";
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = highlighted ? "#ffffff" : "#cbb8ef";
              ctx.lineWidth = highlighted ? 4 : 2;
              ctx.stroke();
              ctx.fillStyle = "#ffffff";
              ctx.font = `800 ${Math.round(r * 0.34)}px "Trebuchet MS", sans-serif`;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("BAT", 0, 1);
            }
          } else if (hasArtwork) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = highlighted ? "rgba(255,255,255,0.98)" : "rgba(255,255,255,0.2)";
            ctx.lineWidth = highlighted ? 4 : 2;
            ctx.beginPath();
            ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
            ctx.stroke();
          } else if (!renderProfile.useRichSurfaces) {
            ctx.fillStyle = displayType.color || "#67bfd0";
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = highlighted ? "#ffffff" : "rgba(255,255,255,0.55)";
            ctx.lineWidth = highlighted ? 4 : 2;
            ctx.stroke();
            ctx.font = `800 ${Math.round(r * 0.62)}px "Trebuchet MS", "Yu Gothic", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(displayType.emoji || displayType.name?.slice(0, 1) || "?", 0, 1);
          } else if (isMyTsum) {
            const gradient = ctx.createRadialGradient(-r * 0.42, -r * 0.44, r * 0.2, 0, 0, r * 1.1);
            gradient.addColorStop(0, displayType.light);
            gradient.addColorStop(0.52, displayType.color);
            gradient.addColorStop(1, displayType.dark);
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(255,255,255,0.24)";
            ctx.beginPath();
            ctx.ellipse(-r * 0.2, -r * 0.46, r * 0.38, r * 0.2, -0.4, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = highlighted ? "rgba(255,255,255,0.96)" : "rgba(255,255,255,0.18)";
            ctx.lineWidth = highlighted ? 4 : 2;
            ctx.beginPath();
            ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
            ctx.stroke();

            ctx.globalAlpha *= 0.5;
            ctx.fillStyle = "rgba(52,32,24,0.65)";
            ctx.beginPath();
            ctx.arc(-r * 0.18, -r * 0.06, Math.max(1.5, r * 0.07), 0, Math.PI * 2);
            ctx.arc(r * 0.18, -r * 0.06, Math.max(1.5, r * 0.07), 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = "rgba(88,48,36,0.45)";
            ctx.lineWidth = Math.max(1.4, r * 0.05);
            ctx.beginPath();
            ctx.arc(0, r * 0.08, r * 0.14, 0.18, Math.PI - 0.18);
            ctx.stroke();

            ctx.globalAlpha = this.alpha;
            ctx.font = `${Math.round(r * 0.95)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(displayType.emoji, 0, r * 0.12);
          } else {
            const gradient = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.16, 0, 0, r * 1.08);
            gradient.addColorStop(0, displayType.light || "#f3ffff");
            gradient.addColorStop(0.56, displayType.color || "#67bfd0");
            gradient.addColorStop(1, displayType.dark || "#286b85");
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(255,255,255,0.2)";
            ctx.beginPath();
            ctx.ellipse(-r * 0.2, -r * 0.43, r * 0.35, r * 0.18, -0.38, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = highlighted ? "rgba(255,255,255,0.94)" : "rgba(255,255,255,0.2)";
            ctx.lineWidth = highlighted ? 3 : 2;
            ctx.beginPath();
            ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = "rgba(46,30,31,0.72)";
            ctx.beginPath();
            ctx.arc(-r * 0.2, -r * 0.08, Math.max(1.4, r * 0.055), 0, Math.PI * 2);
            ctx.arc(r * 0.2, -r * 0.08, Math.max(1.4, r * 0.055), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(70,40,42,0.55)";
            ctx.lineWidth = Math.max(1.2, r * 0.045);
            ctx.beginPath();
            ctx.arc(0, r * 0.08, r * 0.12, 0.18, Math.PI - 0.18);
            ctx.stroke();

            ctx.font = `800 ${Math.round(r * 0.55)}px "Trebuchet MS", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.lineWidth = Math.max(1.6, r * 0.07);
            ctx.strokeStyle = "rgba(22,38,58,0.48)";
            ctx.fillStyle = "rgba(255,255,255,0.92)";
            ctx.strokeText(displayType.emoji, 0, r * 0.37);
            ctx.fillText(displayType.emoji, 0, r * 0.37);
          }

          const specialEntry = this.game.boardState ? this.game.boardState.getSpecialChainEntry(this) : null;
          if (specialEntry?.kind === COINGAIN_SPECIAL_CHAIN_KIND) {
            ctx.save();
            ctx.globalAlpha = this.alpha * (0.72 + Math.sin(time * 8 + this.x * 0.02) * 0.12);
            ctx.shadowBlur = 18;
            ctx.shadowColor = "rgba(255,214,84,0.95)";
            ctx.strokeStyle = "rgba(255,232,124,0.98)";
            ctx.lineWidth = Math.max(3, r * 0.11);
            ctx.beginPath();
            ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (this.game.boardState && this.game.boardState.isFrozen(this) && !drawLogicalCoronationFreeze) {
            const freezeStyle = this.game.boardState.getFreezeVisualStyle(this);
            drawFreezeOverlay(ctx, r, freezeStyle);
          }

          if (this.game.boardState && this.game.boardState.hasBubble(this)) {
            ctx.strokeStyle = "rgba(220,250,255,0.9)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.25)";
            ctx.beginPath();
            ctx.arc(r * 0.28, -r * 0.42, r * 0.12, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();

          if (drawLogicalCoronationFreeze) {
            const freezeStyle = this.game.boardState.getFreezeVisualStyle(this);
            const geometry = getFrozenOverlayRenderGeometry(
              this,
              this.game.boardState.getEffectiveRadius(this)
            );
            ctx.save();
            ctx.translate(geometry.x, geometry.y);
            ctx.globalAlpha = this.alpha;
            drawFreezeOverlay(ctx, geometry.radius, freezeStyle);
            ctx.restore();
          }
        }
      }

export class Bomb {
        constructor(game, bombType, x, y, vx = 0, vy = 0) {
          this.game = game;
          this.type = "bomb";
          this.bombType = bombType;
          this.id = `bomb_${bombType}_${Math.random().toString(36).slice(2, 10)}`;
          this.x = x;
          this.y = y;
          this.vx = vx;
          this.vy = vy;
          this.radius = TSUM_RADIUS;
          this.damping = 0.995;
          this.inChain = false;
          this.removing = false;
          this.isBomb = true;
          this.alpha = 1;
          this.scale = 1;
          this.bounce = 0;
          this.life = 0;
          this.dead = false;
          initializeTsumPhysicsState(this, { seed: this.id });
        }

        isSettled() {
          return this.game.isBodySettled(this);
        }

        update(dt) {
          if (this.dead) {
            return;
          }
          this.life += dt;
          this.bounce = Math.max(0, this.bounce - dt * 3.2);
        }

        draw(ctx) {
          if (this.dead) {
            return;
          }
          const data = BOMB_DATA[this.bombType];
          const extraScale = this.game.boardState ? this.game.boardState.getVisualScale(this) : 1;
          const pulse = 1 + Math.sin(this.life * 8) * 0.03;
          const bounceScale = 1 + this.bounce * 0.04;
          const r = this.radius * extraScale * pulse * bounceScale;

          ctx.save();
          ctx.translate(this.x, this.y);
          ctx.globalAlpha = this.alpha;
          const renderProfile = this.game.getRenderQualityProfile();
          ctx.shadowBlur = renderProfile.drawBodyShadows ? 8 + Math.sin(this.life * 7) * 3 : 0;
          ctx.shadowColor = this.bombType === "moanaSpecial" ? "rgba(225,255,255,0.95)" : data.aura;
          if (!renderProfile.useRichSurfaces) {
            ctx.fillStyle = this.bombType === "moanaSpecial" ? "#F75AB8" : data.color;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.85)";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.font = `${Math.round(r * 0.72)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(data.icon, 0, 1);
            ctx.restore();
            return;
          }
          const gradient = ctx.createRadialGradient(-r * 0.35, -r * 0.38, r * 0.2, 0, 0, r * 1.15);
          if (this.bombType === "normal") {
            gradient.addColorStop(0, "#a8a8a8");
            gradient.addColorStop(0.6, "#666666");
            gradient.addColorStop(1, "#2b2b2b");
          } else if (this.bombType === "time") {
            gradient.addColorStop(0, "#7ac9ff");
            gradient.addColorStop(0.55, "#4488ff");
            gradient.addColorStop(1, "#002288");
          } else if (this.bombType === "star") {
            gradient.addColorStop(0, "#fff6a0");
            gradient.addColorStop(0.55, "#ffdd4a");
            gradient.addColorStop(1, "#c27a00");
          } else if (this.bombType === "coin") {
            gradient.addColorStop(0, "#fff1a5");
            gradient.addColorStop(0.58, "#ffd700");
            gradient.addColorStop(1, "#aa6600");
          } else if (this.bombType === "score") {
            gradient.addColorStop(0, "#ff98ca");
            gradient.addColorStop(0.58, "#ff44aa");
            gradient.addColorStop(1, "#880033");
          } else if (this.bombType === "moanaSpecial") {
            gradient.addColorStop(0, "#f5feff");
            gradient.addColorStop(0.32, "#F75AB8");
            gradient.addColorStop(0.72, "#d92e96");
            gradient.addColorStop(1, "#6d245f");
          } else {
            gradient.addColorStop(0, "#b9f3ff");
            gradient.addColorStop(0.58, "#58cfff");
            gradient.addColorStop(1, "#1d6fa6");
          }
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = "rgba(255,255,255,0.8)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.beginPath();
          ctx.ellipse(-r * 0.18, -r * 0.44, r * 0.32, r * 0.15, -0.2, 0, Math.PI * 2);
          ctx.fill();
          if (this.bombType === "normal") {
            ctx.strokeStyle = "#2a190d";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, -r + 1);
            ctx.quadraticCurveTo(r * 0.1, -r - 10, r * 0.28, -r - 2);
            ctx.stroke();
            ctx.fillStyle = "#ffcc4d";
            ctx.beginPath();
            ctx.arc(r * 0.32, -r - 3, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = `${Math.round(r * 0.8)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText("💣", 0, 2);
          } else if (this.bombType === "time") {
            ctx.strokeStyle = "rgba(255,255,255,0.92)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -r * 0.24);
            ctx.moveTo(0, 0);
            ctx.lineTo(r * 0.18, 0);
            ctx.stroke();
          } else if (this.bombType === "star") {
            ctx.fillStyle = "#fff7c0";
            drawStarPath(ctx, 5, r * 0.42, r * 0.2);
            ctx.fill();
          } else if (this.bombType === "coin") {
            ctx.strokeStyle = "rgba(255,245,190,0.95)";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.92)";
            ctx.font = `700 ${Math.round(r * 0.55)}px "Trebuchet MS", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("$", 0, 2);
          } else if (this.bombType === "score") {
            ctx.fillStyle = "#ffffff";
            ctx.font = `700 ${Math.round(r * 0.58)}px "Trebuchet MS", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("x2", 0, 2);
          } else {
            ctx.fillStyle = "#f4feff";
            drawStarPath(ctx, 6, r * 0.42, r * 0.19);
            ctx.fill();
          }
          ctx.restore();
        }
      }

export class SkillSystem {
        constructor(game) {
          this.game = game;
          this.owner = TSUM_TYPES[0];
          this.type = TSUM_TYPES[0].skillType;
          this.level = 3;
          this.charge = 0;
          this.maxCharge = 10;
          this.lastFiniteChargeRatio = 0;
          this.activationFlash = 0;
        }

        configure(owner, level) {
          this.owner = owner;
          this.type = owner.skillType;
          this.level = clamp(level, 1, 6);
          this.charge = 0;
          const table = SKILL_TABLES[this.type];
          const defaultCost = table ? table.cost[this.level - 1] : 10;
          this.maxCharge = this.game.getEffectiveSkillCost(this.owner.id, null, defaultCost);
          this.lastFiniteChargeRatio = this.maxCharge === 0 ? 1 : 0;
          this.activationFlash = 0;
        }

        refreshMaxCharge(preserveRatio = true) {
          const table = SKILL_TABLES[this.type];
          const defaultCost = table ? table.cost[this.level - 1] : 10;
          const nextMaxCharge = this.game.getEffectiveSkillCost(this.owner.id, null, defaultCost);
          if (nextMaxCharge === this.maxCharge) {
            return;
          }
          const next = reconcileGaugeCharge(this, nextMaxCharge, preserveRatio);
          this.charge = next.charge;
          this.maxCharge = next.maxCharge;
          this.lastFiniteChargeRatio = next.lastFiniteRatio;
        }

        addCharge(amount) {
          if (amount <= 0) {
            return;
          }
          if (this.maxCharge === Infinity) {
            return;
          }
          this.charge = clamp(this.charge + amount, 0, this.maxCharge);
          if (this.maxCharge > 0) {
            this.lastFiniteChargeRatio = clamp(this.charge / this.maxCharge, 0, 1);
          }
        }

        get ready() {
          return this.maxCharge !== Infinity && (this.maxCharge === 0 || this.charge >= this.maxCharge);
        }

        consume() {
          this.charge = 0;
          this.lastFiniteChargeRatio = this.maxCharge === 0 ? 1 : 0;
          this.activationFlash = 1;
        }

        get displayName() {
          return this.owner.skillName;
        }

        use() {
          if (!this.ready) {
            return false;
          }
          const used = this.game.executeSkill(this.owner.id, this.level);
          if (used) {
            this.consume();
          }
          return used;
        }

        update(dt) {
          this.activationFlash = Math.max(0, this.activationFlash - dt * 2.5);
        }
      }

export class FeverSystem {
        constructor(game) {
          this.game = game;
          this.gauge = 0;
          this.active = false;
          this.feverCount = 0;
          this.bannerTimer = 0;
          this.flash = 0;
        }

        reset() {
          this.gauge = 0;
          this.active = false;
          this.feverCount = 0;
          this.bannerTimer = 0;
          this.flash = 0;
        }

        addClears(count) {
          if (this.active || count <= 0) {
            return;
          }
          this.gauge = clamp(this.gauge + (count / 29) * 100, 0, 100);
          if (this.gauge >= 100) {
            this.start();
          }
        }

        start() {
          if (this.active) {
            return;
          }
          this.active = true;
          this.gauge = 100;
          this.feverCount += 1;
          this.bannerTimer = 1.3;
          this.flash = 1;
          this.game.gameFeel?.emit('fever-start');
          this.game.timeRemaining += 5;
          this.game.timeUp = false;
          this.game.noteAction();
          this.game.addFloatingText(this.game.width * 0.5, 270, "+5 SEC", "#fff2a7", 28, 1.1);
        }

        end() {
          this.active = false;
          this.gauge = 0;
        }

        update(dt, presentationDt = dt) {
          this.bannerTimer = Math.max(0, this.bannerTimer - presentationDt);
          this.flash = Math.max(0, this.flash - presentationDt * 1.8);

          if (this.active) {
            this.gauge -= (100 / 11.5) * dt;
            if (this.gauge <= 0) {
              this.end();
            }
            return;
          }

          if (this.game.isIdleForGaugeDrain()) {
            this.gauge = clamp(this.gauge - 5 * dt, 0, 100);
          }
        }
      }

export class ComboSystem {
        constructor(game) {
          this.game = game;
          this.combo = 0;
          this.maxCombo = 0;
          this.timer = 0;
          this.pulse = 0;
        }

        reset() {
          this.combo = 0;
          this.maxCombo = 0;
          this.timer = 0;
          this.pulse = 0;
        }

        comboWindowFor(nextCombo) {
          if (nextCombo <= 50) {
            return 3;
          }
          if (nextCombo <= 100) {
            return 2;
          }
          if (nextCombo <= 500) {
            return 1;
          }
          return 0.5;
        }

        previewNextCombo() {
          return clamp(this.combo + 1, 1, 999);
        }

        recordAction() {
          this.combo = clamp(this.combo + 1, 1, 999);
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.timer = this.comboWindowFor(this.combo);
          this.pulse = 1;
        }

        update(dt) {
          this.pulse = Math.max(0, this.pulse - dt * 3);
          if (this.game.activeItems.combo || this.game.feverSystem.active || this.game.dragging || this.game.actionLock) {
            return;
          }
          if (this.combo <= 0) {
            return;
          }
          this.timer -= dt;
          if (this.timer <= 0) {
            this.combo = 0;
            this.timer = 0;
          }
        }
      }

