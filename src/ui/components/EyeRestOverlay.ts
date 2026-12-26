export interface EyeRestOverlayController {
  updateRemaining(remainingMs: number): void;
  close(): void;
}

/**
 * 10-minute gentle eye-care rest modal aligned with Taiwan HPA 3010 rule
 * (30 min screen time -> 10 min rest, view >= 45cm away).
 * Blocks accidental Esc dismissal and offers a low-key 2-step parent early exit.
 */
export function showEyeRestOverlay(
  initialRemainingMs: number,
  onEarlyUnlock: () => void,
): EyeRestOverlayController {
  const dialog = document.createElement('dialog');
  dialog.className = 'app-dialog eye-rest-dialog';
  dialog.setAttribute('closedby', 'none');
  const titleId = `eye-rest-title-${Date.now()}`;
  dialog.setAttribute('aria-labelledby', titleId);

  let confirmStepOpen = false;

  const formatRemaining = (ms: number): string => {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min} 分 ${String(sec).padStart(2, '0')} 秒`;
  };

  dialog.innerHTML = `
    <div class="dialog-body eye-rest-body">
      <div class="eye-rest-icon" aria-hidden="true">🌿</div>
      <h1 id="${titleId}" class="dialog-title">眼睛休息時間到囉（3010 護眼原則）</h1>
      <p class="dialog-text">
        你今天已經專心練習 30 分鐘了，很棒喔！現在請起身看看遠方（6 公尺以外的景物）、轉轉肩膀、喝口水，讓眼睛放鬆 10 分鐘。
      </p>
      <div class="eye-rest-countdown" id="eye-rest-remaining">${formatRemaining(initialRemainingMs)}</div>
      <p class="muted" style="font-size:0.85rem;margin:0;">提醒：平常使用螢幕請保持至少 45 公分距離，並在光線充足處遊玩。</p>
      <div class="eye-rest-parent-row">
        <button type="button" class="btn btn-outline btn-sm" id="btn-parent-unlock-step1">
          家長確認提早結束休息
        </button>
        <button type="button" class="btn btn-danger btn-sm" id="btn-parent-unlock-step2" hidden>
          再次確認（由家長操作）
        </button>
      </div>
    </div>
  `;

  // Prevent accidental Esc dismissal while break is active
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
  });

  const remEl = dialog.querySelector('#eye-rest-remaining') as HTMLElement;
  const step1Btn = dialog.querySelector('#btn-parent-unlock-step1') as HTMLButtonElement;
  const step2Btn = dialog.querySelector('#btn-parent-unlock-step2') as HTMLButtonElement;

  step1Btn.addEventListener('click', () => {
    if (confirmStepOpen) return;
    confirmStepOpen = true;
    step1Btn.textContent = '請再按右側確認鈕解除：';
    step2Btn.hidden = false;
  });

  step2Btn.addEventListener('click', () => {
    onEarlyUnlock();
    dialog.close();
  });

  let targetEndMs = Date.now() + Math.max(0, initialRemainingMs);
  const tickTimerId = window.setInterval(() => {
    const rem = Math.max(0, targetEndMs - Date.now());
    remEl.textContent = formatRemaining(rem);
    if (rem <= 0) {
      window.clearInterval(tickTimerId);
    }
  }, 1000);

  dialog.addEventListener('close', () => {
    window.clearInterval(tickTimerId);
    dialog.returnValue = '';
    dialog.remove();
  });

  document.body.appendChild(dialog);
  dialog.showModal();

  return {
    updateRemaining(remainingMs: number) {
      targetEndMs = Date.now() + Math.max(0, remainingMs);
      remEl.textContent = formatRemaining(remainingMs);
    },
    close() {
      window.clearInterval(tickTimerId);
      if (dialog.open) dialog.close();
    },
  };
}
