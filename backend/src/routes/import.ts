import { Router } from "express";
import multer from "multer";
import { CsvParseError, parseCsvBuffer } from "../utils/csvParser";
import { extractCrmRecords } from "../services/aiExtractor";

const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB ?? 10);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isCsv =
      file.mimetype === "text/csv" ||
      file.mimetype === "application/vnd.ms-excel" ||
      file.originalname.toLowerCase().endsWith(".csv");
    if (!isCsv) {
      cb(new Error("Only .csv files are accepted."));
      return;
    }
    cb(null, true);
  },
});

export const importRouter = Router();

/**
 * POST /api/import
 * multipart/form-data, field name "file" containing the CSV.
 *
 * This is the ONLY endpoint that touches the AI - the frontend already did
 * its own client-side parse+preview before the user hits Confirm, and this
 * route re-parses the file server-side (never trusting the client's parse)
 * before handing rows to the AI in batches.
 */
importRouter.post("/import", (req, res) => {
  upload.single("file")(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: "No file uploaded. Expected a 'file' field." });
      return;
    }

    let headers: string[];
    let rows: ReturnType<typeof parseCsvBuffer>["rows"];

    try {
      const parsed = parseCsvBuffer(req.file.buffer);
      headers = parsed.headers;
      rows = parsed.rows;
    } catch (err) {
      if (err instanceof CsvParseError) {
        res.status(422).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: "Unexpected error while parsing the CSV." });
      return;
    }

    try {
      const result = await extractCrmRecords(headers, rows);
      res.status(200).json(result);
    } catch (err) {
      console.error("AI extraction failed:", err);
      res.status(502).json({
        error:
          "The AI mapping step failed unexpectedly. Please try again, or check server logs / GEMINI_API_KEY.",
      });
    }
  });
});
