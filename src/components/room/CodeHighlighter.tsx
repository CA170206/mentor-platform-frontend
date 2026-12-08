"use client";

import { useMemo } from "react";

const KEYWORDS = new Set([
  "import",
  "from",
  "export",
  "async",
  "await",
  "function",
  "return",
  "const",
  "let",
  "var",
  "if",
  "else",
  "for",
  "while",
  "def",
  "class",
  "SELECT",
  "FROM",
  "WHERE",
  "ORDER",
  "BY",
  "DESC",
  "ASC",
  "CREATE",
  "INDEX",
  "ON",
  "AND",
  "OR",
  "EXPLAIN",
  "ANALYZE",
  "true",
  "false",
  "null",
  "undefined",
]);

function highlightLine(line: string) {
  const trimmed = line.trim();
  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("--") ||
    trimmed.startsWith("#")
  ) {
    return <span className="text-slate-500 italic">{line}</span>;
  }

  const tokens = line.split(/(\s+|[(){}[\].,:;="'`])/g);
  return tokens.map((tok, idx) => {
    if (!tok) return null;
    if (
      (tok.startsWith('"') && tok.endsWith('"')) ||
      (tok.startsWith("'") && tok.endsWith("'")) ||
      (tok.startsWith("`") && tok.endsWith("`"))
    ) {
      return (
        <span key={idx} className="text-emerald-300">
          {tok}
        </span>
      );
    }
    if (KEYWORDS.has(tok) || KEYWORDS.has(tok.toUpperCase())) {
      return (
        <span key={idx} className="font-medium text-violet-400">
          {tok}
        </span>
      );
    }
    if (/^\d+$/.test(tok)) {
      return (
        <span key={idx} className="text-amber-300">
          {tok}
        </span>
      );
    }
    return (
      <span key={idx} className="text-slate-200">
        {tok}
      </span>
    );
  });
}

export function CodeHighlighter({ code }: { code: string }) {
  const lines = useMemo(() => code.split("\n"), [code]);

  return (
    <pre className="overflow-x-auto font-mono text-xs leading-6 sm:text-[13px]">
      <code>
        {lines.map((line, idx) => (
          <div key={idx} className="flex">
            <span className="mr-4 inline-block w-8 shrink-0 select-none text-right text-slate-600">
              {idx + 1}
            </span>
            <span className="min-w-0 flex-1 whitespace-pre">
              {highlightLine(line)}
            </span>
          </div>
        ))}
      </code>
    </pre>
  );
}
