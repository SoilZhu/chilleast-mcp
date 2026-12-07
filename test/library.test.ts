import { describe, expect, it } from 'vitest';
import {
  availableReserveDays,
  availableStartSlots,
  buildTimeSlots,
  dateTimeAt,
  defaultEndTime,
  defaultStartTime,
  formatDayLabel,
  formatHourMinute,
  isValidRange,
  normalizeFloor,
  todayString,
} from '../src/domain/library-time';
import { LIBRARY_TOOL_NAMES, createLibraryTools } from '../src/tools/library';

describe('图书馆时间逻辑（北京时间）', () => {
  it('半小时刻度：07:00 起、22:00 止，共 31 个', () => {
    const slots = buildTimeSlots();
    expect(slots.length).toBe(31);
    expect(slots[0]).toBe('07:00');
    expect(slots[1]).toBe('07:30');
    expect(slots[29]).toBe('21:30');
    expect(slots[30]).toBe('22:00');
  });

  it('可预约日期：北京时间 22:00 之前只有今天，之后才有明天', () => {
    expect(availableReserveDays(new Date('2026-10-14T03:00:00Z'))).toEqual(['2026-10-14']);
    expect(availableReserveDays(new Date('2026-10-14T13:59:00Z'))).toEqual(['2026-10-14']);
    expect(availableReserveDays(new Date('2026-10-14T14:00:00Z'))).toEqual([
      '2026-10-14',
      '2026-10-15',
    ]);
  });

  it('日期标签：今天 / 明天 / 星期几', () => {
    const now = new Date('2026-10-14T03:00:00Z');
    expect(formatDayLabel('2026-10-14', now)).toBe('今天 (10月14日)');
    expect(formatDayLabel('2026-10-15', now)).toBe('明天 (10月15日)');
    expect(formatDayLabel('2026-10-16', now)).toBe('周五 (10月16日)');
    expect(formatDayLabel('bad-input', now)).toBe('bad-input');
    expect(todayString(now)).toBe('2026-10-14');
  });

  it('dateTimeAt：把「日期 + 时刻」当成北京时间的墙上时钟', () => {
    expect(dateTimeAt('2026-10-14', '08:30')).toBe(Date.UTC(2026, 9, 14, 8, 30));
    expect(dateTimeAt('2026-10-14', '8:30')).toBe(Date.UTC(2026, 9, 14, 8, 30));
    expect(dateTimeAt('2026-14-14', '08:30')).toBeNull();
    expect(dateTimeAt('2026-10-14', '25:00')).toBeNull();
    expect(dateTimeAt('2026-10-14', 'nope')).toBeNull();
  });

  it('可约开始时间必须严格晚于此刻（今天）', () => {
    const now = new Date('2026-10-14T00:30:00Z');
    const slots = availableStartSlots('2026-10-14', now);
    expect(slots[0]).toBe('09:00');
    expect(slots).not.toContain('08:30');
    expect(availableStartSlots('2026-10-15', now)[0]).toBe('07:00');
  });

  it('默认开始时段：今天取最近的一个，未来日期优先 08:00', () => {
    const now = new Date('2026-10-14T00:30:00Z');
    expect(defaultStartTime('2026-10-14', now)).toBe('09:00');
    expect(defaultStartTime('2026-10-15', now)).toBe('08:00');
    expect(defaultStartTime('2026-10-14', new Date('2026-10-14T14:30:00Z'))).toBeNull();
  });

  it('默认结束时段 = 开始 + 2 小时，封顶 22:00', () => {
    expect(defaultEndTime('08:30')).toBe('10:30');
    expect(defaultEndTime('20:30')).toBe('22:00');
    expect(defaultEndTime('22:00')).toBeNull();
    expect(defaultEndTime('07:00')).toBe('09:00');
  });

  it('isValidRange：刻度/先后/是否已过 三重校验', () => {
    const now = new Date('2026-10-14T00:00:00Z');
    expect(isValidRange('2026-10-14', '08:30', '10:30', now)).toBe(true);
    expect(isValidRange('2026-10-14', '08:00', '10:00', now)).toBe(false);
    expect(isValidRange('2026-10-14', '10:30', '09:00', now)).toBe(false);
    expect(isValidRange('2026-10-14', '08:15', '10:00', now)).toBe(false);
    expect(isValidRange('2026-10-15', '07:00', '22:00', now)).toBe(true);
  });

  it('formatHourMinute 按北京时间显示', () => {
    expect(formatHourMinute(Date.UTC(2026, 9, 14, 0, 30))).toBe('08:30');
    expect(formatHourMinute(0)).toBe('');
  });

  it('楼层偏好规范化：2层 / 二楼 / 2 → 2楼', () => {
    expect(normalizeFloor('2层')).toBe('2楼');
    expect(normalizeFloor('二楼')).toBe('2楼');
    expect(normalizeFloor('2')).toBe('2楼');
    expect(normalizeFloor('4楼')).toBe('4楼');
    expect(normalizeFloor('')).toBe('');
  });
});

describe('图书馆工具定义', () => {
  const tools = createLibraryTools();

  it('导出的工具名与 ChillEast 完全一致，共 8 个', () => {
    expect(tools.map((tool) => tool.name)).toEqual([...LIBRARY_TOOL_NAMES]);
    expect(new Set(tools.map((tool) => tool.name)).size).toBe(8);
  });

  it('3 个别名与主名共用同一个 handler', () => {
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    expect(byName.get('quick_reserve')?.handler).toBe(
      byName.get('quick_reserve_library_seat')?.handler,
    );
    expect(byName.get('query_books')?.handler).toBe(byName.get('search_library_books')?.handler);
    expect(byName.get('query_book_detail')?.handler).toBe(
      byName.get('query_library_book_detail')?.handler,
    );
  });

  it('每个工具都有中文描述、object schema，且 additionalProperties=false', () => {
    for (const tool of tools) {
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.description).toMatch(/[\u4e00-\u9fa5]/);
      expect(tool.inputSchema['type']).toBe('object');
      expect(tool.inputSchema['additionalProperties']).toBe(false);
      expect(typeof tool.handler).toBe('function');
    }
  });

  it('检索工具的 keyword 必填、searchType 限定枚举、maxPages 有上限', () => {
    const search = tools.find((tool) => tool.name === 'search_library_books');
    expect(search?.inputSchema['required']).toEqual(['keyword']);
    const properties = search?.inputSchema['properties'] as Record<string, Record<string, unknown>>;
    expect(properties['searchType']['enum']).toEqual(['title', 'author', 'subject', 'Identifier']);
    expect(properties['maxPages']['maximum']).toBe(3);
    expect(properties['maxPages']['default']).toBe(1);
  });

  it('有副作用的工具必须在描述里写清楚「写操作 / 需要确认」', () => {
    const quick = tools.find((tool) => tool.name === 'quick_reserve_library_seat');
    expect(quick?.description).toContain('写操作');
    expect(quick?.description).toContain('confirmed=true');
    const reserve = tools.find((tool) => tool.name === 'reserve_library_seat');
    expect(reserve?.description).toContain('confirmed=true');
  });

  it('别名描述里说明了与主名等价', () => {
    expect(tools.find((tool) => tool.name === 'quick_reserve')?.description).toContain(
      'quick_reserve_library_seat',
    );
    expect(tools.find((tool) => tool.name === 'query_books')?.description).toContain(
      'search_library_books',
    );
    expect(tools.find((tool) => tool.name === 'query_book_detail')?.description).toContain(
      'query_library_book_detail',
    );
  });
});
