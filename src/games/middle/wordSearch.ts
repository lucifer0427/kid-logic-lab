import { GameLaunchConfig, GameModule, TrialRecord } from '../../engine/types';
import { SeededRng } from '../../worker/prng';
import { audioGateway } from '../../ui/audio/unlock';
import { VisualTimer } from '../../ui/components/VisualTimer';
import { createTutorialOverlay } from '../../ui/components/TutorialOverlay';
import { computeSessionMetrics } from '../../telemetry/asiCalculator';

const WORDS = ['CAT', 'DOG', 'SUN', 'MAP', 'BOX', 'FUN', 'STAR', 'BLUE'];

export interface WordSearchBoard {
  size: number;
  grid: string[];
  targets: string[];
  targetCoords: Map<string, number[]>;
}

export function buildWordSearchBoard(seed: number, size = 5): WordSearchBoard {
  const rng = new SeededRng(seed);
  const targets = rng.shuffle([...WORDS]).slice(0, 3);

  for (let attempt = 0; attempt < 30; attempt++) {
    const placed: (string | null)[] = new Array<string | null>(size * size).fill(null);
    const targetCoords = new Map<string, number[]>();
    const order = attempt === 0 ? targets : rng.shuffle([...targets]);
    let allPlaced = true;

    for (let wordIdx = 0; wordIdx < order.length; wordIdx++) {
      const word = order[wordIdx];
      const preferVertical = wordIdx === 1 ? true : rng.next() < 0.5;
      const orientations: boolean[] = [preferVertical, !preferVertical];
      let didPlace = false;

      for (const vertical of orientations) {
        const candidates: number[][] = [];
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            if (vertical && r + word.length > size) continue;
            if (!vertical && c + word.length > size) continue;
            const coords: number[] = [];
            let ok = true;
            for (let k = 0; k < word.length; k++) {
              const idx = (vertical ? r + k : r) * size + (vertical ? c : c + k);
              const existing = placed[idx];
              if (existing !== null && existing !== word[k]) {
                ok = false;
                break;
              }
              coords.push(idx);
            }
            if (ok) candidates.push(coords);
          }
        }

        if (candidates.length > 0) {
          const chosen = candidates[rng.int(0, candidates.length - 1)];
          chosen.forEach((idx, k) => {
            placed[idx] = word[k];
          });
          targetCoords.set(word, chosen);
          didPlace = true;
          break;
        }
      }

      if (!didPlace) {
        allPlaced = false;
        break;
      }
    }

    if (
      allPlaced &&
      targets.every((w) => {
        const coords = targetCoords.get(w);
        return Boolean(coords && coords.length === w.length && coords.every((idx, k) => placed[idx] === w[k]));
      })
    ) {
      const grid = placed.map((ch) => ch ?? String.fromCharCode(65 + rng.int(0, 25)));
      return { size, grid, targets, targetCoords };
    }
  }

  // Deterministic non-overlapping horizontal fallback (collision-free whenever targets.length <= size)
  const placed: (string | null)[] = new Array<string | null>(size * size).fill(null);
  const targetCoords = new Map<string, number[]>();
  const spacing = targets.length > 0 && (targets.length - 1) * 2 < size ? 2 : 1;
  targets.forEach((word, wordIdx) => {
    const row = wordIdx * spacing;
    const coords: number[] = [];
    for (let k = 0; k < word.length; k++) {
      const idx = row * size + k;
      placed[idx] = word[k];
      coords.push(idx);
    }
    targetCoords.set(word, coords);
  });
  const grid = placed.map((ch) => ch ?? String.fromCharCode(65 + rng.int(0, 25)));
  return { size, grid, targets, targetCoords };
}

export const wordSearchGame: GameModule = {
  id: 'wordSearch',
  title: '字母矩陣搜尋',
  subtitle: '在 5×5 字母盤中橫向或直向找出指定的英文單字，依序點選它的字母！',
  ageTier: 'middle',
  ageLabel: '中年級 8–10 歲',
  evidenceBadge: '系統性視覺掃描（Matrix Search）',
  primaryAxis: 'attentionStability',

  mount(container: HTMLElement, config: GameLaunchConfig): () => void {
    const { size, grid, targets, targetCoords } = buildWordSearchBoard(config.seed, 5);

    const foundWords = new Set<string>();
    const foundCells = new Set<number>();
    let selected: number[] = [];
    const trials: TrialRecord[] = [];
    let lastTapMs = performance.now();
    let disposed = false;

    container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'game-stage';

    const header = document.createElement('div');
    header.className = 'stage-header';
    const visualTimer = new VisualTimer('尋字進度');
    const targetHost = document.createElement('div');
    targetHost.className = 'numpad-row';
    const boardHost = document.createElement('div');
    const statusLine = document.createElement('div');
    statusLine.className = 'stage-status';

    wrapper.appendChild(header);
    wrapper.appendChild(visualTimer.element);
    wrapper.appendChild(targetHost);
    wrapper.appendChild(boardHost);
    wrapper.appendChild(statusLine);
    container.appendChild(wrapper);

    function render(): void {
      if (disposed) return;
      visualTimer.setProgress(foundWords.size / targets.length);
      header.innerHTML = `<div class="stage-meta"><span class="badge">已找到 ${foundWords.size} / ${targets.length} 個</span></div>`;

      targetHost.innerHTML = targets
        .map((w) => `<span class="badge ${foundWords.has(w) ? 'is-found-badge' : ''}">${foundWords.has(w) ? `✓ ${w}` : w}</span>`)
        .join('');

      boardHost.innerHTML = `
        <div class="schulte-grid" style="grid-template-columns: repeat(${size}, 54px);">
          ${grid
            .map((ch, idx) => {
              const isFound = foundCells.has(idx);
              const isSel = selected.includes(idx);
              return `
              <button type="button"
                class="schulte-cell ${isFound ? 'is-found' : ''} ${isSel ? 'is-selected' : ''}"
                style="width:54px;height:54px;font-size:1.3rem;"
                data-idx="${idx}">
                ${ch}
              </button>
            `;
            })
            .join('')}
        </div>
      `;

      boardHost.querySelectorAll<HTMLButtonElement>('.schulte-cell').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          if (disposed) return;
          audioGateway.unlock();

          if (selected.includes(idx)) {
            selected = selected.filter((s) => s !== idx);
            render();
            return;
          }

          selected.push(idx);
          const matchWord = targets.find((w) => {
            if (foundWords.has(w)) return false;
            const coords = targetCoords.get(w)!;
            return coords.length === selected.length && coords.every((c, i) => c === selected[i]);
          });
          const isPrefix = targets.some((w) => {
            if (foundWords.has(w)) return false;
            const coords = targetCoords.get(w)!;
            return selected.length <= coords.length && selected.every((c, i) => c === coords[i]);
          });

          const rtMs = Math.round(performance.now() - lastTapMs);
          if (matchWord) {
            lastTapMs = performance.now();
            foundWords.add(matchWord);
            selected.forEach((i) => foundCells.add(i));
            selected = [];
            audioGateway.playPentatonic(foundWords.size + 1);
            trials.push({ isTarget: true, correct: true, rtMs, errorType: 'none' });
            statusLine.textContent = `找到 ${matchWord} 了！`;
            render();

            if (foundWords.size === targets.length) {
              audioGateway.playTone('complete');
              const metrics = computeSessionMetrics(trials);
              config.onSessionComplete({
                gameId: 'wordSearch',
                ageTier: 'middle',
                seed: config.seed,
                level: config.level,
                metrics,
                axisScores: {
                  attentionStability: metrics.asi,
                },
              });
            }
          } else if (!isPrefix) {
            audioGateway.playTone('gentle');
            trials.push({ isTarget: true, correct: false, rtMs, errorType: 'commission' });
            selected = [];
            statusLine.textContent = '這組字母不是目標單字喔，重新依序點選！';
            render();
          } else {
            audioGateway.playPentatonic(selected.length);
            render();
          }
        });
      });
    }

    render();
    statusLine.textContent = '依單字字母順序點選盤面上的字母！';

    if (config.showTutorial) {
      const svg = `<div style="font-size:0.95rem;font-weight:600;color:#0072B2;">找到目標單字後，從第一個字母依序點到最後一個字母！</div>`;
      const overlay = createTutorialOverlay('掃描字母矩陣，找出上方的目標單字', svg, () => {
        audioGateway.unlock();
        lastTapMs = performance.now();
      });
      wrapper.appendChild(overlay);
    }

    return () => {
      disposed = true;
    };
  },
};
