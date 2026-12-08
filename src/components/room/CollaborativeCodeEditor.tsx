"use client";

import dynamic from "next/dynamic";
import {
  Check,
  Code2,
  Copy,
  Play,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import type { SupportedLanguageInfo } from "../../lib/types";
import { Button } from "../ui/Button";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] items-center justify-center rounded-xl border border-slate-800 bg-[#070b14] text-xs text-slate-400">
      Loading Monaco Code Editor...
    </div>
  ),
});

interface CollaborativeCodeEditorProps {
  code: string;
  language: string;
  languages: SupportedLanguageInfo[];
  providerReachable: boolean;
  syncStatus: "synced" | "syncing" | "conflict";
  collabVersion: number;
  copiedCode: boolean;
  savingSnapshot: boolean;
  executing: boolean;
  readOnly?: boolean;
  onCodeChange: (value: string) => void;
  onLanguageChange: (languageKey: string) => void;
  onResetTemplate: () => void;
  onCopyCode: () => void;
  onSaveSnapshot: () => void;
  onRunCode: () => void;
}

export function CollaborativeCodeEditor({
  code,
  language,
  languages,
  providerReachable,
  syncStatus,
  collabVersion,
  copiedCode,
  savingSnapshot,
  executing,
  readOnly = false,
  onCodeChange,
  onLanguageChange,
  onResetTemplate,
  onCopyCode,
  onSaveSnapshot,
  onRunCode,
}: CollaborativeCodeEditorProps) {
  const activeLang =
    languages.find((l) => l.key === language) || languages[0] || null;
  const canExecute = Boolean(
    activeLang && activeLang.available && providerReachable
  );

  return (
    <div className="flex flex-col">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-surface px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Code2 size={16} className="shrink-0 text-primary" />
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            aria-label="Programming language"
            disabled={readOnly}
            className="input-field !min-h-[36px] !w-auto max-w-[230px] !py-1 text-xs font-medium"
          >
            {languages.map((lang) => (
              <option key={lang.key} value={lang.key}>
                {lang.name} ({lang.extension})
                {!lang.available ? " [Unavailable]" : ""}
              </option>
            ))}
          </select>

          {activeLang && (
            <span className="badge-primary hidden rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold sm:inline-flex">
              {activeLang.name} · {activeLang.extension}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              syncStatus === "syncing"
                ? "badge-warning"
                : syncStatus === "conflict"
                ? "badge-error"
                : "badge-success"
            }`}
          >
            <Sparkles size={10} />
            {syncStatus === "syncing"
              ? "Syncing..."
              : syncStatus === "conflict"
              ? `Reconciled v${collabVersion}`
              : `Synced v${collabVersion}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<RotateCcw size={13} />}
            disabled={readOnly}
            onClick={onResetTemplate}
            title="Reset editor to starter template for current language"
          >
            Reset
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={copiedCode ? <Check size={13} /> : <Copy size={13} />}
            onClick={onCopyCode}
          >
            {copiedCode ? "Copied" : "Copy"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            loading={savingSnapshot}
            leftIcon={<Save size={13} />}
            onClick={onSaveSnapshot}
          >
            Save snapshot
          </Button>
          <Button
            size="sm"
            loading={executing}
            disabled={!canExecute || executing}
            leftIcon={<Play size={13} />}
            onClick={onRunCode}
            title={
              !providerReachable
                ? "Code execution provider is unreachable"
                : !activeLang?.available
                ? `${activeLang?.name || language} is unavailable on provider`
                : "Run code in remote sandbox"
            }
          >
            {executing ? "Running..." : "Run code"}
          </Button>
        </div>
      </div>

      {/* Live Editor Surface */}
      <div className="bg-[#0a0f1c] p-3 sm:p-4">
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#070b14]">
          <MonacoEditor
            height="360px"
            language={activeLang?.monacoLanguage || "python"}
            theme="vs-dark"
            value={code}
            onChange={(val) => onCodeChange(val ?? "")}
            options={{
              readOnly,
              minimap: { enabled: false },
              fontSize: 13,
              lineNumbers: "on",
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
              wordWrap: "on",
              padding: { top: 12, bottom: 12 },
            }}
          />
        </div>
      </div>
    </div>
  );
}
