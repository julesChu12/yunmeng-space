// 页面只负责展示；案例、手记与联系方式来自 content 中的数据文件。
import { readdirSync } from 'node:fs';
import { socialPlatforms, socialIcon } from './socials.mjs';
import { canonicalUrl, isIndexablePage, jsonForScript, pageStructuredData } from './seo.mjs';

export const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const e = escapeHtml;
const brandMark = '<img class="brand-mark" src="/ym-mark.svg" width="26" height="23" alt="">';
const arrow = '<span aria-hidden="true">›</span>';

export const imageDimensions = {
  '/images/living-open.jpg': [1800, 1200],
  '/images/entry-bench.jpg': [1800, 1200],
  '/images/dining-kitchen.jpg': [1800, 1200],
  '/images/wardrobe-oak.jpg': [1800, 1200],
  '/images/cabinet-oak.jpg': [1800, 1200],
  '/images/kitchen-storage.jpg': [1800, 1440],
  '/images/material-samples.jpg': [1800, 1200],
  '/images/linen-light.jpg': [1800, 1350],
  '/media/modern/hero-poster.jpg': [1920, 1080],
  '/media/modern/hero-mobile-poster.jpg': [960, 540]
};

function navigation(site, active) {
  const links = [
    ['projects', '/projects/', '看设计'],
    ['journal', '/journal/', '设计手记'],
    ['approach', '/#approach', '设计思路'],
    ['designer', '/#designer', `关于${site.designer}`]
  ];
  const items = links.map(([key, href, label]) => `<a href="${e(href)}" ${active === key ? 'aria-current="page"' : ''}>${e(label)}</a>`).join('');
  return `<header class="site-header">
    <a class="brand" href="/" aria-label="${e(site.brand)}首页">${brandMark}<span class="wordmark">${e(site.brand)}</span><span class="brand-description">${e(site.tagline)}</span></a>
    <nav class="desktop-nav" aria-label="主导航">
      ${items}
    </nav>
    <button class="header-contact" type="button" data-contact-open>聊聊你家</button>
    <button class="menu-toggle" type="button" aria-controls="mobile-menu" aria-expanded="false"><span>菜单</span><span class="menu-icon" aria-hidden="true"><i></i><i></i><i></i></span></button>
    <nav id="mobile-menu" class="mobile-nav" aria-label="手机导航" hidden>${items}<button type="button" data-contact-open>聊聊你家</button></nav>
  </header>`;
}

function selectField(name, label, options, { initialValue = '', required = false, errorPrompt = '' } = {}) {
  const current = options.find(([value]) => value === initialValue) || options[0];
  return `<div class="field" data-field="${e(name)}" ${required ? 'data-required="true"' : ''} data-placeholder="${e(options[0][1])}" data-error-empty="${e(errorPrompt)}"><span class="field-label" id="label-${e(name)}">${e(label)}${required ? '' : ' <span class="muted">（选填）</span>'}</span><div class="custom-select" data-select><input type="hidden" name="${e(name)}" value="${e(current[0])}"><button type="button" class="select-trigger" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="label-${e(name)}"><span class="select-value${current[0] ? '' : ' is-placeholder'}" data-select-value>${e(current[1])}</span><svg class="select-chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 6.25 8 10.25l4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="select-popover" role="listbox" aria-labelledby="label-${e(name)}" hidden>${options.map(([value, text]) => `<button type="button" class="select-option" role="option" data-value="${e(value)}" aria-selected="${value === current[0]}"><span>${e(text)}</span><svg class="select-check" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`).join('')}</div></div><p class="field-error" role="alert" hidden></p></div>`;
}

function contactDialog(site) {
  const { contact } = site;
  const leadEndpoint = site.leadEndpoint?.trim() || '';
  const hasDirectContact = contact.wechat || contact.qrImage || contact.phone;
  const spaceOptions = [['', '请选择一个方向'], ['柜体与收纳', '柜体与收纳'], ['软装搭配', '软装搭配'], ['多个空间一起考虑', '多个空间一起考虑'], ['还没想好，先聊聊', '还没想好，先聊聊']];
  const stageOptions = [['还在了解和计划', '还在了解和计划'], ['毛坯，准备开始', '毛坯，准备开始'], ['装修中', '装修中'], ['已经入住，想局部调整', '已经入住，想局部调整']];
  return `<dialog id="contact-dialog" class="contact-dialog" aria-labelledby="contact-title">
    <div class="dialog-heading"><span>云梦空间 / 需求沟通</span><button class="icon-button" type="button" data-dialog-close aria-label="关闭需求窗口">×</button></div>
    <div class="dialog-body">
      <div id="dialog-intro">
        <h2 id="contact-title">先说说，你家的事。</h2>
        <p class="muted">${leadEndpoint ? '不必有完整的方案，留下大概想法，我们会尽快联系你。' : hasDirectContact ? '在线表单暂未开放，请通过以下方式联系我们。' : '在线表单暂未开放，请稍后再来。'}</p>
        ${hasDirectContact ? `<div class="contact-channels">${contact.qrImage ? `<img class="qr-image" src="${e(contact.qrImage)}" alt="${e(site.designer)}的微信二维码" width="160" height="160">` : ''}${contact.wechat ? `<p>微信：<strong>${e(contact.wechat)}</strong></p><button class="text-link" type="button" data-copy-wechat="${e(contact.wechat)}">复制微信号</button>` : ''}${contact.phone ? `<p><a href="tel:${e(contact.phone)}">电话：${e(contact.phone)}</a></p>` : ''}</div>` : ''}
      </div>
      ${leadEndpoint ? `<form id="brief-form" method="post" novalidate data-endpoint="${e(leadEndpoint)}">
        <div class="form-grid">
          <div class="field" data-field="customerContact" data-required="true" data-placeholder="请输入联系方式" data-error-empty="请输入联系方式">
            <label class="field-label" for="input-contact">你的微信或手机号</label>
            <input id="input-contact" name="customerContact" maxlength="40" placeholder="微信号或 11 位手机号" autocomplete="tel">
            <p class="field-error" role="alert" hidden></p>
          </div>
          <div class="field" data-field="location" data-required="true" data-placeholder="例如：北京朝阳，或具体小区" data-error-empty="请填写房屋所在城市或区域">
            <label class="field-label" for="input-location">房子在哪里</label>
            <input id="input-location" name="location" maxlength="80" placeholder="例如：北京朝阳，或具体小区" autocomplete="address-level2">
            <p class="field-error" role="alert" hidden></p>
          </div>
        </div>
        <div class="form-grid">
          ${selectField('space', '想安排哪个空间', spaceOptions, { initialValue: '', required: true, errorPrompt: '请选择想安排的空间方向' })}
          ${selectField('stage', '空间目前的状态', stageOptions, { initialValue: '还在了解和计划', required: false })}
        </div>
        <div class="field" data-field="needs" data-required="true" data-placeholder="比如：玄关不够放鞋，客厅想增加收纳，还想保留现在的沙发。" data-error-empty="请简单写下你最想解决的空间问题">
          <label class="field-label" for="input-needs">最想解决的问题</label>
          <textarea id="input-needs" name="needs" rows="3" maxlength="1800" placeholder="比如：玄关不够放鞋，客厅想增加收纳，还想保留现在的沙发。"></textarea>
          <p class="field-error" role="alert" hidden></p>
        </div>
        <div class="field" data-field="budget">
          <label class="field-label" for="input-budget">称呼或预算补充 <span class="muted">（选填）</span></label>
          <input id="input-budget" name="budget" maxlength="160" placeholder="例如：怎么称呼你、大致预算范围" autocomplete="off">
        </div>
        <p class="form-error-banner" id="form-error-banner" role="alert" hidden></p>
        <p class="muted">你填写的信息仅用于本次设计沟通，不会另作他用。</p>
        <button class="button primary submit-button" type="submit" id="brief-submit">提交需求</button>
      </form>
      <noscript><p class="muted">请启用 JavaScript 后提交需求。</p></noscript>
      <section id="brief-success" class="brief-success" aria-labelledby="brief-success-title" hidden>
        <div class="success-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 12.5 9.5 17 19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </div>
        <h3 id="brief-success-title">需求已提交。</h3>
        <p class="muted">感谢信任，${e(site.designer)} 查看空间情况后会通过你留下的方式与你联系。</p>
        <dl class="success-summary" id="brief-summary"></dl>
        <button class="button primary" type="button" data-dialog-close>完成</button>
      </section>` : ''}
      <p class="feedback" role="status" aria-live="polite" hidden></p>
    </div>
  </dialog>`;
}

function socialChannels(site) {
  const { contact } = site;
  const activeChannels = socialPlatforms.filter(({ key }) => Boolean(contact[key]?.trim()));
  const hasWechat = Boolean(contact.wechat || contact.qrImage);
  if (!activeChannels.length && !hasWechat) return '';
  return `<section class="social-section shell" aria-labelledby="social-title"><div class="social-intro"><p class="section-label">关注云梦空间</p><h2 id="social-title">设计之外，也有日常。</h2><p>关于家的想法，在这里继续分享。</p></div><div class="social-channels">${activeChannels.map(({ key, label, icon, description }) => {
    const content = `<span class="social-icon social-icon-${icon}">${socialIcon(icon)}</span><span class="social-copy"><span class="social-name">${label}</span><span class="social-description">${description}</span></span>`;
    return `<a class="social-channel" href="${e(contact[key].trim())}" target="_blank" rel="noopener noreferrer" aria-label="在新窗口打开${e(site.brand)}的${label}主页">${content}</a>`;
  }).join('')}${hasWechat ? `<button class="social-channel" type="button" data-contact-open aria-label="打开微信咨询方式"><span class="social-icon">${socialIcon('wechat')}</span><span class="social-copy"><span class="social-name">微信咨询</span><span class="social-description">聊聊你家的具体需求</span></span></button>` : ''}</div></section>`;
}

function footer(site) {
  return `<section class="contact-section shell" id="contact"><div><p class="section-label">一起想想家的安排</p><h2>你家的想法，<br>可以慢慢聊。</h2><p>先了解空间、生活习惯和预算，<br>再一起确定设计范围。</p></div><div class="contact-action"><button class="button primary" type="button" data-contact-open>整理我的需求</button><p>${e(site.serviceArea)}</p></div></section>
    ${socialChannels(site)}<footer class="site-footer shell"><a href="/" class="footer-brand">${brandMark}${e(site.brand)}</a><span>室内软装 / 柜体与木作设计</span><div class="footer-links">${site.companyRegistered ? `<span>${e(site.proposedCompanyName)}</span>` : '<span>和Gina一起，想想家的安排。</span>'}</div></footer>${contactDialog(site)}`;
}

export function documentPage(site, { title, description, path = '/', active = '', main, image, bodyClass = '', styles = [], scripts = [], faq = null, article = null }) {
  const canonical = canonicalUrl(site, path);
  const indexable = isIndexablePage(site, path);
  const summary = description || site.description;
  const shareImage = image || site.shareImage;
  const structuredData = pageStructuredData(site, { path, title, description: summary, image: shareImage, faq, article });
  const verification = [['google-site-verification', site.verification?.google], ['baidu-site-verification', site.verification?.baidu]].filter(([, value]) => value).map(([name, value]) => `<meta name="${name}" content="${e(value)}">`).join('');
  const robots = indexable ? 'index,follow,max-image-preview:large' : site.indexable ? 'noindex,follow' : 'noindex,nofollow';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="light"><meta name="theme-color" content="#f5f6f3"><title>${e(title)}</title><meta name="description" content="${e(summary)}"><meta name="robots" content="${robots}">${canonical ? `<link rel="canonical" href="${e(canonical)}">` : ''}<meta property="og:type" content="${article ? 'article' : 'website'}"><meta property="og:site_name" content="${e(site.brand)}"><meta property="og:locale" content="zh_CN"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(summary)}">${canonical ? `<meta property="og:url" content="${e(canonical)}">` : ''}${shareImage && site.siteUrl ? `<meta property="og:image" content="${e(new URL(shareImage, site.siteUrl).href)}"><meta name="twitter:card" content="summary_large_image">` : ''}${path === '/' ? verification : ''}${structuredData ? `<script type="application/ld+json">${jsonForScript(structuredData)}</script>` : ''}<link rel="icon" href="/favicon.svg?v=ym" type="image/svg+xml"><link rel="stylesheet" href="/styles.css?v=ym">${styles.map((href) => `<link rel="stylesheet" href="${e(href)}">`).join('')}<script src="/app.js" type="module"></script>${scripts.map((src) => `<script src="${e(src)}" type="module"></script>`).join('')}</head><body class="${e(bodyClass)}"><a href="#main" class="skip-link">跳到主要内容</a>${navigation(site, active)}<main id="main">${main}</main>${footer(site)}</body></html>`;
}

// 有 WebP 档位的图片（由 scripts/optimize-images.mjs 生成）输出 <picture>，其余保持普通 <img>。
const imageWidths = [720, 1280, 1800];
const webpFiles = new Set(readdirSync(new URL('../public/images/', import.meta.url)).filter((file) => file.endsWith('.webp')));
const hasWebp = (src) => /^\/images\/[a-z0-9-]+\.jpg$/.test(src) && imageWidths.every((width) => webpFiles.has(`${src.slice(8, -4)}-${width}.webp`));

export function picture(src, alt, { className = '', eager = false, position = 'center', width, height, sizes = '(max-width: 767px) 100vw, 600px' } = {}) {
  const [intrinsicWidth, intrinsicHeight] = imageDimensions[src] || [width || 1100, height || 825];
  const image = pictureImage(src, alt, { className, eager, position, intrinsicWidth, intrinsicHeight });
  if (!hasWebp(src)) return image;
  const base = src.slice(0, -4);
  return `<picture><source type="image/webp" srcset="${imageWidths.map((size) => `${base}-${size}.webp ${size}w`).join(', ')}" sizes="${e(sizes)}">${image}</picture>`;
}

function pictureImage(src, alt, { className, eager, position, intrinsicWidth, intrinsicHeight }) {
  return `<img class="${e(className)}" src="${e(src)}" alt="${e(alt)}" width="${intrinsicWidth}" height="${intrinsicHeight}" loading="${eager ? 'eager' : 'lazy'}" ${eager ? 'fetchpriority="high"' : ''} decoding="async" style="object-position:${e(position)}">`;
}

export function projectCard(project) {
  return `<article class="project-card" data-categories="${e(project.categories.join('|'))}"><a href="/projects/${e(project.slug)}/" class="project-image-link">${picture(project.cover, project.coverAlt, { position: project.coverPosition })}</a><div class="project-meta"><span>${e(project.space)}</span><span>${project.kind === 'concept' ? '概念提案' : '项目案例'}</span></div><h3><a href="/projects/${e(project.slug)}/">${e(project.title)} ${arrow}</a></h3><p>${e(project.summary)}</p></article>`;
}

function filters(projects) {
  const categories = [...new Set(projects.flatMap((project) => project.categories))];
  return `<div class="filters" aria-label="按设计方向筛选"><button type="button" data-filter="all" aria-pressed="true">全部<span>${projects.length}</span></button>${categories.map((category) => `<button type="button" data-filter="${e(category)}" aria-pressed="false">${e(category)}</button>`).join('')}</div>`;
}

function projectCollection(projects, home = false) {
  return `<div data-project-collection>${filters(projects)}<p class="sr-only" aria-live="polite" data-filter-status>显示 ${projects.length} 个提案</p><div class="project-grid ${home ? 'project-grid-home' : ''}">${projects.map(projectCard).join('')}</div><p class="empty-state" data-filter-empty hidden>这个方向的案例还在整理中，可以先看看其他提案。</p></div>`;
}

function noteCard(note) {
  return `<article class="note-card"><a class="note-image" href="/journal/${e(note.slug)}/">${picture(note.image, `${note.category}文章配图。`, { position: note.imagePosition, sizes: '(max-width: 767px) 104px, 160px' })}</a><div class="note-text"><p class="section-label">${e(note.category)}</p><h3><a href="/journal/${e(note.slug)}/"><span class="note-title-copy">${e(note.title).replace('，', '，<br class="mobile-break">')}</span>${arrow}</a></h3><p>${e(note.summary)}</p></div></article>`;
}

export function projectsPage(site, projects) {
  return documentPage(site, { title: `空间设计提案｜客餐厅与玄关收纳搭配｜${site.brand}`, description: '云梦空间的客餐厅、玄关与餐边设计提案，围绕柜体收纳、木色、家具与布艺搭配，讨论适合日常生活的空间安排。', path: '/projects/', active: 'projects', main: `<div class="shell page-intro"><a class="back-link" href="/">← 回到首页</a><p class="section-label">看设计</p><h1>空间里的安排，<br>都有它的原因。</h1><p>从柜体收纳到软装搭配，看看家的不同可能。</p></div><section class="shell collection-section" aria-label="设计提案">${projectCollection(projects)}</section>` });
}

export function projectPage(site, project, next) {
  const matchingCoverPhoto = project.gallery.find((photo) => photo.src === project.cover);
  const coverCaption = matchingCoverPhoto?.caption || '';
  const coverNote = project.kind === 'concept' ? `${coverCaption ? `${coverCaption} ` : ''}（概念提案示意，非真实完工实拍）` : coverCaption;
  const extraGallery = project.gallery.filter((photo) => photo.src !== project.cover);
  return documentPage(site, { title: `${project.title}｜${project.space}设计｜${site.brand}`, description: `${site.brand}的${project.space}设计提案。${project.summary}围绕${project.categories.join('与')}讨论空间安排。`, path: `/projects/${project.slug}/`, active: 'projects', image: project.cover, main: `<article><div class="shell project-intro"><a class="back-link" href="/projects/">← 全部设计</a><p class="section-label">${e(project.space)} / ${project.kind === 'concept' ? '概念提案' : '项目案例'}</p><h1>${e(project.title)}</h1><p class="intro-subtitle">${e(project.subtitle)}</p></div><figure class="shell case-cover"><button type="button" class="lightbox-trigger" data-lightbox="${e(project.cover)}" data-lightbox-alt="${e(project.coverAlt)}" aria-label="放大图片：${e(project.title)}">${picture(project.cover, project.coverAlt, { eager: true, position: project.coverPosition, sizes: '(max-width: 1240px) 100vw, 1200px' })}<span>放大查看</span></button>${coverNote ? `<figcaption>${e(coverNote)}</figcaption>` : ''}</figure><div class="shell case-body"><aside class="case-facts"><h2>关于这个${project.kind === 'concept' ? '提案' : '项目'}</h2><dl>${project.facts.map((fact) => `<div><dt>${e(fact.label)}</dt><dd>${e(fact.value)}</dd></div>`).join('')}${project.kind === 'concept' ? '<div><dt>内容说明</dt><dd>设计思路示意，非完工实拍</dd></div>' : ''}</dl></aside><div class="case-story"><p class="story-lead">${e(project.summary)}</p>${project.sections.map((section) => `<section><h2>${e(section.title)}</h2><p>${e(section.text)}</p></section>`).join('')}</div></div>${extraGallery.length ? `<div class="shell case-gallery">${extraGallery.map((photo) => `<figure><button type="button" class="lightbox-trigger" data-lightbox="${e(photo.src)}" data-lightbox-alt="${e(photo.alt)}" aria-label="放大图片：${e(photo.caption)}">${picture(photo.src, photo.alt, { sizes: '(max-width: 1240px) 100vw, 1200px' })}<span>放大查看</span></button><figcaption>${e(photo.caption)}</figcaption></figure>`).join('')}</div>` : ''}${next ? `<a href="/projects/${e(next.slug)}/" class="next-project shell"><span>再看看另一个安排</span><strong>${e(next.title)}</strong>${arrow}</a>` : ''}</article><dialog class="lightbox" aria-label="图片大图"><button class="icon-button" data-lightbox-close type="button" aria-label="关闭大图">×</button><img alt=""><p></p></dialog>` });
}

export function journalPage(site, notes) {
  return documentPage(site, { title: `设计手记｜柜体收纳与室内软装搭配｜${site.brand}`, description: '云梦空间设计手记，分享做柜子前的物品清单、收纳规划、家具保留、木色与布艺搭配思路，从日常使用出发讨论居家设计。', path: '/journal/', active: 'journal', main: `<div class="shell page-intro"><a class="back-link" href="/">← 回到首页</a><p class="section-label">设计手记</p><h1>把设计，<br>说得具体一点。</h1><p>一些关于收纳、木作和搭配的想法，慢慢写给你看。</p></div><section class="shell journal-list" aria-label="设计文章"><div class="note-grid">${notes.map(noteCard).join('')}</div></section>` });
}

export function notePage(site, note, next) {
  return documentPage(site, { title: `${note.title}｜${note.category}｜${site.brand}`, description: `云梦空间设计手记：${note.summary}围绕${note.category}，从现有物品、使用习惯和空间条件出发，梳理居家设计的具体考虑。`, path: `/journal/${note.slug}/`, active: 'journal', image: note.image, article: note, main: `<article class="reading-page"><header class="shell article-intro"><a class="back-link" href="/journal/">← 全部手记</a><p class="section-label">${e(note.category)}</p><h1>${e(note.title).replace('，', '，<br class="mobile-break">')}</h1><p>${e(note.summary)}</p><p class="article-byline">Gina / 云梦空间</p></header><figure class="shell article-cover">${picture(note.image, '居家空间中的家具、木色与自然光。', { eager: true, position: note.imagePosition, sizes: '(max-width: 900px) 100vw, 860px' })}<figcaption>空间搭配示意配图。</figcaption></figure><div class="article-body">${note.sections.map((section) => `<section><h2>${e(section.title)}</h2><p>${e(section.text)}</p></section>`).join('')}</div>${next ? `<a class="next-article" href="/journal/${e(next.slug)}/"><span>接着读</span><strong>${e(next.title)}</strong>${arrow}</a>` : ''}</article>` });
}

export function notFoundPage(site) {
  return documentPage(site, { title: `页面未找到｜${site.brand}`, path: '/404.html', main: '<section class="shell not-found"><p class="section-label">页面未找到</p><h1>这个角落，还没有内容。</h1><p>链接可能已调整，回首页看看其他设计吧。</p><a class="button primary" href="/">回到首页</a></section>' });
}
