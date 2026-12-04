import type {
  Account,
  Category,
  IncomeSource,
  PaymentMode,
  SmsEntry,
  SmsEntryType,
} from '../types';

export interface ParsedSmsResult {
  smsHash: string;
  sender: string;
  body: string;
  receivedAt: string;
  date: string;
  type: SmsEntryType;
  amount: number;
  accountHint?: string;
  matchedAccount?: string;
  merchantOrParty?: string;
  paymentMode: PaymentMode;
  suggestedCategory?: string;
  suggestedIncomeSource?: IncomeSource;
  referenceId?: string;
}

const NON_TRANSACTION_PATTERNS = [
  /\botp\b/i,
  /\bone\s*time\s*password\b/i,
  /\bverification\s*code\b/i,
  /\bdo\s*not\s*share\b/i,
  /\bwill\s*be\s*debited\b/i,
  /\bis\s*due\s*on\b/i,
  /\bpayment\s*reminder\b/i,
  /\bminimum\s*due\b/i,
  /\bstatement\s*generated\b/i,
  /\b(?:failed|declined|unsuccessful|rejected|reversed\s*failed)\b/i,
  /\bapply\s*now\b/i,
  /\bloan\s*offer\b/i,
  /\bpre[-\s]*approved\b/i,
];

const CREDIT_PATTERNS = [
  /\bpaid\s+you\b/i,
  /\bsent\s+you\b/i,
  /\bmoney\s+received\b/i,
  /\byou\s+received\b/i,
  /\bcredited\b/i,
  /\breceived\b/i,
  /\bdeposited\b/i,
  /\brefund(?:ed)?\b/i,
  /\bcashback\b/i,
  /\badded\s+to\b/i,
  /\bsalary\b.*\b(?:credited|received)\b/i,
  /\bcr\.?\b/i,
];

const DEBIT_PATTERNS = [
  /\bmoney\s+sent\b/i,
  /\byou\s+paid\b/i,
  /\bdebited\b/i,
  /\bspent\b/i,
  /\bpaid\b/i,
  /\bwithdrawn\b/i,
  /\bsent\b/i,
  /\bdeducted\b/i,
  /\bcharged\b/i,
  /\bpurchase\b/i,
  /\btransferred\b/i,
  /\bdr\.?\b/i,
];

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

/**
 * Produces a deterministic short hash for deduplicating SMS messages.
 */
export function computeSmsHash(sender: string, body: string, receivedAtMs: number): string {
  const normalizedSender = sender.trim().toLowerCase();
  const normalizedBody = body.replace(/\s+/g, ' ').trim().toLowerCase();
  // Bucket timestamp to 1-minute resolution so live broadcast + inbox read produce the same hash
  const minuteBucket = Math.floor(receivedAtMs / 60000);
  const input = `${normalizedSender}|${normalizedBody}|${minuteBucket}`;

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `sms-${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
}

function extractTransactionAmount(body: string): number | null {
  // Trim off balance/limit suffixes so we don't capture Avl Bal instead of transaction amount
  const beforeBalance = body.split(
    /\b(?:avl\.?\s*bal|available\s*bal(?:ance)?|avail\.?\s*bal|clear\s*bal|current\s*bal|total\s*bal|avl\.?\s*lmt|available\s*limit|bal\s*:)/i
  )[0];

  const candidateText = beforeBalance.trim() || body;

  const currencyRegex = /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
  const currencyMatch = candidateText.match(currencyRegex) || body.match(currencyRegex);
  if (currencyMatch?.[1]) {
    const parsed = parseFloat(currencyMatch[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1_000_000_000) {
      return Math.round(parsed * 100) / 100;
    }
  }

  const verbAmountRegex =
    /(?:debited|credited|spent|paid|withdrawn|sent|received)\s*(?:by|for|with|of)?\s*(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
  const verbMatch = candidateText.match(verbAmountRegex);
  if (verbMatch?.[1]) {
    const parsed = parseFloat(verbMatch[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1_000_000_000) {
      return Math.round(parsed * 100) / 100;
    }
  }

  return null;
}

function detectSmsType(body: string): SmsEntryType | null {
  // Handle "Rahul Sharma paid you ₹500" / "Amit sent you Rs 200" before generic "paid"/"sent"
  if (/\b(?:paid|sent)\s+you\b/i.test(body) || /\bmoney\s+received\b/i.test(body)) {
    return 'credit';
  }

  const debitIdx = DEBIT_PATTERNS.reduce((best, rx) => {
    const m = rx.exec(body);
    return m && (best === -1 || m.index < best) ? m.index : best;
  }, -1);

  const creditIdx = CREDIT_PATTERNS.reduce((best, rx) => {
    const m = rx.exec(body);
    return m && (best === -1 || m.index < best) ? m.index : best;
  }, -1);

  if (debitIdx === -1 && creditIdx === -1) return null;
  if (debitIdx !== -1 && creditIdx === -1) return 'debit';
  if (creditIdx !== -1 && debitIdx === -1) return 'credit';

  // If both appear (e.g. "debited from your account and credited to merchant"), pick the first action
  return debitIdx <= creditIdx ? 'debit' : 'credit';
}

function extractAccountHint(body: string): string | undefined {
  const match = body.match(
    /(?:a\/c|ac|acct|account|card)\s*(?:no\.?|number)?\s*(?:ending\s*(?:with|in)?\s*)?[xX*•-]*(\d{3,4})\b/i
  );
  if (match?.[1]) {
    return match[1];
  }
  const cardEnding = body.match(/\bending\s*(?:with|in)?\s*[xX*•]*(\d{4})\b/i);
  return cardEnding?.[1];
}

function detectPaymentMode(body: string): PaymentMode {
  const lower = body.toLowerCase();
  if (/\b(?:upi|vpa|gpay|google\s*pay|phonepe|paytm|bhim|@[a-z]{2,})\b/i.test(lower)) {
    return 'UPI';
  }
  if (/\bcredit\s*card\b|\bcc\s*xx/i.test(lower)) {
    return 'Credit Card';
  }
  if (/\b(?:debit\s*card|atm|pos\s*txn|ecom)\b/i.test(lower)) {
    return 'Debit Card';
  }
  if (/\b(?:neft|rtgs|imps|net\s*banking|netbanking)\b/i.test(lower)) {
    return 'Net Banking';
  }
  if (/\b(?:cheque|chq)\b/i.test(lower)) {
    return 'Cheque';
  }
  return 'UPI';
}

function extractReferenceId(body: string): string | undefined {
  const refMatch = body.match(
    /(?:upi\s*ref(?:\s*no\.?)?|ref(?:\s*no\.?|erence)?|txn\s*id|utr)\s*[:#\-\s]*([A-Za-z0-9]{6,22})/i
  );
  return refMatch?.[1]?.slice(0, 100);
}

function extractMerchantOrParty(body: string, type: SmsEntryType): string | undefined {
  if (type === 'credit') {
    const paidYouMatch = body.match(/^(?:[^:]+:\s*)?([A-Za-z0-9&._' -]{2,45}?)\s+(?:paid|sent)\s+you\b/i);
    if (paidYouMatch?.[1]) {
      const cleaned = paidYouMatch[1].replace(/\s+/g, ' ').trim();
      if (cleaned.length >= 2) return cleaned.slice(0, 150);
    }
  }

  const patterns =
    type === 'debit'
      ? [
          /(?:to\s+vpa|vpa)\s+([A-Za-z0-9._-]+@[A-Za-z0-9._-]+)/i,
          /\b(?:at|to)\s+([A-Za-z0-9&._'/@ -]{2,45}?)(?=\s*(?:\(|on\s+\d|ref\b|upi\b|avl\b|bal\b|not\s+you|if\s+not|\.|;|$))/i,
        ]
      : [
          /\b(?:from|by)\s+([A-Za-z0-9&._'/@ -]{2,45}?)(?=\s*(?:\(|on\s+\d|ref\b|upi\b|avl\b|bal\b|\.|;|$))/i,
        ];

  for (const rx of patterns) {
    const m = body.match(rx);
    if (m?.[1]) {
      const cleaned = m[1].replace(/\s+/g, ' ').trim();
      if (cleaned.length >= 2 && !/^(?:a\/c|account|card|your|rs|inr)$/i.test(cleaned)) {
        return cleaned.slice(0, 150);
      }
    }
  }
  return undefined;
}

function extractSmsDate(body: string, fallbackIso: string): string {
  const fallbackDate = fallbackIso.split('T')[0];

  // YYYY-MM-DD
  const isoMatch = body.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // DD-MM-YYYY or DD/MM/YYYY or DD-MM-YY
  const dmyMatch = body.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    const mNum = Number(month);
    const dNum = Number(day);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${year}-${month}-${day}`;
    }
  }

  // DDMonYY or DD-Mon-YYYY (e.g., 04Dec26 or 04-Dec-2026)
  const monMatch = body.match(/\b(\d{1,2})[-\s]?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[-\s]?(\d{2,4})\b/i);
  if (monMatch) {
    const day = monMatch[1].padStart(2, '0');
    const month = MONTH_MAP[monMatch[2].slice(0, 3).toLowerCase()];
    const year = monMatch[3].length === 2 ? `20${monMatch[3]}` : monMatch[3];
    if (month) {
      return `${year}-${month}-${day}`;
    }
  }

  return fallbackDate;
}

function matchAccount(
  sender: string,
  body: string,
  accountHint: string | undefined,
  paymentMode: PaymentMode,
  accounts: Account[],
  fallbackAccount?: string
): string | undefined {
  if (accounts.length === 0) return fallbackAccount;

  // 1. Exact last-4 digits match on Account.accountNumber
  if (accountHint) {
    const byDigits = accounts.find((acc) => {
      const digits = (acc.accountNumber || '').replace(/\D/g, '');
      return digits.length >= 3 && digits.endsWith(accountHint);
    });
    if (byDigits) return byDigits.name;
  }

  // 2. Bank/card name keyword match
  const combined = `${sender} ${body}`.toLowerCase();
  const bankKeywords = [
    'hdfc',
    'sbi',
    'icici',
    'axis',
    'kotak',
    'paytm',
    'amazon',
    'bob',
    'pnb',
    'yes',
    'indusind',
    'idfc',
    'canara',
    'federal',
  ];

  const matchedKeyword = bankKeywords.find((kw) => combined.includes(kw));
  if (matchedKeyword) {
    const candidates = accounts.filter((acc) => acc.name.toLowerCase().includes(matchedKeyword));
    if (candidates.length > 0) {
      if (paymentMode === 'Credit Card') {
        const cc = candidates.find((c) => c.type === 'Credit Card');
        if (cc) return cc.name;
      }
      return candidates[0].name;
    }
  }

  // 3. Fallback to configured default or first non-cash Bank/Card account
  if (fallbackAccount && accounts.some((a) => a.name === fallbackAccount)) {
    return fallbackAccount;
  }
  const preferred =
    paymentMode === 'Credit Card'
      ? accounts.find((a) => a.type === 'Credit Card')
      : accounts.find((a) => a.type === 'Bank');

  return preferred?.name || accounts[0].name;
}

function suggestExpenseCategory(
  text: string,
  categories: Category[]
): string {
  const lower = text.toLowerCase();
  const rules: Array<{ category: string; keywords: string[] }> = [
    { category: 'Food & Drinks', keywords: ['swiggy', 'zomato', 'restaurant', 'cafe', 'coffee', 'domino', 'pizza', 'kfc', 'mcdonald', 'dining', 'bakery', 'barbeque'] },
    { category: 'Grocery', keywords: ['dmart', 'blinkit', 'zepto', 'instamart', 'bigbasket', 'supermarket', 'grocery', 'kirana', 'milk', 'vegetable'] },
    { category: 'Transportation', keywords: ['uber', 'ola', 'rapido', 'metro', 'irctc', 'railway', 'indigo', 'air', 'cab', 'auto', 'bus', 'toll', 'fastag'] },
    { category: 'Fuel', keywords: ['petrol', 'diesel', 'cng', 'indian oil', 'iocl', 'hpcl', 'bpcl', 'shell', 'fuel'] },
    { category: 'Mobile Recharge', keywords: ['jio', 'airtel', 'vodafone', 'vi ', 'bsnl', 'recharge', 'prepaid', 'postpaid'] },
    { category: 'Internet', keywords: ['broadband', 'fiber', 'wifi', 'act fibernet'] },
    { category: 'Electricity', keywords: ['electricity', 'eb bill', 'bescom', 'msecdl', 'tata power', 'adani', 'torrent power'] },
    { category: 'Water Bill', keywords: ['water bill', 'municipal water', 'jal board'] },
    { category: 'Entertainment', keywords: ['netflix', 'spotify', 'hotstar', 'prime video', 'bookmyshow', 'pvr', 'inox', 'movie', 'gaming'] },
    { category: 'Medical', keywords: ['pharmacy', 'apollo', 'medplus', '1mg', 'pharmeasy', 'hospital', 'clinic', 'doctor', 'medical'] },
    { category: 'Shopping', keywords: ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'mall', 'decathlon', 'croma', 'reliance digital'] },
    { category: 'EMI', keywords: ['emi', 'loan', 'bajaj finserv', 'installment'] },
    { category: 'Rent', keywords: ['rent', 'landlord', 'maintenance'] },
    { category: 'Insurance', keywords: ['insurance', 'lic', 'policy', 'premium'] },
  ];

  for (const rule of rules) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      const matchedCat = categories.find(
        (c) => c.name.toLowerCase() === rule.category.toLowerCase()
      );
      if (matchedCat) return matchedCat.name;
    }
  }

  const otherCat = categories.find((c) => c.name.toLowerCase() === 'other');
  return otherCat?.name || categories[0]?.name || 'Other';
}

function suggestIncomeSource(text: string): IncomeSource {
  const lower = text.toLowerCase();
  if (/\bsalary\b|\bpayroll\b|\bwages\b/i.test(lower)) return 'Monthly Salary';
  if (/\brefund\b|\breversal\b|\bcashback\b/i.test(lower)) return 'Refund';
  if (/\binterest\b/i.test(lower)) return 'Interest Income';
  if (/\bdividend\b|\bmutual\s*fund\b|\bzerodha\b|\bgroww\b|\bsip\b/i.test(lower)) {
    return 'Investment Returns';
  }
  if (/\bgift\b/i.test(lower)) return 'Gift Received';
  if (/\bfreelance\b|\bconsulting\b/i.test(lower)) return 'Freelancing';
  if (/\bbusiness\b|\binvoice\b|\bsettlement\b/i.test(lower)) return 'Business Income';
  return 'Other Income';
}

/**
 * Attempts to parse an incoming mobile SMS/message into a structured credit or debit entry.
 * Returns null if the message is an OTP, promo, reminder, or lacks an amount/direction.
 */
export function parseBankSms(params: {
  sender: string;
  body: string;
  receivedAtMs?: number;
  accounts?: Account[];
  categories?: Category[];
  defaultExpenseAccount?: string;
  defaultIncomeAccount?: string;
}): ParsedSmsResult | null {
  const sender = (params.sender || 'SMS').trim().slice(0, 100);
  const body = (params.body || '').replace(/\s+/g, ' ').trim();
  if (!body || body.length < 10) return null;

  if (NON_TRANSACTION_PATTERNS.some((rx) => rx.test(body))) {
    return null;
  }

  const type = detectSmsType(body);
  if (!type) return null;

  const amount = extractTransactionAmount(body);
  if (!amount || amount <= 0) return null;

  const receivedAtMs = params.receivedAtMs || Date.now();
  const receivedAt = new Date(receivedAtMs).toISOString();
  const date = extractSmsDate(body, receivedAt);
  const paymentMode = detectPaymentMode(body);
  const accountHint = extractAccountHint(body);
  const accounts = params.accounts || [];
  const categories = params.categories || [];

  const fallbackAccount =
    type === 'debit' ? params.defaultExpenseAccount : params.defaultIncomeAccount;

  const matchedAccount = matchAccount(
    sender,
    body,
    accountHint,
    paymentMode,
    accounts,
    fallbackAccount
  );

  const merchantOrParty = extractMerchantOrParty(body, type);
  const referenceId = extractReferenceId(body);
  const combinedForClassification = `${sender} ${merchantOrParty || ''} ${body}`;

  return {
    smsHash: computeSmsHash(sender, body, receivedAtMs),
    sender,
    body: body.slice(0, 2000),
    receivedAt,
    date,
    type,
    amount,
    accountHint,
    matchedAccount,
    merchantOrParty,
    paymentMode,
    suggestedCategory:
      type === 'debit' ? suggestExpenseCategory(combinedForClassification, categories) : undefined,
    suggestedIncomeSource:
      type === 'credit' ? suggestIncomeSource(combinedForClassification) : undefined,
    referenceId,
  };
}

export function buildExpenseTitleFromSms(entry: Pick<SmsEntry, 'merchantOrParty' | 'paymentMode' | 'sender'>): string {
  if (entry.merchantOrParty) {
    return `${entry.merchantOrParty} (${entry.paymentMode})`.slice(0, 200);
  }
  return `${entry.paymentMode} Debit (${entry.sender})`.slice(0, 200);
}

export function buildIncomeTitleFromSms(entry: Pick<SmsEntry, 'merchantOrParty' | 'paymentMode' | 'sender'>): string {
  if (entry.merchantOrParty) {
    return `Received from ${entry.merchantOrParty}`.slice(0, 200);
  }
  return `${entry.paymentMode} Credit (${entry.sender})`.slice(0, 200);
}
