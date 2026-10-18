export const TUNING = Object.freeze({
  foldMs: 500, impactMs: 320, overlap: 0.15,
  comboStep: 0.055, comboCap: 0.22,
  recycleThreshold: 25, recycleMs: 250, recycleCapMs: 1500,
  traceLinkRadiusScale: 3.2,
  lockedBoardAlpha: 0.48,
  // One activation clear follows normal bomb rules. Repeated folds must not
  // replace the entire board with bombs while crease input owns the field.
  foldCreatesBomb: false
});
export const tables = {
  cost: [18, 18, 18, 18, 18, 18],
  durationSec: [4, 4.4, 4.8, 5.2, 5.6, 6],
  coinCorrectionType: ['correction_-3', 'correction_-3', 'correction_-2', 'correction_-2', 'correction_-1', 'correction_-1'],
  chargeMultiplier: [1, 1, 1, 1, 1, 1],
  jackpotChance: [0.06, 0.07, 0.08, 0.09, 0.10, 0.12],
  jackpotMultiplier: [1.5, 1.7, 1.9, 2.1, 2.3, 2.5]
};
