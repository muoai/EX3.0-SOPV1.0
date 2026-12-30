# 專案結構

## 目前方向

本儲存庫是 EX3.0 SOP 流程圖與作業看板工具的獨立維護空間。現階段先建立最小文件與自動化基礎，不預設產品已完成模組化。

## 目錄用途

| 路徑 | 用途 |
|---|---|
| `README.md` | 專案入口與快速開始 |
| `CHANGELOG.md` | 版本變更紀錄 |
| `CONTRIBUTING.md` | 貢獻與提交規範 |
| `SECURITY.md` | 安全問題回報方式 |
| `.editorconfig` | 編輯器基本格式統一 |
| `.gitattributes` | Git 文字與二進位檔案屬性 |
| `.gitignore` | 排除本機與產生檔案 |
| `docs/` | 產品基準、模組邊界、資料格式、架構與開發流程 |
| `tests/` | V1.0 基準測試與手動回歸清單 |
| `scripts/` | 靜態 HTML 與 JavaScript 基準檢查 |
| `.github/workflows/` | 文件與產品基準 CI 檢查 |
| `.github/ISSUE_TEMPLATE/` | 問題回報模板 |
| `.github/PULL_REQUEST_TEMPLATE.md` | PR 提交模板 |

## 後續整理原則

- 先理解現有 HTML 的功能與資料流，再決定是否拆分。
- 只有在拆分能明確改善維護性時，才新增 `src/`、`assets/` 等目錄。
- 保留穩定入口與既有資料相容性。
- 每次結構調整都應同步更新本文件。
