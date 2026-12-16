import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function findWingetFfmpegDir() {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return null;

  const wingetPackages = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
  const preferred = path.join(
    wingetPackages,
    'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe',
    'ffmpeg-9.1-full_build',
    'bin'
  );

  try {
    if (
      fs.existsSync(path.join(preferred, 'ffmpeg.exe')) &&
      fs.existsSync(path.join(preferred, 'ffprobe.exe'))
    ) {
      return preferred;
    }

    if (!fs.existsSync(wingetPackages)) return null;
    for (const pkg of fs.readdirSync(wingetPackages)) {
      if (!pkg.startsWith('Gyan.FFmpeg')) continue;
      const pkgDir = path.join(wingetPackages, pkg);
      for (const sub of fs.readdirSync(pkgDir)) {
        const candidate = path.join(pkgDir, sub, 'bin');
        if (
          fs.existsSync(path.join(candidate, 'ffmpeg.exe')) &&
          fs.existsSync(path.join(candidate, 'ffprobe.exe'))
        ) {
          return candidate;
        }
      }
    }
  } catch {
    return null;
  }

  return null;
}

function findVenvFfmpegExe() {
  const binariesDir = path.join(__dirname, '.venv', 'Lib', 'site-packages', 'imageio_ffmpeg', 'binaries');
  try {
    if (!fs.existsSync(binariesDir)) return null;
    const match = fs.readdirSync(binariesDir).find((f) => f.startsWith('ffmpeg-') && f.endsWith('.exe'));
    return match ? path.join(binariesDir, match) : null;
  } catch {
    return null;
  }
}

const env = { ...process.env };
const wingetBin = findWingetFfmpegDir();

if (wingetBin) {
  if (!env.HYPERFRAMES_FFMPEG_PATH) {
    env.HYPERFRAMES_FFMPEG_PATH = path.join(wingetBin, 'ffmpeg.exe');
  }
  if (!env.HYPERFRAMES_FFPROBE_PATH) {
    env.HYPERFRAMES_FFPROBE_PATH = path.join(wingetBin, 'ffprobe.exe');
  }
  env.PATH = `${wingetBin}${path.delimiter}${env.PATH || ''}`;
} else {
  const venvFfmpeg = findVenvFfmpegExe();
  if (venvFfmpeg && !env.HYPERFRAMES_FFMPEG_PATH) {
    env.HYPERFRAMES_FFMPEG_PATH = venvFfmpeg;
  }
}

const hyperframesBin = path.join(__dirname, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const child = spawn(process.execPath, [hyperframesBin, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
