import { describe, expect, it } from 'vitest';
import {
  displayRoomName,
  resolveTradeType,
  resolveTransactionRange,
  roomNameFromAccount,
  schoolToday,
} from '../src/domain/finserv';
import { ToolRegistry } from '../src/mcp/registry';
import { createFinServTools } from '../src/tools/finserv';

describe('schoolToday —— 必须按东八区算「今天」', () => {
  it('UTC 还是前一天时，中国已经是次日', () => {
    expect(schoolToday(Date.UTC(2026, 8, 21, 17, 0, 0))).toEqual({
      year: 2026,
      month: 9,
      day: 22,
    });
  });

  it('UTC 15:59 仍是中国的当天', () => {
    expect(schoolToday(Date.UTC(2026, 8, 21, 15, 59, 0))).toEqual({
      year: 2026,
      month: 9,
      day: 21,
    });
  });
});

describe('resolveTransactionRange', () => {
  const NOW = Date.UTC(2026, 8, 22, 2, 0, 0);

  it('不传日期默认近 7 天（含今天）', () => {
    const result = resolveTransactionRange({ now: NOW });
    expect(result).toEqual({
      ok: true,
      range: {
        beginDate: '2026-09-16',
        endDate: '2026-09-22',
        tradeType: '-1',
        tradeLabel: '全部',
      },
    });
  });

  it('中文类型名与数字取值都认', () => {
    for (const [input, value] of [
      ['消费', '1'],
      ['充值', '2'],
      ['补助', '3'],
      ['转账', '4'],
      ['全部', '-1'],
      ['1', '1'],
      ['2', '2'],
    ] as const) {
      const result = resolveTransactionRange({ now: NOW, tradeType: input });
      expect(result.ok && result.range.tradeType).toBe(value);
    }
  });

  it('未知类型回落「全部」', () => {
    expect(resolveTradeType('乱写')).toEqual({ value: '-1', label: '全部' });
  });

  it('恰好 31 天放行，32 天拒绝', () => {
    expect(resolveTransactionRange({ now: NOW, beginDate: '2026-08-22', endDate: '2026-09-22' }).ok).toBe(
      true,
    );
    const tooLong = resolveTransactionRange({
      now: NOW,
      beginDate: '2026-08-21',
      endDate: '2026-09-22',
    });
    expect(tooLong.ok).toBe(false);
    expect(tooLong.ok === false && tooLong.message).toContain('31 天');
  });

  it('截止日期不能超过今天', () => {
    const result = resolveTransactionRange({ now: NOW, endDate: '2026-09-23' });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toContain('不能超过今天');
  });

  it('截止日期不能早于起始日期', () => {
    const result = resolveTransactionRange({
      now: NOW,
      beginDate: '2026-09-20',
      endDate: '2026-09-18',
    });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toContain('不能早于');
  });

  it('格式错误与不存在的日期都被拒绝', () => {
    for (const bad of ['2026/09/01', '2026-9-1', '20260901', '2026-02-31', '昨天']) {
      const result = resolveTransactionRange({ now: NOW, beginDate: bad });
      expect(result.ok).toBe(false);
    }
  });
});

describe('房间名展示', () => {
  it('哈希房号从账户名里抠出真实房号', () => {
    expect(roomNameFromAccount('XS-JA-1-629(学生公寓空调.金岸1栋.629)')).toBe('629');
    expect(roomNameFromAccount('XS-DH-2-101(学生公寓照明)')).toBe('101');
    expect(roomNameFromAccount('没有可提取的房号')).toBe('');
  });

  it('哈希 ID 不直接展示给用户', () => {
    const hash = 'a'.repeat(32);
    expect(displayRoomName({ roomId: hash, roomName: hash })).toBe('所选宿舍');
    expect(displayRoomName({ roomId: hash, roomName: '302' })).toBe('302');
    expect(displayRoomName({ roomId: '302', roomName: '' })).toBe('302');
  });
});

describe('createFinServTools 契约', () => {
  const tools = createFinServTools();
  const byName = new Map(tools.map((tool) => [tool.name, tool]));

  it('恰好 5 个工具，工具名与 ChillEast 完全一致', () => {
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'query_bill',
      'query_campus_card_balance',
      'query_card_transactions',
      'query_electricity',
      'recharge_electricity',
    ]);
  });

  it('没有重名，描述都足够长', () => {
    expect(new Set(tools.map((tool) => tool.name)).size).toBe(tools.length);
    for (const tool of tools) expect(tool.description.trim().length).toBeGreaterThan(10);
  });

  it('每个 inputSchema 都是合法 object schema 且禁止额外参数', () => {
    for (const tool of tools) {
      expect(tool.inputSchema['type'], tool.name).toBe('object');
      expect(typeof tool.inputSchema['properties'], tool.name).toBe('object');
      expect(tool.inputSchema['additionalProperties'], tool.name).toBe(false);
    }
  });

  it('别名与主实现共用同一个 handler', () => {
    expect(byName.get('query_electricity')?.handler).toBe(
      byName.get('recharge_electricity')?.handler,
    );
    expect(byName.get('query_bill')?.handler).toBe(
      byName.get('query_card_transactions')?.handler,
    );
  });

  it('别名与主实现的入参 schema 完全一致', () => {
    expect(byName.get('query_electricity')?.inputSchema).toEqual(
      byName.get('recharge_electricity')?.inputSchema,
    );
    expect(byName.get('query_bill')?.inputSchema).toEqual(
      byName.get('query_card_transactions')?.inputSchema,
    );
  });

  it('电费工具声明了 query_balance / recharge 等 action', () => {
    const schema = byName.get('recharge_electricity')?.inputSchema as {
      properties?: Record<string, { enum?: unknown }>;
    };
    expect(schema.properties?.['action']?.enum).toEqual([
      'query_balance',
      'recharge',
      'get_areas',
      'get_buildings',
      'get_rooms',
    ]);
  });

  it('recharge_electricity 的描述明确写了会产生真实订单与两阶段确认', () => {
    const description = byName.get('recharge_electricity')?.description ?? '';
    expect(description).toContain('真实订单');
    expect(description).toContain('扣款');
    expect(description).toContain('两阶段确认');
  });

  it('电费工具声明了 confirmationToken 字段用于二次确认', () => {
    const schema = byName.get('recharge_electricity')?.inputSchema as {
      properties?: Record<string, unknown>;
    };
    expect(schema.properties?.['confirmationToken']).toBeDefined();
  });

  it('流水工具的 tradeType 枚举与 Dart 的 select 一致', () => {
    const schema = byName.get('query_card_transactions')?.inputSchema as {
      properties?: Record<string, { enum?: unknown }>;
    };
    expect(schema.properties?.['tradeType']?.enum).toEqual([
      '全部',
      '消费',
      '充值',
      '补助',
      '转账',
    ]);
  });

  it('5 个工具都能无冲突地注册进 ToolRegistry', () => {
    const registry = new ToolRegistry();
    for (const tool of tools) expect(() => registry.register(tool)).not.toThrow();
    expect(registry.size).toBe(5);
    for (const name of [
      'query_campus_card_balance',
      'recharge_electricity',
      'query_electricity',
      'query_card_transactions',
      'query_bill',
    ]) {
      expect(registry.get(name), name).toBeDefined();
    }
  });
});
