import { escapeHtml } from '../escapeHtml';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

/**
 * Accessible native <dialog> confirmation modal (replaces window.confirm).
 * Uses showModal() for top-layer inertness, focus management, and Esc dismissal.
 */
export function showConfirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog confirm-dialog';
    const titleId = `confirm-title-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    dialog.setAttribute('aria-labelledby', titleId);

    dialog.innerHTML = `
      <form method="dialog" class="dialog-body">
        <h1 id="${titleId}" class="dialog-title">${escapeHtml(options.title)}</h1>
        <p class="dialog-text">${escapeHtml(options.message)}</p>
        <div class="dialog-actions">
          <button type="submit" value="cancel" class="btn btn-outline" autofocus>
            ${escapeHtml(options.cancelLabel ?? '取消')}
          </button>
          <button type="submit" value="confirm" class="btn ${options.destructive ? 'btn-danger' : 'btn-primary'}">
            ${escapeHtml(options.confirmLabel)}
          </button>
        </div>
      </form>
    `;

    dialog.addEventListener('close', () => {
      const confirmed = dialog.returnValue === 'confirm';
      dialog.returnValue = '';
      dialog.remove();
      resolve(confirmed);
    });

    document.body.appendChild(dialog);
    dialog.showModal();
  });
}
