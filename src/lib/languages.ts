export interface LanguageOption {
  code: string;
  label: string;
  nativeName: string;
  speechRecognition: string;
  speechSynthesis: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: "en", label: "English", nativeName: "English", speechRecognition: "en-IN", speechSynthesis: "en-IN" },
  { code: "hi", label: "Hindi", nativeName: "हिन्दी", speechRecognition: "hi-IN", speechSynthesis: "hi-IN" },
  { code: "mr", label: "Marathi", nativeName: "मराठी", speechRecognition: "mr-IN", speechSynthesis: "mr-IN" },
  { code: "bn", label: "Bengali", nativeName: "বাংলা", speechRecognition: "bn-IN", speechSynthesis: "bn-IN" },
  { code: "gu", label: "Gujarati", nativeName: "ગુજરાતી", speechRecognition: "gu-IN", speechSynthesis: "gu-IN" },
  { code: "ta", label: "Tamil", nativeName: "தமிழ்", speechRecognition: "ta-IN", speechSynthesis: "ta-IN" },
  { code: "te", label: "Telugu", nativeName: "తెలుగు", speechRecognition: "te-IN", speechSynthesis: "te-IN" },
  { code: "kn", label: "Kannada", nativeName: "ಕನ್ನಡ", speechRecognition: "kn-IN", speechSynthesis: "kn-IN" },
  { code: "ml", label: "Malayalam", nativeName: "മലയാളം", speechRecognition: "ml-IN", speechSynthesis: "ml-IN" },
  { code: "pa", label: "Punjabi", nativeName: "ਪੰਜਾਬੀ", speechRecognition: "pa-IN", speechSynthesis: "pa-IN" },
  { code: "or", label: "Odia", nativeName: "ଓଡ଼ିଆ", speechRecognition: "or-IN", speechSynthesis: "or-IN" },
  { code: "ur", label: "Urdu", nativeName: "اردو", speechRecognition: "ur-IN", speechSynthesis: "ur-IN" },
  { code: "es", label: "Spanish", nativeName: "Español", speechRecognition: "es-ES", speechSynthesis: "es-ES" },
  { code: "fr", label: "French", nativeName: "Français", speechRecognition: "fr-FR", speechSynthesis: "fr-FR" },
  { code: "de", label: "German", nativeName: "Deutsch", speechRecognition: "de-DE", speechSynthesis: "de-DE" },
  { code: "pt", label: "Portuguese", nativeName: "Português", speechRecognition: "pt-PT", speechSynthesis: "pt-PT" },
  { code: "ar", label: "Arabic", nativeName: "العربية", speechRecognition: "ar-SA", speechSynthesis: "ar-SA" },
  { code: "zh", label: "Chinese Mandarin", nativeName: "中文", speechRecognition: "zh-CN", speechSynthesis: "zh-CN" },
  { code: "ja", label: "Japanese", nativeName: "日本語", speechRecognition: "ja-JP", speechSynthesis: "ja-JP" },
  { code: "ko", label: "Korean", nativeName: "한국어", speechRecognition: "ko-KR", speechSynthesis: "ko-KR" },
  { code: "ru", label: "Russian", nativeName: "Русский", speechRecognition: "ru-RU", speechSynthesis: "ru-RU" },
  { code: "id", label: "Indonesian", nativeName: "Bahasa Indonesia", speechRecognition: "id-ID", speechSynthesis: "id-ID" },
  { code: "tr", label: "Turkish", nativeName: "Türkçe", speechRecognition: "tr-TR", speechSynthesis: "tr-TR" },
  { code: "it", label: "Italian", nativeName: "Italiano", speechRecognition: "it-IT", speechSynthesis: "it-IT" },
];

export function getLanguage(code: string): LanguageOption {
  return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
}
