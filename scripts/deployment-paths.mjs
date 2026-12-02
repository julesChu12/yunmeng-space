// GitHub 项目站位于仓库子目录；只在构建输出中添加前缀，本地资源配置保持不变。
export function normalizeBasePath(value = '') {
  const segments = value.split('/').filter(Boolean);
  if (segments.some((segment) => !/^[a-zA-Z0-9._-]+$/.test(segment) || ['.', '..'].includes(segment))) throw new Error('部署路径只支持普通目录名');
  return segments.length ? `/${segments.join('/')}` : '';
}

export function deploymentHtml(html, basePath, { assetUrls = new Map(), siteOrigin = '' } = {}) {
  if (!basePath && !assetUrls.size) return html;
  function assetUrl(value) {
    if (typeof value !== 'string') return value;
    const local = siteOrigin && value.startsWith(siteOrigin + '/') ? value.slice(siteOrigin.length) : value;
    const key = local.split(/[?#]/, 1)[0];
    return assetUrls.has(key) ? assetUrls.get(key) + local.slice(key.length) : value;
  }
  function pageUrl(value) {
    const asset = assetUrl(value);
    if (asset !== value) return asset;
    return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? basePath + value : value;
  }
  function visit(value, rewrite) {
    if (Array.isArray(value)) return value.map(item => visit(item, rewrite));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, visit(item, rewrite)]));
    return rewrite(value);
  }
  return html
    .replace(/\b(href|src|poster|data-lightbox)="([^"]*)"/g, (_, attr, value) => `${attr}="${pageUrl(value)}"`)
    .replace(/\bcontent="(https?:\/\/[^"]*)"/g, (_, value) => `content="${assetUrl(value)}"`)
    .replace(/\b(srcset|imagesrcset)="([^"]*)"/g, (_, attr, value) => `${attr}="${value.replace(/(^|,\s*)([^\s,]+)/g, (_, sep, url) => sep + pageUrl(url))}"`)
    .replace(/(<script\b[^>]*type="application\/(ld\+json|json)"[^>]*>)([\s\S]*?)(<\/script>)/g, (_, open, type, json, close) => {
      const data = visit(JSON.parse(json), type === 'json' ? pageUrl : assetUrl);
      return open + JSON.stringify(data).replace(/</g, '\\u003c') + close;
    });
}
