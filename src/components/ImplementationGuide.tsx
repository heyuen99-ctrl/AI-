import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { PYTHON_REFERENCE_SCRIPT } from "../data/defaults";

export const ImplementationGuide: React.FC = () => {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedPy, setCopiedPy] = useState(false);

  const installCmd =
    "pip install faster-whisper opencc-python-reimplemented";

  const handleCopy = async (text: string, target: "cmd" | "py") => {
    await navigator.clipboard.writeText(text);
    if (target === "cmd") {
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2000);
    } else {
      setCopiedPy(true);
      setTimeout(() => setCopiedPy(false), 2000);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          本地離線部署指南 (Faster-Whisper + OpenCC)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
          若您的團隊有超過 1 小時的未公開 4K 影片檔案需完全離線處理，可參考以下架構在本機部署 Python 批次管線，並與本網站的「專屬詞庫 replace.json」搭配使用。
        </p>
      </div>

      {/* 4-step pipeline overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          {
            step: "01. 音訊提取 (FFmpeg)",
            desc: "將 MP4 / MOV 快速抽取為 16kHz 單聲道 WAV 音軌，減少檔案體積並加速語音辨識。",
          },
          {
            step: "02. 語音轉文字 (Faster-Whisper)",
            desc: "採用 large-v3 模型與 word_timestamps=True，搭配台灣 Vlog 引導提示詞取得字級時間戳。",
          },
          {
            step: "03. 台灣用語轉換 (OpenCC s2twp)",
            desc: "將辨識結果強制轉為台灣繁體並替換兩岸用詞差異（如 軟件→軟體、視頻→影片）。",
          },
          {
            step: "04. YT 標點淨化與智慧斷句",
            desc: "把逗號與頓號轉為空格、去除句尾句號，並依 18 字上限與 0.4 秒停頓切分字幕。",
          },
        ].map((item) => (
          <div
            key={item.step}
            className="p-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#111827] space-y-1.5"
          >
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {item.step}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {item.desc}
            </p>
          </div>
        ))}
      </div>

      {/* Environment Install */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            1. 環境安裝指令 (需先安裝 Python 與 FFmpeg)
          </span>
          <button
            type="button"
            onClick={() => handleCopy(installCmd, "cmd")}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            {copiedCmd ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>已複製</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>複製指令</span>
              </>
            )}
          </button>
        </div>
        <pre className="p-4 text-xs sm:text-sm font-mono text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#0D131F] overflow-x-auto">
          {installCmd}
        </pre>
      </div>

      {/* Python Script */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-mono">
            2. auto_sub_tw.py 本地核心腳本
          </span>
          <button
            type="button"
            onClick={() => handleCopy(PYTHON_REFERENCE_SCRIPT, "py")}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            {copiedPy ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>已複製程式碼</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>複製腳本</span>
              </>
            )}
          </button>
        </div>
        <pre className="p-4 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#0D131F] overflow-x-auto max-h-[480px]">
          {PYTHON_REFERENCE_SCRIPT}
        </pre>
      </div>
    </div>
  );
};
