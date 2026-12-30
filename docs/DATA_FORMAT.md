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

- 保留既有欄位名稱與語意。
- 新增欄位應提供合理預設值。
- 不認識的舊資料不得直接破壞或清空。
- 匯入資料應先完整驗證，再一次套用。
- 匯入失敗時，保留目前 state 與 localStorage 原值。
- 若未來需要資料遷移，應建立明確的 schema version 與逐版 migration。

## 後續改善項目

- [ ] 定義正式 JSON Schema。
- [ ] 加入資料大小與欄位長度限制。
- [ ] 驗證陣列元素、ID 唯一性與狀態列舉。
- [ ] 加入匯入失敗與儲存失敗測試。
- [ ] 規劃 schema version 與 migration。
