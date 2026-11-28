import React from "react";
import { Lock, Sparkles, Subtitles, Wand2 } from "lucide-react";

interface LoginGateProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  errorMessage: string | null;
}

export const LoginGate: React.FC<LoginGateProps> = ({
  onSignIn,
  isSigningIn,
  errorMessage,
}) => {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100">
      <header className="border-b border-slate-200 dark:border-[#2E3440] bg-white/95 dark:bg-[#181B21]/95">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            What'sub TW 台詞工坊
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Lock className="w-3.5 h-3.5 text-amber-500 dark:text-yellow-400" />
            需登入 Google 帳號
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#181B21] p-7 sm:p-8 shadow-2xl space-y-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-yellow-400">
              <Subtitles className="w-4 h-4" />
              <span>台灣創作者專用 AI 字幕工作台</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              登入 Google 帳號即可開始上字幕
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              使用您的 Google 帳號安全登入後，即可啟用 AI 語音聽打轉錄、台灣繁體口語校對、雙語翻譯，以及個人專屬詞庫雲端同步。
            </p>
          </div>

          <div className="space-y-2.5 rounded-xl bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2E3440] p-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-500 dark:text-yellow-400 shrink-0" />
              <span>AI 聽寫自動輸出台灣日常繁體中文與時間軸</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Wand2 className="w-4 h-4 text-amber-500 dark:text-yellow-400 shrink-0" />
              <span>壹加壹風格去標點空白斷句 + Final Cut Pro (.fcpxml) 匯出</span>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="px-4 py-3 text-xs sm:text-sm rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 leading-relaxed"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-bold rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#181B21]"
          >
            <svg
              aria-hidden="true"
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
            >
              <path
                fill="#111827"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>{isSigningIn ? "正在開啟 Google 登入視窗..." : "使用 Google 帳號登入"}</span>
          </button>
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-[#2E3440] py-4 px-4 sm:px-6 text-xs text-slate-500 dark:text-slate-400 text-center">
        What'sub TW 台詞工坊 · 台灣創作者專用 AI 繁體中文影片上字幕工作台
      </footer>
    </div>
  );
};
