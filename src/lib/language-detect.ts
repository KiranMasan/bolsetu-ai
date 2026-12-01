export interface LanguageDetectionResult {
  code: string;
  confidence: "high" | "medium" | "low";
  script: string;
}

const RANGE_CHECKS: { code: string; script: string; test: (ch: string) => boolean }[] = [
  { code: "hi", script: "Devanagari", test: (ch) => /[\u0900-\u097F]/.test(ch) },
  { code: "bn", script: "Bengali", test: (ch) => /[\u0980-\u09FF]/.test(ch) },
  { code: "gu", script: "Gujarati", test: (ch) => /[\u0A80-\u0AFF]/.test(ch) },
  { code: "pa", script: "Gurmukhi", test: (ch) => /[\u0A00-\u0A7F]/.test(ch) },
  { code: "ta", script: "Tamil", test: (ch) => /[\u0B80-\u0BFF]/.test(ch) },
  { code: "te", script: "Telugu", test: (ch) => /[\u0C00-\u0C7F]/.test(ch) },
  { code: "kn", script: "Kannada", test: (ch) => /[\u0C80-\u0CFF]/.test(ch) },
  { code: "ml", script: "Malayalam", test: (ch) => /[\u0D00-\u0D7F]/.test(ch) },
  { code: "or", script: "Odia", test: (ch) => /[\u0B00-\u0B7F]/.test(ch) },
  { code: "ur", script: "Arabic", test: (ch) => /[\u0600-\u06FF]/.test(ch) },
  { code: "ar", script: "Arabic", test: (ch) => /[\u0600-\u06FF]/.test(ch) },
  { code: "zh", script: "CJK", test: (ch) => /[\u4E00-\u9FFF]/.test(ch) },
  { code: "ja", script: "Hiragana/Katakana", test: (ch) => /[\u3040-\u309F\u30A0-\u30FF]/.test(ch) },
  { code: "ko", script: "Hangul", test: (ch) => /[\uAC00-\uD7AF\u1100-\u11FF]/.test(ch) },
  { code: "ru", script: "Cyrillic", test: (ch) => /[\u0400-\u04FF]/.test(ch) },
];

const MARATHI_HINTS = ["आहे", "नाही", "काय", "तुमच", "माझ"];
const HINDI_HINTS = ["है", "नहीं", "क्या", "आपक", "मेर"];

export function detectLanguage(text: string): LanguageDetectionResult {
  const trimmed = text.trim();
  if (!trimmed) return { code: "en", confidence: "low", script: "Latin" };

  // Native script detection
  for (const check of RANGE_CHECKS) {
    if ([...trimmed].some(check.test)) {
      // Distinguish Marathi vs Hindi only with strong hints
      if (check.script === "Devanagari") {
        const lower = trimmed;
        if (MARATHI_HINTS.some((h) => lower.includes(h))) {
          return { code: "mr", confidence: "medium", script: "Devanagari" };
        }
        if (HINDI_HINTS.some((h) => lower.includes(h))) {
          return { code: "hi", confidence: "high", script: "Devanagari" };
        }
        return { code: "hi", confidence: "medium", script: "Devanagari" };
      }
      // Arabic script ambiguity: default Arabic unless Urdu hints
      if (check.code === "ur" || check.code === "ar") {
        // crude: if common Urdu words
        if (/[\u0600-\u06FF]/.test(trimmed)) {
          // default Arabic; Urdu not reliably distinguished
          return { code: "ar", confidence: "low", script: "Arabic" };
        }
      }
      return { code: check.code, confidence: "high", script: check.script };
    }
  }

  // Latin script: attempt Romanized Hindi/Hinglish detection
  const lower = trimmed.toLowerCase();
  const hinglishHints = ["hai", "hui", "kya", "aaj", "rupaye", "bhai", "nahi", "karo", "kitna", "batao", "udhaar", "diye", "bacha"];
  const hits = hinglishHints.filter((h) => new RegExp(`\\b${h}\\b`).test(lower)).length;
  if (hits >= 2) {
    return { code: "hi", confidence: "medium", script: "Latin (Romanized Hindi/Hinglish)" };
  }

  return { code: "en", confidence: hits === 1 ? "low" : "high", script: "Latin" };
}

