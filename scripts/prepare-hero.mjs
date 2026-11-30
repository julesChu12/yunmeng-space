import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// 由实拍照片生成 12 秒（360 帧）首尾无缝循环影像：前半程余弦缓动推近并轻提暖光，后半程对称回落，首尾与中段均无跳帧。
const execute = promisify(execFile);
const input = process.argv[2];
const name = process.argv[3] || 'hero';
if (!input) throw new Error('用法：node scripts/prepare-hero.mjs <实拍照片> [输出前缀]');
const directory = fileURLToPath(new URL('../public/media/modern/', import.meta.url));
const fps = 30;
const half = 180; // 6s 正向 (0..180 共 181 帧) + 6s 反向 (179..1 共 179 帧) = 360 帧 (12.0s)

async function render(file, width, height, crf, maxrate) {
  const zExpr = `1+0.055*(1-cos(PI*max(0,on-1)/${half}))/2`;
  const filter = [
    `[0:v]scale=7200:-1:flags=lanczos,crop=iw:iw*9/16:0:(ih-iw*9/16)*0.38`,
    `zoompan=z='${zExpr}':x='(iw-iw/(${zExpr}))/2+iw*0.012*(1-cos(PI*max(0,on-1)/${half}))/2':y='(ih-ih/(${zExpr}))/2':d=${half + 2}:s=${width}x${height}:fps=${fps}`,
    `trim=start_frame=1:end_frame=${half + 2},setpts=PTS-STARTPTS`,
    `eq=brightness='0.016*(1-cos(PI*n/${half}))/2':eval=frame`,
    `scale=in_range=pc:out_range=tv:flags=lanczos,format=yuv420p,split[fwd][bak]`,
  ].join(',') + `;[bak]trim=start_frame=1:end_frame=${half},reverse,setpts=PTS-STARTPTS[rev];[fwd][rev]concat=n=2:v=1:a=0[out]`;

  await execute('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', path.resolve(input),
    '-filter_complex', filter,
    '-map', '[out]', '-an', '-color_range', 'tv',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf),
    '-maxrate', maxrate, '-bufsize', '4M', '-movflags', '+faststart',
    file
  ], { timeout: 600000 });
}

const desktop = path.join(directory, `${name}-desktop.mp4`);
const mobile = path.join(directory, `${name}-mobile.mp4`);
await render(desktop, 1920, 1080, 30, '2200k');
await render(mobile, 960, 540, 27, '900k');
for (const [video, suffix, quality] of [[desktop, 'poster', '78'], [mobile, 'mobile-poster', '76']]) {
  const poster = path.join(directory, `${name}-${suffix}`);
  await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', video, '-frames:v', '1', '-q:v', '3', `${poster}.jpg`]);
  await execute('cwebp', ['-quiet', '-q', quality, '-m', '6', `${poster}.jpg`, '-o', `${poster}.webp`]);
}
console.log(`已生成 ${name} 桌面与手机循环影像及封面：12 秒，${fps}fps，静音无缝循环。`);
