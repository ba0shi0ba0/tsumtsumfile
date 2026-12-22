import test from 'node:test';
import assert from 'node:assert/strict';
import { GameAudio, getChainLinkFrequency } from './audio/gameAudio.js';
import { GameFeelController, resolveResultGrade } from './gameFeel.js';

function createMockAudioContext() {
  const events = [];
  const createNode = (kind) => ({
    kind,
    type: 'sine',
    frequency: {
      value: 0,
      setValueAtTime(v, t) { events.push({ kind, op: 'freqSet', v, t }); },
      exponentialRampToValueAtTime(v, t) { events.push({ kind, op: 'freqRamp', v, t }); }
    },
    gain: {
      value: 0,
      setValueAtTime(v, t) { events.push({ kind, op: 'gainSet', v, t }); },
      linearRampToValueAtTime(v, t) { events.push({ kind, op: 'gainLin', v, t }); },
      exponentialRampToValueAtTime(v, t) { events.push({ kind, op: 'gainExp', v, t }); }
    },
    threshold: { value: 0 },
    knee: { value: 0 },
    ratio: { value: 1 },
    attack: { value: 0 },
    release: { value: 0 },
    connect() {},
    disconnect() {},
    start(t) { events.push({ kind, op: 'start', t }); },
    stop(t) { events.push({ kind, op: 'stop', t }); }
  });
  return {
    events,
    state: 'running',
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    createOscillator: () => createNode('osc'),
    createGain: () => createNode('gain'),
    createDynamicsCompressor: () => createNode('comp'),
    createBiquadFilter: () => createNode('filter'),
    createBuffer: (_ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => createNode('buf'),
    resume: async () => {},
    close: async () => {}
  };
}

test('chain link frequency ascends monotonically along the pentatonic scale and clamps safely', () => {
  const f1 = getChainLinkFrequency(1);
  const f4 = getChainLinkFrequency(4);
  const f7 = getChainLinkFrequency(7);
  const f99 = getChainLinkFrequency(99);
  assert.ok(f1 < f4 && f4 < f7 && f7 <= f99);
  assert.equal(getChainLinkFrequency(0), f1);
});

test('GameAudio stays silent for CPU, paused, or muted state and plays cues for active player', () => {
  const game = { role: 'player', paused: false, aiLearningMode: false };
  const audio = new GameAudio(game);
  const ctx = createMockAudioContext();
  audio.context = ctx;
  audio.output = ctx.destination;
  audio.setMuted(false);

  audio.playChainLink(7, { bombReady: true });
  assert.ok(ctx.events.some((e) => e.kind === 'osc' && e.op === 'start'));

  const beforeMuted = ctx.events.length;
  audio.setMuted(true);
  audio.playBomb('coin', 2);
  assert.equal(ctx.events.length, beforeMuted);

  audio.setMuted(false);
  game.role = 'cpu';
  audio.playFeverStart();
  assert.equal(ctx.events.length, beforeMuted);

  game.role = 'player';
  audio.playCountdownTick(5);
  const after5 = ctx.events.length;
  assert.ok(after5 > beforeMuted);
  // Same second should not re-trigger
  audio.playCountdownTick(4.8);
  assert.equal(ctx.events.length, after5);
  audio.playCountdownTick(4);
  assert.ok(ctx.events.length > after5);

  audio.destroy();
  assert.equal(audio.context, null);
});

test('GameFeelController emits bomb-cancel with rings, particles, edge glow, and onEvent hook', () => {
  const received = [];
  const feel = new GameFeelController({
    enabled: true,
    onEvent: (type, payload) => received.push({ type, payload })
  });
  const ok = feel.emit('bomb-cancel', { x: 200, y: 360, count: 9 });
  assert.equal(ok, true);
  assert.ok(feel.rings.length >= 2);
  assert.ok(feel.particles.length >= 1);
  assert.ok(feel.edgeGlow.life > 0);
  assert.equal(received.length, 1);
  assert.equal(received[0].type, 'bomb-cancel');
});

test('resolveResultGrade maps score tiers cleanly and GameFeelController tracks skillCutIn', () => {
  assert.equal(resolveResultGrade(12000000), 'S+');
  assert.equal(resolveResultGrade(5000000), 'S');
  assert.equal(resolveResultGrade(2100000), 'A');
  assert.equal(resolveResultGrade(800000), 'B');
  assert.equal(resolveResultGrade(120000), 'C');

  const feel = new GameFeelController({ enabled: true });
  feel.emit('skill-activate', { label: 'ガストン', color: '#ff8866' });
  assert.equal(feel.skillCutIn.label, 'ガストン');
  assert.equal(feel.skillCutIn.color, '#ff8866');
  assert.ok(feel.skillCutIn.life > 0.5);
  feel.update(0.7);
  assert.equal(feel.skillCutIn.life, 0);
});

test('GameAudio adds sparkle notes on NEW RECORD fanfare and skips storage when persistenceEnabled is false', () => {
  let storageCalls = 0;
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem() { storageCalls += 1; return null; },
    setItem() { storageCalls += 1; }
  };
  try {
    const game = { role: 'player', paused: false, aiLearningMode: false, persistenceEnabled: false };
    const audio = new GameAudio(game);
    const ctx = createMockAudioContext();
    audio.context = ctx;
    audio.output = ctx.destination;
    audio.setMuted(false);
    assert.equal(storageCalls, 0);

    audio.playResultFanfare({ isNewRecord: false });
    const normalStarts = ctx.events.filter((e) => e.kind === 'osc' && e.op === 'start').length;
    ctx.events.length = 0;
    audio.playResultFanfare({ isNewRecord: true });
    const recordStarts = ctx.events.filter((e) => e.kind === 'osc' && e.op === 'start').length;
    assert.ok(recordStarts > normalStarts);
    audio.destroy();
  } finally {
    globalThis.localStorage = prevStorage;
  }
});
