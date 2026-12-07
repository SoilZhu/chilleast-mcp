/**
 * 图书馆预约与馆藏检索的纯数据模型与格式化辅助（无网络请求）。
 */

export interface SeatReserve {
  id: number;
  roomId: number;
  deptId: number;
  seatNum: string;
  /** 起止时间：epoch 毫秒 */
  startTime: number;
  endTime: number;
  expireTime: number | null;
  insertTime: number | null;
  status: number;
  firstLevelName: string;
  secondLevelName: string;
  thirdLevelName: string;
  today: string;
  duration: string;
  uname: string;
  uid: number | null;
}

/** 阅览室的完整名称：`图书馆 · 2楼 · 301`（与 Dart `fullRoomName` 一致）。 */
export function fullRoomName(parts: {
  firstLevelName?: string;
  secondLevelName?: string;
  thirdLevelName?: string;
}): string {
  return [
    parts.firstLevelName ?? '',
    parts.secondLevelName ?? '',
    parts.thirdLevelName ?? '',
  ]
    .filter((part) => part !== '')
    .join(' · ');
}

/** 座位预约状态码 → 中文标签（对齐 Dart `ReserveStatus`）。 */
export function reserveStatusLabel(status: number): string {
  switch (status) {
    case 0:
      return '待签到';
    case 1:
      return '使用中';
    case 3:
      return '暂离中';
    case 5:
      return '可签到';
    case 7:
      return '已结束';
    default:
      return '未知';
  }
}

export const DEFAULT_MAX_PAGES = 1;
export const MAX_PAGE_LIMIT = 3;
export const SEARCH_TYPES = ['title', 'author', 'subject', 'Identifier'] as const;

export interface LibraryBook {
  detailParam: string;
  mainKey: string;
  title: string;
  author: string;
  callNumber: string;
  isbn: string;
  publisher: string;
  publishYear: string;
  rawInfo: string;
}

export interface LibraryBookHolding {
  barcode: string;
  volume: string;
  accessionNo: string;
  copyType: string;
  status: string;
  price: string;
  holdingUnit: string;
  location: string;
  notes: string;
}

export interface LibraryBookDetail {
  title: string;
  author: string;
  callNumber: string;
  subject: string;
  isbn: string;
  price: string;
  publishInfo: string;
  physicalDesc: string;
  series: string;
  summary: string;
  additionalInfo: string[];
  catalogItems: Array<{ label: string; value: string }>;
  holdings: LibraryBookHolding[];
}

export interface BookSearchResult {
  books: LibraryBook[];
  totalCount: number;
  totalPages: number;
}

export function holdingIsAvailable(holding: LibraryBookHolding): boolean {
  return holding.status.includes('在库') || holding.status.includes('可借');
}

/** 目录项为空时，用已解析出的字段拼出一份（与 Dart `effectiveCatalogItems` 一致）。 */
export function effectiveCatalogItems(detail: LibraryBookDetail): Array<{
  label: string;
  value: string;
}> {
  if (detail.catalogItems.length > 0) return detail.catalogItems;
  const items: Array<{ label: string; value: string }> = [];
  const join = (parts: string[]) => parts.filter((part) => part !== '').join(' / ');
  if (detail.author !== '' || detail.title !== '') {
    items.push({ label: '题名/责任者', value: join([detail.title, detail.author]) });
  }
  if (detail.isbn !== '' || detail.price !== '') {
    items.push({ label: 'ISBN号/定价', value: join([detail.isbn, detail.price]) });
  }
  if (detail.publishInfo !== '') items.push({ label: '出版项', value: detail.publishInfo });
  if (detail.subject !== '' || detail.callNumber !== '') {
    items.push({ label: '主题词/索书号', value: join([detail.subject, detail.callNumber]) });
  }
  if (detail.physicalDesc !== '') items.push({ label: '载体形态', value: detail.physicalDesc });
  if (detail.series !== '') items.push({ label: '丛编项', value: detail.series });
  if (detail.summary !== '') items.push({ label: '文摘题要', value: detail.summary });
  return items;
}
