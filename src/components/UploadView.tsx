"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "./ui/Icon";

export function UploadView({
  inboxConfigured,
}: {
  inboxConfigured: boolean;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<
    Array<{ name: string; status: "pending" | "ok" | "error"; message?: string }>
  >([]);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (files.length === 0) return;
    setBusy(true);
    const next = files.map((f) => ({ name: f.name, status: "pending" as const }));
    setResults(next);

    for (let i = 0; i < files.length; i++) {
      const form = new FormData();
      form.append("file", files[i]);
      try {
        const res = await fetch("/api/upload", { method: "POST", body: form });
        const j = await res.json().catch(() => ({}));
        setResults((prev) =>
          prev.map((r, idx) =>
            idx === i
              ? res.ok
                ? { ...r, status: "ok", message: `Drive ID: ${j.driveFileId}` }
                : { ...r, status: "error", message: j.error ?? res.statusText }
              : r,
          ),
        );
      } catch (err) {
        setResults((prev) =>
          prev.map((r, idx) =>
            idx === i
              ? { ...r, status: "error", message: (err as Error).message }
              : r,
          ),
        );
      }
    }
    setBusy(false);
  };

  return (
    <div className="flex-1 overflow-y-auto fade-in">
      <header className="px-4 md:px-8 pt-6 md:pt-8 pb-5 bg-white border-b border-[var(--border)]">
        <Link
          href="/documents"
          className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-3)] hover:text-[var(--ink)] mb-2"
        >
          <Icon name="chevLeft" size={14} /> All documents
        </Link>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight">
          Upload Documents
        </h1>
        <p className="text-[13px] md:text-[14px] text-[var(--ink-3)] mt-1">
          Files are pushed to your Drive Inbox folder. The next scan extracts
          them and adds rows to the list.
        </p>
      </header>

      <div className="px-4 md:px-8 py-6 max-w-3xl mx-auto space-y-5 w-full">
        {!inboxConfigured && (
          <div className="archive-card p-4 bg-[#FFFBEB] border-[#FCD34D] text-[13px] flex items-start gap-2">
            <Icon name="alert" size={16} className="text-[var(--warning)] mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-[var(--warning)]">
                Drive Inbox folder not configured
              </div>
              <div className="text-[var(--ink-2)] mt-1">
                Set <span className="font-mono">drive_inbox_folder_id</span> in{" "}
                <Link href="/settings" className="text-[var(--primary)] underline">
                  Settings → Pipeline
                </Link>{" "}
                first. You also need{" "}
                <span className="font-mono">GOOGLE_SERVICE_ACCOUNT_JSON</span>{" "}
                set in the container env.
              </div>
            </div>
          </div>
        )}

        <section className="archive-card p-5 bg-white">
          <div className="eyebrow mb-2">Step 1</div>
          <h2 className="font-semibold text-[15px] mb-3">Pick files</h2>

          <label
            data-testid="upload-drop"
            className="block border-2 border-dashed border-[var(--border-2)] rounded-md p-8 text-center cursor-pointer hover:bg-[var(--surface)]"
          >
            <input
              data-testid="upload-input"
              type="file"
              multiple
              className="hidden"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            <Icon name="inbox" size={28} className="text-[var(--ink-3)] mx-auto mb-2" />
            <div className="text-[14px] font-medium">
              Click to choose one or more files
            </div>
            <div className="text-[12px] text-[var(--ink-3)] mt-1">
              PDFs, photos (jpg / png), or any document Telegram would accept.
            </div>
          </label>

          {files.length > 0 && (
            <ul className="mt-4 space-y-1 text-[12px]">
              {files.map((f) => (
                <li key={f.name} className="flex items-center justify-between gap-2">
                  <span className="font-mono truncate">{f.name}</span>
                  <span className="text-[var(--ink-3)] shrink-0">
                    {(f.size / 1024).toFixed(1)} KB
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="archive-card p-5 bg-white">
          <div className="eyebrow mb-2">Step 2</div>
          <h2 className="font-semibold text-[15px] mb-3">Send to Drive Inbox</h2>
          <button
            type="button"
            data-testid="upload-btn"
            onClick={start}
            disabled={busy || files.length === 0 || !inboxConfigured}
            className="btn-primary px-4 py-2 rounded-md text-[13px] flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name="send" size={14} />
            {busy ? "Uploading…" : `Upload ${files.length || ""} file${files.length === 1 ? "" : "s"}`}
          </button>

          {results.length > 0 && (
            <ul className="mt-4 space-y-2 text-[12px]">
              {results.map((r, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2 last:border-0"
                >
                  <span className="font-mono truncate">{r.name}</span>
                  <span
                    className="shrink-0 font-medium"
                    style={{
                      color:
                        r.status === "ok"
                          ? "var(--success)"
                          : r.status === "error"
                            ? "var(--danger)"
                            : "var(--ink-3)",
                    }}
                  >
                    {r.status === "pending" && "Uploading…"}
                    {r.status === "ok" && "Uploaded"}
                    {r.status === "error" && (r.message ?? "Failed")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="archive-card p-5 bg-white">
          <div className="eyebrow mb-2">Step 3</div>
          <h2 className="font-semibold text-[15px] mb-3">Run a scan</h2>
          <p className="text-[13px] text-[var(--ink-2)] mb-3">
            Files in the Inbox are picked up by the next scheduled scan, or you
            can trigger one now.
          </p>
          <button
            type="button"
            onClick={async () => {
              const res = await fetch("/api/scan", { method: "POST" });
              const j = await res.json().catch(() => ({}));
              alert(
                res.ok
                  ? `Scan complete. Processed: ${j.processed ?? 0}, failed: ${j.failed ?? 0}, skipped: ${j.skipped ?? 0}.`
                  : `Scan failed: ${j.error ?? res.statusText}`,
              );
            }}
            className="btn-ghost border border-[var(--border-2)] px-3 py-2 rounded-md text-[13px] flex items-center gap-2"
          >
            <Icon name="refresh" size={14} /> Run scan now
          </button>
        </section>
      </div>
    </div>
  );
}
