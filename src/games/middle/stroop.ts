import { GameLaunchConfig, GameModule, TrialRecord } from '../../engine/types';
import { SeededRng } from '../../worker/prng';
import { audioGateway } from '../../ui/audio/unlock';
import { VisualTimer } from '../../ui/components/VisualTimer';
import { createTutorialOverlay } from '../../ui/components/TutorialOverlay';
import { computeSessionMetrics } from '../../telemetry/asiCalculator';

export interface StroopColorItem {
  id: string;
  label: string;
  hex: string;
  bgTint: string;
  symbol: 'circle' | 'square' | 'triangle' | 'diamond' | 'pentagon';
}

// High-contrast, colorblind-conscious palette paired with crisp inline SVG shapes (no rare Unicode glyphs)
export const STROOP_COLORS: readonly StroopColorItem[] = [
  { id: 'red', label: '紅', hex: '#B91C1C', bgTint: '#FEE2E2', symbol: 'circle' },
  { id: 'blue', label: '藍', hex: '#005A8D', bgTint: '#E0F2FE', symbol: 'square' },
  { id: 'green', label: '綠', hex: '#047857', bgTint: '#DCFCE7', symbol: 'triangle' },
  { id: 'yellow', label: '黃', hex: '#92400E', bgTint: '#FEF3C7', symbol: 'diamond' },
  { id: 'purple', label: '紫', hex: '#6D28D9', bgTint: '#EDE9FE', symbol: 'pentagon' },
] as const;

export function renderStroopSymbolSvg(symbol: StroopColorItem['symbol']): string {
  let body = '';
  switch (symbol) {
    case 'circle':
      body = '<circle cx="12" cy="12" r="9" />';
      break;
    case 'square':
      body = '<rect x="3.5" y="3.5" width="17" height="17" rx="2" />';
      break;
    case 'triangle':
      body = '<polygon points="12,3 22,20.5 2,20.5" />';
      break;
    case 'diamond':
      body = '<polygon points="12,2 22,12 12,22 2,12" />';
      break;
    case 'pentagon':
      body = '<polygon points="12,2.5 21.5,9.4 17.9,20.5 6.1,20.5 2.5,9.4" />';
      break;
  }
  return `<svg class="stroop-shape-svg" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">${body}</svg>`;
}

export interface StroopTrialMeta {
  congruent: boolean;
  correct: boolean;
  rtMs: number;
}

export interface StroopStats {
  congruentCount: number;
  incongruentCount: number;
  congruentAcc: number;
  incongruentAcc: number;
  congruentMeanRtMs: number;
  incongruentMeanRtMs: number;
  interferenceDiffMs: number;
}

/**
 * Computes congruent vs incongruent accuracy and interference RT difference (incongruent - congruent).
 */
export function computeStroopStats(items: readonly StroopTrialMeta[]): StroopStats {
  const cong = items.filter((i) => i.congruent);
  const incong = items.filter((i) => !i.congruent);

  const calcAcc = (arr: readonly StroopTrialMeta[]) =>
    arr.length > 0 ? arr.filter((i) => i.correct).length / arr.length : 0;

  const calcMeanRt = (arr: readonly StroopTrialMeta[]) => {
    const valid = arr.filter((i) => i.correct && i.rtMs > 0);
    if (valid.length === 0) return 0;
    return Math.round(valid.reduce((sum, i) => sum + i.rtMs, 0) / valid.length);
  };

  const congruentMeanRtMs = calcMeanRt(cong);
  const incongruentMeanRtMs = calcMeanRt(incong);

  return {
    congruentCount: cong.length,
    incongruentCount: incong.length,
    congruentAcc: Math.round(calcAcc(cong) * 1000) / 1000,
    incongruentAcc: Math.round(calcAcc(incong) * 1000) / 1000,
    congruentMeanRtMs,
    incongruentMeanRtMs,
    interferenceDiffMs:
      congruentMeanRtMs > 0 && incongruentMeanRtMs > 0
        ? incongruentMeanRtMs - congruentMeanRtMs
        : 0,
  };
}

type StroopLevel = 1 | 2 | 3;
type StroopRule = 'ink' | 'word';
type NonTextPair = 'dayNight' | 'size';

const TOTAL_TRIALS = 18;
const RULE_SWITCH_EVERY = 6;

export const stroopGame: GameModule = {
  id: 'stroop',
  title: '色字變色龍（Stroop 干擾）',
  subtitle: '低階日夜／大小反向配對、中階 4 色雙重編碼、高階 5 色規則切換（依字色／依字義）',
  ageTier: 'middle',
  ageLabel: '中年級 8–10 歲・專注練習',
  evidenceBadge: '經典認知範式（Stroop 衝突監控與認知彈性）',
  primaryAxis: 'impulseInhibition',

  mount(container: HTMLElement, config: GameLaunchConfig): () => void {
    const rng = new SeededRng(config.seed);
    let level: StroopLevel = config.level >= 3 ? 3 : config.level === 2 ? 2 : 1;
    let nonTextMode: NonTextPair = 'dayNight';

    let currentIdx = 0;
    let rule: StroopRule = 'ink';
    let disposed = false;
    let awaiting = false;
    let timerId: number | null = null;
    let trialStartMs = 0;
    let expectedIndex = 0;
    let isCongruent = true;

    let trials: TrialRecord[] = [];
    let metaTrials: StroopTrialMeta[] = [];

    container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'game-stage';

    const levelRow = document.createElement('div');
    levelRow.className = 'quick-level-bar';
    levelRow.setAttribute('aria-label', '難度快速切換');

    const header = document.createElement('div');
    header.className = 'stage-header';

    const visualTimer = new VisualTimer('挑戰進度');

    const ruleBanner = document.createElement('div');
    ruleBanner.className = 'stroop-rule-banner';

    const stimHost = document.createElement('div');
    stimHost.className = 'stroop-stimulus-box';

    const choicesHost = document.createElement('div');
    choicesHost.className = 'stroop-choices';

    const statusLine = document.createElement('div');
    statusLine.className = 'stage-status';

    wrapper.appendChild(levelRow);
    wrapper.appendChild(header);
    wrapper.appendChild(visualTimer.element);
    wrapper.appendChild(ruleBanner);
    wrapper.appendChild(stimHost);
    wrapper.appendChild(choicesHost);
    wrapper.appendChild(statusLine);
    container.appendChild(wrapper);

    function renderLevelBar(): void {
      const levels: { lv: StroopLevel; label: string }[] = [
        { lv: 1, label: '低（日夜／大小）' },
        { lv: 2, label: '中（4 色字）' },
        { lv: 3, label: '高（5 色切換）' },
      ];
      const extraToggle =
        level === 1
          ? `<button type="button" class="btn btn-outline quick-lv-btn" id="stroop-nontext-toggle">
              ${nonTextMode === 'dayNight' ? '☀🌙 目前：日夜反向' : '⚪⚫ 目前：大小反向'}
            </button>`
          : '';
      levelRow.innerHTML =
        levels
          .map(
            (l) => `
          <button type="button" class="btn ${level === l.lv ? 'btn-primary' : 'btn-outline'} quick-lv-btn" data-lv="${l.lv}" aria-pressed="${level === l.lv}">
            ${l.label}
          </button>`,
          )
          .join('') + extraToggle;

      levelRow.querySelectorAll<HTMLButtonElement>('[data-lv]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = Number(btn.dataset.lv) as StroopLevel;
          if (next === level) return;
          level = next;
          restartSession();
        });
      });

      levelRow.querySelector('#stroop-nontext-toggle')?.addEventListener('click', () => {
        nonTextMode = nonTextMode === 'dayNight' ? 'size' : 'dayNight';
        restartSession();
      });
    }

    function restartSession(): void {
      if (timerId !== null) window.clearTimeout(timerId);
      wrapper.querySelector('.tutorial-overlay')?.remove();
      currentIdx = 0;
      rule = 'ink';
      trials = [];
      metaTrials = [];
      renderLevelBar();
      nextTrial();
    }

    function finishSession(): void {
      if (disposed) return;
      visualTimer.setProgress(1);
      audioGateway.playTone('complete');
      const metrics = computeSessionMetrics(trials);
      const stats = computeStroopStats(metaTrials);
      const incongPct = Math.round(stats.incongruentAcc * 100);
      const congText =
        stats.congruentCount > 0 ? `${Math.round(stats.congruentAcc * 100)}%` : '—';
      const diffText =
        stats.interferenceDiffMs !== 0 ? `${stats.interferenceDiffMs > 0 ? '+' : ''}${stats.interferenceDiffMs} ms` : '—';

      config.onSessionComplete({
        gameId: 'stroop',
        ageTier: 'middle',
        seed: config.seed,
        level,
        metrics,
        axisScores: {
          attentionStability: metrics.asi,
          impulseInhibition: Math.round(metrics.accuracy * 100),
        },
        extraMetrics: [
          { label: '一致題正確率', value: congText },
          { label: '不一致題正確率', value: `${incongPct}%` },
          { label: '干擾反應時間差', value: diffText },
        ],
        pbSummary: {
          metricKey: `stroop_incong_acc_lv${level}`,
          label: `Stroop Lv.${level} 不一致正確率`,
          value: incongPct,
          unit: '%',
          better: 'higher',
        },
      });
    }

    function handleAnswer(choiceIdx: number): void {
      if (disposed || !awaiting) return;
      awaiting = false;
      audioGateway.unlock();
      const rtMs = Math.round(performance.now() - trialStartMs);
      const correct = choiceIdx === expectedIndex;

      metaTrials.push({ congruent: isCongruent, correct, rtMs });
      if (correct) {
        audioGateway.playPentatonic(currentIdx);
        trials.push({ isTarget: true, correct: true, rtMs, errorType: 'none' });
        statusLine.textContent = '判斷準確，節奏很穩！';
      } else {
        // Gentle non-punitive feedback
        audioGateway.playTone('gentle');
        trials.push({ isTarget: true, correct: false, rtMs, errorType: 'rule' });
        statusLine.textContent =
          level === 1
            ? '記得要點「相反的」喔，慢慢看沒關係'
            : rule === 'ink'
              ? '看「字體顏色」不是字義喔，下一題再試試'
              : '這一小局是看「字的意思」，慢慢來';
      }

      currentIdx += 1;
      timerId = window.setTimeout(nextTrial, 340);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (!awaiting || disposed) return;
      const maxChoices = level === 1 ? 2 : level === 2 ? 4 : 5;
      const num = Number(e.key);
      if (Number.isInteger(num) && num >= 1 && num <= maxChoices) {
        e.preventDefault();
        handleAnswer(num - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    function nextTrial(): void {
      if (disposed) return;
      if (currentIdx >= TOTAL_TRIALS) {
        finishSession();
        return;
      }

      visualTimer.setProgress(currentIdx / TOTAL_TRIALS);
      header.innerHTML = `
        <div class="stage-meta">
          <span class="badge">Lv.${level} 模式</span>
          <span class="badge">第 ${currentIdx + 1} / ${TOTAL_TRIALS} 題</span>
        </div>
      `;

      if (level === 1) {
        const showFirst = rng.next() < 0.5;
        isCongruent = false; // Day/Night & Big/Small are always opposite-rule inhibition tasks
        expectedIndex = showFirst ? 1 : 0;

        if (nonTextMode === 'dayNight') {
          ruleBanner.innerHTML = '<span class="rule-pill rule-color">反向規則：看到 ☀ 點「月亮」，看到 🌙 點「太陽」</span>';
          stimHost.innerHTML = `<span class="stroop-nontext-icon" aria-label="${showFirst ? '太陽' : '月亮'}">${showFirst ? '☀' : '🌙'}</span>`;
          choicesHost.innerHTML = `
            <button type="button" class="btn btn-outline stroop-choice-btn" data-choice="0">
              <span class="stroop-choice-sym">☀</span><span>太陽 (1)</span>
            </button>
            <button type="button" class="btn btn-outline stroop-choice-btn" data-choice="1">
              <span class="stroop-choice-sym">🌙</span><span>月亮 (2)</span>
            </button>
          `;
        } else {
          ruleBanner.innerHTML = '<span class="rule-pill rule-shape">反向規則：看到「大」點「小」，看到「小」點「大」</span>';
          stimHost.innerHTML = showFirst
            ? '<span class="stroop-size-big" aria-label="大圓形">●</span>'
            : '<span class="stroop-size-small" aria-label="小圓形">●</span>';
          choicesHost.innerHTML = `
            <button type="button" class="btn btn-outline stroop-choice-btn" data-choice="0">
              <span class="stroop-choice-sym">大</span><span>大圓形 (1)</span>
            </button>
            <button type="button" class="btn btn-outline stroop-choice-btn" data-choice="1">
              <span class="stroop-choice-sym">小</span><span>小圓形 (2)</span>
            </button>
          `;
        }
      } else {
        const palette = level === 2 ? STROOP_COLORS.slice(0, 4) : STROOP_COLORS;
        if (level === 3 && currentIdx > 0 && currentIdx % RULE_SWITCH_EVERY === 0) {
          rule = rule === 'ink' ? 'word' : 'ink';
        } else if (level === 2) {
          rule = 'ink';
        }

        const wordIdx = rng.int(0, palette.length - 1);
        const makeCongruent = rng.next() < 0.35;
        let inkIdx = wordIdx;
        if (!makeCongruent) {
          inkIdx = (wordIdx + rng.int(1, palette.length - 1)) % palette.length;
        }
        isCongruent = wordIdx === inkIdx;
        expectedIndex = rule === 'ink' ? inkIdx : wordIdx;

        const wordItem = palette[wordIdx];
        const inkItem = palette[inkIdx];

        ruleBanner.innerHTML =
          rule === 'ink'
            ? `<span class="rule-pill rule-color">現在規則：依【字體顏色】作答</span>`
            : `<span class="rule-pill rule-shape">現在規則：依【文字意思】作答</span>`;

        // Provide dual-coded inline SVG shape cue for ink color accessibility
        stimHost.innerHTML = `
          <div class="stroop-word-card" style="background:${inkItem.bgTint};border-color:${inkItem.hex};">
            <span class="stroop-word" style="color:${inkItem.hex};">${wordItem.label}</span>
            <span class="stroop-word-shape" style="color:${inkItem.hex};" aria-hidden="true">${renderStroopSymbolSvg(inkItem.symbol)}</span>
          </div>
        `;

        choicesHost.innerHTML = palette
          .map(
            (c, idx) => `
          <button type="button" class="btn btn-outline stroop-choice-btn" data-choice="${idx}"
            style="border-color:${c.hex};background:${c.bgTint};color:${c.hex};">
            <span class="stroop-choice-sym" aria-hidden="true">${renderStroopSymbolSvg(c.symbol)}</span>
            <span>${c.label} (${idx + 1})</span>
          </button>`,
          )
          .join('');
      }

      choicesHost.querySelectorAll<HTMLButtonElement>('.stroop-choice-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          handleAnswer(Number(btn.dataset.choice));
        });
      });

      awaiting = true;
      trialStartMs = performance.now();
    }

    renderLevelBar();
    statusLine.textContent = '看清楚上方規則，點擊或按數字鍵 1–5 作答';

    if (config.showTutorial) {
      const svg = `
        <div style="display:flex;gap:12px;align-items:center;justify-content:center;font-size:1.3rem;font-weight:800;">
          <span style="color:#005A8D;background:#E0F2FE;padding:8px 14px;border-radius:12px;border:2px solid #005A8D;display:inline-flex;align-items:center;gap:6px;">紅 ${renderStroopSymbolSvg('square')}</span>
          <span>→</span>
          <span style="color:#005A8D;display:inline-flex;align-items:center;gap:4px;">選「${renderStroopSymbolSvg('square')} 藍」</span>
        </div>`;
      const overlay = createTutorialOverlay('依照規則提示「字體顏色」或「字義」（Lv.1 為反向配對）作答', svg, () => {
        audioGateway.unlock();
        nextTrial();
      });
      wrapper.appendChild(overlay);
    } else {
      nextTrial();
    }

    return () => {
      disposed = true;
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener('keydown', onKeyDown);
    };
  },
};
