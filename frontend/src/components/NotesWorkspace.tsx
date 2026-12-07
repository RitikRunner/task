"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Columns2,
  Eye,
  FileCode2,
  LogOut,
  Plus,
  Save,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Wand2,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Note, User } from "@/lib/types";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface NotesWorkspaceProps {
  user: User;
  onLogout: () => void;
}

type ViewMode = "split" | "preview" | "raw";

const SAMPLE_MESSY_NOTE = `SPRINT RETROSPECTIVE:
facilitator: Maya Lin
team: Core Platform
summary:
the release went out smoothly,latency dropped 32%,and zero P1 bugs were reported #engineering #retro

action items:
[] document new sqlite backup procedure
todo: add rate limiting to auth endpoints
[x] deploy auto-formatter pipeline to production

key takeaways:
* automated formatting on save saved 20+ mins per meeting
• keeping raw text alongside formatted markdown prevented data loss
1) schedule next architecture review
2) share metrics with leadership`;

export function NotesWorkspace({ user, onLogout }: NotesWorkspaceProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [rawContent, setRawContent] = useState("");
  const [autoFormat, setAutoFormat] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [showFormattedSource, setShowFormattedSource] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId],
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) {
      for (const t of n.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [notes]);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listNotes({
        q: searchQuery || undefined,
        tag: activeTag || undefined,
      });
      setNotes(list);
      if (list.length > 0 && !list.some((n) => n.id === selectedId)) {
        const first = list[0];
        setSelectedId(first.id);
        setTitle(first.title);
        setRawContent(first.rawContent);
        setAutoFormat(first.autoFormat);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notes");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, activeTag, selectedId]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  function selectNote(note: Note) {
    setSelectedId(note.id);
    setTitle(note.title);
    setRawContent(note.rawContent);
    setAutoFormat(note.autoFormat);
    setStatusMessage(null);
    setError(null);
  }

  function startNewNote(prefillRaw = "", prefillTitle = "") {
    setSelectedId(null);
    setTitle(prefillTitle);
    setRawContent(prefillRaw);
    setAutoFormat(true);
    setStatusMessage(null);
    setError(null);
  }

  const handleSave = useCallback(async () => {
    if (!rawContent.trim() && !title.trim()) {
      setError("Write some content before saving.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let saved: Note;
      if (selectedId) {
        saved = await api.updateNote(selectedId, {
          title,
          rawContent,
          autoFormat,
        });
        setNotes((prev) => prev.map((n) => (n.id === saved.id ? saved : n)));
      } else {
        saved = await api.createNote({
          title,
          rawContent,
          autoFormat,
        });
        setNotes((prev) => [saved, ...prev]);
        setSelectedId(saved.id);
      }
      setTitle(saved.title);
      setRawContent(saved.rawContent);
      setStatusMessage(
        saved.autoFormat
          ? `Saved & auto-formatted (${saved.formatStats.rulesApplied.length} rules applied)`
          : "Saved in raw mode",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setSaving(false);
    }
  }, [selectedId, title, rawContent, autoFormat]);

  async function handleDelete() {
    if (!selectedId) return;
    setError(null);
    try {
      await api.deleteNote(selectedId);
      const remaining = notes.filter((n) => n.id !== selectedId);
      setNotes(remaining);
      if (remaining.length > 0) {
        selectNote(remaining[0]);
      } else {
        startNewNote();
      }
      setStatusMessage("Note deleted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete note");
    }
  }

  // Cmd/Ctrl + S shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave]);

  const isDirty = selectedNote
    ? title !== selectedNote.title ||
      rawContent !== selectedNote.rawContent ||
      autoFormat !== selectedNote.autoFormat
    : Boolean(title.trim() || rawContent.trim());

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Sidebar */}
      <aside className="flex w-80 shrink-0 flex-col border-r border-slate-800 bg-slate-900/50">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">
                NoteForge
              </div>
              <div className="max-w-[140px] truncate text-[11px] text-slate-400">
                {user.name}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-slate-800 p-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => startNewNote()}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              New Note
            </button>
            <button
              type="button"
              onClick={() => startNewNote(SAMPLE_MESSY_NOTE, "")}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500/50 hover:bg-slate-800"
            >
              <Wand2 className="h-3.5 w-3.5 text-indigo-400" />
              Messy Sample
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes..."
              className="w-full rounded-lg border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {allTags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition ${
                  activeTag === null
                    ? "bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/40"
                    : "bg-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                All
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                  className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition ${
                    activeTag === tag
                      ? "bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/40"
                      : "bg-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Tag className="h-2.5 w-2.5" />
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loading ? (
            <div className="p-4 text-center text-xs text-slate-500">
              Loading notes...
            </div>
          ) : notes.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">
              No notes yet. Click &ldquo;New Note&rdquo; or &ldquo;Messy Sample&rdquo; to try auto-formatting.
            </div>
          ) : (
            notes.map((note) => {
              const active = note.id === selectedId;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => selectNote(note)}
                  className={`w-full rounded-xl p-3 text-left transition ${
                    active
                      ? "bg-indigo-500/15 ring-1 ring-indigo-500/40"
                      : "hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-white">
                      {note.title}
                    </span>
                    {note.autoFormat && (
                      <Sparkles className="h-3 w-3 shrink-0 text-indigo-400" />
                    )}
                  </div>
                  {note.summary && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {note.summary}
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <div className="flex flex-wrap gap-1">
                      {note.tags.slice(0, 2).map((t) => (
                        <span
                          key={t}
                          className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                    <span>
                      {new Date(note.updatedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Editor */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {/* Top Toolbar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/30 px-6 py-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title (leave blank to auto-detect from content)..."
            className="min-w-[240px] flex-1 bg-transparent text-lg font-bold text-white placeholder-slate-500 focus:outline-none"
          />

          <div className="flex items-center gap-2.5">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300">
              <input
                type="checkbox"
                checked={autoFormat}
                onChange={(e) => setAutoFormat(e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-500"
              />
              Auto-format on save
            </label>

            <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("split")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  viewMode === "split"
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                Split
              </button>
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  viewMode === "preview"
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Formatted
              </button>
              <button
                type="button"
                onClick={() => setViewMode("raw")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  viewMode === "raw"
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Raw
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : isDirty ? "Save & Format" : "Saved"}
            </button>

            {selectedId && (
              <button
                type="button"
                onClick={() => void handleDelete()}
                title="Delete note"
                className="rounded-lg border border-slate-800 p-1.5 text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {/* Status / Transformation Banner */}
        {(statusMessage || error || selectedNote) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/20 px-6 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {error ? (
                <span className="text-rose-400">{error}</span>
              ) : statusMessage ? (
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {statusMessage}
                </span>
              ) : (
                <span className="text-slate-400">
                  Press <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">⌘S</kbd> or click <strong className="text-slate-200">Save &amp; Format</strong> to run the formatter.
                </span>
              )}

              {selectedNote &&
                selectedNote.formatStats.rulesApplied.map((rule) => (
                  <span
                    key={rule}
                    className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300 ring-1 ring-indigo-500/20"
                  >
                    {rule}
                  </span>
                ))}
            </div>

            {selectedNote && (
              <div className="flex items-center gap-3 text-slate-400">
                <span>{selectedNote.formatStats.wordCount} words</span>
                <span>{selectedNote.formatStats.headingCount} headings</span>
                <span>
                  {selectedNote.formatStats.completedTaskCount}/
                  {selectedNote.formatStats.taskCount} tasks
                </span>
                <span>{selectedNote.formatStats.readingTimeMinutes} min read</span>
              </div>
            )}
          </div>
        )}

        {/* Editor / Preview Panes */}
        <div className="flex flex-1 overflow-hidden">
          {(viewMode === "split" || viewMode === "raw") && (
            <section
              className={`flex flex-1 flex-col ${
                viewMode === "split" ? "border-r border-slate-800" : ""
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-800/60 bg-slate-950 px-5 py-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <span>Raw Input (Your Original Draft)</span>
                {isDirty && (
                  <span className="text-amber-400">Unsaved changes</span>
                )}
              </div>
              <textarea
                value={rawContent}
                onChange={(e) => setRawContent(e.target.value)}
                placeholder={`Type messy notes here and hit Save & Format...\n\nExample:\nMEETING NOTES:\nowner: Jordan\n[] send follow-up email\n* review api latency,cache hit rate,and costs #engineering`}
                className="flex-1 resize-none bg-slate-950 p-6 font-mono text-sm leading-relaxed text-slate-200 placeholder-slate-600 focus:outline-none"
              />
            </section>
          )}

          {(viewMode === "split" || viewMode === "preview") && (
            <section className="flex flex-1 flex-col overflow-hidden bg-slate-900/20">
              <div className="flex items-center justify-between border-b border-slate-800/60 bg-slate-900/40 px-5 py-2 text-[11px] font-medium uppercase tracking-wider text-indigo-300">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3" />
                  Auto-Formatted Output
                </span>
                {selectedNote && (
                  <button
                    type="button"
                    onClick={() => setShowFormattedSource((v) => !v)}
                    className="rounded border border-slate-700 px-2 py-0.5 text-[10px] normal-case text-slate-300 transition hover:bg-slate-800"
                  >
                    {showFormattedSource ? "Rendered View" : "Markdown Source"}
                  </button>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                {selectedNote ? (
                  showFormattedSource ? (
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-300">
                      {selectedNote.formattedContent}
                    </pre>
                  ) : (
                    <MarkdownRenderer content={selectedNote.formattedContent} />
                  )
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
                    <Sparkles className="mb-2 h-6 w-6 text-indigo-400/60" />
                    <p className="text-sm font-medium text-slate-400">
                      Save your note to see it auto-formatted
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-slate-500">
                      Section headers, tasks, bullet lists, key-value pairs, and tags are structured automatically on save.
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

