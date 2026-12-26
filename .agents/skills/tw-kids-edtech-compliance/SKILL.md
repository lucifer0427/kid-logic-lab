---
name: tw-kids-edtech-compliance
description: "Audits Kid Logic Lab (elementary ages 6-12) for Taiwan medical-claim red lines (TFDA/Medical Devices Act), child privacy & zero-tracker CSP compliance (TW PDPA/COPPA/GDPR), MODA game rating labels, WCAG 2.1 AA anti-overstimulation UX, open-source license hygiene, and GitHub Pages readiness. Use before merging UI/copy changes, adding assets/packages, or deploying. Don't use for backend API development, adult SaaS apps, or gameplay math bugs."
---

# 台灣國小專注力遊戲合規稽核工作流

執行本技能時，先以黑盒模式檢視腳本說明：`node scripts/compliance-check.mjs --help`，再依決策樹執行對應閘門，並以「檔案路徑:行號｜違反級別（Blocker／Warning）｜修正建議」格式產出審查表。任何 `Blocker` 未修復前，禁止放行部署。

## 決策樹（決定檢核範圍）

- 變更涉及 HTML／文案／`README.md`／Meta 標籤 → 執行 `--gate 1` 與 `--gate 4`
- 變更涉及 CSS／Canvas／SVG／動畫／UI 元件 → 執行 `--gate 2`
- 變更涉及 `package.json`／字體／圖片／音效 → 執行 `--gate 3` 與 `--gate 5`
- 變更涉及 `.agents/` 規則或技能 → 執行 `--gate 6`
- 上線前總檢核（Pre-launch Audit） → 執行全部閘門 `npm run check:compliance` 與 `--dist`

## 執行步驟

1. 執行自動檢查：
   - 單一閘門：`node scripts/compliance-check.mjs --gate <1-6> --json`
   - 完整稽核：`node scripts/compliance-check.mjs --dist --json`
2. 人工複核腳本無法完全取代的項目（詳見 [tw-compliance-glossary.md](./references/tw-compliance-glossary.md)）：
   - 起始頁與頁尾是否清楚區隔一般教育益智活動與醫療器材。
   - 隱私聲明是否誠實揭露 GitHub Pages 依資安需求記錄連線 IP，並附官方隱私連結。
   - 是否無近似商業遊戲（如任天堂、寶可夢或知名桌遊）之視覺或音效表達。
3. 產出結構化審查表，文末明確判定：`[PASS - 可部署]` 或 `[BLOCK - 須修復 N 項 Blocker]`。
