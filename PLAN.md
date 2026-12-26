# WorkMedia（mentalok.workmedia）

## 已實作

- Vidstack React 本機播放器、12 語系應用標籤與常用播放控制、圖示及第三方授權清單。依頁面 `lang` 或瀏覽器語系選擇，未支援時用英文。SDK 未提供專用語言事件，部分 Vidstack 進階選單沿用英文。
- `files.onOpen` / `pickOpen` → `readStream` → Blob。完整載入單檔（SDK 上限 256 MiB），換檔、卸載即釋放。支援 MP3、WAV、OGG、M4A、FLAC、MP4、WebM，視 Chromium 解碼能力而定。主程式已允許安裝版 `media-src blob:`。無外部服務。
- `active-view` 僅允許可見且持有編輯權的視窗。換檔或重新顯示換發 `token`，隱藏或關閉離開。心跳租約 6 秒、單筆請求 15 秒，`awaitEditor` 直接等待回讀。選檔或儲存逾時需重新查狀態，勿自動重送。
- `status` 傳空字串取得最新 `token` 與 `revision`。非空 JSON 須帶原 `token`；其餘操作另帶最新 `revision`。`play`、`pause`、`seek`（`seconds`）、`set_speed`（`speed` 0.25–4）、`play_range`（`start`、`end` 秒）。片段啟動後回傳 `rangeEnd`，到點自動暫停，非逐格精準；手動跳轉取消片段。
- `capture_frame` 擷取目前影片原始畫面（上限 1,677 萬像素，不含字幕），由使用者選 PNG 儲存位置，Agent 僅收到結果資訊。獨立預覽改用瀏覽器下載。
- `load_subtitles` 由使用者選本機 UTF-8 SRT/VTT，最多 2 MiB、30,000 條，每條 2,048 字元。`read_subtitles` 以 `offset` 從 0 開始，每頁最多 25 條，依 `next` 續讀。只處理文字與時間，忽略排版。
- `add_marker`（`seconds`、`label`）、`list_markers`、`remove_marker`（`id`）。最多 64 筆，每筆標籤最多 80 字元。字幕與標記只存在目前文件記憶體，換檔清除。

## 驗證與後續

Node 22.13+，SDK 來源 `../../mentalok-work/sdk/app-sdk`。`npm ci`、`npm run dev`（獨立選檔，無正式 Agent）、`npm test`、`npm run typecheck`、`npm run build`、`npm run validate`、`npm run smoke`（Chrome 與模擬主程式）。產物 `dist/app.mentalokapp`。

後續：正式 Desktop 安裝驗證、播放清單、標記持久化、多視窗同時控制、大檔隨機存取及 Vidstack 維護期結束前的替代方案評估。
