# Kid Logic Lab｜AI 協作與專案導覽（AGENTS.md）

本專案是面向台灣 **6–12 歲國小學童** 的純前端靜態 PWA（Vite + TypeScript + 原生 DOM/Canvas/SVG、**51 款**分齡教育益智與視覺觀察互動小遊戲），部署於 GitHub Pages。

## 常用開發與驗證指令

```bash
npm run dev                              # 啟動本機開發伺服器
npm run check:compliance                 # 執行六閘門自動合規檢查
node scripts/compliance-check.mjs --help # 查看檢核腳本參數（--gate 1..6 / --dist / --json）
npm test                                 # 執行 Vitest 單元測試
npm run build                            # TypeScript 嚴格檢查 + Vite + PWA 打包
node scripts/compliance-check.mjs --dist # 驗證 dist/ 建置體積 < 30 MB
```

## 雙層治理架構（Rules 守紅線、Skills 跑流程）

### 分層規則（`.agents/rules/`）
| 規則檔 | 觸發條件 | 職責 |
| :--- | :--- | :--- |
| `.agents/rules/edtech-guardrails.md` | `always_on` | 台灣法規紅線、零外連與 CSP、防光敏閃爍、零暗黑模式、乾淨授權鏈 |
| `.agents/rules/game-module-standards.md` | `glob: src/games/**` | `GameModule` 介面、確定性種子、Okabe-Ito 雙重編碼、低刺激無懲罰回饋與計時清理 |
| `.agents/rules/ui-a11y-rules.md` | `glob: src/style.css, src/ui/**, index.html` | WCAG 2.1 AA、`prefers-reduced-motion`、`:focus-visible`、原生 `<dialog>` 與暖米白護眼配色 |

### 專案專屬技能（`.agents/skills/`）
| 斜線指令／名稱 | 適用時機 |
| :--- | :--- |
| `/tw-kids-edtech-compliance` | 修改文案、UI、素材、`package.json` 或準備發布前執行五閘門法規／隱私／授權稽核 |
| `/kid-logic-new-game` | 新增或大幅升級 `src/games/` 內之認知互動小遊戲時遵循標準 SOP |
| `/kid-logic-ux-a11y-audit` | 檢查對比度、`< 3 Hz` 防閃爍、`prefers-reduced-motion`、48px 觸控與原生 `<dialog>` |
| `/kid-logic-release-gate` | 合併 PR 或發布 GitHub Pages 前執行六閘門、測試、建置體積與 20 項自檢清單 |

## 專案核心分層
- `src/engine/`：`GameId`（51 款）、`SessionRecord`、DDA 階梯與模糊邏輯控制器
- `src/games/`：`junior/`（16 款）、`middle/`（18 款，含 `stroop.ts`）、`senior/`（17 款）
- `src/storage/`：純本機 `IndexedDB`（歷程）與 `localStorage`（偏好、徽章、PB、護眼 3010）、`clearAll.ts`
- `src/ui/`：Okabe-Ito 雙重編碼、Web Audio 單一解鎖閘道、原生 `<dialog>` 元件、共用 `SiteFooter`
- `scripts/compliance-check.mjs`：六閘門自動化合規與治理檢查引擎
