import { describe, expect, it } from 'vitest';
import {
  withManualHomework,
  withTimetableRules,
  readManualHomework,
  readTimetableRules,
  type BackupDocument,
} from '../src/domain/backup';

describe('备份文档的字段保全（最重要的一条约束）', () => {
  const backup: BackupDocument = {
    format: 'chilleast-backup',
    version: 1,
    appVersion: '1.0.11+12',
    settings: { languageCode: 'zh', courseReminderMinutes: 15, ai: { model: 'x' } },
    localData: {
      timetableIcs: 'BEGIN:VCALENDAR',
      courses: { a: 1 },
      timetableRules: [{ id: 'old' }],
      homeworkList: [{ id: 'h1', title: 'A', isManual: true }],
    },
  };

  it('写规则时不动 settings 与其它 localData 字段', () => {
    const next = withTimetableRules(backup, [{ id: 'new' }]);
    expect(next.settings).toEqual(backup.settings);
    expect(next.localData?.['timetableIcs']).toBe('BEGIN:VCALENDAR');
    expect(next.localData?.['courses']).toEqual({ a: 1 });
    expect(next.localData?.['homeworkList']).toEqual(backup.localData?.['homeworkList']);
    expect(next.localData?.['timetableRules']).toEqual([{ id: 'new' }]);
    expect(backup.localData?.['timetableRules']).toEqual([{ id: 'old' }]);
  });

  it('写作业时不动 settings 与规则', () => {
    const next = withManualHomework(backup, [{ id: 'h2', title: 'B', isManual: true }]);
    expect(next.settings).toEqual(backup.settings);
    expect(next.localData?.['timetableRules']).toEqual([{ id: 'old' }]);
    expect(next.localData?.['homeworkList']).toEqual([{ id: 'h2', title: 'B', isManual: true }]);
  });

  it('读时过滤掉 isManual != true 的项（爬取的作业不进备份）', () => {
    const mixed = withManualHomework(backup, [
      { id: 'm1', isManual: true },
      { id: 's1', isManual: false },
    ]);
    expect(readManualHomework(mixed).map((item) => item['id'])).toEqual(['m1']);
  });

  it('字段缺失时读成空数组而不是抛错', () => {
    expect(readTimetableRules({})).toEqual([]);
    expect(readTimetableRules({ localData: { timetableRules: 'not-an-array' } })).toEqual([]);
    expect(readManualHomework({})).toEqual([]);
  });
});
