import { GEMINI_VISION_MODEL, generateGeminiContent } from './geminiProvider.js';

export interface ExtractedReceiptItem {
  name: string;
  price: number;
  pricePerUnit?: number;
  quantity?: number;
  amount?: number;
  totalPrice?: number;
  unit?: string;
  category?: string;
}

export interface ExtractedReceiptResult {
  merchant: string | null;
  amount: number | null;
  date: string | null;
  purchaseDate: string;
  paymentMethod: string | null;
  invoiceNumber: string | null;
  gst: number | null;
  tax: number | null;
  taxAmount: number;
  subtotal: number | null;
  discount: number | null;
  taxableAmount: number | null;
  cgst: number | null;
  sgst: number | null;
  igst: number | null;
  vat: number | null;
  salesTax: number | null;
  totalTax: number | null;
  additionalCharges: number | null;
  roundingAdjustment: number | null;
  grandTotal: number | null;
  reconciliation: {
    lineItemsSubtotal: number | null;
    calculatedGrandTotal: number | null;
    difference: number | null;
    status: 'MATCH' | 'MISMATCH' | 'INSUFFICIENT_DATA';
  };
  category: string | null;
  title: string;
  currency: string | null;
  items: ExtractedReceiptItem[];
  lineItems: ExtractedReceiptItem[];
  confidences: Record<string, 'High' | 'Medium' | 'Low'>;
}


const RECEIPT_SYSTEM_INSTRUCTION = `You are a specialized AI receipt OCR parsing system.
Your ONLY function is to extract structured receipt data from the provided image and return valid JSON.

RULES:
1. NEVER generate conversational responses, markdown explanations, or preamble text.
2. Return ONLY a single raw JSON object matching this EXACT schema:
{
  "merchant": "Merchant or Store Name",
  "grandTotal": 0.00,
  "subtotal": 0.00,
  "discount": 0.00,
  "taxableAmount": 0.00,
  "cgst": 0.00,
  "sgst": 0.00,
  "igst": 0.00,
  "vat": 0.00,
  "salesTax": 0.00,
  "totalTax": 0.00,
  "additionalCharges": 0.00,
  "roundingAdjustment": 0.00,
  "currency": "INR",
  "date": "YYYY-MM-DD",
  "paymentMethod": "Credit Card | UPI | Cash | NetBanking | Debit Card",
  "invoiceNumber": "INV-12345",
  "gst": 0.00,
  "tax": 0.00,
  "category": "Groceries | Household | Dining | Utilities | Shopping | Healthcare | Transport | Entertainment | Other",
  "lineItems": [
    {
      "name": "Item Name",
      "quantity": 1,
      "pricePerUnit": 0.00,
      "amount": 0.00
    }
  ]
}
3. "grandTotal" is the final amount payable, normally printed next to TOTAL/GRAND TOTAL/AMOUNT PAYABLE. Never use a subtotal as grandTotal. The legacy "amount" field must not be returned.
4. For lineItems, "amount" represents the TOTAL line item amount (quantity × pricePerUnit), NOT the unit price. "pricePerUnit" represents the unit price.
5. Missing values should be null. Never fabricate values. Format date as YYYY-MM-DD.`;

/**
 * Normalizes raw JSON response from Gemini Vision into standard ExtractedReceiptResult
 */
export function normalizeExpense(data: any): ExtractedReceiptResult {
  const numeric = (value: unknown): number | null => {
    if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value * 100) / 100;
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value.replace(/[^\d.-]/g, '')))) {
      return Math.round(Number(value.replace(/[^\d.-]/g, '')) * 100) / 100;
    }
    return null;
  };
  const merchant =
    typeof data?.merchant === 'string' && data.merchant.trim()
      ? data.merchant.trim()
      : typeof data?.merchantName === 'string' && data.merchantName.trim()
      ? data.merchantName.trim()
      : typeof data?.title === 'string' && data.title.trim()
      ? data.title.trim()
      : null;

  const title = merchant || 'Receipt Purchase';

  let date: string | null = null;
  const rawDate = data?.date || data?.purchaseDate;
  if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
    date = rawDate.trim();
  } else if (typeof rawDate === 'string' && !isNaN(new Date(rawDate).getTime())) {
    date = new Date(rawDate).toISOString().split('T')[0];
  }

  const purchaseDate = date || '';

  const subtotal = numeric(data?.subtotal ?? data?.subTotal);
  const discount = numeric(data?.discount ?? data?.discountAmount);
  const taxableAmount = numeric(data?.taxableAmount ?? data?.taxable);
  const cgst = numeric(data?.cgst);
  const sgst = numeric(data?.sgst);
  const igst = numeric(data?.igst);
  const vat = numeric(data?.vat);
  const salesTax = numeric(data?.salesTax ?? data?.sales_tax);
  const explicitTotalTax = numeric(data?.totalTax ?? data?.taxAmount ?? data?.gst ?? data?.tax);
  const totalTax = explicitTotalTax ?? [cgst, sgst, igst, vat, salesTax].reduce<number | null>((sum, value) => sum === null && value === null ? null : (sum || 0) + (value || 0), null);
  const additionalCharges = numeric(data?.additionalCharges ?? data?.charges ?? data?.serviceCharge);
  const roundingAdjustment = numeric(data?.roundingAdjustment ?? data?.rounding);
  const explicitGrandTotal = numeric(data?.grandTotal ?? data?.payableAmount ?? data?.total ?? data?.totalAmount);
  const legacyAmount = numeric(data?.amount);

  const currency =
    typeof data?.currency === 'string' && data.currency.trim()
      ? data.currency.trim()
      : null;
  const invoiceNumber =
    typeof data?.invoiceNumber === 'string' && data.invoiceNumber.trim()
      ? data.invoiceNumber.trim()
      : null;
  const paymentMethod =
    typeof data?.paymentMethod === 'string' && data.paymentMethod.trim()
      ? data.paymentMethod.trim()
      : null;

  const category =
    typeof data?.category === 'string' && data.category.trim()
      ? data.category.trim()
      : null;

  const lineItems: ExtractedReceiptItem[] = [];
  const rawItems = Array.isArray(data?.lineItems)
    ? data.lineItems
    : Array.isArray(data?.items)
    ? data.items
    : [];

  if (Array.isArray(rawItems)) {
    for (const rawItem of rawItems) {
      if (rawItem && typeof rawItem === 'object') {
        const name =
          typeof rawItem.name === 'string' && rawItem.name.trim()
            ? rawItem.name.trim()
            : 'Item';
        const quantity = Number(rawItem.quantity) > 0 ? Number(rawItem.quantity) : 1;
        const unit = typeof rawItem.unit === 'string' ? rawItem.unit : 'unit';

        let pricePerUnit = Number(rawItem.pricePerUnit ?? rawItem.unitPrice);
        if (isNaN(pricePerUnit) || pricePerUnit < 0) {
          pricePerUnit = 0;
        }

        let lineAmount = Number(rawItem.amount ?? rawItem.totalPrice ?? rawItem.price ?? rawItem.total);
        if (isNaN(lineAmount) || lineAmount < 0) {
          lineAmount = 0;
        }

        // Calculation rules:
        // 1. If lineAmount is missing (0) but pricePerUnit is >0, calculate lineAmount = quantity * pricePerUnit.
        // 2. If pricePerUnit is missing (0) but lineAmount is >0, calculate pricePerUnit = lineAmount / quantity.
        // 3. If lineAmount === pricePerUnit and quantity > 1 (e.g. price field passed unit price), calculate lineAmount = quantity * pricePerUnit.
        if (lineAmount === 0 && pricePerUnit > 0) {
          lineAmount = Math.round(quantity * pricePerUnit * 100) / 100;
        } else if (lineAmount > 0 && pricePerUnit === 0) {
          pricePerUnit = Math.round((lineAmount / quantity) * 100) / 100;
        } else if (lineAmount > 0 && pricePerUnit > 0 && lineAmount === pricePerUnit && quantity > 1) {
          lineAmount = Math.round(quantity * pricePerUnit * 100) / 100;
        }

        const price = lineAmount;

        lineItems.push({
          name,
          price, // TOTAL line amount (used by UI for totalPrice)
          pricePerUnit, // Unit price
          quantity,
          amount: lineAmount,
          totalPrice: lineAmount,
          unit,
        });
      }
    }
  }

  const lineItemsSubtotal = lineItems.length > 0
    ? Math.round(lineItems.reduce((sum, item) => sum + (item.amount || 0), 0) * 100) / 100
    : null;
  const grandTotal = explicitGrandTotal ?? (subtotal === null ? legacyAmount : null);
  const calculatedGrandTotal = subtotal !== null
    ? Math.round((subtotal - (discount || 0) + (totalTax || 0) + (additionalCharges || 0) + (roundingAdjustment || 0)) * 100) / 100
    : null;
  const difference = grandTotal !== null && calculatedGrandTotal !== null
    ? Math.round((grandTotal - calculatedGrandTotal) * 100) / 100
    : null;
  const reconciliation = {
    lineItemsSubtotal,
    calculatedGrandTotal,
    difference,
    status: grandTotal === null || calculatedGrandTotal === null
      ? 'INSUFFICIENT_DATA' as const
      : Math.abs(difference || 0) <= 0.02 ? 'MATCH' as const : 'MISMATCH' as const,
  };
  const amount = grandTotal;
  const gst = totalTax;
  const tax = totalTax;
  const taxAmount = totalTax ?? 0;

  if (lineItems.length === 0 && grandTotal !== null) {
    lineItems.push({
      name: title,
      price: grandTotal,
      pricePerUnit: grandTotal,
      quantity: 1,
      amount: grandTotal,
      totalPrice: grandTotal,
    });
  }

  const items = lineItems;

  const confidences: Record<string, 'High' | 'Medium' | 'Low'> = {
    merchant: merchant !== null ? 'High' : 'Low',
    amount: grandTotal !== null && (reconciliation.status === 'MATCH' || subtotal === null) ? 'High' : grandTotal !== null ? 'Medium' : 'Low',
    purchaseDate: date !== null ? 'High' : 'Low',
    category: category ? 'High' : 'Low',
    taxAmount: totalTax !== null ? 'High' : 'Low',
    invoiceNumber: invoiceNumber !== null ? 'High' : 'Low',
    paymentMethod: paymentMethod !== null ? 'High' : 'Medium',
  };

  return {
    merchant,
    amount,
    date,
    purchaseDate,
    paymentMethod,
    invoiceNumber,
    gst,
    tax,
    taxAmount,
    subtotal,
    discount,
    taxableAmount,
    cgst,
    sgst,
    igst,
    vat,
    salesTax,
    totalTax,
    additionalCharges,
    roundingAdjustment,
    grandTotal,
    reconciliation,
    category,
    title,
    currency,
    items,
    lineItems,
    confidences,
  };
}

/**
 * Extracts receipt data from image using configured Gemini Vision model
 */
export async function extractReceipt(
  imageInput: string | { base64Data: string; mimeType?: string }
): Promise<ExtractedReceiptResult> {
  console.log(`Using Gemini Vision model: ${GEMINI_VISION_MODEL}`);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.log('OCR unavailable');
    throw new Error('RECEIPT_AI_UNAVAILABLE');
  }

  let base64Data = '';
  let mimeType = 'image/jpeg';

  if (typeof imageInput === 'string') {
    base64Data = imageInput.replace(/^data:[^;]+;base64,/, '');
    const mimeMatch = imageInput.match(/^data:([^;]+);base64,/);
    if (mimeMatch) mimeType = mimeMatch[1];
  } else if (imageInput && typeof imageInput === 'object') {
    base64Data = (imageInput.base64Data || '').replace(/^data:[^;]+;base64,/, '');
    if (imageInput.mimeType) mimeType = imageInput.mimeType;
  }

  if (!base64Data || base64Data.trim().length === 0) {
    console.log('OCR unavailable');
    throw new Error('INVALID_RECEIPT_IMAGE');
  }

  let rawText: string | null = null;
  let errorType: 'TIMEOUT' | 'UNAVAILABLE' | 'INVALID' | null = null;

  try {
    const response = await generateGeminiContent({
      model: GEMINI_VISION_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            { text: RECEIPT_SYSTEM_INSTRUCTION },
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }, { timeoutMs: 20_000, maxAttempts: 3 });
    rawText = response.text || null;
  } catch (sdkError: any) {
    if (sdkError?.kind === 'TIMEOUT' || sdkError?.message === 'RECEIPT_AI_TIMEOUT') {
      errorType = 'TIMEOUT';
    } else {
      errorType = 'UNAVAILABLE';
    }
  }

  // Fallback: REST call if SDK fails (unless timeout occurred)
  if (!rawText && errorType !== 'TIMEOUT') {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    try {
      const restUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_VISION_MODEL}:generateContent`;
      const requestPayload = {
        contents: [
          {
            parts: [
              { text: RECEIPT_SYSTEM_INSTRUCTION },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      };

      const restRes = await fetch(restUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(requestPayload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (restRes.ok) {
        const restData: any = await restRes.json();
        rawText = restData?.candidates?.[0]?.content?.parts?.[0]?.text || null;
      } else {
        errorType = 'UNAVAILABLE';
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        errorType = 'TIMEOUT';
      } else {
        errorType = 'UNAVAILABLE';
      }
    }
  }

  if (errorType === 'TIMEOUT') {
    console.log('OCR timeout');
    throw new Error('RECEIPT_AI_TIMEOUT');
  }

  if (!rawText) {
    console.log('OCR unavailable');
    throw new Error('RECEIPT_AI_UNAVAILABLE');
  }

  try {
    const cleanedJsonText = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const objectStart = cleanedJsonText.indexOf('{');
    const objectEnd = cleanedJsonText.lastIndexOf('}');
    const arrayStart = cleanedJsonText.indexOf('[');
    const arrayEnd = cleanedJsonText.lastIndexOf(']');
    const jsonStart = objectStart >= 0 ? objectStart : arrayStart;
    const jsonEnd = objectEnd > objectStart ? objectEnd : arrayEnd;
    if (jsonStart < 0 || jsonEnd <= jsonStart) {
      throw new Error('RECEIPT_AI_INVALID_RESPONSE');
    }
    const parsedValue = JSON.parse(cleanedJsonText.slice(jsonStart, jsonEnd + 1));
    const parsed = Array.isArray(parsedValue) ? parsedValue[0] : parsedValue;
    if (!parsed || typeof parsed !== 'object') throw new Error('RECEIPT_AI_INVALID_RESPONSE');
    const result = normalizeExpense(parsed);
    if (!result.merchant && result.amount === null && result.items.length === 0) {
      throw new Error('RECEIPT_AI_INVALID_RESPONSE');
    }
    console.log('OCR completed successfully');
    return result;
  } catch (parseErr) {
    console.log('OCR unavailable');
    if (parseErr instanceof Error && parseErr.message === 'RECEIPT_AI_INVALID_RESPONSE') {
      throw parseErr;
    }
    throw new Error('RECEIPT_AI_UNAVAILABLE');
  }
}
