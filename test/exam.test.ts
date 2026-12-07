import { describe, expect, it } from 'vitest';
import { isCurrentSemester } from '../src/domain/academic';
import { createExamTools } from '../src/tools/exam';

describe('isCurrentSemester（移植 SemesterUtils 的无课表分支）', () => {
  const autumnRef = Date.UTC(2026, 9, 14, 4, 0, 0);

  it('秋季学期：当年 8/1 ~ 次年 2/15', () => {
    expect(isCurrentSemester(Date.UTC(2026, 8, 1, 0, 0, 0), autumnRef)).toBe(true);
    expect(isCurrentSemester(Date.UTC(2026, 11, 31, 0, 0, 0), autumnRef)).toBe(true);
    expect(isCurrentSemester(Date.UTC(2027, 1, 15, 15, 59, 59), autumnRef)).toBe(true);
    expect(isCurrentSemester(Date.UTC(2026, 6, 1, 0, 0, 0), autumnRef)).toBe(false);
  });

  it('春季学期：当年 2/16 ~ 当年 7/31', () => {
    const springRef = Date.UTC(2026, 3, 1, 0, 0, 0);
    expect(isCurrentSemester(Date.UTC(2026, 1, 16, 0, 0, 0), springRef)).toBe(true);
    expect(isCurrentSemester(Date.UTC(2026, 6, 31, 15, 59, 59), springRef)).toBe(true);
    expect(isCurrentSemester(Date.UTC(2026, 7, 1, 0, 0, 0), springRef)).toBe(false);
  });

  it('1 月与 2 月上旬属于上一个秋季学期', () => {
    const janRef = Date.UTC(2027, 0, 5, 0, 0, 0);
    expect(isCurrentSemester(Date.UTC(2027, 0, 20, 0, 0, 0), janRef)).toBe(true);
    expect(isCurrentSemester(Date.UTC(2026, 11, 20, 0, 0, 0), janRef)).toBe(true);
    expect(isCurrentSemester(Date.UTC(2026, 9, 1, 0, 0, 0), janRef)).toBe(true);
    expect(isCurrentSemester(Date.UTC(2027, 2, 1, 0, 0, 0), janRef)).toBe(false);
  });
});

describe('createExamTools', () => {
  it('注册 query_exams 与别名 query_exam_schedule', () => {
    const tools = createExamTools();
    expect(tools.map((tool) => tool.name)).toEqual(['query_exams', 'query_exam_schedule']);
  });

  it('别名与主工具共用同一个实现函数，schema 完全一致', () => {
    const [primary, alias] = createExamTools();
    expect(alias?.handler).toBe(primary?.handler);
    expect(alias?.inputSchema).toEqual(primary?.inputSchema);
    expect(alias?.description).toBe(primary?.description);
  });

  it('schema 与 Dart 一致：currentSemesterOnly / keyword / forceRefresh', () => {
    const [tool] = createExamTools();
    const schema = tool?.inputSchema as {
      type: string;
      additionalProperties: boolean;
      properties: Record<string, { type: string; default?: unknown }>;
    };
    expect(schema.type).toBe('object');
    expect(schema.additionalProperties).toBe(false);
    expect(Object.keys(schema.properties).sort()).toEqual([
      'currentSemesterOnly',
      'forceRefresh',
      'keyword',
    ]);
    expect(schema.properties['currentSemesterOnly']?.type).toBe('boolean');
    expect(schema.properties['currentSemesterOnly']?.default).toBe(true);
  });
});
