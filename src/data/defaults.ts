import type {
  DictionaryEntry,
  ExportOptions,
  ProcessingOptions,
  SubtitleSegment,
} from "../types/subtitle";

export const DEMO_FRAME_IMAGE = "/src/assets/images/demo_vlog_frame_1795836153326.jpg";

export const DEFAULT_CONTEXT_PROMPT =
  "台灣 YouTuber 日常 Vlog 對話，包含美食開箱、攝影器材、生活閒聊，請使用台灣繁體中文與口語。";

export const DEFAULT_PROCESSING_OPTIONS: ProcessingOptions = {
  enableOpenCC: true,
  commaToSpace: true,
  spaceStyle: "half",
  stripTrailingPeriod: true,
  preserveQuestionAndExclamation: true,
  maxCharsPerLine: 16,
  pauseThresholdSec: 0.4,
};

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  includeSecondary: true,
  fcpxmlFontFamily: "Noto Sans TC",
  fcpxmlFontSize: 58,
  fcpxmlOutlineWidth: 3,
  fcpxmlPositionY: -410,
  projectTitle: "Whatsub_TW_Tainan_Vlog",
  frameRate: 30,
};

export const DEFAULT_DICTIONARY: DictionaryEntry[] = [
  { id: "d1", find: "軟件", replace: "軟體", enabled: true, note: "台灣資訊詞彙" },
  { id: "d2", find: "視頻", replace: "影片", enabled: true, note: "創作者高頻詞" },
  { id: "d3", find: "水平", replace: "水準", enabled: true, note: "台灣常用詞彙" },
  { id: "d4", find: "質量", replace: "品質", enabled: true, note: "日常慣用語" },
  { id: "d5", find: "早上好", replace: "早安", enabled: true, note: "台灣問候語" },
  { id: "d6", find: "晚上好", replace: "晚安", enabled: true, note: "台灣問候語" },
  { id: "d7", find: "網絡", replace: "網路", enabled: true, note: "台灣資訊詞彙" },
  { id: "d8", find: "屏幕", replace: "螢幕", enabled: true, note: "硬體顯示詞彙" },
  { id: "d9", find: "信息", replace: "訊息", enabled: true, note: "日常用語" },
  { id: "d10", find: "項目", replace: "專案", enabled: true, note: "工作用語" },
  { id: "d11", find: "服務器", replace: "伺服器", enabled: true, note: "技術詞彙" },
  { id: "d12", find: "默認", replace: "預設", enabled: true, note: "軟體設定詞" },
  { id: "d13", find: "什嗎", replace: "什麼", enabled: true, note: "Whisper 常見誤字" },
  { id: "d14", find: "這様", replace: "這樣", enabled: true, note: "異體字修正" },
  { id: "d15", find: "那様", replace: "那樣", enabled: true, note: "異體字修正" },
  { id: "d16", find: "幹嘛", replace: "幹嘛", enabled: true, note: "口語鎖定" },
  { id: "d17", find: "一粒", replace: "一粒", enabled: true, note: "創作者專有名詞" },
  { id: "d18", find: "令", replace: "令", enabled: true, note: "創作者專有名詞" },
  { id: "d19", find: "壹加壹", replace: "壹加壹", enabled: true, note: "頻道名稱鎖定" },
];

export const DEFAULT_HOTWORDS = "壹加壹, 一粒, 令, 業配, 訂閱按讚, 思源黑體, 台南牛肉湯";

export const DEMO_SEGMENTS: SubtitleSegment[] = [
  {
    id: "demo-1",
    start: 0.5,
    end: 3.2,
    rawText: "哈囉大家好 歡迎回到我們的頻道！",
    secondaryText: "Hey everyone, welcome back to our channel!",
  },
  {
    id: "demo-2",
    start: 3.4,
    end: 7.5,
    rawText: "今天我們來到台南永康，要來開箱這間超有名的牛肉湯。",
    secondaryText: "Today we're in Yongkang, Tainan to try this famous beef soup.",
  },
  {
    id: "demo-3",
    start: 7.8,
    end: 12.6,
    rawText: "聽說他們家的湯頭水平非常高，而且每天早上都是限量供應的，晚來根本吃不到！",
    secondaryText: "Heard their broth quality is top-tier and sells out fast every morning!",
  },
  {
    id: "demo-4",
    start: 13.0,
    end: 16.5,
    rawText: "一粒你覺得這碗湯喝起來怎麼樣？",
    secondaryText: "Illy, how does this bowl of soup taste to you?",
  },
  {
    id: "demo-5",
    start: 16.8,
    end: 20.5,
    rawText: "這個肉質真的超級軟嫩，完全沒有腥味 非常推薦！",
    secondaryText: "The beef is super tender with zero gaminess, highly recommend!",
  },
  {
    id: "demo-6",
    start: 20.8,
    end: 23.8,
    rawText: "喜歡這個視頻的話 記得幫我們按讚訂閱喔。",
    secondaryText: "If you liked this video, remember to like and subscribe.",
  },
];

export const PYTHON_REFERENCE_SCRIPT = `import os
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
    """台灣 YT 字幕習慣處理：s2twp 轉換、逗號改空格、去句尾標點"""
    text = cc.convert(text)
    custom_dict = {
        "什嗎": "什麼",
        "這様": "這樣",
        "那様": "那樣",
    }
    for k, v in custom_dict.items():
        text = text.replace(k, v)
    text = re.sub(r'[，、；]', ' ', text)
    text = re.sub(r'[。．]$', '', text)
    text = re.sub(r'\\s+', ' ', text).strip()
    return text

def generate_srt(video_path: str, output_srt_path: str, model_size: str = "large-v3"):
    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(
        video_path,
        language="zh",
        initial_prompt="以下是台灣 YouTuber 的日常對話與 Vlog 內容，請使用繁體中文輸出。",
        word_timestamps=True,
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=500)
    )
    srt_content = []
    for index, segment in enumerate(segments, start=1):
        cleaned = clean_tw_subtitle(segment.text)
        if cleaned:
            srt_content.append(
                f"{index}\\n{format_timestamp(segment.start)} --> {format_timestamp(segment.end)}\\n{cleaned}\\n"
            )
    with open(output_srt_path, "w", encoding="utf-8") as f:
        f.write("\\n".join(srt_content))
`;
