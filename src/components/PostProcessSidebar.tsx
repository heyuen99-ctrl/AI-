import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Eraser,
  Languages,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from "lucide-react";
import type { ProcessingOptions } from "../types/subtitle";

interface PostProcessSidebarProps {
  options: ProcessingOptions;
  onOptionsChange: (next: ProcessingOptions) => void;
  contextPrompt: string;
  onContextPromptChange: (value: string) => void;
  hotwords: string;
  onHotwordsChange: (value: string) => void;
  onRunTranscribe: () => void;
  canTranscribeCurrentMedia: boolean;
  isTranscribing: boolean;
  processingStage: string;
  processingPercent: number;
  onApplyTaiwanFormatting: () => void;
  onRunSmartSegment: () => void;
  onRunAiRefine: () => void;
  onRunAiTranslate: (lang: "en" | "ja") => void;
  isAiBusy: boolean;
  overLimitCount: number;
  hasSegments: boolean;
}

export const PostProcessSidebar: React.FC<PostProcessSidebarProps> = ({
  options,
  onOptionsChange,
  contextPrompt,
  onContextPromptChange,
  hotwords,
  onHotwordsChange,
  onRunTranscribe,
  canTranscribeCurrentMedia,
  isTranscribing,
  processingStage,
  processingPercent,
  onApplyTaiwanFormatting,
  onRunSmartSegment,
  onRunAiRefine,
  onRunAiTranslate,
  isAiBusy,
  overLimitCount,
  hasSegments,
}) => {
  const [showAdvancedRules, setShowAdvancedRules] = useState(false);

  const toggle = (key: keyof ProcessingOptions) => {
    onOptionsChange({
      ...options,
      [key]: !options[key],
    });
  };

  return (
    <div className="space-y-4">
      {/* AI Transcription Engine Card */}
      <section
        aria-label="AI 台灣繁體語音辨識引擎"
        className="border border-slate-200 dark:border-[#2E3440] rounded-xl bg-white dark:bg-[#22262F] p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-amber-500 dark:text-yellow-400" />
            <span>AI 台灣繁體語音辨識引擎</span>
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {canTranscribeCurrentMedia ? "媒體已就緒" : "範例模式"}
          </span>
        </div>

        <div>
          <label
            htmlFor="context-prompt-input"
            className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
          >
            影片主題 / 提示詞 (幫助 AI 辨識專有名詞)
          </label>
          <input
            id="context-prompt-input"
            type="text"
            value={contextPrompt}
            onChange={(e) => onContextPromptChange(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#181B21] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-yellow-400"
          />
        </div>

        <div>
          <label
            htmlFor="hotwords-input"
            className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
          >
            專屬熱詞 (以逗號分隔)
          </label>
          <input
            id="hotwords-input"
            type="text"
            value={hotwords}
            onChange={(e) => onHotwordsChange(e.target.value)}
            placeholder="例如：壹加壹, 一粒, 令, 業配"
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#181B21] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-yellow-400"
          />
        </div>

        <button
          type="button"
          onClick={onRunTranscribe}
          disabled={!canTranscribeCurrentMedia || isTranscribing}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Wand2 className="w-4 h-4" />
          <span>
            {isTranscribing
              ? "正在進行 AI 辨識..."
              : canTranscribeCurrentMedia
              ? "重新執行 AI 辨識並上字幕"
              : "匯入影片或音訊後即可執行 AI 辨識"}
          </span>
        </button>

        {(isTranscribing || processingPercent > 0) && (
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between items-center text-xs gap-2">
              <span className="text-amber-600 dark:text-yellow-400 font-medium truncate">
                {processingStage || "正在處理音訊..."}
              </span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {processingPercent}%
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-[#181B21] rounded-full h-2 overflow-hidden border border-slate-200 dark:border-[#2E3440]">
              <div
                className="bg-amber-500 dark:bg-yellow-400 h-full transition-all duration-300"
                style={{ width: `${processingPercent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* What'sub One-Click Toolbox */}
      <section
        aria-label="What'sub 台灣字幕一鍵優化"
        className="border border-slate-200 dark:border-[#2E3440] rounded-xl bg-white dark:bg-[#22262F] p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-amber-500 dark:text-yellow-400" />
            <span>What'sub 台灣字幕一鍵優化</span>
          </h2>
          {overLimitCount > 0 && (
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400 tabular-nums">
              {overLimitCount} 句超字數
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* One-click Taiwan formatting */}
          <button
            type="button"
            disabled={!hasSegments}
            onClick={onApplyTaiwanFormatting}
            className="bg-slate-50 dark:bg-[#181B21] hover:bg-slate-100 dark:hover:bg-[#1E222A] border border-slate-200 dark:border-[#2E3440] p-3 rounded-xl text-left transition group cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-yellow-400 transition">
                台灣習慣排版
              </span>
              <Eraser className="w-3.5 h-3.5 text-amber-500 dark:text-yellow-400" />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              去句尾逗句號、逗號轉空格、OpenCC s2twp 詞庫替換
            </p>
          </button>

          {/* Smart Split Box */}
          <div className="bg-slate-50 dark:bg-[#181B21] border border-slate-200 dark:border-[#2E3440] p-3 rounded-xl flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-xs text-slate-900 dark:text-white">
                智慧斷句拆分
              </span>
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  上限
                </span>
                <input
                  type="number"
                  min={8}
                  max={40}
                  value={options.maxCharsPerLine}
                  onChange={(e) =>
                    onOptionsChange({
                      ...options,
                      maxCharsPerLine: Math.min(
                        40,
                        Math.max(8, Number(e.target.value) || 16)
                      ),
                    })
                  }
                  aria-label="單行字數上限"
                  className="w-11 bg-white dark:bg-[#22262F] border border-slate-200 dark:border-[#2E3440] rounded px-1 py-0.5 text-xs text-center font-mono tabular-nums text-amber-600 dark:text-yellow-400 font-semibold"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  字
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={!hasSegments}
              onClick={onRunSmartSegment}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-white dark:bg-[#22262F] hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 py-1.5 rounded-lg border border-slate-200 dark:border-[#2E3440] transition cursor-pointer disabled:opacity-40"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>執行自動切分長句</span>
            </button>
          </div>
        </div>

        {/* AI Refine & Bilingual Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            disabled={!hasSegments || isAiBusy}
            onClick={onRunAiRefine}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#181B21] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-yellow-400" />
            <span>{isAiBusy ? "AI 處理中..." : "AI 口語校對"}</span>
          </button>
          <button
            type="button"
            disabled={!hasSegments || isAiBusy}
            onClick={() => onRunAiTranslate("en")}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#181B21] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>英文雙語副軌</span>
          </button>
          <button
            type="button"
            disabled={!hasSegments || isAiBusy}
            onClick={() => onRunAiTranslate("ja")}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#181B21] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>日文雙語副軌</span>
          </button>
        </div>

        {/* Fine-grain rule switches */}
        <div className="pt-2 border-t border-slate-200 dark:border-[#2E3440]">
          <button
            type="button"
            onClick={() => setShowAdvancedRules((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
          >
            <span>細部排版規則設定 (OpenCC / 空格 / 標點)</span>
            {showAdvancedRules ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showAdvancedRules && (
            <div className="mt-3 space-y-2.5 text-xs">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">
                  啟用 OpenCC 簡轉繁 (s2twp)
                </span>
                <input
                  type="checkbox"
                  checked={options.enableOpenCC}
                  onChange={() => toggle("enableOpenCC")}
                  className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">
                  句中逗號／頓號改空格
                </span>
                <input
                  type="checkbox"
                  checked={options.commaToSpace}
                  onChange={() => toggle("commaToSpace")}
                  className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
                />
              </label>

              {options.commaToSpace && (
                <div className="flex items-center justify-between gap-2 pl-2">
                  <span className="text-slate-500 dark:text-slate-400">
                    空格寬度
                  </span>
                  <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-slate-100 dark:bg-[#181B21] border border-slate-200 dark:border-[#2E3440]">
                    <button
                      type="button"
                      onClick={() =>
                        onOptionsChange({ ...options, spaceStyle: "half" })
                      }
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        options.spaceStyle === "half"
                          ? "bg-white dark:bg-[#22262F] text-slate-900 dark:text-yellow-400 font-semibold"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      半形
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOptionsChange({ ...options, spaceStyle: "full" })
                      }
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        options.spaceStyle === "full"
                          ? "bg-white dark:bg-[#22262F] text-slate-900 dark:text-yellow-400 font-semibold"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      全形
                    </button>
                  </div>
                </div>
              )}

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">
                  移除句尾多餘句號
                </span>
                <input
                  type="checkbox"
                  checked={options.stripTrailingPeriod}
                  onChange={() => toggle("stripTrailingPeriod")}
                  className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
                />
              </label>

              {options.stripTrailingPeriod && (
                <label className="flex items-center justify-between gap-2 cursor-pointer pl-2">
                  <span className="text-slate-600 dark:text-slate-400">
                    保留問號 (？) 與驚嘆號 (！)
                  </span>
                  <input
                    type="checkbox"
                    checked={options.preserveQuestionAndExclamation}
                    onChange={() => toggle("preserveQuestionAndExclamation")}
                    className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
                  />
                </label>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
