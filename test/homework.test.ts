import { describe, expect, it } from 'vitest';
import {
  filterHomework,
  homeworkToJson,
  parseHomeworkFilter,
  sortHomework,
  type HomeworkEntry,
} from '../src/domain/homework-model';
import { formatBeijing, parseBeijingDateTime } from '../src/domain/time';
import { createHomeworkTools } from '../src/tools/homework';

function entry(overrides: Partial<HomeworkEntry> = {}): HomeworkEntry {
  return {
    id: 'hw-1',
    title: '作业一',
    courseName: '《高等数学》',
    status: 'pending',
    endTimeMs: null,
    rawTimeStr: '',
    dataUrl: '',
    ...overrides,
  };
}

describe('parseHomeworkFilter', () => {
  it('缺省值是 pending（对齐 Dart 的 ?? "pending"）', () => {
    expect(parseHomeworkFilter({}).status).toBe('pending');
    expect(parseHomeworkFilter({ status: '  ' }).status).toBe('pending');
  });

  it('合法值原样使用', () => {
    expect(parseHomeworkFilter({ status: 'completed' }).status).toBe('completed');
    expect(parseHomeworkFilter({ status: 'all' }).status).toBe('all');
  });

  it('非法值退化成 all（Dart 里非三个已知值即不过滤）', () => {
    expect(parseHomeworkFilter({ status: 'foo' }).status).toBe('all');
    expect(parseHomeworkFilter({ status: 42 }).status).toBe('pending');
  });

  it('courseName / keyword 去空白', () => {
    const filter = parseHomeworkFilter({ courseName: ' 数学 ', keyword: ' 作业 ' });
    expect(filter.courseName).toBe('数学');
    expect(filter.keyword).toBe('作业');
  });
});

describe('filterHomework / sortHomework', () => {
  const entries = [
    entry({ id: 'a', title: '高数作业', courseName: '《高等数学》', status: 'pending', endTimeMs: 300 }),
    entry({ id: 'b', title: '英语作文', courseName: '《大学英语》', status: 'completed', endTimeMs: 100 }),
    entry({ id: 'c', title: '物理实验', courseName: '《大学物理》', status: 'pending', endTimeMs: null }),
  ];

  it('按状态过滤', () => {
    expect(filterHomework(entries, { status: 'pending', courseName: '', keyword: '' }).map((e) => e.id)).toEqual(['a', 'c']);
    expect(filterHomework(entries, { status: 'all', courseName: '', keyword: '' })).toHaveLength(3);
  });

  it('课程名大小写不敏感的子串匹配', () => {
    expect(
      filterHomework(entries, { status: 'all', courseName: '高等', keyword: '' }).map((e) => e.id),
    ).toEqual(['a']);
  });

  it('关键词命中标题或课程名', () => {
    expect(
      filterHomework(entries, { status: 'all', courseName: '', keyword: '作文' }).map((e) => e.id),
    ).toEqual(['b']);
    expect(
      filterHomework(entries, { status: 'all', courseName: '', keyword: '物理' }).map((e) => e.id),
    ).toEqual(['c']);
  });

  it('按截止时间升序，无截止时间的排最后', () => {
    expect(sortHomework(entries).map((e) => e.id)).toEqual(['b', 'a', 'c']);
  });

  it('排序不修改入参数组', () => {
    const original = [...entries];
    sortHomework(entries);
    expect(entries).toEqual(original);
  });
});

describe('homeworkToJson', () => {
  it('课程名为空时显示「自定义作业」，并给出中英文状态', () => {
    const json = homeworkToJson(entry({ courseName: '', status: 'archived' }));
    expect(json['courseName']).toBe('自定义作业');
    expect(json['status']).toBe('已存档/已截止');
    expect(json['statusCode']).toBe('archived');
    expect(json['isManual']).toBe(false);
    expect(json['source']).toBe('chaoxing');
    expect(json['endTime']).toBeNull();
    expect(json['endTimeLocal']).toBeNull();
  });

  it('截止时间同时给出 ISO(UTC) 与北京时间', () => {
    const endTimeMs = Date.UTC(2026, 9, 14, 4, 0, 0);
    const json = homeworkToJson(entry({ endTimeMs }));
    expect(json['endTime']).toBe('2026-10-14T04:00:00.000Z');
    expect(json['endTimeLocal']).toBe('2026-10-14 12:00:00');
  });
});

describe('北京时间工具', () => {
  it('无时区的墙上时间按北京时间解析', () => {
    expect(parseBeijingDateTime('2026-05-10 17:00:00')).toBe(Date.UTC(2026, 4, 10, 9, 0, 0));
    expect(parseBeijingDateTime('2026-05-10 17:00')).toBe(Date.UTC(2026, 4, 10, 9, 0, 0));
    expect(parseBeijingDateTime('2026-05-10T17:00:00.000')).toBe(Date.UTC(2026, 4, 10, 9, 0, 0));
  });

  it('带时区的 ISO8601 按显式偏移解析', () => {
    expect(parseBeijingDateTime('2026-05-10T09:00:00.000Z')).toBe(Date.UTC(2026, 4, 10, 9, 0, 0));
    expect(parseBeijingDateTime('2026-05-10T17:00:00+08:00')).toBe(Date.UTC(2026, 4, 10, 9, 0, 0));
  });

  it('非法日期返回 null，而不是静默进位', () => {
    expect(parseBeijingDateTime('2026-13-01 10:00')).toBeNull();
    expect(parseBeijingDateTime('2026-02-30 10:00')).toBeNull();
    expect(parseBeijingDateTime('2026-05-10 25:00')).toBeNull();
    expect(parseBeijingDateTime('明天')).toBeNull();
  });

  it('格式化输出北京时间（含/不含秒）', () => {
    const epochMs = Date.UTC(2026, 9, 14, 4, 5, 6);
    expect(formatBeijing(epochMs)).toBe('2026-10-14 12:05');
    expect(formatBeijing(epochMs, true)).toBe('2026-10-14 12:05:06');
  });
});

describe('createHomeworkTools', () => {
  it('工具名必须是 query_homework', () => {
    expect(createHomeworkTools().map((tool) => tool.name)).toEqual(['query_homework']);
  });

  it('schema 与 Dart 一致：status / courseName / keyword / forceRefresh', () => {
    const [tool] = createHomeworkTools();
    const schema = tool?.inputSchema as {
      type: string;
      additionalProperties: boolean;
      properties: Record<string, { type: string; enum?: string[]; default?: unknown }>;
    };
    expect(schema.type).toBe('object');
    expect(schema.additionalProperties).toBe(false);
    expect(Object.keys(schema.properties).sort()).toEqual([
      'courseName',
      'forceRefresh',
      'keyword',
      'status',
    ]);
    expect(schema.properties['status']?.enum).toEqual(['all', 'pending', 'completed', 'archived']);
    expect(schema.properties['status']?.default).toBe('pending');
    expect(tool?.description.trim().length).toBeGreaterThan(10);
  });
});
