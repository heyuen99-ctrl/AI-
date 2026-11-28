import React from "react";
import { LogOut, Upload } from "lucide-react";
import type { WorkspaceTab } from "../types/subtitle";

export interface AuthUserSummary {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface TopBarProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onTriggerUpload: () => void;
  isProcessing: boolean;
  user?: AuthUserSummary | null;
  onSignOut?: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: "workspace", label: "字幕工作區" },
  { id: "dictionary", label: "專屬詞庫" },
  { id: "export", label: "匯出設定" },
  { id: "guide", label: "本地部署指南" },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onTabChange,
  onTriggerUpload,
  isProcessing,
  user,
  onSignOut,
}) => {
  const userLabel = user?.displayName || user?.email || "Google 使用者";
  const userInitial = userLabel.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-[#2E3440] bg-white/95 dark:bg-[#181B21]/95 backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onTabChange("workspace")}
          className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 rounded"
        >
          What'sub TW 台詞工坊
        </button>

        <nav
          aria-label="主導覽列"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 rounded-sm ${
                  isActive
                    ? "text-slate-900 dark:text-white font-semibold"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-500 dark:bg-yellow-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {user && (
            <div className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#22262F]">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={userLabel}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-yellow-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center shrink-0">
                  {userInitial}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[120px] truncate">
                {userLabel}
              </span>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  title="登出 Google 帳號"
                  aria-label="登出 Google 帳號"
                  className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onTriggerUpload}
            disabled={isProcessing}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-950 bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#181B21]"
          >
            <Upload className="w-4 h-4 stroke-[2.25]" />
            <span>{isProcessing ? "辨識中..." : "匯入影片"}</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="行動版導覽列"
        className="flex md:hidden items-center gap-4 px-4 pb-2.5 overflow-x-auto text-xs font-medium border-t border-slate-100 dark:border-[#2E3440]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`pt-2 pb-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? "text-amber-600 dark:text-yellow-400 font-semibold border-b-2 border-amber-500 dark:border-yellow-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
