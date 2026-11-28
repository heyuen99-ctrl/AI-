import React, { useRef, useState } from "react";
import { Download, Plus, RotateCcw, Search, Trash2, Upload } from "lucide-react";
import type { DictionaryEntry } from "../types/subtitle";
import { DEFAULT_DICTIONARY } from "../data/defaults";

interface DictionaryManagerProps {
  entries: DictionaryEntry[];
  onChange: (entries: DictionaryEntry[]) => void;
  onApplyNow?: () => void;
}

export const DictionaryManager: React.FC<DictionaryManagerProps> = ({
  entries,
  onChange,
  onApplyNow,
}) => {
  const [mode, setMode] = useState<"table" | "bulk">("table");
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [search, setSearch] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [bulkText, setBulkText] = useState(() =>
    entries.map((e) => `${e.find}=${e.replace}`).join("\n")
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const syncBulkFromEntries = (next: DictionaryEntry[]) => {
    setBulkText(next.map((e) => `${e.find}=${e.replace}`).join("\n"));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!findText.trim()) return;
    const nextEntry: DictionaryEntry = {
      id: `dict-${Date.now()}`,
      find: findText.trim(),
      replace: replaceText.trim(),
      enabled: true,
      note: noteText.trim() || undefined,
    };
    const next = [nextEntry, ...entries];
    onChange(next);
    syncBulkFromEntries(next);
    setFindText("");
    setReplaceText("");
    setNoteText("");
  };

  const handleToggle = (id: string) => {
    const next = entries.map((entry) =>
      entry.id === id ? { ...entry, enabled: !entry.enabled } : entry
    );
    onChange(next);
  };

  const handleDelete = (id: string) => {
    const next = entries.filter((entry) => entry.id !== id);
    onChange(next);
    syncBulkFromEntries(next);
  };

  const handleSaveBulk = () => {
    const lines = bulkText.split("\n");
    const parsed: DictionaryEntry[] = [];
    lines.forEach((line, idx) => {
      const parts = line.split("=");
      if (parts.length >= 2 && parts[0].trim()) {
        parsed.push({
          id: `bulk-${Date.now()}-${idx}`,
          find: parts[0].trim(),
          replace: parts.slice(1).join("=").trim(),
          enabled: true,
          note: "批次詞庫",
        });
      }
    });
    onChange(parsed);
    onApplyNow?.();
  };

  const handleExportJson = () => {
    const mapObj: Record<string, string> = {};
    for (const item of entries) {
      if (item.enabled && item.find) {
        mapObj[item.find] = item.replace;
      }
    }
    const blob = new Blob([JSON.stringify(mapObj, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "replace.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw new Error("格式錯誤：請上傳 key-value 物件格式的 replace.json");
      }
      const imported: DictionaryEntry[] = Object.entries(parsed)
        .filter(([, v]) => typeof v === "string")
        .map(([k, v], idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          find: k,
          replace: String(v),
          enabled: true,
          note: "匯入詞條",
        }));
      const next = [...imported, ...entries];
      onChange(next);
      syncBulkFromEntries(next);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "無法解析 JSON 檔案");
    } finally {
      e.target.value = "";
    }
  };

  const filtered = entries.filter((entry) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.find.toLowerCase().includes(q) ||
      entry.replace.toLowerCase().includes(q) ||
      (entry.note || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            專屬詞庫與台灣用語替換表
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            設定頻道固定人名、口頭禪或兩岸用語修正，支援表格編輯、批次貼上（<code className="font-mono text-amber-600 dark:text-yellow-400">錯誤詞=正確詞</code>）與匯出 <code className="font-mono">replace.json</code>。
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#181B21] border border-slate-200 dark:border-[#2E3440]">
            <button
              type="button"
              onClick={() => setMode("table")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                mode === "table"
                  ? "bg-white dark:bg-[#22262F] text-slate-900 dark:text-yellow-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              表格模式
            </button>
            <button
              type="button"
              onClick={() => {
                syncBulkFromEntries(entries);
                setMode("bulk");
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                mode === "bulk"
                  ? "bg-white dark:bg-[#22262F] text-slate-900 dark:text-yellow-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              批次文字模式
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#22262F] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>匯入 JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#22262F] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>匯出 replace.json</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(DEFAULT_DICTIONARY);
              syncBulkFromEntries(DEFAULT_DICTIONARY);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2E3440] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#22262F] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重置預設</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="px-4 py-2.5 text-sm rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300">
          {importError}
        </div>
      )}

      {mode === "bulk" ? (
        <div className="p-5 border border-slate-200 dark:border-[#2E3440] rounded-xl bg-white dark:bg-[#181B21] space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            每行一組，格式為 <code className="font-mono text-amber-600 dark:text-yellow-400">錯誤詞=正確詞</code>：
          </p>
          <textarea
            rows={14}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2E3440] rounded-xl p-3.5 font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-yellow-400 leading-relaxed"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveBulk}
              className="px-5 py-2 rounded-lg text-sm font-bold bg-yellow-400 hover:bg-yellow-300 text-slate-950 cursor-pointer"
            >
              儲存並立即套用至字幕
            </button>
          </div>
        </div>
      ) : (
        <>
          <form
            onSubmit={handleAdd}
            className="p-4 border border-slate-200 dark:border-[#2E3440] rounded-xl bg-white dark:bg-[#181B21] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                辨識原文 (尋找)
              </label>
              <input
                type="text"
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                placeholder="例如：水平 / 视频"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-yellow-400"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                強制替換為
              </label>
              <input
                type="text"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                placeholder="例如：水準 / 影片"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-yellow-400"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                備註分類 (選填)
              </label>
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="例如：頻道口頭禪 / 業配品牌"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-yellow-400"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-bold rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>新增規則</span>
              </button>
            </div>
          </form>

          <div className="border border-slate-200 dark:border-[#2E3440] rounded-xl bg-white dark:bg-[#181B21] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2E3440] flex items-center justify-between gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="篩選詞條..."
                  className="pl-8 pr-3 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#0F1115] text-slate-900 dark:text-slate-100 w-56 focus:outline-none focus:ring-2 focus:ring-yellow-400"
                />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                共 {entries.length} 條 · 已啟用 {entries.filter((e) => e.enabled).length} 條
              </div>
            </div>

            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#2E3440] text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0F1115]">
                  <th className="py-2.5 pl-4 pr-2 w-16">啟用</th>
                  <th className="py-2.5 px-3">原文</th>
                  <th className="py-2.5 px-3">替換為</th>
                  <th className="py-2.5 px-3">備註</th>
                  <th className="py-2.5 pl-2 pr-4 w-20 text-right">刪除</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2E3440]/70 text-sm">
                {filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#22262F]/50 transition-colors"
                  >
                    <td className="py-2.5 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={entry.enabled}
                        onChange={() => handleToggle(entry.id)}
                        className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-300">
                      {entry.find}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-amber-600 dark:text-yellow-400">
                      {entry.replace}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400">
                      {entry.note || "—"}
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(entry.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        aria-label={`刪除規則 ${entry.find}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      沒有符合搜尋條件的詞庫條目。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
