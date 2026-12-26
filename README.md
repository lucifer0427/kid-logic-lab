# Kid Logic Lab｜國小學童專注力與邏輯訓練實驗室

[![Deploy to GitHub Pages](https://github.com/lucifer0427/kid-logic-lab/actions/workflows/deploy.yml/badge.svg)](https://github.com/lucifer0427/kid-logic-lab/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

> 專為 **6–12 歲國小學童** 打造的純靜態、零個資、離線優先（Offline-First PWA）**一般教育益智與視覺觀察互動小遊戲**平台，收錄 **51 款分齡益智與執行功能練習遊戲**，並針對 **教室 Chromebook / iPad 現場與家庭陪伴** 設計。

🌐 **線上立即遊玩**：[https://lucifer0427.github.io/kid-logic-lab/](https://lucifer0427.github.io/kid-logic-lab/)

---

## 核心設計原則（實證與防過度刺激紅線）

1. **五大實證認知任務忠實轉譯**
   - 依發展心理學與認知實驗範式，完整提供 **舒爾特方格**（數字／雙色交替／注音／英文、4×4 四象限底色、+2 秒／次誤觸調整後成績）、**視覺搜尋**（單特徵／雙特徵／5×5 雙目標＋柔和提示光圈）、**Go/No-Go**（分齡比例 80/20→75/25→70/30、醒睡圖示、每 10 題規則反轉）、**Stroop 干擾作業**（非文字反向配對／4 色字雙重編碼／5 色規則切換）與 **N-back**（2 短區塊適性升降階與三模態）。
2. **反過度刺激與護眼 3010**
   - 低彩度暖米白護眼底色（`#F7F5F0`）、全域 `:focus-visible`、`prefers-reduced-motion` 與手動「減少動態」開關。
   - 嚴禁抽卡轉蛋、斷簽懲罰、`>= 3 Hz` 閃爍與高壓紅字倒數；內建國健署「規律用眼 3010」（累計 15 分鐘提示、30 分鐘鎖定休息 10 分鐘）。
3. **色覺障礙友善與無文字低門檻**
   - 全面採用 **Okabe-Ito** 色盲友善調色盤，強制搭配**幾何形狀／主題圖示雙重編碼**（支援幾何實驗室／太空星際／森林昆蟲三套主題切換）。
   - 每款遊戲皆提供**無文字視覺引導（Interactive Tutorial）**，降低低年級學童的閱讀門檻。
4. **兒少隱私零外洩架構（PDPA／COPPA／GDPR 意識）**
   - 無後端伺服器、無追蹤 Cookie、無帳號登入、零外部字體或 CDN 連線；配置嚴格 `Content-Security-Policy`（`script/font/connect/worker` 全數鎖定 `'self'`）。
   - 所有進度、個人最佳紀錄（PB）與護眼計時僅存於本機 `IndexedDB` 與 `localStorage`，並於儀表板與隱私彈窗提供「一鍵清除所有本機紀錄」。
   - **託管伺服器揭露**：本網站部署於 GitHub Pages，GitHub 會基於資安防禦目的自動記錄連線 IP 位址（詳見 [GitHub 隱私聲明](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)），本專案開發者無法存取或關聯使用者資料。

---

## 特色功能亮點

- **📚 51 款分齡與專題遊戲矩陣**：涵蓋低年級（16 款）、中年級（18 款，含全新 **Stroop 干擾作業**）、高年級（17 款）及 **🌟 專注與煞車練習專區**（延遲等待、Flanker 側翼抗干擾、AX-CPT 持續警覺、Stroop 色字變色龍等）。
- **⚔️ 雙人對戰模式（免聯網、純靜態）**：
  - **同機即時搶答**：共用一台平板或電腦（觸控分區／鍵盤 `A` vs `L`），比拼反應速度與衝動抑制。
  - **同題輪流接力賽**：任選 51 款遊戲之一，兩人挑戰完全相同的種子題目並即時對比 ASI 與正確率。
  - **跨裝置好友 PK 連結**：過關後產生含成績與種子的 QR Code／連結，同學掃碼即可挑戰同一題。
- **🧭 每日大腦探險、個人最佳紀錄與靜態圖鑑徽章**：依當日日期產生每日 3 關任務；僅與本機歷史個人紀錄比對（PB 支援 JSON 備份匯出／還原），並以無時間壓力的累積里程碑解鎖 11 枚實驗室圖鑑徽章。
- **📊 師長本地學習儀表板**：提供 **五軸認知雷達圖**、**近 15 次 ASI 與正確率趨勢折線圖**、**個人最佳紀錄總覽**，以及反應時間變異係數（`CV_RT`）明細。

---

## 系統五層純前端架構

| 架構分層 | 對應模組路徑 | 核心職責與技術規範 |
| :--- | :--- | :--- |
| **第一層：表現與無障礙交互層** | `src/ui/` | Okabe-Ito 雙重編碼、原生 `<dialog>` 元件（`ConfirmDialog` / `ComplianceModal` / `EyeRestOverlay`）、共用 `SiteFooter`、`VisualTimer`、`TutorialOverlay`、`QrModal` |
| **第二層：核心遊戲迴圈與 DDA** | `src/engine/` | `2-up 1-down` 階梯控制器（`staircase.ts`）、高斯模糊邏輯控制器（`fuzzyLogic.ts`）、選填 `extraMetrics` 與 `pbSummary` |
| **第三層：Web Worker PCG 與求解** | `src/worker/` | `Mulberry32` 確定性種子引擎、MRV 回溯求解器與唯一解驗證（6×6 / 9×9 數獨、拉丁方陣） |
| **第四層：本機遙測與分析引擎** | `src/telemetry/` | `performance.now()` 反應時間採樣、錯誤分類（Commission/Omission/Rule）、`CV_RT` 與 ASI 計算 |
| **第五層：零個資本地儲存與匯出** | `src/storage/` | `localStorage`（偏好、減少動態、PB、護眼 3010）、`IndexedDB`（歷程）、`clearAll.ts`、URL 種子分享、單機 JSON 備份還原 |

> [!NOTE]
> `src/telemetry/calibration.ts` 中的專注力穩定度指數（ASI）權重參數 $\alpha, \beta$ 為工程預設值，若進行正式教育研究或常模比較，建議依實地試測之學齡表現常模進行校準。

---

## 51 款遊戲一覽

<details>
<summary>點擊展開完整 51 款分齡遊戲清單</summary>

### 低年級（6–8 歲，16 款）
1. **分形節奏守護者** (`gonogo`) — Go/No-Go 抑制控制（80/20→70/30、醒睡圖示、每 10 題規則反轉）
2. **雙屬性規則切換** (`dccsMaze`) — DCCS 顏色／形狀規則切換
3. **圖形拉丁方陣** (`latinSquare`) — 3×3 / 4×4 行列排除與智慧線索
4. **舒爾特視覺尋序** (`schulte`) — 數字／雙色／注音／英文、4×4 四象限、+2 秒調整後成績與 PB
5. **路徑記憶螢火蟲** (`fireflyMemory`) — Corsi 視覺空間序列記憶
6. **特徵聯集搜尋** (`conjunctionSearch`) — 單特徵 8 格／雙特徵 16 格／雙目標 25 格與柔和提示光圈
7. **鏡像對稱畫板** (`symmetryGrid`) — 左右鏡像心像翻轉
8. **圖形密碼破譯** (`mastermind`) — 假設驗證與 `● / ○` 線索推理
9. **耐心等待訊號** (`waitSignal`) — 延遲滿足與抗搶按專注練習
10. **找出不一樣** (`oddOneOut`) — 顏色、形狀、大小分類歸納
11. **規律接龍列車** (`sequenceSort`) — `ABAB / AAB / ABC` 週期規律
12. **數量比一比** (`countCompare`) — 數量守恆與視覺估數
13. **時鐘小達人** (`clockMatch`) — 整點與半點類比時鐘判讀
14. **記憶翻牌配對** (`memoryPairs`) — 3×4 / 4×4 視覺短期記憶配對
15. **影子配對偵探** (`shadowMatch`) — 幾何剪影輪廓辨識
16. **步驟排順序** (`storyOrder`) — 生活情境時間因果序列化

### 中年級（8–10 歲，18 款）
17. **空間衝突方向判別** (`spatialConflict`) — Simon / Dots 抗位置干擾
18. **階梯式漢諾塔** (`hanoi`) — 3–5 層前瞻性規劃與最佳步數對照
19. **矩陣規律推演** (`matrixPattern`) — 2×2 / 3×3 幾何旋轉與數量歸納
20. **積木指令序列迷宮** (`blockMaze`) — 鑰匙開門、迴圈積木與碰撞標紅除錯
21. **點燈關燈謎題** (`lightsOut`) — 十字狀態翻轉與逆向推演
22. **推箱子迷宮** (`sokoban`) — 不可逆前瞻規劃與退回一步
23. **星塵純演繹踩地雷** (`minesweeper`) — 首格安全＋局部約束插旗推論
24. **天平秤重推論** (`balanceScale`) — 具體運思期圖形等量代換
25. **魚群領袖方向** (`flankerFish`) — Eriksen Flanker 側翼抗干擾專注練習
26. **島嶼造橋連線** (`bridges`) — Hashiwokakero 不交叉單一網路規劃
27. **數字接龍路徑** (`pathFinder`) — 空間連續路徑規劃
28. **字母矩陣搜尋** (`wordSearch`) — 5×5 系統性視覺掃描
29. **分數披薩師傅** (`fractionPizza`) — 視覺分數比例建構
30. **雷射鏡面反射** (`mirrorMaze`) — 光路幾何反射規劃
31. **數字金字塔** (`numberPyramid`) — 逆向加減結構推算
32. **色彩擴散大師** (`colorFlood`) — 6×6 Flood Fill 全域覆蓋策略
33. **成語語詞重組** (`anagramSort`) — 四字成語工作記憶重組
34. **色字變色龍（Stroop 干擾）** (`stroop`) — 非文字反向配對／4 色雙重編碼／5 色規則切換與干擾差值

### 高年級（10–12 歲，17 款）
35. **自適應 N-Back 工作記憶** (`nback`) — 2 短區塊適性 1-back ⇄ 2-back、三模態與最高／平均 N 值
36. **條件邏輯閘電路** (`logicGate`) — `AND / OR / XOR / NOT` 布林推導
37. **6×6 演繹數獨** (`sudoku6x6`) — Web Worker 唯一解＋筆記模式＋智慧線索
38. **9×9 進階數獨** (`sudoku9x9`) — 標準九宮格唯一解＋鍵盤導覽
39. **雙重邏輯矩陣** (`dualMatrix`) — 跨維度形狀、顏色、外框推演
40. **斑馬邏輯推論表** (`zebraPuzzle`) — 多維條件交叉排除法
41. **邏輯繪圖（數織）** (`nonogram`) — 5×5 數字線索填色揭曉像素畫
42. **二進位邏輯方陣** (`binaryPuzzle`) — Takuzu 6×6 `0 / 1` 約束推論
43. **目標算式 24 點** (`target24`) — 四則運算與括號拆解
44. **雙步線索巡邏員** (`axCpt`) — AX-CPT 持續警覺與脈絡維持專注練習
45. **騎士巡邏棋盤** (`knightTour`) — 5×5 日字步深度前瞻與回溯
46. **三維邏輯牌組（SET）** (`setMatch`) — 三維特徵「全同或全異」歸納
47. **質數獵人（篩法）** (`primeSieve`) — 2–29 質數篩選與因數排除
48. **凱撒密碼破譯** (`cipherBreak`) — 字母位移編解碼轉換
49. **數字消除（Hitori）** (`hitori`) — 不重複、不相鄰與白格單一連通驗證
50. **不等號數獨（Futoshiki）** (`futoshiki`) — 大小不等號傳遞演繹
51. **方塊拼圖填滿** (`polyominoFit`) — 4×4 旋轉心像與幾何組裝

</details>

---

## 本機開發、合規稽核與部署

### 環境需求
- Node.js 22+ / npm 10+

### 常用指令
```bash
# 安裝依賴
npm install

# 啟動本機開發伺服器
npm run dev

# 執行六閘門自動合規與治理檢查
npm run check:compliance
node scripts/compliance-check.mjs --help

# 執行 Vitest 單元測試（PRNG、唯一解求解器、DDA、ASI 公式、合規與五大任務核心純函式）
npm test

# TypeScript 嚴格型別檢查與 Vite + PWA 靜態打包
npm run build

# 驗證 dist/ 建置體積（< 30 MB）與必要靜態資產
node scripts/compliance-check.mjs --dist
```

### Antigravity AI 協作治理
本專案採用「Rules 守紅線、Skills 跑流程」雙層架構（詳見 [AGENTS.md](./AGENTS.md)）：
- `.agents/rules/`：3 份分層規則（`edtech-guardrails.md`、`game-module-standards.md`、`ui-a11y-rules.md`）
- `.agents/skills/`：4 套自建專案技能（`/tw-kids-edtech-compliance`、`/kid-logic-new-game`、`/kid-logic-ux-a11y-audit`、`/kid-logic-release-gate`）

### 自動部署（GitHub Pages）
本專案已配置 [.github/workflows/deploy.yml](file:///home/antigravity/lucifer0427/kid-logic-lab/.github/workflows/deploy.yml)，推送至 `main` 分支時將自動執行 `npm ci` → `npm run check:compliance` → `npm test` → `npm run build` → `node scripts/compliance-check.mjs --dist` 並發布至 GitHub Pages。

---

## 分級警語與用途免責聲明

**普遍級（0+）**：任何年齡皆得使用。注意使用時間、避免沉迷、遊戲虛擬情節請勿模仿。請陪同孩童落實衛生福利部國民健康署「規律用眼 3010」原則（用眼 30 分鐘、休息 10 分鐘），保持眼睛與螢幕至少 45 公分距離。

<!-- compliance-disclaimer-line -->**非醫療用途聲明**：本網站提供之互動小遊戲僅為一般教育性質之視覺觀察、反應力與記憶力益智練習活動，並非《醫療器材管理法》所稱之醫療器材或醫療軟體，不具任何疾病之診斷、篩檢、治療、緩解或改善人體機能之醫療效能。遊戲內之計時、正確率與練習趨勢紀錄僅供親子日常趣味參考，不可替代專業醫師、心理師或職能治療師之評估與建議。

## 授權與致謝

本專案採用 [MIT License](./LICENSE) 開源授權。素材與第三方套件歸屬請參閱 [CREDITS.md](./CREDITS.md) 與 [public/THIRD_PARTY_LICENSES.txt](./public/THIRD_PARTY_LICENSES.txt)。
