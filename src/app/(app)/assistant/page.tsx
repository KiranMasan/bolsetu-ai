"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { getAiProvider } from "@/services/ai/provider";
import { listCustomers } from "@/services/customers";
import { listProducts as listProds } from "@/services/products";
import { recordQuickSale, recordCustomerPayment } from "@/services/sales";
import { createExpense } from "@/services/expenses";
import { adjustStock } from "@/services/products";
import { createPurchaseOrder, listSuppliers } from "@/services/suppliers";
import { dashboardStats } from "@/services/reports";
import { db } from "@/database/db";
import { Card, Button, Input } from "@/components/ui";
import { useApp } from "@/components/providers";
import { getLanguage } from "@/lib/languages";
import { t } from "@/lib/i18n";
import { detectLanguage } from "@/lib/language-detect";
import { findCustomer, findProduct, extractAmount, extractQuantity, getMissingField } from "@/services/voice/intent";
import { Mic, MicOff, Send, Volume2, RotateCcw, Play, Square } from "lucide-react";

interface Msg { role: "user" | "assistant"; text: string; }
interface ClarificationState {
  parsed: any;
  missing: string;
  language: string;
  raw: string;
}

type VoiceStatus = "idle" | "listening" | "processing" | "speaking" | "stopped" | "error";

export default function AssistantPage() {
  const { toast } = useApp();
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", text: "Namaste! I'm BolSetu. Press Start Assistant or type a command." },
  ]);
  const [input, setInput] = useState("");
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [pending, setPending] = useState<any>(null);
  const [clarificationState, setClarificationState] = useState<ClarificationState | null>(null);
  const [processing, setProcessing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [supported, setSupported] = useState(false);
  const [micPermission, setMicPermission] = useState<"unknown" | "granted" | "denied" | "unsupported">("unknown");
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [replyLang, setReplyLang] = useState("en");
  const [recognitionLocale, setRecognitionLocale] = useState("en-US");
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const recognitionRef = useRef<any>(null);
  const voiceModeRef = useRef(false);
  const shouldRestartRef = useRef(false);
  const lastProcessedRef = useRef("");
  const recognitionLocaleRef = useRef("en-US");

  const language = getLanguage(replyLang);

  useEffect(() => { recognitionLocaleRef.current = recognitionLocale; }, [recognitionLocale]);

  useEffect(() => {
    setMounted(true);
    const isSupported = typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
    setSupported(isSupported);
    if (!isSupported) setMicPermission("unsupported");
    try {
      const browserLang = navigator.language || "en-US";
      setRecognitionLocale(browserLang);
      recognitionLocaleRef.current = browserLang;
    } catch {}
    try {
      if (navigator.permissions) {
        navigator.permissions.query({ name: "microphone" as any }).then((res: any) => {
          setMicPermission(res.state === "granted" ? "granted" : res.state === "denied" ? "denied" : "unknown");
        }).catch(() => {});
      }
    } catch {}
    listCustomers().then(setCustomers);
    listProds().then(setProducts);
    listSuppliers().then(setSuppliers);
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        if (voiceModeRef.current) recognitionRef.current?.stop();
      } else {
        if (voiceModeRef.current && !recognitionRef.current && shouldRestartRef.current) {
          startRecognition();
        }
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const speak = useCallback((text: string, langCode: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const lang = getLanguage(langCode);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang.speechSynthesis;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang === lang.speechSynthesis) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lang.speechSynthesis.split("-")[0].toLowerCase()));
    if (voice) u.voice = voice;
    setVoiceStatus("speaking");
    u.onend = () => {
      if (voiceModeRef.current && shouldRestartRef.current) {
        setVoiceStatus("listening");
        setTimeout(() => { if (voiceModeRef.current) startRecognition(); }, 200);
      } else {
        setVoiceStatus(voiceModeRef.current ? "listening" : "idle");
      }
    };
    u.onerror = () => {
      if (voiceModeRef.current && shouldRestartRef.current) {
        setVoiceStatus("listening");
        setTimeout(() => { if (voiceModeRef.current) startRecognition(); }, 200);
      } else {
        setVoiceStatus("idle");
      }
    };
    window.speechSynthesis.speak(u);
  }, []);

  function addMsg(m: Msg) { setMessages((prev) => [...prev, m]); }

  const describeIntent = useCallback((p: any): string => {
    const e = p.entities;
    switch (p.intent) {
      case "RECORD_SALE": return `Record sale of ${e.amount} (${detectMethod(e.rawText)})`;
      case "ADD_CREDIT": return `Add credit ${e.amount} to ${e.customer?.name}`;
      case "RECORD_PAYMENT": return `Record payment ${e.amount} from ${e.customer?.name}`;
      case "CHECK_STOCK": return `Check stock for ${e.product?.name}`;
      case "ADD_STOCK": return `Add ${e.quantity} ${e.product?.unit} of ${e.product?.name}`;
      case "GET_SALES": return "Get today's sales";
      case "GET_PROFIT": return "Get today's profit";
      case "ADD_EXPENSE": return `Add expense ${e.amount}`;
      case "CREATE_SUPPLIER_ORDER": return `Order ${e.quantity} of ${e.product?.name}`;
      case "GET_CUSTOMER_BALANCE": return `Balance for ${e.customer?.name}`;
      default: return p.intent;
    }
  }, []);

  function detectMethod(text: string): string {
    const t = text.toLowerCase();
    if (/upi|online|gpay|phonepe/i.test(t)) return "UPI";
    if (/udhaar|credit|khata/i.test(t)) return "Credit";
    return "Cash";
  }

  const processParsed = useCallback(async (parsed: any, langCode: string) => {
    if (parsed.clarification) {
      addMsg({ role: "assistant", text: parsed.clarification });
      speak(parsed.clarification, langCode);
      return;
    }
    const missing = getMissingField(parsed);
    if (missing) {
      const msg = missing === "customer" ? "Which customer?" :
        missing === "amount" ? "Please specify the amount." :
        missing === "product" ? "Which product?" :
        missing === "quantity" ? "What quantity?" : "Please provide more details.";
      setClarificationState({ parsed, missing, language: langCode, raw: parsed.raw });
      addMsg({ role: "assistant", text: msg });
      speak(msg, langCode);
      return;
    }

    if (parsed.intent === "RECORD_PAYMENT") {
      const cust = parsed.entities.customer;
      const amount = parsed.entities.amount;
      if (!cust?.id) {
        setClarificationState({ parsed, missing: "customer", language: langCode, raw: parsed.raw });
        const msg = "Which customer paid?";
        addMsg({ role: "assistant", text: msg });
        speak(msg, langCode);
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        setClarificationState({ parsed, missing: "amount", language: langCode, raw: parsed.raw });
        const msg = "Please specify a valid payment amount.";
        addMsg({ role: "assistant", text: msg });
        speak(msg, langCode);
        return;
      }
      if (amount > (cust.balance ?? 0)) {
        setClarificationState({ parsed, missing: "amount", language: langCode, raw: parsed.raw });
        const msg = `Payment amount exceeds outstanding balance of ${cust.balance}. Please confirm or enter a different amount.`;
        addMsg({ role: "assistant", text: msg });
        speak(msg, langCode);
        return;
      }
    }

    setPending(parsed);
    const preview = describeIntent(parsed);
    addMsg({ role: "assistant", text: `Preview: ${preview}
${t(langCode, "confirm")}` });
    speak(t(langCode, "confirm"), langCode);
  }, [describeIntent, speak]);

  const handleText = useCallback(async (text: string) => {
    if (!text.trim() || processing) return;
    const detection = detectLanguage(text);
    const langCode = detection.code;

    if (voiceModeRef.current) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    }

    if (clarificationState && text.trim().toLowerCase() === "cancel") {
      setClarificationState(null);
      setPending(null);
      addMsg({ role: "assistant", text: t(langCode, "cancelled") });
      speak(t(langCode, "cancelled"), langCode);
      setProcessing(false);
      return;
    }

    if (clarificationState) {
      addMsg({ role: "user", text });
      setInput("");
      setProcessing(true);
      setVoiceStatus("processing");
      setInterimTranscript("");
      const prev = clarificationState;
      const merged = { ...prev.parsed, entities: { ...prev.parsed.entities }, raw: prev.raw };
      merged.clarification = undefined;
      let resolved = false;
      const missing = prev.missing;

      if (missing === "customer") {
        const c = findCustomer(text, customers);
        if (c) { merged.entities.customer = c; resolved = true; }
      } else if (missing === "amount") {
        const amt = extractAmount(text);
        if (amt !== null && Number.isFinite(amt) && amt > 0) { merged.entities.amount = amt; resolved = true; }
      } else if (missing === "product") {
        const prod = findProduct(text, products);
        if (prod) { merged.entities.product = prod; resolved = true; }
      } else if (missing === "quantity") {
        const q = extractQuantity(text);
        if (q !== null && Number.isFinite(q) && q > 0) { merged.entities.quantity = q; resolved = true; }
      }

      if (resolved) {
        setReplyLang(prev.language);
        const newMissing = getMissingField(merged);
        if (newMissing) {
          setClarificationState({ parsed: merged, missing: newMissing, language: prev.language, raw: prev.raw });
          const msg = newMissing === "customer" ? "Which customer?" :
            newMissing === "amount" ? "Please specify the amount." :
            newMissing === "product" ? "Which product?" :
            newMissing === "quantity" ? "What quantity?" : "Please provide more details.";
          addMsg({ role: "assistant", text: msg });
          speak(msg, prev.language);
          setProcessing(false);
          return;
        }
        if (merged.intent === "RECORD_PAYMENT") {
          const cust = merged.entities.customer;
          const amt = merged.entities.amount;
          if (amt > (cust?.balance ?? 0)) {
            setClarificationState({ parsed: merged, missing: "amount", language: prev.language, raw: prev.raw });
            const msg = `Payment amount exceeds outstanding balance of ${cust?.balance}. Please confirm or enter a different amount.`;
            addMsg({ role: "assistant", text: msg });
            speak(msg, prev.language);
            setProcessing(false);
            return;
          }
        }
        setClarificationState(null);
        setReplyLang(prev.language);
        setProcessing(false);
        await processParsed(merged, prev.language);
        return;
      }

      setClarificationState(null);
    }

    setReplyLang(langCode);
    setRecognitionLocale(getLanguage(langCode).speechRecognition);
    recognitionLocaleRef.current = getLanguage(langCode).speechRecognition;
    addMsg({ role: "user", text });
    setInput("");
    setProcessing(true);
    setVoiceStatus("processing");
    setInterimTranscript("");
    const provider = getAiProvider();
    const parsed = await provider.parse(text, { customers, products, language: langCode });
    if (parsed?.detectedLanguage) setReplyLang(parsed.detectedLanguage);
    if (parsed?.aiAvailable === false) addMsg({ role: "assistant", text: "Local AI unavailable. Using basic parser." });
    setProcessing(false);
    await processParsed(parsed, langCode);
  }, [processing, clarificationState, customers, products, processParsed]);

  const startRecognition = useCallback(() => {
    if (!supported || !voiceModeRef.current) return;
    if (recognitionRef.current) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = recognitionLocaleRef.current;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => {
      setVoiceStatus("listening");
    };
    rec.onresult = (ev: any) => {
      let interim = "";
      let final = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const tr = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) final += tr; else interim += tr;
      }
      setInterimTranscript(interim);
      if (final.trim()) {
        const text = final.trim();
        setTranscript(text);
        if (text !== lastProcessedRef.current) {
          lastProcessedRef.current = text;
          handleText(text);
        }
      }
    };
    rec.onerror = (ev: any) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed" || ev.error === "audio-capture") {
        voiceModeRef.current = false;
        shouldRestartRef.current = false;
        setMicPermission(ev.error === "not-allowed" ? "denied" : "unsupported");
        setVoiceStatus("error");
      }
    };
    rec.onend = () => {
      recognitionRef.current = null;
      if (voiceModeRef.current && shouldRestartRef.current && document.visibilityState === "visible") {
        setTimeout(() => {
          if (voiceModeRef.current && shouldRestartRef.current && !recognitionRef.current) {
            startRecognition();
          }
        }, 250);
      } else if (!voiceModeRef.current) {
        setVoiceStatus("stopped");
      }
    };
    recognitionRef.current = rec;
    try { rec.start(); } catch {
      recognitionRef.current = null;
    }
  }, [supported, handleText]);

  function startVoiceMode() {
    if (voiceModeRef.current) return;
    voiceModeRef.current = true;
    shouldRestartRef.current = true;
    setVoiceStatus("listening");
    startRecognition();
  }

  function stopVoiceMode() {
    voiceModeRef.current = false;
    shouldRestartRef.current = false;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    window.speechSynthesis.cancel();
    setVoiceStatus("stopped");
  }

  async function confirmPending() {
    if (!pending || processing) return;
    setProcessing(true);
    setVoiceStatus("processing");
    const p = pending;
    const e = p.entities;
    const lang = replyLang;
    try {
      let reply = "Done.";
      switch (p.intent) {
        case "RECORD_SALE": {
          const method = detectMethod(e.rawText).toLowerCase();
          const pm = method === "upi" ? "upi" : method === "credit" ? "credit" : "cash";
          const customerId = e.customer?.id;
          if (pm === "credit" && !customerId) throw new Error("Customer required for credit sale");
          await recordQuickSale({ total: e.amount, paymentMethod: pm, customerId, notes: e.rawText });
          reply = t(lang, "saleRecorded", { amount: e.amount, method: pm });
          break;
        }
        case "ADD_CREDIT": {
          await recordQuickSale({ total: e.amount, paymentMethod: "credit", customerId: e.customer.id, notes: e.rawText });
          reply = t(lang, "creditAdded", { amount: e.amount, customer: e.customer.name });
          break;
        }
        case "RECORD_PAYMENT": {
          await recordCustomerPayment(e.customer.id, e.amount, detectMethod(e.rawText).toLowerCase() === "upi" ? "upi" : "cash", e.rawText);
          reply = t(lang, "paymentRecorded", { amount: e.amount, customer: e.customer.name });
          break;
        }
        case "CHECK_STOCK": {
          const prod = await db.products.get(e.product.id);
          reply = t(lang, "stockStatus", { product: prod?.name || "", stock: prod?.stock ?? 0, unit: prod?.unit || "" });
          break;
        }
        case "ADD_STOCK": {
          await adjustStock(e.product.id, e.quantity);
          reply = t(lang, "stockAdded", { qty: e.quantity, product: e.product.name });
          break;
        }
        case "GET_SALES": {
          const s = await dashboardStats();
          reply = t(lang, "salesToday", { amount: s.salesToday });
          break;
        }
        case "GET_PROFIT": {
          const s = await dashboardStats();
          reply = t(lang, "profit", { gross: s.grossProfit, net: s.netProfit });
          break;
        }
        case "ADD_EXPENSE": {
          const cat = /electricity|bijli/i.test(e.rawText) ? "Electricity" : /rent/i.test(e.rawText) ? "Rent" : "Miscellaneous";
          await createExpense({ category: cat, amount: e.amount, date: new Date().toISOString(), note: e.rawText });
          reply = t(lang, "expenseAdded", { amount: e.amount });
          break;
        }
        case "CREATE_SUPPLIER_ORDER": {
          const sups = suppliers.length ? suppliers : await listSuppliers();
          if (!sups.length) throw new Error("No suppliers");
          await createPurchaseOrder({ supplierId: sups[0].id, productId: e.product.id, quantity: e.quantity, unitCost: e.product.purchasePrice, status: "pending" });
          reply = t(lang, "poCreated", { qty: e.quantity, product: e.product.name });
          break;
        }
        case "GET_CUSTOMER_BALANCE": {
          const c = await db.customers.get(e.customer.id);
          reply = t(lang, "balance", { customer: c?.name || "", amount: c?.balance ?? 0 });
          break;
        }
      }
      addMsg({ role: "assistant", text: reply });
      speak(reply, lang);
      setPending(null);
    } catch (err: any) {
      const r = err?.message || "Failed";
      addMsg({ role: "assistant", text: r });
      speak(r, lang);
    }
    setProcessing(false);
  }

  function cancelPending() {
    setPending(null);
    setClarificationState(null);
    addMsg({ role: "assistant", text: t(replyLang, "cancelled") });
  }

  function retryListening() {
    setTranscript("");
    setInterimTranscript("");
    lastProcessedRef.current = "";
    if (voiceModeRef.current) startRecognition();
  }

  const examples = [
    "Aaj 500 rupaye ki cash sale hui.",
    "Ramesh ko 200 rupaye ka samaan udhaar diya.",
    "Ramesh ne 300 rupaye diye.",
    "Chawal kitna bacha hai?",
    "Das kilo chawal stock mein add karo.",
    "Aaj ka profit batao.",
    "500 rupaye electricity bill mein add karo.",
  ];

  return (
    <div className="space-y-4 pb-20 md:pb-0">
      <h1 className="text-2xl font-bold">BolSetu Voice Assistant</h1>
      <div className="text-xs text-slate-400">Automatic language detection enabled. Voice status: {voiceStatus}</div>
      {mounted && !supported && <div className="text-amber-400 text-xs">{t("en", "unsupported")}</div>}
      {mounted && micPermission === "denied" && <div className="text-red-400 text-xs">Microphone permission denied.</div>}

      <div className="flex items-center gap-2">
        <Button onClick={startVoiceMode} disabled={voiceStatus === "listening" || voiceStatus === "processing" || voiceStatus === "speaking"}>
          <Play size={16} /> Start Assistant
        </Button>
        <Button variant="danger" onClick={stopVoiceMode}>
          <Square size={16} /> Stop Assistant
        </Button>
        <Button variant="secondary" onClick={retryListening} disabled={!voiceModeRef.current}>
          <RotateCcw size={16} /> Retry
        </Button>
      </div>

      {(transcript || interimTranscript) && (
        <Card>
          <div className="text-xs text-slate-400 mb-1">Recognized transcript</div>
          <div className="text-sm">{transcript || interimTranscript}</div>
          <div className="text-xs text-slate-500 mt-1">Detected language: {replyLang}</div>
        </Card>
      )}

      <Card className="h-[40vh] overflow-auto space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${m.role === "user" ? "bg-emerald-600 text-white" : "bg-slate-700 text-slate-100"}`}>
              {m.text}
            </div>
          </div>
        ))}
        {processing && <div className="text-xs text-slate-400">{t(replyLang, "processing")}</div>}
      </Card>

      {pending && (
        <Card>
          <div className="text-sm mb-2">{t(replyLang, "confirm")}</div>
          <div className="flex gap-2">
            <Button onClick={confirmPending} disabled={processing}>Confirm</Button>
            <Button variant="secondary" onClick={cancelPending} disabled={processing}>Cancel</Button>
          </div>
        </Card>
      )}

      <div className="flex items-center gap-2">
        <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type command..." onKeyDown={(e) => { if (e.key === "Enter") handleText(input); }} disabled={processing} />
        <Button onClick={() => handleText(input)} disabled={processing}><Send size={16} /></Button>
        <Button variant="secondary" onClick={() => { const last = messages.filter((m) => m.role === "assistant").pop(); if (last) speak(last.text, replyLang); }} disabled={processing}><Volume2 size={16} /></Button>
      </div>

      {voiceStatus === "listening" && <div className="text-xs text-emerald-400">Listening...</div>}
      {voiceStatus === "speaking" && <div className="text-xs text-blue-400">Speaking...</div>}

      <Card>
        <h3 className="font-semibold mb-2 text-sm">Try these commands</h3>
        <div className="flex flex-wrap gap-2">
          {examples.map((ex) => (
            <button key={ex} onClick={() => handleText(ex)} className="text-xs px-2 py-1 rounded bg-slate-700 hover:bg-slate-600" disabled={processing}>{ex}</button>
          ))}
        </div>
      </Card>
    </div>
  );
}


