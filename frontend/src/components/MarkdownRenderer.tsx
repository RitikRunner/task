"use client";

import React from "react";

interface MarkdownRendererProps {
  content: string;
}

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|https?:\/\/[^\s)]+|#[a-zA-Z][a-zA-Z0-9_-]{1,24})/g);
  return tokens.map((token, idx) => {
    if (!token) return null;
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[0.85em] text-indigo-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (/^https?:\/\//.test(token)) {
      return (
        <a
          key={idx}
          href={token}
          target="_blank"
          rel="noreferrer"
          className="text-indigo-400 underline decoration-indigo-400/40 underline-offset-2 hover:text-indigo-300"
        >
          {token}
        </a>
      );
    }
    if (/^#[a-zA-Z][a-zA-Z0-9_-]{1,24}$/.test(token)) {
      return (
        <span
          key={idx}
          className="inline-block rounded-full bg-indigo-500/15 px-2 py-0.5 text-xs font-medium text-indigo-300"
        >
          {token}
        </span>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  if (!content.trim()) {
    return (
      <p className="text-sm italic text-slate-500">
        Formatted output will appear here after you save your note.
      </p>
    );
  }

  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      elements.push(
        <div
          key={`code-${i}`}
          className="my-3 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/90"
        >
          {lang && (
            <div className="border-b border-slate-800 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {lang}
            </div>
          )}
          <pre className="p-3 font-mono text-xs leading-relaxed text-slate-200">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>,
      );
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const classes =
        level === 1
          ? "mt-4 mb-2 text-xl font-bold tracking-tight text-white"
          : level === 2
            ? "mt-5 mb-2 border-b border-slate-800 pb-1 text-base font-semibold tracking-tight text-indigo-200"
            : "mt-3 mb-1 text-sm font-semibold text-slate-200";
      elements.push(
        <div key={`h-${i}`} className={classes}>
          {renderInline(text)}
        </div>,
      );
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith("> ")) {
      elements.push(
        <blockquote
          key={`bq-${i}`}
          className="my-2 border-l-2 border-indigo-500/70 bg-indigo-500/5 py-1.5 pl-3 pr-2 text-sm italic text-slate-300"
        >
          {renderInline(trimmed.slice(2))}
        </blockquote>,
      );
      i++;
      continue;
    }

    // Task or bullet list group
    if (/^[-*]\s+/.test(trimmed)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const rawItem = lines[i].trim();
        const isNested = lines[i].startsWith("  ");
        const taskMatch = rawItem.match(/^[-*]\s+\[(x|X| )\]\s+(.+)$/);
        if (taskMatch) {
          const checked = taskMatch[1].toLowerCase() === "x";
          items.push(
            <li
              key={`li-${i}`}
              className={`flex items-start gap-2.5 text-sm leading-relaxed ${isNested ? "ml-5" : ""}`}
            >
              <span
                className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                  checked
                    ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                    : "border-slate-600 bg-slate-900 text-transparent"
                }`}
              >
                ✓
              </span>
              <span className={checked ? "text-slate-400 line-through" : "text-slate-200"}>
                {renderInline(taskMatch[2])}
              </span>
            </li>,
          );
        } else {
          const body = rawItem.replace(/^[-*]\s+/, "");
          items.push(
            <li
              key={`li-${i}`}
              className={`flex items-start gap-2.5 text-sm leading-relaxed text-slate-200 ${isNested ? "ml-5" : ""}`}
            >
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
              <span>{renderInline(body)}</span>
            </li>,
          );
        }
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-2 space-y-1.5">
          {items}
        </ul>,
      );
      continue;
    }

    // Numbered list group
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const match = lines[i].trim().match(/^(\d+)\.\s+(.+)$/);
        if (match) {
          items.push(
            <li
              key={`ol-${i}`}
              className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-200"
            >
              <span className="mt-0.5 min-w-[1.25rem] font-mono text-xs font-semibold text-indigo-400">
                {match[1]}.
              </span>
              <span>{renderInline(match[2])}</span>
            </li>,
          );
        }
        i++;
      }
      elements.push(
        <ol key={`ol-grp-${i}`} className="my-2 space-y-1.5">
          {items}
        </ol>,
      );
      continue;
    }

    // Paragraph
    elements.push(
      <p key={`p-${i}`} className="my-2 text-sm leading-relaxed text-slate-200">
        {renderInline(trimmed)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-1">{elements}</div>;
}

