// Tiny static file server for local dev. No deps.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const ROOT = resolve(new URL(".", import.meta.url).pathname.replace(/^\//, ""));
const PORT = Number(process.env.PORT || 8765);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8",
  ".mjs":  "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png":  "image/png",
  ".jpg":  "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif":  "image/gif",
  ".svg":  "image/svg+xml",
  ".ico":  "image/x-icon",
  ".wav":  "audio/wav",
  ".mp3":  "audio/mpeg",
  ".txt":  "text/plain; charset=utf-8",
};

createServer(async (req, res) => {
  try {
    let urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (urlPath === "/" || urlPath === "") urlPath = "/index.html";
    const filePath = normalize(join(ROOT, urlPath));
    if (!filePath.startsWith(ROOT)) {
      res.statusCode = 403; res.end("Forbidden"); return;
    }
    let st;
    try { st = await stat(filePath); }
    catch { res.statusCode = 404; res.end("Not found: " + urlPath); return; }
    if (st.isDirectory()) {
      const idx = join(filePath, "index.html");
      try { await stat(idx); return serveFile(res, idx); }
      catch { res.statusCode = 404; res.end("Not found"); return; }
    }
    return serveFile(res, filePath);
  } catch (e) {
    res.statusCode = 500;
    res.end("Server error: " + e.message);
  }
}).listen(PORT, () => {
  console.log(`Alley Oop dev server: http://localhost:${PORT}/`);
});

async function serveFile(res, filePath) {
  const data = await readFile(filePath);
  const ext = extname(filePath).toLowerCase();
  res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.end(data);
}
