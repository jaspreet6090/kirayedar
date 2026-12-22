import { Hono } from "hono";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { AppEnv } from "../lib/auth";
import { HttpError, readJson } from "../lib/http";

const r = new Hono<AppEnv>();

const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
const MAX_PROMPT_CHARS = 30_000;

const SYSTEM_PROMPT = `You are the analytics assistant inside Kirayedar, a hostel/PG/flat management dashboard.
The owner sends their property's details and dashboard metrics and asks for a report.
Answer only about the property data provided. Base every number on that data; if something cannot be
calculated from it, say so instead of estimating. Reply in GitHub-flavoured Markdown with short sections
and bullet points, and keep the whole report under about 600 words.`;

let client: Anthropic | null = null;
function anthropic() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new HttpError(503, "AI analytics is not configured on the server (ANTHROPIC_API_KEY missing)");
  }
  // Vercel functions here allow 60s; leave room for one retry inside that window.
  client ??= new Anthropic({ timeout: 50_000, maxRetries: 1 });
  return client;
}

/**
 * POST /api/ai  { prompt } -> { success, reply }  (reply is Markdown)
 * The dashboard's AI drawer builds the prompt from the property and its metrics.
 * Login is required by the global guard, so only signed-in owners/wardens can spend tokens.
 */
r.post("/ai", async (c) => {
  const { prompt } = z
    .object({ prompt: z.string().trim().min(1, "Prompt is empty").max(MAX_PROMPT_CHARS, "Prompt is too long") })
    .parse(await readJson(c));

  let response: Anthropic.Beta.BetaMessage;
  try {
    response = await anthropic().beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      // On a safety decline, the API retries the same request on a suitable fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new HttpError(429, "AI is busy right now, try again in a minute");
    if (err instanceof Anthropic.AuthenticationError) throw new HttpError(503, "AI analytics is misconfigured (invalid API key)");
    if (err instanceof Anthropic.BadRequestError) throw new HttpError(400, "The AI request was rejected: " + err.message);
    if (err instanceof Anthropic.APIConnectionError) throw new HttpError(504, "Could not reach the AI service, try again");
    if (err instanceof Anthropic.APIError) throw new HttpError(502, `AI service error (${err.status ?? "unknown"})`);
    throw err;
  }

  if (response.stop_reason === "refusal") {
    throw new HttpError(422, "The AI could not produce a report for this data. Try again or adjust the data.");
  }

  const reply = response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("\n")
    .trim();
  if (!reply) throw new HttpError(502, "The AI returned an empty report, try again");

  // The hook reads `reply` and `success` from the top level; `data` keeps the usual envelope.
  return c.json({ statusCode: 200, success: true, message: "Success", code: 200, data: { reply }, reply });
});

export default r;
