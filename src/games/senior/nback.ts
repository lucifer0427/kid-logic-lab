import { GameLaunchConfig, GameModule, TrialRecord } from '../../engine/types';
import { FuzzyDdaController } from '../../engine/dda/fuzzyLogic';
import { SeededRng } from '../../worker/prng';
import { OKABE_ITO_PALETTE, drawTokenOnCanvas } from '../../ui/theme/okabeIto';
import { audioGateway } from '../../ui/audio/unlock';
import { VisualTimer } from '../../ui/components/VisualTimer';
import { createTutorialOverlay } from '../../ui/components/TutorialOverlay';
import { computeSessionMetrics } from '../../telemetry/asiCalculator';

export type NBackModality = 'spatial' | 'digits' | 'colorShape';

const BLOCK_COUNT = 2;
const TRIALS_PER_BLOCK = 10;
const TOTAL_TRIALS = BLOCK_COUNT * TRIALS_PER_BLOCK;

/**
 * Gentle adaptive N transition between short blocks (blueprint section 2.1).
 * Never deducts score; lowers difficulty slightly if accuracy drops.
 */
export function evaluateAdaptiveN(currentN: 1 | 2, blockAccuracy: number): 1 | 2 {
  if (currentN === 1 && blockAccuracy >= 0.8) return 2;
  if (currentN === 2 && blockAccuracy < 0.55) return 1;
  return currentN;
}

export const nbackGame: GameModule = {
  id: 'nback',
  title: '自適應 N-Back 工作記憶',
  subtitle: '每局 2 個短區塊適性升降階（1-back ⇄ 2-back）；支援空間位置、純數字與顏色形狀三模態',
  ageTier: 'senior',
  ageLabel: '高年級 10–12 歲',
  evidenceBadge: '經典工作記憶範式（適性短區塊 N-back）',
  primaryAxis: 'workingMemory',

  mount(container: HTMLElement, config: GameLaunchConfig): () => void {
    const rng = new SeededRng(config.seed);
    const fuzzy = new FuzzyDdaController();

    let level: 1 | 2 | 3 = config.level >= 3 ? 3 : config.level === 2 ? 2 : 1;
    let modality: NBackModality = 'spatial';
    let nLevel: 1 | 2 = level >= 3 ? 2 : 1;
    let isiMs = 1550;

    let sequence: number[] = [];
    let trials: TrialRecord[] = [];
    let blockTrials: TrialRecord[] = [];
    let blockIdx = 0;
    let trialInBlock = 0;
    let totalDone = 0;
    let maxNReached: 1 | 2 = nLevel;
    const nHistory: number[] = [];

    let disposed = false;
    let timerId: number | null = null;
    let stimStartMs = 0;
    let awaiting = false;
    let responded = false;

    container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'game-stage';

    const levelRow = document.createElement('div');
    levelRow.className = 'quick-level-bar';
    levelRow.setAttribute('aria-label', '難度快速切換');

    const modalityRow = document.createElement('div');
    modalityRow.className = 'mode-row';
    modalityRow.setAttribute('aria-label', '刺激模態切換');

    const header = document.createElement('div');
    header.className = 'stage-header';
    const visualTimer = new VisualTimer('練習進度');

    const canvas = document.createElement('canvas');
    canvas.className = 'gonogo-canvas';
    canvas.width = 300;
    canvas.height = 300;

    const matchBtn = document.createElement('button');
    matchBtn.type = 'button';
    matchBtn.className = 'btn btn-primary btn-lg';

    const statusLine = document.createElement('div');
    statusLine.className = 'stage-status';

    wrapper.appendChild(levelRow);
    wrapper.appendChild(modalityRow);
    wrapper.appendChild(header);
    wrapper.appendChild(visualTimer.element);
    wrapper.appendChild(canvas);
    wrapper.appendChild(matchBtn);
    wrapper.appendChild(statusLine);
    container.appendChild(wrapper);

    const ctx = canvas.getContext('2d')!;

    function updateMatchButtonLabel(): void {
      const noun = modality === 'spatial' ? '位置' : modality === 'digits' ? '數字' : '圖形';
      matchBtn.textContent = `${noun}與前第 ${nLevel} 步相同！（空白鍵）`;
    }

    function resetSession(): void {
      if (timerId !== null) window.clearTimeout(timerId);
      wrapper.querySelector('.tutorial-overlay')?.remove();
      nLevel = level >= 3 ? 2 : 1;
      maxNReached = nLevel;
      nHistory.length = 0;
      sequence = [];
      trials = [];
      blockTrials = [];
      blockIdx = 0;
      trialInBlock = 0;
      totalDone = 0;
      awaiting = false;
      responded = false;
      isiMs = 1550;
      updateMatchButtonLabel();
      drawStimulus(null);
      runStep();
    }

    function renderBars(): void {
      const levels: { lv: 1 | 2 | 3; label: string }[] = [
        { lv: 1, label: '低（1-back 起步）' },
        { lv: 2, label: '中（適性 1→2）' },
        { lv: 3, label: '高（2-back 起步）' },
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
          level = next;
          renderBars();
          resetSession();
        });
      });

      const modes: { id: NBackModality; label: string }[] = [
        { id: 'spatial', label: '▦ 空間位置' },
        { id: 'digits', label: '🔢 純數字' },
        { id: 'colorShape', label: '🔶 顏色＋形狀' },
      ];
      modalityRow.innerHTML = modes
        .map(
          (m) => `
          <button type="button" class="btn ${modality === m.id ? 'btn-primary' : 'btn-outline'} quick-lv-btn" data-mod="${m.id}" aria-pressed="${modality === m.id}">
            ${m.label}
          </button>`,
        )
        .join('');

      modalityRow.querySelectorAll<HTMLButtonElement>('[data-mod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.dataset.mod as NBackModality;
          if (next === modality) return;
          modality = next;
          renderBars();
          resetSession();
        });
      });
    }

    function drawStimulus(value: number | null): void {
      ctx.clearRect(0, 0, 300, 300);
      ctx.fillStyle = '#F7F5F0';
      ctx.fillRect(0, 0, 300, 300);

      if (modality === 'spatial') {
        const cellSize = 86;
        const gap = 10;
        const offset = 11;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const idx = r * 3 + c;
            const x = offset + c * (cellSize + gap);
            const y = offset + r * (cellSize + gap);
            ctx.fillStyle = value === idx ? '#0072B2' : '#E2E8F0';
            ctx.strokeStyle = '#94A3B8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x, y, cellSize, cellSize, 12);
            ctx.fill();
            ctx.stroke();
          }
        }
        return;
      }

      if (modality === 'digits') {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(45, 45, 210, 210, 24);
        ctx.fill();
        ctx.stroke();

        if (value !== null) {
          ctx.fillStyle = '#005A8D';
          ctx.font = '800 92px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(value + 1), 150, 154);
        }
        return;
      }

      // colorShape dual-coded modality
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(45, 45, 210, 210, 24);
      ctx.fill();
      ctx.stroke();

      if (value !== null) {
        drawTokenOnCanvas(ctx, OKABE_ITO_PALETTE[value % OKABE_ITO_PALETTE.length], 150, 150, 62);
      }
    }

    function isMatchTrial(seqIdx: number): boolean {
      return seqIdx >= nLevel && sequence[seqIdx] === sequence[seqIdx - nLevel];
    }

    function handleMatchPress(): void {
      if (!awaiting || responded || disposed) return;
      audioGateway.unlock();
      responded = true;
      const rtMs = Math.round(performance.now() - stimStartMs);
      const match = isMatchTrial(trialInBlock);

      if (match) {
        audioGateway.playTone('success');
        const tr: TrialRecord = { isTarget: true, correct: true, rtMs, errorType: 'none' };
        trials.push(tr);
        blockTrials.push(tr);
        statusLine.textContent = '命中！工作記憶更新精準';
      } else {
        audioGateway.playTone('gentle');
        const tr: TrialRecord = { isTarget: false, correct: false, rtMs, errorType: 'commission' };
        trials.push(tr);
        blockTrials.push(tr);
        statusLine.textContent = '這一步與前面不同喔，繼續加油';
      }
    }

    matchBtn.addEventListener('click', () => {
      handleMatchPress();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleMatchPress();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    function adjustFuzzyIsi(): void {
      const recent = trials.slice(-6);
      if (recent.length < 4) return;
      const targets = recent.filter((t) => t.isTarget);
      const nonTargets = recent.filter((t) => !t.isTarget);
      const hitRate = targets.length > 0 ? targets.filter((t) => t.correct).length / targets.length : 0.8;
      const faRate = nonTargets.length > 0 ? nonTargets.filter((t) => !t.correct).length / nonTargets.length : 0;
      const delta = fuzzy.evaluateAdjustment({ hitRate, falseAlarmRate: faRate });
      isiMs = Math.round(Math.max(1050, Math.min(2000, isiMs - delta * 140)));
    }

    function finishSession(): void {
      visualTimer.setProgress(1);
      audioGateway.playTone('complete');
      const metrics = computeSessionMetrics(trials);
      const avgN =
        nHistory.length > 0
          ? Math.round((nHistory.reduce((a, b) => a + b, 0) / nHistory.length) * 10) / 10
          : nLevel;

      config.onSessionComplete({
        gameId: 'nback',
        ageTier: 'senior',
        seed: config.seed,
        level: maxNReached === 2 ? 2 : 1,
        metrics,
        axisScores: {
          attentionStability: metrics.asi,
          workingMemory: Math.round(metrics.accuracy * 100),
        },
        extraMetrics: [
          { label: '最高 N 值', value: `${maxNReached}-Back` },
          { label: '平均 N 值', value: `${avgN.toFixed(1)}-Back` },
          { label: '刺激模態', value: modality === 'spatial' ? '空間位置' : modality === 'digits' ? '純數字' : '顏色＋形狀' },
        ],
        pbSummary: {
          metricKey: `nback_max_n_${modality}`,
          label: `N-Back 最高 N 值（${modality === 'spatial' ? '空間' : modality === 'digits' ? '數字' : '圖形'}）`,
          value: maxNReached,
          unit: '-Back',
          better: 'higher',
        },
      });
    }

    function runStep(): void {
      if (disposed) return;

      if (trialInBlock >= TRIALS_PER_BLOCK) {
        // Compute block accuracy and adapt N gently between short blocks
        const blockAcc =
          blockTrials.length > 0 ? blockTrials.filter((t) => t.correct).length / blockTrials.length : 0.7;
        blockIdx += 1;

        if (blockIdx >= BLOCK_COUNT) {
          finishSession();
          return;
        }

        const prevN = nLevel;
        nLevel = evaluateAdaptiveN(nLevel, blockAcc);
        if (nLevel > maxNReached) maxNReached = nLevel;
        sequence = [];
        blockTrials = [];
        trialInBlock = 0;
        updateMatchButtonLabel();
        drawStimulus(null);
        statusLine.textContent =
          nLevel > prevN
            ? `表現很穩！第 ${blockIdx + 1} 區塊平滑升級為 ${nLevel}-Back`
            : nLevel < prevN
              ? `溫和調整：第 ${blockIdx + 1} 區塊回到 ${nLevel}-Back，不扣分`
              : `第 ${blockIdx + 1} 區塊開始，維持 ${nLevel}-Back`;

        timerId = window.setTimeout(runStep, 1400);
        return;
      }

      visualTimer.setProgress(totalDone / TOTAL_TRIALS);
      nHistory.push(nLevel);
      header.innerHTML = `
        <div class="stage-meta">
          <span class="badge">區塊 ${blockIdx + 1}/${BLOCK_COUNT}・${nLevel}-Back</span>
          <span class="badge">第 ${trialInBlock + 1} / ${TRIALS_PER_BLOCK} 步</span>
        </div>
      `;

      const poolMax = modality === 'spatial' ? 8 : modality === 'digits' ? 5 : 4;
      let val = rng.int(0, poolMax);
      if (trialInBlock >= nLevel && rng.next() < 0.35) {
        val = sequence[trialInBlock - nLevel];
      }
      sequence.push(val);

      drawStimulus(val);
      stimStartMs = performance.now();
      awaiting = trialInBlock >= nLevel;
      responded = false;

      timerId = window.setTimeout(() => {
        if (disposed) return;
        drawStimulus(null);

        timerId = window.setTimeout(() => {
          if (disposed) return;
          awaiting = false;
          if (trialInBlock >= nLevel && !responded) {
            const match = isMatchTrial(trialInBlock);
            const tr: TrialRecord = match
              ? { isTarget: true, correct: false, rtMs: null, errorType: 'omission' }
              : { isTarget: false, correct: true, rtMs: null, errorType: 'none' };
            trials.push(tr);
            blockTrials.push(tr);
            if (match) statusLine.textContent = '漏掉了相同項目喔';
          }
          adjustFuzzyIsi();
          trialInBlock += 1;
          totalDone += 1;
          runStep();
        }, Math.round(isiMs * 0.45));
      }, Math.round(isiMs * 0.55));
    }

    renderBars();
    updateMatchButtonLabel();
    drawStimulus(null);

    if (config.showTutorial) {
      const svg = `<div style="font-size:1rem;font-weight:600;color:#005A8D;">每局 2 個短區塊 × 10 題；相同就按按鈕或空白鍵！</div>`;
      const overlay = createTutorialOverlay(`比較目前項目與前第 ${nLevel} 步是否相同，穩定答對將自動升級！`, svg, () => {
        audioGateway.unlock();
        runStep();
      });
      wrapper.appendChild(overlay);
    } else {
      runStep();
    }

    return () => {
      disposed = true;
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener('keydown', onKeyDown);
    };
  },
};
