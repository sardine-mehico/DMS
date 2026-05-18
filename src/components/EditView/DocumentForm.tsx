"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Document } from "@/lib/db/schema";
import type { Taxonomy } from "@/lib/settings";
import { isoDate } from "@/lib/domain/helpers";
import { MultiSelect } from "../ui/MultiSelect";
import { TagInput } from "../ui/TagInput";
import { Autocomplete } from "../ui/Autocomplete";
import { Icon } from "../ui/Icon";
import { updateDocument, deleteDocument, markProcessed } from "@/app/documents/[id]/actions";

type FormState = {
  doc_name: string;
  vendor_issuer: string;
  doc_number: string;
  amount: string;
  document_date: string;
  doc_type: string[];
  owner: string[];
  category: string;
  subcategory: string;
  tags: string[];
  expiry_date: string;
  reminder_days: string;
  notes: string;
};

function toForm(d: Document): FormState {
  return {
    doc_name: d.doc_name,
    vendor_issuer: d.vendor_issuer ?? "",
    doc_number: d.doc_number ?? "",
    amount: d.amount ? String(d.amount) : "",
    document_date: isoDate(d.document_date as string | null),
    doc_type: d.doc_type ?? [],
    owner: d.owner ?? [],
    category: d.category ?? "",
    subcategory: d.subcategory ?? "",
    tags: d.tags ?? [],
    expiry_date: isoDate(d.expiry_date as string | null),
    reminder_days: (d.reminder_days ?? []).join(", "),
    notes: d.notes ?? "",
  };
}

export function DocumentForm({
  doc,
  ownerEmails,
  tagSuggestions,
  vendorSuggestions,
  taxonomy,
}: {
  doc: Document;
  ownerEmails: Record<string, string>;
  tagSuggestions: string[];
  vendorSuggestions: string[];
  taxonomy: Taxonomy;
}) {
  const [state, setState] = useState<FormState>(toForm(doc));
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);
  const router = useRouter();

  const subcategoryOptions = useMemo(() => {
    return state.category ? (taxonomy.categories[state.category] ?? []) : [];
  }, [state.category, taxonomy.categories]);

  const reminderRecipients = useMemo(() => {
    return state.owner
      .map((o) => ({ owner: o, email: (ownerEmails[o] ?? "").trim() }))
      .filter((x) => x.email !== "");
  }, [state.owner, ownerEmails]);

  const ownersWithoutEmail = state.owner.filter(
    (o) => !(ownerEmails[o] ?? "").trim(),
  );

  const update = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setState((s) => ({ ...s, [k]: v }));

  const buildPatch = () => {
    const reminderDays = state.reminder_days
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 0);
    return {
      doc_name: state.doc_name,
      vendor_issuer: state.vendor_issuer || null,
      doc_number: state.doc_number || null,
      amount: state.amount === "" ? null : state.amount,
      document_date: state.document_date || null,
      doc_type: state.doc_type,
      owner: state.owner,
      category: state.category || null,
      subcategory: state.subcategory || null,
      tags: state.tags,
      expiry_date: state.expiry_date || null,
      reminder_days: reminderDays,
      notes: state.notes || null,
    };
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      try {
        await updateDocument(doc.id, buildPatch());
        setToast("Saved");
        setTimeout(() => setToast(null), 1500);
      } catch (err) {
        setToast(`Error: ${(err as Error).message}`);
      }
    });
  };

  const onMarkProcessed = () => {
    startTransition(async () => {
      try {
        await markProcessed(doc.id, buildPatch());
        router.push("/documents?inbox=1");
      } catch (err) {
        setToast(`Error: ${(err as Error).message}`);
      }
    });
  };

  const onDelete = () => {
    if (!confirm(`Delete "${doc.doc_name}"? This cannot be undone.`)) return;
    startTransition(async () => {
      await deleteDocument(doc.id);
    });
  };

  const inInbox = doc.reviewed_at === null;

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Section title="Document" eyebrow="Section 1">
        <Field label="Doc Name" required>
          <input
            data-testid="field-doc_name"
            className="tt-input rounded-md px-3 py-2 text-[13px] w-full"
            value={state.doc_name}
            onChange={(e) => update("doc_name", e.target.value)}
            required
          />
        </Field>
        <Field label="Vendor / Issuer">
          <Autocomplete
            data-testid="field-vendor_issuer"
            value={state.vendor_issuer}
            onChange={(v) => update("vendor_issuer", v)}
            suggestions={vendorSuggestions}
          />
        </Field>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Document Number">
            <input
              data-testid="field-doc_number"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full"
              value={state.doc_number}
              onChange={(e) => update("doc_number", e.target.value)}
            />
          </Field>
          <Field label="Amount (AUD)">
            <input
              data-testid="field-amount"
              type="number"
              step="0.01"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full font-mono"
              value={state.amount}
              onChange={(e) => update("amount", e.target.value)}
            />
          </Field>
          <Field label="Document Date">
            <input
              data-testid="field-document_date"
              type="date"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full font-mono"
              value={state.document_date}
              onChange={(e) => update("document_date", e.target.value)}
            />
          </Field>
        </div>
      </Section>

      <Section title="Categorisation" eyebrow="Section 2">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Document Type">
            <MultiSelect
              value={state.doc_type}
              onChange={(v) => update("doc_type", v)}
              options={taxonomy.doc_types}
              placeholder="Select types…"
            />
          </Field>
          <Field label="Owner/User">
            <MultiSelect
              value={state.owner}
              onChange={(v) => update("owner", v)}
              options={taxonomy.owners}
              placeholder="Select owners…"
            />
          </Field>
          <Field label="Category">
            <select
              data-testid="field-category"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full"
              value={state.category}
              onChange={(e) => {
                update("category", e.target.value);
                update("subcategory", "");
              }}
            >
              <option value="">—</option>
              {taxonomy.category_names.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subcategory">
            <select
              data-testid="field-subcategory"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full"
              value={state.subcategory}
              onChange={(e) => update("subcategory", e.target.value)}
              disabled={!state.category}
            >
              <option value="">—</option>
              {subcategoryOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Tags">
          <TagInput
            value={state.tags}
            onChange={(v) => update("tags", v)}
            suggestions={tagSuggestions}
          />
        </Field>
      </Section>

      <Section title="Expiry & reminders" eyebrow="Section 3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Expiry Date">
            <input
              data-testid="field-expiry_date"
              type="date"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full font-mono"
              value={state.expiry_date}
              onChange={(e) => update("expiry_date", e.target.value)}
            />
          </Field>
          <Field label="Reminder schedule (days before expiry, comma-separated)">
            <input
              data-testid="field-reminder_days"
              className="tt-input rounded-md px-3 py-2 text-[13px] w-full font-mono"
              value={state.reminder_days}
              onChange={(e) => update("reminder_days", e.target.value)}
              placeholder="60, 14"
            />
          </Field>
        </div>
        <div className="rounded-md bg-[var(--surface)] border border-[var(--border)] px-3 py-2 text-[12px]">
          {reminderRecipients.length > 0 ? (
            <div>
              <span className="text-[var(--ink-3)]">Reminders will be sent to:</span>{" "}
              <span className="font-medium">
                {reminderRecipients.map((r) => r.email).join(", ")}
              </span>
            </div>
          ) : (
            <div className="text-[var(--ink-3)]">
              No reminders will be sent (no owner email mapped).
            </div>
          )}
          {ownersWithoutEmail.length > 0 && (
            <div className="mt-1 text-[var(--danger)]">
              <span className="font-medium">{ownersWithoutEmail.join(", ")}</span>{" "}
              has no email set — fix in Settings → Reminder defaults → Owner emails.
            </div>
          )}
        </div>
      </Section>

      <Section title="Notes" eyebrow="Section 4">
        <textarea
          data-testid="field-notes"
          className="tt-input rounded-md px-3 py-2 text-[13px] w-full min-h-[80px]"
          value={state.notes}
          onChange={(e) => update("notes", e.target.value)}
        />
      </Section>

      <Section title="Extracted text" eyebrow="Section 5">
        <details className="archive-card p-4 bg-white">
          <summary className="cursor-pointer text-[13px] font-medium text-[var(--ink-2)] flex items-center justify-between">
            <span>
              Raw AI extraction · confidence{" "}
              <span className="font-mono">{(Number(doc.confidence) * 100).toFixed(0)}%</span>
            </span>
          </summary>
          <pre className="mt-3 whitespace-pre-wrap text-[12px] text-[var(--ink-3)] font-mono leading-relaxed">
            {doc.extracted_text || "(no extracted text)"}
          </pre>
        </details>
      </Section>

      <div className="sticky bottom-0 -mx-4 md:-mx-8 px-4 md:px-8 py-3 bg-white border-t border-[var(--border)] flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onDelete}
          disabled={pending}
          className="px-3 py-2 rounded-md text-[13px] text-[var(--danger)] hover:bg-red-50 flex items-center gap-2"
        >
          <Icon name="trash" size={14} /> Delete
        </button>
        <div className="flex items-center gap-3 flex-wrap">
          {toast && (
            <span
              className="text-[12px]"
              style={{ color: toast.startsWith("Error") ? "var(--danger)" : "var(--success)" }}
            >
              {toast}
            </span>
          )}
          <button
            type="button"
            onClick={() => router.push("/documents")}
            className="btn-ghost border border-[var(--border-2)] px-3 py-2 rounded-md text-[13px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-testid="save-btn"
            disabled={pending}
            className="btn-primary px-4 py-2 rounded-md text-[13px] flex items-center gap-2"
          >
            <Icon name="save" size={14} />
            {pending ? "Saving…" : inInbox ? "Save (keep in inbox)" : "Save"}
          </button>
          {inInbox && (
            <>
              <span className="hidden md:inline-block h-7 border-l border-[var(--border-2)] mx-1" />
              <button
                type="button"
                data-testid="mark-processed-btn"
                onClick={onMarkProcessed}
                disabled={pending}
                className="px-4 py-2 rounded-md text-[13px] font-medium text-white flex items-center gap-2 shadow-sm"
                style={{ background: "var(--success)" }}
              >
                <Icon name="check" size={14} />
                {pending ? "Processing…" : "Mark Processed"}
              </button>
            </>
          )}
        </div>
      </div>
    </form>
  );
}

function Section({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="archive-card p-5 bg-white space-y-4">
      <div>
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <h2 className="font-semibold text-[15px]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[12px] font-medium text-[var(--ink-2)]">
        {label}
        {required && <span className="text-[var(--danger)] ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}
