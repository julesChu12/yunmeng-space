import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../workers/leads/index.mjs';
import { loadContent } from './build.mjs';
import { modernPage } from '../src/modern.mjs';

const origin = 'https://yunmengspace.com';
const endpoint = 'https://example.workers.dev/api/leads';
const env = {
  ALLOWED_ORIGINS: origin,
  FEISHU_APP_ID: 'cli_test',
  FEISHU_APP_SECRET: 'test-secret',
  FEISHU_BASE_TOKEN: 'base_test',
  FEISHU_TABLE_ID: 'tbl_test',
  LEADS_LIMITER: { limit: async () => ({ success: true }) }
};
const lead = {
  submissionId: 'ce599b60-450f-46ff-b2ef-9f6675625b97',
  contact: 'test_gina',
  location: '北京朝阳',
  space: '柜体与收纳',
  needs: '希望增加玄关收纳',
  page: '/projects/'
};

function leadRequest(payload = lead, requestOrigin = origin) {
  return new Request(endpoint, {
    method: 'POST',
    headers: { Origin: requestOrigin, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' },
    body: JSON.stringify(payload)
  });
}

test('飞书确认写入后才返回成功，重试复用同一个幂等键', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).endsWith('/auth/v3/tenant_access_token/internal')) {
      assert.deepEqual(JSON.parse(options.body), { app_id: env.FEISHU_APP_ID, app_secret: env.FEISHU_APP_SECRET });
      return Response.json({ code: 0, tenant_access_token: 'mock-token' });
    }
    assert.equal(url.pathname, '/open-apis/bitable/v1/apps/base_test/tables/tbl_test/records');
    assert.equal(url.searchParams.get('client_token'), lead.submissionId);
    assert.equal(options.headers.Authorization, 'Bearer mock-token');
    assert.deepEqual(JSON.parse(options.body), { fields: {
      来源页面: `${origin}/projects/`,
      跟进状态: '待联系',
      联系方式: 'test_gina',
      房屋区域: '北京朝阳',
      空间方向: '柜体与收纳',
      核心需求: '希望增加玄关收纳'
    } });
    return Response.json({ code: 0, data: { record: { record_id: 'rec_test' } } });
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await worker.fetch(leadRequest(), env);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
    assert.deepEqual(await response.json(), { ok: true });
  }
  assert.equal(send.mock.callCount(), 4);
});

test('未确认写入时返回失败，即使飞书返回 HTTP 200', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const results = [{ code: 1254041 }, { code: 0, data: { record: {} } }];
  t.mock.method(globalThis, 'fetch', async (url) => Response.json(
    String(url).endsWith('/auth/v3/tenant_access_token/internal')
      ? { code: 0, tenant_access_token: 'mock-token' }
      : results.shift()
  ));
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await worker.fetch(leadRequest(), env);
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { ok: false });
  }
});

test('飞书拒绝同一编号的重复请求时返回单独的提示', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    String(url).endsWith('/auth/v3/tenant_access_token/internal')
      ? Response.json({ code: 0, tenant_access_token: 'mock-token' })
      : Response.json({ code: 1254608 }, { status: 403 }));
  const response = await worker.fetch(leadRequest(), env);
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { ok: false, code: 'duplicate_submission' });
});

test('无效来源、输入、限流和缺少配置不会请求飞书', async (t) => {
  const send = t.mock.method(globalThis, 'fetch');
  const preflight = await worker.fetch(new Request(endpoint, { method: 'OPTIONS', headers: { Origin: origin } }), env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Headers'), 'Content-Type');
  assert.equal((await worker.fetch(leadRequest(lead, 'https://other.example'), env)).status, 403);
  assert.equal((await worker.fetch(leadRequest({ ...lead, contact: '' }), env)).status, 400);
  assert.equal((await worker.fetch(leadRequest({ ...lead, page: '//other.example/' }), env)).status, 400);
  assert.equal((await worker.fetch(leadRequest({ ...lead, needs: '字'.repeat(6000) }), env)).status, 400);
  assert.equal((await worker.fetch(leadRequest(), { ...env, FEISHU_APP_SECRET: '' })).status, 503);
  const limited = { ...env, LEADS_LIMITER: { limit: async () => ({ success: false }) } };
  assert.equal((await worker.fetch(leadRequest(), limited)).status, 429);
  assert.equal(send.mock.callCount(), 0);
});

test('没有收单地址时只显示联系方式或暂停提示', async () => {
  const { site, modern, projects } = await loadContent();
  const disabled = modernPage({ ...site, leadEndpoint: '' }, modern, projects);
  assert.match(disabled, /在线表单暂未开放/);
  assert.doesNotMatch(disabled, /id="brief-form"|需求已提交/);
  const enabled = modernPage({ ...site, leadEndpoint: endpoint }, modern, projects);
  assert.match(enabled, /id="brief-form" method="post"/);
  assert.ok(enabled.includes(`data-endpoint="${endpoint}"`));
  assert.match(enabled, /需求已提交/);
});
