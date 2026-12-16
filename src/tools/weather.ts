import { getApiBaseUrl } from '../api/client';
import type { ToolContext, ToolDefinition } from '../mcp/registry';
import { errorResult, textResult } from '../mcp/protocol';

function stringArg(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value.trim() : '';
}

export function createWeatherTool(): ToolDefinition {
  return {
    name: 'query_weather',
    description:
      '查询官方天气数据（中国天气网/CMA）。支持按行政区划代码或省/市/区名称查询，返回当前天气、未来多日预报、气象预警和更新时间。天气数据为公开数据，不需要校园账号；默认查询长沙市芙蓉区。',
    inputSchema: {
      type: 'object',
      properties: {
        adcode: {
          type: 'string',
          description:
            '行政区划代码，例如岳麓区 430104、芙蓉区 430102。优先使用 adcode，可精确到区。',
        },
        city: {
          type: 'string',
          description: '城市名称，例如“长沙”。未传 adcode 时使用。',
        },
        district: {
          type: 'string',
          description: '区县名称，例如“岳麓区”。未传 adcode 时使用。',
        },
        days: {
          type: 'integer',
          description: '预报天数，1-7，默认 3。',
          minimum: 1,
          maximum: 7,
          default: 3,
        },
      },
      additionalProperties: false,
    },
    async handler(args, toolContext: ToolContext) {
      const adcode = stringArg(args, 'adcode');
      const city = stringArg(args, 'city');
      const district = stringArg(args, 'district');
      const rawDays = Number(args['days']);
      const days =
        Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 7
          ? Math.trunc(rawDays)
          : 3;

      const url = new URL('/api/weather', getApiBaseUrl(toolContext.env));
      if (adcode) url.searchParams.set('adcode', adcode);
      if (city) url.searchParams.set('city', city);
      if (district) url.searchParams.set('district', district);
      url.searchParams.set('days', String(days));

      try {
        const response = await fetch(url, {
          headers: { Accept: 'application/json' },
        });
        const body = (await response.json().catch(() => null)) as
          | { ok?: boolean; data?: unknown; error?: { message?: string } }
          | null;
        if (!response.ok || body?.ok !== true || !body.data) {
          return errorResult(
            body?.error?.message ??
              `天气服务请求失败（HTTP ${response.status}）`,
          );
        }
        return textResult(JSON.stringify(body.data, null, 2), body.data);
      } catch (error) {
        return errorResult(
          `天气服务请求失败：${error instanceof Error ? error.message : String(error)}`,
        );
      }
    },
  };
}
