import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { deploymentHtml, normalizeBasePath } from './deployment-paths.mjs';
import { modernHomeRedirectPage } from '../src/modern.mjs';

test('项目站前缀同时覆盖 HTML、响应式封面与客户端视频配置', () => {
  const fixture = '<a href="/modern/#spaces">空间</a><a href="#main">跳过</a><a href="https://example.com/">外链</a><img src="/images/home.jpg" srcset="/images/small.jpg 640w, /images/large.jpg 1280w"><video poster="/media/cover.jpg"></video><button data-lightbox="/images/full.jpg"></button><script type="application/json" id="modern-data">{"scenes":[{"desktop":"/media/desktop.mp4","mobile":"/media/mobile.mp4","source":"https://example.com/"}],"text":"文字"}</script>';
  const output = deploymentHtml(fixture, '/yunmeng-space');
  assert.ok(output.includes('href="/yunmeng-space/modern/#spaces"'));
  assert.ok(output.includes('srcset="/yunmeng-space/images/small.jpg 640w, /yunmeng-space/images/large.jpg 1280w"'));
  assert.ok(output.includes('poster="/yunmeng-space/media/cover.jpg"'));
  assert.ok(output.includes('data-lightbox="/yunmeng-space/images/full.jpg"'));
  const data = JSON.parse(output.match(/<script[^>]*>(.*?)<\/script>/)[1]);
  assert.equal(data.scenes[0].desktop, '/yunmeng-space/media/desktop.mp4');
  assert.equal(data.scenes[0].mobile, '/yunmeng-space/media/mobile.mp4');
  assert.equal(data.scenes[0].source, 'https://example.com/');
  assert.ok(output.includes('href="#main"'));
  assert.equal(deploymentHtml(fixture, ''), fixture);
});

test('部署路径拒绝路径穿越、协议和查询字符', () => {
  assert.equal(normalizeBasePath('/yunmeng-space/'), '/yunmeng-space');
  assert.equal(normalizeBasePath('/'), '');
  for (const value of ['../site', '/foo/../site', 'https://example.com', 'site?x=1', 'site#fragment']) assert.throws(() => normalizeBasePath(value));
});

test('子目录发布保留外部视频的完整网址，只给站内路径加前缀', () => {
  const desktop = 'https://cdn.example.com/media/hero-desktop-v1.mp4';
  const mobile = 'https://cdn.example.com/media/hero-mobile-v1.mp4';
  const fixture = `<script type="application/json" id="modern-data">${JSON.stringify({ scenes: [{ desktop, mobile, poster: '/media/modern/tree-room-poster.jpg' }] })}</script>`;
  const output = deploymentHtml(fixture, '/yunmeng-space');
  const scene = JSON.parse(output.match(/<script[^>]*>(.*?)<\/script>/)[1]).scenes[0];
  assert.equal(scene.desktop, desktop);
  assert.equal(scene.mobile, mobile);
  assert.equal(scene.poster, '/yunmeng-space/media/modern/tree-room-poster.jpg');
});

test('旧影像地址跳转首页，保留查询参数、锚点与项目站前缀', () => {
  const html = modernHomeRedirectPage({ brand: '云梦空间' });
  assert.match(html, /http-equiv="refresh" content="0;url=\.\.\/"/);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const [source, expected] of [
    ['https://yunmengspace.com/modern/?from=share#spaces', 'https://yunmengspace.com/?from=share#spaces'],
    ['https://example.github.io/yunmeng-space/modern/?from=share#designer', 'https://example.github.io/yunmeng-space/?from=share#designer'],
    ['https://yunmengspace.com/modern/index.html', 'https://yunmengspace.com/']
  ]) {
    const current = new URL(source);
    let destination;
    runInNewContext(script, { URL, window: { location: { href: source, search: current.search, hash: current.hash, replace(value) { destination = value; } } } });
    assert.equal(destination, expected);
  }
});

test('生产资源同一版本覆盖分享图、首屏视频、图集与响应式图片，页面和图标保留 Pages 路径', () => {
  const origin = 'https://yunmengspace.com';
  const cdn = 'https://assets.yunmengspace.com/site/release';
  const assets = ['/images/cover.jpg', '/video.mp4', '/app.js', '/styles.css'];
  const assetUrls = new Map(assets.map(p => [p, cdn + p]));
  const fixture = `<a href="/projects/"><img src="/ym-mark.svg"></a><link href="/favicon.svg?v=ym"><link href="/styles.css?v=ym"><script src="/app.js"></script><button data-lightbox="/images/cover.jpg"></button><source srcset="/images/cover.jpg 640w"><meta content="${origin}/images/cover.jpg"><script type="application/ld+json">{"url":"${origin}/","image":"${origin}/images/cover.jpg"}</script><script type="application/json">{"desktop":"/video.mp4"}</script>`;
  const html = deploymentHtml(fixture, '/preview', { assetUrls, siteOrigin: origin });
  for (const p of ['/projects/', '/ym-mark.svg', '/favicon.svg?v=ym']) assert.ok(html.includes('"/preview' + p + '"'));
  for (const p of assets) assert.ok(html.includes(cdn + p));
  assert.equal(html.split(cdn + '/images/cover.jpg').length - 1, 4);
  assert.ok(html.includes('"url":"' + origin + '/"'));
});
