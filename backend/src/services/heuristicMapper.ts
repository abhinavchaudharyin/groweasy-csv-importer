import type { CrmRecord, RawCsvRow } from "../types";
import { CRM_STATUSES } from "../types";

/**
 * A dependency-free, non-AI fallback. It never blocks the product from
 * working end-to-end (e.g. no API key configured yet, or the AI provider
 * is down) - it just maps columns by header-name similarity instead of
 * genuine language understanding. Quality is intentionally lower than the
 * AI path; this exists purely so the app degrades instead of failing.
 */

const FIELD_ALIASES: Record<keyof CrmRecord, string[]> = {
  created_at: ["created_at", "created", "date", "lead date", "timestamp", "created on"],
  name: ["name", "full name", "lead name", "customer name", "contact name"],
  email: ["email", "e-mail", "email address", "mail"],
  country_code: ["country_code", "country code", "isd", "dial code"],
  mobile_without_country_code: [
    "mobile",
    "phone",
    "mobile number",
    "phone number",
    "contact number",
    "mobile_without_country_code",
    "whatsapp number",
  ],
  company: ["company", "company name", "organisation", "organization", "business"],
  city: ["city", "town"],
  state: ["state", "province"],
  country: ["country"],
  lead_owner: ["lead_owner", "owner", "assigned to", "sales rep", "agent"],
  crm_status: ["status", "crm_status", "lead status", "stage"],
  crm_note: ["note", "notes", "remark", "remarks", "comment", "comments", "crm_note"],
  data_source: ["source", "data_source", "campaign", "utm_source", "lead source"],
  possession_time: ["possession_time", "possession", "handover time"],
  description: ["description", "details", "message", "requirement"],
};

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[_\-]+/g, " ").trim();
}

function findColumn(headers: string[], aliases: string[]): string | null {
  const normalized = headers.map((h) => ({ original: h, norm: normalizeHeader(h) }));
  for (const alias of aliases) {
    const hit = normalized.find((h) => h.norm === alias);
    if (hit) return hit.original;
  }
  for (const alias of aliases) {
    const hit = normalized.find((h) => h.norm.includes(alias) || alias.includes(h.norm));
    if (hit) return hit.original;
  }
  return null;
}

function extractEmails(value: string): string[] {
  const matches = value.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g);
  return matches ?? [];
}

function extractPhones(value: string): string[] {
  const matches = value.match(/\+?\d[\d\s-]{6,}\d/g);
  return (matches ?? []).map((m) => m.replace(/[\s-]/g, ""));
}

export function heuristicMapRows(
  headers: string[],
  rows: RawCsvRow[]
): { records: CrmRecord[]; skipped: { index: number; raw: Record<string, string>; reason: string }[] } {
  const columnMap = Object.fromEntries(
    (Object.keys(FIELD_ALIASES) as (keyof CrmRecord)[]).map((field) => [
      field,
      findColumn(headers, FIELD_ALIASES[field]),
    ])
  ) as Record<keyof CrmRecord, string | null>;

  const records: CrmRecord[] = [];
  const skipped: { index: number; raw: Record<string, string>; reason: string }[] = [];

  for (const row of rows) {
    const get = (field: keyof CrmRecord): string | null => {
      const col = columnMap[field];
      if (!col) return null;
      const val = row.data[col];
      return val && val.trim().length > 0 ? val.trim() : null;
    };

    const emailRaw = get("email");
    const mobileRaw = get("mobile_without_country_code");

    const emails = emailRaw ? extractEmails(emailRaw) : [];
    const phones = mobileRaw ? extractPhones(mobileRaw) : [];

    if (emails.length === 0 && phones.length === 0) {
      skipped.push({
        index: row.index,
        raw: row.data,
        reason: "No email or mobile number found in this row.",
      });
      continue;
    }

    const extraNotes: string[] = [];
    if (emails.length > 1) extraNotes.push(`Additional emails: ${emails.slice(1).join(", ")}`);
    if (phones.length > 1) extraNotes.push(`Additional numbers: ${phones.slice(1).join(", ")}`);

    const statusRaw = get("crm_status");
    const statusUpper = statusRaw?.toUpperCase().replace(/\s+/g, "_") ?? null;
    const matchedStatus = CRM_STATUSES.find((s) => s === statusUpper) ?? null;

    const record: CrmRecord = {
      created_at: get("created_at"),
      name: get("name"),
      email: emails[0] ?? null,
      country_code: get("country_code"),
      mobile_without_country_code: phones[0] ?? null,
      company: get("company"),
      city: get("city"),
      state: get("state"),
      country: get("country"),
      lead_owner: get("lead_owner"),
      crm_status: matchedStatus,
      crm_note: [get("crm_note"), ...extraNotes].filter(Boolean).join(" | ") || null,
      data_source: null,
      possession_time: get("possession_time"),
      description: get("description"),
    };

    records.push(record);
  }

  return { records, skipped };
}
