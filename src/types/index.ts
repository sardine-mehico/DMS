import type { Document, Settings } from "@/lib/db/schema";

export type { Document, Settings };

export interface ListStats {
  total: number;
  expiring: number;
  expired: number;
  inbox?: number;
}

export interface ExtractionResult {
  data: ExtractedFields;
  provider: string; // ai_configs.name of the config that produced this result
  model: string;
}

export interface ExtractedFields {
  doc_name: string;
  doc_type?: string[];
  owner?: string[];
  category: string;
  subcategory?: string;
  vendor_issuer?: string;
  doc_number?: string;
  document_date?: string;
  expiry_date?: string;
  amount?: number;
  abn?: string;
  tags?: string[];
  confidence: number;
  extracted_text: string;
  suggested_filename_slug?: string;
}
