# 資料格式與相容性

## 儲存方式

目前以瀏覽器 localStorage 儲存完整 state，主要資料 key：

`offline_eyecare_sop_builder_v1`

另使用內部備援 key：

`offline_eyecare_sop_builder_v1__recovery`

JSON 匯出內容維持原本 state 物件格式，確保既有備份仍可匯入。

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
- 只有儲存成功才更新匯入後的畫面；驗證或儲存失敗時保留匯入前 state。
- localStorage 主要資料損毀時，先嘗試讀取備援快照；兩者都無效才使用預設資料。
- 復原時不自動覆寫損毀的主要資料，避免失去原始資料供後續救援。
- 啟動時會提示已從備援復原，或主要資料無效而改用預設資料。
- 目前匯入上限 2 MB；步驟 300、側邊卡片 100、任務 500、單組核對項目 200、核對項目總數 5000。
- 文字欄位依用途設長度限制；ID 限定英數字、底線及連字號。
- 若未來需要正式資料遷移，應建立明確的 schema version 與逐版 migration。

## 備援快照

- 每次保存前，若主要資料存在且通過驗證，先將上一份有效資料寫入 recovery key，再更新主要資料。
- 備援寫入失敗時，中止本次主要資料更新，避免在無備援情況下覆蓋最後一份有效資料。
- 備援快照採用 envelope version 2，包含 schemaVersion 1、保存時間、資料內容及 FNV-1a 校驗值。
- 讀取時仍接受 version 1 舊快照；資料驗證通過後可先復原，再嘗試升級寫回 version 2。升級寫入失敗不影響本次復原，舊快照保留供下次重試。
- 不支援未知 envelope version 或 schemaVersion，避免以錯誤格式解讀備援資料。
- 載入時優先採用有效主要資料；主要資料無效或不存在時，才驗證並採用備援快照。
- 校驗值用於偵測意外損毀，不是密碼學簽章，也不能防止刻意竄改。
- 第一次建立資料時尚無舊資料可備援；後續保存才會形成上一版快照。
- JSON 匯出前會重新執行完整 state 驗證與正規化；驗證失敗時停止下載，不輸出不完整或不合法備份。
- JSON 匯出格式維持原本 state 物件，不加入備援 envelope 欄位，仍可用原本匯入驗證器還原。

## 自動化驗證

執行：

```bash
node scripts/check-html.mjs
node --test scripts/test-import-validation.mjs
```

測試直接呼叫產品 HTML 中的驗證、JSON 解析、備援快照、復原、跳脫及儲存函式；由 GitHub Actions 在每次 push / pull request 時執行，不要求瀏覽器人工驗收。

## 後續改善項目

- [x] 定義備援快照 envelope version 2 與 schemaVersion 1。
- [x] 保留 version 1 舊備援快照讀取及自動升級相容路徑。
- [ ] 未來 state 欄位結構若有破壞性變更，再定義正式 JSON Schema 與逐版 state migration。
