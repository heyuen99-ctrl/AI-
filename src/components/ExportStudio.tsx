import React, { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import type { ExportOptions, ProcessedSegment } from "../types/subtitle";
import {
  generateFcpxml,
  generatePlainText,
  generateSrt,
  generateVtt,
} from "../utils/subtitleEngine";

interface ExportStudioProps {
  segments: ProcessedSegment[];
  options: ExportOptions;
  onOptionsChange: (next: ExportOptions) => void;
}

type ExportFormat = "srt" | "fcpxml" | "vtt" | "txt";

export const ExportStudio: React.FC<ExportStudioProps> = ({
  segments,
  options,
  onOptionsChange,
}) => {
  const [format, setFormat] = useState<ExportFormat>("srt");
  const [includeTimestampsInTxt, setIncludeTimestampsInTxt] = useState(true);
  const [copied, setCopied] = useState(false);

  const outputContent = useMemo(() => {
    switch (format) {
      case "srt":
        return generateSrt(segments, options.includeSecondary);
      case "fcpxml":
        return generateFcpxml(segments, options);
      case "vtt":
        return generateVtt(segments, options.includeSecondary);
      case "txt":
        return generatePlainText(segments, includeTimestampsInTxt);
    }
  }, [format, segments, options, includeTimestampsInTxt]);

  const fileExtension = format;
  const safeBaseName = (options.projectTitle || "SubTW_Subtitles").replace(
    /[^\w\u4e00-\u9fff-]+/g,
    "_"
  );
  const downloadFilename = `${safeBaseName}.${fileExtension}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(outputContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const mime =
      format === "fcpxml"
        ? "application/xml;charset=utf-8"
        : "text/plain;charset=utf-8";
    const blob = new Blob([outputContent], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadFilename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            多格式字幕匯出中心
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            支援 Premiere Pro / DaVinci Resolve (.srt)、Final Cut Pro (.fcpxml) 與網頁播放器 (.vtt)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-500" />
                <span>已複製</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>複製內容</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>下載 {downloadFilename}</span>
          </button>
        </div>
      </div>

      {/* Format Segmented Control */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#181B21] border border-slate-200 dark:border-[#2E3440]">
        {(
          [
            { id: "srt", label: ".SRT 通用標準" },
            { id: "fcpxml", label: ".FCPXML (Final Cut Pro)" },
            { id: "vtt", label: ".VTT 網頁字幕" },
            { id: "txt", label: ".TXT 純文字逐字稿" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFormat(item.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              format === item.id
                ? "bg-white dark:bg-[#22262F] text-slate-900 dark:text-yellow-400 shadow-xs"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Settings Panel */}
        <div className="lg:col-span-4 border border-slate-200 dark:border-[#2E3440] rounded-xl bg-white dark:bg-[#181B21] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            匯出參數設定
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              專案檔名
            </label>
            <input
              type="text"
              value={options.projectTitle}
              onChange={(e) =>
                onOptionsChange({ ...options, projectTitle: e.target.value })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-yellow-400"
            />
          </div>

          {format !== "txt" && (
            <label className="flex items-center justify-between gap-3 cursor-pointer pt-1">
              <span className="text-sm text-slate-700 dark:text-slate-200">
                包含雙語翻譯副軌
              </span>
              <input
                type="checkbox"
                checked={options.includeSecondary}
                onChange={(e) =>
                  onOptionsChange({
                    ...options,
                    includeSecondary: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
              />
            </label>
          )}

          {format === "txt" && (
            <label className="flex items-center justify-between gap-3 cursor-pointer pt-1">
              <span className="text-sm text-slate-700 dark:text-slate-200">
                保留時間碼標記
              </span>
              <input
                type="checkbox"
                checked={includeTimestampsInTxt}
                onChange={(e) => setIncludeTimestampsInTxt(e.target.checked)}
                className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
              />
            </label>
          )}

          {format === "fcpxml" && (
            <div className="pt-3 border-t border-slate-200 dark:border-[#2E3440] space-y-3">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Final Cut Pro 樣式參數
              </div>

              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  影格率 (Frame Rate)
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([24, 30, 60] as const).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() =>
                        onOptionsChange({ ...options, frameRate: fps })
                      }
                      className={`py-1.5 text-xs font-mono rounded-lg border cursor-pointer ${
                        options.frameRate === fps
                          ? "border-amber-500 dark:border-yellow-400 bg-yellow-400/15 text-amber-700 dark:text-yellow-300 font-semibold"
                          : "border-slate-200 dark:border-[#2E3440] text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {fps} fps
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  預設字型 (Font Family)
                </label>
                <select
                  value={options.fcpxmlFontFamily}
                  onChange={(e) =>
                    onOptionsChange({
                      ...options,
                      fcpxmlFontFamily: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Noto Sans TC">思源黑體 (Noto Sans TC)</option>
                  <option value="PingFang TC">蘋方繁體 (PingFang TC)</option>
                  <option value="Source Han Sans TW">
                    思源黑體 (Source Han Sans TW)
                  </option>
                  <option value="GenSenRounded TW">源泉圓體</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    字體大小 (px)
                  </label>
                  <input
                    type="number"
                    min={24}
                    max={120}
                    value={options.fcpxmlFontSize}
                    onChange={(e) =>
                      onOptionsChange({
                        ...options,
                        fcpxmlFontSize: Number(e.target.value) || 62,
                      })
                    }
                    className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    黑邊描邊 (px)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={12}
                    value={options.fcpxmlOutlineWidth}
                    onChange={(e) =>
                      onOptionsChange({
                        ...options,
                        fcpxmlOutlineWidth: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  垂直位置 Y 軸 ({options.fcpxmlPositionY})
                </label>
                <input
                  type="range"
                  min={-480}
                  max={480}
                  step={5}
                  value={options.fcpxmlPositionY}
                  onChange={(e) =>
                    onOptionsChange({
                      ...options,
                      fcpxmlPositionY: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Live Output Preview */}
        <div className="lg:col-span-8 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131F] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono">{downloadFilename}</span>
            <span className="font-mono tabular-nums">
              {segments.length} 條字幕 · {outputContent.length} 字元
            </span>
          </div>
          <pre className="p-4 text-xs sm:text-sm font-mono leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto max-h-[540px] whitespace-pre-wrap">
            {outputContent || "尚未產生字幕內容。"}
          </pre>
        </div>
      </div>
    </div>
  );
};
