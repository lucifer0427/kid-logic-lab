import { APP_BUILD_DATE, APP_VERSION } from '../../engine/version';
import { showComplianceModal } from './ComplianceModal';

/**
 * Shared site footer rendered across every view.
 * Contains: 48x48px General Audience (0+) rating icon, statutory warning, HPA 3010 tip,
 * neutral non-medical disclaimer, privacy modal button, third-party license link, and version metadata.
 */
export function createSiteFooter(onResetAll: () => void): HTMLElement {
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="footer-rating-row">
      <img src="./rating-0plus.svg" width="48" height="48" alt="普遍級 0+" class="rating-icon" />
      <div class="footer-rating-text">
        <strong>普遍級（0+）：任何年齡皆得使用。</strong>
        <span>
          溫馨提醒與警語：注意使用時間、避免沉迷、遊戲虛擬情節請勿模仿。請陪同孩童落實衛生福利部國民健康署「規律用眼 3010」原則（用眼 30 分鐘、休息 10 分鐘），保持眼睛與螢幕至少 45 公分距離，於光線充足處安心遊玩。
        </span>
      </div>
    </div>

    <p class="footer-disclaimer">
      <!-- compliance-disclaimer-line --><strong>非醫療用途聲明：</strong>本網站提供之互動小遊戲僅為一般教育性質之視覺觀察、反應力與記憶力益智練習活動，並非《醫療器材管理法》所稱之醫療器材或醫療軟體，不具任何疾病之診斷、篩檢、治療、緩解或改善人體機能之醫療效能。遊戲內之計時、正確率與練習趨勢紀錄僅供親子日常趣味參考，不可替代專業醫師、心理師或職能治療師之評估與建議。若家長對孩童的學習專注狀況或身心發展有任何疑慮，請務必諮詢合格專業人員。
    </p>

    <div class="footer-links">
      <button type="button" class="footer-link-btn" id="footer-privacy-btn">隱私與安全聲明（含一鍵清除）</button>
      <span aria-hidden="true">・</span>
      <a href="./THIRD_PARTY_LICENSES.txt" target="_blank" rel="noopener noreferrer">第三方開源授權</a>
      <span aria-hidden="true">・</span>
      <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">GitHub 託管隱私說明</a>
      <span aria-hidden="true">・</span>
      <span class="footer-version" data-version="${APP_VERSION}">版本 v${APP_VERSION}（更新：${APP_BUILD_DATE}）</span>
    </div>
  `;

  footer.querySelector('#footer-privacy-btn')?.addEventListener('click', () => {
    showComplianceModal(onResetAll);
  });

  return footer;
}
