// 页面和站点地图共用收录规则，避免辅助页面进入搜索结果。
const excludedPaths = new Set(['/404.html', '/modern/', '/modern/sources/']);

export function isIndexablePage(site, path) {
  return site.indexable === true && Boolean(site.siteUrl) && !excludedPaths.has(path);
}

export function canonicalUrl(site, path) {
  if (!site.siteUrl || path === '/404.html') return '';
  return new URL(path === '/modern/' ? '/' : path, site.siteUrl).href;
}

export function pageStructuredData(site, { path, title, description, image, faq = null, article = null }) {
  if (!isIndexablePage(site, path)) return null;
  const home = new URL('/', site.siteUrl).href;
  const url = canonicalUrl(site, path);
  const imageUrl = image ? new URL(image, home).href : '';
  const graph = [{
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: 'zh-CN',
    isPartOf: { '@id': `${home}#website` },
    ...(imageUrl ? { primaryImageOfPage: { '@type': 'ImageObject', url: imageUrl } } : {})
  }];
  if (path === '/') {
    graph.push({
      '@type': 'WebSite', '@id': `${home}#website`,
      url: home, name: site.brand, inLanguage: 'zh-CN',
      publisher: { '@id': `${home}#organization` }
    });
    const sameAs = ['xiaohongshuUrl', 'douyinUrl', 'bilibiliUrl', 'weiboUrl'].map((key) => site.contact[key]).filter(Boolean);
    graph.push({
      '@type': 'Organization', '@id': `${home}#organization`,
      name: site.brand, url: home, description: site.description,
      areaServed: '北京',
      knowsAbout: ['室内软装搭配', '柜体与木作设计', '居家收纳规划'],
      ...(sameAs.length ? { sameAs } : {})
    });
    if (Array.isArray(faq) && faq.length) {
      graph.push({
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: faq.map(({ question, answer }) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: { '@type': 'Answer', text: answer }
        }))
      });
    }
  }
  if (article) {
    graph.push({
      '@type': 'Article',
      '@id': `${url}#article`,
      headline: article.title,
      description,
      inLanguage: 'zh-CN',
      articleSection: article.category,
      author: { '@type': 'Person', name: site.designer },
      publisher: { '@type': 'Organization', '@id': `${home}#organization`, name: site.brand, url: home },
      mainEntityOfPage: { '@id': `${url}#webpage` },
      ...(imageUrl ? { image: [imageUrl] } : {})
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
