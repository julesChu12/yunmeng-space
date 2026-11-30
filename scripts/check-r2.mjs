import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { spawn } from 'node:child_process';

// 密钥仅从本地文件读取，通过标准输入交给 curl，不放进命令参数或日志。
async function main() {
  const env = parseEnv(await readFile(new URL('../.env.r2.local', import.meta.url), 'utf8'));
  const required = ['R2_ENDPOINT', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'];
  const missing = required.filter((key) => !env[key]?.trim());
  if (missing.length) throw new Error(`请先填写 .env.r2.local：${missing.join('、')}。尚未发起网络请求。`);

  let endpoint;
  try { endpoint = new URL(env.R2_ENDPOINT); }
  catch { throw new Error('R2_ENDPOINT 不是有效的 S3 API 地址。'); }
  const allowedPaths = ['/', `/${env.R2_BUCKET}`, `/${env.R2_BUCKET}/`];
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.port
    || endpoint.search || endpoint.hash || !allowedPaths.includes(endpoint.pathname)
    || !/^[a-f0-9]{32}(?:\.(?:eu|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(endpoint.hostname)) {
    throw new Error('R2_ENDPOINT 必须是 R2 提供的 HTTPS S3 API 地址，路径只能为空或当前桶名，不能使用自定义图片域名。');
  }
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(env.R2_BUCKET)) throw new Error('R2_BUCKET 桶名称格式不正确。');
  if (!/^[a-f0-9]{32}$/i.test(env.R2_ACCESS_KEY_ID)
    || !/^[a-f0-9]{64}$/i.test(env.R2_SECRET_ACCESS_KEY)) {
    throw new Error('请填写 R2 的 Access Key ID（32 位）和 Secret Access Key（64 位），不要填写通用 API Token。');
  }

  const url = new URL(`/${env.R2_BUCKET}`, endpoint);
  url.searchParams.set('list-type', '2');
  url.searchParams.set('max-keys', '1');
  const config = [
    'silent',
    'proto = "=https"',
    'connect-timeout = 10',
    'max-time = 30',
    'max-filesize = 1048576',
    'request = "GET"',
    'aws-sigv4 = "aws:amz:auto:s3"',
    `url = "${url.href}"`,
    `user = "${env.R2_ACCESS_KEY_ID}:${env.R2_SECRET_ACCESS_KEY}"`,
    'write-out = "\\n%{http_code}"',
    ''
  ].join('\n');

  const { code, output } = await new Promise((resolve, reject) => {
    const child = spawn('curl', ['-q', '--config', '-'], { stdio: ['pipe', 'pipe', 'ignore'] });
    let output = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.on('error', () => reject(new Error('无法启动 curl，请确认本机已安装 curl 7.75 或更高版本。')));
    child.stdin.on('error', () => {});
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(config);
  });
  if (code !== 0) {
    throw new Error(`网络请求未完成（curl ${code}）：请检查网络、代理、DNS、证书和 curl 版本。`);
  }
  const split = output.lastIndexOf('\n');
  const status = output.slice(split + 1).trim();
  const body = output.slice(0, split);
  if (status !== '200') {
    const hints = {
      '400': '请检查 S3 API 地址和签名配置。',
      '403': '请检查密钥是否有效、是否授权该桶、是否有对象读取权限，以及本机时间是否准确。',
      '404': '请检查桶名称、所属账户和 S3 API 地址是否匹配。'
    };
    throw new Error(`R2 返回 HTTP ${/^\d{3}$/.test(status) ? status : '未知'}。${hints[status] || '请稍后重试。'}`);
  }
  if (!/<ListBucketResult(?:\s|>)/.test(body)) throw new Error('收到 HTTP 200，但不是预期的 S3 列表响应，尚不能确认连接成功。');
  console.log('R2 连接成功：S3 签名认证和指定桶的列举权限已通过。');
  console.log(/<KeyCount>0<\/KeyCount>/.test(body) ? '桶内暂无对象，空桶也可以通过连接测试。' : '桶内已有对象；测试未输出文件名或内容。');
  console.log('本次仅发送一次只读列表请求，未测试上传、公开图片地址或 CDN。');
}

main().catch((error) => {
  // 不输出原始响应、凭据、请求头或堆栈。
  console.error(error.code === 'ENOENT' ? '请先创建 website/.env.r2.local 并填写 R2 配置。' : error.message);
  process.exitCode = 1;
});
