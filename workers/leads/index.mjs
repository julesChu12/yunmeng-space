const feishuApi = 'https://open.feishu.cn/open-apis';
const maxBodyBytes = 16 * 1024;
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fieldSpecs = [
  ['contact', '联系方式', 4, 40],
  ['location', '房屋区域', 2, 80],
  ['space', '空间方向', 1, 40],
  ['stage', '当前阶段', 0, 40],
  ['needs', '核心需求', 5, 1800],
  ['budget', '称呼或预算', 0, 160]
];

async function readPayload(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode());
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function leadFields(payload, origin) {
  if (typeof payload?.submissionId !== 'string' || !uuidV4.test(payload.submissionId)) return null;
  const { page } = payload;
  if (typeof page !== 'string' || !page.startsWith('/') || page.length > 512 || /[?#\\]/.test(page)) return null;
  const source = new URL(page, origin);
  if (source.origin !== origin) return null;

  const fields = { 来源页面: source.href, 跟进状态: '待联系' };
  for (const [key, column, min, max] of fieldSpecs) {
    const raw = payload[key] ?? '';
    if (typeof raw !== 'string' || raw.length > max) return null;
    const value = raw.trim();
    if (value.length < min) return null;
    if (value) fields[column] = value;
  }
  return fields;
}

async function feishuPost(url, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.code !== 0) {
    throw Object.assign(new Error('Feishu request failed'), {
      httpStatus: response.status,
      feishuCode: Number.isInteger(result?.code) ? result.code : undefined
    });
  }
  return result;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowedOrigins = (env.ALLOWED_ORIGINS || '').split(',').map((value) => value.trim());
    const headers = { Vary: 'Origin', 'Cache-Control': 'no-store' };
    if (origin && allowedOrigins.includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
    const reply = (status, body) => Response.json(body, { status, headers });

    if (new URL(request.url).pathname !== '/api/leads') return reply(404, { ok: false });
    if (!headers['Access-Control-Allow-Origin']) return reply(403, { ok: false });
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' }
      });
    }
    if (request.method !== 'POST') return reply(405, { ok: false });
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reply(415, { ok: false });
    }

    const { FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_BASE_TOKEN, FEISHU_TABLE_ID } = env;
    if (!FEISHU_APP_ID || !FEISHU_APP_SECRET || !FEISHU_BASE_TOKEN || !FEISHU_TABLE_ID) {
      return reply(503, { ok: false });
    }

    let phase = 'rate limit';
    try {
      const { success } = await env.LEADS_LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
      if (!success) return reply(429, { ok: false });

      const payload = await readPayload(request);
      let fields;
      try { fields = leadFields(payload, origin); } catch { return reply(400, { ok: false }); }
      if (!fields) return reply(400, { ok: false });

      phase = 'token';
      const auth = await feishuPost(`${feishuApi}/auth/v3/tenant_access_token/internal`, {
        app_id: FEISHU_APP_ID,
        app_secret: FEISHU_APP_SECRET
      });
      if (!auth.tenant_access_token) throw new Error('missing tenant access token');

      phase = 'record';
      const url = new URL(`${feishuApi}/bitable/v1/apps/${encodeURIComponent(FEISHU_BASE_TOKEN)}/tables/${encodeURIComponent(FEISHU_TABLE_ID)}/records`);
      url.searchParams.set('client_token', payload.submissionId);
      const result = await feishuPost(url, { fields }, auth.tenant_access_token);
      if (!result.data?.record?.record_id) throw new Error('missing record ID');
      return reply(200, { ok: true });
    } catch (error) {
      if (phase === 'record' && error?.feishuCode === 1254608) {
        return reply(409, { ok: false, code: 'duplicate_submission' });
      }
      console.warn('Lead submission failed', phase, error?.httpStatus, error?.feishuCode);
      return reply(502, { ok: false });
    }
  }
};
