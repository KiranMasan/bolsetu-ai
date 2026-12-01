import type { Customer, Product } from "@/types";

export interface ParsedIntent {
  intent: string;
  entities: Record<string, any>;
  confidence: number;
  clarification?: string;
  raw: string;
  aiAvailable?: boolean;
  aiError?: string;
  detectedLanguage?: string;
  responseLanguage?: string;
}

const numWords: Record<string, number> = {
  ek: 1, do: 2, teen: 3, char: 4, paanch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19, bees: 20,
  pachas: 50, sau: 100,
};

export function extractAmount(text: string): number | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|rupees|rupya|paise)?/i);
  if (m) return parseFloat(m[1]);
  const lower = text.toLowerCase();
  for (const [w, v] of Object.entries(numWords)) {
    if (lower.includes(w) && /rupay|paise/i.test(lower)) return v;
  }
  return null;
}

export function extractQuantity(text: string): number | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:kilo|kg|litre|liter|piece|pack|dozen|bottle|litr|gram|g)\b/i);
  if (m) return parseFloat(m[1]);
  const lower = text.toLowerCase();
  for (const [w, v] of Object.entries(numWords)) {
    if (new RegExp(w + "\\s*(kilo|kg|litre|liter|piece|pack|dozen|bottle|litr|gram)").test(lower)) return v;
  }
  for (const [w, v] of Object.entries(numWords)) {
    if (lower.includes(w) && /(kilo|kg|litre|liter|piece|pack|dozen|bottle|litr)/.test(lower)) return v;
  }
  return null;
}

export function findCustomer(text: string, customers: Customer[]): Customer | null {
  const lower = text.toLowerCase();
  for (const c of customers) {
    if (lower.includes(c.name.toLowerCase())) return c;
    const first = c.name.split(" ")[0].toLowerCase();
    if (first.length > 2 && lower.includes(first)) return c;
  }
  return null;
}

function productTokens(name: string): string[] {
  return name.toLowerCase().replace(/[()]/g, " ").split(/\s+/).filter((t) => t.length >= 3);
}

export function findProduct(text: string, products: Product[]): Product | null {
  const lower = text.toLowerCase();
  for (const p of products) {
    if (lower.includes(p.name.toLowerCase())) return p;
    const tokens = productTokens(p.name);
    for (const tok of tokens) {
      if (lower.includes(tok)) return p;
    }
  }
  return null;
}

export async function parseIntent(text: string, customers: Customer[], products: Product[]): Promise<ParsedIntent> {
  const t = text.toLowerCase().trim();
  const amount = extractAmount(t);
  const customer = findCustomer(t, customers);
  const product = findProduct(t, products);
  const qty = extractQuantity(t);

  let intent = "UNKNOWN";
  let confidence = 0.5;
  let clarification: string | undefined;
  const ask = (msg: string) => { if (!clarification) clarification = msg; };

  const hasPriceWord = /rate|daam|daam|keemat|bhav|price|cost/i.test(t);
  const hasSaleWord = /sale|becha|bech|sold|bika|bikri/i.test(t);
  const hasExpenseWord = /expense|kharcha|kharch|bill|bijli|electricity|rent/i.test(t);
  const hasPaymentWord = /ne\b.*\b(diye|diya|paid|payment|jama)|payment|jama/i.test(t);
  const hasCreditWord = /udhaar|credit|khata/i.test(t);
  const hasStockCheck = /kitna.*bacha|bacha.*hai|stock.*check|available|check stock/i.test(t);
  const hasStockAdd = /stock.*add|add.*stock|stock mein|stock me|aao|aana/i.test(t);
  const hasSalesQuery = /sales?|bikri/i.test(t) && /batao|kitna|total|aaj|today/i.test(t) && !/record|add|bech|becha/i.test(t);
  const hasProfitQuery = /profit|munafa|faayda/i.test(t);

  // Price statements are not sales unless an explicit sale/completion is stated.
  if (hasPriceWord && !hasSaleWord) {
    if (product && amount !== null) {
      intent = "SET_PRODUCT_PRICE";
      confidence = 0.8;
      ask("Product price updates are not supported yet. No data was changed.");
    } else {
      if (!product) ask("Which product's price do you want to set?");
      if (amount === null) ask("What is the price amount?");
      if (intent === "UNKNOWN") intent = "UNKNOWN";
      confidence = 0.4;
    }
  }

  if (intent === "UNKNOWN" && hasProfitQuery) { intent = "GET_PROFIT"; confidence = 0.9; }
  if (intent === "UNKNOWN" && hasSalesQuery && !hasSaleWord) { intent = "GET_SALES"; confidence = 0.85; }

  if (intent === "UNKNOWN" && hasCreditWord) {
    if (/balance|kitna.*dena|baki|batao/i.test(t) && !/diya|diye/i.test(t)) {
      intent = "GET_CUSTOMER_BALANCE"; confidence = 0.85;
    } else {
      intent = "ADD_CREDIT"; confidence = 0.85;
    }
  }

  if (intent === "UNKNOWN" && hasPaymentWord) { intent = "RECORD_PAYMENT"; confidence = 0.85; }
  if (intent === "UNKNOWN" && hasStockCheck) { intent = "CHECK_STOCK"; confidence = 0.9; }
  if (intent === "UNKNOWN" && hasStockAdd) { intent = "ADD_STOCK"; confidence = 0.85; }
  if (intent === "UNKNOWN" && hasExpenseWord && amount !== null) { intent = "ADD_EXPENSE"; confidence = 0.85; }
  if (intent === "UNKNOWN" && /order|supplier/i.test(t)) { intent = "CREATE_SUPPLIER_ORDER"; confidence = 0.8; }

  if (intent === "UNKNOWN" && hasSaleWord) {
    intent = "RECORD_SALE"; confidence = 0.85;
  }

  // Clarifications with priority
  if (intent !== "UNKNOWN" && intent !== "SET_PRODUCT_PRICE") {
    switch (intent) {
      case "RECORD_SALE":
        if (amount === null) ask("Please specify the sale amount.");
        break;
      case "ADD_CREDIT":
        if (!customer) ask("Which customer?");
        if (amount === null) ask("Please specify the credit amount.");
        break;
      case "RECORD_PAYMENT":
        if (!customer) ask("Which customer paid?");
        if (amount === null) ask("Please specify the payment amount.");
        break;
      case "CHECK_STOCK":
        if (!product) ask("Which product?");
        break;
      case "ADD_STOCK":
        if (!product) ask("Which product to add?");
        if (qty === null) ask("What quantity?");
        break;
      case "ADD_EXPENSE":
        if (amount === null) ask("Please specify the expense amount.");
        break;
      case "CREATE_SUPPLIER_ORDER":
        if (!product) ask("Which product to order?");
        if (qty === null) ask("What quantity?");
        break;
      case "GET_CUSTOMER_BALANCE":
        if (!customer) ask("Which customer?");
        break;
    }
  }

  if (intent === "UNKNOWN" && clarification === undefined) {
    if (amount !== null && hasPriceWord) {
      clarification = "I couldn't determine the operation. Did you mean to record a sale or set a product price?";
    } else {
      clarification = "I couldn't understand. Try: 'Aaj 500 rupaye ki cash sale hui.'";
    }
    confidence = 0.2;
  }

  const entities: Record<string, any> = { amount, customer, product, quantity: qty, rawText: text };

  return { intent, entities, confidence, clarification, raw: text };
}


export function getMissingField(parsed: ParsedIntent): string | null {
  switch (parsed.intent) {
    case "RECORD_SALE":
      return parsed.entities.amount == null ? "amount" : null;
    case "ADD_CREDIT":
      if (!parsed.entities.customer) return "customer";
      return parsed.entities.amount == null ? "amount" : null;
    case "RECORD_PAYMENT":
      if (!parsed.entities.customer) return "customer";
      return parsed.entities.amount == null ? "amount" : null;
    case "CHECK_STOCK":
      return parsed.entities.product ? null : "product";
    case "ADD_STOCK":
      if (!parsed.entities.product) return "product";
      return parsed.entities.quantity == null ? "quantity" : null;
    case "ADD_EXPENSE":
      return parsed.entities.amount == null ? "amount" : null;
    case "CREATE_SUPPLIER_ORDER":
      if (!parsed.entities.product) return "product";
      return parsed.entities.quantity == null ? "quantity" : null;
    case "GET_CUSTOMER_BALANCE":
      return parsed.entities.customer ? null : "customer";
    default:
      return null;
  }
}


