import { GameLaunchConfig, GameModule, TrialRecord } from '../../engine/types';
import { SeededRng } from '../../worker/prng';
import { OKABE_ITO_PALETTE, renderTokenSvg } from '../../ui/theme/okabeIto';
import { audioGateway } from '../../ui/audio/unlock';
import { VisualTimer } from '../../ui/components/VisualTimer';
import { createTutorialOverlay } from '../../ui/components/TutorialOverlay';
import { computeSessionMetrics } from '../../telemetry/asiCalculator';

const TOTAL_ROUNDS = 8;
const HINT_DELAY_MS = 8000;

export const conjunctionSearchGame: GameModule = {
  id: 'conjunctionSearch',
  title: '特徵聯集搜尋',
  subtitle: '低階單一特徵大圖形、中階顏色＋形狀雙特徵、高階 5×5 雙目標搜尋（久未作答柔和提示）',
  ageTier: 'junior',
  ageLabel: '低年級 6–8 歲',
  evidenceBadge: '注意心理學經典（Visual / Conjunction Search）',
  primaryAxis: 'attentionStability',

  mount(container: HTMLElement, config: GameLaunchConfig): () => void {
    const rng = new SeededRng(config.seed);
    let level: 1 | 2 | 3 = config.level >= 3 ? 3 : config.level === 2 ? 2 : 1;

    let trials: TrialRecord[] = [];
    let round = 0;
    let disposed = false;
    let roundStartMs = performance.now();
    let hintTimerId: number | null = null;
    let nextTimerId: number | null = null;

    container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'game-stage';

    const levelRow = document.createElement('div');
    levelRow.className = 'quick-level-bar';
    levelRow.setAttribute('aria-label', '難度快速切換');

    const header = document.createElement('div');
    header.className = 'stage-header';
    const visualTimer = new VisualTimer('尋寶進度');
    const targetBanner = document.createElement('div');
    targetBanner.className = 'conjunction-target-banner';
    const boardHost = document.createElement('div');
    const statusLine = document.createElement('div');
    statusLine.className = 'stage-status';

    wrapper.appendChild(levelRow);
    wrapper.appendChild(header);
    wrapper.appendChild(visualTimer.element);
    wrapper.appendChild(targetBanner);
    wrapper.appendChild(boardHost);
    wrapper.appendChild(statusLine);
    container.appendChild(wrapper);

    function clearTimers(): void {
      if (hintTimerId !== null) {
        window.clearTimeout(hintTimerId);
        hintTimerId = null;
      }
      if (nextTimerId !== null) {
        window.clearTimeout(nextTimerId);
        nextTimerId = null;
      }
    }

    function renderLevelBar(): void {
      const levels: { lv: 1 | 2 | 3; label: string }[] = [
        { lv: 1, label: '低（單特徵 8 格）' },
        { lv: 2, label: '中（雙特徵 16 格）' },
        { lv: 3, label: '高（雙目標 25 格）' },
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
          clearTimers();
          round = 0;
          trials = [];
          renderLevelBar();
          nextRound();
        });
      });
    }

    function nextRound(): void {
      clearTimers();
      if (disposed) return;
      if (round >= TOTAL_ROUNDS) {
        visualTimer.setProgress(1);
        audioGateway.playTone('complete');
        const metrics = computeSessionMetrics(trials);
        config.onSessionComplete({
          gameId: 'conjunctionSearch',
          ageTier: 'junior',
          seed: config.seed,
          level,
          metrics,
          axisScores: {
            attentionStability: metrics.asi,
            impulseInhibition: Math.round(metrics.accuracy * 100),
          },
          extraMetrics: [
            { label: '搜尋模式', value: level === 1 ? '單特徵（8 格）' : level === 2 ? '雙特徵（16 格）' : '雙目標（25 格）' },
            { label: '正確率', value: `${Math.round(metrics.accuracy * 100)}%` },
          ],
        });
        return;
      }

      visualTimer.setProgress(round / TOTAL_ROUNDS);

      const cols = level === 1 ? 4 : level === 2 ? 4 : 5;
      const total = level === 1 ? 8 : level === 2 ? 16 : 25;
      const targetCount = level === 3 ? 2 : 1;

      const cIdx = rng.int(0, 2);
      const sIdx = rng.int(0, 2);
      const altCIdx = (cIdx + 1) % 3;
      const altSIdx = (sIdx + 1) % 3;

      const colorNames = ['橘色', '天藍', '藍綠'] as const;
      const shapeNames = ['圓形', '方形', '三角'] as const;
      const makeToken = (ci: number, si: number) => ({
        ...OKABE_ITO_PALETTE[ci],
        shape: OKABE_ITO_PALETTE[si].shape,
        nameZh: `${colorNames[ci]}${shapeNames[si]}`,
      });

      const targetToken = makeToken(cIdx, sIdx);

      const targetPositions = new Set<number>();
      while (targetPositions.size < targetCount) {
        targetPositions.add(rng.int(0, total - 1));
      }
      const foundTargets = new Set<number>();

      // Level 1: Single-feature pop-out with dual color + shape cue for colorblind accessibility
      const distSingle = makeToken(altCIdx, altSIdx);
      // Level 2 & 3: Conjunction distractors share EITHER color OR shape, never both
      const distA = makeToken(cIdx, altSIdx);
      const distB = makeToken(altCIdx, sIdx);

      const items = Array.from({ length: total }, (_, i) => {
        if (targetPositions.has(i)) return { tok: targetToken, isTarget: true };
        if (level === 1) return { tok: distSingle, isTarget: false };
        return { tok: i % 2 === 0 ? distA : distB, isTarget: false };
      });

      header.innerHTML = `
        <div class="stage-meta">
          <span class="badge">第 ${round + 1} / ${TOTAL_ROUNDS} 題</span>
          <span class="badge" id="search-remain">目標進度：0 / ${targetCount}</span>
        </div>
      `;

      targetBanner.innerHTML = `
        <span>${targetCount === 2 ? '請找出 2 個相同目標：' : '請找出唯一的目標：'}</span>
        ${renderTokenSvg(targetToken, 44)}
      `;

      const cellSize = level === 1 ? 74 : level === 2 ? 60 : 50;
      boardHost.innerHTML = `
        <div class="conjunction-grid" style="grid-template-columns: repeat(${cols}, ${cellSize}px);">
          ${items
            .map(
              (item, idx) => `
            <button type="button" class="conjunction-cell" style="width:${cellSize}px;height:${cellSize}px;" data-idx="${idx}" aria-label="${item.tok.nameZh}">
              ${renderTokenSvg(item.tok, Math.round(cellSize * 0.72))}
            </button>
          `,
            )
            .join('')}
        </div>
      `;

      const remainBadge = header.querySelector('#search-remain') as HTMLElement;

      // Gentle static dashed halo hint after 8s of inactivity to prevent frustration
      hintTimerId = window.setTimeout(() => {
        if (disposed) return;
        for (const pos of targetPositions) {
          if (!foundTargets.has(pos)) {
            const btn = boardHost.querySelector<HTMLButtonElement>(`[data-idx="${pos}"]`);
            btn?.classList.add('is-hint-halo');
            statusLine.textContent = '小提示：留意虛線光圈位置喔！';
            break;
          }
        }
      }, HINT_DELAY_MS);

      let roundResolved = false;
      boardHost.querySelectorAll<HTMLButtonElement>('.conjunction-cell').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (roundResolved || disposed) return;
          audioGateway.unlock();
          const idx = Number(btn.dataset.idx);
          const rtMs = Math.round(performance.now() - roundStartMs);

          if (targetPositions.has(idx) && !foundTargets.has(idx)) {
            foundTargets.add(idx);
            btn.classList.remove('is-hint-halo');
            btn.classList.add('is-found');
            remainBadge.textContent = `目標進度：${foundTargets.size} / ${targetCount}`;
            audioGateway.playPentatonic(round + foundTargets.size);
            trials.push({ isTarget: true, correct: true, rtMs, errorType: 'none' });

            if (foundTargets.size >= targetCount) {
              roundResolved = true;
              clearTimers();
              statusLine.textContent = '找到了！觀察力很細心！';
              round += 1;
              nextTimerId = window.setTimeout(nextRound, 320);
            } else {
              statusLine.textContent = '找到第 1 個了！還有 1 個相同目標喔！';
            }
          } else if (!targetPositions.has(idx)) {
            audioGateway.playTone('gentle');
            trials.push({ isTarget: true, correct: false, rtMs, errorType: 'commission' });
            statusLine.textContent =
              level === 1
                ? '找找看形狀和顏色與大家不同的那一個喔！'
                : '這個只對了一半喔，要顏色和形狀都一樣才算！';
          }
        });
      });

      roundStartMs = performance.now();
    }

    renderLevelBar();
    statusLine.textContent = '放慢呼吸、一行一行掃描，找到目標點一下！';

    if (config.showTutorial) {
      const svg = `<div style="font-size:0.95rem;font-weight:600;color:#0072B2;">仔細比對顏色＋形狀（高階須找 2 個目標）！</div>`;
      const overlay = createTutorialOverlay('依照上方目標圖示點出隱藏目標，久未作答會出現柔和光圈提示', svg, () => {
        audioGateway.unlock();
        nextRound();
      });
      wrapper.appendChild(overlay);
    } else {
      nextRound();
    }

    return () => {
      disposed = true;
      clearTimers();
    };
  },
};
