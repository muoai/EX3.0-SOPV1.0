# 資料格式與相容性

## 儲存方式

目前以瀏覽器 localStorage 儲存完整 state，使用 key：

`offline_eyecare_sop_builder_v1`

JSON 匯出內容以 state 物件為主，供備份及還原使用。

## 頂層資料結構

```json
{
  "settings": {},
  "steps": [],
  "sidebarCards": [],
  "tasks": []
}
```

實際欄位定義請以產品程式及 PRODUCT_BASELINE.md 為準。

## 相容性規則

- 保留既有欄位名稱與語意及原 localStorage key。
- 舊版資料缺少 `sidebarCards`、`tasks` 或部分設定欄位時，使用安全預設值補齊。
- 不接受錯誤型別、無效列舉、重複／不安全 ID 或超出限制的資料。
- 匯入資料先完整驗證及正規化，再嘗試寫入 localStorage。
- 只有儲存成功才更新目前畫面；驗證或儲存失敗時保留原 state。
- localStorage 讀取資料損毀時回到預設 state，不自動覆寫原始儲存內容。
- 目前匯入上限 2 MB；步驟 300、側邊卡片 100、任務 500、單組核對項目 200、核對項目總數 5000。
- 文字欄位依用途設長度限制；ID 限定英數字、底線及連字號。
- 若未來需要正式資料遷移，應建立明確的 schema version 與逐版 migration。

## 自動化驗證

執行：

```bash
node --test scripts/test-import-validation.mjs
```

測試直接呼叫產品 HTML 中的驗證、跳脫及儲存函式；由 GitHub Actions 在每次 push / pull request 時執行，不要求瀏覽器人工驗收。

## 後續改善項目

- [ ] 定義正式 JSON Schema 與 schema version。
- [ ] 規劃 schema migration。
- [ ] 擴充匯入流程的純函式測試，涵蓋檔案大小及 JSON 解析錯誤。
