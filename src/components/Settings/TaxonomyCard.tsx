"use client";

import { useState } from "react";
import { Icon } from "../ui/Icon";
import { SettingsCard, Input } from "./Card";

type Taxonomy = {
  doc_types: string[];
  owners: string[];
  categories: Record<string, string[]>;
};

export function TaxonomyCard({
  docTypes,
  owners,
  categories,
  onChange,
  onSave,
  pending,
}: {
  docTypes: string[];
  owners: string[];
  categories: Record<string, string[]>;
  onChange: (t: Taxonomy) => void;
  onSave: () => void;
  pending: boolean;
}) {
  const setDocTypes = (next: string[]) =>
    onChange({ doc_types: next, owners, categories });
  const setOwners = (next: string[]) =>
    onChange({ doc_types: docTypes, owners: next, categories });
  const setCategories = (next: Record<string, string[]>) =>
    onChange({ doc_types: docTypes, owners, categories: next });

  return (
    <SettingsCard
      icon="archive"
      eyebrow="Section 6"
      title="Taxonomy"
      subtitle="Document types, owners, categories and subcategories that appear in dropdowns and feed the AI prompt."
      footer={
        <button
          type="button"
          onClick={onSave}
          disabled={pending}
          className="btn-primary px-4 py-2 rounded-md text-[13px]"
        >
          Save
        </button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <ChipList
          label="Document Types"
          items={docTypes}
          setItems={setDocTypes}
          placeholder="Add type…"
        />
        <ChipList
          label="Owners / Users"
          items={owners}
          setItems={setOwners}
          placeholder="Add owner…"
        />
      </div>

      <CategoryEditor categories={categories} setCategories={setCategories} />
    </SettingsCard>
  );
}

function ChipList({
  label,
  items,
  setItems,
  placeholder,
}: {
  label: string;
  items: string[];
  setItems: (next: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    if (items.includes(v)) {
      setDraft("");
      return;
    }
    setItems([...items, v]);
    setDraft("");
  };
  return (
    <div>
      <div className="eyebrow mb-2">{label}</div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {items.map((it) => (
          <span
            key={it}
            className="inline-flex items-center gap-1 text-[12px] bg-[var(--surface)] text-[var(--ink-2)] px-2 py-0.5 rounded-full"
          >
            {it}
            <button
              type="button"
              onClick={() => setItems(items.filter((x) => x !== it))}
              className="text-[var(--ink-3)] hover:text-[var(--danger)]"
              aria-label={`remove ${it}`}
            >
              <Icon name="x" size={10} stroke={2.5} />
            </button>
          </span>
        ))}
        {items.length === 0 && (
          <span className="text-[12px] text-[var(--ink-3)]">None yet.</span>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={add}
          className="btn-ghost border border-[var(--border-2)] px-3 py-2 rounded-md text-[13px]"
        >
          Add
        </button>
      </div>
    </div>
  );
}

function CategoryEditor({
  categories,
  setCategories,
}: {
  categories: Record<string, string[]>;
  setCategories: (next: Record<string, string[]>) => void;
}) {
  const names = Object.keys(categories);
  const [selected, setSelected] = useState<string | null>(names[0] ?? null);
  const [newCategory, setNewCategory] = useState("");
  const [newSubcategory, setNewSubcategory] = useState("");

  const addCategory = () => {
    const v = newCategory.trim();
    if (!v || categories[v]) return;
    const next = { ...categories, [v]: [] };
    setCategories(next);
    setSelected(v);
    setNewCategory("");
  };
  const removeCategory = (name: string) => {
    const next = { ...categories };
    delete next[name];
    setCategories(next);
    if (selected === name) {
      const remaining = Object.keys(next);
      setSelected(remaining[0] ?? null);
    }
  };
  const addSubcategory = () => {
    const v = newSubcategory.trim();
    if (!v || !selected) return;
    const cur = categories[selected] ?? [];
    if (cur.includes(v)) return;
    setCategories({ ...categories, [selected]: [...cur, v] });
    setNewSubcategory("");
  };
  const removeSubcategory = (sub: string) => {
    if (!selected) return;
    setCategories({
      ...categories,
      [selected]: (categories[selected] ?? []).filter((x) => x !== sub),
    });
  };

  return (
    <div className="mt-5">
      <div className="eyebrow mb-2">Categories &amp; subcategories</div>
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4">
        <div className="space-y-1">
          {names.map((name) => (
            <div
              key={name}
              className={`flex items-center justify-between rounded-md px-2 py-1.5 text-[13px] ${
                selected === name
                  ? "bg-[var(--primary-light)] text-[var(--primary)] font-semibold"
                  : "hover:bg-[var(--surface)] cursor-pointer"
              }`}
              onClick={() => setSelected(name)}
            >
              <span>{name}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeCategory(name);
                }}
                className="text-[var(--ink-3)] hover:text-[var(--danger)] p-0.5"
                aria-label={`remove ${name}`}
              >
                <Icon name="x" size={12} stroke={2.5} />
              </button>
            </div>
          ))}
          <div className="flex gap-1.5 pt-2">
            <Input
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCategory();
                }
              }}
              placeholder="New category…"
            />
            <button
              type="button"
              onClick={addCategory}
              className="btn-ghost border border-[var(--border-2)] px-2 py-2 rounded-md text-[12px]"
            >
              Add
            </button>
          </div>
        </div>

        <div className="archive-card p-4 bg-white">
          {selected ? (
            <>
              <div className="text-[13px] font-medium mb-2">
                Subcategories of <span className="text-[var(--primary)]">{selected}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {(categories[selected] ?? []).map((sub) => (
                  <span
                    key={sub}
                    className="inline-flex items-center gap-1 text-[12px] bg-[var(--surface)] text-[var(--ink-2)] px-2 py-0.5 rounded-full"
                  >
                    {sub}
                    <button
                      type="button"
                      onClick={() => removeSubcategory(sub)}
                      className="text-[var(--ink-3)] hover:text-[var(--danger)]"
                      aria-label={`remove ${sub}`}
                    >
                      <Icon name="x" size={10} stroke={2.5} />
                    </button>
                  </span>
                ))}
                {(categories[selected] ?? []).length === 0 && (
                  <span className="text-[12px] text-[var(--ink-3)]">None yet.</span>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  value={newSubcategory}
                  onChange={(e) => setNewSubcategory(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSubcategory();
                    }
                  }}
                  placeholder="Add subcategory…"
                />
                <button
                  type="button"
                  onClick={addSubcategory}
                  className="btn-ghost border border-[var(--border-2)] px-3 py-2 rounded-md text-[13px]"
                >
                  Add
                </button>
              </div>
            </>
          ) : (
            <div className="text-[12px] text-[var(--ink-3)]">
              Select a category on the left, or add a new one.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
