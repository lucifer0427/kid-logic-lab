# WCAG 2.1 AA 與反過度刺激檢核基準

## 視覺與生理安全
- **背景與字色**：暖米白 `--bg: #F7F5F0`、卡片 `--surface: #FFFFFF`、主文字 `--text: #1E293B`、輔助文字 `--muted: #475569`。
- **對比度門檻**：一般文字 `>= 4.5:1`，按鈕文字與大字 `>= 3:1`。
- **防光敏閃爍（WCAG 2.3.1）**：禁止任何亮度劇烈變化或頻率 `>= 3 Hz` 之閃爍／全螢幕白閃。
- **減少動態（WCAG 2.3.3）**：位移／縮放動畫採 `@media (prefers-reduced-motion: no-preference)` 且尊重 `html[data-reduced-motion="true"]`；保留色彩回饋，禁用全域 `animation-duration: 0.01ms`。

## 操作與無障礙
- **觸控區域**：主要按鈕 `>= 48×48px`，次要快選鈕 `>= 40px`；按鈕間距充足避免國小學童誤觸。
- **鍵盤導覽**：保留全域 `:focus-visible`（`3px solid var(--primary)`），所有對話框可正常透過鍵盤操作。
- **原生 `<dialog>`**：使用 `showModal()`，不重複加 `role="dialog"` / `aria-modal`；`dialog:modal` 與 `dialog::backdrop` 設定 `overscroll-behavior: contain`（`::backdrop` 需加 `overflow: hidden`）。
- **色覺友善雙重編碼**：顏色辨別皆須疊加形狀、符號或文字標籤（Okabe-Ito 調色盤）。

## 行為倫理與護眼 3010
- **禁止暗黑模式**：無抽卡轉蛋、無隨機保底獎池、無每日斷簽懲罰、無製造焦慮的紅字倒數。
- **規律用眼 3010**：累計 15 分鐘給予溫和伸展提示、累計 30 分鐘進入 10 分鐘望遠凝視休息鎖定畫面。
