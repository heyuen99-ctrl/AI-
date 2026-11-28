import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Download, Loader2, Moon, Sparkles, Sun } from "lucide-react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "./firebase";
import type {
  DictionaryEntry,
  ExportOptions,
  MediaProjectState,
  ProcessingOptions,
  SubtitleSegment,
  WorkspaceTab,
} from "./types/subtitle";
import {
  DEFAULT_CONTEXT_PROMPT,
  DEFAULT_DICTIONARY,
  DEFAULT_EXPORT_OPTIONS,
  DEFAULT_HOTWORDS,
  DEFAULT_PROCESSING_OPTIONS,
  DEMO_SEGMENTS,
} from "./data/defaults";
import {
  generateFcpxml,
  generatePlainText,
  generateSrt,
  parseSrtOrVtt,
  processSegments,
  smartSegmentSubtitles,
} from "./utils/subtitleEngine";
import {
  extract16kAudioFromFile,
  generateFallbackPeaks,
} from "./utils/audioExtractor";
import {
  ensureUserDocument,
  saveUserPreferences,
  subscribeUserDictionary,
  syncDictionaryToFirestore,
} from "./utils/userStore";
import { TopBar } from "./components/TopBar";
import { LoginGate } from "./components/LoginGate";
import { MediaViewport } from "./components/MediaViewport";
import { SubtitleEditorTable } from "./components/SubtitleEditorTable";
import { PostProcessSidebar } from "./components/PostProcessSidebar";
import { DictionaryManager } from "./components/DictionaryManager";
import { ExportStudio } from "./components/ExportStudio";
import { ImplementationGuide } from "./components/ImplementationGuide";

const STORAGE_DICT_KEY = "subtw_dictionary_v2";

async function parseApiJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  const trimmed = text.trim();
  if (trimmed.startsWith("<")) {
    let isStaticOnlyHost = false;
    try {
      const healthRes = await fetch("/api/health");
      const healthText = await healthRes.text();
      if (healthText.trim().startsWith("<")) {
        isStaticOnlyHost = true;
      }
    } catch {
      // Ignore probe error
    }

    if (isStaticOnlyHost) {
      throw new Error(
        "目前所在網址為純靜態前端託管（例如 ai.studio 自訂網址），未包含後端 /api 伺服器，無法執行雲端 AI 辨識。請使用 AI Studio 預覽視窗或部署至 Cloud Run（.run.app）；您仍可匯入本地 .srt / .vtt 字幕檔進行台灣化排版與 FCPXML 匯出。"
      );
    }

    throw new Error(
      response.ok
        ? "伺服器回傳了非預期網頁內容，請重新整理頁面後再試。"
        : `伺服器回傳錯誤頁面 (HTTP ${response.status})，可能是檔案過大或連線逾時。`
    );
  }
  let parsed: T & { error?: string };
  try {
    parsed = JSON.parse(trimmed) as T & { error?: string };
  } catch {
    throw new Error(`伺服器回應格式非有效 JSON (HTTP ${response.status})`);
  }
  if (!response.ok) {
    throw new Error(parsed.error || `API 請求失敗 (HTTP ${response.status})`);
  }
  return parsed;
}

export default function App() {
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("workspace");
  const [isDark, setIsDark] = useState<boolean>(true);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);

  const [segments, setSegments] = useState<SubtitleSegment[]>(DEMO_SEGMENTS);
  const [options, setOptions] = useState<ProcessingOptions>(
    DEFAULT_PROCESSING_OPTIONS
  );
  const [exportOptions, setExportOptions] = useState<ExportOptions>(
    DEFAULT_EXPORT_OPTIONS
  );
  const [contextPrompt, setContextPrompt] = useState<string>(
    DEFAULT_CONTEXT_PROMPT
  );
  const [hotwords, setHotwords] = useState<string>(DEFAULT_HOTWORDS);

  const [dictionary, setDictionary] = useState<DictionaryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_DICT_KEY);
      if (saved) return JSON.parse(saved) as DictionaryEntry[];
    } catch {
      // Ignore storage read errors
    }
    return DEFAULT_DICTIONARY;
  });

  const [media, setMedia] = useState<MediaProjectState>({
    fileName: "台南美食Vlog_示範片段.mp4",
    mediaUrl: null,
    mediaType: "demo",
    duration: 24,
    waveformPeaks: generateFallbackPeaks(140),
  });

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [isAiBusy, setIsAiBusy] = useState<boolean>(false);
  const [processingStage, setProcessingStage] = useState<string>("");
  const [processingPercent, setProcessingPercent] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentFileRef = useRef<File | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const prefsLoadedForUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        prefsLoadedForUidRef.current = null;
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    let unsubscribeDict: (() => void) | null = null;

    (async () => {
      try {
        const syncedPrefs = await ensureUserDocument(user.uid, {
          contextPrompt: DEFAULT_CONTEXT_PROMPT,
          hotwords: DEFAULT_HOTWORDS,
          maxCharsPerLine: DEFAULT_PROCESSING_OPTIONS.maxCharsPerLine,
        });
        if (cancelled) return;
        setContextPrompt(syncedPrefs.contextPrompt);
        setHotwords(syncedPrefs.hotwords);
        setOptions((prev) => ({
          ...prev,
          maxCharsPerLine: syncedPrefs.maxCharsPerLine,
        }));
        prefsLoadedForUidRef.current = user.uid;

        unsubscribeDict = subscribeUserDictionary(user.uid, (entries, hasDocs) => {
          if (hasDocs) {
            setDictionary(entries);
          }
        });
      } catch (err) {
        if (!cancelled) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    })();

    return () => {
      cancelled = true;
      if (unsubscribeDict) unsubscribeDict();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!user || prefsLoadedForUidRef.current !== user.uid) return;
    const timer = setTimeout(() => {
      saveUserPreferences(user.uid, {
        contextPrompt,
        hotwords,
        maxCharsPerLine: options.maxCharsPerLine,
      }).catch((err) => {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [user, contextPrompt, hotwords, options.maxCharsPerLine]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DICT_KEY, JSON.stringify(dictionary));
    } catch {
      // Ignore storage quota errors
    }
  }, [dictionary]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const processedSegments = useMemo(
    () => processSegments(segments, options, dictionary),
    [segments, options, dictionary]
  );

  const overLimitCount = useMemo(
    () => processedSegments.filter((s) => s.isOverLimit).length,
    [processedSegments]
  );

  const hasSecondaryTrack = useMemo(
    () => segments.some((s) => Boolean(s.secondaryText?.trim())),
    [segments]
  );

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3500);
  };

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    if (!user) {
      throw new Error("請先使用 Google 帳號登入後再執行 AI 處理。");
    }
    const token = await user.getIdToken();
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code: unknown }).code)
          : "";
      if (code === "auth/popup-blocked") {
        setAuthError("瀏覽器已封鎖登入彈跳視窗，請允許彈跳視窗後再點擊一次登入。");
      } else if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request"
      ) {
        setAuthError("已取消 Google 登入視窗，請再試一次。");
      } else if (code === "auth/unauthorized-domain") {
        setAuthError("目前網域尚未加入 Firebase 授權網域清單，請確認控制台設定。");
      } else {
        setAuthError(
          err instanceof Error ? err.message : "Google 登入失敗，請稍後再試。"
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setIsPlaying(false);
    await signOut(auth);
  };

  const handleDictionaryChange = (nextEntries: DictionaryEntry[]) => {
    setDictionary(nextEntries);
    if (user && prefsLoadedForUidRef.current === user.uid) {
      syncDictionaryToFirestore(user.uid, nextEntries).catch((err) => {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      });
    }
  };

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleLoadDemo = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    currentFileRef.current = null;
    setIsPlaying(false);
    setCurrentTime(0);
    setErrorMessage(null);
    setMedia({
      fileName: "台南美食Vlog_示範片段.mp4",
      mediaUrl: null,
      mediaType: "demo",
      duration: 24,
      waveformPeaks: generateFallbackPeaks(140),
    });
    setSegments(DEMO_SEGMENTS);
    setExportOptions((prev) => ({
      ...prev,
      projectTitle: "Whatsub_TW_Tainan_Vlog",
    }));
    showNotice("已載入壹加壹風格範例！試試「台灣習慣排版」或「智慧斷句拆分」");
  };

  const runTranscriptionForFile = async (file: File) => {
    setErrorMessage(null);
    setIsTranscribing(true);
    setProcessingPercent(15);
    setProcessingStage("正在從影片抽取音軌並壓縮為 16kHz 語音...");

    try {
      const extracted = await extract16kAudioFromFile(file, (stage) => {
        setProcessingStage(stage);
      });
      setMedia((prev) => ({
        ...prev,
        duration: extracted.durationSec || prev.duration,
        waveformPeaks: extracted.waveformPeaks,
      }));

      setProcessingPercent(45);
      setProcessingStage(
        `音軌壓縮完成 (${extracted.sizeMB.toFixed(1)} MB)，正在呼叫 AI 聽寫...`
      );

      const headers = await getAuthHeaders();
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers,
        body: JSON.stringify({
          mediaBase64: extracted.audioBase64,
          mimeType: extracted.mimeType,
          contextPrompt,
          hotwords,
          maxCharsPerLine: options.maxCharsPerLine,
        }),
      });

      const data = await parseApiJson<{
        segments?: SubtitleSegment[];
        detectedLanguage?: string;
      }>(response);

      setProcessingPercent(85);
      setProcessingStage("正在解析時間軸並套用台灣字幕格式化...");

      const nextSegments = data.segments || [];
      setSegments(nextSegments);
      setProcessingPercent(100);
      setProcessingStage("完成！已產出台灣繁體中文字幕");
      showNotice(`辨識完成，共產生 ${nextSegments.length} 句台灣繁體字幕`);
    } catch (err) {
      setProcessingPercent(0);
      setProcessingStage("辨識失敗");
      setErrorMessage(
        err instanceof Error ? err.message : "處理檔案時發生錯誤。"
      );
    } finally {
      setIsTranscribing(false);
      setTimeout(() => {
        setProcessingPercent(0);
        setProcessingStage("");
      }, 2500);
    }
  };

  const handleFileSelected = async (file: File) => {
    setActiveTab("workspace");
    setErrorMessage(null);
    setIsPlaying(false);
    setCurrentTime(0);

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".srt") || lowerName.endsWith(".vtt")) {
      const content = await file.text();
      const imported = parseSrtOrVtt(content);
      if (imported.length === 0) {
        setErrorMessage("無法從此字幕檔解析出時間軸條目，請確認為標準 .srt 或 .vtt 格式。");
        return;
      }
      const maxEnd = imported.reduce((m, s) => Math.max(m, s.end), 24);
      setSegments(imported);
      setMedia((prev) => ({
        ...prev,
        fileName: prev.mediaUrl ? prev.fileName : file.name,
        duration: Math.max(prev.duration, maxEnd + 1),
      }));
      const cleanBaseTitle = file.name.replace(/\.[^.]+$/, "");
      setExportOptions((prev) => ({ ...prev, projectTitle: cleanBaseTitle }));
      showNotice(`已匯入 ${imported.length} 句本地字幕，可直接進行台灣化排版與斷句`);
      return;
    }

    currentFileRef.current = file;

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    const isAudio = file.type.startsWith("audio/");

    setMedia({
      fileName: file.name,
      mediaUrl: url,
      mediaType: isAudio ? "audio" : "video",
      duration: 1,
      waveformPeaks: generateFallbackPeaks(140),
    });

    const cleanBaseTitle = file.name.replace(/\.[^.]+$/, "");
    setExportOptions((prev) => ({ ...prev, projectTitle: cleanBaseTitle }));

    await runTranscriptionForFile(file);
  };

  const handleRetranscribeCurrent = async () => {
    if (!currentFileRef.current) return;
    await runTranscriptionForFile(currentFileRef.current);
  };

  const handleApplyTaiwanFormatting = () => {
    const nextOptions: ProcessingOptions = {
      ...options,
      enableOpenCC: true,
      commaToSpace: true,
      stripTrailingPeriod: true,
    };
    setOptions(nextOptions);
    const cleaned = processSegments(segments, nextOptions, dictionary);
    setSegments(
      cleaned.map((c) => ({
        id: c.id,
        start: c.start,
        end: c.end,
        rawText: c.displayText,
        secondaryText: c.secondaryText,
      }))
    );
    showNotice("已完成台灣習慣排版（去標點、空格分隔、OpenCC 與詞庫替換）");
  };

  const handleSmartSegment = () => {
    const next = smartSegmentSubtitles(segments, options, dictionary);
    setSegments(next);
    showNotice(`智慧斷句完成，目前共 ${next.length} 句字幕`);
  };

  const handleAiRefine = async () => {
    if (processedSegments.length === 0) return;
    setErrorMessage(null);
    setIsAiBusy(true);
    try {
      const payload = processedSegments.map((s) => ({
        id: s.id,
        start: s.start,
        end: s.end,
        text: s.displayText,
      }));
      const headers = await getAuthHeaders();
      const response = await fetch("/api/refine", {
        method: "POST",
        headers,
        body: JSON.stringify({
          segments: payload,
          hotwords,
          maxCharsPerLine: options.maxCharsPerLine,
        }),
      });
      const data = await parseApiJson<{ segments?: SubtitleSegment[] }>(
        response
      );
      if (data.segments && data.segments.length > 0) {
        setSegments(data.segments);
        showNotice("已完成錯別字與台灣口語潤飾");
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "AI 校對失敗。");
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleAiTranslate = async (targetLang: "en" | "ja") => {
    if (processedSegments.length === 0) return;
    setErrorMessage(null);
    setIsAiBusy(true);
    try {
      const payload = processedSegments.map((s) => ({
        id: s.id,
        text: s.displayText,
      }));
      const headers = await getAuthHeaders();
      const response = await fetch("/api/translate", {
        method: "POST",
        headers,
        body: JSON.stringify({ segments: payload, targetLang }),
      });
      const data = await parseApiJson<{
        translations?: Array<{ id: string; secondaryText: string }>;
      }>(response);
      const map = new Map(
        (data.translations || []).map((t) => [t.id, t.secondaryText])
      );
      setSegments((prev) =>
        prev.map((seg) => ({
          ...seg,
          secondaryText: map.get(seg.id) ?? seg.secondaryText,
        }))
      );
      showNotice(
        `已生成${targetLang === "ja" ? "日文" : "英文"}雙語副軌字幕`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "雙語翻譯失敗。");
    } finally {
      setIsAiBusy(false);
    }
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setExportMenuOpen(false);
  };

  const handleQuickExport = (format: "srt" | "fcpxml" | "txt") => {
    const base = exportOptions.projectTitle || "whatsub_tw";
    if (format === "srt") {
      const srt = generateSrt(processedSegments, exportOptions.includeSecondary);
      triggerDownload(srt, `${base}.srt`, "text/plain;charset=utf-8");
      showNotice("已匯出標準 .srt 字幕檔");
    } else if (format === "fcpxml") {
      const xml = generateFcpxml(processedSegments, exportOptions);
      triggerDownload(xml, `${base}.fcpxml`, "application/xml;charset=utf-8");
      showNotice("已匯出 Final Cut Pro (.fcpxml) 專案檔");
    } else {
      const txt = generatePlainText(processedSegments, false);
      triggerDownload(txt, `${base}.txt`, "text/plain;charset=utf-8");
      showNotice("已匯出純文字逐字稿 .txt");
    }
  };

  const handleUpdateText = (id: string, newText: string) => {
    setSegments((prev) =>
      prev.map((seg) => (seg.id === id ? { ...seg, customText: newText } : seg))
    );
  };

  const handleUpdateSecondary = (id: string, newText: string) => {
    setSegments((prev) =>
      prev.map((seg) =>
        seg.id === id ? { ...seg, secondaryText: newText } : seg
      )
    );
  };

  const handleSetTime = (id: string, field: "start" | "end", valueSec: number) => {
    setSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== id) return seg;
        const val = Number(valueSec.toFixed(2));
        if (field === "start") {
          return { ...seg, start: Math.min(val, Math.max(0, seg.end - 0.2)) };
        }
        return { ...seg, end: Math.max(val, seg.start + 0.2) };
      })
    );
  };

  const handleSplitSegmentAtCursor = (id: string, cursorPos?: number) => {
    setSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      const target = prev[idx];
      const text = (target.customText ?? target.rawText).trim();
      if (text.length < 2) return prev;

      const splitPoint =
        cursorPos !== undefined && cursorPos > 0 && cursorPos < text.length
          ? cursorPos
          : Math.floor(text.length / 2);

      const firstPart = text.slice(0, splitPoint).trim();
      const secondPart = text.slice(splitPoint).trim();
      if (!firstPart || !secondPart) return prev;

      const ratio = firstPart.length / (firstPart.length + secondPart.length);
      const midTime = Number(
        (target.start + (target.end - target.start) * ratio).toFixed(2)
      );

      const first: SubtitleSegment = {
        ...target,
        id: `${target.id}-a-${Date.now()}`,
        end: midTime,
        rawText: firstPart,
        customText: undefined,
      };
      const second: SubtitleSegment = {
        id: `${target.id}-b-${Date.now()}`,
        start: midTime,
        end: target.end,
        rawText: secondPart,
      };
      const copy = [...prev];
      copy.splice(idx, 1, first, second);
      return copy;
    });
    showNotice("已分割為兩句字幕");
  };

  const handleMergeWithNext = (id: string) => {
    setSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1 || idx >= prev.length - 1) return prev;
      const curr = prev[idx];
      const next = prev[idx + 1];
      const currText = curr.customText ?? curr.rawText;
      const nextText = next.customText ?? next.rawText;
      const merged: SubtitleSegment = {
        ...curr,
        end: next.end,
        rawText: `${currText.trim()} ${nextText.trim()}`,
        customText: undefined,
        secondaryText:
          curr.secondaryText || next.secondaryText
            ? `${curr.secondaryText || ""} ${next.secondaryText || ""}`.trim()
            : undefined,
      };
      const copy = [...prev];
      copy.splice(idx, 2, merged);
      return copy;
    });
    showNotice("已合併相鄰字幕");
  };

  const handleDeleteSegment = (id: string) => {
    setSegments((prev) => prev.filter((s) => s.id !== id));
  };

  const handleAddSegment = () => {
    const lastEnd = segments.length > 0 ? segments[segments.length - 1].end : 0;
    const newStart = Number((lastEnd + 0.2).toFixed(2));
    const newEnd = Number((newStart + 2.5).toFixed(2));
    setSegments((prev) => [
      ...prev,
      {
        id: `seg-new-${Date.now()}`,
        start: newStart,
        end: newEnd,
        rawText: "輸入新字幕台詞",
      },
    ]);
    setMedia((m) => ({ ...m, duration: Math.max(m.duration, newEnd + 0.5) }));
  };

  const handleClearAll = () => {
    setSegments([]);
    showNotice("已清空全部字幕");
  };

  const handleReplaceAll = (findStr: string, replaceStr: string): number => {
    let count = 0;
    setSegments((prev) =>
      prev.map((seg) => {
        const text = seg.customText ?? seg.rawText;
        if (!text.includes(findStr)) return seg;
        const matches = text.split(findStr).length - 1;
        count += matches;
        return {
          ...seg,
          customText: text.split(findStr).join(replaceStr),
        };
      })
    );
    return count;
  };

  if (fatalError) {
    throw fatalError;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100">
        <Loader2 className="w-7 h-7 animate-spin text-amber-500 dark:text-yellow-400" />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          正在驗證 Google 登入狀態...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginGate
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        errorMessage={authError}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,audio/*,.mp4,.mov,.webm,.mp3,.wav,.m4a,.srt,.vtt"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileSelected(f);
          e.target.value = "";
        }}
        className="hidden"
      />

      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onTriggerUpload={handleTriggerUpload}
        isProcessing={isTranscribing}
        user={{
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        }}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5">
        {activeTab === "workspace" && (
          <div className="space-y-5">
            {/* Workspace Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#2E3440]">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  台灣創作者專用 AI 繁體中文上字幕工作台
                </h1>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {media.fileName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{segments.length} 句字幕</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    每行上限 {options.maxCharsPerLine} 字
                  </span>
                  {statusNotice && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        {statusNotice}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsDark((d) => !d)}
                  aria-label={isDark ? "切換為淺色模式" : "切換為深色模式"}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#22262F] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  {isDark ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleLoadDemo}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#22262F] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-amber-500 dark:text-yellow-400" />
                  <span>載入壹加壹風格範例</span>
                </button>

                {/* Quick Export Dropdown */}
                <div className="relative" ref={exportMenuRef}>
                  <button
                    type="button"
                    disabled={segments.length === 0}
                    onClick={() => setExportMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg bg-slate-900 dark:bg-yellow-400 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-yellow-300 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>匯出字幕</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {exportMenuOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#22262F] border border-slate-200 dark:border-[#2E3440] rounded-xl shadow-2xl py-2 z-40">
                      <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400">
                        選擇匯出格式
                      </div>
                      <button
                        type="button"
                        onClick={() => handleQuickExport("srt")}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-[#181B21] flex items-center justify-between transition cursor-pointer"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            標準字幕 (.srt)
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Premiere / DaVinci / YouTube
                          </div>
                        </div>
                        <span className="text-xs font-mono text-amber-600 dark:text-yellow-400 font-semibold">
                          SRT
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickExport("fcpxml")}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-[#181B21] flex items-center justify-between transition border-t border-slate-100 dark:border-[#2E3440] cursor-pointer"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            Final Cut Pro (.fcpxml)
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            帶入台灣黑體樣式時間軸
                          </div>
                        </div>
                        <span className="text-xs font-mono text-blue-500 dark:text-blue-400 font-semibold">
                          XML
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickExport("txt")}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-[#181B21] flex items-center justify-between transition border-t border-slate-100 dark:border-[#2E3440] cursor-pointer"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            純文字逐字稿 (.txt)
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            適合部落格、資訊欄或腳本
                          </div>
                        </div>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400 font-semibold">
                          TXT
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2-Column Studio Layout: Left Video + AI Controls, Right Timeline Editor */}
            <div className="flex flex-col lg:flex-row gap-5 items-start">
              <div className="w-full lg:w-[46%] xl:w-[44%] shrink-0 space-y-4">
                <MediaViewport
                  media={media}
                  segments={processedSegments}
                  currentTime={currentTime}
                  isPlaying={isPlaying}
                  onTimeUpdate={setCurrentTime}
                  onDurationChange={(dur) =>
                    setMedia((m) => ({ ...m, duration: dur || m.duration }))
                  }
                  onPlayToggle={() => setIsPlaying((p) => !p)}
                  onSeek={(t) => setCurrentTime(t)}
                  onFileSelected={handleFileSelected}
                  onLoadDemo={handleLoadDemo}
                  isProcessing={isTranscribing}
                  processingStage={processingStage}
                  processingPercent={processingPercent}
                  errorMessage={errorMessage}
                  onDismissError={() => setErrorMessage(null)}
                />

                <PostProcessSidebar
                  options={options}
                  onOptionsChange={setOptions}
                  contextPrompt={contextPrompt}
                  onContextPromptChange={setContextPrompt}
                  hotwords={hotwords}
                  onHotwordsChange={setHotwords}
                  onRunTranscribe={handleRetranscribeCurrent}
                  canTranscribeCurrentMedia={Boolean(currentFileRef.current)}
                  isTranscribing={isTranscribing}
                  processingStage={processingStage}
                  processingPercent={processingPercent}
                  onApplyTaiwanFormatting={handleApplyTaiwanFormatting}
                  onRunSmartSegment={handleSmartSegment}
                  onRunAiRefine={handleAiRefine}
                  onRunAiTranslate={handleAiTranslate}
                  isAiBusy={isAiBusy}
                  overLimitCount={overLimitCount}
                  hasSegments={segments.length > 0}
                />
              </div>

              <div className="flex-1 min-w-0 w-full">
                <SubtitleEditorTable
                  segments={processedSegments}
                  maxCharsPerLine={options.maxCharsPerLine}
                  currentTime={currentTime}
                  isProcessing={isTranscribing}
                  showSecondary={hasSecondaryTrack}
                  onSeek={(t) => setCurrentTime(t)}
                  onUpdateText={handleUpdateText}
                  onUpdateSecondary={handleUpdateSecondary}
                  onSetTime={handleSetTime}
                  onSplitSegmentAtCursor={handleSplitSegmentAtCursor}
                  onMergeWithNext={handleMergeWithNext}
                  onDeleteSegment={handleDeleteSegment}
                  onAddSegment={handleAddSegment}
                  onClearAll={handleClearAll}
                  onReplaceAll={handleReplaceAll}
                  onTriggerUpload={handleTriggerUpload}
                  onLoadDemo={handleLoadDemo}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "dictionary" && (
          <DictionaryManager
            entries={dictionary}
            onChange={handleDictionaryChange}
            onApplyNow={() => {
              handleApplyTaiwanFormatting();
              setActiveTab("workspace");
            }}
          />
        )}

        {activeTab === "export" && (
          <ExportStudio
            segments={processedSegments}
            options={exportOptions}
            onOptionsChange={setExportOptions}
          />
        )}

        {activeTab === "guide" && <ImplementationGuide />}
      </main>

      <footer className="border-t border-slate-200 dark:border-[#2E3440] py-4 px-4 sm:px-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>
            What'sub TW 台詞工坊 · 台灣創作者專用 AI 繁體中文影片上字幕工作台
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab("dictionary")}
              className="hover:text-slate-900 dark:hover:text-yellow-400 cursor-pointer"
            >
              專屬詞庫
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("export")}
              className="hover:text-slate-900 dark:hover:text-yellow-400 cursor-pointer"
            >
              FCPXML 匯出
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("guide")}
              className="hover:text-slate-900 dark:hover:text-yellow-400 cursor-pointer"
            >
              本地部署指南
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
