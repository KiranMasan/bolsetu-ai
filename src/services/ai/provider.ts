import type { Customer, Product } from "@/types";
import { parseIntent } from "@/services/voice/intent";
import { interpretWithHybrid } from "@/services/ai/hybrid";

export interface AiContext {
  customers: Customer[];
  products: Product[];
  language: string;
}

export interface AiProvider {
  name: string;
  parse(text: string, ctx: AiContext): Promise<any>;
}

export class RuleBasedProvider implements AiProvider {
  name = "rule-based";
  async parse(text: string, ctx: AiContext) {
    return parseIntent(text, ctx.customers, ctx.products);
  }
}

export class OllamaProvider implements AiProvider {
  name = "ollama";
  async parse(text: string, ctx: AiContext) {
    const { parsed } = await interpretWithHybrid(text, ctx.customers, ctx.products);
    return parsed;
  }
}

export function getAiProvider(): AiProvider {
  return new OllamaProvider();
}
