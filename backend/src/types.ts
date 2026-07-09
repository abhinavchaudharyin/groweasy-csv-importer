import { z } from "zod";

/**
 * The four lead statuses the GrowEasy CRM understands.
 * The AI is instructed to only ever pick one of these, never invent a new one.
 */
export const CRM_STATUSES = [
  "GOOD_LEAD_FOLLOW_UP",
  "DID_NOT_CONNECT",
  "BAD_LEAD",
  "SALE_DONE",
] as const;

/**
 * Known campaign/project sources. If the AI cannot confidently match a row
 * to one of these, it must leave data_source blank rather than guess.
 */
export const CRM_DATA_SOURCES = [
  "leads_on_demand",
  "meridian_tower",
  "eden_park",
  "varah_swamy",
  "sarjapur_plots",
] as const;

// Zod schema for a single normalized CRM record coming back from the AI.
// Using `.catch()` / optional fields means a partially-wrong AI response
// degrades gracefully instead of throwing away the whole batch.
export const CrmRecordSchema = z.object({
  created_at: z.string().nullable().default(null),
  name: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
  country_code: z.string().nullable().default(null),
  mobile_without_country_code: z.string().nullable().default(null),
  company: z.string().nullable().default(null),
  city: z.string().nullable().default(null),
  state: z.string().nullable().default(null),
  country: z.string().nullable().default(null),
  lead_owner: z.string().nullable().default(null),
  crm_status: z.enum(CRM_STATUSES).nullable().default(null),
  crm_note: z.string().nullable().default(null),
  data_source: z.enum(CRM_DATA_SOURCES).nullable().default(null),
  possession_time: z.string().nullable().default(null),
  description: z.string().nullable().default(null),
});

export type CrmRecord = z.infer<typeof CrmRecordSchema>;

// The AI is asked to return an array of these: the mapped record, plus a
// pointer back to which source row it came from so we can reconcile /
// report skips against the original CSV.
export const AiBatchResponseItemSchema = z.object({
  source_row_index: z.number().int(),
  skipped: z.boolean().default(false),
  skip_reason: z.string().nullable().optional().default(null),
  record: CrmRecordSchema.nullable().optional().default(null),
});

export const AiBatchResponseSchema = z.array(AiBatchResponseItemSchema);

export type AiBatchResponseItem = z.infer<typeof AiBatchResponseItemSchema>;

export interface RawCsvRow {
  index: number;
  data: Record<string, string>;
}

export interface SkippedRecord {
  index: number;
  raw: Record<string, string>;
  reason: string;
}

export interface ImportResult {
  totalRows: number;
  totalImported: number;
  totalSkipped: number;
  records: CrmRecord[];
  skipped: SkippedRecord[];
  warnings: string[];
  aiProvider: "gemini" | "heuristic-fallback";
}
