import type { APIRoute } from 'astro';
export const prerender = false;
import {
  createAdminSession,
  destroyAdminSession,
  getDefaultAdminPassword,
  hashPassword,
  verifyAdminSession,
  verifyPassword,
} from '../../../lib/auth';
import { getSiteSettings, saveSiteSettings } from '../../../lib/storage';

export const GET: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  const authenticated = await verifyAdminSession(request, kv);
  const settings = authenticated ? await getSiteSettings(kv) : null;
  return new Response(
    JSON.stringify({
      authenticated,
      username: settings?.adminUsername || 'admin',
    }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
};

export const POST: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  const envPassword = locals.runtime?.env?.ADMIN_PASSWORD;
  const body = (await request.json().catch(() => ({}))) as {
    username?: string;
    password?: string;
  };
  const inputUsername = (body.username || '').trim();
  const inputPassword = (body.password || '').trim();

  if (!inputPassword) {
    return new Response(JSON.stringify({ ok: false, error: '아이디와 비밀번호를 입력해 주세요.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const settings = await getSiteSettings(kv);
  const expectedUsername = (settings.adminUsername || 'admin').trim();

  if (inputUsername && inputUsername !== expectedUsername) {
    return new Response(
      JSON.stringify({ ok: false, error: '아이디 또는 비밀번호가 올바르지 않습니다.' }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  let valid = false;
  if (settings.adminPasswordHash) {
    valid = await verifyPassword(inputPassword, settings.adminPasswordHash);
  } else {
    valid = inputPassword === getDefaultAdminPassword(envPassword);
  }

  if (!valid) {
    return new Response(
      JSON.stringify({ ok: false, error: '아이디 또는 비밀번호가 올바르지 않습니다.' }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const { cookie } = await createAdminSession(kv);
  return new Response(JSON.stringify({ ok: true, username: expectedUsername }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': cookie,
    },
  });
};

export const PUT: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  const envPassword = locals.runtime?.env?.ADMIN_PASSWORD;
  const isAuthed = await verifyAdminSession(request, kv);
  if (!isAuthed) {
    return new Response(JSON.stringify({ ok: false, error: '인증이 필요합니다.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = (await request.json().catch(() => ({}))) as {
    currentPassword?: string;
    newPassword?: string;
  };
  const currentPw = (body.currentPassword || '').trim();
  const nextPw = (body.newPassword || '').trim();

  if (nextPw.length < 6) {
    return new Response(
      JSON.stringify({ ok: false, error: '새 비밀번호는 6자 이상이어야 합니다.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const settings = await getSiteSettings(kv);

  if (currentPw) {
    let validCurrent = false;
    if (settings.adminPasswordHash) {
      validCurrent = await verifyPassword(currentPw, settings.adminPasswordHash);
    } else {
      validCurrent = currentPw === getDefaultAdminPassword(envPassword);
    }
    if (!validCurrent) {
      return new Response(
        JSON.stringify({ ok: false, error: '현재 비밀번호가 일치하지 않습니다.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  settings.adminPasswordHash = await hashPassword(nextPw);
  await saveSiteSettings(kv, settings);

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  const cookie = await destroyAdminSession(request, kv);
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': cookie,
    },
  });
};
