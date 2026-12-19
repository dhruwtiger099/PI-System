import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
test("Collections accepts Type Of PI references and validates their remaining balance", () => {
  const api = runInNewContext(readFileSync("backend.gs", "utf8") +
    readFileSync("tests/mock.js", "utf8") + ";({saveEntry,loadOrders})");
  let snap = api.loadOrders();
  const save = (kind, f) => {
    snap = api.saveEntry({ id: "DO-PART", kind, f: { date: "2025-01-01", ...f }, revision: snap.revision });
  };
  save("Orders", { id: "DO-PART", po: "PO-PART", party: "Steel", product: "Bricks", qty: 2, rate: 100, term: 0, advance: 20, retention: 0 });
  save("parts", { type: "PR", qty: 1, amount: 118 });
  const ref = snap.orders[0].parts[0].id;
  save("pay", { ref, amount: 90, tds: 10, mode: "RTGS", utr: "UTR-PART", strictPay: true });
  assert.equal(snap.orders[0].pay[0].ref, ref);
  assert.throws(() => save("pay", { ref, amount: 19, tds: 0, mode: "RTGS", utr: "UTR-OVER", strictPay: true }), /Check document balance/);
  save("pay", { ref, amount: 18, tds: 0, mode: "RTGS", utr: "UTR-FINAL", strictPay: true });
  assert.equal(snap.orders[0].pay.length, 2);
});
test("Bound script round trip, concurrency and limits", () => {
  const api = runInNewContext(
    readFileSync("backend.gs", "utf8") +
    readFileSync("tests/mock.js", "utf8") +
    ";({saveEntry,loadOrders,tables})",
  );
  let snap = api.loadOrders();
  const id = "DO-123",
    date = "2025-01-01";
  const save = (kind, f) => {
    snap = api.saveEntry({
      id,
      kind,
      f: { date, ...f },
      revision: snap.revision,
    });
  };
  const before = snap.revision;
  const order = {
    id,
    po: "0009",
    party: "Steel",
    product: "Bricks",
    qty: 2,
    rate: 100,
    term: 0,
    advance: 20,
    retention: 0,
  };
  assert.throws(() => save("Orders", { ...order, party: "=1+1" }));
  save("Orders", order);
  assert.throws(() => api.saveEntry({ revision: before }), /Data changed/);
  assert.throws(() => save("Orders", order));
  save("parts", { type: "PI", qty: 1, amount: 118 });
  assert.throws(() =>
    save("docs", {
      type: "PI",
      part: "PPI-1001",
      amount: 118,
      uniqueNo: id,
      partyPo: "0009",
      partyName: "Steel",
      paymentType: "Invalid",
      qty: 1,
      lastDate: "2025-01-10",
    }),
  );
  assert.throws(() =>
    save("docs", {
      type: "PI",
      part: "PPI-1001",
      amount: 118,
      uniqueNo: id,
      partyPo: "0009",
      partyName: "Steel",
      paymentType: "Part Payment",
      qty: 1,
      lastDate: "2025-01-10",
      file: { name: "bad.exe", type: "application/x-msdownload", data: "QQ==" },
    }),
  );
  save("docs", {
    type: "PI",
    part: "PPI-1001",
    amount: 118,
    uniqueNo: id,
    partyPo: "0009",
    partyName: "Steel",
    paymentType: "Part Payment",
    qty: 1,
    lastDate: "2025-01-10",
    file: { name: "PI-copy.pdf", type: "application/pdf", data: "JVBERi0=" },
  });
  assert.equal(api.tables.Documents[1][8], undefined);
  save("pay", { ref: "PI-1002", amount: 90, tds: 10, mode: "NEFT" });
  assert.throws(() =>
    save("pay", {
      ref: "PI-1002",
      amount: 10,
      tds: 0,
      mode: "Cheque",
      utr: "CHQ-1",
      strictPay: true,
    }),
  );
  assert.throws(() =>
    save("pay", {
      ref: "PI-1002",
      amount: 10,
      tds: 0,
      mode: "RTGS",
      strictPay: true,
    }),
  );
  save("pay", {
    ref: "PI-1002",
    amount: 10,
    tds: 0,
    mode: "Cheque",
    utr: "CHQ-1",
    file: { name: "cheque.jpg", type: "image/jpeg", data: "/9j/4AAQ" },
    strictPay: true,
  });
  assert.throws(() =>
    save("pay", { ref: "PI-1002", amount: 20, tds: 0, mode: "NEFT" }),
  );
  save("ship", { qty: 2 });
  assert.throws(() => save("ship", { qty: 1 }));
  const x = api.loadOrders().orders[0];
  assert.equal(x.complete, date);
  assert.equal(x.po, "0009");
  assert.equal(x.pay[0].tds, 10);
  assert.equal(x.pay[1].utr, "CHQ-1");
  assert.equal(
    x.pay[1].link,
    "https://drive.google.com/file/d/cheque.jpg/view",
  );
  assert.equal(x.docs[0].id, "PI-1002");
  assert.equal(x.docs[0].uniqueNo, id);
  assert.equal(x.docs[0].partyPo, "0009");
  assert.equal(x.docs[0].partyName, "Steel");
  assert.equal(x.docs[0].paymentType, "Part Payment");
  assert.equal(x.docs[0].qty, 1);
  assert.equal(x.docs[0].lastDate, "2025-01-10");
  assert.equal(
    x.docs[0].link,
    "https://drive.google.com/file/d/PI-copy.pdf/view",
  );
  assert.equal(snap.timings.length, 4);
  const advId = "DO-124";
  snap = api.saveEntry({
    id: advId,
    kind: "Orders",
    f: { ...order, date, id: advId, firm: "Madhya", term: 1, advance: 100 },
    revision: snap.revision,
  });
  assert.equal(snap.orders[0].firm, "Madhya");
  snap = api.saveEntry({
    id: advId,
    kind: "pay",
    f: { date, amount: 236, tds: 0, mode: "RTGS", utr: "UTR-1" },
    revision: snap.revision,
  });
  snap = api.saveEntry({
    id: advId,
    kind: "parts",
    f: { date, type: "PI", qty: 2, amount: 236 },
    revision: snap.revision,
  });
  assert.equal(snap.orders[0].parts.length, 1);

  const colId = "DO-125";
  snap = api.saveEntry({
    id: colId,
    kind: "Orders",
    f: {
      ...order,
      date,
      id: colId,
      firm: "Purab",
      po: "PO-COL-125",
      file: { name: "so-copy.pdf", type: "application/pdf", data: "JVBERi0=" },
    },
    revision: snap.revision,
  });
  assert.equal(
    snap.orders.find((o) => o.id === colId).link,
    "https://drive.google.com/file/d/so-copy.pdf/view",
  );
  snap = api.saveEntry({
    id: colId,
    kind: "pay",
    f: {
      date,
      amount: 200,
      tds: 36,
      partyPo: "PO-COL-125",
      transport: 1500,
      mode: "UPI",
      paymentType: "Part Payment",
      gstType: "Without GST",
      file: { name: "receipt.pdf", type: "application/pdf", data: "JVBERi0=" },
    },
    revision: snap.revision,
  });
  const colOrder = snap.orders.find((o) => o.id === colId);
  assert.equal(colOrder.pay.length, 1);
  assert.equal(colOrder.pay[0].partyPo, "PO-COL-125");
  assert.equal(colOrder.pay[0].transport, 1500);
  assert.equal(colOrder.pay[0].mode, "UPI");
  assert.equal(colOrder.pay[0].paymentType, "Part Payment");
  assert.equal(colOrder.pay[0].gstType, "Without GST");
  assert.equal(colOrder.pay[0].tds, 36);
  assert.equal(colOrder.pay[0].link, "https://drive.google.com/file/d/receipt.pdf/view");

  const dupDoKey = "DO-831-2";
  snap = api.saveEntry({
    id: dupDoKey,
    kind: "Orders",
    f: {
      ...order,
      date,
      id: dupDoKey,
      doNo: "DO-831",
      po: "5000017196",
      product: "Pasheat A",
      qty: 1000,
      rate: 50,
      firm: "Purab",
      gstin: "19AACCR7183E1Z6",
      manager: "Vijay Kumar Singh",
      alumina: "82-84%",
    },
    revision: snap.revision,
  });
  const savedDo = snap.orders.find((o) => o.id === dupDoKey);
  assert.equal(savedDo.doNo, "DO-831");
  assert.equal(savedDo.po, "5000017196");
  assert.equal(savedDo.gstin, "19AACCR7183E1Z6");
  assert.equal(savedDo.manager, "Vijay Kumar Singh");
  assert.equal(savedDo.alumina, "82-84%");

  snap = api.saveEntry({
    id: dupDoKey,
    kind: "orderLink",
    f: {
      date,
      po: "5000017196",
      file: { name: "new-po.pdf", type: "application/pdf", data: "JVBERi0=" },
    },
    revision: snap.revision,
  });
  assert.equal(
    snap.orders.find((o) => o.id === dupDoKey).link,
    "https://drive.google.com/file/d/new-po.pdf/view",
  );
});

test("New PI System sheet adapter reads Order, Material Receipt, Type Of Payment and saves updates", () => {
  const ordHead = [
    "DO Number", "Party PO Number", "Order Date", "Firm Name", "Party Name",
    "Product", "Qty", "Unit", "Dispatched", "Pending Qty", "Rate", "Type of PI",
    "Advance %", "Retention %", "Order Value", "Collected", "Balance", "Status",
    "Delivery complete", "Transporter Type", "Pending PO", "Retention Payment",
    "Marketing Manager", "GST Number", "Address", "Contact Person", "WhatsApp No.",
    "Order Received From", "Customer Category", "Type of Application", "Alumina %",
    "Iron %", "Type of Packaging", "Lead Time (Reach Factory)", "TC Required",
    "Lead Time (Final Payment)", "Free Replacement (FOC)", "PI Due Date",
    "Reference No.", "Specific Concern", "PO Copy",
  ];
  const topHead = [
    "TiemStamps", "DO Number", "Party PO Number", "Order Date", "Firm Name", "Party Name",
    "Product", "Qty", "Unit", "Dispatched", "Pending Qty", "Rate", "Type of PI",
    "Advance %", "Retention %", "Order Value", "Collected", "Balance", "Status", "PO Copy",
    "Planned Date", "Actual Date", "Delay", "Type", "Planned 1", "Actual 1", "Delay 1",
    "Status", "PI Copy", "Planned 2", "Actual 2", "Delay 2", "Order Value", "Collection Value",
  ];
  const sheets = {
    Order: [
      ordHead,
      [
        "DO-831", "5000017196", "2026-12-04", "Purab", "Rashmi Metaliks Limited",
        "Pasheat K", 1500, "Kg", 0, 1500, 30, "100% After Delivery", 0, 0,
        53100, 0, 53100, "Pending", "", "FOR", "Yes", "No", "Vijay",
      ],
      [
        "DO-831", "5000017196", "2026-12-04", "Purab", "Rashmi Metaliks Limited",
        "Pasheat A", 1000, "Kg", 0, 1000, 50, "100% After Delivery", 0, 0,
        59000, 0, 59000, "Pending", "", "FOR", "Yes", "No", "Vijay",
      ],
      [
        "DO-3292", "PO-7806", "2026-11-03", "Purab", "Pioneer Minerals",
        "Refractory bricks", 180, "MT", 0, 180, 10000, "Partly Advance Partly PI", 20, 0,
        2124000, 0, 2124000, "Overdue", "", "FOR", "Yes", "No", "Vijay",
      ],
    ],
    "Material Receipt": [
      ["Bill No.", "DO No.", "PO No.", "Product", "Received Date", "Party", "Dispatch Qty", "Receipt Qty", "Bill Amount"],
      ["831-01", "DO-831", "5000017196", "Pasheat K", "2026-12-15", "Rashmi Metaliks Limited", 500, 500, 17700],
    ],
    "Type Of Payment": [
      [], [], [], [], [],
      topHead,
      [
        "2026-11-03 10:00:00", "DO-3292", "PO-7806", "2026-11-03", "Purab", "Pioneer Minerals",
        "Refractory bricks", 180, "MT", 0, 180, 10000, "Partly Advance Partly PI", 20, 0,
        2124000, 0, 2124000, "Overdue", "", "2026-11-05", "2026-11-05", 0, "Proforma Invoice",
        "2026-11-06", "2026-11-06", 0, "Done", "PI-6", "2026-11-10", "", 38, 2124000, 0,
      ],
    ],
    Login: [
      ["User ID", "Full Name", "Login ID / Email", "Short ID", "Password", "Role", "Firm Access", "Page Access", "Status", "Updated At"],
      ["USR-1", "System Admin", "admin@pasmin.com", "admin", "passary@123", "Admin", "Purab, Madhya, RKL", "Dashboard, Orders, Delivery, User Access", "Active", "2026-12-18 17:40:00"],
    ],
    "Generated PIs": [
      ["Saved ID", "Invoice No", "Invoice Date", "Firm", "Party PO", "Order No (DO)", "Party Name", "Item Description", "Qty", "Rate", "Total Invoice", "Data JSON"],
    ],
  };
  const makeMockSh = (name) => {
    const tbl = sheets[name];
    if (!tbl) return null;
    const width = tbl.reduce((m, r) => Math.max(m, r.length), 1);
    return {
      getLastRow: () => tbl.length,
      getLastColumn: () => width,
      getMaxRows: () => 1000,
      deleteRow: (rn) => tbl.splice(rn - 1, 1),
      getDataRange: () => ({
        getValues: () => tbl.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? "")),
      }),
      getRange: (row, col, h, w) => ({
        getValues: () => tbl.slice(row - 1, row - 1 + h).map((r) => Array.from({ length: w }, (_, i) => r[col - 1 + i] ?? "")),
        setNumberFormats() {},
        setValues: (vals) => vals.forEach((r, ri) => {
          const target = tbl[row - 1 + ri] || (tbl[row - 1 + ri] = []);
          r.forEach((v, ci) => { target[col - 1 + ci] = v; });
        }),
      }),
    };
  };
  const driveUploads = [];
  const api = runInNewContext(
    readFileSync("backend.gs", "utf8") +
      ";({saveEntry,loadOrders,sheets})",
    {
      sheets,
      console,
      SpreadsheetApp: {
        flush() {},
        openById(id) {
          if (id !== "1A83-s2927hfFc3nAitj6WSNm4dDzitFF-vFAtv8W3Dc") throw Error("Wrong sheet");
          return { getSheetByName: makeMockSh };
        },
      },
      LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
      DriveApp: {
        Access: { ANYONE_WITH_LINK: "ANYONE_WITH_LINK" },
        Permission: { VIEW: "VIEW" },
        getFolderById: (fid) => ({
          createFile: (b) => {
            const url = "https://drive.google.com/file/d/" + fid + "/" + b.name + "/view";
            driveUploads.push({ folderId: fid, name: b.name, type: b.type, url });
            return { getUrl: () => url, setSharing() {} };
          },
        }),
        createFile: (b) => ({ getUrl: () => "https://drive.google.com/file/d/" + b.name + "/view" }),
      },
      Utilities: {
        DigestAlgorithm: { SHA_256: 1 },
        computeDigest: (_, s) => s,
        base64EncodeWebSafe: (s) => s,
        base64Decode: (s) => s,
        newBlob: (bytes, type, name) => ({ bytes, type, name }),
        parseDate: (d) => new Date(d + "T12:00:00Z"),
        formatDate: (d) => d.toISOString().slice(0, 10),
      },
    },
  );
  let snap = api.loadOrders();
  assert.equal(snap.orders.length, 3);
  assert.equal(snap.receipts.length, 1);
  assert.equal(snap.users.length, 1);
  assert.equal(snap.users[0].id, "USR-1");
  assert.deepEqual(Array.from(snap.users[0].pages), [0, 1, 4, 12]);
  snap = api.saveEntry({
    id: "USR-2",
    kind: "userSave",
    revision: snap.revision,
    f: { id: "USR-2", name: "Ramesh Kumar", userId: "ramesh@pasmin.com", password: "ram@123", role: "User", firms: ["Purab", "RKL"], pages: [1, 4], status: "Active" },
  });
  assert.equal(snap.users.length, 2);
  assert.equal(sheets.Login[2][6], "Purab, RKL");
  assert.equal(sheets.Login[2][7], "Orders, Delivery");
  snap = api.saveEntry({
    id: "USR-1",
    kind: "userSave",
    revision: snap.revision,
    f: { id: "USR-1", name: "Hacked", userId: "hack", password: "newAdminPass", role: "User", firms: ["Purab"], pages: [1], status: "Inactive" },
  });
  assert.equal(snap.users[0].password, "newAdminPass");
  assert.equal(snap.users[0].userId, "admin@pasmin.com");
  assert.equal(snap.users[0].status, "Active");
  assert.throws(() => api.saveEntry({ id: "USR-1", kind: "userDelete", revision: snap.revision }), /Cannot delete System Admin/);
  snap = api.saveEntry({ id: "USR-2", kind: "userDelete", revision: snap.revision });
  assert.equal(snap.users.length, 1);

  snap = api.saveEntry({
    id: "DO-3292",
    kind: "generatedPi",
    revision: snap.revision,
    f: {
      savedId: "GPI-1",
      invoiceNo: "PMMPL(ii)/PI/2026-27/001",
      invoiceDate: "2026-12-18",
      firm: "Purab",
      orderNo: "PO-7806",
      doNo: "DO-3292",
      buyerName: "Pioneer Minerals",
      itemDescription: "Refractory bricks",
      piQty: "180",
      rate: 10000,
      totalInvoice: 2124000,
    },
  });
  assert.equal(snap.generatedPis.length, 1);
  assert.equal(snap.generatedPis[0].invoiceNo, "PMMPL(ii)/PI/2026-27/001");
  assert.ok(snap.generatedPis[0].driveUrl.includes("17KH1-r02tAq1VMINPJnbIWqJ6qN6eXzo"));
  assert.equal(driveUploads[0].folderId, "17KH1-r02tAq1VMINPJnbIWqJ6qN6eXzo");
  assert.equal(sheets["Generated PIs"][1][1], "PMMPL(ii)/PI/2026-27/001");
  assert.equal(snap.receipts[0]["PO No."], "5000017196");
  assert.equal(snap.orders[0].id, "DO-831");
  assert.equal(snap.orders[1].id, "DO-831-2");
  const pMin = snap.orders.find((o) => o.id === "DO-3292");
  assert.equal(pMin.parts[0].type, "PI");
  assert.equal(pMin.docs[0].link, snap.generatedPis[0].driveUrl);

  snap = api.saveEntry({
    id: "DO-NEW",
    kind: "Orders",
    revision: snap.revision,
    f: { date: "2026-12-18", id: "DO-NEW", po: "PO-NEW", firm: "Madhya", party: "Test Party", product: "Bricks", qty: 10, rate: 1000, term: 0, advance: 20, retention: 0 },
  });
  assert.equal(snap.orders.length, 4);
  assert.equal(sheets["Type Of Payment"].length, 8);
  snap = api.saveEntry({
    id: "DO-NEW",
    kind: "parts",
    revision: snap.revision,
    f: { date: "2026-12-18", type: "PI", qty: 10, amount: 11800 },
  });
  snap = api.saveEntry({
    id: "DO-NEW",
    kind: "docs",
    driveFolderId: "CustomDriveFolderId12345",
    revision: snap.revision,
    f: {
      date: "2026-12-18",
      type: "PI",
      part: snap.orders[3].parts[0].id,
      amount: 11800,
      uniqueNo: "PMMPL/PI/2026-27/001",
      partyPo: "PO-NEW",
      partyName: "Test Party",
      paymentType: "100% Payment",
      qty: 10,
      lastDate: "2026-12-21",
      file: { name: "pi-copy.pdf", type: "application/pdf", data: "JVBERi0xLjQ=" },
    },
  });
  assert.equal(driveUploads[1].folderId, "CustomDriveFolderId12345");
  snap = api.saveEntry({
    id: "DO-NEW",
    kind: "pay",
    revision: snap.revision,
    f: { date: "2026-12-18", amount: 11800, tds: 0, mode: "RTGS" },
  });
  assert.equal(sheets["Type Of Payment"][7][27], "Done");
  assert.ok(String(sheets["Type Of Payment"][7][28]).includes("CustomDriveFolderId12345"));
  assert.equal(sheets["Type Of Payment"][7][33], 11800);
});
