import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const execute = promisify(execFile);
const input = process.argv[2];
if (!input) throw new Error('用法：node scripts/prepare-gemini-window.mjs <用户提供的 Gemini 视频>');
const directory = fileURLToPath(new URL('../public/media/modern/', import.meta.url));
const desktop = path.join(directory, 'tree-room-desktop.mp4');
// 原速正向播放，仅在片尾用 0.6 秒衔接片头；保留衔接完成帧。
const filter = '[0:v]fps=30,split[body][head];[body]trim=start=0.6:end=10,setpts=PTS-STARTPTS[main];[head]trim=end=0.7,setpts=PTS-STARTPTS[lead];[main][lead]xfade=transition=fade:duration=0.6:offset=8.8,trim=end_frame=283,format=yuv420p[out]';
await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-n', '-i', path.resolve(input), '-filter_complex', filter, '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-movflags', '+faststart', desktop]);
// 手机保留较宽的窗景，最终显示比例由首屏布局控制。
const mobile = path.join(directory, 'tree-room-mobile.mp4');
await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-n', '-i', desktop, '-vf', 'scale=960:540', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-movflags', '+faststart', mobile]);
for (const [video, suffix] of [[desktop, 'poster'], [mobile, 'mobile-poster']]) {
  await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-n', '-i', video, '-frames:v', '1', '-q:v', '3', path.join(directory, `tree-room-${suffix}.jpg`)]);
}
console.log('已生成树影客厅桌面与手机视频、封面；原视频未修改。');
