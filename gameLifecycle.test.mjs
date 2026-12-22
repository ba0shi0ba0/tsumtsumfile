import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from './game.js';

function canvas() {
  return {
    style: {}, getContext: () => ({ setTransform() {} }),
    getBoundingClientRect: () => ({ width: 414, height: 736 })
  };
}

test('blocked browser storage does not prevent Game construction or in-memory settings', (t) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  globalThis.window = { devicePixelRatio: 1, addEventListener() {}, location: { search: '' } };
  t.after(() => {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
  });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('SecurityError: storage access denied'); }
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const game = new Game(canvas(), { role: 'cpu', inputEnabled: false, managedLoop: true, renderQualityMode: 'light' });
  assert.equal(game.coins, 5000);
  assert.equal(game.advancedSettingsStorage, null);
  assert.equal(game.advancedSettings.chainTelemetryEnabled, false);
  game.setChainTelemetryEnabled(true);
  assert.equal(game.advancedSettings.chainTelemetryEnabled, true);
});

test('menu reset cleans active skill sessions, presentation locks and board modifiers', (t) => {
  const originalWindow = globalThis.window;
  globalThis.window = { devicePixelRatio: 1, addEventListener() {}, location: { search: '' } };
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  const game = new Game(canvas(), { role: 'cpu', inputEnabled: false, persistenceEnabled: false, managedLoop: true, renderQualityMode: 'light' });
  game.selectTsum('perfumeAlice', 6);
  game.startGame();
  game.skillVisualsEnabled = false;
  game.skillRuntime.activateNow('perfumeAlice', 6);
  assert.equal(game.skillRuntime.sessions.length, 1);
  const oldNode = game.tsums[0];
  game.boardState.setScaleModifier({ sessionId: 'reset-fixture', nodeIds: [oldNode.id], scale: 2, radiusScale: 2 });
  game.skillRuntime.timingPauses.push({ remainingMs: 1000 });
  game.inputRouter.pendingBubbleGesture = { pointerId: 1 };
  game.paused = game.timeUp = true;
  game.resetGame();
  assert.equal(game.state, 'title');
  assert.equal(game.skillRuntime.sessions.length, 0);
  assert.equal(game.skillRuntime.timingPauses.length, 0);
  assert.equal(game.inputRouter.pendingBubbleGesture, null);
  assert.equal(game.paused, false);
  assert.equal(game.timeUp, false);
  assert.equal(game.getBodyRadius(oldNode), oldNode.radius);
});

test('Game.destroy removes window, canvas and document event listeners idempotently', (t) => {
  const windowListeners = new Map();
  const canvasListeners = new Map();
  const documentListeners = new Map();
  const track = (map) => ({
    addEventListener(type, fn) {
      if (!map.has(type)) map.set(type, new Set());
      map.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      map.get(type)?.delete(fn);
    }
  });
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  globalThis.window = { devicePixelRatio: 1, location: { search: '' }, ...track(windowListeners) };
  globalThis.document = { documentElement: { dataset: {} }, ...track(documentListeners) };
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  });

  const targetCanvas = { ...canvas(), ...track(canvasListeners) };
  const game = new Game(targetCanvas, {
    role: 'player',
    inputEnabled: true,
    persistenceEnabled: false,
    managedLoop: true,
    renderQualityMode: 'light'
  });

  assert.equal(windowListeners.get('resize')?.size, 1);
  assert.equal(canvasListeners.get('pointerdown')?.size, 1);
  assert.equal(canvasListeners.get('pointermove')?.size, 1);
  assert.equal(canvasListeners.get('pointerup')?.size, 1);
  assert.equal(canvasListeners.get('pointercancel')?.size, 1);
  assert.equal(documentListeners.get('keydown')?.size, 1);

  game.destroy();
  game.destroy();

  assert.equal(windowListeners.get('resize')?.size, 0);
  assert.equal(canvasListeners.get('pointerdown')?.size, 0);
  assert.equal(canvasListeners.get('pointermove')?.size, 0);
  assert.equal(canvasListeners.get('pointerup')?.size, 0);
  assert.equal(canvasListeners.get('pointercancel')?.size, 0);
  assert.equal(documentListeners.get('keydown')?.size, 0);
});

test('UIRenderer caches static gradients per canvas context', async () => {
  const { UIRenderer } = await import('./ui.js');
  const renderer = new UIRenderer({
    getRenderQualityProfile: () => ({ drawTextures: false, drawArtwork: false })
  });
  let created = 0;
  const makeCtx = () => ({
    createLinearGradient() {
      created += 1;
      return { id: created, addColorStop() {} };
    }
  });
  const ctxA = makeCtx();
  const ctxB = makeCtx();

  const first = renderer.getCachedGradient(ctxA, 'fieldFill', (ctx) => ctx.createLinearGradient(0, 0, 0, 100));
  const second = renderer.getCachedGradient(ctxA, 'fieldFill', (ctx) => ctx.createLinearGradient(0, 0, 0, 100));
  const otherCtx = renderer.getCachedGradient(ctxB, 'fieldFill', (ctx) => ctx.createLinearGradient(0, 0, 0, 100));

  assert.strictEqual(first, second);
  assert.notStrictEqual(first, otherCtx);
  assert.equal(created, 2);
});

test('getCoinsPerMinute tracks elapsed play time since startGame and pauses cleanly', (t) => {
  const originalWindow = globalThis.window;
  globalThis.window = { devicePixelRatio: 1, addEventListener() {}, location: { search: '' } };
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  const game = new Game(canvas(), {
    role: 'player',
    inputEnabled: false,
    persistenceEnabled: false,
    managedLoop: true,
    renderQualityMode: 'light'
  });
  game.startGame();
  assert.equal(game.runElapsedSec, 0);
  assert.equal(game.getCoinsPerMinute(), 0);

  game.displayedCoinBonus = 300;
  game.update(15);
  assert.ok(Math.abs(game.runElapsedSec - 15) < 1e-6);
  assert.equal(game.getCoinsPerMinute(), 1200);

  game.paused = true;
  game.update(10);
  assert.ok(Math.abs(game.runElapsedSec - 15) < 1e-6);
  assert.equal(game.getCoinsPerMinute(), 1200);

  game.paused = false;
  game.startGame();
  assert.equal(game.runElapsedSec, 0);
  assert.equal(game.getCoinsPerMinute(), 0);
});
