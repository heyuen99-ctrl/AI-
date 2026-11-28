import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "應用程式發生預期外錯誤",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("ErrorBoundary caught:", error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      let friendlyMessage = this.state.message;
      if (this.state.message.includes("Missing or insufficient permissions")) {
        friendlyMessage = "資料庫存取權限不足或登入狀態已過期，請重新登入後再試。";
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100 px-4">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-[#2E3440] bg-white dark:bg-[#181B21] p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-amber-600 dark:text-yellow-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold">工作台發生異常</h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed break-words">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>重新整理頁面</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
