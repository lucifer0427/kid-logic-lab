# 素材與開源致謝（CREDITS）

Kid Logic Lab 採「100% 原創程序化資產 + 乾淨開源依賴」策略，未納入任何第三方商業遊戲圖片、禁止再散布之素材站原檔或受版權爭議之角色造型。

## 視覺、字體與音效資產

| 資產類型 | 來源與製作方式 | 授權狀態 |
| :--- | :--- | :--- |
| 遊戲圖形與介面圖示 | 全數為本專案原創程序化 SVG／HTML5 Canvas 2D 幾何繪製（含 `public/icon.svg`、`public/rating-0plus.svg`） | MIT License（本專案原創） |
| 音效 | 全數由瀏覽器原生 Web Audio API 即時合成柔和正弦／三角波提示音（`src/ui/audio/unlock.ts`） | MIT License（本專案原創） |
| 繁體中文字體 | 採用裝置作業系統內建系統字體堆疊（`system-ui, -apple-system, 'Noto Sans TC', sans-serif`），零外部字體 CDN 連線 | 系統內建，零額外字體散布 |
| 色覺友善配色 | 參考 Okabe-Ito colorblind-safe palette（Wong, 2011）並搭配幾何形狀雙重編碼 | 色彩數值參考（公眾領域） |

## 開發期第三方資料歸屬（CC-BY-4.0）

| 套件名稱 | 版本 | 授權條款 | 用途說明 |
| :--- | :--- | :--- | :--- |
| `caniuse-lite` | `1.0.30001828` | CC-BY-4.0 | 僅於建置／開發工具鏈（`devDependencies` 間接依賴）用於瀏覽器相容性查詢，未直接打包至遊戲執行期 UI。原始資料來源：[Can I use](https://caniuse.com/) / [browserslist/caniuse-lite](https://github.com/browserslist/caniuse-lite)。 |

完整執行期與主要工具鏈開源授權請見 [public/THIRD_PARTY_LICENSES.txt](./public/THIRD_PARTY_LICENSES.txt) 與 [LICENSE](./LICENSE)。
