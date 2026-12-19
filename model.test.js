import test from "node:test";
import assert from "node:assert/strict";
import {
  calc,
  sample,
  workday,
  round,
  ACCESS_FIRMS,
  ACCESS_PAGES,
  DEFAULT_USERS,
  authenticateUser,
  filterRecordsByFirm,
} from "./model.js";
test("Sunday excluded, Saturday included", () => {
  assert.equal(workday("2026-12-11", 2), "2026-12-14");
});
test("Partial receipt and TDS leave the document open until fully paid", () => {
  const x = sample()[1];
  x.pay = [{ amount: 800000, tds: 4000, ref: x.docs[0].id, date: x.date }];
  assert.equal(calc(x).bal, 140000);
  assert.equal(calc(x).tasks[0].amount, 140000);
  x.pay.push({ ...x.pay[0], amount: 140000, tds: 0 });
  assert.equal(calc(x).tasks.length, 0);
});
test("Delivery gates final collection", () => {
  const x = sample()[2];
  assert.equal(calc(x).tasks[0].name, "Delivery");
  x.complete = "2026-12-11";
  assert.equal(calc(x).tasks[0].due, "2026-12-23");
});
test("Partly PR starts the same day and advance PI retains history", () => {
  const x = sample()[3],
    r = calc(x);
  assert.equal(r.tasks[0].due, x.parts[0].date);
  assert.equal(r.tasks[0].name, "Partly PR");
  assert.ok(r.history.find((t) => t.name === "Advance PI").actual);
});

import { dashboardTasks } from "./model.js";
test("Dashboard tracks partial payments until settlement and keeps delivery independent", () => {
  const order = sample()[1],
    ref = order.docs[0].id;
  order.pay = [{ ref, amount: 100, tds: 0, date: "2026-12-14" }];
  const partial = dashboardTasks([calc(order)]);
  assert.ok(partial.Pending.some(({ t }) => t.name === "PI collection"));
  assert.ok(partial.History.some(({ t }) => t.name === "Advance PI"));
  order.pay.push({ ref, amount: calc(order).bal, tds: 0, date: "2026-12-15" });
  const closed = dashboardTasks([calc(order)]);
  assert.deepEqual(
    closed.Pending.map(({ t }) => t.name),
    ["Delivery"],
  );
  assert.equal(
    closed.History.filter(({ t }) => t.name === "PI collection").length,
    1,
  );
  order.complete = "2026-12-16";
  const all = dashboardTasks([calc(order)]);
  assert.equal(all.Pending.length, 0);
  assert.ok(all.History.some(({ t }) => t.name === "Delivery"));
});

import { stageQueues,piWorkflow, amountInWords, financialYear, nextPiNumber, normalizeExternalOrders, groupOrdersByPo, groupQueueByPo, allocatePoPayType, sampleReceipts, groupReceiptsByBill, collectionStatusForPo } from "./model.js";

test("financialYear and nextPiNumber generate sequential per-firm PI invoice numbers", () => {
  assert.equal(financialYear("2026-12-15"), "2026-27");
  assert.equal(financialYear("2027-03-31"), "2026-27");
  assert.equal(financialYear("2027-04-01"), "2027-28");

  const saved = [
    { invoiceNo: "PMMPL(ii)/PI/2026-27/001" },
    { invoiceNo: "PMMPL(ii)/PI/2026-27/002" },
    { invoiceNo: "PMMPL/PI/2026-27/001" },
  ];
  assert.equal(nextPiNumber("Purab", "2026-12-15", saved), "PMMPL(ii)/PI/2026-27/003");
  assert.equal(nextPiNumber("Madhya", "2026-12-15", saved), "PMMPL/PI/2026-27/002");
  assert.equal(nextPiNumber("RKL", "2026-12-15", saved), "PMPL/PI/2026-27/001");
});

test("amountInWords formats Indian currency words accurately", () => {
  assert.equal(amountInWords(73600), "SEVENTY THREE THOUSAND SIX HUNDRED");
  assert.equal(amountInWords(1699200), "SIXTEEN LAKH NINETY NINE THOUSAND TWO HUNDRED");
  assert.equal(amountInWords(10000000), "ONE CRORE");
  assert.equal(amountInWords(125.5), "ONE HUNDRED TWENTY FIVE AND FIFTY PAISE");
});

test("Generate PI queue pulls completed items directly from Partly PI History", () => {
  const order = sample()[1];
  order.parts = [
    { id: "PI-1", type: "PI", date: "2026-12-10", qty: 10, amount: 118000 },
    { id: "PR-1", type: "PR", date: "2026-12-10", qty: 5, amount: 59000 },
  ];
  assert.equal(stageQueues([calc(order)], 11).Pending.length, 0);
  order.docs.push(
    { id: "PI-DOC-1", type: "PI", part: "PI-1", date: "2026-12-12", amount: 118000, qty: 10, uniqueNo: "21" },
    { id: "PR-DOC-1", type: "PR", part: "PR-1", date: "2026-12-12", amount: 59000, qty: 5 },
  );
  const gen = stageQueues([calc(order)], 11);
  assert.equal(gen.Pending.length, 1);
  assert.equal(gen.Pending[0].t.doc.id, "PI-DOC-1");
  assert.equal(gen.Pending[0].t.doc.uniqueNo, "21");
});

test("Type Of PI selections route to separate PI and PR pages until their document is submitted", () => {
  const order = sample()[1];
  order.parts = [
    { id: "PI-SELECT", type: "PI", date: "2026-12-14", qty: 10, amount: 118000 },
    { id: "PR-SELECT", type: "PR", date: "2026-12-14", qty: 5, amount: 59000 },
  ];
  const queues = (page) => stageQueues([calc(order)], page);
  assert.deepEqual(queues(9).Pending.map(({ t }) => t.ref), ["PI-SELECT"]);
  assert.deepEqual(queues(10).Pending.map(({ t }) => t.ref), ["PR-SELECT"]);
  assert.equal(queues(9).Pending[0].t.due, "2026-12-15");
  assert.equal(queues(10).Pending[0].t.due, "2026-12-14");
  order.docs.push({ id: "PI-READY", type: "PI", part: "PI-SELECT", date: "2026-12-15", amount: 118000 });
  assert.equal(queues(9).Pending.length, 0);
  assert.equal(queues(9).History[0].t.doc.id, "PI-READY");
  assert.equal(queues(10).Pending.length, 1);
  assert.equal(queues(10).History.length, 0);
});

test("Collections receives PI items only after Generate PI and PR items after Partly PR", () => {
  const order = sample()[1];
  order.parts.push(
    { id: "PPI-RAW", type: "PI", date: order.date, qty: 1, amount: 11800 },
    { id: "PPR-RAW", type: "PR", date: order.date, qty: 1, amount: 11800 },
  );
  // Before Generate PI and before Partly PR doc submission, Collections is empty
  let q = stageQueues([calc(order)], 3, []);
  assert.equal(q.Pending.length, 0);
  assert.equal(q.History.length, 0);

  // Submitting Partly PR creates PR follow-up in Collections
  order.docs.push({ id: "PR-LINKED", part: "PPR-RAW", type: "PR", date: order.date, amount: 11800 });
  q = stageQueues([calc(order)], 3, []);
  assert.equal(q.Pending.length, 1);
  assert.equal(q.Pending[0].t.source, "Partly PR");
  assert.equal(q.Pending[0].t.ref, "PR-LINKED");

  // Submitting Partly PI alone does NOT add to Collections until Generate PI is saved
  order.docs.push({ id: "PI-LINKED", part: "PPI-RAW", type: "PI", date: order.date, amount: 11800 });
  q = stageQueues([calc(order)], 3, []);
  assert.equal(q.Pending.length, 1);

  // Generating PI in Generate PI adds it to Collections Pending
  const generated = [{
    savedId: "GPI-1",
    orderId: order.id,
    orderNo: order.po,
    docId: "PI-LINKED",
    partId: "PPI-RAW",
    invoiceNo: "PMMPL/PI/2026-27/001",
    invoiceDate: order.date,
    totalInvoice: 11800,
   piQty: "1.00",
    buyerName: order.party,
  }];
  q = stageQueues([calc(order)], 3, generated);
  assert.equal(q.Pending.length, 2);
  const piEntry = q.Pending.find(({ t }) => t.source === "Generate PI");
  assert.equal(piEntry.t.invoiceNo, "PMMPL/PI/2026-27/001");
  assert.equal(piEntry.t.ref, "PI-LINKED");

  // Paying the linked doc moves the generated PI to Collections History
  order.pay.push({ ref: "PI-LINKED", date: order.date, amount: 10000, tds: 1800 });
  q = stageQueues([calc(order)], 3, generated);
  assert.equal(q.Pending.some(({ t }) => t.source === "Generate PI"), false);
  assert.equal(q.History.length, 1);
  assert.equal(q.History[0].t.invoiceNo, "PMMPL/PI/2026-27/001");
});

test("Type Of Payment page shows Payment type for pending-balance orders and moves submitted entries to history", () => {
  const order = sample()[1];
  const advance = order.docs[0];
  order.docs = [];
  const beforeAdvance = stageQueues([calc(order)], 8);
  assert.equal(beforeAdvance.Pending.length, 1);
  assert.equal(beforeAdvance.Pending[0].t.name, "Payment type");
  assert.equal(beforeAdvance.History.length, 0);

  order.docs.push(advance);
  const pending = stageQueues([calc(order)], 8);
  assert.equal(pending.Pending.length, 1);
  assert.equal(pending.Pending[0].t.due, advance.date);
  assert.equal(pending.Pending[0].t.name, "Payment type");
  assert.equal(pending.History.length, 0);

  const settled = structuredClone(order);
  settled.id = "DO-PAID";
  settled.pay = [{ amount: calc(settled).total, tds: 0, ref: advance.id, date: advance.date }];
  const settledQueue = stageQueues([calc(settled)], 8);
  assert.equal(settledQueue.Pending.length, 0);
  assert.equal(settledQueue.History.length, 0);

  order.parts.push({ id: "PPR-TYPE", type: "PR", date: advance.date, qty: 10, amount: 118000 });
  const selected = stageQueues([calc(order)], 8);
  assert.equal(selected.Pending.length, 1);
  assert.equal(selected.History.length, 1);
  assert.equal(selected.History[0].t.ref, "PPR-TYPE");

  const afterDelivery = sample()[2];
  assert.deepEqual(stageQueues([calc(afterDelivery)], 8), { Pending: [], History: [] });
  const afterDelCol = stageQueues([calc(afterDelivery)], 3);
  assert.equal(afterDelCol.Pending.length, 1);
  assert.equal(afterDelCol.Pending[0].t.source, "100% After Delivery");
  assert.equal(afterDelCol.History.length, 0);
});

test("PI actions follow update, collection, and payment type with separate planned dates", () => {
  const order = sample()[1];
  order.date = "2026-12-10";
  order.docs = [];
  const initial = stageQueues([calc(order)], 2).Pending[0];
  assert.deepEqual(piWorkflow(initial.x, initial.t), {
    updatePlanned: "2026-12-12", collectionPlanned: "", paymentTypePlanned: "",
    canUpdate: true, canCollect: false, canSelectPaymentType: false,
  });
  order.docs.push({ id: "PI-TEST", type: "Advance PI", date: "2026-12-12", amount: calc(order).total });
  const ready = stageQueues([calc(order)], 2).Pending[0];
  const collection =piWorkflow(ready.x, ready.t);
  assert.equal(collection.updatePlanned, "2026-12-12");
  assert.equal(collection.collectionPlanned, "2026-12-16");
  assert.equal(collection.canUpdate, false);
  assert.equal(collection.canCollect, true);
  assert.equal(collection.canSelectPaymentType, false);
  order.pay.push({ amount: calc(order).total, tds: 0, ref: "PI-TEST", date: "2026-12-15" });
  const paid = stageQueues([calc(order)], 2).Pending[0];
  const selection =piWorkflow(paid.x, paid.t);
  assert.equal(selection.updatePlanned, "2026-12-12");
  assert.equal(selection.collectionPlanned, "2026-12-16");
  assert.equal(selection.paymentTypePlanned, "2026-12-15");
  assert.equal(selection.canCollect, false);
  assert.equal(selection.canSelectPaymentType, true);
});
test("PI pending payment type action includes only fully collected 100% Advance records", () => {
  const advance = sample()[1];
  const partial = structuredClone(advance);
  partial.id = "PARTIAL";
  partial.pay = [{ amount: 100, tds: 0, ref: partial.docs[0].id, date: partial.date }];
  advance.pay = [{
    amount: calc(advance).total - 100,
    tds: 100,
    ref: advance.docs[0].id,
    date: advance.date,
  }];
  const partly = sample()[3];
  partly.pay = [{ amount: calc(partly).total, tds: 0, date: partly.date }];
  const afterDelivery = sample()[2];
  afterDelivery.pay = [{ amount: calc(afterDelivery).total, tds: 0, date: afterDelivery.date }];
  const rows = [advance, partial, partly, afterDelivery].map(calc);
  const queues = stageQueues(rows, 2);
  assert.deepEqual(queues.Pending.filter(({ t }) => t.name === "Payment type").map(({ x }) => x.id), [advance.id]);
  assert.ok(queues.History.some(({ x }) => x.id === partial.id));
  assert.ok(queues.History.some(({ x }) => x.id === partly.id));
  assert.equal(stageQueues([calc(partial)], 2).Pending.length, 1);
  advance.parts.push({ id: "PPI-1", type: "PI", qty: advance.qty, amount: calc(advance).total, date: advance.date });
  assert.equal(stageQueues([calc(advance)], 2).Pending.length, 0);
  assert.deepEqual(Object.keys(queues), ["Pending", "History"]);
});
test("Order, document, receipt, delivery and reminder statuses stay independent", () => {
  const order = sample()[1];
  order.pay = [];
  const generated = [{
    savedId: "GPI-IND",
    orderId: order.id,
    orderNo: order.po,
    docId: order.docs[0].id,
    invoiceNo: "PMMPL/PI/2026-27/001",
    invoiceDate: order.date,
    totalInvoice: calc(order).total,
  }];
  const queues = (page) => stageQueues([calc(order)], page, generated);
  assert.equal(queues(2).History.length, 1);
  assert.equal(queues(3).Pending.length, 1);
  order.pay.push({
    amount: calc(order).total,
    tds: 0,
    date: "2026-12-14",
    ref: order.docs[0].id,
  });
  assert.equal(queues(3).History.length, 1);
  assert.equal(queues(5).History.length, 1);
  assert.equal(queues(4).Pending.length, 1);
  assert.equal(queues(1).Pending.length, 1);
  order.complete = "2026-12-15";
  order.delivered = order.qty;
  assert.equal(queues(1).History.length, 1);
  assert.equal(queues(4).History.length, 1);
  for (let page = 1; page <= 5; page++)
    assert.equal(queues(page).Pending.length, page === 2 ? 1 : 0);
  assert.equal(queues(2).Pending[0].t.name, "Payment type");
});
test("normalizeExternalOrders and groupOrdersByPo support external PO rows and multi-item grouping", () => {
  const normalized = normalizeExternalOrders([
    {
      "DO Number": "DO-831",
      "Party PO Number": "5000017196",
      "Firm Name": "Purab",
      "Party Name": "Rashmi Metaliks Limited",
      "GST Number": "19AACCR7183E1Z6",
      "Address": "Kharagpur, WB",
      "Contact Person": "Pinaki Pattnaik",
      "WhatsApp No.": "7077566978",
      "Order Received From": "CRR ENQUIRY",
      "Type of PI": "100% After Delivery",
      "Marketing Manager": "Vijay Kumar Singh",
      "Product": "Pasheat K",
      "Qty": "1500",
      "Unit": "Kg",
      "Rate": "30",
      "Alumina %": "0%",
      "Iron %": "0%",
      "Transporter Type": "FOR",
      "Order Date": "2026-12-02",
    },
    {
      id: "DO-831-2",
      doNo: "DO-831",
      po: "5000017196",
      firm: "Purab",
      party: "Rashmi Metaliks Limited",
      product: "Pasheat A",
      qty: 1000,
      unit: "Kg",
      rate: 50,
      term: 2,
      date: "2026-12-02",
      manager: "Vijay Kumar Singh",
      transporterType: "FOR",
      alumina: "82-84%",
      iron: "2-2.5%",
    },
  ]);
  const grouped = groupOrdersByPo(normalized.map(calc));
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].po, "5000017196");
  assert.equal(grouped[0].items.length, 2);
  assert.equal(grouped[0].qty, 2500);
  assert.equal(grouped[0].pendingQty, 2500);
  assert.equal(grouped[0].items[0].manager, "Vijay Kumar Singh");
  assert.equal(grouped[0].items[1].alumina, "82-84%");
});
test("Material Receipts group by Bill No. and resolve live Collection status by PO", () => {
  const rows = sample().map(calc);
  const receipts = sampleReceipts();
  const grouped = groupReceiptsByBill(receipts);
  const bill903 = grouped.find((b) => b.billNo === "903");
  assert.ok(bill903);
  assert.equal(bill903.items.length, 2);
  assert.equal(bill903.po, "PO-7808");
  // PO-7808 is 55% paid -> Partial Collection; PO-7805 is 100% paid -> Collection Done; PO-7807 is unpaid & late -> Overdue
  assert.equal(collectionStatusForPo("PO-7808", rows), "Partial Collection");
  assert.equal(collectionStatusForPo("PO-7805", rows), "Collection Done");
  assert.equal(collectionStatusForPo("PO-7807", rows), "Overdue");
  // 5000017196 has unpaid balance -> Pending Collection
  assert.equal(collectionStatusForPo("5000017196", rows), "Pending Collection");
  // Partial receipt transitions PO status to Partial Collection
  const target = rows.find((r) => r.po === "5000017196");
  const partialRow = calc({ ...target, pay: [{ date: target.date, amount: 1000, tds: 0 }] });
  assert.equal(
    collectionStatusForPo("5000017196", rows.map((r) => (r.id === target.id ? partialRow : r))),
    "Partial Collection",
  );
});
test("100% After Delivery POs route directly to Collections Pending without PI, and multi-item POs allocate cleanly", () => {
  const rows = sample().map(calc);
  // Rashmi 5000017196 is 100% After Delivery -> NOT in Type Of Payment or Generate PI, directly in Collections Pending
  assert.equal(stageQueues(rows, 8).Pending.some((e) => e.x.po === "5000017196"), false);
  assert.equal(stageQueues(rows, 11).Pending.some((e) => e.x.po === "5000017196"), false);
  const colGroups = groupQueueByPo(stageQueues(rows, 3).Pending, rows);
  const rashmiCol = colGroups.find((g) => g.po === "5000017196");
  assert.ok(rashmiCol);
  assert.equal(rashmiCol.items.length, 2);
  assert.equal(rashmiCol.stageAmount, rashmiCol.poBalance);

  // Multi-item Partly Advance PO allocates across items and reflects PO balance in Collections after Generate PI
  const base = structuredClone(sample()[0]);
  const itemA = calc({ ...base, id: "DO-MULTI-1", doNo: "DO-MULTI", po: "PO-MULTI", qty: 10, rate: 100, term: 0, advance: 20 });
  const itemB = calc({ ...base, id: "DO-MULTI-2", doNo: "DO-MULTI", po: "PO-MULTI", qty: 20, rate: 200, term: 0, advance: 20 });
  const alloc = allocatePoPayType([itemA, itemB], 30);
  assert.equal(alloc.slices.length, 2);
  assert.equal(alloc.totalAmount, round(itemA.bal + itemB.bal));
  assert.equal(alloc.unallocatedQty, 0);

  const genMulti = [{
    savedId: "GPI-MULTI",
    orderId: itemA.id,
    orderIds: [itemA.id, itemB.id],
    orderNo: "PO-MULTI",
    invoiceNo: "PMMPL(ii)/PI/2026-27/099",
    invoiceDate: itemA.date,
    totalInvoice: alloc.totalAmount,
  }];
  const colQueue = stageQueues([itemA, itemB], 3, genMulti);
  const colItem = colQueue.Pending.find((e) => e.x.po === "PO-MULTI");
  assert.ok(colItem);
  assert.equal(colItem.t.amount, alloc.totalAmount);
});

test("User ID authentication enforces page & firm permissions and multi-firm scoping", () => {
  const customUsers = [
    ...DEFAULT_USERS,
    {
      id: "USR-2",
      userId: "ramesh@pasmin.com",
      shortId: "ramesh",
      name: "Ramesh Kumar",
      password: "ram@123",
      role: "User",
      firms: ["Purab", "RKL"],
      pages: [1, 4, 8],
      status: "Active",
    },
    {
      id: "USR-3",
      userId: "inactive@pasmin.com",
      password: "123",
      firms: ["Madhya"],
      pages: [0],
      status: "Inactive",
    },
  ];
  assert.equal(authenticateUser({ username: "ramesh", password: "wrong", users: customUsers }).ok, false);
  assert.equal(authenticateUser({ username: "inactive@pasmin.com", password: "123", users: customUsers }).ok, false);

  const auth = authenticateUser({ username: "ramesh", password: "ram@123", users: customUsers });
  assert.equal(auth.ok, true);
  assert.deepEqual(auth.session.firms, ["Purab", "RKL"]);
  assert.deepEqual(auth.session.pages, [1, 4, 8]);
  assert.equal(auth.session.code, "RK");

  const orders = sample();
  const receipts = sampleReceipts();
  const timings = orders.map((o) => ({ id: o.id, stage: "Advance PI" }));
  const pis = ACCESS_FIRMS.map((f) => ({ savedId: "PI-" + f.key, firm: f.key }));

  const scoped = filterRecordsByFirm({
    orders,
    receipts,
    generatedPis: pis,
    timings,
    firms: auth.session.firms,
  });
  assert.ok(scoped.orders.length > 0 && scoped.orders.length < orders.length);
  assert.ok(scoped.orders.every((o) => ["Purab", "RKL"].includes(o.firm)));
  assert.ok(!scoped.orders.some((o) => o.firm === "Madhya"));
  assert.equal(scoped.generatedPis.length, 2);
  assert.equal(scoped.timings.length, scoped.orders.length);
  assert.ok(scoped.receipts.some((r) => r.po === "5000017196"));
  assert.ok(!scoped.receipts.some((r) => r.po === "PO-7808"));
  assert.ok(ACCESS_PAGES.some((p) => p.id === 12));
});
