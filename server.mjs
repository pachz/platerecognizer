import { createServer } from "node:http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const IMAGE_DIR = path.join(PUBLIC_DIR, "images");
const LOGIN_PAGE = path.join(__dirname, "gate", "login.html");

loadEnv(path.join(__dirname, ".env"));

const PORT = Number(process.env.PORT || 3000);
const TOKEN = process.env.PLATE_RECOGNIZER_TOKEN;
const GATE_PASSWORD = process.env.GATE_PASSWORD;
const API_URL = "https://api.platerecognizer.com/v1/plate-reader/";
const SESSION_COOKIE = "pr_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;

const IMAGES = {
  "mercedes-uk": "01-mercedes-uk.jpg",
  "rolls-royce": "02-rolls-royce.jpg",
  "parking-lot": "03-parking-lot.jpg",
  "two-vans": "04-two-vans.jpg",
  "toyota-86": "05-toyota-86.jpg",
  "bmw-new-york": "06-bmw-new-york.jpg",
  "dutch-police": "07-dutch-police.jpg",
  "ford-taunus": "08-ford-taunus.jpg",
  "singapore-focus": "09-singapore-focus.jpg",
  "camaro-dubai": "10-camaro-dubai.jpg",
  "amg-kuwait": "11-amg-kuwait.jpg",
  "i10-kuwait": "12-i10-kuwait.jpg",
  "jeep-kuwait": "13-jeep-kuwait.jpg",
  "ktm-kuwait": "14-ktm-kuwait.jpg",
  "mazda-kuwait": "15-mazda-kuwait.jpg",
  "mercedes-kuwait": "16-mercedes-kuwait.jpg",
  "mazda-private-kuwait": "17-mazda-private-kuwait.jpg",
  "sedan-kuwait": "18-sedan-kuwait.jpg",
  "pontiac-kuwait": "19-pontiac-kuwait.jpg",
  "gmc-kuwait": "20-gmc-kuwait.jpg",
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

if (!TOKEN) {
  console.error("Missing PLATE_RECOGNIZER_TOKEN in .env");
  process.exit(1);
}

if (!GATE_PASSWORD) {
  console.error("Missing GATE_PASSWORD in .env");
  process.exit(1);
}

const sessions = new Map();
const loginAttempts = new Map();

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const authed = isAuthenticated(req);

    if (req.method === "POST" && url.pathname === "/api/login") {
      await handleLogin(req, res);
      return;
    }

    if ((req.method === "GET" || req.method === "HEAD") && url.pathname === "/login") {
      if (authed) {
        redirect(res, "/");
        return;
      }
      await serveFile(LOGIN_PAGE, req.method === "HEAD", res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/logout") {
      handleLogout(req, res);
      return;
    }

    if (!authed) {
      denyUnauthenticated(req, res, url);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/recognize") {
      await handleRecognize(req, res);
      return;
    }

    if (req.method === "GET" || req.method === "HEAD") {
      await serveStatic(url.pathname, req.method === "HEAD", res);
      return;
    }

    sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    console.error(error);
    sendJson(res, 500, { error: "Unexpected server error" });
  }
});

server.listen(PORT, () => {
  console.log(`Plate Recognizer PoC running at http://localhost:${PORT}`);
});

function denyUnauthenticated(req, res, url) {
  const wantsHtml =
    url.pathname === "/" ||
    (req.headers.accept || "").includes("text/html");

  if ((req.method === "GET" || req.method === "HEAD") && wantsHtml) {
    redirect(res, "/login");
    return;
  }

  sendJson(res, 401, { error: "Unauthorized" });
}

async function handleLogin(req, res) {
  const ip = clientIp(req);
  if (isRateLimited(ip)) {
    sendJson(res, 429, { error: "Too many attempts. Try again later." });
    return;
  }

  const body = await readJson(req);
  const password = typeof body?.password === "string" ? body.password : "";

  if (!passwordsMatch(password, GATE_PASSWORD)) {
    recordFailedAttempt(ip);
    await sleep(350);
    sendJson(res, 401, { error: "Wrong password" });
    return;
  }

  loginAttempts.delete(ip);
  const sessionId = randomBytes(32).toString("hex");
  sessions.set(sessionId, { expires: Date.now() + SESSION_TTL_MS });
  setSessionCookie(res, sessionId);
  sendJson(res, 200, { ok: true });
}

function handleLogout(req, res) {
  const sessionId = readCookie(req, SESSION_COOKIE);
  if (sessionId) sessions.delete(sessionId);
  clearSessionCookie(res);
  sendJson(res, 200, { ok: true });
}

async function handleRecognize(req, res) {
  const body = await readJson(req);
  const imageId = typeof body?.imageId === "string" ? body.imageId : "";
  const filename = IMAGES[imageId];

  if (!filename) {
    sendJson(res, 400, { error: "Unknown image" });
    return;
  }

  const filePath = path.join(IMAGE_DIR, filename);
  const bytes = await readFile(filePath);
  const form = new FormData();
  form.append("upload", new Blob([bytes], { type: "image/jpeg" }), filename);
  form.append("mmc", "false");

  const apiResponse = await fetch(API_URL, {
    method: "POST",
    headers: { Authorization: `Token ${TOKEN}` },
    body: form,
  });

  const payload = await apiResponse.json().catch(() => ({}));

  if (!apiResponse.ok) {
    const message =
      payload?.detail ||
      payload?.error ||
      payload?.message ||
      `Plate Recognizer returned HTTP ${apiResponse.status}`;
    sendJson(res, apiResponse.status, { error: message });
    return;
  }

  sendJson(res, 200, {
    imageId,
    filename,
    processingTime: payload.processing_time ?? null,
    imageWidth: payload.image_width ?? null,
    imageHeight: payload.image_height ?? null,
    results: (payload.results || []).map((result) => ({
      plate: result.plate,
      score: result.score,
      dscore: result.dscore,
      region: result.region?.code ?? null,
      regionScore: result.region?.score ?? null,
      vehicleType: result.vehicle?.type ?? null,
      box: result.box ?? null,
      candidates: (result.candidates || []).slice(0, 3),
    })),
  });
}

async function serveStatic(urlPath, headOnly, res) {
  const relative = urlPath === "/" ? "/index.html" : urlPath;
  const decoded = decodeURIComponent(relative);
  const filePath = path.normalize(path.join(PUBLIC_DIR, decoded));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  if (!existsSync(filePath) || !(await stat(filePath)).isFile()) {
    sendJson(res, 404, { error: "Not found" });
    return;
  }

  await serveFile(filePath, headOnly, res);
}

async function serveFile(filePath, headOnly, res) {
  const ext = path.extname(filePath).toLowerCase();
  const data = await readFile(filePath);
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  res.end(headOnly ? undefined : data);
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(data);
}

function redirect(res, location) {
  res.writeHead(302, {
    Location: location,
    "Cache-Control": "no-store",
  });
  res.end();
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

function loadEnv(filePath) {
  if (!existsSync(filePath)) return;
  const text = readFileSync(filePath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

function isAuthenticated(req) {
  pruneSessions();
  const sessionId = readCookie(req, SESSION_COOKIE);
  if (!sessionId) return false;
  const session = sessions.get(sessionId);
  if (!session || session.expires < Date.now()) {
    sessions.delete(sessionId);
    return false;
  }
  return true;
}

function passwordsMatch(input, expected) {
  const left = createHash("sha256").update(input).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    if (key === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return "";
}

function setSessionCookie(res, sessionId) {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${sessionId}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
  );
}

function clientIp(req) {
  return req.socket.remoteAddress || "unknown";
}

function isRateLimited(ip) {
  const entry = loginAttempts.get(ip);
  if (!entry) return false;
  if (entry.resetAt < Date.now()) {
    loginAttempts.delete(ip);
    return false;
  }
  return entry.count >= LOGIN_MAX_ATTEMPTS;
}

function recordFailedAttempt(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return;
  }
  entry.count += 1;
}

function pruneSessions() {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (session.expires < now) sessions.delete(id);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
