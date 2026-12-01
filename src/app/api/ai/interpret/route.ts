import { NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  text: z.string().min(1).max(2000),
});

const aiSchema = z.object({
  language: z.string().optional(),
  intent: z.string().optional(),
  amount: z.number().nullable().optional(),
  customer_name: z.string().nullable().optional(),
  product_name: z.string().nullable().optional(),
  quantity: z.number().nullable().optional(),
  time_period: z.string().nullable().optional(),
  missing_fields: z.array(z.string()).optional(),
  confidence: z.number().optional(),
});

const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen3:8b-q4_K_M";

const systemPrompt = `You are BolSetu AI, a business assistant. Analyze the user's message and return only valid JSON.
Allowed intents: GET_SALES, GET_PROFIT, RECORD_SALE, ADD_CREDIT, RECORD_PAYMENT, CHECK_STOCK, ADD_STOCK, ADD_EXPENSE, CREATE_SUPPLIER_ORDER, GET_CUSTOMER_BALANCE, UNKNOWN.
Fields: language, intent, amount, customer_name, product_name, quantity, time_period, missing_fields, confidence.
Do not invent financial values. If information is missing, include it in missing_fields.
Never convert a payment into a sale. Distinguish questions from commands.
Return JSON only.`;

const jsonSchema = {
  type: "object",
  properties: {
    language: { type: "string" },
    intent: { type: "string" },
    amount: { type: ["number", "null"] },
    customer_name: { type: ["string", "null"] },
    product_name: { type: ["string", "null"] },
    quantity: { type: ["number", "null"] },
    time_period: { type: ["string", "null"] },
    missing_fields: { type: "array", items: { type: "string" } },
    confidence: { type: "number" },
  },
  required: ["language", "intent"],
};

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsedReq = requestSchema.safeParse(body);
  if (!parsedReq.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: parsedReq.data.text },
        ],
        stream: false,
        think: false,
        format: jsonSchema,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json({ error: `Ollama returned ${res.status}` }, { status: 502 });
    }

    const data = await res.json();
    const content = data?.message?.content;
    if (typeof content !== "string") {
      return NextResponse.json({ error: "Malformed Ollama response" }, { status: 502 });
    }

    let json: unknown;
    try {
      json = JSON.parse(content);
    } catch {
      return NextResponse.json({ error: "Invalid JSON from model" }, { status: 502 });
    }

    const validated = aiSchema.safeParse(json);
    if (!validated.success) {
      return NextResponse.json({ error: "Model output failed validation" }, { status: 502 });
    }

    return NextResponse.json(validated.data);
  } catch (err: any) {
    clearTimeout(timeout);
    if (err?.name === "AbortError") {
      return NextResponse.json({ error: "Ollama request timed out" }, { status: 504 });
    }
    return NextResponse.json({ error: "Ollama unavailable" }, { status: 503 });
  }
}
