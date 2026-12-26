---
trigger: always_on
description: "Non-negotiable Taiwan EdTech legal, child privacy, anti-overstimulation, and licensing invariants for Kid Logic Lab."
---

# Kid Logic Lab 不可妥協紅線（Always-On Invariants）

1. **禁止誇大與不當宣稱（零容忍）**：
   - 全專案（含 UI 文案、HTML Meta、程式碼註解、測試與 `README.md`）僅能定位為「一般教育益智與視覺觀察互動小遊戲」，嚴禁出現任何病名、症狀縮寫、評估或處置詞彙（詳見 `scripts/compliance-check.mjs` 閘門 1 清單）。
   - 唯一例外：經稽核之負向免責聲明句，僅限於 `src/ui/components/SiteFooter.ts` 與 `README.md` 並明確加上 `compliance-disclaimer-line` 標記。
2. **嚴格零外洩（Local-First）與 CSP**：
   - 禁止載入任何外部 CDN（如 `googleapis`、`gstatic`、`unpkg`、`jsdelivr`）、統計追蹤碼、廣告 SDK 或社群外掛。
   - 所有字體、圖示與靜態資源必須同源提供（或使用裝置系統字體）；`index.html` 須維持嚴格 `Content-Security-Policy` 與 `Referrer-Policy`。
   - `localStorage` 與 `IndexedDB` 僅存去識別化本機設定、分數與護眼計時，並提供可徹底清空兩者的「一鍵清除所有本機紀錄」。
3. **防光敏閃爍與零暗黑模式**：
   - 嚴禁頻率 `>= 3 Hz` 之閃爍特效、全螢幕白閃、3D 鏡頭晃動、抽卡轉蛋、斷簽懲罰或高壓紅字倒數。
   - 所有動態效果須尊崇 `prefers-reduced-motion` 與手動「減少動態」開關；維持國健署「規律用眼 3010」提醒與 30 分鐘休息保護。
4. **台灣繁體中文與乾淨授權鏈**：
   - 使用者介面一律使用台灣繁體中文。
   - 嚴禁導入 `GPL`、`AGPL`、`LGPL`（靜態打包）或 `CC-BY-SA` 套件與素材；保留 `CREDITS.md` 與 `public/THIRD_PARTY_LICENSES.txt`。
   - 所有變更於交付前須通過 `npm run check:compliance` 與 `npm test`。
