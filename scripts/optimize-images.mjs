import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// 为 public/images 下的每张 JPG 生成 720 / 1280 / 1800 宽的 WebP，页面用 <picture> 按屏幕选择。
// 用法：node scripts/optimize-images.mjs（需要本机安装 cwebp，已存在的文件不会覆盖，加 --force 重新生成）
const execute = promisify(execFile);
const directory = fileURLToPath(new URL('../public/images/', import.meta.url));
const widths = [720, 1280, 1800];
const force = process.argv.includes('--force');
const exists = (file) => stat(file).then(() => true, () => false);

let created = 0;
for (const name of (await readdir(directory)).filter((file) => /^[a-z0-9-]+\.jpg$/.test(file))) {
  const base = path.basename(name, '.jpg');
  for (const width of widths) {
    const output = path.join(directory, `${base}-${width}.webp`);
    if (!force && await exists(output)) continue;
    await execute('cwebp', ['-quiet', '-q', '78', '-m', '6', '-resize', String(width), '0', path.join(directory, name), '-o', output]);
    created++;
  }
}
console.log(`已生成 ${created} 个 WebP 文件。`);
