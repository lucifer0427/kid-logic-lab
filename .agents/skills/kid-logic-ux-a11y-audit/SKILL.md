---
name: kid-logic-ux-a11y-audit
description: "Audits Kid Logic Lab UI, CSS, Canvas/SVG, and native dialog components for WCAG 2.1 Level AA contrast, keyboard focus-visible indicators, < 3 Hz photosensitive safety, prefers-reduced-motion compliance, 48px touch targets, colorblind dual coding, and Taiwan HPA 3010 eye-care rules. Use after styling, layout, animation, or modal changes. Don't use for backend logic, solver math, or license audits."
---

# 兒少低刺激 UX 與 WCAG 2.1 AA 專項稽核

執行本技能時，先閱讀 [wcag-anti-overstimulation.md](./references/wcag-anti-overstimulation.md)，並執行閘門 2 自動檢查。

## 稽核步驟

1. 執行 `node scripts/compliance-check.mjs --gate 2 --json`。
2. 逐項審查變更之 CSS / UI / HTML：
   - 文字與互動元件是否符合 WCAG 2.1 AA 對比度（一般文字 `>= 4.5:1`、大字與 UI 邊界 `>= 3:1`）。
   - 是否維持暖米白低彩度底色（`#F7F5F0`）、無高飽和撞色或 `>= 3 Hz` 閃爍。
   - 動畫是否採 opt-in `@media (prefers-reduced-motion: no-preference)` 並尊重 `html[data-reduced-motion="true"]`。
   - 鍵盤 `:focus-visible` 是否清楚可見，主要觸控鈕是否 `>= 48×48px`。
   - 原生 `<dialog>` 是否使用 `showModal()`、無冗餘 `role="dialog"` / `aria-modal`，並含 `overscroll-behavior: contain`。
   - 色彩訊號是否皆具形狀／符號雙重編碼；是否無抽卡、斷簽懲罰或高壓紅字倒數。
3. 以「檔案路徑:行號｜違反級別（Blocker／Warning）｜修正建議」格式回報。
