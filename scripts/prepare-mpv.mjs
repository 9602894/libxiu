import { existsSync, mkdirSync, createWriteStream } from 'fs';
import { join } from 'path';
import { pipeline } from 'stream/promises';
import { execSync } from 'child_process';
import https from 'https';

// 使用修狗TV底层的 media_kit 同款版本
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
  if (existsSync(join(DEST_DIR, 'lib', 'mpv.lib'))) {
    return;
  }

  mkdirSync(DEST_DIR, { recursive: true });
  console.log('⏳ 正在下载 libmpv SDK...');
  await download(MPV_URL, ARCHIVE);

  console.log('📦 正在解压...');
  // 简单粗暴，依赖系统有 7z 命令，如果没有可替换为第三方包
  try {
    execSync(`7z x "${ARCHIVE}" -o"${DEST_DIR}" -y`, { stdio: 'inherit' });
    // 如果解压后有子目录，移动出来
    const folder = require('fs').readdirSync(DEST_DIR).find(f => f.startsWith('mpv-dev'));
    if (folder) {
      execSync(`move "${join(DEST_DIR, folder, '*')}" "${DEST_DIR}"`, { stdio: 'inherit' });
      execSync(`rmdir "${join(DEST_DIR, folder)}"`, { stdio: 'inherit' });
    }
  } catch (e) {
    console.error('解压失败，请确保系统安装了 7z 或者使用 7z-wasm 解压');
    throw e;
  }
}

main().catch((err) => {
  console.error('❌ 获取 libmpv 失败:', err);
  process.exit(1);
});
