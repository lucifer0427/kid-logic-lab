# 專案上線前版權與法規合規 20 項自檢清單（摘自藍圖 5.2）

## 醫療紅線與文案合規
- [ ] [必過] `src/`、`public/`、`index.html`、`vite.config.ts` 與 `README.md` 通過閘門 1 掃描（僅經稽核免責行例外）。
- [ ] [必過] 起始頁與頁尾已固定顯示「非醫療用途免責聲明」。
- [ ] [必過] 對外介紹定調為免費非營利教育益智小遊戲。

## 兒少隱私與零外洩技術驗收
- [ ] [必過] Network 面板零請求發往外部字體、統計或第三方網域。
- [ ] [必過] `index.html` 已配置嚴格 `Content-Security-Policy` 且 Console 零違規錯誤。
- [ ] [必過] 無瀏覽器指紋採集；`localStorage` 與 `IndexedDB` 僅保存去識別化設定、分數與護眼計時。
- [ ] [必過] 已實測「一鍵清除所有本機紀錄」可徹底清空 `localStorage` 與 `IndexedDB` 並重置回首頁。
- [ ] [必過] 隱私聲明已誠實揭露 GitHub Pages 託管端為資安目的記錄 IP，並附 GitHub 官方隱私連結。

## 遊戲分級、反過度刺激與護眼 UX 驗收
- [ ] [必過] 起始頁與頁尾明顯標示 `0+` 普遍級圖示（`>= 45×45px`）及法定中文警語。
- [ ] [必過] 全站無 `>= 3 Hz` 閃爍特效，且 `prefers-reduced-motion` 與手動開關皆正常生效。
- [ ] [必過] 文字對比度與 `:focus-visible` 符合 WCAG 2.1 AA，平板觸控間距充足。
- [ ] [必過] 累計遊玩 15 分鐘提示、30 分鐘觸發 10 分鐘護眼休息鎖定；全站無抽卡轉蛋或斷簽懲罰。
- [ ] [建議] 對外大規模推廣前，向 `gamerating.adi.gov.tw` 確認個人非營利作品分級登錄程序。

## 版權、開源授權與 AI 產出合規
- [ ] [必過] `package-lock.json` 零 `GPL`、`AGPL`、`LGPL`、`CC-BY-SA`，已備妥 `public/THIRD_PARTY_LICENSES.txt`。
- [ ] [必過] 字體策略符合授權（系統字體零 RFN 風險；若未來自託管 OFL 字體須附 `OFL.txt` 並核對 RFN）。
- [ ] [必過] `CREDITS.md` 完整記錄素材來源（含開發期依賴 `caniuse-lite` CC-BY-4.0）。
- [ ] [必過] 人工覆核無實質近似商業遊戲之視覺或聽覺表達。

## Antigravity 工作流安全與 GitHub Pages 部署驗收
- [ ] [必過] `.agents/rules/` 與 `.agents/skills/` 通過閘門 6（合法 frontmatter、`<= 24 KB / 500 行`、無惡意下載腳本）。
- [ ] [必過] 實機（iPad Safari / Chromebook Chrome）確認首屏速度與離線 PWA 運作。
- [ ] [必過] `dist/` 總體積遠低於 1 GB（目標 `< 30 MB`），且無任何商業交易／SaaS 收費連結。
