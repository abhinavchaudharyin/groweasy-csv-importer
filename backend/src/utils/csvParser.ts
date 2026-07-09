import { parse } from "csv-parse/sync";
import type { RawCsvRow } from "../types";

export class CsvParseError extends Error {}

/**
 * Parses an uploaded CSV buffer into header-agnostic rows.
 * We deliberately do NOT assume any fixed column names here -
 * whatever headers the file has are kept as-is and handed to the AI later.
 */
export function parseCsvBuffer(buffer: Buffer): {
  headers: string[];
  rows: RawCsvRow[];
} {
  let records: Record<string, string>[];

  try {
    records = parse(buffer, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: true,
    });
  } catch (err) {
    throw new CsvParseError(
      `Could not parse CSV file: ${(err as Error).message}`
    );
  }

  if (records.length === 0) {
    throw new CsvParseError("The CSV file has no data rows.");
  }

  const headers = Object.keys(records[0]);

  const rows: RawCsvRow[] = records.map((data, index) => ({
    index,
    data,
  }));

  return { headers, rows };
}
