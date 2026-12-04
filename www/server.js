#!/usr/bin/env node
/* ============================================================
   Kod Asistanı — yerel sunucu
   - Statik dosyaları sunar (telefon dahil aynı ağdan erişim)
   - /api/chat: yapay zekâ isteklerini güvenli biçimde iletir
     (CORS ve telefon→bilgisayar Ollama sorunlarını çözer)
   - HTTPS=1 ile otomatik kendinden imzalı sertifika üretir
   Bağımlılık yoktur. Çalıştır: node server.js
   ============================================================ */
"use strict";

const http = require("node:http");
const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { Readable } = require("node:stream");
const { execFileSync } = require("node:child_process");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY = 2 * 1024 * 1024;
const USE_HTTPS = /^(1|true|yes)$/i.test(process.env.HTTPS || "");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

const ALLOWED_HOSTS = new Set([
  "openrouter.ai",
  "api.openai.com",
  "api.groq.com",
  "api.together.xyz",
  "api.deepseek.com",
  "api.mistral.ai",
  "api.fireworks.ai",
  "api.perplexity.ai",
  "api.x.ai",
  "api.novita.ai",
  "api.hyperbolic.xyz",
]);

function isPrivateIPv4(host) {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
  const p = host.split(".").map(Number);
  if (p.some((n) => n < 0 || n > 255)) return false;
  return (
    p[0] === 10 ||
    p[0] === 127 ||
    (p[0] === 192 && p[1] === 168) ||
    (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
    (p[0] === 169 && p[1] === 254) ||
    p[0] === 0
  );
}

function hostAllowed(hostname) {
  if (!hostname) return false;
  const h = hostname.toLowerCase();
  if (process.env.ALLOW_ANY_HOST === "1") return true;
  if (ALLOWED_HOSTS.has(h)) return true;
  if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "[::1]") return true;
  if (h.endsWith(".local")) return true;
  if (isPrivateIPv4(h)) return true;
  return false;
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error("Gövde çok büyük"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // curl / yerel araçlar
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function handleProxy(req, res) {
  if (!sameOrigin(req)) {
    return sendJson(res, 403, { error: { message: "Origin izin verilmedi." } });
  }

  let payload;
  try {
    const raw = await readBody(req, MAX_BODY);
    payload = JSON.parse(raw.toString("utf8"));
  } catch (e) {
    return sendJson(res, e.status || 400, { error: { message: "Geçersiz istek gövdesi: " + e.message } });
  }

  const target = payload && payload.url;
  if (!target || typeof target !== "string") {
    return sendJson(res, 400, { error: { message: "url alanı zorunlu." } });
  }

  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return sendJson(res, 400, { error: { message: "Geçersiz url." } });
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return sendJson(res, 400, { error: { message: "Sadece http/https desteklenir." } });
  }
  if (parsed.username || parsed.password) {
    return sendJson(res, 400, { error: { message: "URL içinde kullanıcı bilgisi olamaz." } });
  }
  if (!hostAllowed(parsed.hostname)) {
    return sendJson(res, 400, {
      error: { message: "Bu adres izin listesinde değil: " + parsed.hostname + ". ALLOW_ANY_HOST=1 ile açabilirsin." },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 240000);
  res.on("close", () => {
    clearTimeout(timer);
    if (!res.writableEnded) controller.abort();
  });

  const headers = { "Content-Type": "application/json" };
  if (payload.apiKey && typeof payload.apiKey === "string") {
    headers["Authorization"] = "Bearer " + payload.apiKey;
  }
  if (parsed.hostname.indexOf("openrouter.ai") !== -1) {
    headers["HTTP-Referer"] = "http://" + (req.headers.host || "localhost");
    headers["X-Title"] = "Kod Asistani";
  }

  try {
    const upstream = await fetch(parsed.href, {
      method: "POST",
      headers,
      body: JSON.stringify(payload.body || {}),
      signal: controller.signal,
    });

    clearTimeout(timer);
    res.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });

    if (!upstream.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(upstream.body);
    nodeStream.on("error", () => {
      try { res.end(); } catch { /* yoksay */ }
    });
    nodeStream.pipe(res);
  } catch (e) {
    clearTimeout(timer);
    if (!res.headersSent) {
      sendJson(res, 502, {
        error: {
          message: (e && e.name === "AbortError")
            ? "Sağlayıcı zaman aşımına uğradı."
            : ("Sağlayıcıya ulaşılamadı: " + (e && e.message ? e.message : "bilinmeyen hata")),
        },
      });
    } else {
      try { res.end(); } catch { /* yoksay */ }
    }
  }
}

function serveStatic(req, res, pathname) {
  let rel = pathname;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return sendJson(res, 400, { error: { message: "Geçersiz yol." } });
  }

  if (rel === "/" || rel === "") rel = "/index.html";

  const filePath = path.resolve(ROOT, "." + rel);
  const rootWithSep = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
  if (filePath !== ROOT && !filePath.startsWith(rootWithSep)) {
    return sendJson(res, 403, { error: { message: "Yasak yol." } });
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      // Uzantısız yolları index.html'e düşür (kısayol /?mode=code gibi)
      if (!path.extname(rel)) {
        return serveFile(path.join(ROOT, "index.html"), req, res);
      }
      return sendJson(res, 404, { error: { message: "Bulunamadı: " + rel } });
    }
    serveFile(filePath, req, res, stat);
  });
}

function serveFile(filePath, req, res, stat) {
  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": ext === ".html" ? "no-cache" : "no-cache",
  };
  if (stat) headers["Content-Length"] = stat.size;

  if (req.method === "HEAD") {
    res.writeHead(200, headers);
    res.end();
    return;
  }

  res.writeHead(200, headers);
  const stream = fs.createReadStream(filePath);
  stream.on("error", () => { try { res.end(); } catch { /* yoksay */ } });
  stream.pipe(res);
}

function handler(req, res) {
  let pathname = "/";
  try {
    pathname = new URL(req.url, "http://localhost").pathname;
  } catch {
    return sendJson(res, 400, { error: { message: "Geçersiz istek." } });
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Origin": req.headers.origin || "*",
    });
    return res.end();
  }

  if (pathname.endsWith("/api/health")) {
    return sendJson(res, 200, { ok: true, proxy: true, version: 1 });
  }

  if (pathname.endsWith("/api/chat")) {
    if (req.method !== "POST") return sendJson(res, 405, { error: { message: "Sadece POST." } });
    return handleProxy(req, res);
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    return sendJson(res, 405, { error: { message: "Desteklenmeyen metot." } });
  }

  return serveStatic(req, res, pathname);
}

/* ---------- HTTPS sertifikası (isteğe bağlı) ---------- */
function localIPv4s() {
  const out = [];
  const ifs = os.networkInterfaces();
  Object.keys(ifs).forEach((name) => {
    (ifs[name] || []).forEach((i) => {
      if (i.family === "IPv4" && !i.internal) out.push(i.address);
    });
  });
  return out;
}

function ensureCerts() {
  const certPath = path.join(ROOT, "cert.pem");
  const keyPath = path.join(ROOT, "key.pem");
  if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    return { cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) };
  }

  const ips = ["127.0.0.1"].concat(localIPv4s());
  const san = ["DNS:localhost"].concat(ips.map((ip) => "IP:" + ip)).join(",");

  try {
    execFileSync("openssl", [
      "req", "-x509", "-newkey", "rsa:2048", "-nodes",
      "-keyout", keyPath, "-out", certPath,
      "-days", "825",
      "-subj", "/CN=kod-asistani.local",
      "-addext", "subjectAltName=" + san,
    ], { stdio: "ignore" });
    console.log("Kendinden imzalı sertifika üretildi (cert.pem, key.pem).");
    return { cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) };
  } catch (e) {
    console.error("HTTPS sertifikası üretilemedi (openssl gerekli):", e.message);
    return null;
  }
}

/* ---------- Başlat ---------- */
function start() {
  let server;
  const certs = USE_HTTPS ? ensureCerts() : null;

  if (USE_HTTPS && certs) {
    server = https.createServer(certs, handler);
  } else {
    server = http.createServer(handler);
  }

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error("\nHATA: " + PORT + " portu kullanımda. Farklı port: PORT=5000 node server.js\n");
    } else {
      console.error("Sunucu hatası:", err);
    }
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    const scheme = USE_HTTPS && certs ? "https" : "http";
    console.log("\n  Kod Asistanı çalışıyor ✦\n");
    console.log("  Bilgisayar : " + scheme + "://localhost:" + PORT);
    localIPv4s().forEach((ip) => {
      console.log("  Telefon    : " + scheme + "://" + ip + ":" + PORT + "   (aynı Wi-Fi)");
    });
    console.log("\n  Durdurmak için Ctrl+C.\n");
    if (scheme === "https") {
      console.log("  Not: Kendinden imzalı sertifika uyarısını telefondan bir kez kabul et.");
      console.log("  Böylece mikrofon (sesli giriş) de çalışır.\n");
    } else {
      console.log("  Not: Telefonda sesli giriş için HTTPS önerilir: HTTPS=1 node server.js\n");
    }
  });
}

start();
