import { GameLaunchConfig, GameModule, TrialRecord } from '../../engine/types';
import { SeededRng } from '../../worker/prng';
import { audioGateway } from '../../ui/audio/unlock';
import { VisualTimer } from '../../ui/components/VisualTimer';
import { createTutorialOverlay } from '../../ui/components/TutorialOverlay';
import { computeSessionMetrics } from '../../telemetry/asiCalculator';

export type SchulteMode = 'number' | 'dual' | 'bopomofo' | 'alpha';

const BOPOMOFO_SEQ = [
  'ㄅ', 'ㄆ', 'ㄇ', 'ㄈ', 'ㄉ', 'ㄊ', 'ㄋ', 'ㄌ', 'ㄍ', 'ㄎ',
  'ㄏ', 'ㄐ', 'ㄑ', 'ㄒ', 'ㄓ', 'ㄔ', 'ㄕ', 'ㄖ', 'ㄗ', 'ㄘ',
  'ㄙ', 'ㄧ', 'ㄨ', 'ㄩ', 'ㄚ',
] as const;

const ALPHA_SEQ = 'ABCDEFGHIJKLMNOPQRSTUVWXY'.split('');

export interface SchulteItem {
  label: string;
  order: number;
  group: 'A' | 'B'; // A: Orange (#E69F00), B: Blue (#0072B2)
}

/**
 * Pure penalty-adjusted Schulte score formula per blueprint section 2.1:
 * elapsedSec + errorCount * 2 seconds per mis-tap.
 */
export function computeSchulteAdjustedTime(elapsedSec: number, errorCount: number): number {
  const safeElapsed = Math.max(0, elapsedSec);
  const safeErrors = Math.max(0, Math.floor(errorCount));
  return Math.round((safeElapsed + safeErrors * 2) * 10) / 10;
}

export function buildSchulteSequence(mode: SchulteMode, total: number): SchulteItem[] {
  if (mode === 'dual') {
    const half = Math.ceil(total / 2);
    const items: SchulteItem[] = [];
    let order = 0;
    for (let i = 1; i <= half; i++) {
      items.push({ label: String(i), order: order++, group: 'A' });
      if (items.length < total) {
        items.push({ label: String(i), order: order++, group: 'B' });
      }
    }
    return items;
  }

  if (mode === 'bopomofo') {
    return Array.from({ length: total }, (_, i) => ({
      label: BOPOMOFO_SEQ[i % BOPOMOFO_SEQ.length],
      order: i,
      group: 'A',
    }));
  }

  if (mode === 'alpha') {
    return Array.from({ length: total }, (_, i) => ({
      label: ALPHA_SEQ[i % ALPHA_SEQ.length],
      order: i,
      group: 'A',
    }));
  }

  return Array.from({ length: total }, (_, i) => ({
    label: String(i + 1),
    order: i,
    group: 'A',
  }));
}

export const schulteGame: GameModule = {
  id: 'schulte',
  title: '舒爾特視覺尋序',
  subtitle: '支援數字、雙色交替、注音與英文字母；同步記錄總耗時、誤觸與調整後成績（+2 秒／次）',
  ageTier: 'junior',
  ageLabel: '低年級 6–8 歲',
  evidenceBadge: '經典視覺掃描範式（周邊視覺與定位速度）',
  primaryAxis: 'attentionStability',

  mount(container: HTMLElement, config: GameLaunchConfig): () => void {
    const rng = new SeededRng(config.seed);
    let level: 1 | 2 | 3 = config.level >= 3 ? 3 : config.level === 2 ? 2 : 1; // 1: 3x3, 2: 4x4, 3: 5x5
    let mode: SchulteMode = level === 1 ? 'number' : level === 2 ? 'bopomofo' : 'dual';

    let sequence: SchulteItem[] = [];
    let shuffled: SchulteItem[] = [];
    let nextIdx = 0;
    let errorCount = 0;
    let sessionStartMs = performance.now();
    let lastTapMs = performance.now();
    let trials: TrialRecord[] = [];
    let disposed = false;

    const getDim = () => (level === 1 ? 3 : level === 2 ? 4 : 5);

    function buildBoard(): void {
      const total = getDim() * getDim();
      sequence = buildSchulteSequence(mode, total);
      shuffled = rng.shuffle([...sequence]);
      nextIdx = 0;
      errorCount = 0;
      trials = [];
      sessionStartMs = performance.now();
      lastTapMs = sessionStartMs;
    }

    container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'game-stage';

    const levelRow = document.createElement('div');
    levelRow.className = 'quick-level-bar';
    levelRow.setAttribute('aria-label', '難度快速切換');

    const modeRow = document.createElement('div');
    modeRow.className = 'mode-row';
    modeRow.setAttribute('aria-label', '符號模式切換');

    const header = document.createElement('div');
    header.className = 'stage-header';
    const visualTimer = new VisualTimer('尋序進度');
    const gridHost = document.createElement('div');
    const statusLine = document.createElement('div');
    statusLine.className = 'stage-status';

    wrapper.appendChild(levelRow);
    wrapper.appendChild(header);
    wrapper.appendChild(visualTimer.element);
    wrapper.appendChild(gridHost);
    wrapper.appendChild(modeRow);
    wrapper.appendChild(statusLine);
    container.appendChild(wrapper);

    function formatTarget(item: SchulteItem | undefined): string {
      if (!item) return '完成';
      if (mode === 'dual') {
        return `${item.group === 'A' ? '橘' : '藍'} ${item.label}`;
      }
      return item.label;
    }

    function renderLevelAndModeBars(): void {
      const levels: { lv: 1 | 2 | 3; label: string }[] = [
        { lv: 1, label: '低（3×3）' },
        { lv: 2, label: '中（4×4 分區）' },
        { lv: 3, label: '高（5×5）' },
      ];
      levelRow.innerHTML = levels
        .map(
          (l) => `
          <button type="button" class="btn ${level === l.lv ? 'btn-primary' : 'btn-outline'} quick-lv-btn" data-lv="${l.lv}" aria-pressed="${level === l.lv}">
            ${l.label}
          </button>`,
        )
        .join('');

      levelRow.querySelectorAll<HTMLButtonElement>('[data-lv]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = Number(btn.dataset.lv) as 1 | 2 | 3;
          if (next === level) return;
          wrapper.querySelector('.tutorial-overlay')?.remove();
          level = next;
          buildBoard();
          renderLevelAndModeBars();
          render();
          statusLine.textContent = `請依序點選全部 ${getDim() * getDim()} 格（誤觸將加計 2 秒）`;
        });
      });

      const modes: { id: SchulteMode; label: string }[] = [
        { id: 'number', label: '🔢 數字' },
        { id: 'dual', label: '🎨 雙色交替' },
        { id: 'bopomofo', label: 'ㄅ 注音' },
        { id: 'alpha', label: '🔤 英文' },
      ];
      modeRow.innerHTML = modes
        .map(
          (m) => `
          <button type="button" class="btn ${mode === m.id ? 'btn-primary' : 'btn-outline'} quick-lv-btn" data-mode="${m.id}" aria-pressed="${mode === m.id}">
            ${m.label}
          </button>`,
        )
        .join('');

      modeRow.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextMode = btn.dataset.mode as SchulteMode;
          if (nextMode === mode) return;
          wrapper.querySelector('.tutorial-overlay')?.remove();
          mode = nextMode;
          buildBoard();
          renderLevelAndModeBars();
          render();
          statusLine.textContent = `請依序點選全部 ${getDim() * getDim()} 格（誤觸將加計 2 秒）`;
        });
      });
    }

    function render(): void {
      if (disposed) return;
      const dim = getDim();
      const total = dim * dim;
      const target = sequence[nextIdx];
      const targetLabel = formatTarget(target);

      header.innerHTML = `
        <div class="stage-meta">
          <span class="badge">${dim}×${dim} 方格</span>
          <span class="badge">下一個目標：${targetLabel}</span>
          <span class="badge">誤觸：${errorCount} 次</span>
        </div>
      `;
      visualTimer.setProgress(nextIdx / total);

      const cellSize = dim === 3 ? 82 : dim === 4 ? 66 : 54;
      const cells = shuffled
        .map((item, idx) => {
          const found = item.order < nextIdx;
          const colorClass = mode === 'dual' ? (item.group === 'A' ? 'schulte-a' : 'schulte-b') : '';
          // Soft 4-quadrant tint for 4x4 middle-tier visual grouping (low-saturation)
          let quadClass = '';
          if (dim === 4 && mode !== 'dual') {
            const r = Math.floor(idx / 4);
            const c = idx % 4;
            const q = (r < 2 ? 0 : 2) + (c < 2 ? 0 : 1);
            quadClass = `schulte-quad-${q}`;
          }
          return `
            <button type="button"
              class="schulte-cell ${colorClass} ${quadClass} ${found ? 'is-found' : ''}"
              style="width:${cellSize}px;height:${cellSize}px;font-size:${dim >= 5 ? '1.15rem' : '1.45rem'};"
              data-order="${item.order}"
              aria-label="${mode === 'dual' ? (item.group === 'A' ? '橘色 ' : '藍色 ') : ''}${item.label}">
              ${item.label}
            </button>
          `;
        })
        .join('');

      gridHost.innerHTML = `
        <div class="schulte-grid" style="grid-template-columns: repeat(${dim}, ${cellSize}px);">
          ${cells}
        </div>
      `;

      gridHost.querySelectorAll<HTMLButtonElement>('.schulte-cell').forEach((btn) => {
        btn.addEventListener('click', () => {
          audioGateway.unlock();
          const order = Number(btn.dataset.order);
          const curTarget = sequence[nextIdx];
          if (!curTarget) return;

          const now = performance.now();
          const rtMs = Math.round(now - lastTapMs);
          lastTapMs = now;

          if (order === curTarget.order) {
            audioGateway.playPentatonic(nextIdx);
            trials.push({ isTarget: true, correct: true, rtMs, errorType: 'none' });
            nextIdx += 1;
            const upcoming = sequence[nextIdx];
            statusLine.textContent = upcoming
              ? `很好！接下來找 ${formatTarget(upcoming)}`
              : '全部找完囉！';
            render();

            if (nextIdx >= total) {
              audioGateway.playTone('complete');
              const elapsedSec = Math.round(((now - sessionStartMs) / 1000) * 10) / 10;
              const adjustedSec = computeSchulteAdjustedTime(elapsedSec, errorCount);
              const metrics = computeSessionMetrics(trials);
              statusLine.textContent = `總耗時 ${elapsedSec.toFixed(1)} 秒・誤觸 ${errorCount} 次・調整後 ${adjustedSec.toFixed(1)} 秒`;
              config.onSessionComplete({
                gameId: 'schulte',
                ageTier: 'junior',
                seed: config.seed,
                level,
                metrics,
                axisScores: {
                  attentionStability: metrics.asi,
                },
                extraMetrics: [
                  { label: '總耗時', value: `${elapsedSec.toFixed(1)} 秒` },
                  { label: '誤觸次數', value: `${errorCount} 次` },
                  { label: '調整後成績（+2秒/次）', value: `${adjustedSec.toFixed(1)} 秒` },
                ],
                pbSummary: {
                  metricKey: `schulte_adj_${dim}x${dim}_${mode}`,
                  label: `舒爾特 ${dim}×${dim}（${mode === 'number' ? '數字' : mode === 'dual' ? '雙色' : mode === 'bopomofo' ? '注音' : '英文'}）`,
                  value: adjustedSec,
                  unit: ' 秒',
                  better: 'lower',
                },
              });
            }
          } else {
            audioGateway.playTone('gentle');
            errorCount += 1;
            trials.push({ isTarget: true, correct: false, rtMs, errorType: 'commission' });
            statusLine.textContent = `目標是 ${targetLabel} 喔，慢慢掃描畫面（誤觸 +2 秒）`;
            render();
          }
        });
      });
    }

    buildBoard();
    renderLevelAndModeBars();
    render();
    statusLine.textContent = `請依序點選全部 ${getDim() * getDim()} 格（誤觸將加計 2 秒）`;

    if (config.showTutorial) {
      const svg = `<div style="font-size:1.2rem;font-weight:700;color:#0072B2;">1 → 2 → 3 ... （或 ㄅ → ㄆ → ㄇ）</div>`;
      const overlay = createTutorialOverlay('依照上方提示的目標符號依序點擊，穩穩掃描不急躁', svg, () => {
        audioGateway.unlock();
        sessionStartMs = performance.now();
        lastTapMs = sessionStartMs;
      });
      wrapper.appendChild(overlay);
    }

    return () => {
      disposed = true;
    };
  },
};
