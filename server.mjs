import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const IMAGE_DIR = path.join(PUBLIC_DIR, "images");

loadEnv(path.join(__dirname, ".env"));

const PORT = Number(process.env.PORT || 3000);
const TOKEN = process.env.PLATE_RECOGNIZER_TOKEN;
const API_URL = "https://api.platerecognizer.com/v1/plate-reader/";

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

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);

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

  const ext = path.extname(filePath).toLowerCase();
  const data = await readFile(filePath);
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": "no-cache",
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
