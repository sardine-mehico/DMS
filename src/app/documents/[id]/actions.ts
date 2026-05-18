"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db/client";
import { documents, extractionCorrections } from "@/lib/db/schema";
import { DocumentPatchSchema } from "@/lib/validation";
import { diffExtraction } from "@/lib/domain/diff";

function normalisePatch(patch: Record<string, unknown>): Record<string, unknown> {
  const upd: Record<string, unknown> = { ...patch, edited_at: new Date() };
  if (upd.amount !== undefined && upd.amount !== null && upd.amount !== "") {
    upd.amount = String(upd.amount);
  } else if (upd.amount === "" || upd.amount === null) {
    upd.amount = null;
  }
  if (upd.document_date === "") upd.document_date = null;
  if (upd.expiry_date === "") upd.expiry_date = null;
  return upd;
}

export async function updateDocument(id: number, raw: unknown) {
  const patch = DocumentPatchSchema.parse(raw);
  const upd = normalisePatch(patch);
  await db.update(documents).set(upd).where(eq(documents.id, id));
  revalidatePath(`/documents/${id}`);
  revalidatePath(`/documents`);
}

export async function markProcessed(id: number, raw: unknown) {
  const patch = DocumentPatchSchema.parse(raw);
  const upd = normalisePatch(patch);
  upd.reviewed_at = new Date();

  await db.update(documents).set(upd).where(eq(documents.id, id));

  const [row] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (row && row.ai_initial_extraction) {
    const aiExtraction = row.ai_initial_extraction as Record<string, unknown>;
    const userExtraction: Record<string, unknown> = {
      doc_name: row.doc_name,
      doc_type: row.doc_type,
      owner: row.owner,
      category: row.category,
      subcategory: row.subcategory,
      vendor_issuer: row.vendor_issuer,
      doc_number: row.doc_number,
      amount: row.amount,
      tags: row.tags,
      document_date: row.document_date,
      expiry_date: row.expiry_date,
    };
    const { fields_changed } = diffExtraction(aiExtraction, userExtraction);
    if (fields_changed.length > 0) {
      await db.insert(extractionCorrections).values({
        document_id: id,
        ai_extraction: aiExtraction,
        user_extraction: userExtraction,
        fields_changed,
      });
    }
  }

  revalidatePath(`/documents/${id}`);
  revalidatePath(`/documents`);
}

export async function deleteDocument(id: number) {
  await db.delete(documents).where(eq(documents.id, id));
  revalidatePath(`/documents`);
  redirect("/documents");
}
