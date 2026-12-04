/**
 * เรียก Anthropic Messages API ตรงจากแอป (ไม่มีเซิร์ฟเวอร์กลาง)
 * - ใช้ structured outputs (output_config.format) เพื่อให้ได้ JSON ตรงตาม schema เสมอ
 * - รุ่น Sonnet ล่าสุดคิดก่อนตอบ (adaptive thinking) ปิดไม่ได้ จึงตั้ง effort ต่ำให้ตอบเร็ว
 *   และเผื่อ max_tokens ไว้สำหรับช่วงคิดด้วย
 */
import { isValidISODate } from './date';

const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2026-10-21';
const REQUEST_TIMEOUT_MS = 90_000;

/** Claude Sonnet รุ่นล่าสุด ณ วันที่เขียนแอป (แก้ได้ในหน้าตั้งค่าโดยไม่ต้องบิลด์ใหม่) */
export const DEFAULT_MODEL = 'claude-sonnet-5-5';

/** ขนาดรูปสูงสุดที่ API รับ (base64) คือ 10 MB เผื่อไว้เล็กน้อย */
const MAX_IMAGE_BASE64_LENGTH = 9_500_000;

export type SlipResult = {
  /** false เมื่อรูปไม่ใช่สลิป/ใบเสร็จ หรืออ่านยอดเงินไม่ได้ */
  found: boolean;
  amount: number;
  date: string;
  note: string;
  categoryName: string;
};

export type ParsedExpense = {
  amount: number;
  date: string;
  note: string;
  categoryName: string;
};

type TextBlock = { type: 'text'; text: string };
type ImageBlock = {
  type: 'image';
  source: { type: 'base64'; media_type: string; data: string };
};
type UserContent = (TextBlock | ImageBlock)[];

type JsonSchema = Record<string, unknown>;

type CallOptions = {
  apiKey: string;
  model: string;
  system: string;
  content: UserContent;
  schema?: JsonSchema;
  maxTokens: number;
  /** ระดับความละเอียดในการคิดของโมเดล: low ตอบเร็วและถูกกว่า, medium แม่นขึ้น */
  effort: 'low' | 'medium';
};

export class ClaudeError extends Error {
  status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'ClaudeError';
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function apiErrorMessage(status: number, body: unknown, model: string): string {
  let detail = '';
  if (isRecord(body) && isRecord(body.error) && typeof body.error.message === 'string') {
    detail = body.error.message;
  }
  switch (status) {
    case 400:
      return detail !== ''
        ? `คำขอไม่ถูกต้อง: ${detail}`
        : 'คำขอไม่ถูกต้อง ตรวจชื่อรุ่นโมเดลและยอดเครดิตของบัญชี';
    case 401:
      return 'API Key ไม่ถูกต้องหรือหมดอายุ แก้ได้ที่หน้าตั้งค่า';
    case 402:
      return 'บัญชี Anthropic มีปัญหาเรื่องการชำระเงินหรือเครดิตหมด';
    case 403:
      return 'API Key นี้ไม่มีสิทธิ์ใช้งานส่วนนี้ ตรวจสิทธิ์ใน Claude Console';
    case 404:
      return `ไม่พบรุ่นโมเดล "${model}" แก้ชื่อรุ่นได้ที่หน้าตั้งค่า`;
    case 413:
      return 'รูปมีขนาดใหญ่เกินไป ลองครอบตัดหรือใช้ภาพหน้าจอสลิปแทน';
    case 429:
      return 'เรียกใช้ถี่เกินไปหรือถึงวงเงินที่ตั้งไว้ รอสักครู่แล้วลองใหม่';
    case 500:
    case 504:
    case 529:
      return 'เซิร์ฟเวอร์ของ Anthropic ไม่ว่างชั่วคราว ลองใหม่อีกครั้ง';
    default:
      return detail !== '' ? `เรียก API ไม่สำเร็จ (${status}): ${detail}` : `เรียก API ไม่สำเร็จ (รหัส ${status})`;
  }
}

/** ส่งคำขอหนึ่งครั้ง แล้วคืนข้อความจากบล็อก text แรกของคำตอบ */
async function callClaude(options: CallOptions): Promise<string> {
  const outputConfig: Record<string, unknown> = { effort: options.effort };
  if (options.schema) {
    outputConfig.format = { type: 'json_schema', schema: options.schema };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': options.apiKey,
        'anthropic-version': API_VERSION,
      },
      body: JSON.stringify({
        model: options.model,
        max_tokens: options.maxTokens,
        system: options.system,
        messages: [{ role: 'user', content: options.content }],
        output_config: outputConfig,
      }),
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new ClaudeError('หมดเวลารอคำตอบ ตรวจสัญญาณอินเทอร์เน็ตแล้วลองใหม่');
    }
    throw new ClaudeError('เชื่อมต่อ Anthropic ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่');
  } finally {
    clearTimeout(timer);
  }

  const raw = await response.text();
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    body = null;
  }

  if (!response.ok) {
    throw new ClaudeError(apiErrorMessage(response.status, body, options.model), response.status);
  }
  if (!isRecord(body)) {
    throw new ClaudeError('อ่านคำตอบจาก API ไม่ได้ ลองใหม่อีกครั้ง');
  }

  if (body.stop_reason === 'refusal') {
    throw new ClaudeError('โมเดลไม่ตอบคำขอนี้ ลองใช้รูปหรือข้อความอื่น');
  }

  // คำตอบอาจมีบล็อก thinking นำหน้า จึงต้องหาบล็อก text เอง
  const blocks: unknown[] = Array.isArray(body.content) ? body.content : [];
  let text = '';
  for (const block of blocks) {
    if (isRecord(block) && block.type === 'text' && typeof block.text === 'string') {
      text = block.text;
      break;
    }
  }

  if (text === '') {
    if (body.stop_reason === 'max_tokens') {
      throw new ClaudeError('คำตอบยาวเกินกำหนด ลองแบ่งข้อความให้สั้นลง');
    }
    throw new ClaudeError('API ไม่ได้ส่งข้อความกลับมา ลองใหม่อีกครั้ง');
  }
  if (options.schema && body.stop_reason === 'max_tokens') {
    throw new ClaudeError('คำตอบถูกตัดก่อนจบ ลองแบ่งข้อความให้สั้นลง');
  }
  return text;
}

function parseJsonObject(text: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ClaudeError('คำตอบจาก AI ไม่ใช่ JSON ที่อ่านได้ ลองใหม่อีกครั้ง');
  }
  if (!isRecord(parsed)) {
    throw new ClaudeError('คำตอบจาก AI ไม่ตรงรูปแบบที่กำหนด ลองใหม่อีกครั้ง');
  }
  return parsed;
}

function toAmount(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.replace(/,/g, '')) : NaN;
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100) / 100;
}

function toDate(value: unknown, fallback: string): string {
  return typeof value === 'string' && isValidISODate(value) ? value : fallback;
}

function toText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

/** เดาชนิดไฟล์จากไบต์แรกของ base64 (เชื่อถือได้กว่าค่า mimeType ที่ตัวเลือกรูปรายงานมา) */
function detectMediaType(base64: string): string {
  if (base64.startsWith('/9j/')) return 'image/jpeg';
  if (base64.startsWith('iVBORw0KGgo')) return 'image/png';
  if (base64.startsWith('R0lGOD')) return 'image/gif';
  if (base64.startsWith('UklGR')) return 'image/webp';
  return 'image/jpeg';
}

/** ทดสอบว่า API Key และชื่อรุ่นใช้งานได้จริง (ส่งข้อความสั้นๆ หนึ่งครั้ง มีค่าใช้จ่ายน้อยมาก) */
export async function testConnection(apiKey: string, model: string): Promise<void> {
  await callClaude({
    apiKey,
    model,
    system: 'ตอบสั้นที่สุด',
    content: [{ type: 'text', text: 'ตอบคำว่า ok' }],
    maxTokens: 512,
    effort: 'low',
  });
}

/** อ่านสลิปโอนเงิน/ใบเสร็จจากรูป แล้วคืนค่าที่พร้อมเติมลงฟอร์ม */
export async function extractSlip(params: {
  apiKey: string;
  model: string;
  imageBase64: string;
  categoryNames: string[];
  today: string;
}): Promise<SlipResult> {
  const { apiKey, model, imageBase64, categoryNames, today } = params;
  if (imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
    throw new ClaudeError('รูปมีขนาดใหญ่เกินไป ลองครอบตัดหรือใช้ภาพหน้าจอสลิปแทน');
  }

  const schema: JsonSchema = {
    type: 'object',
    properties: {
      found: { type: 'boolean' },
      amount: { type: 'number' },
      date: { type: 'string' },
      note: { type: 'string' },
      categoryName: { type: 'string', enum: categoryNames },
    },
    required: ['found', 'amount', 'date', 'note', 'categoryName'],
    additionalProperties: false,
  };

  const system = [
    'คุณช่วยอ่านสลิปโอนเงินและใบเสร็จของธนาคารหรือร้านค้าในประเทศไทย แล้วดึงข้อมูลรายจ่ายออกมาเป็น JSON',
    'กติกา:',
    '- found: true เมื่อรูปเป็นสลิปหรือใบเสร็จและอ่านยอดเงินได้ ถ้าไม่ใช่ให้ found เป็น false และ amount เป็น 0',
    '- amount: ยอดเงินที่จ่ายหรือโอนออก หน่วยบาท เป็นตัวเลขล้วน ไม่มีเครื่องหมายคั่นหลักพัน',
    `- date: วันที่ทำรายการ รูปแบบ YYYY-MM-DD ปี ค.ศ. สลิปไทยมักแสดงปี พ.ศ. (เช่น 2569 หรือย่อเป็น 69) ให้ลบ 543 เพื่อแปลงเป็น ค.ศ. ถ้าอ่านวันที่ไม่ได้ให้ใช้วันนี้คือ ${today}`,
    '- note: โน้ตสั้นๆ ไม่เกิน 40 ตัวอักษร เช่น ชื่อผู้รับเงิน ชื่อร้าน หรือบันทึกช่วยจำที่อยู่ในสลิป',
    `- categoryName: เลือกจากรายการนี้เท่านั้น: ${categoryNames.join(', ')} เลือกหมวดที่ใกล้เคียงที่สุด ถ้าไม่แน่ใจให้เลือกหมวดที่มีความหมายว่าอื่นๆ`,
  ].join('\n');

  const text = await callClaude({
    apiKey,
    model,
    system,
    content: [
      {
        type: 'image',
        source: { type: 'base64', media_type: detectMediaType(imageBase64), data: imageBase64 },
      },
      { type: 'text', text: 'ดึงข้อมูลรายจ่ายจากรูปนี้' },
    ],
    schema,
    maxTokens: 4096,
    effort: 'medium',
  });

  const json = parseJsonObject(text);
  const amount = toAmount(json.amount);
  return {
    found: json.found === true && amount > 0,
    amount,
    date: toDate(json.date, today),
    note: toText(json.note, 80),
    categoryName: toText(json.categoryName, 60),
  };
}

/** แตกข้อความสั้นๆ เช่น "กะเพรา 65 โค้ก 20" เป็นรายการย่อยพร้อมหมวดหมู่ */
export async function parseExpenseText(params: {
  apiKey: string;
  model: string;
  text: string;
  categoryNames: string[];
  today: string;
}): Promise<ParsedExpense[]> {
  const { apiKey, model, categoryNames, today } = params;

  const schema: JsonSchema = {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            amount: { type: 'number' },
            date: { type: 'string' },
            note: { type: 'string' },
            categoryName: { type: 'string', enum: categoryNames },
          },
          required: ['amount', 'date', 'note', 'categoryName'],
          additionalProperties: false,
        },
      },
    },
    required: ['items'],
    additionalProperties: false,
  };

  const system = [
    'คุณช่วยแยกข้อความจดรายจ่ายภาษาไทยแบบย่อให้เป็นรายการย่อย แล้วตอบเป็น JSON',
    'ตัวอย่าง: "กะเพรา 65 โค้ก 20" คือ 2 รายการ ได้แก่ กะเพรา 65 บาท และ โค้ก 20 บาท',
    'กติกา:',
    '- แต่ละรายการต้องมีจำนวนเงิน ถ้าข้อความไม่มีรายการที่ระบุจำนวนเงินเลย ให้ items เป็นอาร์เรย์ว่าง',
    '- amount: หน่วยบาท เป็นตัวเลขล้วน แปลงคำบอกจำนวน เช่น "ร้อยนึง" เป็น 100 และ "1.5k" เป็น 1500',
    '- note: ชื่อรายการตามที่ผู้ใช้พิมพ์ สั้นกระชับ ไม่ต้องใส่จำนวนเงิน',
    `- date: รูปแบบ YYYY-MM-DD ปี ค.ศ. ปกติใช้วันนี้คือ ${today} ถ้าข้อความบอกวัน เช่น "เมื่อวาน" ให้คำนวณจากวันนี้`,
    `- categoryName: เลือกจากรายการนี้เท่านั้น: ${categoryNames.join(', ')} เลือกหมวดที่ใกล้เคียงที่สุด ถ้าไม่แน่ใจให้เลือกหมวดที่มีความหมายว่าอื่นๆ`,
  ].join('\n');

  const text = await callClaude({
    apiKey,
    model,
    system,
    content: [{ type: 'text', text: params.text.trim() }],
    schema,
    maxTokens: 8192,
    effort: 'low',
  });

  const json = parseJsonObject(text);
  const rawItems: unknown[] = Array.isArray(json.items) ? json.items : [];
  const items: ParsedExpense[] = [];
  for (const raw of rawItems) {
    if (!isRecord(raw)) continue;
    const amount = toAmount(raw.amount);
    if (amount <= 0) continue;
    items.push({
      amount,
      date: toDate(raw.date, today),
      note: toText(raw.note, 80),
      categoryName: toText(raw.categoryName, 60),
    });
  }
  return items;
}
