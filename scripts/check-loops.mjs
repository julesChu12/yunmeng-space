import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const execute = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const content = JSON.parse(await readFile(path.join(root, 'content/modern.json'), 'utf8'));
const r2Manifest = JSON.parse(await readFile(path.join(root, 'docs/r2-video-upload.json'), 'utf8').catch(() => '{"assets":[]}'));
const frameBytes = 160 * 90 * 3;
const difference = (a, b) => {
  let total = 0;
  for (let i = 0; i < frameBytes; i++) total += Math.abs(a[i] - b[i]);
  return total / frameBytes;
};

async function resolveVideoPath(asset) {
  let relative = asset;
  if (/^https?:\/\//.test(asset)) {
    const objectKey = new URL(asset).pathname.replace(/^\//, '');
    const record = r2Manifest.assets?.find((item) => item.objectKey === objectKey);
    if (!record) return null;
    relative = record.source;
  }
  const base = path.basename(relative);
  for (const candidate of [
    path.join(root, 'public', relative),
    path.join(root, 'materials/archive/modern', base)
  ]) {
    const exists = await stat(candidate).then(() => true, () => false);
    if (exists) return candidate;
  }
  return null;
}

for (const scene of content.scenes) for (const screen of ['desktop', 'mobile']) {
  const filename = await resolveVideoPath(scene[screen]);
  if (!filename) {
    console.log(`${scene.label}/${screen}：使用远程视频 ${scene[screen]}，本机未存放原片副本，跳过本地抽帧。`);
    continue;
  }
  const { stdout: info } = await execute('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', filename]);
  const streams = JSON.parse(info).streams;
  const video = streams.find((stream) => stream.codec_type === 'video');
  const count = Number(video.nb_frames);
  const reversible = ['living', 'kitchen'].includes(scene.id);
  const expectedDuration = scene.duration ?? (reversible ? 24 : scene.id === 'tide' ? 22 : 11);
  assert.equal(video.codec_name, 'h264', filename);
  assert.equal(video.r_frame_rate, '30/1', filename);
  assert.equal(video.pix_fmt, 'yuv420p', filename);
  assert.ok(Math.abs(Number(video.duration) - expectedDuration) < .04, `${filename} 时长错误：${video.duration}`);
  assert.equal(streams.filter((stream) => stream.codec_type === 'audio').length, 0, `${filename} 应为静音视频`);
  const middle = Math.floor(count / 2);
  const indices = [0, 1, middle - 1, middle, count - 2, count - 1];
  const select = indices.map((index) => `eq(n,${index})`).join('+');
  const { stdout: raw } = await execute('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', filename, '-vf', `select='${select}',scale=160:90`, '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { encoding: null, maxBuffer: frameBytes * 8 });
  assert.equal(raw.length, frameBytes * indices.length, `${filename} 抽帧数量错误`);
  const frames = indices.map((_, index) => raw.subarray(index * frameBytes, (index + 1) * frameBytes));
  const seam = difference(frames[5], frames[0]);
  const adjacent = (difference(frames[0], frames[1]) + difference(frames[4], frames[5])) / 2;
  const turn = difference(frames[2], frames[3]);
  assert.ok(seam < Math.max(1.5, adjacent * 3), `${filename} 首尾存在突变：${seam.toFixed(3)}`);
  assert.ok(difference(frames[0], frames[3]) > 1, `${filename} 不应退化为静态画面`);
  if (reversible) assert.ok(turn < 1, `${filename} 往复转向存在突变`);
  console.log(`${scene.label}/${screen}：${video.duration}s，${Math.round((await stat(filename)).size / 1024)}KB，首尾差 ${seam.toFixed(3)}，相邻帧差 ${adjacent.toFixed(3)}，${reversible ? '转向' : '中段'}差 ${turn.toFixed(3)}。`);
}
