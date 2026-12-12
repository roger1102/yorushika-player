# Yorushika Player · macOS & Windows

[macOS Apple Silicon（DMG）](https://github.com/roger1102/yorushika-player/releases/latest/download/Yorushika-arm64.dmg) · [Windows x64 安裝版](https://github.com/roger1102/yorushika-player/releases/download/v0.2.0/Yorushika-0.2.0-win-x64-setup.exe) · [Windows x64 免安裝版](https://github.com/roger1102/yorushika-player/releases/download/v0.2.0/Yorushika-0.2.0-win-x64-portable.zip) · [版本說明與校驗碼](https://github.com/roger1102/yorushika-player/releases/latest)

給想在電腦上聽ヨルシカ，也想把專輯、歌詞和故事放在一起的人。

這是 [Asuka-deer715／Yorushika Player](https://github.com/Asuka-deer715/yorushika-player) 的非官方衍生版本，以 `v0.1.6` 為基礎。Mac 與 Windows 共用繁體中文介面，整合 Spotify、Apple Music 和 YouTube Music，也保留網易雲音樂、QQ 音樂、酷狗音樂與 Bilibili。

<img width="1425" height="823" alt="image" src="https://github.com/user-attachments/assets/eb8d76d2-de02-4ab2-a27e-61a54e4ee14a" />

[![macOS 版的串流音樂頁面，可選擇預設平台或切換至帳號音源](docs/macos-streaming@2x.png)](docs/macos-streaming@2x.png)

## 安裝與第一次播放

- **Windows 10/11 x64**：執行 `-setup.exe` 安裝，或將 `-portable.zip` 完整解壓縮後開啟 `Yorushika.exe`。免安裝版仍將設定和資料庫存放在使用者資料夾。Windows 發行檔未簽章。
- **macOS（Apple Silicon）**：打開 `Yorushika-arm64.dmg`，將 `Yorushika.app` 拖進「應用程式」。App 使用臨時簽章，未經 Apple 公證。若首次啟動受阻，可在確認下載來源後，到「系統設定 → 隱私權與安全性」查看「仍要打開」選項。

本機檔案可在「匯入與整理」選取歌曲或資料夾，搬動檔案後可重新關聯。想聽串流，打開側欄的「串流音樂」，輸入 `ヨルシカ 晴る`，選擇慣用平台，或直接貼上官方歌曲、專輯或歌單連結。

從 v0.2.0 起，啟動後會自動檢查這個 Fork 的穩定版。到「設定 → 常規」確認下載，播放器會比對 SHA-256。Windows 安裝版可退出並安裝，免安裝版請解壓縮到新資料夾，Mac 請從新 DMG 拖入 App。

## 一首歌，兩種找法

瀏覽專輯時，有對應的本機檔案就能直接播放。沒有檔案時，在「串流音樂」頁首選擇：

- **下方預設平台**：指定 Spotify、Apple Music 或 YouTube Music。點選專輯裡的線上收聽按鈕後，會帶著歌名和藝人前往該平台搜尋。選好版本後，可以把官方連結存成「歌曲與歌單捷徑」。
- **網易雲、QQ 音樂、酷狗**：點「帳號與音源順序」登入，排列平台優先順序。播放時依帳號權限尋找可用版本，也可以從左上角頭像進入個人首頁管理歌單。

| 來源 | 播放方式 |
| --- | --- |
| Spotify | 開啟官方歌曲連結，或連接正在播放的桌面 App。無法使用桌面連結時改用瀏覽器。 |
| Apple Music | 在播放器內查詢台灣目錄，或直接在 Apple Music 桌面版選曲，再連接播放列。 |
| YouTube Music | 在獨立視窗開啟官方網頁播放器，選曲後可從主視窗控制播放。 |
| 網易雲、QQ 音樂、酷狗 | 保留上游的帳號、搜尋、歌單和播放流程。網易雲另有「一起聽」。 |
| Bilibili | 在「串流音樂」下方管理影片連結與登入，亦可匯入本機影片。 |

**Windows**：先在 Spotify 或 Apple Music 桌面版播放一首歌，再按「連接播放中的 App」。遙控依賴 Windows 系統媒體工作階段（GSMTC），可用按鈕由桌面 App 決定，音量請在系統混音器調整。**macOS**：首次連線請允許「自動化」控制。選用一般瀏覽器開啟時，請在瀏覽器操作播放。

遙控時按住 Windows 的 `Ctrl` 或 Mac 的 `⌘`，搭配 `Enter` 播放或暫停，搭配 `←`、`→` 切換歌曲。按「返回本機」可離開外部遙控模式。平台登入、訂閱、所在地區和曲目授權都會影響可播放的內容。

## 歌詞與收藏

- 本機歌曲可匯入 LRC、TXT，分別顯示原文、翻譯和羅馬字。可調整時間偏移、顯示桌面歌詞，或收藏喜歡的句子。
- 自動查詞先向 LRCLIB 查詢歌名與藝人，只有唯一符合的同步歌詞才會自動採用；未命中時使用原專案的資料比對流程。也可以在「串流音樂」下方手動選擇歌詞來源。
- 本機歌單、愛心收藏、串流捷徑與平台帳號裡的歌單分開管理。捷徑只儲存名稱和連結。

## 從原始碼執行

需要 Node.js 24 以上、npm。以下指令在專案根目錄執行：

```sh
npm ci
npm start
```

| 指令 | 用途 |
| --- | --- |
| `npm run build` | 編譯 TypeScript、檢查型別並準備介面資源 |
| `npm test` | 執行單元及回歸測試；若找不到 FFmpeg，字幕整合測試會略過 |
| `npm run smoke:mac` | 使用獨立資料目錄驗證介面、帳號入口與模擬遙控 |
| `npm run smoke:mac -- --playback` | 使用公開 YouTube Music 曲目，靜音驗證實播、暫停、跳轉及切歌 |
| `npm run package:mac` | 在 Apple Silicon Mac 建置 `.app` 與 `.dmg`，輸出到 `release/` |
| `npm run package:win` | 在 Windows x64 編譯媒體控制程式並產生安裝版與免安裝 ZIP |
| `npm run smoke:mac -- --bundle` | 載入打包後的程式與 FFmpeg，驗證本機音訊播放及介面 |

Windows 本機開發需安裝 Visual Studio 2022 的 C++ 桌面開發工具及 Windows SDK，執行 `scripts\build-media.cmd` 後再 `npm start` 即可使用系統媒體遙控。打包另需 Inno Setup 6 與 7-Zip。兩平台預設使用隨附的 FFmpeg，也可用 `YORUSHIKA_FFMPEG` 指定執行檔。開發資料位於 `.runtime/`。

在 Mac 上也能透過 [Desktop 工作流程](https://github.com/roger1102/yorushika-player/actions/workflows/desktop.yml) 產生 Windows 版。推送到 `macos-international` 會分別在 Windows 和 macOS 執行測試與打包；推送符合 `package.json` 版本的 `v` 標籤後，兩平台都通過才會建立 GitHub Release。

## 致謝與授權

感謝 [Asuka-deer715 與原專案貢獻者](https://github.com/Asuka-deer715/yorushika-player/graphs/contributors) 建立作品目錄、故事時間線、播放場景與音樂平台整合。原作介面組織參考 [Twilight Echo](https://github.com/Px-asen/Twilight_Echo)。另感謝 [LRCLIB](https://lrclib.net/)、[OpenCC](https://github.com/nk2028/opencc-js) 和 [FFmpeg](https://ffmpeg.org/)。

專案自有程式碼沿用 [MIT License](LICENSE)。歌詞卡片整合自 [Lyrics 4U](https://github.com/spacedge/lyric-card-generator)，其 AGPL-3.0 授權與其他第三方聲明見[元件說明](src/desktop/lyrics/card-generator/THIRD_PARTY_NOTICES.txt)。

本專案與ヨルシカ及各音樂平台沒有官方關係。音樂、影片、歌詞、封面、商標與字型屬各自權利人，不包含在程式碼的 MIT 授權內。[ヨルシカ官方作品目錄](https://yorushika.com/discography/)
