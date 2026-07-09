import "dotenv/config";
import express from "express";
import cors from "cors";
import { importRouter } from "./routes/import";

const app = express();
const PORT = Number(process.env.PORT ?? 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:3000";

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.use("/api", importRouter);

// Centralized error handler (e.g. multer's "file too large").
app.use(
  (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: err.message || "Internal server error." });
  }
);

app.listen(PORT, () => {
  console.log(`CSV Importer backend listening on http://localhost:${PORT}`);
  if (!process.env.GEMINI_API_KEY) {
    console.warn(
      "⚠ GEMINI_API_KEY is not set. Running in heuristic fallback mode (no real AI mapping)."
    );
  }
});
