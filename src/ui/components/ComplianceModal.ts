import { clearAllLocalData } from '../../storage/clearAll';
import { showAdultGate } from './AdultGateModal';
import { showConfirmDialog } from './ConfirmDialog';

function attachLightDismissFallback(dialog: HTMLDialogElement): void {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const isOutside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) dialog.close();
  });
}

/**
 * Native <dialog> displaying the Child Privacy & Zero-Tracking Statement (template 2),
 * GitHub Pages hosting IP log disclosure, attribution links, and one-click local data wipe.
 */
export function showComplianceModal(onResetAll: () => void): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'app-dialog compliance-dialog';
  dialog.setAttribute('closedby', 'any');
  const titleId = `compliance-title-${Date.now()}`;
  dialog.setAttribute('aria-labelledby', titleId);

  dialog.innerHTML = `
    <div class="dialog-body">
      <div class="dialog-header-row">
        <h1 id="${titleId}" class="dialog-title">隱私與安全・素材致謝</h1>
        <form method="dialog">
          <button type="submit" value="close" class="btn btn-outline" aria-label="關閉視窗">關閉</button>
        </form>
      </div>

      <section class="compliance-section">
        <h2>兒少隱私保護與零個資收集聲明</h2>
        <ol class="compliance-list">
          <li>
            <strong>零帳號、零追蹤、零上傳：</strong>本網站專為國小學童設計，無須註冊或登入，不收集學童或家長之姓名、生日、電子郵件、聯絡方式、照片、語音或任何可直接識別身分之個人資料；全站亦未嵌入 Google Analytics、廣告追蹤碼、社群外掛或外部字體伺服器連線（所有介面資源皆由本站同源提供）。
          </li>
          <li>
            <strong>純本機進度儲存：</strong>學童的難度偏好、減少動態設定、個人最佳紀錄與練習成績（正確率與反應時間）僅儲存於您目前使用的平板或電腦瀏覽器本機空間（<code>localStorage</code> 與 <code>IndexedDB</code>），絕不傳送至任何遠端伺服器或第三方。
          </li>
          <li>
            <strong>靜態網站託管伺服器說明：</strong>本網站部署於 GitHub, Inc. 提供之 GitHub Pages 靜態託管服務。當您瀏覽本網站時，GitHub 伺服器會基於網路安全與防禦攻擊之必要目的自動記錄訪客的連線 IP 位址（詳見
            <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">GitHub 隱私聲明</a>）。本專案開發者無法存取、調閱或將該等連線紀錄與任何使用者資料進行關聯。
          </li>
        </ol>
      </section>

      <section class="compliance-section">
        <h2>素材與開源授權致謝</h2>
        <p class="dialog-text">
          本專案所有圖形與圖示皆為原創程序化 SVG／Canvas 繪製，音效由瀏覽器 Web Audio API 即時合成，字體採用裝置系統字體，無外部商業素材。相關開源套件與授權條款請查閱：
          <a href="./THIRD_PARTY_LICENSES.txt" target="_blank" rel="noopener noreferrer">第三方開源授權聲明（THIRD_PARTY_LICENSES.txt）</a>。
        </p>
      </section>

      <div class="dialog-actions dialog-actions-split">
        <button type="button" class="btn btn-danger" id="modal-btn-clear-all">一鍵清除所有本機紀錄</button>
        <form method="dialog">
          <button type="submit" value="close" class="btn btn-primary" autofocus>我了解了</button>
        </form>
      </div>
    </div>
  `;

  attachLightDismissFallback(dialog);

  dialog.querySelector('#modal-btn-clear-all')?.addEventListener('click', async () => {
    const allowed = await showAdultGate('清除所有本機紀錄');
    if (!allowed) return;
    const confirmed = await showConfirmDialog({
      title: '清除所有本機紀錄？',
      message: '此操作將徹底刪除本裝置上儲存的學習紀錄（IndexedDB）、暱稱、徽章、個人最佳紀錄、護眼計時與偏好設定（localStorage），且無法復原。',
      confirmLabel: '確定全部清除',
      destructive: true,
    });
    if (!confirmed) return;
    await clearAllLocalData();
    dialog.close();
    onResetAll();
  });

  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
    dialog.remove();
  });

  document.body.appendChild(dialog);
  dialog.showModal();
}
