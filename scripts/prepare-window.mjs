import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const execute = promisify(execFile);
const inputs = process.argv.slice(2).filter((value) => value !== '--replace-generated');
const overwrite = process.argv.includes('--replace-generated') ? ['-y'] : [];
if (inputs.length !== 2) throw new Error('用法：node scripts/prepare-window.mjs <Pexels 854116 原片> <Mixkit 3977 原片>');
const directory = fileURLToPath(new URL('../public/media/modern/', import.meta.url));
for (const [index, name] of ['garden', 'windowlight'].entries()) {
  const desktop = path.join(directory, `${name}-desktop.mp4`);
  const mobile = path.join(directory, `${name}-mobile.mp4`);
  // 保持机位与正常运动方向；柔和减速，提前在短片内部处理衔接。
  // 保留混合完成的那一帧，保证结束画面与开始画面处于同一相位。
  const filter = "[0:v]trim=start=1:end=9,setpts=1.5*(PTS-STARTPTS),scale=1280:720,fps=30,split[body][head];[body]trim=start=1:duration=11,setpts=PTS-STARTPTS[main];[head]trim=duration=1.1,setpts=PTS-STARTPTS[lead];[main][lead]xfade=transition=fade:duration=1:offset=10,trim=end_frame=331,setpts=PTS-STARTPTS,format=yuv420p[out]";
  await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', path.resolve(inputs[index]), '-filter_complex', filter, '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '1400k', '-bufsize', '2800k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', desktop], { timeout: 180000 });
  await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', desktop, '-vf', 'crop=ih*4/5:ih:(iw-ih*4/5)/2:0,scale=640:800', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '700k', '-bufsize', '1400k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mobile], { timeout: 180000 });
  for (const [video, suffix] of [[desktop, 'poster'], [mobile, 'mobile-poster']]) await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', video, '-frames:v', '1', '-q:v', '3', path.join(directory, `${name}-${suffix}.jpg`)]);
  console.log(`${name}：已生成约 11 秒窗景预览、手机画幅及封面。`);
}
