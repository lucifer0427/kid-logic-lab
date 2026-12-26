---
name: kid-logic-release-gate
description: "Runs the pre-launch release gate for Kid Logic Lab before merging to main or deploying to GitHub Pages, executing all 6 compliance gates, Vitest unit tests, TypeScript check, Vite PWA build, dist size verification (< 30 MB), and the blueprint 20-item checklist. Use when preparing a release, PR merge, or deployment. Don't use for routine exploratory coding or writing new game mechanics."
---

# Kid Logic Lab 上線前總檢核與 GitHub Pages 發布守門

執行本技能時，先對照 [pre-launch-20-checks.md](./references/pre-launch-20-checks.md)，並依序完成全部自動化與人工驗證。

## 發布守門流程

1. 執行六閘門自動檢核：
   ```bash
   node scripts/compliance-check.mjs --help
   npm run check:compliance
   ```
2. 執行單元測試與嚴格型別打包：
   ```bash
   npm test
   npm run build
   node scripts/compliance-check.mjs --dist
   ```
3. 確認 `dist/` 總體積遠低於 30 MB（GitHub Pages 建議控管門檻），且 `dist/` 內含 `rating-0plus.svg` 與 `THIRD_PARTY_LICENSES.txt`。
4. 建議以本機預覽（`npm run preview`）搭配瀏覽器驗證：
   - DevTools Console 無 CSP 違規、Network 零外部域名請求。
   - 首頁清晰顯示 `48×48px` `0+` 普遍級圖示、法定警語、3010 提醒與非醫療免責聲明。
   - 隱私彈窗與儀表板「一鍵清除所有本機紀錄」可徹底清空 `localStorage` 與 `IndexedDB`。
5. 若規劃對台灣國小、教師研習或家長社群大規模公開推廣，提醒使用者於宣傳前向數位產業署 `gamerating.adi.gov.tw` 確認個人非營利作品分級登錄要求。
6. 文末輸出判定結果：`[PASS - 可部署]` 或 `[BLOCK - 須修復 N 項 Blocker]`。
