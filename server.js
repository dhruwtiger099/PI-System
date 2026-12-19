import { createServer } from "node:http";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
/**
 * Extract a valid Google Drive folder ID from either a raw ID or Drive folder URL.
 */
export function extractDriveFolderId(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  const match = s.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  const id = match ? match[1] : s;
  return /^[a-zA-Z0-9_-]{10,120}$/.test(id) ? id : "";
}
export function sign(req, key) {
  const message = JSON.stringify({
    ...req,
    time: Date.now(),
    nonce: randomUUID(),
  });
  return {
    message,
    signature: createHmac("sha256", key).update(message).digest("base64"),
  };
}
export function makeServer({
  endpoint,
  key,
  driveFolderId = "",
  port = 5173,
  transport = fetch,
}) {
  const live = !!(endpoint || key);
  const folderId = extractDriveFolderId(driveFolderId);
  if (driveFolderId && !folderId)
    throw Error("Invalid .env. Check PMMPL_DRIVE_FOLDER_ID.");
  if (
    live &&
    (!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(
      endpoint,
    ) ||
      !/^[a-f0-9]{64}$/.test(key))
  )
    throw Error("Invalid .env. Check PMMPL_ENDPOINT and PMMPL_KEY.");
  const host = "127.0.0.1:" + port;
  return createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(body));
    };
    if (req.headers.host !== host) return send(403, { error: "Invalid host" });
    if (req.method === "GET" && req.url === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    if (req.method === "GET" && req.url === "/") {
      const html = readFileSync("PMMPL-React.html", "utf8").replace(
        'data-mode="preview"',
        live ? 'data-mode="server"' : 'data-mode="preview"',
      );
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Frame-Options": "DENY",
      });
      return res.end(html);
    }
    if (
      !live ||
      req.url !== "/api/workflow" ||
      req.method !== "POST" ||
      req.headers.origin !== "http://" + host ||
      req.headers["content-type"] !== "application/json"
    )
      return send(403, { error: "Unavailable" });
    try {
      let raw = "";
      req.setEncoding("utf8");
      for await (const c of req) {
        raw += c;
        if (raw.length > 10 * 1024 * 1024)
          return send(413, { error: "Request too large" });
      }
      const { method, payload } = JSON.parse(raw);
      if (!["loadOrders", "saveEntry"].includes(method))
        return send(400, { error: "Unknown action" });
      const signedPayload =
        method === "saveEntry" &&
        folderId &&
        payload &&
        typeof payload === "object"
          ? { ...payload, driveFolderId: payload.driveFolderId || folderId }
          : payload;
      const r = await transport(endpoint, {
        method: "POST",
        body: JSON.stringify(sign({ method, payload: signedPayload }, key)),
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(60000),
      });
      if (!r.ok) throw Error();
      const value = await r.json();
      if (!value.data && !value.error) throw Error();
      send(200, value);
    } catch {
      send(502, {
        error:
          "Cannot confirm sync. Check API_ONLY deployment, then refresh before retrying.",
      });
    }
  });
}
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const {
    PMMPL_ENDPOINT: endpoint,
    PMMPL_KEY: key,
    PMMPL_DRIVE_FOLDER_ID: driveFolderId,
  } = process.env;
  makeServer({ endpoint, key, driveFolderId }).listen(5173, "127.0.0.1", () =>
    console.log(
      (endpoint ? "Google Sheets" : "Local preview") +
        " · http://127.0.0.1:5173" +
        (driveFolderId ? " · Drive folder configured" : ""),
    ),
  );
}
