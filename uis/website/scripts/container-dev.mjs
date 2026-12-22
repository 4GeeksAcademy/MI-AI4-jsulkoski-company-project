import { createReadStream } from "node:fs";
import { access, readFile, stat } from "node:fs/promises";
import { createServer, request as httpRequest } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
};
const apiPrefixes = ["/applications", "/auth", "/users", "/profiles", "/api", "/docs", "/openapi.json"];

const server = createServer(async (incoming, outgoing) => {
  const pathname = new URL(incoming.url ?? "/", "http://localhost").pathname;
  if (apiPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    const headers = { ...incoming.headers, host: "backend:8000" };
    const upstream = httpRequest(
      { hostname: "backend", port: 8000, path: incoming.url, method: incoming.method, headers },
      (response) => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(outgoing);
      },
    );
    upstream.on("error", () => {
      if (!outgoing.headersSent) outgoing.writeHead(502, { "content-type": "application/json" });
      outgoing.end(JSON.stringify({ detail: "API is unavailable" }));
    });
    incoming.pipe(upstream);
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    outgoing.writeHead(400).end("Bad request");
    return;
  }
  const candidate = resolve(root, `.${decodedPath}`);
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) {
    outgoing.writeHead(403).end("Forbidden");
    return;
  }
  let file = candidate;
  try {
    if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
    await access(file);
    if (extname(file) === ".html") {
      const html = (await readFile(file, "utf8")).replace(
        "</head>",
        '<script>window.NEXOVA_API_URL = "";</script>\n</head>',
      );
      outgoing.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      outgoing.end(html);
      return;
    }
    outgoing.writeHead(200, { "content-type": mimeTypes[extname(file)] ?? "application/octet-stream" });
    if (incoming.method === "HEAD") outgoing.end();
    else createReadStream(file).pipe(outgoing);
  } catch {
    outgoing.writeHead(404).end("Not found");
  }
});

server.listen(Number(process.env.PORT ?? 3000), "0.0.0.0", () => {
  console.log(`Nexova Website listening on 0.0.0.0:${process.env.PORT ?? 3000} (API proxy -> backend:8000)`);
});
