import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const execute = promisify(execFile);
const source = process.argv[2];
if (!source) throw new Error('用法：node scripts/prepare-tide.mjs <Mixkit 1925 原视频路径>');
const directory = fileURLToPath(new URL('../public/media/modern/', import.meta.url));
const desktop = path.join(directory, 'tide-loop-desktop.mp4');
const mobile = path.join(directory, 'tide-loop-mobile.mp4');
const overwrite = process.argv.includes('--replace-generated') ? ['-y'] : [];

// 固定机位正常播放，轻微放慢海浪；尾段与开头的两秒预先衔接，最终在相同相位处循环。
// 从第 2 秒相位开始播放，末尾也回到该相位，不倒放潮水、不依赖网页计时器切片。
const filter = "[0:v]trim=start=2:end=22,setpts=1.2*(PTS-STARTPTS),fps=30,split[body][head];[body]trim=start=2:duration=22,setpts=PTS-STARTPTS[main];[head]trim=duration=2,setpts=PTS-STARTPTS[lead];[main][lead]xfade=transition=fade:duration=2:offset=20,format=yuv420p[out]";
await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', path.resolve(source), '-filter_complex', filter, '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-maxrate', '1400k', '-bufsize', '2800k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', desktop], { timeout: 180000 });
await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', desktop, '-vf', 'crop=ih*4/5:ih:(iw-ih*4/5)/2:0,scale=640:800', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-maxrate', '700k', '-bufsize', '1400k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mobile], { timeout: 180000 });
for (const [video, suffix] of [[desktop, 'poster'], [mobile, 'mobile-poster']]) {
  await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', video, '-frames:v', '1', '-q:v', '3', path.join(directory, `tide-loop-${suffix}.jpg`)]);
}
console.log('潮汐：已生成 22 秒正向循环、手机画幅与匹配封面。');
