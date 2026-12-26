---
trigger: glob
globs: ["src/style.css", "src/ui/**", "index.html"]
description: "WCAG 2.1 AA, low-overstimulation, native dialog, and security header rules for UI and styles."
---

# UI、樣式與無障礙規範

1. **低刺激與 WCAG 2.1 AA**：
   - 背景維持低彩度暖米白（`var(--bg): #F7F5F0`），主要文字維持高對比深炭灰（`var(--text): #1E293B`），按鈕與可點擊區域最小尺寸 `48×48px`（次要工具鈕 `>= 40px`）。
   - 保留全域 `:focus-visible` 明顯外框；不得以 `outline: none` 移除鍵盤焦點指示。
2. **動態安全**：
   - 禁止新增任何 `>= 3 Hz` 之 `@keyframes` 閃爍。
   - 位移與縮放動畫一律採 opt-in `@media (prefers-reduced-motion: no-preference)` 並尊重 `html[data-reduced-motion="true"]`；禁止全域套用 `animation-duration: 0.01ms`。
3. **原生 `<dialog>` 規範**：
   - 模態視窗優先使用原生 `<dialog>` 搭配 `showModal()`，**禁止**加上冗餘 `role="dialog"` 或 `aria-modal`。
   - 須為 `dialog:modal` 與 `dialog::backdrop` 設定 `overscroll-behavior: contain`（`::backdrop` 需加 `overflow: hidden`）；`closedby` 須留意 Safari fallback。
4. **安全標頭與外部連結**：
   - `index.html` 須維持嚴格 `Content-Security-Policy`（腳本、字體、連線、Worker 全數 `'self'`）與 `Referrer-Policy`。
   - 所有外部說明連結須加 `target="_blank" rel="noopener noreferrer"`，且禁止載入外部字體或追蹤腳本。
