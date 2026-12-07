/**
 * 报修平台（bxpt）的纯数据模型与时间/分类辅助（无网络请求）。
 */

const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface RepairCatalog {
  id: string;
  title: string;
  subtitle: string;
  department: string;
  processId: string;
}

export const REPAIR_CATALOGS: readonly RepairCatalog[] = [
  {
    id: '5bbbaf0a-b7b7-11eb-b305-4bcc6b2984af',
    title: '后勤报修',
    subtitle: '宿舍、公共设施与生活服务',
    department: '后勤保障中心',
    processId: '4e2cc26d-08b4-4cab-a3a7-fba23a23e11d',
  },
  {
    id: 'b4435ca0-99f6-11ec-bf7a-177427586306',
    title: '校园网络报修',
    subtitle: '无线网络、网线与校园网故障',
    department: '信息与网络中心',
    processId: 'd86a31ef-6e54-4da5-8c8f-a881986ec422',
  },
  {
    id: 'f11e3e78-9ace-11ec-9f07-f7b2f4ca88d7',
    title: '一校通报修',
    subtitle: '一卡通、数字校园与信息化设备',
    department: '信息与网络中心',
    processId: 'aa21a42a-a2f7-48a7-aae6-fc374e4ebc44',
  },
  {
    id: 'ffa62964-9539-11ec-a409-0f7763ad71f7',
    title: '业务系统报修',
    subtitle: '教务、门户及其他业务系统',
    department: '信息与网络中心',
    processId: 'f83a50f6-95f9-41d9-bf27-851f340035a4',
  },
];

function pad2(value: number): string {
  return value.toString().padStart(2, '0');
}

export function formatChinaDate(epochMs: number): string {
  const date = new Date(epochMs + CHINA_OFFSET_MS);
  return `${date.getUTCFullYear()}/${pad2(date.getUTCMonth() + 1)}/${pad2(date.getUTCDate())}`;
}

export function formatChinaIso(epochMs: number): string {
  const date = new Date(epochMs + CHINA_OFFSET_MS);
  return (
    `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())}+08:00`
  );
}

export interface RepairAction {
  id: string;
  name: string;
  displayName: string;
  possessorNode: string;
}

export interface RepairAttachment {
  id: string;
  fileName: string;
  downloadUrl: string;
  thumbnailUrl: string | null;
  createTimeMs: number | null;
}

export interface RepairActivityLog {
  id: string;
  description: string;
  userName: string;
  timeMs: number | null;
}

export interface RepairOrder {
  id: string;
  code: string;
  title: string;
  description: string;
  catalog: string;
  status: string;
  statusId: string;
  createdAtMs: number | null;
  closedAtMs: number | null;
  department: string;
  applicant: string;
  applicantDepartment: string;
  phone: string;
  handler: string;
  handlerDepartment: string;
  handleResult: string;
  userResponse: string;
  score: number | null;
  supplement: string;
  priority: string;
  currentNode: string;
  logs: RepairActivityLog[];
  attachments: RepairAttachment[];
  actions: RepairAction[];
  raw: Record<string, unknown>;
}

function isCancelAction(action: RepairAction): boolean {
  return action.displayName.includes('取消') || action.name.includes('取消');
}

export function canCancelRepairOrder(order: RepairOrder): boolean {
  return order.actions.some(isCancelAction);
}

export function resolveRepairCatalog(input: string): RepairCatalog {
  const text = input.trim();
  const exact = REPAIR_CATALOGS.find(
    (catalog) =>
      catalog.title === text || text.includes(catalog.title) || catalog.title.includes(text),
  );
  if (exact !== undefined) return exact;

  if (text.includes('网') || text.toLowerCase().includes('wifi')) {
    return REPAIR_CATALOGS[1];
  }
  if (text.includes('卡') || text.includes('一校通')) {
    return REPAIR_CATALOGS[2];
  }
  if (text.includes('系统') || text.includes('软件')) {
    return REPAIR_CATALOGS[3];
  }
  return REPAIR_CATALOGS[0];
}
