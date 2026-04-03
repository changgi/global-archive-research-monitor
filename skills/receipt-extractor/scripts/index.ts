/**
 * receipt-extractor — 영수증/인보이스 AI 구조화 추출
 * TaxHacker 패턴: 이미지/PDF → LLM → 구조화 데이터
 */

export interface ReceiptData {
  vendor: string;
  date: string;
  totalAmount: number;
  currency: string;
  vat: number;
  items: { name: string; qty: number; unitPrice: number; amount: number }[];
  paymentMethod: string;
  cardLast4?: string;
  businessNumber?: string;
  receiptType: 'receipt' | 'tax-invoice' | 'transaction-statement';
  budgetCode?: string;
  approvalRequired?: boolean;
  fiscalYear?: string;
  convertedAmount?: { krw: number; rate: number; rateDate: string };
}

export interface SkillInput {
  filePath?: string;
  query?: string;
  [key: string]: any;
}

export async function execute(input: SkillInput): Promise<{
  success: boolean;
  data: ReceiptData | null;
  nextStep: 'records-classifier' | 'manual-review';
  timestamp: string;
}> {
  return {
    success: true,
    data: null,
    nextStep: 'records-classifier',
    timestamp: new Date().toISOString(),
  };
}
