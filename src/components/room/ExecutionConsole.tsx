"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Eraser,
  Terminal,
  XCircle,
} from "lucide-react";
import type {
  CodeExecutionResult,
  ExecutionStatusState,
} from "../../lib/types";

interface ExecutionConsoleProps {
  stdin: string;
  onStdinChange: (value: string) => void;
  onClearStdin: () => void;
  executionState: ExecutionStatusState;
  result: CodeExecutionResult | null;
  executionError: string | null;
}

const stateBadgeClass: Record<ExecutionStatusState, string> = {
  Idle: "badge-neutral",
  Submitting: "badge-info",
  Processing: "badge-warning",
  Accepted: "badge-success",
  "Compilation Error": "badge-error",
  "Runtime Error": "badge-error",
  "Time Limit Exceeded": "badge-warning",
  Failed: "badge-error",
};

export function ExecutionConsole({
  stdin,
  onStdinChange,
  onClearStdin,
  executionState,
  result,
  executionError,
}: ExecutionConsoleProps) {
  return (
    <div className="grid gap-4 border-t border-border bg-surface p-4 lg:grid-cols-12">
      {/* Custom Standard Input */}
      <div className="flex min-w-0 flex-col gap-2 lg:col-span-5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="room-stdin"
            className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
          >
            Standard Input (stdin)
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStdinChange("Ada Lovelace")}
              className="text-[11px] font-medium text-primary hover:underline"
            >
              Sample input
            </button>
            {stdin && (
              <button
                type="button"
                onClick={onClearStdin}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                <Eraser size={11} /> Clear
              </button>
            )}
          </div>
        </div>
        <textarea
          id="room-stdin"
          value={stdin}
          onChange={(e) => onStdinChange(e.target.value)}
          rows={5}
          placeholder="Optional custom input passed to stdin..."
          className="input-field min-h-[118px] resize-y font-mono text-xs leading-5"
        />
      </div>

      {/* Sandboxed Output Console */}
      <div className="flex min-w-0 flex-col gap-2 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Terminal size={13} className="text-primary" /> Execution Output
          </span>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${stateBadgeClass[executionState]}`}
            >
              {executionState === "Accepted" && <CheckCircle2 size={11} />}
              {(executionState === "Compilation Error" ||
                executionState === "Runtime Error" ||
                executionState === "Failed") && <XCircle size={11} />}
              {executionState === "Time Limit Exceeded" && (
                <AlertTriangle size={11} />
              )}
              {executionState}
            </span>

            {result?.time && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-muted-foreground">
                <Clock size={11} /> {result.time}
              </span>
            )}
            {result?.memory && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-muted-foreground">
                <Cpu size={11} /> {result.memory}
              </span>
            )}
            {typeof result?.exitCode === "number" && (
              <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-muted-foreground">
                exit {result.exitCode}
              </span>
            )}
          </div>
        </div>

        <div className="min-h-[118px] overflow-auto rounded-xl border border-slate-800 bg-[#070b14] p-3 font-mono text-xs leading-5 text-slate-200">
          {executionError ? (
            <pre className="whitespace-pre-wrap text-red-400">
              {executionError}
            </pre>
          ) : executionState === "Submitting" || executionState === "Processing" ? (
            <p className="text-slate-400">
              {executionState === "Submitting"
                ? "Submitting source code to external sandbox..."
                : "Running code inside isolated sandbox container..."}
            </p>
          ) : !result ? (
            <p className="text-slate-500">
              Click &ldquo;Run code&rdquo; to execute code in the sandbox provider.
            </p>
          ) : (
            <div className="space-y-3">
              {result.compileOutput && (
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Compiler Output
                  </p>
                  <pre className="whitespace-pre-wrap text-amber-200">
                    {result.compileOutput}
                  </pre>
                </div>
              )}

              {result.stdout && (
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Standard Output
                  </p>
                  <pre className="whitespace-pre-wrap text-slate-100">
                    {result.stdout}
                  </pre>
                </div>
              )}

              {result.stderr && (
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-red-400">
                    Standard Error
                  </p>
                  <pre className="whitespace-pre-wrap text-red-300">
                    {result.stderr}
                  </pre>
                </div>
              )}

              {result.message && (
                <pre className="whitespace-pre-wrap text-amber-300">
                  {result.message}
                </pre>
              )}

              {!result.stdout &&
                !result.stderr &&
                !result.compileOutput &&
                !result.message && (
                  <p className="text-slate-400">
                    Program finished with status: {result.providerStatus} (no output produced).
                  </p>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
