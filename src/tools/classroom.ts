/**
 * 空教室查询 —— 迁移至 api.chilleast.soilzhu.su/api/academic/classrooms。
 * 对齐 ChillEast `ClassroomService`。
 */

import { textResult } from '../mcp/protocol';
import type { ToolContext, ToolDefinition } from '../mcp/registry';
import { callRelayApi } from '../api/client';

export function createClassroomTool(): ToolDefinition {
  return {
    name: 'query_empty_classrooms',
    description:
      '查询湖南农业大学空闲教室。不传 date / nodeId 时返回可选的日期范围、节次（nodes）、校区（campuses）、教学楼（buildings）与教室类型（roomTypes）列表；' +
      '带上 date 与 nodeId（以及可选的 buildingId / roomTypeCode）则返回该条件下的空闲教室。',
    inputSchema: {
      type: 'object',
      properties: {
        date: {
          type: 'string',
          description: '查询日期，格式 yyyy-MM-dd（例如 2026-09-22），范围见 dateRange。',
        },
        nodeId: {
          type: 'string',
          description: '节次 ID，取值来自不带参数调用返回的 nodes 列表（例如 0102）。',
        },
        buildingId: {
          type: 'string',
          description: '可选，教学楼 ID，取值来自 buildings 列表。',
        },
        roomTypeCode: {
          type: 'string',
          description: '可选，教室类型代码，取值来自 roomTypes 列表。',
        },
        campusId: {
          type: 'string',
          description: '可选，获取可选教学楼列表时按校区 ID 过滤（不传 date/nodeId 时生效）。',
        },
      },
      additionalProperties: false,
    },
    async handler(args, toolContext: ToolContext) {
      const date = typeof args['date'] === 'string' ? args['date'].trim() : '';
      const nodeId = typeof args['nodeId'] === 'string' ? args['nodeId'].trim() : '';
      const buildingId = typeof args['buildingId'] === 'string' ? args['buildingId'].trim() : '';
      const roomTypeCode = typeof args['roomTypeCode'] === 'string' ? args['roomTypeCode'].trim() : '';
      const campusId = typeof args['campusId'] === 'string' ? args['campusId'].trim() : '';

      if (date === '' || nodeId === '') {
        const optQuery = campusId ? `?campusId=${encodeURIComponent(campusId)}` : '';
        const options = await callRelayApi<any>(toolContext, `/api/academic/classrooms${optQuery}`);
        return textResult(
          '请从下列取值中挑选 date / nodeId（以及可选 buildingId / roomTypeCode）后再次调用：\n' +
            JSON.stringify(options, null, 2),
          options,
        );
      }

      const params: Record<string, string> = { date, nodeId };
      if (buildingId !== '') params.buildingId = buildingId;
      if (roomTypeCode !== '') params.roomTypeCode = roomTypeCode;
      const query = new URLSearchParams(params).toString();
      const res = await callRelayApi<any>(toolContext, `/api/academic/classrooms?${query}`);
      const rows = Array.isArray(res?.classrooms)
        ? res.classrooms
        : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : [];

      if (rows.length === 0) {
        return textResult('该条件下没有空闲教室。');
      }
      return textResult(
        `共 ${rows.length} 条空闲教室记录：\n` + JSON.stringify(rows, null, 2),
        { count: rows.length, rows },
      );
    },
  };
}
