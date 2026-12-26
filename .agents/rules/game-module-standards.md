---
trigger: glob
globs: ["src/games/**"]
description: "Engineering standards for Kid Logic Lab game modules under src/games/."
---

# 遊戲模組工程規範（`src/games/**`）

1. **確定性與型別安全**：
   - 一律使用 `SeededRng(config.seed)` 產生題目序列，禁止直接使用 `Math.random()` 生成題目內容。
   - 嚴格符合 `GameModule` 介面；於 `mount()` 回傳之 cleanup 函式中清除所有 `setTimeout`、`setInterval`、`requestAnimationFrame` 與 `window` 事件監聽，並以 `disposed` 旗標防止非同步回呼操作已卸載 DOM。
2. **色覺友善與低門檻**：
   - 凡涉及顏色辨別，必須疊加形狀、符號或文字雙重編碼（優先使用 `src/ui/theme/okabeIto.ts`）。
   - 提供簡潔低閱讀門檻之 `createTutorialOverlay`，避免負面懲罰音效（誤按一律採 `audioGateway.playTone('gentle')`）。
3. **單局節奏與指標**：
   - 單局預設控制在 1–3 分鐘內；核心五大範式遊戲須提供「低／中／高」手動難度快速切換。
   - 任務專屬指標請填入選填 `extraMetrics`，本機個人最佳紀錄請填入選填 `pbSummary`（只與自己比對，不排名他人）。
4. **純函式可測試性**：
   - 計分、題目生成、狀態轉換與驗證邏輯應抽離為可匯出之純函式，並於 `tests/` 撰寫 Vitest 單元測試。
