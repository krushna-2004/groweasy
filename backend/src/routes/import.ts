import { Router } from "express";
import multer from "multer";
import { parseCsvBuffer } from "../services/csvParser";
import { extractAll } from "../services/aiExtraction";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (_req, file, cb) => {
    const okType =
      file.mimetype === "text/csv" ||
      file.mimetype === "application/vnd.ms-excel" ||
      file.originalname.toLowerCase().endsWith(".csv");
    if (!okType) return cb(new Error("Only .csv files are supported"));
    cb(null, true);
  },
});

const router = Router();

router.post("/process", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded (expected field 'file')" });
    }

    const { headers, rows } = parseCsvBuffer(req.file.buffer);

    if (!headers.length) {
      return res.status(400).json({ error: "Could not detect any CSV headers" });
    }
    if (!rows.length) {
      return res.status(400).json({ error: "CSV contains no data rows" });
    }

    const batchSize = Number(process.env.BATCH_SIZE) || 20;
    const concurrency = Number(process.env.BATCH_CONCURRENCY) || 3;

    const results = await extractAll(rows, batchSize, concurrency);

    const records = results
      .filter((r) => r.status === "imported")
      .map((r) => r.record);

    const skippedRecords = results
      .filter((r) => r.status === "skipped")
      .map((r) => ({ rawIndex: r.rawIndex, reason: r.reason }));

    res.json({
      totalRows: rows.length,
      totalImported: records.length,
      totalSkipped: skippedRecords.length,
      records,
      skippedRecords,
    });
  } catch (err: any) {
    console.error("Import processing error:", err);
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

export default router;
