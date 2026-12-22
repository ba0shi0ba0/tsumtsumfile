import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, join, normalize, relative } from "node:path";
import { pipeline } from "node:stream";
import { createGzip } from "node:zlib";

const root = normalize(join(import.meta.dirname, ".."));
const port = Number(process.env.PORT || 8765);
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".wav": "audio/wav",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2"
};

const compressibleExtensions = new Set([".css", ".html", ".js", ".json", ".mjs", ".svg", ".txt", ".webmanifest"]);

function isInsideRoot(filePath) {
  const rel = relative(root, filePath);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const filePath = normalize(join(root, relativePath));
    if (!isInsideRoot(filePath)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const info = await stat(filePath);
    if (!info.isFile()) {
      throw new Error("Not a file");
    }
    const extension = extname(filePath).toLowerCase();
    const etag = `W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
    const headers = {
      "Content-Type": contentTypes[extension] || "application/octet-stream",
      "Cache-Control": "no-cache",
      ETag: etag,
      Vary: "Accept-Encoding"
    };
    if (request.headers["if-none-match"] === etag) {
      response.writeHead(304, headers).end();
      return;
    }
    const onStreamError = (error) => {
      if (!error) return;
      if (!response.headersSent) {
        response.writeHead(500).end("Internal Server Error");
      } else if (!response.destroyed) {
        response.destroy(error);
      }
    };
    const acceptsGzip = /(?:^|,)\s*gzip\s*(?:,|$)/i.test(request.headers["accept-encoding"] || "");
    if (acceptsGzip && compressibleExtensions.has(extension)) {
      headers["Content-Encoding"] = "gzip";
      response.writeHead(200, headers);
      pipeline(createReadStream(filePath), createGzip(), response, onStreamError);
      return;
    }
    response.writeHead(200, headers);
    pipeline(createReadStream(filePath), response, onStreamError);
  } catch (error) {
    if (!response.headersSent) {
      response.writeHead(404).end("Not found");
    } else if (!response.destroyed) {
      response.end();
    }
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`TsumTsum dev server: http://127.0.0.1:${port}`);
});
