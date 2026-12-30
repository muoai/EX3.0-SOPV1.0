# EX3.0 SOP V1.0

白山羊 EX3.0 SOP 流程圖與作業看板工具。

## 專案目標

- 提供 SOP 流程圖與作業看板的單一、可持續維護版本。
- 保留既有 HTML 工具作為產品基礎，逐步補齊文件、測試與交付流程。
- 以小步更新方式改善可用性、穩定性與安全性。

## 快速開始

目前專案以單一 HTML 檔案為主要入口。下載或複製儲存庫後，使用現代瀏覽器開啟該 HTML 檔案即可使用。

## 專案原則

1. 本儲存庫獨立開發、管理與版本控制。
2. 不直接依賴其他 EX/MUO 儲存庫或共用模組。
3. 未經明確需求，不任意改名、刪除或重構既有產品檔案。
4. 每次變更應同步更新必要文件，並執行可行的基本驗證。
5. 不將尚未實作的功能或測試描述為已完成。

## 目錄

- `docs/`：專案結構與發展規劃。
- `tests/`：測試策略與測試資產。
- `scripts/`：HTML 與資料驗證測試。
- `.github/workflows/`：自動化品質檢查。

## 文件

- [專案結構](docs/PROJECT_STRUCTURE.md)
- [產品基準紀錄](docs/PRODUCT_BASELINE.md)
- [模組責任邊界](docs/MODULE_BOUNDARIES.md)
- [資料格式與相容性](docs/DATA_FORMAT.md)
- [開發與維護流程](docs/DEVELOPMENT.md)
- [架構決策紀錄](docs/DECISIONS.md)
- [發展路線圖](docs/ROADMAP.md)
- [變更紀錄](CHANGELOG.md)
- [貢獻指南](CONTRIBUTING.md)
- [安全性政策](SECURITY.md)
- [測試說明](tests/README.md)
- [手動回歸驗收清單](tests/MANUAL_CHECKLIST.md)
- [V1.0 產品基準測試](tests/BASELINE.md)
- [JSON 匯入安全測試](tests/IMPORT_SECURITY.md)

## 自動化驗證

```bash
node scripts/check-html.mjs
node --test scripts/test-import-validation.mjs
```

## 授權

目前尚未指定授權條款。正式指定前，請勿假設本專案採用任何開源授權。
