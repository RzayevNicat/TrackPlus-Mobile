export type JwtClaims = Record<string, unknown> & { exp?: number };

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64UrlDecode(input: string): string {
  let str = input.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';

  const bytes: number[] = [];
  for (let i = 0; i < str.length; i += 4) {
    const n =
      (B64.indexOf(str[i]) << 18) |
      (B64.indexOf(str[i + 1]) << 12) |
      ((B64.indexOf(str[i + 2]) & 63) << 6) |
      (B64.indexOf(str[i + 3]) & 63);
    bytes.push((n >> 16) & 255);
    if (str[i + 2] !== '=') bytes.push((n >> 8) & 255);
    if (str[i + 3] !== '=') bytes.push(n & 255);
  }

  // UTF-8 baytları -> mətn
  return decodeURIComponent(bytes.map((b) => '%' + b.toString(16).padStart(2, '0')).join(''));
}

export function decodeJwt(token: string): JwtClaims | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    return JSON.parse(base64UrlDecode(payload)) as JwtClaims;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const claims = decodeJwt(token);
  if (!claims || typeof claims.exp !== 'number') return false;
  return claims.exp * 1000 <= Date.now();
}
