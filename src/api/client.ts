/**
 * ChillEast Relay API (api.chilleast.soilzhu.su) 客户端。
 *
 * 所有 MCP 工具统一通过本客户端调用已部署的零状态中转服务，不再在 MCP 服务端
 * 直连湖南农业大学各内网/CAS 系统。
 */

import type { Env } from '../env';
import type { ToolContext } from '../mcp/registry';

export interface Credentials {
  oaId: string;
  oaKey: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(message: string, status = 500, code = 'error') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export const DEFAULT_API_BASE_URL = 'https://api.chilleast.soilzhu.su';

export function getApiBaseUrl(env?: Env): string {
  const url = env?.API_BASE_URL ?? DEFAULT_API_BASE_URL;
  return url.replace(/\/+$/, '');
}

const tokenCache = new Map<string, { token: string; exp: number }>();

function getTokenCacheKey(env: Env, credentials: Credentials): string {
  return `${getApiBaseUrl(env)}:${credentials.oaId.trim()}:${credentials.oaKey}`;
}

export function clearRelayTokenCache(env?: Env, credentials?: Credentials): void {
  if (env && credentials) {
    tokenCache.delete(getTokenCacheKey(env, credentials));
  } else {
    tokenCache.clear();
  }
}

export async function verifyRelayLogin(
  env: Env,
  credentials: Credentials,
): Promise<{ student?: unknown; token: string }> {
  const baseUrl = getApiBaseUrl(env);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        oaId: credentials.oaId.trim(),
        oaKey: credentials.oaKey,
      }),
    });
  } catch (err) {
    throw new ApiError(
      `请求 ${baseUrl} 失败: ${err instanceof Error ? err.message : String(err)}`,
      0,
      'network_error',
    );
  }

  const body = (await res.json().catch(() => null)) as any;
  const headerToken = res.headers.get('x-client-session')?.trim();
  const token = headerToken || (typeof body?.data?.token === 'string' ? body.data.token.trim() : '');
  if (!res.ok || body?.ok === false || !token) {
    const message = body?.error?.message || body?.message || `身份认证失败 (${res.status})`;
    const code = body?.error?.code || 'auth_failed';
    throw new ApiError(message, res.status, code);
  }

  tokenCache.set(getTokenCacheKey(env, credentials), {
    token,
    exp: Date.now() + 24 * 3600 * 1000,
  });
  return { student: body?.data?.student, token };
}

export async function getRelayToken(
  context: { env: Env; credentials: Credentials },
  options?: { forceRefresh?: boolean },
): Promise<string> {
  const cacheKey = getTokenCacheKey(context.env, context.credentials);
  if (!options?.forceRefresh) {
    const cached = tokenCache.get(cacheKey);
    if (cached && cached.exp > Date.now() + 60_000) {
      return cached.token;
    }
  }

  const { token } = await verifyRelayLogin(context.env, context.credentials);
  return token;
}

export interface RelayRequestInit extends Omit<RequestInit, 'body'> {
  body?: BodyInit | Record<string, unknown> | unknown[] | null;
}

export async function callRelayApi<T = any>(
  arg1: ToolContext | { env: Env; credentials: Credentials } | Env,
  arg2: string | Credentials,
  arg3?: RelayRequestInit | string,
  arg4?: RelayRequestInit,
): Promise<T> {
  let env: Env;
  let credentials: Credentials;
  let path: string;
  let options: RelayRequestInit = {};

  if (typeof arg2 === 'string') {
    // callRelayApi(context, path, options)
    const ctx = arg1 as { env: Env; credentials: Credentials };
    env = ctx.env;
    credentials = ctx.credentials;
    path = arg2;
    options = (arg3 as RelayRequestInit) || {};
  } else {
    // callRelayApi(env, credentials, path, options)
    env = arg1 as Env;
    credentials = arg2;
    path = arg3 as string;
    options = arg4 || {};
  }

  const baseUrl = getApiBaseUrl(env);
  const url = path.startsWith('http://') || path.startsWith('https://')
    ? path
    : `${baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;

  let fetchOptions: RequestInit = options as RequestInit;
  if (
    options.body &&
    typeof options.body === 'object' &&
    !(options.body instanceof FormData) &&
    !(options.body instanceof ArrayBuffer) &&
    !(options.body instanceof Uint8Array)
  ) {
    fetchOptions = {
      ...(options as RequestInit),
      body: JSON.stringify(options.body),
    };
  }

  const doFetch = async (token: string): Promise<Response> => {
    const headers = new Headers(fetchOptions.headers || {});
    if (!headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (!headers.has('X-Client-Session')) {
      headers.set('X-Client-Session', token);
    }
    if (!headers.has('Content-Type') && fetchOptions.method && fetchOptions.method !== 'GET') {
      headers.set('Content-Type', 'application/json');
    }
    try {
      return await fetch(url, {
        ...fetchOptions,
        headers,
      });
    } catch (err) {
      throw new ApiError(
        `请求 api.chilleast.soilzhu.su 失败: ${err instanceof Error ? err.message : String(err)}`,
        0,
        'network_error',
      );
    }
  };

  let token = await getRelayToken({ env, credentials });
  let response = await doFetch(token);

  if (response.status === 401) {
    clearRelayTokenCache(env, credentials);
    token = await getRelayToken({ env, credentials }, { forceRefresh: true });
    response = await doFetch(token);
  }

  const updatedToken = response.headers.get('x-client-session')?.trim();
  if (updatedToken) {
    tokenCache.set(getTokenCacheKey(env, credentials), {
      token: updatedToken,
      exp: Date.now() + 24 * 3600 * 1000,
    });
  }

  let body: any;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  } else {
    body = await response.text();
  }

  if (!response.ok) {
    const message = body?.error?.message || body?.message || `接口请求失败 (${response.status})`;
    const code = body?.error?.code || 'request_failed';
    throw new ApiError(message, response.status, code);
  }

  if (body && typeof body === 'object' && body.ok === false) {
    const message = body.error?.message || body.message || '接口调用返回失败';
    const code = body.error?.code || 'api_error';
    throw new ApiError(message, 400, code);
  }

  return body?.data !== undefined ? body.data : body;
}
