#!/usr/bin/env node
/**
 * Dev orchestrator for the sellable template repo.
 *
 * Starts only the Next.js dev server. Personal bot pollers and webhook helpers
 * are intentionally not part of this template.
 */

const { spawn } = require('child_process');
const http = require('http');
const net = require('net');

const DEV_WARMUP_PATHS = [
  '/',
  '/preview/os-desktop',
  '/preview/infinite-canvas',
  '/preview/spatial-gallery',
  '/preview/leafthrough',
  '/preview/depth-scroll',
];

function warmUrl(port, pathname) {
  return new Promise((resolve) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: pathname, timeout: 30000 },
      (res) => {
        res.resume();
        res.on('end', () => resolve());
      }
    );
    req.on('error', () => resolve());
    req.on('timeout', () => {
      req.destroy();
      resolve();
    });
  });
}

async function warmPreviewRoutes(port, isAlive) {
  if (!isAlive()) return;
  process.stdout.write('⏳ Memanaskan rute demo (/preview/*)...\n');
  await warmUrl(port, '/');
  if (!isAlive()) return;
  await Promise.all(
    DEV_WARMUP_PATHS.slice(1).map((pathname) => warmUrl(port, pathname))
  );
  if (isAlive()) {
    process.stdout.write('✓ Semua rute demo /preview/* siap (bebas HMR reload)\n');
  }
}

function shouldFilterKnownDevNotice(line) {
  return line.includes('The "middleware" file convention is deprecated. Please use "proxy" instead.');
}

function pipeFilteredOutput(stream, target, onLine) {
  let buffer = '';

  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!shouldFilterKnownDevNotice(line)) {
        target.write(`${line}\n`);
      }
      if (onLine) onLine(line);
    }
  });

  stream.on('end', () => {
    if (buffer && !shouldFilterKnownDevNotice(buffer)) {
      target.write(`${buffer}\n`);
    }
  });
}

function resolveNextCli() {
  try {
    return require.resolve('next/dist/bin/next');
  } catch {
    console.error(
      'Next.js belum terpasang dengan benar. Jalankan ulang `npm install` agar dependency sinkron.'
    );
    process.exit(1);
  }
}

function testBind(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', (err) => {
      if (err && (err.code === 'EADDRNOTAVAIL' || err.code === 'ENOTFOUND')) {
        return resolve(true);
      }
      resolve(false);
    });
    server.once('listening', () => {
      server.close(() => resolve(true));
    });
    server.listen(port, host);
  });
}

function testConnect(port, host) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const finalize = (occupied) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(occupied);
    };
    socket.setTimeout(400);
    socket.once('connect', () => finalize(true));
    socket.once('timeout', () => finalize(false));
    socket.once('error', () => finalize(false));
    socket.connect(port, host);
  });
}

async function isPortAvailable(port) {
  const [activeIpv4, activeIpv6] = await Promise.all([
    testConnect(port, '127.0.0.1'),
    testConnect(port, '::1'),
  ]);
  if (activeIpv4 || activeIpv6) {
    return false;
  }

  const [bindIpv4, bindIpv6] = await Promise.all([
    testBind(port, '0.0.0.0'),
    testBind(port, '::'),
  ]);
  return bindIpv4 && bindIpv6;
}

async function findPort() {
  const preferred = Number(process.env.PORT || 3000);
  const candidates = [preferred, 3001, 3002, 3100, 3101];

  for (const port of candidates) {
    if (await isPortAvailable(port)) return port;
  }

  throw new Error(`Tidak menemukan port kosong dari kandidat: ${candidates.join(', ')}`);
}

async function main() {
  const port = await findPort().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });

  const forwardedArgs = process.argv.slice(2);
  const hasBundlerFlag = forwardedArgs.some((arg) =>
    ['--webpack', '--turbopack', '--turbo'].includes(arg)
  );
  const defaultBundlerArgs = process.platform === 'win32' && !hasBundlerFlag ? ['--webpack'] : [];

  const child = spawn(
    process.execPath,
    [resolveNextCli(), 'dev', '-p', String(port), ...defaultBundlerArgs, ...forwardedArgs],
    {
      stdio: ['inherit', 'pipe', 'pipe'],
      windowsHide: true,
    }
  );

  let alive = true;
  let warmupStarted = false;
  pipeFilteredOutput(child.stdout, process.stdout, (line) => {
    if (warmupStarted || process.env.DEV_WARMUP === '0') return;
    if (line.includes('Ready in')) {
      warmupStarted = true;
      // Pre-kompilasi route `/` + `/preview/*` sekali saat dev server siap agar
      // klik pertama demo live tidak memicu kompilasi on-demand + full reload HMR.
      void warmPreviewRoutes(port, () => alive);
    }
  });
  pipeFilteredOutput(child.stderr, process.stderr);

  child.on('close', (code) => {
    alive = false;
    process.exit(code ?? 0);
  });
}

void main();
