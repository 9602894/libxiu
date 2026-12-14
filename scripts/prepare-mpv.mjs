import { existsSync, mkdirSync, createWriteStream } from 'fs';
import { join } from 'path';
import { pipeline } from 'stream/promises';
import { execSync } from 'child_process';
import https from 'https';

const MPV_URL = 'https://github.com/media-kit/libmpv-win32-video-build/releases/download/2023-08-11/mpv-dev-x86_64-20230811-git-140ec21.7z';
const DEST_DIR = join(process.cwd(), '.mpv-sdk');
const ARCHIVE = join(DEST_DIR, 'mpv.7z');

async function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        return download(res.headers.location, dest).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`Download failed: ${res.statusCode}`));
      }
      pipeline(res, file).then(resolve).catch(reject);
    }).on('error', reject);
  });
}

async function main() {
  // 检查是否已经解压过
  if (existsSync(join(DEST_DIR, 'lib', 'mpv.lib'))) {
    console.log('✔ libmpv SDK 已存在，跳过下载。');
    return;
  }

  mkdirSync(DEST_DIR, { recursive: true });
  console.log('⏳ 正在从 media_kit 镜像下载 libmpv SDK...');
  await download(MPV_URL, ARCHIVE);

  console.log('📦 正在解压...');
  // 使用系统自带的 7z 或 npm 包的 7z-wasm
  execSync(`7z x "${ARCHIVE}" -o"${DEST_DIR}" -y`, { stdio: 'inherit' });

  // 调整目录结构以适配 electron-mpv-video
  if (!existsSync(join(DEST_DIR, 'include'))) {
    // 如果解压出来带一层子目录，挪出来
    execSync(`move "${join(DEST_DIR, 'mpv-dev-x86_64-*', '*')}" "${DEST_DIR}"`, { stdio: 'inherit' });
  }
  
  console.log('✅ libmpv SDK 准备就绪:', DEST_DIR);
}

main().catch((err) => {
  console.error('❌ 获取 libmpv 失败:', err);
  process.exit(1);
});
