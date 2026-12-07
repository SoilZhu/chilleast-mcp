/**
 * 一卡通财务平台（fin-serv）的纯数据模型与日期/房号校验逻辑（无网络请求）。
 */

export interface FinServCardInfo {
  name: string;
  idserial: string;
  balance: string;
  openid: string;
}

export interface ElectricityArea {
  id: string;
  name: string;
}

export interface ElectricityBuilding {
  id: string;
  name: string;
}

export interface ElectricityRoom {
  id: string;
  name: string;
  mertype: string;
}

export interface ElectricityBalance {
  balance: string;
  detail: string;
  accname: string;
  elestatus: number | null;
}

export interface ElectricityTarget {
  areaName: string;
  buildingName: string;
  roomId: string;
  roomName: string;
  mertype: string;
}

export interface ElectricityPreOrder {
  success: boolean;
  message: string;
  resultData: unknown;
}

export interface CardTransaction {
  time: string;
  merchantName: string;
  tradeType: string;
  amount: string;
  balanceAfter: string;
}

export const TRADE_TYPES: ReadonlyArray<{ value: string; label: string }> = [
  { value: '-1', label: '全部' },
  { value: '1', label: '消费' },
  { value: '2', label: '充值' },
  { value: '3', label: '补助' },
  { value: '4', label: '转账' },
];

export interface SimpleDate {
  year: number;
  month: number;
  day: number;
}

const DAY_MS = 86_400_000;
const CHINA_UTC_OFFSET_MS = 8 * 3_600_000;

function toStamp(date: SimpleDate): number {
  return Date.UTC(date.year, date.month - 1, date.day);
}

function fromStamp(stamp: number): SimpleDate {
  const d = new Date(stamp);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export function parseSchoolDate(text: string): SimpleDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (match === null) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function formatSchoolDate(date: SimpleDate): string {
  return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
}

export function schoolToday(now: number = Date.now()): SimpleDate {
  return fromStamp(Math.floor((now + CHINA_UTC_OFFSET_MS) / DAY_MS) * DAY_MS);
}

function shiftDays(date: SimpleDate, days: number): SimpleDate {
  return fromStamp(toStamp(date) + days * DAY_MS);
}

export interface TransactionRange {
  beginDate: string;
  endDate: string;
  tradeType: string;
  tradeLabel: string;
}

export type TransactionRangeResult =
  | { ok: true; range: TransactionRange }
  | { ok: false; message: string };

export function resolveTransactionRange(input: {
  beginDate?: string;
  endDate?: string;
  tradeType?: string;
  now?: number;
}): TransactionRangeResult {
  const today = schoolToday(input.now ?? Date.now());
  const beginText = (input.beginDate ?? '').trim();
  const endText = (input.endDate ?? '').trim();

  const begin = beginText === '' ? shiftDays(today, -6) : parseSchoolDate(beginText);
  if (begin === null) {
    return { ok: false, message: '起始日期格式错误，请使用 yyyy-MM-dd（例如 2026-09-15）' };
  }
  const end = endText === '' ? today : parseSchoolDate(endText);
  if (end === null) {
    return { ok: false, message: '截止日期格式错误，请使用 yyyy-MM-dd（例如 2026-09-22）' };
  }
  if (toStamp(begin) > toStamp(end)) {
    return { ok: false, message: '截止日期不能早于起始日期' };
  }
  if (toStamp(end) > toStamp(today)) {
    return { ok: false, message: '截止日期不能超过今天' };
  }
  if ((toStamp(end) - toStamp(begin)) / DAY_MS > 31) {
    return { ok: false, message: '日期区间最长为 31 天，请缩小范围后重试' };
  }

  const type = resolveTradeType(input.tradeType ?? '');
  return {
    ok: true,
    range: {
      beginDate: formatSchoolDate(begin),
      endDate: formatSchoolDate(end),
      tradeType: type.value,
      tradeLabel: type.label,
    },
  };
}

export function resolveTradeType(input: string): { value: string; label: string } {
  const trimmed = input.trim();
  for (const type of TRADE_TYPES) {
    if (type.value === trimmed || type.label === trimmed) return type;
  }
  return { value: '-1', label: '全部' };
}

const HASH_ROOM_ID = /^[A-Fa-f0-9]{32}$/;

export function isHashedRoomName(value: string): boolean {
  return HASH_ROOM_ID.test(value);
}

export function displayRoomName(target: Pick<ElectricityTarget, 'roomId' | 'roomName'>): string {
  if (target.roomName !== '' && !HASH_ROOM_ID.test(target.roomName)) return target.roomName;
  if (target.roomId !== '' && !HASH_ROOM_ID.test(target.roomId)) return target.roomId;
  return '所选宿舍';
}

export function roomNameFromAccount(accname: string): string {
  const dotted = /\.([^.)]+)\)/.exec(accname);
  if (dotted !== null && dotted[1] !== undefined && dotted[1].trim() !== '') {
    return dotted[1].trim();
  }
  const dashed = /-([0-9A-Za-z]+)\(/.exec(accname);
  if (dashed !== null && dashed[1] !== undefined && dashed[1].trim() !== '') {
    return dashed[1].trim();
  }
  return '';
}
