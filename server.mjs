import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

const root = process.cwd();
const host = process.env.HOST || "127.0.0.1";
const preferredPort = Number(process.env.PORT || 5173);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function isInsideRoot(filePath) {
  const resolvedRoot = resolve(root);
  return filePath === resolvedRoot || filePath.startsWith(`${resolvedRoot}${sep}`);
}

async function resolveFile(pathname) {
  const requestedPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  let filePath = resolve(root, decodeURIComponent(requestedPath));

  if (!isInsideRoot(filePath)) {
    return { status: 403 };
  }

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) {
      filePath = join(filePath, "index.html");
    }
    return { status: 200, filePath };
  } catch {
    return { status: 404 };
  }
}

function createApp() {
  return createServer(async (request, response) => {
    const url = new URL(request.url || "/", `http://${request.headers.host || host}`);
    const result = await resolveFile(url.pathname);

    if (result.status !== 200) {
      response.writeHead(result.status, { "Content-Type": "text/plain; charset=utf-8" });
      response.end(result.status === 403 ? "Forbidden" : "Not found");
      return;
    }

    try {
      const body = await readFile(result.filePath);
      const type = contentTypes[extname(result.filePath).toLowerCase()] || "application/octet-stream";
      response.writeHead(200, { "Content-Type": type });
      response.end(body);
    } catch {
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Internal server error");
    }
  });
}

function listen(port) {
  const server = createApp();

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE" && port < preferredPort + 20) {
      listen(port + 1);
      return;
    }

    console.error(error.message);
    process.exit(1);
  });

  server.listen(port, host, () => {
    console.log(`Portfolio rodando em http://${host}:${port}/`);
  });
}

listen(preferredPort);
