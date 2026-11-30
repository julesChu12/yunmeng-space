import { documentPage, escapeHtml as e, imageDimensions } from './templates.mjs';
import { canonicalUrl } from './seo.mjs';

const more = (label) => `${label} <span aria-hidden="true">›</span>`;
const photo = (src, alt, { position = 'center', eager = false } = {}) => {
  const [width, height] = imageDimensions[src] || [1800, 1200];
  return `<img src="${e(src)}" alt="${e(alt)}" width="${width}" height="${height}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" style="object-position:${e(position)}">`;
};
const options = { active: 'modern', bodyClass: 'modern-page', styles: ['/modern.css'], scripts: ['/modern.js'] };

function workCard(project) {
  return `<article class="work"><a href="/projects/${e(project.slug)}/" class="work-link">${photo(project.cover, project.coverAlt, { position: project.coverPosition })}<span class="work-meta">${e(project.space)}</span><h3>${e(project.title)}</h3><p>${e(project.summary)}</p><span class="work-more">${more('查看提案')}</span></a></article>`;
}

export function modernPage(site, content, projects = []) {
  const first = content.scenes[0];
  const featured = projects.filter((project) => project.featured);
  const [posterWidth, posterHeight] = imageDimensions[first.poster] || [1920, 1080];
  const faq = Array.isArray(site.faq) && site.faq.length
    ? `<section class="home-list home-faq modern-shell" id="faq"><div><p class="home-kicker">常见疑问</p><h2>聊之前，<br>你可能想先知道。</h2></div><div>${site.faq.map((item) => `<details><summary>${e(item.question)}<span class="plus" aria-hidden="true"></span></summary><p>${e(item.answer)}</p></details>`).join('')}</div></section>`
    : '';
  const main = `<section class="film-hero" aria-labelledby="film-title">
    <div class="film-media">
      <picture class="film-poster">
        ${first.mobilePosterWebp ? `<source type="image/webp" media="(max-width: 767px)" srcset="${e(first.mobilePosterWebp)}">` : ''}
        <source media="(max-width: 767px)" srcset="${e(first.mobilePoster)}">
        ${first.posterWebp ? `<source type="image/webp" srcset="${e(first.posterWebp)}">` : ''}
        <img src="${e(first.poster)}" alt="${e(first.alt)}" width="${posterWidth}" height="${posterHeight}" fetchpriority="high">
      </picture>
      <video id="hero-film" muted playsinline loop preload="none" aria-hidden="true"></video>
      <button type="button" id="film-toggle" class="film-toggle" aria-controls="hero-film" aria-label="播放空间影像" data-paused="true"><span class="film-icon" aria-hidden="true"></span></button>
    </div>
    <div class="film-shade" aria-hidden="true"></div>
    <div class="film-copy"><p>${e(site.tagline)}</p><h1 id="film-title">${content.headline.map(e).join('<br>')}</h1><a href="#spaces" class="pill-link">从一个空间开始</a></div>
    <p class="sr-only" id="film-status" role="status" aria-live="polite"></p>
  </section>
  <section class="home-statement modern-shell"><h2>一个家，<br>先从好用开始。</h2><div><p>${e(content.intro)}</p><p>先说说你想留下什么、想改变什么，再一起考虑收纳、材料和搭配。</p><button type="button" class="text-action" data-contact-open>${more('聊聊你家的想法')}</button></div></section>
  <section class="home-works modern-shell" id="spaces"><div class="home-heading"><h2>空间里的不同安排。</h2><a class="text-action" href="/projects/">${more('全部设计提案')}</a></div><div class="work-grid">${featured.map(workCard).join('')}</div></section>
  <section class="home-approach" id="approach"><div class="modern-shell"><div class="home-heading"><h2>好看的背后，<br>也有好用的考虑。</h2></div><div class="approach-grid">${content.approach.map((item) => `<article><div class="approach-photo">${photo(item.image, item.alt, { position: item.position })}</div><p class="home-kicker">${e(item.label)}</p><h3>${e(item.title)}</h3><p>${e(item.text)}</p></article>`).join('')}</div></div></section>
  <section class="home-designer modern-shell" id="designer"><div><p class="home-kicker">关于设计师</p><h2>你好，<br>我是${e(site.designer)}。</h2></div><div>${site.about.paragraphs.map((text) => `<p>${e(text)}</p>`).join('')}<a class="text-action" href="/journal/">${more('读读设计手记')}</a></div></section>
  <section class="home-list modern-shell"><div><p class="home-kicker">服务内容</p><h2>从你需要的部分开始。</h2></div><div>${site.services.map((service) => `<details><summary>${e(service.title)}<span class="plus" aria-hidden="true"></span></summary><p>${e(service.description)}</p>${service.deliverables ? `<p class="deliverables">${e(service.deliverables)}</p>` : ''}</details>`).join('')}</div></section>
  ${faq}
  <script type="application/json" id="modern-data">${JSON.stringify({ scenes: content.scenes }).replace(/</g, '\\u003c')}</script>`;
  return documentPage(site, { ...options, title: `${site.brand}｜北京室内软装搭配、柜体与木作设计`, path: '/', image: first.poster, faq: site.faq, main });
}

export function modernHomeRedirectPage(site) {
  const canonical = canonicalUrl(site, '/modern/');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow">${canonical ? `<link rel="canonical" href="${e(canonical)}">` : ''}<meta http-equiv="refresh" content="0;url=../"><title>前往${e(site.brand)}首页</title><script>const home = new URL('../', window.location.href); home.search = window.location.search; home.hash = window.location.hash; window.location.replace(home.href);</script></head><body><main><h1>正在前往${e(site.brand)}首页</h1><p><a href="../">进入首页</a></p></main></body></html>`;
}

export function modernSourcesPage(site, content) {
  return documentPage(site, { ...options, title: `展示素材来源｜${site.brand}`, path: '/modern/sources/', main: `<section class="modern-sources modern-shell"><a class="back-link" href="/">← 回到首页</a><h1>展示素材来源。</h1><p>网站现阶段的配图均为公开摄影素材，用于说明设计思路，并非云梦空间的完工项目。真实案例整理完成后，会逐步替换。</p><div class="modern-source-list">${content.sources.map((source) => `<article id="${e(source.id)}"><p>${e(source.creator)}</p><h2>${e(source.title)}</h2><p>${e(source.use)}</p><div>${source.page ? `<a href="${e(source.page)}" target="_blank" rel="noopener noreferrer">素材原页</a>` : ''}${source.licenseUrl ? `<a href="${e(source.licenseUrl)}" target="_blank" rel="noopener noreferrer">${e(source.license)}</a>` : `<span>${e(source.license)}</span>`}</div></article>`).join('')}</div><p>查询日期：2026-11-30。首屏影像由静态照片制作，经过压缩与手机画幅适配。</p></section>` });
}
