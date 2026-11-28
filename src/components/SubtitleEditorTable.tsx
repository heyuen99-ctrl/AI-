import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ListVideo,
  Merge,
  Play,
  Plus,
  Replace,
  Scissors,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { ProcessedSegment } from "../types/subtitle";
import { formatCompactTime, parseTimeInput } from "../utils/subtitleEngine";

interface SubtitleEditorTableProps {
  segments: ProcessedSegment[];
  maxCharsPerLine: number;
  currentTime: number;
  isProcessing: boolean;
  showSecondary: boolean;
  onSeek: (time: number) => void;
  onUpdateText: (id: string, newText: string) => void;
  onUpdateSecondary: (id: string, newText: string) => void;
  onSetTime: (id: string, field: "start" | "end", valueSec: number) => void;
  onSplitSegmentAtCursor: (id: string, cursorPos?: number) => void;
  onMergeWithNext: (id: string) => void;
  onDeleteSegment: (id: string) => void;
  onAddSegment: () => void;
  onClearAll: () => void;
  onReplaceAll: (findStr: string, replaceStr: string) => number;
  onTriggerUpload: () => void;
  onLoadDemo: () => void;
}

export const SubtitleEditorTable: React.FC<SubtitleEditorTableProps> = ({
  segments,
  maxCharsPerLine,
  currentTime,
  isProcessing,
  showSecondary,
  onSeek,
  onUpdateText,
  onUpdateSecondary,
  onSetTime,
  onSplitSegmentAtCursor,
  onMergeWithNext,
  onDeleteSegment,
  onAddSegment,
  onClearAll,
  onReplaceAll,
  onTriggerUpload,
  onLoadDemo,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "overlimit">("all");
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findInput, setFindInput] = useState("");
  const [replaceInput, setReplaceInput] = useState("");
  const [replaceNotice, setReplaceNotice] = useState<string | null>(null);

  const overLimitCount = useMemo(
    () => segments.filter((s) => s.isOverLimit).length,
    [segments]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return segments.filter((seg) => {
      if (filterMode === "overlimit" && !seg.isOverLimit) return false;
      if (!q) return true;
      return (
        seg.displayText.toLowerCase().includes(q) ||
        seg.rawText.toLowerCase().includes(q) ||
        (seg.secondaryText || "").toLowerCase().includes(q)
      );
    });
  }, [segments, searchQuery, filterMode]);

  const handleBatchReplace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!findInput.trim()) return;
    const count = onReplaceAll(findInput, replaceInput);
    setReplaceNotice(`已替換 ${count} 處「${findInput}」`);
    setTimeout(() => setReplaceNotice(null), 3000);
  };

  return (
    <section
      aria-label="字幕時間軸列表編輯器"
      className="border border-slate-200 dark:border-[#2E3440] rounded-xl bg-white dark:bg-[#181B21] overflow-hidden flex flex-col"
    >
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2E3440] flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#181B21]">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap">
            <ListVideo className="w-4 h-4 text-amber-500 dark:text-yellow-400" />
            <span>字幕時間軸</span>
            <span className="font-mono tabular-nums text-amber-600 dark:text-yellow-400">
              ({segments.length} 句)
            </span>
          </span>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋台詞..."
              className="pl-8 pr-2.5 py-1.5 w-36 sm:w-44 text-xs rounded-lg border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#0F1115] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-yellow-400"
            />
          </div>

          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2E3440]">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`px-2 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === "all"
                  ? "bg-white dark:bg-[#22262F] text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              全部
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("overlimit")}
              className={`px-2 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === "overlimit"
                  ? "bg-white dark:bg-[#22262F] text-amber-600 dark:text-amber-400 shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              超字 ({overLimitCount})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowFindReplace((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              showFindReplace
                ? "border-yellow-400 bg-yellow-400/15 text-amber-700 dark:text-yellow-300"
                : "border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#22262F] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            }`}
          >
            <Replace className="w-3.5 h-3.5" />
            <span>尋找取代</span>
          </button>

          <button
            type="button"
            onClick={onAddSegment}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#22262F] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-amber-500 dark:text-yellow-400" />
            <span>新增字幕列</span>
          </button>

          {segments.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              title="清空全部字幕"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#22262F] text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Hint Bar */}
      <div className="px-4 py-1.5 border-b border-slate-100 dark:border-[#2E3440]/70 bg-slate-50/40 dark:bg-[#0F1115]/60 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
        <span>
          點擊 <span className="font-semibold text-amber-600 dark:text-yellow-400">▶</span> 可跳轉播放，直接輸入時間碼可微調，在文字中按{" "}
          <kbd className="px-1 py-0.5 rounded border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#22262F] font-mono text-[10px]">
            Enter
          </kbd>{" "}
          可在游標處分割為兩句
        </span>
      </div>

      {/* Find & Replace Drawer */}
      {showFindReplace && (
        <form
          onSubmit={handleBatchReplace}
          className="px-4 py-2.5 border-b border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#0F1115] flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={findInput}
            onChange={(e) => setFindInput(e.target.value)}
            placeholder="尋找文字"
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#181B21] text-slate-900 dark:text-slate-100 w-36 focus:outline-none focus:ring-2 focus:ring-yellow-400"
          />
          <span className="text-xs text-slate-400">→</span>
          <input
            type="text"
            value={replaceInput}
            onChange={(e) => setReplaceInput(e.target.value)}
            placeholder="取代為"
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#181B21] text-slate-900 dark:text-slate-100 w-36 focus:outline-none focus:ring-2 focus:ring-yellow-400"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-bold bg-yellow-400 hover:bg-yellow-300 text-slate-950 rounded-md cursor-pointer whitespace-nowrap"
          >
            全部取代
          </button>
          {replaceNotice && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 ml-1">
              {replaceNotice}
            </span>
          )}
        </form>
      )}

      {/* Content */}
      {isProcessing ? (
        <div className="divide-y divide-slate-100 dark:divide-[#2E3440]/70">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="px-4 py-3.5 flex items-center gap-4 animate-pulse">
              <div className="w-6 h-4 bg-slate-200 dark:bg-[#22262F] rounded" />
              <div className="w-28 h-5 bg-slate-200 dark:bg-[#22262F] rounded" />
              <div className="flex-1 h-6 bg-slate-200 dark:bg-[#22262F] rounded" />
              <div className="w-16 h-4 bg-slate-200 dark:bg-[#22262F] rounded" />
            </div>
          ))}
        </div>
      ) : segments.length === 0 ? (
        <div className="py-16 px-6 text-center flex flex-col items-center gap-3">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            目前還沒有任何字幕
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
            請在左側上傳影片進行 AI 語音辨識，或載入台南美食 Vlog 範例立即體驗台灣習慣排版與智慧斷句。
          </p>
          <div className="flex items-center gap-3 mt-2">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-950 bg-yellow-400 hover:bg-yellow-300 rounded-lg cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>上傳影片 / 音訊</span>
            </button>
            <button
              type="button"
              onClick={onLoadDemo}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#22262F] cursor-pointer"
            >
              載入 Vlog 範例
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-10 px-6 text-center text-sm text-slate-500 dark:text-slate-400">
          找不到符合篩選條件的字幕條目。
        </div>
      ) : (
        <div className="p-3 space-y-2 max-h-[680px] overflow-y-auto">
          {filtered.map((seg, index) => {
            const isActive = currentTime >= seg.start && currentTime <= seg.end;
            const realIdx = segments.findIndex((s) => s.id === seg.id);
            const canMergeNext = realIdx >= 0 && realIdx < segments.length - 1;

            return (
              <div
                key={seg.id}
                className={`rounded-xl p-2.5 border transition-colors ${
                  isActive
                    ? "border-amber-400 dark:border-yellow-400 bg-amber-50/70 dark:bg-[#22262F]"
                    : "border-slate-200 dark:border-[#2E3440] bg-slate-50/50 dark:bg-[#13161C] hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  {/* Index + Editable Time Range */}
                  <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
                    <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500 w-6 text-right select-none">
                      #{realIdx >= 0 ? realIdx + 1 : index + 1}
                    </span>

                    <div className="flex items-center gap-1 bg-white dark:bg-[#0F1115] border border-slate-200 dark:border-[#2E3440] rounded-lg px-2 py-1">
                      <button
                        type="button"
                        onClick={() => onSeek(seg.start)}
                        title="跳轉至此時間播放"
                        className="text-amber-500 dark:text-yellow-400 hover:text-amber-600 dark:hover:text-yellow-300 mr-0.5 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>

                      <input
                        key={`start-${seg.id}-${seg.start}`}
                        type="text"
                        defaultValue={formatCompactTime(seg.start)}
                        onBlur={(e) =>
                          onSetTime(seg.id, "start", parseTimeInput(e.target.value))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        aria-label={`第 ${realIdx + 1} 條開始時間`}
                        className="w-13 bg-transparent font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200 focus:text-amber-600 dark:focus:text-yellow-400 focus:outline-none text-center"
                      />
                      <span className="text-slate-400 text-xs">→</span>
                      <input
                        key={`end-${seg.id}-${seg.end}`}
                        type="text"
                        defaultValue={formatCompactTime(seg.end)}
                        onBlur={(e) =>
                          onSetTime(seg.id, "end", parseTimeInput(e.target.value))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        aria-label={`第 ${realIdx + 1} 條結束時間`}
                        className="w-13 bg-transparent font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200 focus:text-amber-600 dark:focus:text-yellow-400 focus:outline-none text-center"
                      />
                    </div>
                  </div>

                  {/* Text input with Enter-to-split at cursor */}
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={seg.displayText}
                      onChange={(e) => onUpdateText(seg.id, e.target.value)}
                      onFocus={() => onSeek(seg.start)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          onSplitSegmentAtCursor(
                            seg.id,
                            e.currentTarget.selectionStart ?? undefined
                          );
                        }
                      }}
                      aria-label={`第 ${realIdx + 1} 條字幕內容`}
                      className="w-full bg-white/80 dark:bg-[#0F1115]/80 focus:bg-white dark:focus:bg-[#0F1115] border border-transparent focus:border-amber-400 dark:focus:border-yellow-400 rounded-lg px-3 py-1.5 text-sm text-slate-900 dark:text-white font-medium focus:outline-none transition"
                    />
                  </div>

                  {/* Char count + row actions */}
                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-mono tabular-nums mr-1 ${
                        seg.isOverLimit
                          ? "text-amber-600 dark:text-amber-400 font-semibold"
                          : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      {seg.isOverLimit && (
                        <AlertTriangle
                          className="w-3 h-3"
                          aria-label="超過單行字數上限"
                        />
                      )}
                      {seg.charCount}/{maxCharsPerLine}字
                    </span>

                    <button
                      type="button"
                      onClick={() => onSplitSegmentAtCursor(seg.id)}
                      title="拆分為兩句"
                      className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-yellow-400 hover:bg-slate-200/60 dark:hover:bg-[#22262F] rounded-lg transition cursor-pointer"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                    </button>

                    {canMergeNext && (
                      <button
                        type="button"
                        onClick={() => onMergeWithNext(seg.id)}
                        title="與下一句合併"
                        className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-yellow-400 hover:bg-slate-200/60 dark:hover:bg-[#22262F] rounded-lg transition cursor-pointer"
                      >
                        <Merge className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteSegment(seg.id)}
                      title="刪除此句"
                      className="p-1.5 text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Optional Secondary Bilingual Row + Metadata */}
                {(showSecondary ||
                  seg.wasConvertedByOpenCC ||
                  seg.appliedDictionaryHits.length > 0) && (
                  <div className="mt-1.5 sm:pl-[196px] space-y-1">
                    {showSecondary && (
                      <input
                        type="text"
                        value={seg.secondaryText || ""}
                        onChange={(e) =>
                          onUpdateSecondary(seg.id, e.target.value)
                        }
                        placeholder="副軌雙語翻譯..."
                        className="w-full px-2.5 py-1 rounded-md border border-transparent hover:border-slate-200 dark:hover:border-[#2E3440] focus:border-amber-400 dark:focus:border-yellow-400 bg-transparent text-xs text-slate-500 dark:text-slate-400 focus:outline-none"
                      />
                    )}
                    {(seg.wasConvertedByOpenCC ||
                      seg.appliedDictionaryHits.length > 0) && (
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 px-1 truncate">
                        {seg.wasConvertedByOpenCC && <span>OpenCC s2twp</span>}
                        {seg.wasConvertedByOpenCC &&
                          seg.appliedDictionaryHits.length > 0 && (
                            <span className="mx-1.5">·</span>
                          )}
                        {seg.appliedDictionaryHits.length > 0 && (
                          <span>
                            詞庫修正: {seg.appliedDictionaryHits.join("、")}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
