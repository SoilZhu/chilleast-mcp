/**
 * 字节 / base64 小工具。
 * Workers 里没有 Node Buffer，统一用 Uint8Array + atob/btoa。
 */

function stripPem(pem: string): string {
  return pem.replace(/-----[^-]+-----|\s+/g, '');
}

/**
 * base64 / base64url -> bytes。同时容忍 PEM 包裹与 url-safe 变体。
 */
export function b64ToBytes(input: string): Uint8Array {
  let clean = stripPem(input).replace(/-/g, '+').replace(/_/g, '/');
  const remainder = clean.length % 4;
  if (remainder === 1) {
    throw new Error('base64 长度非法');
  }
  if (remainder !== 0) clean += '='.repeat(4 - remainder);
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** bytes -> 标准 base64。 */
export function bytesToB64(bytes: Uint8Array): string {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(s);
}
