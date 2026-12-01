type Params = Record<string, string | number>;

const dict: Record<string, Record<string, (p: Params) => string>> = {
  en: {
    unsupported: () => "Speech recognition is not supported in this browser. Use text input.",
    listening: () => "Listening...",
    processing: () => "Processing...",
    confirm: () => "Confirm to proceed.",
    cancelled: () => "Cancelled.",
    saleRecorded: (p) => `Sale of ${p.amount} recorded (${p.method}).`,
    creditAdded: (p) => `Credit of ${p.amount} added to ${p.customer}.`,
    paymentRecorded: (p) => `Payment of ${p.amount} recorded for ${p.customer}.`,
    stockStatus: (p) => `${p.product}: ${p.stock} ${p.unit} in stock.`,
    stockAdded: (p) => `Added ${p.qty} to ${p.product}.`,
    salesToday: (p) => `Today's sales: ${p.amount}.`,
    profit: (p) => `Gross profit: ${p.gross}, Net profit: ${p.net}.`,
    expenseAdded: (p) => `Expense of ${p.amount} added.`,
    poCreated: (p) => `Purchase order created for ${p.qty} ${p.product}.`,
    balance: (p) => `${p.customer} balance: ${p.amount}.`,
  },
  hi: {
    unsupported: () => "इस ब्राउज़र में वॉइस रिकग्निशन समर्थित नहीं है। टेक्स्ट इनपुट उपयोग करें।",
    listening: () => "सुन रहा हूँ...",
    processing: () => "प्रोसेसिंग...",
    confirm: () => "आगे बढ़ने के लिए पुष्टि करें।",
    cancelled: () => "रद्द किया गया।",
    saleRecorded: (p) => `${p.amount} की बिक्री दर्ज की गई (${p.method}).`,
    creditAdded: (p) => `${p.customer} को ${p.amount} का उधार जोड़ा गया।`,
    paymentRecorded: (p) => `${p.customer} से ${p.amount} का भुगतान दर्ज किया गया।`,
    stockStatus: (p) => `${p.product}: ${p.stock} ${p.unit} स्टॉक में है।`,
    stockAdded: (p) => `${p.product} में ${p.qty} जोड़ा गया।`,
    salesToday: (p) => `आज की कुल बिक्री: ${p.amount}।`,
    profit: (p) => `सकल लाभ: ${p.gross}, शुद्ध लाभ: ${p.net}।`,
    expenseAdded: (p) => `${p.amount} का खर्च जोड़ा गया।`,
    poCreated: (p) => `${p.qty} ${p.product} का परचेज़ ऑर्डर बनाया गया।`,
    balance: (p) => `${p.customer} का बकाया: ${p.amount}।`,
  },
  mr: {
    unsupported: () => "या ब्राउझरमध्ये व्हॉइस रेकग्निशन समर्थित नाही. टेक्स्ट इनपुट वापरा.",
    listening: () => "ऐकत आहे...",
    processing: () => "प्रक्रिया सुरू...",
    confirm: () => "पुढे जाण्यासाठी पुष्टी करा.",
    cancelled: () => "रद्द केले.",
    saleRecorded: (p) => `${p.amount} ची विक्री नोंदवली (${p.method}).`,
    creditAdded: (p) => `${p.customer} ला ${p.amount} उधार जोडले.`,
    paymentRecorded: (p) => `${p.customer} कडून ${p.amount} भरणा नोंदवला.`,
    stockStatus: (p) => `${p.product}: ${p.stock} ${p.unit} स्टॉकमध्ये.`,
    stockAdded: (p) => `${p.product} मध्ये ${p.qty} जोडले.`,
    salesToday: (p) => `आजची एकूण विक्री: ${p.amount}.`,
    profit: (p) => `सकल नफा: ${p.gross}, निव्वळ नफा: ${p.net}.`,
    expenseAdded: (p) => `${p.amount} खर्च जोडला.`,
    poCreated: (p) => `${p.qty} ${p.product} चा परचेज ऑर्डर तयार.`,
    balance: (p) => `${p.customer} चे बाकी: ${p.amount}.`,
  },
};

export function t(langCode: string, key: string, params: Params = {}): string {
  const lang = langCode.split("-")[0];
  const table = dict[lang] || dict.en;
  const fn = table[key] || dict.en[key];
  return fn ? fn(params) : key;
}
