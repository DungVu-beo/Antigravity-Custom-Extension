#!/usr/bin/env node
/**
 * Local Web Studio server for agy cua Dung (Antigravity Custom Theme).
 * Zero external dependencies — serves studio/index.html, manages config/assets,
 * syncs to Antigravity resources, and triggers CDP hot-reload.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const {
  REPO_ROOT,
  THEME_DIR,
  CSS_PATH,
  MEDIA_CSS_PATH,
  DEFAULT_STYLE,
  FONT_PRESETS,
  BG_EFFECT_STYLES,
  COMPOSER_EFFECT_STYLES,
  PRESETS,
  loadConfig,
  detectImageMeta,
  extractEmbeddedAssets,
  applyConfig,
  getPresetSummaries,
} = require("./apply_lumina_config");

const STUDIO_DIR = path.join(REPO_ROOT, "studio");
const REMIELLE_DIR = path.resolve(REPO_ROOT, "..", "gemini-remielle", "assets");
const DEFAULT_PORT = Number(process.env.AGY_STUDIO_PORT) || 4789;
const MAX_BODY_BYTES = 60 * 1024 * 1024;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".apng": "image/apng",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

function getAntigravityEnv() {
  const localApp = process.env.LOCALAPPDATA || "";
  const appData = process.env.APPDATA || "";
  const appDir = path.join(localApp, "Programs", "Antigravity");
  const resourcesPath = path.join(appDir, "resources");
  const asarPath = path.join(resourcesPath, "app.asar");
  const backupPath = path.join(resourcesPath, "app.asar.pixel-backup");
  const portFile = path.join(appData, "Antigravity", "DevToolsActivePort");
  return {
    appDir,
    resourcesPath,
    installed: Boolean(localApp && fs.existsSync(asarPath)),
    patched: Boolean(localApp && fs.existsSync(backupPath)),
    cdpPortFile: portFile,
    cdpActive: Boolean(appData && fs.existsSync(portFile)),
  };
}

function listRemielleAssets() {
  if (!fs.existsSync(REMIELLE_DIR)) return [];
  try {
    return fs
      .readdirSync(REMIELLE_DIR)
      .filter((f) => /\.gif$/i.test(f))
      .sort()
      .map((name) => {
        const full = path.join(REMIELLE_DIR, name);
        const st = fs.statSync(full);
        const base = name.replace(/\.gif$/i, "");
        return {
          name,
          label: base.charAt(0).toUpperCase() + base.slice(1),
          sizeKB: Math.round(st.size / 1024),
          url: `/api/remielle/${encodeURIComponent(name)}`,
        };
      });
  } catch {
    return [];
  }
}

function unwrapCssUrl(cssVal) {
  if (!cssVal) return null;
  const m = cssVal.match(/^url\("([\s\S]+)"\)$/);
  return m ? m[1] : cssVal;
}

function copyDirRecursive(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function httpGetJson(url, timeoutMs = 1500) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let data = "";
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error("CDP HTTP timeout"));
    });
    req.on("error", reject);
  });
}

function reloadCdpPage(wsUrl, timeoutMs = 1500) {
  return new Promise((resolve) => {
    if (typeof WebSocket !== "function") {
      resolve(false);
      return;
    }
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    try {
      const ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        try {
          ws.send(JSON.stringify({ id: 1, method: "Page.reload" }));
        } catch {
          finish(false);
          return;
        }
        setTimeout(() => {
          try {
            ws.close();
          } catch {}
          finish(true);
        }, 160);
      };
      ws.onerror = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

async function syncAndReloadAntigravity() {
  const env = getAntigravityEnv();
  let synced = false;
  let reloaded = false;
  let reloadedPages = 0;

  if (fs.existsSync(env.resourcesPath)) {
    const targetThemeDir = path.join(env.resourcesPath, "lumina-theme");
    copyDirRecursive(THEME_DIR, targetThemeDir);
    const staleBubbles = path.join(targetThemeDir, "bubbles");
    if (fs.existsSync(staleBubbles)) {
      try { fs.rmSync(staleBubbles, { recursive: true, force: true }); } catch {}
    }
    const activeCfgPath = path.join(env.resourcesPath, "active-theme.json");
    fs.writeFileSync(activeCfgPath, JSON.stringify({ theme: "lumina-theme", repoDir: REPO_ROOT }, null, 2), "utf8");
    synced = true;
  }

  if (env.cdpActive) {
    try {
      const rawPort = fs.readFileSync(env.cdpPortFile, "utf8").split(/\r?\n/)[0].trim();
      if (/^\d+$/.test(rawPort)) {
        const list = await httpGetJson(`http://127.0.0.1:${rawPort}/json`);
        const pages = Array.isArray(list)
          ? list.filter((x) => x.type === "page" && x.url && /^https?:/i.test(x.url) && x.webSocketDebuggerUrl)
          : [];
        if (pages.length > 0) {
          const results = await Promise.all(pages.map((p) => reloadCdpPage(p.webSocketDebuggerUrl)));
          reloadedPages = results.filter(Boolean).length;
          reloaded = reloadedPages > 0;
        }
      }
    } catch {
      reloaded = false;
    }
  }

  return {
    installed: env.installed,
    patched: env.patched,
    cdpActive: env.cdpActive,
    synced,
    reloaded,
    reloadedPages,
  };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body, "utf8"),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Payload too large (max 25MB)"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(new Error("Invalid JSON payload: " + err.message));
      }
    });
    req.on("error", reject);
  });
}

function openWindowsFileDialog(title) {
  return new Promise((resolve, reject) => {
    const safeTitle = String(title || "Choose Image").replace(/['"`$]/g, "");
    const psScript = [
      "Add-Type -AssemblyName System.Windows.Forms;",
      "$owner = New-Object System.Windows.Forms.Form;",
      "$owner.TopMost = $true;",
      "$dlg = New-Object System.Windows.Forms.OpenFileDialog;",
      `$dlg.Title = '${safeTitle}';`,
      "$dlg.Filter = 'Images & Animated (*.png;*.apng;*.jpg;*.jpeg;*.webp;*.gif;*.avif;*.svg;*.bmp)|*.png;*.apng;*.jpg;*.jpeg;*.webp;*.gif;*.avif;*.svg;*.bmp|All files (*.*)|*.*';",
      "$res = $dlg.ShowDialog($owner);",
      "$owner.Dispose();",
      "if ($res -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.FileName }",
    ].join(" ");

    execFile(
      "powershell.exe",
      ["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-Command", psScript],
      { timeout: 120000 },
      (err, stdout) => {
        if (err) {
          reject(err);
          return;
        }
        const selected = String(stdout || "").trim();
        resolve(selected || null);
      }
    );
  });
}

function resolveRemielleFile(filename) {
  const safe = path.basename(String(filename || ""));
  if (!/^[a-zA-Z0-9._-]+\.gif$/i.test(safe)) return null;
  const full = path.join(REMIELLE_DIR, safe);
  return fs.existsSync(full) ? full : null;
}

async function handleRequest(req, res) {
  const urlObj = new URL(req.url, "http://127.0.0.1");
  const pathname = urlObj.pathname;

  if (req.method === "GET" && (pathname === "/" || pathname === "/index.html")) {
    const htmlPath = path.join(STUDIO_DIR, "index.html");
    if (!fs.existsSync(htmlPath)) {
      res.writeHead(404);
      res.end("studio/index.html not found");
      return;
    }
    const content = fs.readFileSync(htmlPath);
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": content.length,
      "Cache-Control": "no-store",
    });
    res.end(content);
    return;
  }

  if (req.method === "GET" && pathname === "/bgEffects.js") {
    const fxPath = path.join(THEME_DIR, "bgEffects.js");
    if (!fs.existsSync(fxPath)) {
      res.writeHead(404);
      res.end("bgEffects.js not found");
      return;
    }
    const content = fs.readFileSync(fxPath);
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[".js"],
      "Content-Length": content.length,
      "Cache-Control": "no-store",
    });
    res.end(content);
    return;
  }

  if (req.method === "GET" && pathname === "/api/state") {
    const config = loadConfig();
    sendJson(res, 200, {
      config,
      presets: getPresetSummaries(),
      fontPresets: FONT_PRESETS,
      bgEffects: BG_EFFECT_STYLES,
      composerEffects: COMPOSER_EFFECT_STYLES,
      defaultStyle: DEFAULT_STYLE,
      antigravity: getAntigravityEnv(),
      remielleAssets: listRemielleAssets(),
    });
    return;
  }

  if (req.method === "GET" && pathname === "/api/assets") {
    const mediaCss = fs.existsSync(MEDIA_CSS_PATH) ? fs.readFileSync(MEDIA_CSS_PATH, "utf8") : "";
    const css = mediaCss ? "" : (fs.existsSync(CSS_PATH) ? fs.readFileSync(CSS_PATH, "utf8") : "");
    const assets = extractEmbeddedAssets(css, mediaCss);
    const isAnimUrl = (cssVal) => {
      const rawVal = unwrapCssUrl(cssVal);
      if (!rawVal) return false;
      const m = rawVal.match(/^data:([^;,]+);base64,([\s\S]+)$/i);
      if (!m) return false;
      try {
        const meta = detectImageMeta(Buffer.from(m[2], "base64"), "", m[1]);
        return Boolean(meta && meta.animated);
      } catch {
        return false;
      }
    };
    const verSource = fs.existsSync(MEDIA_CSS_PATH) ? MEDIA_CSS_PATH : CSS_PATH;
    const ver = fs.existsSync(verSource) ? Math.floor(fs.statSync(verSource).mtimeMs) : Date.now();
    sendJson(res, 200, {
      wallpaper: assets.wallpaper ? `/api/current-asset/wallpaper?v=${ver}` : null,
      userAvatar: assets.userAvatar ? `/api/current-asset/userAvatar?v=${ver}` : null,
      agentAvatar: assets.agentAvatar ? `/api/current-asset/agentAvatar?v=${ver}` : null,
      animated: {
        wallpaper: isAnimUrl(assets.wallpaper),
        userAvatar: isAnimUrl(assets.userAvatar),
        agentAvatar: isAnimUrl(assets.agentAvatar),
      },
    });
    return;
  }

  if (req.method === "GET" && pathname.startsWith("/api/current-asset/")) {
    const key = decodeURIComponent(pathname.slice("/api/current-asset/".length));
    if (!["wallpaper", "userAvatar", "agentAvatar"].includes(key)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const mediaCss = fs.existsSync(MEDIA_CSS_PATH) ? fs.readFileSync(MEDIA_CSS_PATH, "utf8") : "";
    const css = mediaCss ? "" : (fs.existsSync(CSS_PATH) ? fs.readFileSync(CSS_PATH, "utf8") : "");
    const assets = extractEmbeddedAssets(css, mediaCss);
    const rawVal = unwrapCssUrl(assets[key]);
    if (!rawVal || !rawVal.startsWith("data:")) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const b64Match = rawVal.match(/^data:([^;,]+);base64,([\s\S]+)$/);
    if (b64Match) {
      const buf = Buffer.from(b64Match[2], "base64");
      res.writeHead(200, {
        "Content-Type": b64Match[1],
        "Content-Length": buf.length,
        "Cache-Control": "no-store",
      });
      res.end(buf);
      return;
    }
    const utfMatch = rawVal.match(/^data:([^;,]+),([\s\S]+)$/);
    if (utfMatch) {
      const buf = Buffer.from(decodeURIComponent(utfMatch[2]), "utf8");
      res.writeHead(200, {
        "Content-Type": utfMatch[1],
        "Content-Length": buf.length,
        "Cache-Control": "no-store",
      });
      res.end(buf);
      return;
    }
    res.writeHead(404);
    res.end("Unsupported asset format");
    return;
  }

  if (req.method === "GET" && pathname.startsWith("/api/default-asset/")) {
    const key = decodeURIComponent(pathname.slice("/api/default-asset/".length));
    const map = {
      wallpaper: { file: "wallpaper.jpg", mime: "image/jpeg" },
      userAvatar: { file: "userAvatar.jpg", mime: "image/jpeg" },
      agentAvatar: { file: "agentAvatar.webp", mime: "image/webp" },
    };
    const info = map[key];
    const full = info ? path.join(THEME_DIR, "default-assets", info.file) : null;
    if (!full || !fs.existsSync(full)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": info.mime,
      "Cache-Control": "public, max-age=3600",
    });
    fs.createReadStream(full).pipe(res);
    return;
  }

  if (req.method === "GET" && pathname.startsWith("/api/remielle/")) {
    const fname = decodeURIComponent(pathname.slice("/api/remielle/".length));
    const full = resolveRemielleFile(fname);
    if (!full) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[".gif"],
      "Cache-Control": "public, max-age=3600",
    });
    fs.createReadStream(full).pipe(res);
    return;
  }

  if (req.method === "POST" && pathname === "/api/apply") {
    try {
      const body = await readJsonBody(req);
      const cfgIn = body.config && typeof body.config === "object" ? body.config : {};
      const opts = {
        baseConfig: loadConfig(),
        dark: cfgIn.dark,
        light: cfgIn.light,
        style: cfgIn.style,
        loading: cfgIn.loading,
        wallpaperPos: cfgIn.wallpaperPosition,
        agentBgStops: cfgIn.agentAvatar && cfgIn.agentAvatar.bgStops,
        agentIconStops: cfgIn.agentAvatar && cfgIn.agentAvatar.iconStops,
      };
      if (cfgIn.preset && PRESETS[cfgIn.preset]) {
        opts.baseConfig.preset = cfgIn.preset;
      }

      if (body.wallpaperAction === "none") opts.noWallpaper = true;
      else if (body.wallpaperAction === "default") opts.wallpaper = "DEFAULT";
      else if (body.wallpaperAction === "upload" && body.wallpaperDataUrl) opts.wallpaper = body.wallpaperDataUrl;

      if (body.userAvatarAction === "none") opts.userAvatar = "NONE";
      else if (body.userAvatarAction === "default") opts.userAvatar = "DEFAULT";
      else if (body.userAvatarAction === "remielle" && body.remielleUserFile) {
        const full = resolveRemielleFile(body.remielleUserFile);
        if (!full) throw new Error("Remielle GIF not found: " + body.remielleUserFile);
        opts.userAvatar = full;
      } else if (body.userAvatarAction === "upload" && body.userAvatarDataUrl) {
        opts.userAvatar = body.userAvatarDataUrl;
      }

      if (body.agentAvatarAction === "none") opts.agentAvatar = "NONE";
      else if (body.agentAvatarAction === "default") opts.agentAvatar = "DEFAULT";
      else if (body.agentAvatarAction === "svg_star") opts.agentAvatar = "SVG_STAR";
      else if (body.agentAvatarAction === "remielle" && body.remielleAgentFile) {
        const full = resolveRemielleFile(body.remielleAgentFile);
        if (!full) throw new Error("Remielle GIF not found: " + body.remielleAgentFile);
        opts.agentAvatar = full;
      } else if (body.agentAvatarAction === "upload" && body.agentAvatarDataUrl) {
        opts.agentAvatar = body.agentAvatarDataUrl;
      }

      const applied = applyConfig(opts);
      const syncStatus = body.reload === false
        ? { synced: false, reloaded: false, ...getAntigravityEnv() }
        : await syncAndReloadAntigravity();

      sendJson(res, 200, {
        ok: true,
        config: applied.config,
        cssBytes: applied.cssBytes,
        braces: `${applied.openBraces}/${applied.closeBraces}`,
        ...syncStatus,
      });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (req.method === "POST" && pathname === "/api/reload") {
    try {
      const syncStatus = await syncAndReloadAntigravity();
      sendJson(res, 200, { ok: true, ...syncStatus });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message });
    }
    return;
  }

  if (req.method === "POST" && pathname === "/api/pick-file") {
    try {
      const body = await readJsonBody(req);
      const selected = await openWindowsFileDialog(body.title || "Choose Image");
      if (!selected || !fs.existsSync(selected)) {
        sendJson(res, 200, { ok: true, cancelled: true });
        return;
      }
      const ext = path.extname(selected).toLowerCase();
      const mimeMap = {
        ".png": "image/png",
        ".apng": "image/apng",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".gif": "image/gif",
        ".avif": "image/avif",
        ".bmp": "image/bmp",
        ".svg": "image/svg+xml",
      };
      const fallbackMime = mimeMap[ext];
      if (!fallbackMime) {
        sendJson(res, 400, { ok: false, error: `Unsupported file type: ${ext}` });
        return;
      }
      const raw = fs.readFileSync(selected);
      const meta = detectImageMeta(raw, ext, fallbackMime);
      const resolvedMime = (meta && meta.mime) || fallbackMime;
      const dataUrl = ext === ".svg"
        ? `data:image/svg+xml,${encodeURIComponent(raw.toString("utf8"))}`
        : `data:${resolvedMime};base64,${raw.toString("base64")}`;
      sendJson(res, 200, {
        ok: true,
        cancelled: false,
        fileName: path.basename(selected),
        filePath: selected,
        isAnimated: Boolean(meta && meta.animated),
        dataUrl,
      });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message });
    }
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
}

function startServer(port = DEFAULT_PORT, remainingTries = 10) {
  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      console.error("[studio] unhandled request error:", err);
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: err.message });
    });
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE" && remainingTries > 0) {
      startServer(port + 1, remainingTries - 1);
    } else {
      console.error("[studio] failed to start:", err.message);
      process.exit(1);
    }
  });

  server.listen(port, "127.0.0.1", () => {
    const url = `http://127.0.0.1:${port}`;
    console.log(`STUDIO_URL=${url}`);
    console.log(`[studio] agy cua Dung Studio running at ${url}`);
    if (process.argv.includes("--open")) {
      execFile("cmd.exe", ["/c", "start", "", url], () => {});
    }
  });
}

if (require.main === module) {
  const argPort = process.argv.find((a) => /^\d{4,5}$/.test(a));
  startServer(argPort ? Number(argPort) : DEFAULT_PORT);
}

module.exports = { startServer, syncAndReloadAntigravity, getAntigravityEnv };
