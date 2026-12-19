import { sample, sampleReceipts, calc, loadDefaultUsers } from "./model.js";
const key = "pmmpl-standalone-preview-v1";
export async function preview(req) {
  let snapshot = JSON.parse(localStorage.getItem(key) || "null") || {
    orders: sample(),
    generatedPis: [],
    users: loadDefaultUsers(),
    revision: "initial",
  };
  snapshot.generatedPis ??= [];
  let backfilled = snapshot.generatedPis.length === 0;
  if (!Array.isArray(snapshot.users) || !snapshot.users.length) {
    snapshot.users = loadDefaultUsers();
    backfilled = true;
  }
  if (!Array.isArray(snapshot.receipts) || !snapshot.receipts.length) {
    snapshot.receipts = sampleReceipts();
    backfilled = true;
  }
  const defaults = new Map(sample().map((s) => [s.id, s]));
  snapshot.orders.forEach((o, i) => {
    const def = defaults.get(o.id);
    if (!o.firm) {
      o.firm = def?.firm || ["Purab", "Madhya", "RKL"][i % 3];
      backfilled = true;
    }
    if (def && !o.manager && def.manager) {
      Object.assign(o, {
        doNo: o.doNo || def.doNo,
        gstin: def.gstin,
        address: def.address,
        contactPerson: def.contactPerson,
        whatsapp: def.whatsapp,
        receivedFrom: def.receivedFrom,
        customerCategory: def.customerCategory,
        manager: def.manager,
        applicationType: def.applicationType,
        transporterType: def.transporterType,
        packagingType: def.packagingType,
        leadTimeFactory: def.leadTimeFactory,
        tcRequired: def.tcRequired,
        paymentToBeTaken: def.paymentToBeTaken,
        retentionPayment: def.retentionPayment,
        leadTimePayment: def.leadTimePayment,
        foc: def.foc,
        piDueDate: def.piDueDate,
        refNo: def.refNo,
        specificConcern: def.specificConcern,
        alumina: def.alumina,
        iron: def.iron,
        unit: def.unit,
      });
      backfilled = true;
    }
  });
  snapshot.generatedPis.forEach((g) => {
    if (!g.firm) {
      const match = snapshot.orders.find((o) => o.id === g.orderId || o.po === g.orderNo);
      g.firm = match?.firm || "Purab";
      backfilled = true;
    }
  });
  if (backfilled) localStorage.setItem(key, JSON.stringify(snapshot));
  const { orders } = snapshot;
  if (req) {
    if (req.revision !== snapshot.revision)
      throw Error("Data changed. Refresh before saving.");
    const { id, kind, f } = req;
    const withUpload = (src) => {
      const entry = { ...src };
      if (entry.file) {
        const mime = entry.file.type || "application/octet-stream";
        entry.link = `data:${mime};base64,${entry.file.data}`;
        entry.fileName = entry.file.name;
        delete entry.file;
      }
      return entry;
    };
    if (kind === "userSave") {
      const nextU = { ...f };
      const pool = loadDefaultUsers(snapshot.users);
      const existsIdx = pool.findIndex((u) => u.id === nextU.id);
      if (nextU.id === "USR-1" && existsIdx >= 0) {
        pool[existsIdx] = { ...pool[existsIdx], password: String(nextU.password || pool[existsIdx].password) };
      } else if (existsIdx >= 0) {
        pool[existsIdx] = loadDefaultUsers([nextU])[0];
      } else {
        pool.unshift(loadDefaultUsers([nextU])[0]);
      }
      snapshot.users = pool;
    } else if (kind === "userDelete") {
      const delId = String(id || f?.id || "");
      if (delId && delId !== "USR-1") {
        snapshot.users = loadDefaultUsers(snapshot.users).filter((u) => u.id !== delId);
      }
    } else if (kind === "generatedPi") {
      const idx = snapshot.generatedPis.findIndex((p) => p.savedId === f.savedId);
      if (idx >= 0) snapshot.generatedPis[idx] = { ...f };
      else snapshot.generatedPis.unshift({ ...f });
    } else if (kind === "Orders") orders.unshift(withUpload(f));
    else if (kind === "orderLink") {
      const updated = withUpload(f);
      orders.forEach((o) => {
        if (o.id === id || (f.po && o.po === f.po)) {
          o.link = updated.link || "";
          if (updated.fileName) o.fileName = updated.fileName;
        }
      });
    } else {
      const x = orders.find((o) => o.id === id);
      const entry = withUpload(f);
      delete entry.strictPay;
      (x[kind] ??= []).push(entry);
      if (kind === "ship") {
        x.delivered = +(x.delivered + f.qty).toFixed(3);
        if (x.delivered === x.qty)
          x.complete = x.ship
            .map((p) => p.date)
            .sort()
            .at(-1);
      }
    }
    snapshot.revision = crypto.randomUUID();
    localStorage.setItem(key, JSON.stringify(snapshot));
  }
  const timings = orders
    .map(calc)
    .flatMap((o) =>
      [...o.tasks, ...o.history].map((t) => ({
        id: o.id,
        stage: t.name,
        ref: t.ref,
        planned: t.due,
        actual: t.actual,
        delay: t.delay,
      })),
    );
  return { ...snapshot, timings };
}
