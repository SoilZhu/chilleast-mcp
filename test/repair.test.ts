import { describe, expect, it } from 'vitest';
import {
  REPAIR_CATALOGS,
  formatChinaDate,
  formatChinaIso,
  resolveRepairCatalog,
} from '../src/domain/repair';
import { createRepairTools } from '../src/tools/repair';

describe('日期与时间戳', () => {
  it('格式化输出固定在中国时区', () => {
    expect(formatChinaDate(Date.UTC(2026, 8, 22, 16, 0, 0))).toBe('2026/09/23');
    expect(formatChinaIso(Date.UTC(2026, 8, 22, 16, 30, 0))).toBe('2026-09-23T00:30:00+08:00');
  });
});

describe('分类解析', () => {
  it('resolveRepairCatalog 支持名称、关键词与兜底', () => {
    expect(resolveRepairCatalog('校园网络报修').title).toBe('校园网络报修');
    expect(resolveRepairCatalog('校园网').title).toBe('校园网络报修');
    expect(resolveRepairCatalog('wifi').title).toBe('校园网络报修');
    expect(resolveRepairCatalog('一卡通').title).toBe('一校通报修');
    expect(resolveRepairCatalog('业务系统报修').title).toBe('业务系统报修');
    expect(resolveRepairCatalog('随便什么').title).toBe('后勤报修');
  });

  it('四大分类的 id / processId 与 Dart 常量一致', () => {
    expect(REPAIR_CATALOGS.map((catalog) => catalog.title)).toEqual([
      '后勤报修',
      '校园网络报修',
      '一校通报修',
      '业务系统报修',
    ]);
    expect(REPAIR_CATALOGS[0].id).toBe('5bbbaf0a-b7b7-11eb-b305-4bcc6b2984af');
    expect(REPAIR_CATALOGS[3].processId).toBe('f83a50f6-95f9-41d9-bf27-851f340035a4');
  });
});

describe('工具定义', () => {
  const tools = createRepairTools();

  it('工具名与 ChillEast 完全一致，且包含 query_repairs 的别名', () => {
    expect(tools.map((tool) => tool.name)).toEqual([
      'query_repairs',
      'query_repair_orders',
      'query_repair_detail',
      'submit_repair_order',
      'cancel_repair_order',
    ]);
  });

  it('别名与 query_repairs 是同一个实现', () => {
    const primary = tools.find((tool) => tool.name === 'query_repairs');
    const alias = tools.find((tool) => tool.name === 'query_repair_orders');
    expect(alias?.handler).toBe(primary?.handler);
    expect(alias?.inputSchema).toBe(primary?.inputSchema);
  });

  it('schema 合法：object + additionalProperties:false + 中文描述', () => {
    for (const tool of tools) {
      const schema = tool.inputSchema as {
        type?: string;
        additionalProperties?: boolean;
        properties?: Record<string, unknown>;
      };
      expect(schema.type).toBe('object');
      expect(schema.additionalProperties).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
      expect(typeof tool.handler).toBe('function');
    }
    const submit = tools.find((tool) => tool.name === 'submit_repair_order');
    expect(Object.keys(submit?.inputSchema['properties'] as object)).toContain('imageBase64');
    expect(Object.keys(submit?.inputSchema['properties'] as object)).toContain('imageUrl');
    expect(Object.keys(submit?.inputSchema['properties'] as object)).not.toContain('image_path');
    expect(submit?.inputSchema['required']).toEqual(['catalog', 'description']);
    expect(tools.find((tool) => tool.name === 'cancel_repair_order')?.inputSchema['required']).toEqual([
      'order_id',
    ]);
  });
});
