# Yorushika Player · macOS

[下載 Apple Silicon 版（DMG）](https://github.com/roger1102/yorushika-player/releases/latest/download/Yorushika-arm64.dmg) · [版本說明與校驗碼](https://github.com/roger1102/yorushika-player/releases/latest)

給想在 Mac 上聽ヨルシカ，也想把專輯、歌詞和故事放在一起的人。

這是 [Asuka-deer715／Yorushika Player](https://github.com/Asuka-deer715/yorushika-player) 的非官方衍生版本，以 `v0.1.6` 為基礎。這一版為 Apple Silicon Mac 加入繁體中文介面、Spotify、Apple Music 和 YouTube Music，也保留網易雲音樂、QQ 音樂、酷狗音樂與 Bilibili。

![macOS 版的串流音樂頁面，可選擇預設平台或切換至帳號音源](docs/macos-streaming.png)

## 在 Mac 上開始聽

1. 從本專案的 **Releases** 下載 `Yorushika-arm64.dmg`，打開後將 `Yorushika.app` 拖進「應用程式」。
2. 有自己的音樂檔案，就到「匯入與整理」選取歌曲或資料夾。播放器會記住檔案位置；搬動檔案後可重新關聯。
3. 想聽串流，打開側欄的「串流音樂」。在上方搜尋欄輸入 `ヨルシカ 晴る`，選擇慣用平台，或直接貼上官方歌曲、專輯或歌單連結。

目前提供 Apple Silicon（arm64）版本。安裝檔使用本機臨時簽章，尚未經 Apple 公證。若 macOS 阻擋第一次啟動，可在確認下載來源後，到「系統設定 → 隱私權與安全性」查看「仍要打開」選項。Windows 使用者可前往[原專案的發行頁](https://github.com/Asuka-deer715/yorushika-player/releases)。

## 一首歌，兩種找法

瀏覽專輯時，有對應的本機檔案就能直接播放。沒有檔案時，在「串流音樂」頁首選擇：

- **下方預設平台**：指定 Spotify、Apple Music 或 YouTube Music。點選專輯裡的線上收聽按鈕後，會帶著歌名和藝人前往該平台搜尋。選好版本後，可以把官方連結存成「歌曲與歌單捷徑」。
- **網易雲、QQ 音樂、酷狗**：點「帳號與音源順序」登入，排列平台優先順序。播放時依帳號權限尋找可用版本，也可以從左上角頭像進入個人首頁管理歌單。

| 來源 | 播放方式 |
| --- | --- |
| Spotify | 使用 Mac 桌面 App。可從官方歌曲連結起播，或連接正在播放的 App。未安裝時改用瀏覽器。 |
| Apple Music | 在播放器內查詢台灣目錄，或直接在 Mac「音樂」App 選曲，再連接播放列。 |
| YouTube Music | 在獨立視窗開啟官方網頁播放器，選曲後可從主視窗控制播放。 |
| 網易雲、QQ 音樂、酷狗 | 保留上游的帳號、搜尋、歌單和播放流程。網易雲另有「一起聽」。 |
| Bilibili | 在「串流音樂」下方管理影片連結與登入，亦可匯入本機影片。 |

Spotify 和 Apple Music 首次連線時，請允許 macOS 的「自動化」控制。若播放列沒有曲名，先在對應 App 播放一首歌，再按「連接播放中的 App」。選用一般瀏覽器開啟時，請在瀏覽器操作播放。

播放器內可用 `⌘ Enter` 播放或暫停，`⌘ ←`、`⌘ →` 切換歌曲。按「返回本機」可離開外部遙控模式。平台登入、訂閱、所在地區和曲目授權都會影響可播放的內容。

## 移植心得

這次移植最值得保留的，是原作讓人從一張專輯走進一段故事的方式。可以從《エルマ》翻到作品時間線，也可以在聽歌時留下一句歌詞，之後從書籤跳回那一刻。換了音樂平台，這些入口依然在原來的位置。

開發時最容易誤判的一件事，是把「搜得到」當成「播得出來」。測試〈晴る〉時，先看到了搜尋結果，但真正能確認整合成功的，是暫停後時間停住、拖到第 35 秒後兩個視窗的進度一致，接著切到〈春泥棒〉。這也成了後來實播測試的依據。

另一個取捨是保留兩種播放列。本機播放能直接讀取音訊，適合看即時頻譜、調整同步歌詞、切換 MV。Spotify 和 Apple Music 的聲音由原生 App 播放，夜鹿播放器負責遙控。外部播放不會自動取得音訊、歌詞或完整歌單，也不會把平台歌曲下載到本機。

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
| `npm run smoke:mac -- --bundle` | 載入打包後的程式與 FFmpeg，驗證本機音訊播放及介面 |

Apple Silicon 版預設使用隨附的 FFmpeg，也可用 `YORUSHIKA_FFMPEG` 指定自己的執行檔。開發資料位於 `.runtime/`，請勿將個人媒體、帳號資料或資料庫提交到 Git。

## 致謝與授權

感謝 [Asuka-deer715 與原專案貢獻者](https://github.com/Asuka-deer715/yorushika-player/graphs/contributors) 建立作品目錄、故事時間線、播放場景與音樂平台整合。原作介面組織參考 [Twilight Echo](https://github.com/Px-asen/Twilight_Echo)。另感謝 [LRCLIB](https://lrclib.net/)、[OpenCC](https://github.com/nk2028/opencc-js) 和 [FFmpeg](https://ffmpeg.org/)。

專案自有程式碼沿用 [MIT License](LICENSE)。歌詞卡片整合自 [Lyrics 4U](https://github.com/spacedge/lyric-card-generator)，其 AGPL-3.0 授權與其他第三方聲明見[元件說明](src/desktop/lyrics/card-generator/THIRD_PARTY_NOTICES.txt)。

本專案與ヨルシカ及各音樂平台沒有官方關係。音樂、影片、歌詞、封面、商標與字型屬各自權利人，不包含在程式碼的 MIT 授權內。[ヨルシカ官方作品目錄](https://yorushika.com/discography/)
