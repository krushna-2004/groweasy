import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  ALLOWED_STATUS,
  ALLOWED_SOURCE,
  CrmRecord,
  RowResult,
} from "../types/crm";

const PROVIDER = () => (process.env.AI_PROVIDER || "openai").toLowerCase();

let _openaiClient: OpenAI | null = null;
function getOpenAiClient(): OpenAI {
  if (!_openaiClient) {
    _openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _openaiClient;
}
const OPENAI_MODEL = () => process.env.OPENAI_MODEL || "gpt-4o-mini";

let _geminiClient: GoogleGenerativeAI | null = null;
function getGeminiClient(): GoogleGenerativeAI {
  if (!_geminiClient) {
    _geminiClient = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
  }
  return _geminiClient;
}
const GEMINI_MODEL = () => process.env.GEMINI_MODEL || "gemini-1.5-flash";

const SYSTEM_PROMPT = `You are a data-extraction engine for a CRM lead importer called GrowEasy.

You will receive a JSON array of raw CSV rows. Each row is an object whose keys are
the ORIGINAL column headers from the uploaded file (they vary wildly - Facebook Lead
Export, Google Ads Export, real-estate CRM exports, manual spreadsheets, etc). You must
intelligently map whatever columns exist to the fixed GrowEasy CRM schema below, even
if the header names are unusual, abbreviated, misspelled, or in a different order.

TARGET SCHEMA (every field is a string; use "" if unknown):
- created_at: lead creation date/time. MUST be a string parseable by JavaScript's
  "new Date(created_at)". If no date exists in the row, use "".
- name: the lead's full name.
- email: the PRIMARY email address only.
- country_code: phone country code, e.g. "+91". Infer from context/number formatting if
  possible, default to "" if not determinable (do not guess randomly).
- mobile_without_country_code: the PRIMARY mobile number, digits only, without country code.
- company: company / organization name.
- city, state, country: location fields.
- lead_owner: the person/agent who owns this lead (e.g. an email or name in an
  "owner", "assigned to", "agent" style column).
- crm_status: MUST be exactly one of: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD,
  SALE_DONE. Map any status/stage/remark language to the closest of these four. If truly
  no signal exists, use "".
- crm_note: free-text notes. Put here: remarks, follow-up notes, additional comments,
  any EXTRA phone numbers beyond the first, any EXTRA email addresses beyond the first,
  and any other useful info that doesn't fit a dedicated field.
- data_source: MUST be exactly one of: leads_on_demand, meridian_tower, eden_park,
  varah_swamy, sarjapur_plots. Only use one of these if you are confident the row
  refers to that specific source/project/campaign. Otherwise use "".
- possession_time: property possession timeframe, if present (real-estate leads).
- description: any other descriptive text about the lead that isn't a note.

RULES:
1. If a row has MULTIPLE emails, use the first as "email" and append the rest into
   "crm_note" (e.g. "Additional email: x@y.com").
2. If a row has MULTIPLE phone numbers, use the first as "mobile_without_country_code"
   and append the rest into "crm_note".
3. SKIP a row (do not produce a record) if it has NEITHER a usable email NOR a usable
   mobile number. Still return a result entry for it with status "skipped" and a short
   reason.
4. Never invent data that is not present or reasonably inferable in the row.
5. Preserve row order. You MUST return exactly one result object per input row, in the
   same order as the input array.

OUTPUT FORMAT:
Return ONLY a single JSON object of the shape:
{
  "results": [
    { "status": "imported", "record": { ...all 15 schema fields as strings... } },
    { "status": "skipped", "reason": "no email or mobile number found" },
    ...
  ]
}
No markdown, no commentary, no code fences - raw JSON only. The "results" array length
MUST equal the number of input rows.`;

function buildUserPrompt(rows: Record<string, string>[]): string {
  return JSON.stringify({ rows });
}

function isNonEmpty(v: unknown): boolean {
  return typeof v === "string" && v.trim().length > 0;
}

/** Validates/sanitizes a single record coming back from the model. */
function sanitizeRecord(raw: any): { record: CrmRecord; forceSkip: boolean; reason?: string } {
  const get = (k: string) => (isNonEmpty(raw?.[k]) ? String(raw[k]).trim() : "");

  const email = get("email");
  const mobile = get("mobile_without_country_code");

  if (!email && !mobile) {
    return {
      record: {} as CrmRecord,
      forceSkip: true,
      reason: "no email or mobile number found",
    };
  }

  let crm_status = get("crm_status");
  if (crm_status && !ALLOWED_STATUS.includes(crm_status as any)) crm_status = "";

  let data_source = get("data_source");
  if (data_source && !ALLOWED_SOURCE.includes(data_source as any)) data_source = "";

  const record: CrmRecord = {
    created_at: get("created_at"),
    name: get("name"),
    email,
    country_code: get("country_code"),
    mobile_without_country_code: mobile,
    company: get("company"),
    city: get("city"),
    state: get("state"),
    country: get("country"),
    lead_owner: get("lead_owner"),
    crm_status: crm_status as CrmRecord["crm_status"],
    crm_note: get("crm_note").replace(/\r?\n/g, "\\n"),
    data_source: data_source as CrmRecord["data_source"],
    possession_time: get("possession_time"),
    description: get("description").replace(/\r?\n/g, "\\n"),
  };

  return { record, forceSkip: false };
}

async function callModel(rows: Record<string, string>[]): Promise<any[]> {
  const provider = PROVIDER();
  const userPrompt = buildUserPrompt(rows);

  let content: string;

  if (provider === "gemini") {
    const model = getGeminiClient().getGenerativeModel({
      model: GEMINI_MODEL(),
      systemInstruction: SYSTEM_PROMPT,
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
      },
    });
    const result = await model.generateContent(userPrompt);
    content = result.response.text();
  } else {
    const completion = await getOpenAiClient().chat.completions.create({
      model: OPENAI_MODEL(),
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    });
    content = completion.choices[0]?.message?.content ?? "{}";
  }

  const parsed = JSON.parse(content);
  const results = parsed.results;

  if (!Array.isArray(results)) {
    throw new Error("Model response did not contain a 'results' array");
  }
  if (results.length !== rows.length) {
    throw new Error(
      `Model returned ${results.length} results for ${rows.length} input rows`
    );
  }
  return results;
}

/** Extracts one batch of rows, with retries + exponential backoff. */
async function extractBatch(
  rows: Record<string, string>[],
  startIndex: number,
  maxRetries = 2
): Promise<RowResult[]> {
  let lastErr: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const raw = await callModel(rows);

      return raw.map((r, i) => {
        const rawIndex = startIndex + i;

        if (r?.status === "skipped") {
          return {
            rawIndex,
            status: "skipped",
            reason: typeof r.reason === "string" ? r.reason : "skipped by model",
          };
        }

        const { record, forceSkip, reason } = sanitizeRecord(r?.record);
        if (forceSkip) {
          return { rawIndex, status: "skipped", reason };
        }
        return { rawIndex, status: "imported", record };
      });
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((res) => setTimeout(res, 500 * Math.pow(2, attempt)));
      }
    }
  }

  // All retries exhausted - mark every row in this batch as skipped rather
  // than failing the whole import.
  console.error("Batch extraction failed after retries:", lastErr);
  return rows.map((_, i) => ({
    rawIndex: startIndex + i,
    status: "skipped",
    reason: "AI extraction failed for this batch",
  }));
}

/** Simple concurrency-limited promise pool. */
async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function next(): Promise<void> {
    const i = cursor++;
    if (i >= items.length) return;
    results[i] = await worker(items[i], i);
    return next();
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

export async function extractAll(
  rows: Record<string, string>[],
  batchSize = 20,
  concurrency = 3
): Promise<RowResult[]> {
  const batches: { rows: Record<string, string>[]; start: number }[] = [];
  for (let i = 0; i < rows.length; i += batchSize) {
    batches.push({ rows: rows.slice(i, i + batchSize), start: i });
  }

  const batchResults = await runWithConcurrency(batches, concurrency, (b) =>
    extractBatch(b.rows, b.start)
  );

  return batchResults.flat();
}
