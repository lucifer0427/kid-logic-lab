import { GameLaunchConfig, GameModule, TrialRecord } from '../../engine/types';
import { SeededRng } from '../../worker/prng';
import { OKABE_ITO_PALETTE, drawTokenOnCanvas } from '../../ui/theme/okabeIto';
import { audioGateway } from '../../ui/audio/unlock';
import { VisualTimer } from '../../ui/components/VisualTimer';
import { createTutorialOverlay } from '../../ui/components/TutorialOverlay';
import { computeSessionMetrics } from '../../telemetry/asiCalculator';

export interface GoNoGoLevelConfig {
  level: 1 | 2 | 3;
  noGoRatio: number;
  minStayMs: number;
  maxStayMs: number;
  reverseEvery: number | null;
  totalTrials: number;
}

/**
 * Age-tiered Go/No-Go parameters aligned with blueprint section 2.1:
 * Lv.1 (junior): 80% Go / 20% No-Go, 1.5-2.0s stay
 * Lv.2 (middle): 75% Go / 25% No-Go, 1.0-1.4s stay
 * Lv.3 (senior): 70% Go / 30% No-Go, 0.8-1.1s stay, gentle rule reversal every 10 trials
 */
export function getGoNoGoConfig(level: number): GoNoGoLevelConfig {
  if (level >= 3) {
    return { level: 3, noGoRatio: 0.3, minStayMs: 800, maxStayMs: 1100, reverseEvery: 10, totalTrials: 20 };
  }
  if (level === 2) {
    return { level: 2, noGoRatio: 0.25, minStayMs: 1000, maxStayMs: 1400, reverseEvery: null, totalTrials: 20 };
  }
  return { level: 1, noGoRatio: 0.2, minStayMs: 1500, maxStayMs: 2000, reverseEvery: null, totalTrials: 20 };
}

export interface GoNoGoBreakdown {
  hitAccPct: number;
  inhibitionPct: number;
  meanRtMs: number;
}

export function computeGoNoGoBreakdown(trials: readonly TrialRecord[]): GoNoGoBreakdown {
  const goTrials = trials.filter((t) => t.isTarget);
  const noGoTrials = trials.filter((t) => !t.isTarget);
  const hitAcc = goTrials.length > 0 ? goTrials.filter((t) => t.correct).length / goTrials.length : 0;
  const inhibition =
    noGoTrials.length > 0 ? noGoTrials.filter((t) => t.correct).length / noGoTrials.length : 1;
  const validRts = goTrials
    .filter((t) => t.correct && t.rtMs !== null && t.rtMs > 0)
    .map((t) => t.rtMs as number);
  const meanRtMs =
    validRts.length > 0 ? Math.round(validRts.reduce((a, b) => a + b, 0) / validRts.length) : 0;

  return {
    hitAccPct: Math.round(hitAcc * 100),
    inhibitionPct: Math.round(inhibition * 100),
    meanRtMs,
  };
}

/** Draws original minimal SVG-style awake/asleep creature icon with dual geometric outline on canvas */
function drawCreatureSignal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  awake: boolean,
): void {
  ctx.save();
  if (awake) {
    // Awake: Orange circle body with open bright eyes + check cue
    ctx.fillStyle = '#E69F00';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ears
    ctx.beginPath();
    ctx.arc(cx - 42, cy - 52, 18, 0, Math.PI * 2);
    ctx.arc(cx + 42, cy - 52, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Open eyes
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(cx - 22, cy - 10, 9, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy - 10, 9, 0, Math.PI * 2);
    ctx.fill();

    // Happy smile
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = '#047857';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('醒著・輕點 ✓', cx, cy + 104);
  } else {
    // Asleep: Sky-blue rounded square body with closed arc eyes + Zzz cue
    ctx.fillStyle = '#56B4E9';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cx - 62, cy - 62, 124, 124, 30);
    ctx.fill();
    ctx.stroke();

    // Closed sleepy eyes
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx - 24, cy - 6, 12, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 24, cy - 6, 12, 0, Math.PI);
    ctx.stroke();

    // Gentle peaceful mouth
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 26);
    ctx.lineTo(cx + 10, cy + 26);
    ctx.stroke();

    // Static Zzz label
    ctx.fillStyle = '#005A8D';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Z z', cx + 52, cy - 72);

    ctx.fillStyle = '#B91C1C';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('睡覺・忍住 ✕', cx, cy + 104);
  }
  ctx.restore();
}

export const goNoGoGame: GameModule = {
  id: 'gonogo',
  title: '分形節奏守護者',
  subtitle: '低階「醒著／睡覺」直覺圖示、中階幾何訊號、高階每 10 題規則反轉挑戰',
  ageTier: 'junior',
  ageLabel: '低年級 6–8 歲',
  evidenceBadge: '經典抑制控制範式（Go / No-Go・近 SART）',
  primaryAxis: 'impulseInhibition',

  mount(container: HTMLElement, config: GameLaunchConfig): () => void {
    const rng = new SeededRng(config.seed);
    let levelCfg = getGoNoGoConfig(config.level);
    let reversed = false;

    const targetToken = OKABE_ITO_PALETTE[0]; // Orange Circle
    const noGoToken = OKABE_ITO_PALETTE[4]; // Vermilion Star
    const distractorTokens = OKABE_ITO_PALETTE.slice(1, 4);

    let trials: TrialRecord[] = [];
    let currentTrialIdx = 0;
    let disposed = false;
    let activeTimerId: number | null = null;
    let stimulusStartMs = 0;
    let awaitingResponse = false;
    let respondedThisTrial = false;
    let currentIsTarget = true;
    let feedbackText = '';
    let feedbackColor = '#1E293B';

    container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'game-stage';

    const levelRow = document.createElement('div');
    levelRow.className = 'quick-level-bar';
    levelRow.setAttribute('aria-label', '難度快速切換');

    const header = document.createElement('div');
    header.className = 'stage-header';
    const visualTimer = new VisualTimer('試次進度');

    const canvas = document.createElement('canvas');
    canvas.className = 'gonogo-canvas';
    canvas.width = 480;
    canvas.height = 360;
    canvas.setAttribute('role', 'button');
    canvas.setAttribute('tabindex', '0');
    canvas.setAttribute('aria-label', '刺激反應區，遇到目標請點擊或按空白鍵');

    const statusLine = document.createElement('div');
    statusLine.className = 'stage-status';

    wrapper.appendChild(levelRow);
    wrapper.appendChild(header);
    wrapper.appendChild(visualTimer.element);
    wrapper.appendChild(canvas);
    wrapper.appendChild(statusLine);
    container.appendChild(wrapper);

    const ctx = canvas.getContext('2d')!;

    function updateHeader(): void {
      const ruleText =
        levelCfg.level === 1
          ? '<span>點擊：<strong>醒著動物</strong></span><span>忍住：<strong>睡覺動物</strong></span>'
          : reversed
            ? '<span>🔄 規則反轉！點擊：<strong>朱紅星形</strong></span><span>忍住：<strong>橘色圓形</strong></span>'
            : '<span>點擊：<strong>橘色圓形</strong></span><span>忍住：<strong>朱紅星形</strong></span>';

      header.innerHTML = `
        <div class="stage-meta">
          <span class="badge">Lv.${levelCfg.level}（Go ${Math.round((1 - levelCfg.noGoRatio) * 100)}% / No-Go ${Math.round(levelCfg.noGoRatio * 100)}%）</span>
          <span class="badge">種子 #${config.seed}</span>
        </div>
        <div class="target-legend" aria-label="規則提示">${ruleText}</div>
      `;
    }

    function renderLevelBar(): void {
      const levels: { lv: 1 | 2 | 3; label: string }[] = [
        { lv: 1, label: '低（80/20 醒睡）' },
        { lv: 2, label: '中（75/25 幾何）' },
        { lv: 3, label: '高（70/30 反轉）' },
      ];
      levelRow.innerHTML = levels
        .map(
          (l) => `
          <button type="button" class="btn ${levelCfg.level === l.lv ? 'btn-primary' : 'btn-outline'} quick-lv-btn" data-lv="${l.lv}" aria-pressed="${levelCfg.level === l.lv}">
            ${l.label}
          </button>`,
        )
        .join('');

      levelRow.querySelectorAll<HTMLButtonElement>('[data-lv]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextLv = Number(btn.dataset.lv) as 1 | 2 | 3;
          if (nextLv === levelCfg.level) return;
          if (activeTimerId !== null) window.clearTimeout(activeTimerId);
          wrapper.querySelector('.tutorial-overlay')?.remove();
          levelCfg = getGoNoGoConfig(nextLv);
          reversed = false;
          trials = [];
          currentTrialIdx = 0;
          awaitingResponse = false;
          respondedThisTrial = false;
          renderLevelBar();
          updateHeader();
          runNextTrial();
        });
      });
    }

    function clearCanvas(hint = ''): void {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#F7F5F0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2 - 12, canvas.height / 2);
      ctx.lineTo(canvas.width / 2 + 12, canvas.height / 2);
      ctx.moveTo(canvas.width / 2, canvas.height / 2 - 12);
      ctx.lineTo(canvas.width / 2, canvas.height / 2 + 12);
      ctx.stroke();

      if (hint) {
        ctx.fillStyle = feedbackColor;
        ctx.font = '600 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(hint, canvas.width / 2, canvas.height - 28);
      }
    }

    function handleResponse(): void {
      if (!awaitingResponse || respondedThisTrial || disposed) return;
      audioGateway.unlock();
      respondedThisTrial = true;
      const rtMs = Math.round(performance.now() - stimulusStartMs);

      if (currentIsTarget) {
        audioGateway.playTone('success');
        feedbackText = '穩定命中！';
        feedbackColor = '#047857';
        trials.push({ isTarget: true, correct: true, rtMs, errorType: 'none' });
      } else {
        audioGateway.playTone('gentle');
        feedbackText = '這個訊號要忍住不按喔！';
        feedbackColor = '#B91C1C';
        trials.push({ isTarget: false, correct: false, rtMs, errorType: 'commission' });
      }
      statusLine.textContent = feedbackText;
    }

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      handleResponse();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleResponse();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    function finishSession(): void {
      if (disposed) return;
      audioGateway.playTone('complete');
      const metrics = computeSessionMetrics(trials);
      const breakdown = computeGoNoGoBreakdown(trials);

      config.onSessionComplete({
        gameId: 'gonogo',
        ageTier: 'junior',
        seed: config.seed,
        level: levelCfg.level,
        metrics,
        axisScores: {
          attentionStability: metrics.asi,
          impulseInhibition: breakdown.inhibitionPct,
        },
        extraMetrics: [
          { label: '命中率 (ACC)', value: `${breakdown.hitAccPct}%` },
          { label: '成功抑制率', value: `${breakdown.inhibitionPct}%` },
          { label: '平均反應時間 (RT)', value: `${breakdown.meanRtMs} ms` },
        ],
      });
    }

    function showPresentTrial(): void {
      if (disposed) return;
      currentIsTarget = rng.next() >= levelCfg.noGoRatio;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#F7F5F0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (levelCfg.level === 1) {
        drawCreatureSignal(ctx, canvas.width / 2, canvas.height / 2 - 12, currentIsTarget);
      } else {
        const goShape = reversed ? noGoToken : targetToken;
        const stopShape = reversed ? targetToken : noGoToken;
        const token = currentIsTarget
          ? goShape
          : rng.next() < 0.72
            ? stopShape
            : distractorTokens[rng.int(0, distractorTokens.length - 1)];
        drawTokenOnCanvas(ctx, token, canvas.width / 2, canvas.height / 2, 68);
      }

      stimulusStartMs = performance.now();
      awaitingResponse = true;
      respondedThisTrial = false;
      statusLine.textContent = `第 ${currentTrialIdx} / ${levelCfg.totalTrials} 次`;

      const stayMs = rng.int(levelCfg.minStayMs, levelCfg.maxStayMs);

      activeTimerId = window.setTimeout(() => {
        if (disposed) return;
        awaitingResponse = false;

        if (!respondedThisTrial) {
          if (currentIsTarget) {
            trials.push({ isTarget: true, correct: false, rtMs: null, errorType: 'omission' });
            feedbackText = '漏掉目標了，放輕鬆看下一題';
            feedbackColor = '#B91C1C';
          } else {
            audioGateway.playTone('success');
            trials.push({ isTarget: false, correct: true, rtMs: null, errorType: 'none' });
            feedbackText = '成功忍住！';
            feedbackColor = '#047857';
          }
          statusLine.textContent = feedbackText;
        }

        clearCanvas(feedbackText);
        activeTimerId = window.setTimeout(runNextTrial, 420);
      }, stayMs);
    }

    function runNextTrial(): void {
      if (disposed) return;
      if (currentTrialIdx >= levelCfg.totalTrials) {
        visualTimer.setProgress(1);
        finishSession();
        return;
      }

      // Gentle rule reversal cue every 10 trials in Lv.3
      const shouldSwitch =
        levelCfg.reverseEvery !== null &&
        currentTrialIdx > 0 &&
        currentTrialIdx % levelCfg.reverseEvery === 0;

      visualTimer.setProgress(currentTrialIdx / levelCfg.totalTrials);
      currentTrialIdx += 1;

      if (shouldSwitch) {
        reversed = !reversed;
        updateHeader();
        feedbackColor = '#005A8D';
        clearCanvas('規則反轉囉！改點另一種圖形');
        statusLine.textContent = reversed
          ? '🔄 溫和提醒：現在改點【朱紅星形】，橘色圓形忍住！'
          : '🔄 溫和提醒：現在改回點【橘色圓形】，朱紅星形忍住！';
        activeTimerId = window.setTimeout(() => {
          if (disposed) return;
          clearCanvas();
          activeTimerId = window.setTimeout(showPresentTrial, 600);
        }, 1500);
        return;
      }

      const isi = 650 + rng.int(0, 600);
      clearCanvas();
      activeTimerId = window.setTimeout(showPresentTrial, isi);
    }

    renderLevelBar();
    updateHeader();
    statusLine.textContent = '準備好了嗎？看清楚上方規則再開始！';

    if (config.showTutorial) {
      const tutorialSvg =
        levelCfg.level === 1
          ? `<div style="font-size:1rem;font-weight:700;color:#005A8D;">醒著圓圓動物 → 輕點 ✓ ｜ 睡覺方方動物 → 忍住 ✕</div>`
          : `
        <svg viewBox="0 0 240 120" width="240" height="120" aria-hidden="true">
          <circle cx="65" cy="55" r="28" fill="#E69F00" stroke="#0F172A" stroke-width="3"/>
          <text x="65" y="106" text-anchor="middle" font-size="14" fill="#047857" font-weight="bold">✓ 輕點</text>
          <polygon points="175,27 183,46 204,46 187,58 193,78 175,66 157,78 163,58 146,46 167,46" fill="#D55E00" stroke="#0F172A" stroke-width="3"/>
          <text x="175" y="106" text-anchor="middle" font-size="14" fill="#B91C1C" font-weight="bold">✕ 忍住不按</text>
        </svg>`;
      const overlay = createTutorialOverlay('遇到目標輕輕點一下，遇到禁制訊號忍住不按！', tutorialSvg, () => {
        audioGateway.unlock();
        runNextTrial();
      });
      wrapper.appendChild(overlay);
    } else {
      runNextTrial();
    }

    return () => {
      disposed = true;
      if (activeTimerId !== null) window.clearTimeout(activeTimerId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  },
};
