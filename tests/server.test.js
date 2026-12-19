import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readFileSync } from "node:fs";
import { createHmac, randomBytes } from "node:crypto";
import { sign, makeServer, extractDriveFolderId } from "../server.js";
test("Standalone React bridge authenticates reads and writes, rejects stale and unsigned changes", async () => {
  const key = randomBytes(32).toString("hex");
  const handler = runInNewContext(
    readFileSync("API_ONLY.gs", "utf8") +
    readFileSync("tests/mock.js", "utf8") +
    ";Utilities.Charset={UTF_8:1};Utilities.base64Encode=x=>x;Utilities.computeHmacSha256Signature=hmac;doPost",
    {
      hmac: (s, k) => createHmac("sha256", k).update(s).digest("base64"),
      PropertiesService: {
        getScriptProperties: () => ({ getProperty: () => key }),
      },
      ContentService: {
        MimeType: { JSON: "json" },
        createTextOutput: (s) => ({ setMimeType: () => JSON.parse(s) }),
      },
    },
  );
  const call = (contents) => handler({ postData: { contents } });
  assert.ok(call("{}").error);
  assert.ok(call(JSON.stringify(sign({ method: "loadOrders" }, "bad"))).error);
  assert.equal(
    extractDriveFolderId("https://drive.google.com/drive/folders/17KH1-r02tAq1VMINPJnbIWqJ6qN6eXzo?lfhs=2"),
    "17KH1-r02tAq1VMINPJnbIWqJ6qN6eXzo",
  );
  assert.throws(() =>
    makeServer({
      key,
      endpoint: "https://script.google.com/macros/s/mock/exec",
      driveFolderId: "bad",
    }),
  );
  const forwardedFolderIds = [];
  const port = 18354,
    origin = "http://127.0.0.1:" + port;
  const app = makeServer({
    key,
    driveFolderId: "https://drive.google.com/drive/folders/17KH1-r02tAq1VMINPJnbIWqJ6qN6eXzo?lfhs=2",
    port,
    endpoint: "https://script.google.com/macros/s/mock/exec",
    transport: async (url, options) => {
      const signed = JSON.parse(options.body);
      const inner = JSON.parse(signed.message);
      if (inner.method === "saveEntry") forwardedFolderIds.push(inner.payload?.driveFolderId);
      return {
        ok: true,
        json: () => call(options.body),
      };
    },
  });
  await new Promise((resolve) => app.listen(port, "127.0.0.1", resolve));
  try {
    const html = await (await fetch(origin)).text();
    assert.ok(html.includes('data-mode="server"') && !html.includes(key));
    const rpc = async (method, payload, source = origin) =>
      (
        await fetch(origin + "/api/workflow", {
          method: "POST",
          headers: { origin: source, "Content-Type": "application/json" },
          body: JSON.stringify({ method, payload }),
        })
      ).json();
    assert.ok((await rpc("loadOrders", null, "https://example.org")).error);
    const { data } = await rpc("loadOrders");
    const order = {
      id: "DO-123",
      date: "2025-01-01",
      party: "Test",
      po: "PO1",
      term: 1,
      advance: 100,
      qty: 10,
      rate: 10,
      retention: 0,
      product: "Steel",
    };
    const req = {
      kind: "Orders",
      id: order.id,
      f: order,
      revision: data.revision,
    };
    assert.equal((await rpc("saveEntry", req)).data.orders[0].id, "DO-123");
    assert.equal(forwardedFolderIds[0], "17KH1-r02tAq1VMINPJnbIWqJ6qN6eXzo");
    assert.ok((await rpc("saveEntry", req)).error);
  } finally {
    app.close();
  }
});
