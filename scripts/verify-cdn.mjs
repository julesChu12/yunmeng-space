import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Script } from 'node:vm';
import { setTimeout as delay } from 'node:timers/promises';

const { cdn, siteOrigin, assets } = JSON.parse(await readFile(path.join(process.argv[2], 'manifest.json'), 'utf8'));
const types = { '.css': /text\/css/i, '.js': /(?:java|ecma)script/i, '.mp4': /video\/mp4/i, '.webp': /image\/webp/i, '.jpg': /image\/jpeg/i };
async function verify({ file, sha256 }) {
  const url = cdn + '/' + file;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Origin: siteOrigin }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      if (types[path.extname(file)] && !types[path.extname(file)].test(res.headers.get('content-type'))) throw new Error('Content-Type 错误');
      const bytes = Buffer.from(await res.arrayBuffer());
      if (file.endsWith('.js')) new Script(bytes.toString('utf8'), { filename: file });
      const actual = createHash('sha256').update(bytes).digest('hex');
      if (actual !== sha256) throw new Error('SHA-256 不一致');
      return;
    } catch (error) {
      if (attempt === 2) throw new Error(url + '：' + error.message, { cause: error });
      await delay(1500 * (attempt + 1));
    }
  }
}
for (let i = 0; i < assets.length; i += 6) await Promise.all(assets.slice(i, i + 6).map(verify));
console.log(`已核对 ${assets.length} 个 CDN 对象的完整内容，并检查独立脚本语法。`);
