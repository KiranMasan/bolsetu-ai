import { detectLanguage } from "@/lib/language-detect";
import { findCustomer, findProduct, getMissingField } from "@/services/voice/intent";
import type { Customer, Product } from "@/types";

export interface NormalizedAiResult {
  language?: string;
  intent?: string;
  amount?: number | null;
  customer_name?: string | null;
  product_name?: string | null;
  quantity?: number | null;
  time_period?: string | null;
  missing_fields?: string[];
  confidence?: number;
}

const LANGUAGE_MAP: Record<string, string> = {
  english: "en",
  hindi: "hi",
  telugu: "te",
  marathi: "mr",
  tamil: "ta",
  kannada: "kn",
  malayalam: "ml",
  bengali: "bn",
  gujarati: "gu",
  punjabi: "pa",
  odia: "or",
  urdu: "ur",
};

function normalizeLanguage(code?: string, text?: string): string {
  if (code) {
    const lower = code.toLowerCase();
    if (LANGUAGE_MAP[lower]) return LANGUAGE_MAP[lower];
    if (lower.length === 2) return lower;
  }
  return detectLanguage(text || "").code;
}

function hasPaymentVerb(text: string): boolean {
  return /ne\b.*\b(diye|diya|paid|payment|jama|ichadu|icharu)|payment|jama|ichadu/i.test(text.toLowerCase());
}

function hasSaleVerb(text: string): boolean {
  return /sale|becha|bech|sold|bika|bikri|chesanu|chesadu/i.test(text.toLowerCase());
}

function isQuestion(text: string): boolean {
  return /\?|kitna|how much|enta|yenta|kya|how many/i.test(text.toLowerCase());
}

function canonicalIntent(raw?: string, text?: string): string {
  const value = (raw || "").toLowerCase();
  if (value.includes("profit")) return "GET_PROFIT";
  if (value.includes("customer") && value.includes("balance")) return "GET_CUSTOMER_BALANCE";
  if (value.includes("stock") && (value.includes("check") || value.includes("inquiry") || value.includes("query") || value.includes("get"))) return "CHECK_STOCK";
  if (value.includes("expense") && (value.includes("add") || value.includes("record") || value.includes("create"))) return "ADD_EXPENSE";
  if (value.includes("payment")) return "RECORD_PAYMENT";
  if (value.includes("credit")) return "ADD_CREDIT";
  if (value.includes("supplier") || value.includes("order")) return "CREATE_SUPPLIER_ORDER";
  if (value.includes("stock") && (value.includes("add") || value.includes("update"))) return "ADD_STOCK";
  if (value.includes("sale")) {
    if (value.includes("get") || value.includes("inquiry") || value.includes("query") || value.includes("check") || value.includes("today") || value.includes("total")) return "GET_SALES";
    if (value.includes("record") || value.includes("add") || value.includes("create") || value.includes("chesanu") || value.includes("chesadu")) return "RECORD_SALE";
    if (isQuestion(text || "")) return "GET_SALES";
    return "RECORD_SALE";
  }
  const allowed = ["GET_SALES", "GET_PROFIT", "RECORD_SALE", "ADD_CREDIT", "RECORD_PAYMENT", "CHECK_STOCK", "ADD_STOCK", "ADD_EXPENSE", "CREATE_SUPPLIER_ORDER", "GET_CUSTOMER_BALANCE", "UNKNOWN"];
  if (allowed.includes((raw || "").toUpperCase())) return (raw || "").toUpperCase();
  return "UNKNOWN";
}

export async function buildParsedFromAi(
  text: string,
  customers: Customer[],
  products: Product[],
  aiResult: NormalizedAiResult | null
): Promise<{ parsed: any; aiAvailable: boolean }> {
  const language = normalizeLanguage(aiResult?.language, text);

  let intent = canonicalIntent(aiResult?.intent, text);
  let clarification: string | undefined;

  // Deterministic conflict handling
  if (hasPaymentVerb(text) && intent === "RECORD_SALE") {
    intent = "UNKNOWN";
    clarification = "Did you mean to record a payment or a sale?";
  }
  if (hasSaleVerb(text) && intent === "RECORD_PAYMENT") {
    intent = "UNKNOWN";
    clarification = "Did you mean to record a sale or a payment?";
  }
  if (isQuestion(text) && hasSaleVerb(text) === false && intent === "RECORD_SALE") {
    intent = "GET_SALES";
  }

  // Amount
  let amount = typeof aiResult?.amount === "number" && Number.isFinite(aiResult.amount) ? aiResult.amount : null;
  // fallback number extraction for sales/payments/expenses
  if (amount === null && (intent === "RECORD_SALE" || intent === "RECORD_PAYMENT" || intent === "ADD_CREDIT" || intent === "ADD_EXPENSE")) {
    const m = text.match(/(\d+(?:\.\d+)?)/);
    if (m) amount = parseFloat(m[1]);
  }

  // Customer resolution
  let customer: Customer | null = null;
  if (aiResult?.customer_name) {
    const name = aiResult.customer_name.toLowerCase();
    customer = customers.find((c) => c.name.toLowerCase().includes(name) || name.includes(c.name.split(" ")[0].toLowerCase())) || null;
  }
  if (!customer) {
    const lower = text.toLowerCase();
    customer = customers.find((c) => lower.includes(c.name.toLowerCase()) || lower.includes(c.name.split(" ")[0].toLowerCase())) || null;
  }
  if ((intent === "RECORD_PAYMENT" || intent === "ADD_CREDIT" || intent === "GET_CUSTOMER_BALANCE") && aiResult?.customer_name && !customer) {
    clarification = clarification || "Customer not found. Please provide a valid customer name.";
  }

  // Product resolution
  let product: Product | null = null;
  if (aiResult?.product_name) {
    const name = aiResult.product_name.toLowerCase();
    product = products.find((p) => p.name.toLowerCase().includes(name) || name.includes(p.name.split(" ")[0].toLowerCase().replace(/[()]/g, ""))) || null;
  }
  if (!product) {
    const lower = text.toLowerCase();
    product = products.find((p) => {
      const tokens = p.name.toLowerCase().replace(/[()]/g, " ").split(/\s+/).filter((t) => t.length >= 3);
      return tokens.some((tok) => lower.includes(tok));
    }) || null;
  }

  const quantity = typeof aiResult?.quantity === "number" && Number.isFinite(aiResult.quantity) ? aiResult.quantity : null;

  const entities: Record<string, any> = {
    amount,
    customer,
    product,
    quantity,
    rawText: text,
  };

  if (aiResult?.missing_fields?.length) {
    const first = aiResult.missing_fields[0];
    if (first === "amount" || first === "customer" || first === "product" || first === "quantity") {
      clarification = clarification || (first === "amount" ? "Please specify the amount." :
        first === "customer" ? "Which customer?" :
        first === "product" ? "Which product?" : "What quantity?");
    }
  }

  const missing = getMissingField({ intent, entities, confidence: aiResult?.confidence ?? 0.5, raw: text } as any);
  if (missing && !clarification) {
    clarification = missing === "amount" ? "Please specify the amount." :
      missing === "customer" ? "Which customer?" :
      missing === "product" ? "Which product?" :
      missing === "quantity" ? "What quantity?" : "Please provide more details.";
  }

  const parsed = {
    intent,
    entities,
    confidence: aiResult?.confidence ?? 0.5,
    clarification,
    raw: text,
    aiAvailable: true,
  };

  return { parsed, aiAvailable: true };
}

export async function interpretWithHybrid(
  text: string,
  customers: Customer[],
  products: Product[]
): Promise<{ parsed: any; aiAvailable: boolean; aiError?: string }> {
  try {
    const res = await fetch("/api/ai/interpret", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || `AI request failed (${res.status})`);
    }
    const aiResult = (await res.json()) as NormalizedAiResult;
    return await interpretWithHybridCore(text, customers, products, aiResult);
  } catch (err: any) {
    const { parseIntent } = await import("@/services/voice/intent");
    const parsed = await parseIntent(text, customers, products);
    parsed.aiAvailable = false;
    parsed.aiError = err?.message || "Local AI unavailable";
    return { parsed, aiAvailable: false, aiError: parsed.aiError };
  }
}

async function interpretWithHybridCore(
  text: string,
  customers: Customer[],
  products: Product[],
  aiResult: NormalizedAiResult
) {
  const detected = detectLanguage(text).code;
  const language = detected !== "en" ? detected : normalizeLanguage(aiResult.language, text);

  let intent = canonicalIntent(aiResult.intent, text);
  const lowerText = text.toLowerCase();
  if (/\?|kitna|how much|enta|yenta|kya|entha/i.test(lowerText) && !/chesanu|chesadu|cheyanu|kiya|hui|hua/i.test(lowerText)) {
    if (/sale|ammakam|bikri|sales/i.test(lowerText)) intent = "GET_SALES";
    if (/profit|munafa/i.test(lowerText)) intent = "GET_PROFIT";
  }
  if (/ichadu|icharu|paid|payment|jama|diye|diya/i.test(lowerText) && !/\?/i.test(lowerText)) intent = "RECORD_PAYMENT";
  if (/(sale|ammakam).*(chesanu|chesadu|cheyanu)|chesanu|chesadu/i.test(lowerText) && !/\?/i.test(lowerText)) intent = "RECORD_SALE";
  if (/kharcha|expense|kharch/i.test(lowerText) && /hua|hui|kiya/i.test(lowerText)) intent = "ADD_EXPENSE";
  let clarification: string | undefined;

  if (hasPaymentVerb(text) && intent === "RECORD_SALE") {
    intent = "UNKNOWN";
    clarification = "Did you mean to record a payment or a sale?";
  }
  if (hasSaleVerb(text) && intent === "RECORD_PAYMENT") {
    intent = "UNKNOWN";
    clarification = "Did you mean to record a sale or a payment?";
  }
  if (isQuestion(text) && !hasSaleVerb(text) && intent === "RECORD_SALE") {
    intent = "GET_SALES";
  }

  let amount = typeof aiResult.amount === "number" && Number.isFinite(aiResult.amount) ? aiResult.amount : null;
  if (amount === null && (intent === "RECORD_SALE" || intent === "RECORD_PAYMENT" || intent === "ADD_CREDIT" || intent === "ADD_EXPENSE")) {
    const m = text.match(/(\d+(?:\.\d+)?)/);
    if (m) amount = parseFloat(m[1]);
  }

  let customer: Customer | null = null;
  if (aiResult.customer_name) {
    const name = aiResult.customer_name.toLowerCase();
    customer = customers.find((c) => c.name.toLowerCase().includes(name) || name.includes(c.name.split(" ")[0].toLowerCase())) || null;
  }
  if (!customer) {
    const lower = text.toLowerCase();
    customer = customers.find((c) => lower.includes(c.name.toLowerCase()) || lower.includes(c.name.split(" ")[0].toLowerCase())) || null;
  }
  if ((intent === "RECORD_PAYMENT" || intent === "ADD_CREDIT" || intent === "GET_CUSTOMER_BALANCE") && aiResult.customer_name && !customer) {
    clarification = clarification || "Customer not found. Please provide a valid customer name.";
  }

  let product: Product | null = null;
  if (aiResult.product_name) {
    const name = aiResult.product_name.toLowerCase();
    product = products.find((p) => p.name.toLowerCase().includes(name) || name.includes(p.name.split(" ")[0].toLowerCase().replace(/[()]/g, ""))) || null;
  }
  if (!product) {
    const lower = text.toLowerCase();
    product = products.find((p) => {
      const tokens = p.name.toLowerCase().replace(/[()]/g, " ").split(/\s+/).filter((t) => t.length >= 3);
      return tokens.some((tok) => lower.includes(tok));
    }) || null;
  }

  const quantity = typeof aiResult.quantity === "number" && Number.isFinite(aiResult.quantity) ? aiResult.quantity : null;

  const entities: Record<string, any> = {
    amount,
    customer,
    product,
    quantity,
    rawText: text,
  };

  if (aiResult.missing_fields?.length) {
    const first = aiResult.missing_fields[0];
    if (first === "amount" || first === "customer" || first === "product" || first === "quantity") {
      clarification = clarification || (first === "amount" ? "Please specify the amount." :
        first === "customer" ? "Which customer?" :
        first === "product" ? "Which product?" : "What quantity?");
    }
  }

  const missing = getMissingField({ intent, entities, confidence: aiResult.confidence ?? 0.5, raw: text } as any);
  if (missing && !clarification) {
    clarification = missing === "amount" ? "Please specify the amount." :
      missing === "customer" ? "Which customer?" :
      missing === "product" ? "Which product?" :
      missing === "quantity" ? "What quantity?" : "Please provide more details.";
  }

  const parsed = {
    intent,
    entities,
    confidence: aiResult.confidence ?? 0.5,
    clarification,
    raw: text,
    aiAvailable: true,
    detectedLanguage: language,
  };

  // keep response language consistent with detected language
  (parsed as any).responseLanguage = language;

  return { parsed, aiAvailable: true };
}

// exported helper for provider
export { interpretWithHybrid as runHybridInterpretation };



