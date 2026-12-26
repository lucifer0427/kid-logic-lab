import { CognitiveAxis, SessionRecord } from '../engine/types';
import { APP_BUILD_DATE, APP_VERSION } from '../engine/version';
import { getAllSessions } from '../storage/db';
import { clearAllLocalData } from '../storage/clearAll';
import { exportSessionsJson, importSessionsJson } from '../storage/jsonBackup';
import { loadPersonalBests } from '../storage/personalBest';
import { loadPrefs } from '../storage/prefs';
import { DEFAULT_ASI_CALIBRATION } from '../telemetry/calibration';
import { showConfirmDialog } from '../ui/components/ConfirmDialog';
import { escapeHtml } from '../ui/escapeHtml';

const AXES: { key: CognitiveAxis; label: string }[] = [
  { key: 'attentionStability', label: '專注穩定 (ASI)' },
  { key: 'impulseInhibition', label: '衝動抑制' },
  { key: 'workingMemory', label: '工作記憶' },
  { key: 'deductiveReasoning', label: '演繹推論' },
  { key: 'strategicPlanning', label: '策略規劃' },
];

function computeRadarAverages(sessions: SessionRecord[]): Record<CognitiveAxis, number> {
  const sums: Record<CognitiveAxis, number> = {
    attentionStability: 0,
    impulseInhibition: 0,
    workingMemory: 0,
    deductiveReasoning: 0,
    strategicPlanning: 0,
  };
  const counts: Record<CognitiveAxis, number> = {
    attentionStability: 0,
    impulseInhibition: 0,
    workingMemory: 0,
    deductiveReasoning: 0,
    strategicPlanning: 0,
  };

  for (const s of sessions) {
    for (const ax of AXES) {
      const val = s.axisScores[ax.key];
      if (typeof val === 'number') {
        sums[ax.key] += val;
        counts[ax.key] += 1;
      }
    }
  }

  const out = { ...sums };
  for (const ax of AXES) {
    out[ax.key] = counts[ax.key] > 0 ? Math.round(sums[ax.key] / counts[ax.key]) : 0;
  }
  return out;
}

function renderRadarSvg(scores: Record<CognitiveAxis, number>): string {
  const cx = 160;
  const cy = 150;
  const maxR = 95;
  const n = AXES.length;

  const pointAt = (idx: number, ratio: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / n;
    return [cx + Math.cos(angle) * maxR * ratio, cy + Math.sin(angle) * maxR * ratio];
  };

  const rings = [0.25, 0.5, 0.75, 1]
    .map((r) => {
      const pts = AXES.map((_, i) => pointAt(i, r).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#CBD5E1" stroke-width="1"/>`;
    })
    .join('');

  const spokes = AXES.map((ax, i) => {
    const [x, y] = pointAt(i, 1);
    const [lx, ly] = pointAt(i, 1.24);
    return `
      <line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#CBD5E1" stroke-width="1"/>
      <text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="600" fill="#1E293B">
        ${ax.label}
      </text>
    `;
  }).join('');

  const dataPts = AXES.map((ax, i) => pointAt(i, Math.max(0.08, scores[ax.key] / 100)).join(',')).join(' ');

  return `
    <svg viewBox="0 0 320 300" class="radar-svg" aria-label="五軸認知指標雷達圖">
      ${rings}
      ${spokes}
      <polygon points="${dataPts}" fill="rgba(0, 114, 178, 0.28)" stroke="#0072B2" stroke-width="2.5"/>
    </svg>
  `;
}

function renderTrendSvg(sessions: SessionRecord[]): string {
  const recent = [...sessions].slice(-15);
  if (recent.length < 2) {
    return '<p class="muted">累積至少 2 次練習後即可顯示 ASI 進步趨勢折線圖。</p>';
  }

  const w = 360;
  const h = 160;
  const padL = 32;
  const padR = 14;
  const padT = 16;
  const padB = 24;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const toX = (i: number) => padL + (i / (recent.length - 1)) * innerW;
  const toY = (val: number) => padT + innerH - (Math.max(0, Math.min(100, val)) / 100) * innerH;

  const asiPts = recent.map((s, i) => `${toX(i).toFixed(1)},${toY(s.metrics.asi).toFixed(1)}`).join(' ');
  const accPts = recent.map((s, i) => `${toX(i).toFixed(1)},${toY(s.metrics.accuracy * 100).toFixed(1)}`).join(' ');

  const dots = recent
    .map(
      (s, i) =>
        `<circle cx="${toX(i).toFixed(1)}" cy="${toY(s.metrics.asi).toFixed(1)}" r="3.5" fill="#0072B2"/>`,
    )
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" class="trend-svg" aria-label="ASI 與正確率趨勢折線圖">
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + innerH}" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="${padL}" y1="${padT + innerH}" x2="${padL + innerW}" y2="${padT + innerH}" stroke="#CBD5E1" stroke-width="1"/>
      <text x="4" y="${padT + 4}" font-size="10" fill="#475569">100</text>
      <text x="10" y="${padT + innerH}" font-size="10" fill="#475569">0</text>
      <polyline points="${accPts}" fill="none" stroke="#007A59" stroke-width="2" stroke-dasharray="4 3"/>
      <polyline points="${asiPts}" fill="none" stroke="#0072B2" stroke-width="2.5"/>
      ${dots}
    </svg>
    <div style="display:flex;gap:14px;justify-content:center;font-size:0.8rem;">
      <span style="color:#0072B2;font-weight:600;">● 專注穩定度 (ASI)</span>
      <span style="color:#007A59;font-weight:600;">┈ 正確率 (%)</span>
    </div>
  `;
}

export async function renderDashboard(
  container: HTMLElement,
  onBack: () => void,
  gameTitles?: Readonly<Record<string, string>>,
  onResetAll?: () => void,
): Promise<void> {
  const sessions = await getAllSessions();
  const sorted = [...sessions].sort((a, b) => b.timestamp - a.timestamp);
  const chronological = [...sessions].sort((a, b) => a.timestamp - b.timestamp);
  const averages = computeRadarAverages(sorted);
  const pbMap = loadPersonalBests();
  const pbEntries = Object.values(pbMap).sort((a, b) => b.updatedAt - a.updatedAt);

  const pbHtml =
    pbEntries.length === 0
      ? '<p class="muted">尚無專項個人最佳紀錄（完成舒爾特、Stroop 或 N-Back 後自動記錄於本機，只與自己比對）。</p>'
      : `<div class="pb-grid">${pbEntries
          .map(
            (e) => `
          <div class="pb-card">
            <span class="pb-label">${escapeHtml(e.label)}</span>
            <strong class="pb-val">${e.value}${escapeHtml(e.unit)}</strong>
            <span class="muted" style="font-size:0.75rem;">更新：${new Date(e.updatedAt).toLocaleDateString('zh-TW')}</span>
          </div>`,
          )
          .join('')}</div>`;

  const recentRows = sorted.slice(0, 10)
    .map((s) => {
      const dateStr = new Date(s.timestamp).toLocaleString('zh-TW', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      const gameTitle = escapeHtml(gameTitles?.[s.gameId] ?? s.gameId);
      return `
        <tr>
          <td>${dateStr}</td>
          <td>${gameTitle}</td>
          <td>Lv.${s.level}</td>
          <td>${s.metrics.asi}</td>
          <td>${Math.round(s.metrics.accuracy * 100)}%</td>
          <td>${s.metrics.cvRt}</td>
        </tr>
      `;
    })
    .join('');

  const prefs = loadPrefs();
  const displayOwner = prefs.nickname ? `${escapeHtml(prefs.nickname)} 的` : '';

  container.innerHTML = `
    <section class="dashboard-view">
      <div class="dashboard-header">
        <div>
          <h2>${displayOwner}師長本地學習儀表板</h2>
          <p class="muted">所有資料僅儲存於本機 IndexedDB 與 localStorage，零個資、零雲端傳輸。・版本 v${APP_VERSION}（更新：${APP_BUILD_DATE}）</p>
        </div>
        <button type="button" class="btn btn-outline" id="dash-back">返回遊戲</button>
      </div>

      <div class="dashboard-grid">
        <div class="card">
          <h3>五軸認知表現總覽（累積 ${sorted.length} 次）</h3>
          ${renderRadarSvg(averages)}
          <p class="muted" style="font-size:0.82rem;margin:8px 0 0;">僅供日常練習參考，不作為同儕比較或能力評鑑依據。</p>
        </div>
        <div class="card">
          <h3>近期 ASI 與正確率趨勢（近 15 次）</h3>
          ${renderTrendSvg(chronological)}
          <p class="muted" style="font-size:0.82rem;margin:8px 0 0;">建議搭配不同日期的多筆紀錄觀察自我變化，僅供日常練習參考。</p>
        </div>
        <div class="card">
          <h3>單機資料備份與管理</h3>
          <p class="muted">支援將學習紀錄、徽章與個人最佳紀錄匯出為 JSON 檔，於其他裝置匯入檢視。</p>
          <div class="backup-actions">
            <button type="button" class="btn btn-primary" id="btn-export">匯出 JSON 紀錄</button>
            <label class="btn btn-outline file-label">
              匯入 JSON 紀錄
              <input type="file" id="input-import" accept="application/json" hidden />
            </label>
            <button type="button" class="btn btn-danger" id="btn-clear">一鍵清除所有本機紀錄</button>
          </div>
          <p class="status-msg" id="dash-status"></p>
        </div>
      </div>

      <div class="card">
        <h3>自我進步與個人最佳紀錄（只與自己比對）</h3>
        ${pbHtml}
      </div>

      <details class="card formula-details">
        <summary class="formula-summary">指標計算公式與範式來源說明（展開查看）</summary>
        <div class="formula-content">
          <p>
            <strong>專注穩定度（ASI，0–100）：</strong>
            <code>ASI = 100 × accuracy × exp(-(α × CV_RT + β × fatigueDelta))</code>
          </p>
          <ul class="compliance-list">
            <li><code>accuracy</code>：本局正確試次數 ÷ 總試次數（0–1）。</li>
            <li><code>CV_RT</code>：有效且正確目標試次之反應時間標準差 ÷ 平均反應時間（數值越低代表節奏越穩定）。</li>
            <li><code>fatigueDelta</code>：後半局錯誤數高於前半局的增幅比例，下限為 0。</li>
            <li><strong>目前工程預設權重：</strong><code>α = ${DEFAULT_ASI_CALIBRATION.alpha}</code>、<code>β = ${DEFAULT_ASI_CALIBRATION.beta}</code>（屬網站設計之預設參數，尚未建立跨校學童常模，僅供日常練習參考，不具評估或鑑別用途）。</li>
          </ul>
          <p style="margin:10px 0 6px;"><strong>經典認知範式文獻參考與改編限制：</strong></p>
          <ul class="compliance-list">
            <li><strong>Stroop 干擾：</strong>Stroop, J. R. (1935). Studies of interference in serial verbal reactions. <em>Journal of Experimental Psychology</em>, 18(6), 643–662.</li>
            <li><strong>Flanker 側抑制：</strong>Eriksen, B. A., &amp; Eriksen, C. W. (1974). Effects of noise letters upon the identification of a target letter. <em>Perception &amp; Psychophysics</em>, 16(1), 143–149.</li>
            <li><strong>Simon 空間衝突：</strong>Simon, J. R., &amp; Rudell, A. P. (1967). Auditory S-R compatibility. <em>Journal of Applied Psychology</em>, 51(3), 300–304.</li>
            <li><strong>Go / No-Go・SART：</strong>Robertson, I. H. et al. (1997). “Oops!”: Performance correlates of everyday attentional failures. <em>Neuropsychologia</em>, 35(6), 747–758.</li>
            <li><strong>AX-CPT 脈絡維持：</strong>Rosvold, H. E. et al. (1956). A continuous performance test of brain damage. <em>Journal of Consulting Psychology</em>, 20(5), 343–350.</li>
            <li><strong>N-Back 工作記憶更新：</strong>Kirchner, W. K. (1958). Age differences in short-term retention of rapidly changing information. <em>Journal of Experimental Psychology</em>, 55(4), 352–358.</li>
            <li><strong>DCCS 規則切換：</strong>Zelazo, P. D. (2006). The Dimensional Change Card Sort (DCCS): a method of assessing executive function in children. <em>Nature Protocols</em>, 1(1), 297–301.</li>
            <li><strong>Corsi 視覺空間記憶：</strong>Corsi, P. M. (1972). <em>Human memory and the medial temporal region of the brain</em> (Doctoral dissertation, McGill University).</li>
            <li><strong>Raven 矩陣推理：</strong>Raven, J. C. (1936). <em>Progressive Matrices</em> (classic perceptual analogy series).</li>
            <li><strong>限制說明：</strong>本站僅參考上述經典公開任務概念進行遊戲化簡化改編，並非標準化心理測驗工具；網頁裝置的螢幕尺寸、觸控延遲與環境干擾皆會影響反應時間，分數僅供親子日常練習參考。</li>
          </ul>
        </div>
      </details>

      <div class="card">
        <h3>近期練習明細</h3>
        ${
          sorted.length === 0
            ? '<p class="muted">尚無練習紀錄，完成一次遊戲後即可在此檢視 ASI 與反應變異指標。</p>'
            : `
          <div class="table-wrap">
            <table class="history-table">
              <thead>
                <tr>
                  <th>時間</th>
                  <th>遊戲</th>
                  <th>階梯</th>
                  <th>ASI 指數</th>
                  <th>正確率</th>
                  <th>CV_RT</th>
                </tr>
              </thead>
              <tbody>${recentRows}</tbody>
            </table>
          </div>`
        }
      </div>
    </section>
  `;

  container.querySelector('#dash-back')?.addEventListener('click', onBack);

  const statusEl = container.querySelector('#dash-status') as HTMLElement;

  container.querySelector('#btn-export')?.addEventListener('click', async () => {
    const json = await exportSessionsJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kid-logic-lab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    statusEl.textContent = '已匯出 JSON 學習紀錄檔（含徽章、階梯進度與個人最佳紀錄）。';
  });

  container.querySelector('#input-import')?.addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const confirmed = await showConfirmDialog({
      title: '確認匯入 JSON 備份檔？',
      message: `即將匯入「${file.name}」。匯入作業會合併或覆寫本機儲存的學習紀錄與偏好設定，建議先點選「匯出 JSON 紀錄」保留目前備份。`,
      confirmLabel: '確定匯入',
    });
    if (!confirmed) {
      input.value = '';
      statusEl.textContent = '已取消匯入，本機紀錄未變更。';
      return;
    }
    try {
      const text = await file.text();
      const count = await importSessionsJson(text);
      statusEl.textContent = `成功匯入 ${count} 筆紀錄，重新整理畫面...`;
      await renderDashboard(container, onBack, gameTitles, onResetAll);
    } catch (err) {
      statusEl.textContent = err instanceof Error ? err.message : '匯入失敗';
      input.value = '';
    }
  });

  container.querySelector('#btn-clear')?.addEventListener('click', async () => {
    const confirmed = await showConfirmDialog({
      title: '清除所有本機紀錄？',
      message: '此操作將徹底刪除本裝置上儲存的學習紀錄（IndexedDB）、暱稱、徽章、個人最佳紀錄、護眼計時與偏好設定（localStorage），建議先匯出 JSON 備份。',
      confirmLabel: '確定全部清除',
      destructive: true,
    });
    if (!confirmed) return;
    await clearAllLocalData();
    if (onResetAll) {
      onResetAll();
    } else {
      await renderDashboard(container, onBack, gameTitles);
    }
  });
}
