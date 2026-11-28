# AI 繁體中文影片上字幕工具實作指南 (參考壹加壹 What'sub)

YouTuber「壹加壹」團隊開發的 **What'sub** 之所以大受歡迎，核心痛點在於解決了市面語音辨識工具「**輸出簡體中文、台灣用語不精準、標點符號冗贅、缺乏自動斷句**」的問題。

要打造一個具備相同核心體驗的 AI 上字幕工具，我們可以結合目前最強的開源語音辨識模型 **OpenAI Whisper (及其優化版 Faster-Whisper)** 與繁簡/台灣用語轉換庫 **OpenCC**。

---

## 一、 核心技術架構 (Tech Stack)

要達到「高準確率、台灣繁體中文、自動斷句、匯出 `.srt`」的目標，建議採用以下技術組合：

1. **音訊提取 (`FFmpeg`)**：將 MP4/MOV 等影片檔快速抽取為 16kHz 單聲道音訊，大幅加速 AI 辨識。
2. **語音轉文字 (`Faster-Whisper`)**：基於 OpenAI Whisper `large-v3` 模型，辨識速度比原版快 4 倍，且支援 `word_timestamps`（字級時間戳記），這是實現「精準斷句」的關鍵。
3. **繁簡與台灣詞彙轉換 (`OpenCC`)**：使用 `s2twp`（簡體到繁體台灣正體，並轉換慣用語，例如：`軟件` $\rightarrow$ `軟體`、`視頻` $\rightarrow$ `影片`）。
4. **台灣字幕排版後處理 (Post-Processing)**：
   * 移除句尾多餘的逗號、句號（台灣 YouTube 字幕習慣以「空格」代替標點符號）。
   * 根據停頓時間與字數上限（如單行最多 16~20 字）自動切分字幕段落。
5. **介面封裝 (選用)**：可用 `Gradio` 或 `Streamlit` 快速建立網頁拖拉介面，或包成 `.exe` 執行檔。

---

## 二、 完整 Python 實作程式碼

以下為可直接執行的 Python 核心腳本。它能讀取影片檔，自動進行台灣口音辨識、轉換台灣繁體用詞、去除多餘標點，並生成標準 `.srt` 字幕檔。

### 1. 環境安裝
請先確保電腦已安裝 Python 與 [FFmpeg](https://ffmpeg.org/)，接著在終端機執行：

```bash
pip install faster-whisper opencc-python-reimplemented
```

### 2. 核心程式 (`auto_sub_tw.py`)

```python
import os
import re
import datetime
from faster_whisper import WhisperModel
import opencc

# 初始化繁體中文轉換器 (s2twp: 簡體到台灣正體 + 台灣慣用詞彙轉換)
cc = opencc.OpenCC('s2twp')

def format_timestamp(seconds: float) -> str:
    """將秒數轉換為 SRT 時間格式 (HH:MM:SS,mmm)"""
    td = datetime.timedelta(seconds=seconds)
    total_seconds = int(td.total_seconds())
    hours = total_seconds // 3600
    minutes = (total_seconds % 3600) // 60
    secs = total_seconds % 60
    millis = int((seconds - int(seconds)) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"

def clean_tw_subtitle(text: str) -> str:
    """
    模仿 What'sub 的台灣字幕習慣處理：
    1. 轉換為台灣繁體中文與慣用語
    2. 將句中逗號、頓號替換為全形/半形空格
    3. 移除句尾的句號、逗號
    """
    # 1. 繁體與詞彙轉換
    text = cc.convert(text)
    
    # 2. 常見台灣口語修正字典 (可自行擴充)
    custom_dict = {
        "裡面": "裡面",
        "什嗎": "什麼",
        "這様": "這樣",
        "那様": "那樣",
        "幹嘛": "幹嘛",
    }
    for k, v in custom_dict.items():
        text = text.replace(k, v)

    # 3. 標點符號處理：台灣 YT 字幕通常不加句號與逗號，改用空格分隔語氣
    text = re.sub(r'[，、；]', ' ', text)  # 句中逗號變空格
    text = re.sub(r'[。！!？?]$', '', text) # 移除句尾標點 (若想保留問號/驚嘆號可拿掉)
    text = re.sub(r'\s+', ' ', text).strip() # 合併多餘空格
    
    return text

def generate_srt(video_path: str, output_srt_path: str, model_size: str = "large-v3"):
    print(f"正在載入 Whisper 模型 ({model_size})...")
    # 若有 NVIDIA 顯卡可改為 device="cuda", compute_type="float16"
    # Mac (Apple Silicon) 或純 CPU 可用 device="cpu", compute_type="int8"
    model = WhisperModel(model_size, device="cpu", compute_type="int8")

    print(f"開始辨識影片：{video_path}")
    # initial_prompt 引導模型輸出繁體中文與台灣語境
    segments, info = model.transcribe(
        video_path,
        language="zh",
        initial_prompt="以下是台灣 YouTuber 的日常對話與 Vlog 內容，請使用繁體中文輸出。",
        vad_filter=True, # 開啟語音活動檢測，過濾無聲片段減少幻覺
        vad_parameters=dict(min_silence_duration_ms=500)
    )

    print(f"偵測語言: {info.language} (信心度: {info.language_probability:.2f})")

    srt_content = []
    index = 1

    for segment in segments:
        start_time = format_timestamp(segment.start)
        end_time = format_timestamp(segment.end)
        cleaned_text = clean_tw_subtitle(segment.text)

        if cleaned_text:
            srt_content.append(f"{index}\n{start_time} --> {end_time}\n{cleaned_text}\n")
            print(f"[{start_time} --> {end_time}] {cleaned_text}")
            index += 1

    with open(output_srt_path, "w", encoding="utf-8") as f:
        f.write("\n".join(srt_content))

    print(f"\n✅ 字幕生成完成！已儲存至：{output_srt_path}")

if __name__ == "__main__":
    input_video = "test_video.mp4"      # 替換為你的影片路徑
    output_srt = "test_video_tw.srt"    # 輸出的 SRT 字幕檔
    
    if os.path.exists(input_video):
        generate_srt(input_video, output_srt, model_size="large-v3")
    else:
        print(f"找不到檔案：{input_video}，請確認路徑是否正確。")
```

---

## 三、 如何做到像 What'sub 一樣好用？（進階優化方向）

如果你希望這個工具不只是腳本，而是能像 What'sub 一樣提供給剪輯師或團隊使用，可以加入以下四個關鍵功能：

### 1. 智慧斷句演算法 (字數與時間限制)
Whisper 預設有時會把一整句長話（30~40字）塞在同一個時間軸裡。
* **做法**：在 `model.transcribe()` 中開啟 `word_timestamps=True`。取得每個字的開始與結束時間後，設定規則：**「當字數超過 18 個中文字，或字與字之間停頓超過 0.4 秒時，強制切分為下一條字幕」**。

### 2. 建立「專屬詞庫 (Custom Dictionary / Hotwords)」
YouTuber 常有固定口頭禪、人名、品牌名（例如：「一粒」、「令」、「業配」、「訂閱按讚」）。
* **做法**：利用 Faster-Whisper 的 `hotwords="一粒 令 壹加壹"` 參數提高特定詞彙的辨識權重，並在後處理階段掛載一份 `replace.json` 進行強制替換。

### 3. 製作圖形化介面 (GUI)
剪輯師通常不喜歡開黑底白字的終端機：
* **做法 A（網頁版介面）**：使用 Python 的 `Gradio` 套件，只需約 15 行程式碼就能做出「拖曳影片上傳 $\rightarrow$ 線上預覽修改文字 $\rightarrow$ 點擊下載 `.srt`」的漂亮網頁。
* **做法 B（桌面版軟體）**：像 What'sub 一樣使用 **Electron + Python** 或 **Tauri** 打包成雙擊即可開啟的桌面應用程式，讓所有運算都在本地端離線完成，保護未公開影片的隱私。

### 4. 支援雙語字幕與 FCPX / Premiere 專案檔
* **Premiere Pro / DaVinci Resolve**：直接匯入 `.srt` 即可。
* **Final Cut Pro (FCPX)**：許多台灣創作者使用 FCPX，建議額外寫一個轉換器，將 `.srt` 轉為 `.fcpxml` 格式，讓字幕匯入時直接套用設定好的字型（如思源黑體）、外框與位置。