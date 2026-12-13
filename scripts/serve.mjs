// Local-only review page. Serves review/index.html and data/review.json, and saves your
// picks to data/decisions.json on every change. Listens on 127.0.0.1 only; nothing leaves this Mac.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!fs.existsSync(path.join(root, "data", "review.json"))) {
  console.error("No data yet. Run: npm run export");
  process.exit(1);
}
const decisionsFile = path.join(root, "data", "decisions.json");
const port = Number(process.env.PORT || 4455);

const send = (res, status, type, body) => {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  res.end(body);
};

const server = http.createServer((req, res) => {
  // Only this page may call the API: blocks other sites open in the browser from reading contacts.
  const origin = req.headers.origin;
  if (origin && origin !== `http://127.0.0.1:${port}`) return send(res, 403, "text/plain", "forbidden");
  if (req.headers.host !== `127.0.0.1:${port}`) return send(res, 403, "text/plain", "forbidden");

  if (req.method === "GET" && req.url === "/") {
    return send(res, 200, "text/html; charset=utf-8", fs.readFileSync(path.join(root, "review", "index.html")));
  }
  if (req.method === "GET" && req.url === "/review.json") {
    return send(res, 200, "application/json", fs.readFileSync(path.join(root, "data", "review.json")));
  }
  if (req.method === "GET" && req.url === "/decisions.json") {
    return send(res, 200, "application/json", fs.existsSync(decisionsFile) ? fs.readFileSync(decisionsFile) : "{}");
  }
  if (req.method === "POST" && req.url === "/decisions.json") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const parsed = JSON.parse(body);
        const tmp = `${decisionsFile}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(parsed, null, 1), { mode: 0o600 });
        fs.renameSync(tmp, decisionsFile);
        send(res, 200, "application/json", '{"ok":true}');
      } catch {
        send(res, 400, "application/json", '{"ok":false}');
      }
    });
    return;
  }
  send(res, 404, "text/plain", "not found");
});

server.listen(port, "127.0.0.1", () => console.log(`review page: http://127.0.0.1:${port}`));
