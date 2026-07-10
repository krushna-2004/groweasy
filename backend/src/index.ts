import "dotenv/config";
import express from "express";
import cors from "cors";
import importRouter from "./routes/import";

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : "*",
  })
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", model: process.env.OPENAI_MODEL || "gpt-4o-mini" });
});

app.use("/api/import", importRouter);

// Fallback error handler (e.g. multer file-type errors)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Bad request" });
});

const PORT = Number(process.env.PORT) || 8080;
app.listen(PORT, () => {
  console.log(`GrowEasy CSV importer backend listening on port ${PORT}`);
});
