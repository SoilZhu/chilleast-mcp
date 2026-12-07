/**
 * 阳光服务（sun.hunau.edu.cn）的纯数据模型与分类/单位匹配辅助（无网络请求）。
 */

export interface SunshineIdentity {
  cardCode: string;
  name: string;
  phone: string;
  email: string;
}

export interface SunshineDepartment {
  code: string;
  name: string;
}

export interface SunshineFormData {
  identity: SunshineIdentity;
  departments: SunshineDepartment[];
}

export const SUNSHINE_TYPE_NAMES: Readonly<Record<string, string>> = {
  '1': '投诉',
  '2': '咨询',
  '3': '建议',
  '4': '表扬',
};

export function normalizeSunshineType(input: string): '1' | '2' | '3' | '4' {
  const text = input.trim();
  if (text === '1' || text.includes('投诉')) return '1';
  if (text === '3' || text.includes('建议')) return '3';
  if (text === '4' || text.includes('表扬')) return '4';
  return '2';
}

export function findSunshineDepartment(
  departments: readonly SunshineDepartment[],
  input: string,
): SunshineDepartment | null {
  const text = input.trim();
  if (text === '') return null;
  const exact = departments.find(
    (department) => department.name === text || department.code === text,
  );
  if (exact !== undefined) return exact;
  const fuzzy = departments.find(
    (department) => department.name.includes(text) || text.includes(department.name),
  );
  return fuzzy ?? null;
}

export function defaultSunshineFinishTime(now: Date = new Date()): string {
  const china = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000);
  const month = (china.getUTCMonth() + 1).toString().padStart(2, '0');
  const day = china.getUTCDate().toString().padStart(2, '0');
  return `${china.getUTCFullYear()}-${month}-${day}`;
}
