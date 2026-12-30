# 模組責任邊界

## 原則

目前產品仍維持單一 HTML。以下是依現有程式功能整理的邏輯模組邊界，不代表已經拆成獨立檔案。

拆分前必須先建立回歸測試，並確保每個階段都能獨立驗證與回復。

## 邏輯模組

| 模組代號 | 邏輯責任 | 現有函式／內容 |
|---|---|---|
| APP | 啟動與全域狀態初始化 | `createDefaultState`、頁面啟動流程 |
| DATA | 預設資料與狀態模型 | `createDefaultState`、state |
| STORAGE | 本機讀取與儲存 | `loadState`、`saveState`、`STORAGE_KEY` |
| SOP | SOP 流程呈現與進度 | `renderFlow`、`isStepComplete`、`toggleStepCheck`、`moveStep` |
| SIDEBAR | 側邊資訊卡 | `renderSidebar`、`openSideModal`、`saveSideModal`、`askDeleteSide` |
| EDITOR | 全域設定與步驟編輯 | `openGlobalModal`、`saveGlobalModal`、`openStepModal`、`saveStepModal`、`askDeleteStep` |
| FOCUS | 大字專注與語音 | `openFocusModal`、`navigateFocusStep`、`renderFocusContent`、`speakCurrentFocusStep`、`stopSpeech` |
| KANBAN | 任務看板與任務編輯 | `renderKanban`、`toggleTaskCheck`、`changeTaskStatus`、任務 Modal 函式 |
| IMPORT_EXPORT | JSON、Markdown、PNG | `exportJSON`、`handleImportJSON`、`exportFlowMarkdown`、`exportKanbanMarkdown`、`exportFlowPNG` |
| UI | 主題、字級、分頁、提示與 Modal | `setFontSize`、`setTheme`、`switchTab`、`showToast`、Modal 共用函式 |
| UTILS | 共用安全與繪圖工具 | `escapeHtml`、`downloadBlob`、Canvas 文字與圖形工具 |

## 依賴方向建議

- UI 呼叫功能模組，不直接改寫儲存格式。
- SOP、SIDEBAR、KANBAN 操作透過明確的 state 操作更新資料。
- STORAGE 專責資料讀取、寫入與版本相容。
- IMPORT_EXPORT 專責外部資料解析、驗證及匯出。
- UTILS 不依賴 UI 或業務模組。
- APP 負責初始化與組裝，不承擔所有業務邏輯。

## 未來建議目錄

只有在開始實際拆分時才建立對應檔案：

```text
src/
├── app/
│   └── bootstrap.js
├── core/
│   ├── state.js
│   └── utils.js
├── data/
│   └── defaults.js
├── services/
│   ├── storage.js
│   └── import-export.js
├── modules/
│   ├── sop/
│   ├── sidebar/
│   ├── editor/
│   ├── focus/
│   └── kanban/
└── ui/
    ├── theme.js
    ├── modal.js
    └── toast.js
```

## 拆分順序建議

1. 先整理資料模型與儲存相容層。
2. 再拆出純工具函式。
3. 接著拆匯入／匯出服務。
4. 再逐一拆分 SOP、側邊卡片及看板。
5. 最後處理 UI 組裝與啟動流程。

每完成一個模組，都必須保留既有操作與資料相容性，並更新測試。
