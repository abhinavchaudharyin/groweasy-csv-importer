import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  AiBatchResponseSchema,
  CRM_DATA_SOURCES,
  CRM_STATUSES,
  type CrmRecord,
  type ImportResult,
  type RawCsvRow,
  type SkippedRecord,
} from "../types";
import { heuristicMapRows } from "./heuristicMapper";

const AI_BATCH_SIZE = Number(process.env.AI_BATCH_SIZE ?? 15);
const AI_MAX_RETRIES = Number(process.env.AI_MAX_RETRIES ?? 2);
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-1.5-flash";

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/**
 * The system prompt encodes every business rule from the assignment brief
 * as an explicit, checkable instruction rather than a vague suggestion.
 * Keeping the rules as a numbered list (mirroring the brief) makes it easy
 * to audit "did the AI actually follow rule #5" during QA.
 */
function buildSystemPrompt(): string {
  return `You are a data-mapping engine for the GrowEasy CRM. You receive raw CSV rows exported from arbitrary sources (Facebook Lead Ads, Google Ads, real-estate CRMs, manually made spreadsheets, sales reports, etc.) and must map each row onto the GrowEasy CRM lead schema.

You never see the same column names twice - column names vary by source. Infer meaning from header text AND from the values themselves (e.g. a column with values like "9876543210" is a mobile number even if the header just says "Contact").

## Output contract
Return ONLY a JSON array, no prose, no markdown fences. One object per input row, in the same order you received them, shaped exactly like:
[
  {
    "source_row_index": <the row's index as given to you>,
    "skipped": <true|false>,
    "skip_reason": <string or null>,
    "record": <object below, or null if skipped>
  }
]

Each "record" object must contain exactly these keys (use null for anything you cannot determine):
created_at, name, email, country_code, mobile_without_country_code, company, city, state, country, lead_owner, crm_status, crm_note, data_source, possession_time, description

## Field rules
1. crm_status: ONLY one of ${CRM_STATUSES.join(", ")}, or null if none fits confidently. Infer from status/stage columns or from free-text remarks (e.g. "closed the deal" -> SALE_DONE, "not interested" -> BAD_LEAD, "could not reach" -> DID_NOT_CONNECT, "asked to call back" -> GOOD_LEAD_FOLLOW_UP).
2. data_source: ONLY one of ${CRM_DATA_SOURCES.join(", ")}, or null if nothing matches confidently. Do not guess - a wrong source is worse than a blank one.
3. created_at: return a value that JavaScript's new Date(...) constructor can parse (e.g. "2026-05-13 14:20:48" or a full ISO string). Reformat non-standard dates (e.g. "13/05/2026") into an unambiguous parseable form when the source format is inferable; otherwise null.
4. crm_note: fold in remarks, follow-up notes, extra comments, and any additional phone numbers / email addresses that don't fit the primary email/mobile fields. Multiple pieces of info should be separated with " | ".
5. Multiple emails or mobile numbers in one field: use the FIRST one as the primary email/mobile, and append the rest into crm_note (do not drop them).
6. Never introduce raw newlines inside any string value - use a space or " | " instead, so each record stays a single logical row.
7. SKIP a row (skipped: true, record: null) if and only if it has NEITHER a usable email NOR a usable mobile number anywhere in its columns. Always explain why in skip_reason. Do not skip rows for any other reason (missing name, missing status, etc. are all fine to keep).
8. Never invent data that is not present or reasonably inferable from the row. Leave fields null rather than fabricating a plausible-looking value.
9. mobile_without_country_code should contain digits only (no country code, no symbols). country_code should look like "+91" style if determinable, else null.

Be decisive and consistent. Two rows with equivalent information should map the same way.`;
}

function buildUserPrompt(headers: string[], batch: RawCsvRow[]): string {
  const rowsPayload = batch.map((r) => ({ source_row_index: r.index, columns: r.data }));
  return `CSV columns detected in this file: ${JSON.stringify(headers)}

Map the following ${batch.length} row(s). Return the JSON array described in your instructions, nothing else.

${JSON.stringify(rowsPayload, null, 2)}`;
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

interface BatchOutcome {
  records: CrmRecord[];
  skipped: SkippedRecord[];
}

async function callGeminiBatch(
  model: ReturnType<GoogleGenerativeAI["getGenerativeModel"]>,
  systemPrompt: string,
  headers: string[],
  batch: RawCsvRow[]
): Promise<BatchOutcome> {
  const rowByIndex = new Map(batch.map((r) => [r.index, r]));

  const result = await model.generateContent({
    contents: [
      { role: "user", parts: [{ text: `${systemPrompt}\n\n${buildUserPrompt(headers, batch)}` }] },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
    },
  });

  const text = result.response.text();
  const cleaned = stripJsonFences(text);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`AI response was not valid JSON: ${(err as Error).message}`);
  }

  const parsed = AiBatchResponseSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new Error(`AI response did not match expected schema: ${parsed.error.message}`);
  }

  const records: CrmRecord[] = [];
  const skipped: SkippedRecord[] = [];

  for (const item of parsed.data) {
    const sourceRow = rowByIndex.get(item.source_row_index);
    if (!sourceRow) continue; // AI referenced a row we didn't send - ignore defensively

    if (item.skipped || !item.record) {
      skipped.push({
        index: sourceRow.index,
        raw: sourceRow.data,
        reason: item.skip_reason ?? "Skipped by AI (no reason given).",
      });
      continue;
    }

    // Defensive re-check of the "must have email or mobile" business rule,
    // in case the model is inconsistent about it.
    if (!item.record.email && !item.record.mobile_without_country_code) {
      skipped.push({
        index: sourceRow.index,
        raw: sourceRow.data,
        reason: "No email or mobile number found in this row.",
      });
      continue;
    }

    records.push(item.record);
  }

  // Any row the model silently dropped from its response is treated as
  // skipped rather than silently lost.
  for (const row of batch) {
    const covered = parsed.data.some((item) => item.source_row_index === row.index);
    if (!covered) {
      skipped.push({
        index: row.index,
        raw: row.data,
        reason: "AI did not return a result for this row.",
      });
    }
  }

  return { records, skipped };
}

async function runWithRetries<T>(
  fn: () => Promise<T>,
  maxRetries: number,
  onAttemptFail: (attempt: number, err: unknown) => void
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      onAttemptFail(attempt, err);
      if (attempt < maxRetries) {
        await new Promise((res) => setTimeout(res, 500 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

export async function extractCrmRecords(
  headers: string[],
  rows: RawCsvRow[]
): Promise<ImportResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  const warnings: string[] = [];

  if (!apiKey) {
    warnings.push(
      "GEMINI_API_KEY is not set - using the built-in heuristic fallback mapper instead of AI. Field mapping quality will be lower."
    );
    const { records, skipped } = heuristicMapRows(headers, rows);
    return {
      totalRows: rows.length,
      totalImported: records.length,
      totalSkipped: skipped.length,
      records,
      skipped,
      warnings,
      aiProvider: "heuristic-fallback",
    };
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
  const systemPrompt = buildSystemPrompt();
  const batches = chunk(rows, AI_BATCH_SIZE);

  const allRecords: CrmRecord[] = [];
  const allSkipped: SkippedRecord[] = [];

  for (const [batchIndex, batch] of batches.entries()) {
    try {
      const outcome = await runWithRetries(
        () => callGeminiBatch(model, systemPrompt, headers, batch),
        AI_MAX_RETRIES,
        (attempt, err) => {
          warnings.push(
            `Batch ${batchIndex + 1}/${batches.length} attempt ${attempt + 1} failed: ${
              (err as Error).message
            }`
          );
        }
      );
      allRecords.push(...outcome.records);
      allSkipped.push(...outcome.skipped);
    } catch (err) {
      // Batch exhausted all retries: fall back to the heuristic mapper for
      // just this batch, so one bad batch doesn't sink the whole import.
      warnings.push(
        `Batch ${batchIndex + 1}/${batches.length} failed after ${AI_MAX_RETRIES + 1} attempts, using heuristic fallback for these ${batch.length} row(s): ${
          (err as Error).message
        }`
      );
      const fallback = heuristicMapRows(headers, batch);
      allRecords.push(...fallback.records);
      allSkipped.push(...fallback.skipped);
    }
  }

  return {
    totalRows: rows.length,
    totalImported: allRecords.length,
    totalSkipped: allSkipped.length,
    records: allRecords,
    skipped: allSkipped,
    warnings,
    aiProvider: "gemini",
  };
}
