import { describe, expect, it } from 'vitest';
import {
  SUNSHINE_TYPE_NAMES,
  defaultSunshineFinishTime,
  findSunshineDepartment,
  normalizeSunshineType,
} from '../src/domain/sunshine';
import { createSunshineTools } from '../src/tools/sunshine';

describe('类别归一', () => {
  it('数字与汉字都能认，认不出按咨询', () => {
    expect(normalizeSunshineType('1')).toBe('1');
    expect(normalizeSunshineType('投诉')).toBe('1');
    expect(normalizeSunshineType('3')).toBe('3');
    expect(normalizeSunshineType('建议')).toBe('3');
    expect(normalizeSunshineType('4')).toBe('4');
    expect(normalizeSunshineType('表扬')).toBe('4');
    expect(normalizeSunshineType('2')).toBe('2');
    expect(normalizeSunshineType('咨询')).toBe('2');
    expect(normalizeSunshineType('')).toBe('2');
    expect(normalizeSunshineType('不知道')).toBe('2');
  });

  it('typeNames 与 Dart 一致', () => {
    expect(SUNSHINE_TYPE_NAMES).toEqual({ '1': '投诉', '2': '咨询', '3': '建议', '4': '表扬' });
  });
});

describe('受理单位匹配', () => {
  const departments = [
    { code: '01', name: '后勤保卫部' },
    { code: '02', name: '教务处' },
    { code: '03', name: '图书馆' },
  ];

  it('先精确匹配名称或 code', () => {
    expect(findSunshineDepartment(departments, '教务处')?.code).toBe('02');
    expect(findSunshineDepartment(departments, '03')?.name).toBe('图书馆');
  });

  it('再按包含关系匹配（双向）', () => {
    expect(findSunshineDepartment(departments, '后勤')?.name).toBe('后勤保卫部');
    expect(findSunshineDepartment(departments, '后勤保卫部（保卫处）')?.name).toBe('后勤保卫部');
  });

  it('匹配不到或空输入返回 null', () => {
    expect(findSunshineDepartment(departments, '校医院')).toBeNull();
    expect(findSunshineDepartment(departments, '   ')).toBeNull();
  });
});

describe('默认期望解决时间', () => {
  it('默认 7 天后，按中国时区的日期', () => {
    expect(defaultSunshineFinishTime(new Date('2026-09-23T00:00:00Z'))).toBe('2026-09-30');
    expect(defaultSunshineFinishTime(new Date('2026-09-22T16:30:00Z'))).toBe('2026-09-30');
    expect(defaultSunshineFinishTime(new Date('2026-12-28T02:00:00Z'))).toBe('2027-01-04');
  });
});

describe('工具定义', () => {
  const tools = createSunshineTools();

  it('工具名与 ChillEast 完全一致', () => {
    expect(tools.map((tool) => tool.name)).toEqual([
      'query_sunshine_departments',
      'submit_sunshine_letter',
    ]);
  });

  it('schema 合法：object + additionalProperties:false', () => {
    for (const tool of tools) {
      const schema = tool.inputSchema as {
        type?: string;
        additionalProperties?: boolean;
      };
      expect(schema.type).toBe('object');
      expect(schema.additionalProperties).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
      expect(typeof tool.handler).toBe('function');
    }
    const submit = tools.find((tool) => tool.name === 'submit_sunshine_letter');
    expect(submit?.inputSchema['required']).toEqual(['department', 'title', 'content']);
    expect(Object.keys(submit?.inputSchema['properties'] as object)).toContain('finishTime');
  });
});
