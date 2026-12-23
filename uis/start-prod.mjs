import { createReadStream } from "node:fs";
import { access, readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("./website/", import.meta.url)));
const applicationRoot = resolve(fileURLToPath(new URL("./application/", import.meta.url)));
const mimeTypes = {
  ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png",
  ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".webp": "image/webp",
  ".woff": "font/woff", ".woff2": "font/woff2",
};

function createStaticServer(directory, port, injectApiOrigin = false) {
 return createServer(async (req, res) => {
  const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
  const requestPath = pathname;
  let decodedPath;
  try { decodedPath = decodeURIComponent(requestPath); }
  catch { res.writeHead(400).end("Bad request"); return; }
  const candidate = resolve(directory, `.${decodedPath}`);
  if (candidate !== directory && !candidate.startsWith(`${directory}${sep}`)) {
    res.writeHead(403).end("Forbidden"); return;
  }
  let file = candidate;
  try {
    try {
      if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
      await access(file);
    } catch {
      throw new Error("Not found");
    }
    if (extname(file) === ".html") {
      const html = (await readFile(file, "utf8")).replace(
        "</head>", injectApiOrigin
          ? '<script>window.NEXOVA_API_URL = window.location.origin;</script>\n</head>'
          : "</head>",
      );
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html); return;
    }
    res.writeHead(200, { "content-type": mimeTypes[extname(file)] ?? "application/octet-stream" });
    if (req.method === "HEAD") res.end(); else createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end("Not found"); }
 }).listen(port, "0.0.0.0", () => console.log(`Static site listening on :${port}`));
}

const servers = [createStaticServer(root, 3000, true)];
const next = spawn("npm", ["run", "start"], {
  cwd: applicationRoot,
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: "3001",
    NEXT_TELEMETRY_DISABLED: "1",
  },
  stdio: "inherit",
});
next.on("exit", (code, signal) => {
  console.error(`Next.js frontend exited (${signal ?? code ?? "unknown"})`);
  process.exit(code ?? 1);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    servers.forEach((server) => server.close());
    next.kill(signal);
  });
}