import { fetchMock } from 'cloudflare:test';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { callRelayApi, clearRelayTokenCache, verifyRelayLogin } from '../src/api/client';
import type { Env } from '../src/env';

const BASE = 'https://api.chilleast.soilzhu.su';
const TEST_ENV: Env = {};
const TEST_CREDS = { oaId: '20239999', oaKey: 'secret-pass' };

beforeAll(() => {
  fetchMock.activate();
  fetchMock.disableNetConnect();
});

afterEach(() => {
  clearRelayTokenCache();
  fetchMock.assertNoPendingInterceptors();
});

describe('Relay API 客户端 (api.chilleast.soilzhu.su)', () => {
  it('verifyRelayLogin 从 X-Client-Session 响应头读取会话令牌', async () => {
    fetchMock
      .get(BASE)
      .intercept({ path: '/api/auth/login', method: 'POST' })
      .reply(
        200,
        JSON.stringify({ ok: true, data: { student: { username: '20239999', realName: '测试' } } }),
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Client-Session': 'sealed-session-v1',
          },
        },
      );

    const result = await verifyRelayLogin(TEST_ENV, TEST_CREDS);
    expect(result.token).toBe('sealed-session-v1');
    expect(result.student).toEqual({ username: '20239999', realName: '测试' });
  });

  it('callRelayApi 自动刷新 X-Client-Session 并在 401 时重登重试一次', async () => {
    // 1. 初次登录
    fetchMock
      .get(BASE)
      .intercept({ path: '/api/auth/login', method: 'POST' })
      .reply(200, JSON.stringify({ ok: true, data: { student: { username: '20239999' } } }), {
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Session': 'token-1',
        },
      });

    // 2. 第一次业务调用，服务端返回更新后的 X-Client-Session: token-2
    fetchMock
      .get(BASE)
      .intercept({
        path: '/api/campus/card',
        method: 'GET',
        headers: { 'X-Client-Session': 'token-1' },
      })
      .reply(200, JSON.stringify({ ok: true, data: { balance: 42.5 } }), {
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Session': 'token-2',
        },
      });

    const first = await callRelayApi<{ balance: number }>(TEST_ENV, TEST_CREDS, '/api/campus/card');
    expect(first.balance).toBe(42.5);

    // 3. 第二次业务调用携带 token-2，假设返回 401
    fetchMock
      .get(BASE)
      .intercept({
        path: '/api/academic/exams',
        method: 'GET',
        headers: { 'X-Client-Session': 'token-2' },
      })
      .reply(401, JSON.stringify({ ok: false, error: { code: 'unauthorized', message: '会话过期' } }), {
        headers: { 'Content-Type': 'application/json' },
      });

    // 4. 自动重登拿到 token-3
    fetchMock
      .get(BASE)
      .intercept({ path: '/api/auth/login', method: 'POST' })
      .reply(200, JSON.stringify({ ok: true, data: { student: { username: '20239999' } } }), {
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Session': 'token-3',
        },
      });

    // 5. 使用 token-3 重试成功
    fetchMock
      .get(BASE)
      .intercept({
        path: '/api/academic/exams',
        method: 'GET',
        headers: { 'X-Client-Session': 'token-3' },
      })
      .reply(200, JSON.stringify({ ok: true, data: [{ courseName: '高数' }] }), {
        headers: { 'Content-Type': 'application/json' },
      });

    const exams = await callRelayApi<Array<{ courseName: string }>>(
      TEST_ENV,
      TEST_CREDS,
      '/api/academic/exams',
    );
    expect(exams).toEqual([{ courseName: '高数' }]);
  });
});
