import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { dist, readJson } from './build.mjs';
import { deploymentHtml, normalizeBasePath } from './deployment-paths.mjs';

const output = process.argv[2];
if (!output) throw new Error('请指定新的发布目录');
await mkdir(output);
const pagesDir = path.join(output, 'pages');
const assetsDir = path.join(output, 'assets');
const basePath = normalizeBasePath(process.env.DEPLOY_BASE_PATH);
const siteOrigin = (await readJson('site')).siteUrl;
const local = new Set(['ym-mark.svg', 'favicon.svg', 'robots.txt', 'sitemap.xml', 'CNAME', '.nojekyll']);
const pages = [];
const assets = [];
const digest = createHash('sha256');
const entries = await readdir(dist, { recursive: true, withFileTypes: true });
const files = entries.filter(e => e.isFile()).map(e => path.relative(dist, path.join(e.parentPath, e.name))).sort();
for (const file of files) {
  if (file.endsWith('.html') || local.has(file)) { pages.push(file); continue; }
  if (file.split('/').some(part => part.startsWith('.'))) throw new Error('构建产物含隐藏文件：' + file);
  const bytes = await readFile(path.join(dist, file));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  digest.update(file + '\0' + sha256 + '\n');
  assets.push({ file, sha256 });
}
const prefix = 'site/' + digest.digest('hex').slice(0, 24);
const cdn = 'https://assets.yunmengspace.com/' + prefix;
const assetUrls = new Map(assets.map(({ file }) => ['/' + file, cdn + '/' + file]));
for (const { file } of assets) {
  const target = path.join(assetsDir, file);
  await mkdir(path.dirname(target), { recursive: true });
  await cp(path.join(dist, file), target);
}
for (const file of pages) {
  const target = path.join(pagesDir, file);
  await mkdir(path.dirname(target), { recursive: true });
  if (file.endsWith('.html')) {
    const html = await readFile(path.join(dist, file), 'utf8');
    await writeFile(target, deploymentHtml(html, basePath, { assetUrls, siteOrigin }));
  } else await cp(path.join(dist, file), target);
}
await writeFile(path.join(output, 'manifest.json'), JSON.stringify({ prefix, cdn, siteOrigin, assets }, null, 2));
console.log(`Pages 发布文件 ${pages.length} 个，R2 资源 ${assets.length} 个：${cdn}/`);
