// Agora desktop shell. Runs the bundled Agora web app from a custom agora://app/ origin.
// A custom, standard, secure scheme keeps fetch, IndexedDB model caching and localStorage working
// (file:// breaks those) and gives chats and downloaded models one stable origin between runs.
const { app, BrowserWindow, protocol, shell, session, Menu } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const APP_DIR = path.join(__dirname, '..', 'app');
const ORIGIN = 'agora://app';
const WEB_URL = 'https://xxnoelw.github.io/agora.bot';

// WebGPU is what runs Agora 1.0 (WebLLM). Chromium ships it on Windows; these switches make sure it is on
// everywhere and let it use the GPU even when the driver is on Chromium's block list.
app.commandLine.appendSwitch('enable-unsafe-webgpu');
app.commandLine.appendSwitch('enable-webgpu-developer-features');
app.commandLine.appendSwitch('enable-features', 'WebGPU,Vulkan,SharedArrayBuffer');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
if (process.env.AGORA_NO_SANDBOX === '1') app.commandLine.appendSwitch('no-sandbox');

protocol.registerSchemesAsPrivileged([
  { scheme: 'agora', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
};

function serve(request) {
  try {
    let pathname = decodeURIComponent(new URL(request.url).pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = path.normalize(path.join(APP_DIR, pathname));
    if (file !== APP_DIR && !file.startsWith(APP_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
    const body = fs.readFileSync(file);
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    return new Response(body, { status: 200, headers: { 'content-type': type, 'cache-control': 'no-cache' } });
  } catch (e) {
    return new Response('Not found', { status: 404 });
  }
}

function isInternal(url) {
  return url.startsWith(ORIGIN + '/') || url === ORIGIN;
}

function openExternal(url) {
  if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 420, minHeight: 560,
    title: 'Agora', backgroundColor: '#141414', show: false,
    icon: path.join(__dirname, '..', 'build-assets', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!isInternal(url)) openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!isInternal(url)) { event.preventDefault(); openExternal(url); }
  });
  win.loadURL(ORIGIN + '/index.html');
  return win;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(() => {
    protocol.handle('agora', serve);
    app.setAppUserModelId('io.github.xxnoelw.agora');
    Menu.setApplicationMenu(null);

    // OpenRouter asks for a referer. The agora:// origin is not a real site, so send the web address instead.
    session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://openrouter.ai/*'] }, (details, cb) => {
      const headers = { ...details.requestHeaders, 'HTTP-Referer': WEB_URL, 'X-Title': 'Agora' };
      cb({ requestHeaders: headers });
    });
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
      cb(['clipboard-sanitized-write', 'clipboard-read', 'notifications', 'fullscreen'].includes(permission));
    });

    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
