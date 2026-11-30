import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { access } from 'node:fs/promises';

const execute = promisify(execFile);
const directory = fileURLToPath(new URL('../public/media/modern/', import.meta.url));
const scenes = [
  { name: 'living', source: 'living-desktop.mp4', start: 48 },
  { name: 'kitchen', source: 'hero-desktop.mp4', start: 72 }
];
const count = 120;
const halfDuration = 12;
const replaceGenerated = process.argv.includes('--replace-generated');
const overwrite = replaceGenerated ? ['-y'] : [];

// 正弦轨迹在两端速度为零。先离线重定时，再对称返回，让浏览器原生 loop 连续播放。
// 只使用无人物、无方向性事件的室内空镜，避免倒放人物或真实生活动作。
for (const scene of scenes) {
  const desktop = path.join(directory, `${scene.name}-loop-desktop.mp4`);
  const mobile = path.join(directory, `${scene.name}-loop-mobile.mp4`);
  for (const filename of [desktop, mobile, path.join(directory, `${scene.name}-loop-poster.jpg`), path.join(directory, `${scene.name}-loop-mobile-poster.jpg`)]) {
    if (replaceGenerated) continue;
    try { await access(filename); throw new Error(`资源已存在，避免覆盖：${filename}`); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  // 为插帧器补足两端的参考帧，避免其丢弃首尾、破坏预期时长和循环接缝。
  const timing = `if(lt(N,2),(N-2)/30,if(gt(N,${count + 1}),${halfDuration}+(N-${count + 1})/30,${halfDuration}/PI*acos(max(-1,min(1,1-2*(N-2)/${count - 1})))))/TB`;
  const filter = `[0:v]trim=start_frame=${scene.start}:end_frame=${scene.start + count},tpad=start_mode=clone:start=2:stop_mode=clone:stop=2,setpts='${timing}',minterpolate=fps=30:mi_mode=blend,trim=start=0:duration=${halfDuration},setpts=PTS-STARTPTS,split[forward][back];[back]reverse,setpts=PTS-STARTPTS[return];[forward][return]concat=n=2:v=1:a=0[out]`;
  await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', path.join(directory, scene.source), '-filter_complex', filter, '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', desktop], { timeout: 180000 });
  await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', desktop, '-vf', 'crop=ih*4/5:ih:(iw-ih*4/5)/2:0,scale=640:800', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mobile], { timeout: 180000 });
  for (const [video, suffix] of [[desktop, 'poster'], [mobile, 'mobile-poster']]) {
    await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...overwrite, '-i', video, '-frames:v', '1', '-q:v', '3', path.join(directory, `${scene.name}-loop-${suffix}.jpg`)]);
  }
  console.log(`${scene.name}：已生成 ${halfDuration * 2} 秒连续循环、手机画幅及对应封面。`);
}
