// scripts/prepare-mpv.mjs
import { existsSync, mkdirSync, createWriteStream } from 'fs';
import { join } from 'path';
import { pipeline } from 'stream/promises';
import { execSync } from 'child_process';
import https from 'https';

const MPV_VERSION = '20230811-git-140ec21'; // media_kit 使用的版本，与你拿到的修狗 dll 一致
const MPV_URL = `https://github.com/media-kit/libmpv-win32-video-build/releases/download/2023-08-11/mpv-dev-x86_64-${MPV_VERSION}.7z`;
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
  if (existsSync(join(DEST_DIR, 'include', 'mpv', 'client.h'))) {
    console.log('libmpv SDK already exists, skipping download.');
    return;
  }

  mkdirSync(DEST_DIR, { recursive: true });
  console.log('Downloading libmpv SDK from media-kit...');
  await download(MPV_URL, ARCHIVE);

  console.log('Extracting...');
  // 使用 7z 解压（Windows 自带或项目依赖 7z-wasm 也可）
  execSync(`7z x "${ARCHIVE}" -o"${DEST_DIR}" -y`, { stdio: 'inherit' });

  // media-kit 的包解压后可能有子目录，调整一下结构
  // 确保最终 DEST_DIR 下有 include/mpv/client.h, lib/mpv.lib, bin/libmpv-2.dll
  console.log('libmpv SDK ready at:', DEST_DIR);
}

main().catch((err) => {
  console.error('Failed to prepare libmpv:', err);
  process.exit(1);
});
