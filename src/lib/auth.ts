const SESSION_COOKIE_NAME = 'hscb_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24h

// In-memory session fallback when KV is not bound locally
const memorySessions = new Map<string, number>();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

export async function hashPassword(password: string, existingSaltHex?: string): Promise<string> {
  const salt: Uint8Array<ArrayBuffer> = existingSaltHex
    ? fromHex(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: 60000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `${toHex(salt.buffer as ArrayBuffer)}:${toHex(derived)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [saltHex, hashHex] = storedHash.split(':');
  if (!saltHex || !hashHex) return false;
  const computed = await hashPassword(password, saltHex);
  const [, computedHex] = computed.split(':');
  if (!computedHex || computedHex.length !== hashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < hashHex.length; i++) {
    diff |= hashHex.charCodeAt(i) ^ computedHex.charCodeAt(i);
  }
  return diff === 0;
}

export function generateToken(bytesLength = 24): string {
  const bytes = crypto.getRandomValues(new Uint8Array(bytesLength));
  return toHex(bytes.buffer);
}

export function parseCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

export async function createAdminSession(kv?: KVNamespace): Promise<{ token: string; cookie: string }> {
  const token = generateToken(24);
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  if (kv) {
    await kv.put(`auth:session:${token}`, JSON.stringify({ createdAt: Date.now() }), {
      expirationTtl: SESSION_TTL_SECONDS,
    });
  } else {
    memorySessions.set(token, expiresAt);
  }
  const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`;
  return { token, cookie };
}

export async function verifyAdminSession(request: Request, kv?: KVNamespace): Promise<boolean> {
  const token = parseCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  if (!token) return false;
  if (kv) {
    const found = await kv.get(`auth:session:${token}`);
    return Boolean(found);
  }
  const exp = memorySessions.get(token);
  if (!exp) return false;
  if (exp < Date.now()) {
    memorySessions.delete(token);
    return false;
  }
  return true;
}

export async function destroyAdminSession(request: Request, kv?: KVNamespace): Promise<string> {
  const token = parseCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  if (token) {
    if (kv) {
      await kv.delete(`auth:session:${token}`);
    } else {
      memorySessions.delete(token);
    }
  }
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function getDefaultAdminPassword(envPassword?: string): string {
  return envPassword && envPassword.trim().length > 0 ? envPassword.trim() : 'admin1234!';
}
