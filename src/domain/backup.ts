/**
 * ChillEast 备份文档的纯数据结构与 localData 字段读写（无网络请求）。
 */

export const BACKUP_FORMAT = 'chilleast-backup';
export const BACKUP_VERSION = 1;

export interface BackupDocument {
  format?: string;
  version?: number;
  exportedAt?: string;
  appVersion?: string;
  settings?: Record<string, unknown>;
  localData?: Record<string, unknown>;
  [key: string]: unknown;
}

/** 读出 `localData.timetableRules`（不是数组就返回空）。 */
export function readTimetableRules(backup: BackupDocument): unknown[] {
  const rules = backup.localData?.['timetableRules'];
  return Array.isArray(rules) ? rules : [];
}

/** 写入 `localData.timetableRules`，其余字段原样保留。 */
export function withTimetableRules(
  backup: BackupDocument,
  rules: readonly unknown[],
): BackupDocument {
  return { ...backup, localData: { ...(backup.localData ?? {}), timetableRules: [...rules] } };
}

/** 读出 `localData.homeworkList`（只含 isManual 的项）。 */
export function readManualHomework(backup: BackupDocument): Array<Record<string, unknown>> {
  const list = backup.localData?.['homeworkList'];
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is Record<string, unknown> =>
      typeof item === 'object' &&
      item !== null &&
      (item as Record<string, unknown>)['isManual'] === true,
  );
}

/**
 * 写入 `localData.homeworkList`，其余字段原样保留。
 */
export function withManualHomework<T extends object>(
  backup: BackupDocument,
  homework: readonly T[],
): BackupDocument {
  return {
    ...backup,
    localData: { ...(backup.localData ?? {}), homeworkList: homework.map((item) => ({ ...item })) },
  };
}
