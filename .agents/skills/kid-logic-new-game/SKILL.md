---
name: kid-logic-new-game
description: "Guides creating or upgrading cognitive mini-games in Kid Logic Lab under src/games/, enforcing GameModule interface, SeededRng determinism, Okabe-Ito dual coding, low-overstimulation tutorials, optional extraMetrics/pbSummary, quick level switching, and Vitest unit tests. Use when adding a new game or refactoring an existing game module. Don't use for CSS-only styling tweaks, CI workflows, or legal compliance audits."
---

# Kid Logic Lab 新增／升級認知遊戲標準作業程序（SOP）

執行本技能時，先閱讀 [game-module-checklist.md](./references/game-module-checklist.md)，再依序完成以下步驟。

## 實作步驟

1. **設計純函式核心**：將題目生成、計分調整、難度轉換或統計計算抽離為可匯出之純函式，並強制使用 `SeededRng(config.seed)`（禁止 `Math.random()`）。
2. **遵循 `GameModule` 與分齡參數**：
   - 依低（`junior`）／中（`middle`）／高（`senior`）歸入對應目錄。
   - 若屬五大核心實證範式，須提供「低／中／高」手動快速難度切換，並控制單局於 1–3 分鐘內。
   - 使用 `OKABE_ITO_PALETTE` 與形狀／文字雙重編碼，並透過 `audioGateway.playTone('gentle')` 提供無懲罰回饋。
   - 在 `mount()` 回傳之 cleanup 函式清除所有計時器與 `window` 監聽，並以 `disposed` 保護非同步回呼。
3. **擴充結算指標與個人紀錄**：任務專屬統計填入選填 `extraMetrics`；若具自我突破意義，填入選填 `pbSummary`（只與本機歷史自己比對）。
4. **註冊與更新計數**：
   - `src/engine/types.ts`（`GameId` 與 `ALL_GAME_IDS`）
   - `src/main.ts`（`GAMES`、必要時加入 `FOCUS_GAME_IDS`、搜尋佔位字總數）
   - `src/storage/engagement.ts`（每日任務池與靜態圖鑑徽章，選填）
   - `README.md` 與 `tests/core.test.ts`（更新遊戲總數斷言）
5. **驗證**：
   - 在 `tests/` 新增純函式單元測試
   - 依序執行 `npm run check:compliance`、`npm test` 與 `npm run build`
