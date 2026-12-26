import { escapeHtml } from '../escapeHtml';

export interface AdultGateChallenge {
  a: number;
  b: number;
  answer: number;
}

/** Generates a simple adult multiplication check (12–19 × 6–9) to guard parent/teacher actions. */
export function generateAdultGateChallenge(): AdultGateChallenge {
  const a = 12 + Math.floor(Math.random() * 8);
  const b = 6 + Math.floor(Math.random() * 4);
  return { a, b, answer: a * b };
}

/**
 * Accessible native <dialog> adult verification gate (no redundant role/aria-modal).
 * Protects parent/teacher areas and irreversible data wipes from accidental child taps.
 */
export function showAdultGate(actionLabel = '進入師長功能'): Promise<boolean> {
  return new Promise((resolve) => {
    const challenge = generateAdultGateChallenge();
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog adult-gate-dialog';
    const titleId = `adult-gate-title-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    dialog.setAttribute('aria-labelledby', titleId);

    dialog.innerHTML = `
      <form method="dialog" class="dialog-body" id="adult-gate-form">
        <h1 id="${titleId}" class="dialog-title">家長與師長驗證</h1>
        <p class="dialog-text">
          為了避免小朋友誤觸，請大人協助計算以下題目後「${escapeHtml(actionLabel)}」：
        </p>
        <div class="adult-gate-problem" aria-live="polite">${challenge.a} × ${challenge.b} ＝ ?</div>
        <label class="adult-gate-label" for="adult-gate-input">請輸入答案</label>
        <input
          type="number"
          inputmode="numeric"
          id="adult-gate-input"
          class="nickname-input adult-gate-input"
          autocomplete="off"
          placeholder="例如 72"
          autofocus
        />
        <p class="status-msg adult-gate-error" id="adult-gate-error" aria-live="assertive"></p>
        <div class="dialog-actions">
          <button type="submit" value="cancel" class="btn btn-outline" formnovalidate>取消</button>
          <button type="submit" value="confirm" class="btn btn-primary" id="adult-gate-submit">確認驗證</button>
        </div>
      </form>
    `;

    const inputEl = dialog.querySelector('#adult-gate-input') as HTMLInputElement;
    const errorEl = dialog.querySelector('#adult-gate-error') as HTMLElement;
    const form = dialog.querySelector('#adult-gate-form') as HTMLFormElement;
    let passed = false;

    form.addEventListener('submit', (e) => {
      const submitter = e.submitter as HTMLButtonElement | null;
      if (submitter?.value === 'cancel') {
        passed = false;
        return;
      }
      const raw = inputEl.value.trim();
      const val = Number(raw);
      if (raw === '' || !Number.isFinite(val) || val !== challenge.answer) {
        e.preventDefault();
        errorEl.textContent = '答案不太對喔，請大人再算一次。';
        inputEl.select();
        return;
      }
      passed = true;
    });

    dialog.addEventListener('cancel', () => {
      passed = false;
    });

    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      dialog.remove();
      resolve(passed);
    });

    document.body.appendChild(dialog);
    dialog.showModal();
  });
}
