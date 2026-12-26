import { describe, expect, it, vi } from 'vitest';
import {
  REST_DURATION_MS,
  REST_LOCK_SECONDS,
  STRETCH_HINT_SECONDS,
  advanceEyeRest,
  createInitialEyeRestState,
  getEyeRestStatus,
  resetEyeRestAfterBreak,
} from '../src/storage/eyeRest';
import { evaluatePersonalBest } from '../src/storage/personalBest';
import { clearAllLocalData } from '../src/storage/clearAll';
import { buildSchulteSequence, computeSchulteAdjustedTime } from '../src/games/junior/schulte';
import { computeGoNoGoBreakdown, getGoNoGoConfig } from '../src/games/junior/goNoGo';
import { STROOP_COLORS, computeStroopStats, renderStroopSymbolSvg } from '../src/games/middle/stroop';
import { evaluateAdaptiveN } from '../src/games/senior/nback';
import {
  importSessionsJson,
  sanitizeEngagement,
  sanitizePersonalBests,
  sanitizePrefs,
} from '../src/storage/jsonBackup';
import {
  TARGET_24_FRACTION_SETS,
  TARGET_24_INTEGER_SETS,
  TARGET_24_SETS,
  TARGET_24_TUTORIAL_EXAMPLE,
  evaluateArithmeticExpr,
  formatTarget24Display,
  hasAdjacentNumberTokens,
  pickTarget24Rounds,
} from '../src/games/senior/target24';
import { GateKind, evalLogicCircuit, pickInitialLogicState } from '../src/games/senior/logicGate';
import { CIPHER_PLAIN_WORDS } from '../src/games/senior/cipherBreak';
import { generateAdultGateChallenge } from '../src/ui/components/AdultGateModal';
import { VERIFIED_FUTOSHIKI, buildFutoshikiVRowHtml } from '../src/games/senior/futoshiki';
import { buildWordSearchBoard } from '../src/games/middle/wordSearch';

describe('Eye-Rest 3010 State Machine', () => {
  it('triggers stretch hint at 15 min, rest lock at 30 min, and resets after break or new day', () => {
    const day1 = '20261226';
    const baseNow = 1_700_000_000_000;
    let state = createInitialEyeRestState(day1);

    state = advanceEyeRest(state, STRETCH_HINT_SECONDS, baseNow, day1);
    let status = getEyeRestStatus(state, baseNow);
    expect(status.needsStretchHint).toBe(true);
    expect(status.isLocked).toBe(false);

    state = advanceEyeRest(state, REST_LOCK_SECONDS - STRETCH_HINT_SECONDS, baseNow + 1000, day1);
    status = getEyeRestStatus(state, baseNow + 1000);
    expect(status.isLocked).toBe(true);
    expect(status.remainingRestMs).toBe(REST_DURATION_MS);

    // After 10 min break passes, auto-resets
    const afterBreak = advanceEyeRest(state, 10, baseNow + 1000 + REST_DURATION_MS, day1);
    expect(afterBreak.activeSeconds).toBe(0);
    expect(afterBreak.lockedUntilMs).toBeNull();

    // New day auto-resets
    const nextDay = advanceEyeRest(state, 10, baseNow + 2000, '20261227');
    expect(nextDay.dateKey).toBe('20261227');
    expect(nextDay.activeSeconds).toBe(0);

    // Explicit reset helper
    expect(resetEyeRestAfterBreak(day1).activeSeconds).toBe(0);
  });
});

describe('Personal Best Comparison', () => {
  it('handles lower-is-better and higher-is-better comparisons accurately', () => {
    expect(evaluatePersonalBest(null, 20.5, 'lower')).toBe(true);
    expect(evaluatePersonalBest(20.5, 18.2, 'lower')).toBe(true);
    expect(evaluatePersonalBest(20.5, 22.0, 'lower')).toBe(false);

    expect(evaluatePersonalBest(null, 75, 'higher')).toBe(true);
    expect(evaluatePersonalBest(75, 90, 'higher')).toBe(true);
    expect(evaluatePersonalBest(90, 85, 'higher')).toBe(false);
    expect(evaluatePersonalBest(90, Number.NaN, 'higher')).toBe(false);
  });
});

describe('clearAllLocalData', () => {
  it('removes all kid_logic_lab_* localStorage keys while preserving unrelated keys', async () => {
    const store = new Map<string, string>([
      ['kid_logic_lab_prefs_v1', '{}'],
      ['kid_logic_lab_engagement_v1', '{}'],
      ['kid_logic_lab_eye_rest_v1', '{}'],
      ['kid_logic_lab_pb_v1', '{}'],
      ['other_app_key', 'keep'],
    ]);

    const mockStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => store.get(k) ?? null,
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    vi.stubGlobal('localStorage', mockStorage);
    try {
      await clearAllLocalData();
      expect(store.has('kid_logic_lab_prefs_v1')).toBe(false);
      expect(store.has('kid_logic_lab_engagement_v1')).toBe(false);
      expect(store.has('kid_logic_lab_eye_rest_v1')).toBe(false);
      expect(store.has('kid_logic_lab_pb_v1')).toBe(false);
      expect(store.get('other_app_key')).toBe('keep');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Upgraded Core Cognitive Paradigms (Blueprint 2.1)', () => {
  it('computes Schulte adjusted score (+2s per error) and builds all 4 modes', () => {
    expect(computeSchulteAdjustedTime(12.4, 0)).toBe(12.4);
    expect(computeSchulteAdjustedTime(12.4, 3)).toBe(18.4);
    expect(computeSchulteAdjustedTime(-2, -1)).toBe(0);

    expect(buildSchulteSequence('number', 9).map((i) => i.label)).toEqual([
      '1', '2', '3', '4', '5', '6', '7', '8', '9',
    ]);
    expect(buildSchulteSequence('bopomofo', 4).map((i) => i.label)).toEqual(['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ']);
    expect(buildSchulteSequence('alpha', 4).map((i) => i.label)).toEqual(['A', 'B', 'C', 'D']);
    expect(buildSchulteSequence('dual', 4)).toEqual([
      { label: '1', order: 0, group: 'A' },
      { label: '1', order: 1, group: 'B' },
      { label: '2', order: 2, group: 'A' },
      { label: '2', order: 3, group: 'B' },
    ]);
  });

  it('matches Go/No-Go age-tiered ratios/windows and computes ACC, inhibition, and mean RT', () => {
    const lv1 = getGoNoGoConfig(1);
    expect(lv1.noGoRatio).toBe(0.2);
    expect(lv1.minStayMs).toBe(1500);
    expect(lv1.maxStayMs).toBe(2000);
    expect(lv1.reverseEvery).toBeNull();

    const lv2 = getGoNoGoConfig(2);
    expect(lv2.noGoRatio).toBe(0.25);
    expect(lv2.minStayMs).toBe(1000);
    expect(lv2.maxStayMs).toBe(1400);

    const lv3 = getGoNoGoConfig(3);
    expect(lv3.noGoRatio).toBe(0.3);
    expect(lv3.minStayMs).toBe(800);
    expect(lv3.maxStayMs).toBe(1100);
    expect(lv3.reverseEvery).toBe(10);

    const breakdown = computeGoNoGoBreakdown([
      { isTarget: true, correct: true, rtMs: 500, errorType: 'none' },
      { isTarget: true, correct: true, rtMs: 700, errorType: 'none' },
      { isTarget: true, correct: false, rtMs: null, errorType: 'omission' },
      { isTarget: false, correct: true, rtMs: null, errorType: 'none' },
      { isTarget: false, correct: false, rtMs: 300, errorType: 'commission' },
    ]);
    expect(breakdown).toEqual({ hitAccPct: 67, inhibitionPct: 50, meanRtMs: 600 });
  });

  it('computes Stroop congruent vs incongruent accuracy and interference RT diff', () => {
    const stats = computeStroopStats([
      { congruent: true, correct: true, rtMs: 500 },
      { congruent: true, correct: true, rtMs: 600 },
      { congruent: false, correct: true, rtMs: 800 },
      { congruent: false, correct: false, rtMs: 900 },
    ]);
    expect(stats.congruentAcc).toBe(1);
    expect(stats.incongruentAcc).toBe(0.5);
    expect(stats.congruentMeanRtMs).toBe(550);
    expect(stats.incongruentMeanRtMs).toBe(800);
    expect(stats.interferenceDiffMs).toBe(250);

    // Lv.1 reverse-matching case: 0 congruent trials
    const lv1Stats = computeStroopStats([{ congruent: false, correct: true, rtMs: 700 }]);
    expect(lv1Stats.congruentCount).toBe(0);
    expect(lv1Stats.interferenceDiffMs).toBe(0);

    // Colorblind dual-coding invariant: all 5 colors have distinct hex and distinct symbols
    expect(new Set(STROOP_COLORS.map((c) => c.hex)).size).toBe(5);
    expect(new Set(STROOP_COLORS.map((c) => c.symbol)).size).toBe(5);
  });

  it('adapts N-back gently between 1-back and 2-back without dropping below 1', () => {
    expect(evaluateAdaptiveN(1, 0.85)).toBe(2);
    expect(evaluateAdaptiveN(1, 0.7)).toBe(1);
    expect(evaluateAdaptiveN(2, 0.5)).toBe(1);
    expect(evaluateAdaptiveN(2, 0.65)).toBe(2);
  });
});

describe('JSON Backup Strict Validation & Sanitization', () => {
  it('sanitizes prefs by merging defaults, clamping levels, and whitelisting enums', () => {
    const clean = sanitizePrefs({
      muted: true,
      ageTier: 'invalid' as never,
      themeSkin: 'unknown' as never,
      nickname: '  小小探險家1234567890  ',
      levels: {
        stroop: 99,
        schulte: -5,
        badGameId: 3,
      },
    });
    expect(clean).not.toBeNull();
    expect(clean!.muted).toBe(true);
    expect(clean!.ageTier).toBe('junior');
    expect(clean!.themeSkin).toBe('geometry');
    expect(clean!.nickname.length).toBeLessThanOrEqual(16);
    expect(clean!.levels.stroop).toBe(10);
    expect(clean!.levels.schulte).toBe(1);
    expect('badGameId' in clean!.levels).toBe(false);
  });

  it('sanitizes engagement and personalBests while rejecting invalid entries', () => {
    const eng = sanitizeEngagement({
      unlockedBadges: ['first_step', 'first_step', 123 as never, ''],
      dailyCompleted: {
        '20261226': ['stroop', 'fakeGame' as never],
        badDate: ['stroop'],
      },
      totalSessions: -3,
    });
    expect(eng).toEqual({
      unlockedBadges: ['first_step'],
      dailyCompleted: { '20261226': ['stroop'] },
      totalSessions: 0,
    });

    const pbs = sanitizePersonalBests({
      ok: {
        metricKey: 'schulte_adj_3x3_number',
        label: '舒爾特 3×3',
        value: 14.2,
        unit: ' 秒',
        better: 'lower',
        updatedAt: 1700000000000,
      },
      badValue: {
        metricKey: 'x',
        label: 'bad',
        value: Number.NaN,
        unit: '%',
        better: 'higher',
        updatedAt: 1700000000000,
      },
    });
    expect(Object.keys(pbs ?? {})).toEqual(['ok']);
  });

  it('skips malformed sessions during importSessionsJson', async () => {
    const json = JSON.stringify({
      schema: 'kid-logic-lab-backup-v1',
      exportedAt: 1700000000000,
      sessions: [
        { id: 'bad-id', timestamp: 1, gameId: 'nonExistent', ageTier: 'junior', seed: 1, level: 1, metrics: { asi: 80, accuracy: 1, cvRt: 0.1, meanRtMs: 400 }, axisScores: {} },
        { id: 'bad-nan', timestamp: 1, gameId: 'stroop', ageTier: 'middle', seed: 1, level: 1, metrics: { asi: null, accuracy: 1, cvRt: 0.1, meanRtMs: 400 }, axisScores: {} },
      ],
    });
    const imported = await importSessionsJson(json);
    expect(imported).toBe(0);
  });
});

describe('QA Regression Checks (2026-12-26)', () => {
  it('TARGET_24_TUTORIAL_EXAMPLE uses 4 numbers and evaluates to 24', () => {
    const normalized = TARGET_24_TUTORIAL_EXAMPLE.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
    const nums = normalized.match(/\d+/g)?.map(Number) ?? [];
    expect(nums).toHaveLength(4);
    expect(evaluateArithmeticExpr(normalized)).toBe(24);
  });

  it('pickInitialLogicState always returns a non-target starting state for non-constant circuits', () => {
    const gates: GateKind[] = ['AND', 'OR', 'XOR'];
    const allInputs: [0 | 1, 0 | 1, 0 | 1][] = [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 0],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ];
    for (const gate1 of gates) {
      for (const gate2 of gates) {
        for (const invertB of [false, true]) {
          for (const targetOutput of [0, 1] as const) {
            const spec = { gate1, gate2, invertB };
            const hasNonTarget = allInputs.some(
              ([x, y, z]) => evalLogicCircuit(x, y, z, spec) !== targetOutput,
            );
            const picked = pickInitialLogicState(spec, targetOutput);
            if (hasNonTarget) {
              expect(picked).not.toBeNull();
              expect(evalLogicCircuit(picked![0], picked![1], picked![2], spec)).not.toBe(targetOutput);
            } else {
              expect(picked).toBeNull();
            }
          }
        }
      }
    }
  });

  it('CIPHER_PLAIN_WORDS provides at least 4 distinct words per length for length-matched distractors', () => {
    const byLen = new Map<number, Set<string>>();
    for (const w of CIPHER_PLAIN_WORDS) {
      const set = byLen.get(w.length) ?? new Set<string>();
      set.add(w);
      byLen.set(w.length, set);
    }
    expect(byLen.size).toBeGreaterThanOrEqual(2);
    for (const [, words] of byLen) {
      expect(words.size).toBeGreaterThanOrEqual(4);
    }
  });

  it('generateAdultGateChallenge produces valid 12-19 × 6-9 multiplication prompts', () => {
    for (let i = 0; i < 30; i++) {
      const c = generateAdultGateChallenge();
      expect(c.a).toBeGreaterThanOrEqual(12);
      expect(c.a).toBeLessThanOrEqual(19);
      expect(c.b).toBeGreaterThanOrEqual(6);
      expect(c.b).toBeLessThanOrEqual(9);
      expect(c.answer).toBe(c.a * c.b);
    }
  });

  it('every card set in TARGET_24_SETS is mathematically solvable to exact 24', () => {
    type Frac = [number, number]; // numerator, denominator (den > 0)
    const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
    const norm = (n: number, d: number): Frac => {
      if (d < 0) return norm(-n, -d);
      const g = gcd(n, d);
      return [n / g, d / g];
    };
    const canMake24 = (vals: Frac[]): boolean => {
      if (vals.length === 1) {
        return vals[0][0] === 24 && vals[0][1] === 1;
      }
      for (let i = 0; i < vals.length; i++) {
        for (let j = i + 1; j < vals.length; j++) {
          const rest = vals.filter((_, idx) => idx !== i && idx !== j);
          const [a, b] = vals[i];
          const [c, d] = vals[j];
          const candidates: Frac[] = [
            norm(a * d + c * b, b * d),
            norm(a * d - c * b, b * d),
            norm(c * b - a * d, b * d),
            norm(a * c, b * d),
          ];
          if (c !== 0) candidates.push(norm(a * d, b * c));
          if (a !== 0) candidates.push(norm(c * b, d * a));
          if (candidates.some((res) => canMake24([...rest, res]))) return true;
        }
      }
      return false;
    };

    expect(evaluateArithmeticExpr('6/(1-3/4)')).toBe(24);
    for (const set of TARGET_24_SETS) {
      expect(set).toHaveLength(4);
      expect(canMake24(set.map((n) => [n, 1] as Frac))).toBe(true);
    }
  });

  it('Stroop renders crisp inline SVG shapes for all 5 dual-coding symbols', () => {
    for (const item of STROOP_COLORS) {
      const svg = renderStroopSymbolSvg(item.symbol);
      expect(svg).toContain('<svg');
      expect(svg).toContain('aria-hidden="true"');
    }
    expect(renderStroopSymbolSvg('pentagon')).toContain('<polygon');
  });

  it('target24 formats display operators and cleanly tiers integer vs fraction sets', () => {
    expect(formatTarget24Display('(5 - 1 / 5) * 5 + 4')).toBe('(5 − 1 ÷ 5) × 5 ＋ 4');
    expect(TARGET_24_INTEGER_SETS.length + TARGET_24_FRACTION_SETS.length).toBe(TARGET_24_SETS.length);
  });

  it('every puzzle in VERIFIED_FUTOSHIKI has exactly 1 unique solution matching solution', () => {
    for (const puzzle of VERIFIED_FUTOSHIKI) {
      const g = [...puzzle.given];
      const found: number[][] = [];
      const isOk = (idx: number, val: number): boolean => {
        const r = Math.floor(idx / 4);
        const c = idx % 4;
        for (let i = 0; i < 4; i++) {
          if (r * 4 + i !== idx && g[r * 4 + i] === val) return false;
          if (i * 4 + c !== idx && g[i * 4 + c] === val) return false;
        }
        for (const gt of puzzle.greaterThans) {
          if (gt.a === idx && g[gt.b] !== 0 && val <= g[gt.b]) return false;
          if (gt.b === idx && g[gt.a] !== 0 && g[gt.a] <= val) return false;
        }
        return true;
      };
      const dfs = (k: number): void => {
        if (found.length > 1) return;
        if (k === 16) {
          found.push([...g]);
          return;
        }
        if (g[k] !== 0) {
          dfs(k + 1);
          return;
        }
        for (let v = 1; v <= 4; v++) {
          if (isOk(k, v)) {
            g[k] = v;
            dfs(k + 1);
            g[k] = 0;
          }
        }
      };
      dfs(0);
      expect(found).toHaveLength(1);
      expect(found[0]).toEqual(puzzle.solution);
    }
  });

  it('buildWordSearchBoard preserves all target words intact across 100 seeds (5x5 and 4x4)', () => {
    for (const size of [5, 4]) {
      for (let seed = 1; seed <= 100; seed++) {
        const board = buildWordSearchBoard(seed, size);
        expect(board.targets).toHaveLength(3);
        for (const word of board.targets) {
          const coords = board.targetCoords.get(word);
          expect(coords).toBeDefined();
          expect(coords!.map((idx) => board.grid[idx]).join('')).toBe(word);
        }
      }
    }
  });

  it('hasAdjacentNumberTokens blocks consecutive number cards without an operator', () => {
    expect(hasAdjacentNumberTokens([{ text: '1', numIdx: 0 }, { text: '2', numIdx: 1 }])).toBe(true);
    expect(
      hasAdjacentNumberTokens([
        { text: '1', numIdx: 0 },
        { text: '+' },
        { text: '2', numIdx: 1 },
      ]),
    ).toBe(false);
    expect(
      hasAdjacentNumberTokens([
        { text: '1', numIdx: 0 },
        { text: '+' },
        { text: '(' },
        { text: '2', numIdx: 1 },
        { text: ')' },
      ]),
    ).toBe(false);
  });

  it('pickTarget24Rounds is deterministic per (seed, level) and guarantees a fraction puzzle on Lv.2', () => {
    const fracKeys = new Set(TARGET_24_FRACTION_SETS.map((s) => s.join(',')));
    const intKeys = new Set(TARGET_24_INTEGER_SETS.map((s) => s.join(',')));

    for (let seed = 1; seed <= 50; seed++) {
      const lv1 = pickTarget24Rounds(seed, 1, 3);
      expect(lv1).toHaveLength(3);
      expect(lv1.every((s) => intKeys.has(s.join(',')))).toBe(true);
      expect(pickTarget24Rounds(seed, 1, 3)).toEqual(lv1);

      const lv2 = pickTarget24Rounds(seed, 2, 3);
      expect(lv2).toHaveLength(3);
      expect(lv2.some((s) => fracKeys.has(s.join(',')))).toBe(true);
      expect(pickTarget24Rounds(seed, 2, 3)).toEqual(lv2);
    }
  });

  it('buildFutoshikiVRowHtml emits exactly 4 .futo-vsign and 3 .futo-gap elements without trailing gap', () => {
    const html = buildFutoshikiVRowHtml(['∨', '', '∧', '']);
    expect(html.match(/class="futo-vsign"/g)).toHaveLength(4);
    expect(html.match(/class="futo-gap"/g)).toHaveLength(3);
    expect(html.endsWith('<div class="futo-gap"></div>')).toBe(false);
  });
});
