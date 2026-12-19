export const money = (n) =>
  n == null
    ? "Review"
    : new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(n);
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const round = (n) =>
  Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export function workday(value, days) {
  if (
    !value ||
    days === "" ||
    days == null ||
    !Number.isInteger(+days) ||
    +days < 0 ||
    +days > 3650
  )
    return "";
  const d = new Date(value.slice(0, 10) + "T12:00:00Z");
  for (let i = 0; i < days;) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0) i++;
  }
  return d.toISOString().slice(0, 10);
}
export const terms = [
  "Partly Advance Partly PI",
  "100% Advance",
  "100% After Delivery",
];
export const shift = (date, n) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export const sum = (rows, key) =>
  round(rows.reduce((a, x) => a + Number(x[key]), 0));
export function calc(o) {
  const total = round(o.qty * o.rate * 1.18),
    paid = sum(o.pay, "amount") + sum(o.pay, "tds"),
    bal = round(total - paid);
  const tasks = [],
    history = [];
  function task(name, start, days, actual, ref = "", amount = 0) {
    const due = workday(start, days);
    const t = {
      name,
      due,
      actual,
      ref,
      amount,
      delay: Math.max(
        0,
        (Date.parse(actual || today()) - Date.parse(due)) / 86400000,
      ),
    };
    (actual ? history : tasks).push(t);
  }
  const adv = o.docs.find((d) => d.type === "Advance PI");
  if (o.term !== 2)
    task(
      "Advance PI",
      o.date,
      2,
      adv?.date,
      "",
      round((total * o.advance) / 100),
    );
  if (o.term === 0) {
    if (!o.parts.length) task("Payment type", o.date, 2);
    for (const selection of o.parts)
      task(
        "Payment type",
        o.date,
        2,
        selection.date,
        selection.id,
        selection.amount,
      );
    for (const p of o.parts)
      task(
        "Partly " + p.type,
        p.date,
        p.type === "PI" ? 1 : 0,
        o.docs.find((x) => x.part === p.id)?.date,
        p.id,
        p.amount,
      );
  }
  for (const d of o.docs) {
    const events = o.pay.filter((x) => x.ref === d.id || (d.part && x.ref === d.part));
    const left = round(d.amount - sum(events, "amount") - sum(events, "tds"));
    task(
      d.type === "PR" ? "PR follow-up" : "PI collection",
      d.date,
      d.type === "PR" ? 0 : 3,
      left <= 0 ? events.at(-1)?.date : null,
      d.id,
      left > 0 ? left : d.amount,
    );
  }
  if (o.term === 2) {
    if (!o.complete) tasks.push({ name: "Delivery", due: "", delay: 0 });
    else
      task(
        "Final collection",
        o.complete,
        10,
        bal <= 0 ? o.pay.at(-1)?.date : null,
        "",
        bal,
      );
  }
  if (bal > 0 && !tasks.length)
    tasks.push({
      name: o.term === 0 ? "Payment type" : "Balance due",
      due: "",
      delay: 0,
    });
  return {
    ...o,
    total,
    paid: round(paid),
    bal,
    tasks: bal > 0 ? tasks.sort((a, b) => a.due.localeCompare(b.due)) : [],
    history,
  };
}
export function sample() {
  const names = [
    "Meridian Steel",
    "Aranya Metals",
    "Cobalt Industries",
    "Summit Refractories",
    "Triveni Castings",
    "Horizon Alloys",
    "Pioneer Minerals",
    "Navya Cement",
    "Riverbend Steel",
    "Northstar Foundry",
    "Westline Metals",
    "Atlas Ceramics",
  ];
  return names.map((party, i) => {
    const term = [0, 1, 2, 0, 2, 1, 0, 2, 0, 1, 2, 0][i],
      date = shift(
        today(),
        -[1, 5, 13, 17, 20, 32, 45, 64, 72, 98, 117, 135][i],
      );
    const qty = [120, 80, 150, 65, 90, 75, 180, 100, 70, 120, 90, 140][i],
      rate = 10000,
      total = qty * 11800,
      advance = [20, 100, 0][term];
    const complete = term === 2 && i !== 2 ? shift(date, 4) : "";
    const firm = [
      "Purab", "Madhya", "RKL", "Purab", "Madhya", "RKL",
      "Purab", "Purab", "Madhya", "RKL", "Madhya", "RKL",
    ][i];
    const meta = [
      {
        gstin: "21AABCA1234F1Z5",
        address: "Plot 18, Industrial Estate, Rourkela, Odisha - 769004",
        contactPerson: "S. Mohanty",
        whatsapp: "9861045210",
        receivedFrom: "DIRECT PO",
        customerCategory: "A",
        manager: "Vijay Kumar Singh",
        applicationType: "Steel Melting Shop",
        unit: "MT",
        alumina: "70%",
        iron: "1.5%",
        transporterType: "FOR",
        packagingType: "Jumbo Bag",
        leadTimeFactory: "5 days",
        tcRequired: "Yes",
        paymentToBeTaken: "Yes",
        retentionPayment: "No",
        leadTimePayment: "30",
        foc: "No",
       piDueDate: shift(date, 15),
        refNo: "0",
        specificConcern: "Standard refractory dispatch",
      },
      {
        gstin: "22AABCP9988K1Z2",
        address: "Urla Industrial Area, Raipur, Chhattisgarh - 493221",
        contactPerson: "R. Deshmukh",
        whatsapp: "9826112233",
        receivedFrom: "CRR ENQUIRY",
        customerCategory: "A",
        manager: "Rajesh Sharma",
        applicationType: "Blast Furnace",
        unit: "MT",
        alumina: "80%",
        iron: "1.8%",
        transporterType: "Ex-Works",
        packagingType: "Palletized",
        leadTimeFactory: "7 days",
        tcRequired: "Yes",
        paymentToBeTaken: "Yes",
        retentionPayment: "No",
        leadTimePayment: "15",
        foc: "No",
       piDueDate: shift(date, 20),
        refNo: "REF-102",
        specificConcern: "Pre-dispatch inspection required",
      },
      {
        gstin: "19AABCS4412D1Z9",
        address: "NH-6, Kharagpur Industrial Belt, West Bengal - 721301",
        contactPerson: "A. Chatterjee",
        whatsapp: "9830098765",
        receivedFrom: "TENDER",
        customerCategory: "B",
        manager: "Amitabh Verma",
        applicationType: "Induction Furnace",
        unit: "MT",
        alumina: "65%",
        iron: "2.0%",
        transporterType: "FOR",
        packagingType: "25 kg HDPE bag",
        leadTimeFactory: "6 days",
        tcRequired: "No",
        paymentToBeTaken: "Yes",
        retentionPayment: "No",
        leadTimePayment: "30",
        foc: "No",
       piDueDate: shift(date, 30),
        refNo: "0",
        specificConcern: "—",
      },
    ][i % 3];
    const o = {
      id: "DO-" + (3298 - i),
      doNo: "DO-" + (3298 - i),
      po: "PO-" + (7812 - i),
      firm,
      party,
      product: "Refractory bricks",
      date,
      term,
      qty,
      rate,
      advance,
      retention: 0,
      ...meta,
      delivered: complete ? qty : 0,
      complete,
      docs: [],
      parts: [],
      pay: [],
    };
    if (term !== 2 && i !== 0)
      o.docs.push({
        type: "Advance PI",
        id: "PI-" + (300 - i),
        date: shift(date, 1),
        amount: (total * advance) / 100,
      });
    if (term === 0 && i !== 0)
      o.parts.push({
        type: i === 3 ? "PR" : "PI",
        date: shift(date, 2),
        amount: total * 0.8,
        qty,
        id: "PART-" + i,
      });
    if (i > 2) {
      if (term === 2) {
        o.pay.push({
          date: shift(date, 6),
          amount: i === 4 ? total * 0.55 : total,
          tds: 0,
          ref: "",
          mode: "RTGS",
        });
      }
      if (term === 0 && i > 3) {
        o.docs.push({
          id: "PI-" + i,
          type: "PI",
          part: "PART-" + i,
          date: shift(date, 3),
          amount: total * 0.8,
        });
      }
    }
    return o;
  }).concat([
    {
      id: "DO-831",
      doNo: "DO-831",
      po: "5000017196",
      firm: "Purab",
      party: "Rashmi Metaliks Limited",
      gstin: "19AACCR7183E1Z6",
      address: "Khatranga,Changual,Gopinathpur, Kharagpur,West Bengal-721301",
      contactPerson: "Pinaki Pattnaik",
      whatsapp: "7077566978",
      receivedFrom: "CRR ENQUIRY",
      customerCategory: "A",
      manager: "Vijay Kumar Singh",
      applicationType: "None of the above",
      product: "Pasheat K",
      date: shift(today(), -14),
      term: 2,
      qty: 1500,
      unit: "Kg",
      rate: 30,
      alumina: "0%",
      iron: "0%",
      advance: 0,
      retention: 0,
      transporterType: "FOR",
      packagingType: "25 kg in ton bag",
      leadTimeFactory: "5 days",
      tcRequired: "Yes",
      paymentToBeTaken: "Yes",
      retentionPayment: "No",
      leadTimePayment: "30",
      foc: "No",
     piDueDate: shift(today(), 35),
      refNo: "0",
      specificConcern: "MANHOLE COVER PLANT",
      delivered: 0,
      complete: "",
      docs: [],
      parts: [],
      pay: [],
    },
    {
      id: "DO-831-2",
      doNo: "DO-831",
      po: "5000017196",
      firm: "Purab",
      party: "Rashmi Metaliks Limited",
      gstin: "19AACCR7183E1Z6",
      address: "Khatranga,Changual,Gopinathpur, Kharagpur,West Bengal-721301",
      contactPerson: "Pinaki Pattnaik",
      whatsapp: "7077566978",
      receivedFrom: "CRR ENQUIRY",
      customerCategory: "A",
      manager: "Vijay Kumar Singh",
      applicationType: "None of the above",
      product: "Pasheat A",
      date: shift(today(), -14),
      term: 2,
      qty: 1000,
      unit: "Kg",
      rate: 50,
      alumina: "82-84%",
      iron: "2-2.5%",
      advance: 0,
      retention: 0,
      transporterType: "FOR",
      packagingType: "25 kg in ton bag",
      leadTimeFactory: "5 days",
      tcRequired: "Yes",
      paymentToBeTaken: "Yes",
      retentionPayment: "No",
      leadTimePayment: "30",
      foc: "No",
     piDueDate: shift(today(), 35),
      refNo: "0",
      specificConcern: "MANHOLE COVER PLANT",
      delivered: 0,
      complete: "",
      docs: [],
      parts: [],
      pay: [],
    },
  ]);
}

// Operational queues use completion of the whole task, including full settlement.
export function dashboardTasks(rows) {
  const Pending = [],
    History = [];
  for (const x of rows) {
    for (const t of x.tasks) Pending.push({ x, t });
    for (const t of x.history) History.push({ x, t });
    if (x.complete)
      History.push({ x, t: { name: "Delivery", actual: x.complete } });
    else if (!x.tasks.some((t) => t.name === "Delivery"))
      Pending.push({ x, t: { name: "Delivery" } });
    if (
      x.bal <= 0 &&
      x.pay.length &&
      !x.history.some(
        (t) =>
          t.name === "Final collection" ||
          (t.ref &&
            t.ref === x.pay.at(-1).ref &&
            t.actual === x.pay.at(-1).date),
      )
    )
      History.push({
        x,
        t: { name: "Balance settled", actual: x.pay.at(-1).date },
      });
  }
  Pending.sort((a, b) => (a.t.due || "9999").localeCompare(b.t.due || "9999"));
  History.sort((a, b) => b.t.actual.localeCompare(a.t.actual));
  return { Pending, History };
}

export const isDocumentTask = (t) =>
  ["Advance PI", "Payment type", "Partly PI", "Partly PR"].includes(t.name);

export function piWorkflow(x, t) {
  const doc = t.doc || x.docs?.find((d) =>
    d.id === t.ref || (t.name === "Advance PI" && d.type === "Advance PI") ||
    (t.ref && d.part === t.ref) ||
    (t.name === "Payment type" && x.term === 1 && d.type === "Advance PI"),
  );
  const update = [...(x.tasks || []), ...(x.history || [])].find((s) =>
    s.name === (doc?.type === "Advance PI" ? "Advance PI" : t.name) &&
    (s.ref || "") === (doc?.part || (doc ? "" : t.ref) || ""),
  );
  const collected = x.bal <= 0;
  const documentBalance = doc ? round(doc.amount - (x.pay || [])
    .filter((p) => p.ref === doc.id)
    .reduce((total, p) => total + Number(p.amount || 0) + Number(p.tds || 0), 0)) : 0;
  const lastReceipt = x.pay?.map((p) => p.date).sort().at(-1);
  return {
    updatePlanned: update?.due || (t.name !== "Payment type" || x.term !== 1 ? t.due : ""),
    collectionPlanned: doc ? workday(doc.date, doc.type === "PR" ? 0 : 3) : "",
    paymentTypePlanned: x.term === 1 && collected && doc ? workday(lastReceipt, 0) : "",
    canUpdate: !doc && !t.actual && !(x.term === 1 && t.name === "Payment type"),
    canCollect: !!doc && documentBalance > 0 && !collected,
    canSelectPaymentType: !!doc && x.term === 1 && collected && !x.parts?.length,
  };
}

export const FIRMS = {
  Purab: {
    key: "Purab",
    label: "Purab — PMMPL(ii)",
    prefix: "PMMPL(ii)",
    name: "Passary Minerals Purab Private Limited",
    address: "C/o Bansal Cement Pvt. Ltd., Tata Metaliks Road, J.L. No. 114, L.R. Khatian No. 379, Plot No. 39, Mathura Kismat, Kharagpur, West Medinipur, WB - 721303",
    phone: "+91 79780 34810",
    email: "pmpurab@gmail.com",
    gstin: "19AAKCP0139Q1ZT",
    cin: "U74999WB2018PTC227104",
  },
  Madhya: {
    key: "Madhya",
    label: "Madhya — PMMPL",
    prefix: "PMMPL",
    name: "Passary Minerals Madhya Private Limited",
    address: "Shop No 207-209 & 218-220, Shriram Business Park, Block C, Vidhan Sabha Road, Ama Seoni, Raipur, Chhattisgarh, 493111",
    phone: "+91 7223844007",
    email: "pmmpl@pasmin.com · jayant@pasmin.com",
    gstin: "22AHCP9274B1ZI",
    cin: "C14100CT2014PTC001598",
  },
  RKL: {
    key: "RKL",
    label: "RKL — PMPL",
    prefix: "PMPL",
    name: "Passary Minerals Private Limited",
    address: "Kachary Road, Rourkela - 769012, Sundargarh, Odisha, India",
    phone: "+91 6612500547",
    email: "info@pasmin.com · marketing@pasmin.com",
    gstin: "21AABCP0611Q1ZD",
    cin: "—",
  },
};

export function financialYear(dateStr) {
  const d = (dateStr || today()).slice(0, 10);
  const [yStr, mStr] = d.split("-");
  const y = Number(yStr) || Number(today().slice(0, 4));
  const m = Number(mStr) || Number(today().slice(5, 7));
  const startYear = m >= 4 ? y : y - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

export function nextPiNumber(firmKey, dateStr, generatedPis = []) {
  const firm = FIRMS[firmKey] || FIRMS.Purab;
  const fy = financialYear(dateStr);
  const base = `${firm.prefix}/PI/${fy}/`;
  let maxSeq = 0;
  for (const item of generatedPis) {
    const inv = String(item?.invoiceNo || "").trim();
    if (!inv.startsWith(base)) continue;
    const seq = parseInt(inv.slice(base.length), 10);
    if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
  }
  return base + String(maxSeq + 1).padStart(3, "0");
}

export function amountInWords(value) {
  const n = round(value);
  if (!Number.isFinite(n) || n <= 0) return "ZERO";
  const ones = [
    "", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE",
    "TEN", "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN",
    "SEVENTEEN", "EIGHTEEN", "NINETEEN",
  ];
  const tens = [
    "", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY",
  ];
  const belowThousand = (num) => {
    const h = Math.floor(num / 100), rest = num % 100;
    const tail = rest < 20
      ? ones[rest]
      : tens[Math.floor(rest / 10)] + (rest % 10 ? " " + ones[rest % 10] : "");
    return [h ? ones[h] + " HUNDRED" : "", tail].filter(Boolean).join(" ");
  };
  const intWords = (num) => {
    if (!num) return "";
    const parts = [];
    const crore = Math.floor(num / 10000000);
    const lakh = Math.floor((num % 10000000) / 100000);
    const thousand = Math.floor((num % 100000) / 1000);
    const rest = num % 1000;
    if (crore) parts.push(intWords(crore) + " CRORE");
    if (lakh) parts.push(belowThousand(lakh) + " LAKH");
    if (thousand) parts.push(belowThousand(thousand) + " THOUSAND");
    if (rest) parts.push(belowThousand(rest));
    return parts.join(" ");
  };
  const rupees = Math.floor(n);
  const paise = Math.round((n - rupees) * 100);
  const words = intWords(rupees) || "ZERO";
  return paise ? words + " AND " + belowThousand(paise) + " PAISE" : words;
}

export function stageQueues(rows, page, generatedPis = []) {
  if (page === 11) {
    return {
      Pending: stageQueues(rows, 9).History
        .slice()
        .sort((a, b) => (b.t.actual || "").localeCompare(a.t.actual || "")),
      History: [],
    };
  }
  if (page === 9 || page === 10) {
    const q = { Pending: [], History: [] };
    const type = page === 9 ? "PI" : "PR";
    for (const x of rows) for (const p of x.parts) {
      if (p.type !== type) continue;
      const doc = x.docs.find((d) => d.part === p.id);
      const due = workday(p.date, type === "PI" ? 1 : 0);
      const actual = doc?.date;
      q[doc ? "History" : "Pending"].push({
        x, t: {
          name: "Partly " + type, ref: p.id, due, actual, amount: p.amount,
          delay: Math.max(0, (Date.parse(actual || today()) - Date.parse(due)) / 86400000),
          ...(doc ? { doc } : {}),
        }
      });
    }
    return q;
  }
  if (page === 8) {
    const q = { Pending: [], History: [] };
    for (const x of rows) {
      if (x.term === 2) continue;
      const advance = x.docs.find((d) => d.type === "Advance PI");
      const due = advance ? workday(advance.date, 0) : workday(x.date, 2);
      if (x.bal > 0)
        q.Pending.push({
          x,
          t: {
            name: "Payment type",
            due,
            amount: x.bal,
          },
        });
      for (const p of x.parts)
        q.History.push({
          x,
          t: {
            name: "Payment type",
            due,
            actual: p.date,
            ref: p.id,
            amount: p.amount,
          },
        });
    }
    return q;
  }
  const all = dashboardTasks(rows);
  if (page === 0) return all;
  const q = { Pending: [], History: [] };
  if (page === 3) {
    for (const tab of ["Pending", "History"])
      q[tab] = all[tab]
        .filter(({ t }) => t.name === "PR follow-up")
        .map(({ x, t }) => ({ x, t: { ...t, source: "Partly PR" } }));
    for (const x of rows) {
      if (x.term !== 2) continue;
      const finalTask = x.tasks.find((t) => t.name === "Final collection") || x.history.find((t) => t.name === "Final collection");
      const due =
        finalTask?.due ||
        x.piDueDate ||
          (x.complete ? workday(x.complete, 10) : workday(x.date, 10));
      if (x.bal > 0) {
        q.Pending.push({
          x,
          t: {
            name: "After Delivery collection",
            ref: "",
            invoiceNo: x.doNo || x.id,
            due,
            actual: "",
            amount: x.bal,
            delay: finalTask?.delay ?? (due ? Math.max(0, (Date.parse(today()) - Date.parse(due)) / 86400000) : 0),
            source: "100% After Delivery",
          },
        });
      } else if (x.pay.length) {
        const lastPay = x.pay.map((p) => p.date).sort().at(-1) || "";
        q.History.push({
          x,
          t: {
            name: "After Delivery collection",
            ref: "",
            invoiceNo: x.doNo || x.id,
            due,
            actual: lastPay,
            amount: x.total,
            delay: 0,
            source: "100% After Delivery",
          },
        });
      }
    }
    for (const g of generatedPis) {
      const x = rows.find((r) => r.id === g.orderId || r.po === g.orderNo);
      if (!x || x.term === 2) continue;
      const poMatchedRows = rows.filter(
        (r) =>
          (Array.isArray(g.orderIds) && g.orderIds.includes(r.id)) ||
          (g.orderNo && r.po === g.orderNo),
      );
      const poBal = round(
        (poMatchedRows.length ? poMatchedRows : [x]).reduce(
          (s, r) => s + Number(r.bal || 0),
          0,
        ),
      );
      const partId = g.partId || (g.poKey ? g.poKey.split("::")[1] : "");
      const doc = x.docs.find(
        (d) => d.id === g.docId || (partId && d.part === partId),
      );
      const invDate =
        g.invoiceDate && /^\d{4}-\d{2}-\d{2}/.test(g.invoiceDate)
          ? g.invoiceDate.slice(0, 10)
          : doc?.date || x.date;
      const due = workday(invDate, 3);
      const targetAmount = round(
        Number(g.totalInvoice ?? g.invoiceValue ?? doc?.amount ?? poBal) || 0,
      );
      const events = (poMatchedRows.length ? poMatchedRows : [x]).flatMap((rx) =>
        rx.pay.filter(
          (r) =>
            (doc && (r.ref === doc.id || (doc.part && r.ref === doc.part))) ||
            (g.invoiceNo && r.ref === g.invoiceNo) ||
            (g.savedId && r.ref === g.savedId),
        ),
      );
      const left = round(
        targetAmount - sum(events, "amount") - sum(events, "tds"),
      );
      const actual =
        left <= 0 || poBal <= 0
          ? events.map((e) => e.date).sort().at(-1) ||
          x.pay.map((e) => e.date).sort().at(-1) ||
          ""
          : "";
      q[actual ? "History" : "Pending"].push({
        x,
        t: {
          name: "PI collection",
          ref: doc?.id || "",
          invoiceNo: g.invoiceNo || doc?.uniqueNo || doc?.id || x.id,
          due,
          actual,
          amount: actual ? targetAmount : Math.min(left, poBal),
          delay: Math.max(
            0,
            (Date.parse(actual || today()) - Date.parse(due)) / 86400000,
          ),
          source: "Generate PI",
          doc: {
            ...(doc || {}),
            id: doc?.id || g.invoiceNo || g.savedId,
            type: "PI",
            date: doc?.date || invDate,
            amount: targetAmount,
            uniqueNo: g.invoiceNo || doc?.uniqueNo || doc?.id || x.id,
            partyPo: g.orderNo || doc?.partyPo || x.po,
            partyName: g.buyerName || doc?.partyName || x.party,
            paymentType: g.paymentType || doc?.paymentType || "",
            qty: g.piQty || doc?.qty || x.qty,
        },
      },
      });
  }
  return q;
}
if ([2, 3, 4].includes(page)) {
  for (const tab of Object.keys(q)) {
    q[tab] = all[tab].filter(({ t }) =>
      page === 4
        ? t.name === "Delivery"
        : page === 2
          ? isDocumentTask(t) &&
          (tab === "Pending" || t.name !== "Payment type")
          : ["PI collection", "PR follow-up"].includes(t.name),
    );
  }
  if (page === 2) {
    for (const entry of q.History)
      if (piWorkflow(entry.x, entry.t).canCollect)
    q.Pending.push(entry);
    for (const x of rows)
      if (x.term === 1 && x.bal <= 0 && !x.parts.length && x.docs.some((d) => d.type === "Advance PI"))
        q.Pending.push({ x, t: { name: "Payment type", amount: x.total } });
  }
  return q;
}
for (const x of rows) {
  const paid = x.bal <= 0;
  const done = paid && (page === 5 || !!x.complete);
  const last = x.pay
    .map((p) => p.date)
    .sort()
    .at(-1);
  if (done) {
    q.History.push({
      x,
      t: {
        name: page === 1 ? "Order complete" : "Payment received",
        actual: page === 1 ? [last, x.complete].sort().at(-1) : last,
      },
    });
    continue;
  }
  const collect = x.tasks.find(
    (t) => !isDocumentTask(t) && t.name !== "Delivery",
  );
  const next =
    page === 1
      ? x.tasks[0] || { name: "Delivery" }
      : collect || {
        name: "Outstanding payment",
        due: x.tasks[0]?.due,
        delay: x.tasks[0]?.delay,
      };
  q.Pending.push({ x, t: next });
}
q.Pending.sort((a, b) => (b.t.delay || 0) - (a.t.delay || 0));
q.History.sort((a, b) => (b.t.actual || "").localeCompare(a.t.actual || ""));
return q;
}

/**
 * Normalize an order/PO line-item record coming from internal storage OR an external system/API.
 * Accepts common external column/field aliases so external sources plug in cleanly.
 */
export function normalizeExternalOrder(raw = {}) {
  const pick = (...keys) => {
    for (const k of keys) {
      const v = raw[k];
      if (v !== undefined && v !== null && String(v).trim() !== "") return v;
    }
    return "";
  };
  const num = (v, fallback = 0) => {
    if (v === "" || v == null) return fallback;
    const n = Number(String(v).replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : fallback;
  };
  const rawTerm = pick("term", "Type of PI", "typeOfPi", "paymentTerms", "terms");
  const termIdx =
    typeof rawTerm === "number"
      ? rawTerm
      : /after delivery/i.test(String(rawTerm))
        ? 2
        : /100%\s*advance/i.test(String(rawTerm))
          ? 1
          : /partly/i.test(String(rawTerm))
            ? 0
            : 2;
  const doNo = String(pick("doNo", "DO Number", "DO No.", "DO No", "orderNo", "id"));
  const po = String(pick("po", "Party PO Number", "Party PO", "poNo", "po_number"));
  const id = String(pick("id", "uniqueKey") || doNo);
  const advance = num(pick("advance", "Advance %"), termIdx === 1 ? 100 : termIdx === 0 ? 20 : 0);
  const retention = num(pick("retention", "Retention %"), 0);
  return {
    ...raw,
    id,
    doNo: doNo || id,
    po,
    date: String(pick("date", "Order Date", "PO Date", "orderDate") || today()),
    firm: String(pick("firm", "Firm Name", "firmName", "Firm") || "Purab"),
    party: String(pick("party", "Party Name", "partyName")),
    gstin: String(pick("gstin", "GST Number", "GSTIN", "gstNo")),
    address: String(pick("address", "Address", "partyAddress")),
    contactPerson: String(pick("contactPerson", "Contact Person")),
    whatsapp: String(pick("whatsapp", "WhatsApp No.", "whatsappNo", "phone")),
    receivedFrom: String(pick("receivedFrom", "Order Received From")),
    term: termIdx,
    customerCategory: String(pick("customerCategory", "Customer Category")),
    manager: String(pick("manager", "Marketing Manager", "Manager")),
    applicationType: String(pick("applicationType", "Type of Application")),
    product: String(pick("product", "Product", "itemName")),
    qty: num(pick("qty", "Qty", "Order quantity (MT)", "Qty MT"), 0),
    unit: String(pick("unit", "Unit", "uom") || "MT"),
    rate: num(pick("rate", "Rate"), 0),
    alumina: String(pick("alumina", "Alumina %")),
    iron: String(pick("iron", "Iron %")),
    advance,
    retention,
    transporterType: String(pick("transporterType", "Transporter Type")),
    packagingType: String(pick("packagingType", "Type of Packaging")),
    leadTimeFactory: String(pick("leadTimeFactory", "Lead Time (Reach Factory)")),
    tcRequired: String(pick("tcRequired", "TC Required")),
    paymentToBeTaken: String(pick("paymentToBeTaken", "Payment to Be Taken", "Pending PO")),
    retentionPayment: String(pick("retentionPayment", "Retention Payment") || (retention > 0 ? "Yes" : "No")),
    leadTimePayment: String(pick("leadTimePayment", "Lead Time (Final Payment)")),
    foc: String(pick("foc", "Free Replacement (FOC)")),
   piDueDate: String(pick("piDueDate", "PI Due Date")),
    refNo: String(pick("refNo", "Reference No.")),
    specificConcern: String(pick("specificConcern", "Specific Concern")),
    link: String(pick("link", "PO Copy", "SO Link")),
    delivered: num(pick("delivered", "Dispatched", "Delivered MT"), 0),
    complete: String(pick("complete", "Delivery complete") || ""),
    docs: Array.isArray(raw.docs) ? raw.docs : [],
    parts: Array.isArray(raw.parts) ? raw.parts : [],
    pay: Array.isArray(raw.pay) ? raw.pay : [],
    ship: Array.isArray(raw.ship) ? raw.ship : [],
  };
}

export function normalizeExternalOrders(list = []) {
  return (Array.isArray(list) ? list : []).map(normalizeExternalOrder);
}

/**
 * Group calculated order items by Party PO Number for the expandable PO Order List.
 */
export function groupOrdersByPo(rows = []) {
  const map = new Map();
  for (const x of rows) {
    const key = (x.po || x.doNo || x.id || "").trim() || x.id;
    let g = map.get(key);
    if (!g) {
      g = {
        key,
        po: x.po || x.doNo || x.id,
        doNo: x.doNo || x.id,
        date: x.date,
        party: x.party,
        firm: x.firm || "—",
        manager: x.manager || "—",
        transporterType: x.transporterType || "—",
        retention: x.retention || 0,
        retentionPayment: x.retentionPayment || (x.retention > 0 ? "Yes" : "No"),
        paymentToBeTaken: x.paymentToBeTaken || (x.bal > 0 ? "Yes" : "No"),
        items: [],
        qty: 0,
        delivered: 0,
        pendingQty: 0,
        total: 0,
        paid: 0,
        bal: 0,
        status: "Pending",
        active: true,
      };
      map.set(key, g);
    }
    g.items.push(x);
    g.qty = +(g.qty + Number(x.qty || 0)).toFixed(3);
    g.delivered = +(g.delivered + Number(x.delivered || 0)).toFixed(3);
    g.total = round(g.total + Number(x.total || 0));
    g.paid = round(g.paid + Number(x.paid || 0));
    g.bal = round(g.bal + Number(x.bal || 0));
    if (!g.link && x.link) {
      g.link = x.link;
      g.fileName = x.fileName;
    }
  }
  for (const g of map.values()) {
    g.pendingQty = +Math.max(0, g.qty - g.delivered).toFixed(3);
    g.paymentToBeTaken = g.items[0]?.paymentToBeTaken || (g.bal > 0 ? "Yes" : "No");
    g.status =
      g.bal <= 0 && g.pendingQty <= 0
        ? "Collected"
        : g.items.some((it) => it.bal > 0 && it.tasks?.some((t) => t.delay > 0))
          ? "Overdue"
          : "Pending";
    const doSet = [...new Set(g.items?.map((x) => x.doNo || x.id) || [])];
    g.doNo = doSet.join(", ") || g.doNo;
    g.active = g.pendingQty > 0 || g.bal > 0;
  }
  return Array.from(map.values());
}

/**
 * Group operational queue entries ({ x, t }) by Party PO Number and compute PO-wide totals.
 */
export function groupQueueByPo(entries = [], rows = []) {
  const rowsByPo = new Map();
  for (const r of rows) {
    const k = String(r.po || r.doNo || r.id || "").trim().toLowerCase();
    if (!rowsByPo.has(k)) rowsByPo.set(k, []);
    rowsByPo.get(k).push(r);
  }
  const map = new Map();
  for (const entry of entries) {
    const { x, t } = entry;
    const key = String(t?.doc?.partyPo || x.po || x.doNo || x.id || "").trim().toLowerCase();
    let g = map.get(key);
    if (!g) {
      const poOrders = rowsByPo.get(key) || [x];
      const poOrderValue = round(poOrders.reduce((s, r) => s + Number(r.total || 0), 0));
      const poCollected = round(poOrders.reduce((s, r) => s + Number(r.paid || 0), 0));
      const poBalance = round(poOrders.reduce((s, r) => s + Number(r.bal || 0), 0));
      const poTotalQty = +poOrders.reduce((s, r) => s + Number(r.qty || 0), 0).toFixed(3);
      const pendingQty = +poOrders.filter((r) => r.bal > 0).reduce((s, r) => s + Number(r.qty || 0), 0).toFixed(3);
      g = {
        key,
        po: t?.doc?.partyPo || x.po || x.doNo || x.id,
        party: t?.doc?.partyName || x.party || "",
        firm: x.firm || "—",
        due: t.due || "",
        actual: t.actual || "",
        delay: Number(t.delay || 0),
        items: [],
        poOrders,
        poOrderValue,
        poCollected,
        poBalance,
        poTotalQty,
        pendingQty: pendingQty || poTotalQty,
        stageQty: 0,
        stageAmount: 0,
        rep: entry,
      };
      map.set(key, g);
    }
    g.items.push(entry);
    if (t.due && (!g.due || t.due < g.due)) g.due = t.due;
    if (t.actual && (!g.actual || t.actual > g.actual)) g.actual = t.actual;
    if ((t.delay || 0) > g.delay) g.delay = t.delay || 0;
    const partObj = x.parts?.find((p) => p.id === t.ref);
    const itemQty = Number(partObj?.qty || t?.doc?.qty || x.qty || 0);
    const itemAmt = t.actual
      ? Number(t.doc?.amount || partObj?.amount || t.amount || 0)
      : Number(t.amount > 0 ? Math.min(t.amount, x.bal) : x.bal);
    g.stageQty = +(g.stageQty + itemQty).toFixed(3);
    g.stageAmount = round(g.stageAmount + itemAmt);
  }
  for (const g of map.values()) {
    const doSet = [...new Set(g.items.map(({ x }) => x.doNo || x.id).filter(Boolean))];
    g.doNo = doSet.join(", ") || g.rep.x.doNo || g.rep.x.id;
  }
  return Array.from(map.values());
}

/**
 * Allocate a requested PO quantity across constituent orders for Type Of Payment.
 */
export function allocatePoPayType(poOrders = [], totalQty = 0, gstPct = 18) {
  let rem = Number(totalQty || 0);
  const mult = 1 + (Number.isFinite(Number(gstPct)) ? Number(gstPct) : 18) / 100;
  const candidates = poOrders.filter((r) => r.bal > 0);
  const list = candidates.length ? candidates : poOrders;
  const slices = [];
  let totalAmount = 0;
  for (const item of list) {
    if (rem <= 0) break;
    const takeQty = +Math.min(rem, Number(item.qty || 0)).toFixed(3);
    if (takeQty <= 0) continue;
    const cap = item.term === 1 ? item.total : item.bal;
    const amount = Math.min(round(takeQty * item.rate * mult), cap);
    if (amount <= 0) continue;
    slices.push({ item, qty: takeQty, amount });
    totalAmount = round(totalAmount + amount);
    rem = +(rem - takeQty).toFixed(3);
  }
  return { slices, totalAmount, unallocatedQty: rem };
}

/**
 * Normalize a Material Receipt row from internal storage OR external Material Receipt sheet/API.
 */
export function normalizeMaterialReceipt(raw = {}) {
  const pick = (...keys) => {
    for (const k of keys) {
      const v = raw[k];
      if (v !== undefined && v !== null && String(v).trim() !== "") return v;
    }
    return "";
  };
  const num = (v, fallback = 0) => {
    if (v === "" || v == null) return fallback;
    const n = Number(String(v).replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    ...raw,
    id: String(pick("id", "D-Sr No.", "dSrNo", "billNo", "Bill No.")),
    billNo: String(pick("billNo", "Bill No.", "bill_no")),
    doNo: String(pick("doNo", "DO No.", "DO Number", "do_no")),
    po: String(pick("po", "PO No.", "Party PO Number", "Party PO", "po_no")),
    dSrNo: String(pick("dSrNo", "D-Sr No.", "d_sr_no")),
    lgstSrNo: String(pick("lgstSrNo", "LGST-Sr No.", "lgst_sr_no")),
    receivedDate: String(pick("receivedDate", "Received Date", "received_date")),
    grnNo: String(pick("grnNo", "GRN No.", "grn_no") || "0"),
    arrivalProof: String(pick("arrivalProof", "Arrival Proof", "arrival_proof")),
    billDate: String(pick("billDate", "Bill Date", "bill_date")),
    firmName: String(pick("firmName", "Firm Name", "firm", "Firm") || "PMMPL ORDER"),
    party: String(pick("party", "Party", "Party Name", "partyName")),
    product: String(pick("product", "Product", "itemName")),
    truckNo: String(pick("truckNo", "Truck", "Vehicle No.", "truck_no")),
    transporterName: String(pick("transporterName", "Transporter Name", "transporter_name")),
    transporterRate: String(pick("transporterRate", "Transporter Rate", "transporter_rate")),
    bilty: String(pick("bilty", "Bilty", "biltyNo")),
    dispatchQty: num(pick("dispatchQty", "Dispatch Qty", "Qty", "qty"), 0),
    receiptQty: num(pick("receiptQty", "Receipt Qty", "receipt_qty"), 0),
    billAmount: num(pick("billAmount", "Bill Amount", "bill_amount"), 0),
    rate: num(pick("rate", "Rate"), 0),
    daysTaken: String(pick("daysTaken", "Days Taken", "days_taken") || "—"),
  };
}

export function normalizeMaterialReceipts(list = []) {
  return (Array.isArray(list) ? list : []).map(normalizeMaterialReceipt);
}

/**
 * Group Material Receipt line items by Bill No. + PO so multi-product bills expand cleanly.
 */
export function groupReceiptsByBill(receipts = []) {
  const map = new Map();
  for (const r of receipts) {
    const key = [r.billNo || r.id, r.po || "", r.doNo || ""].join("::");
    let g = map.get(key);
    if (!g) {
      g = {
        key,
        billNo: r.billNo || "—",
        doNo: r.doNo || "—",
        po: r.po || "—",
        receivedDate: r.receivedDate || "",
        grnNo: r.grnNo || "0",
        arrivalProof: r.arrivalProof || "",
        billDate: r.billDate || "",
        firmName: r.firmName || "—",
        party: r.party || "—",
        transporterName: r.transporterName || "—",
        transporterRate: r.transporterRate || "—",
        bilty: r.bilty || "Not required",
        daysTaken: r.daysTaken || "—",
        items: [],
        dSrList: [],
        lgstList: [],
        dispatchQty: 0,
        receiptQty: 0,
        billAmount: 0,
      };
      map.set(key, g);
    }
    g.items.push(r);
    if (r.dSrNo && !g.dSrList.includes(r.dSrNo)) g.dSrList.push(r.dSrNo);
    if (r.lgstSrNo && !g.lgstList.includes(r.lgstSrNo)) g.lgstList.push(r.lgstSrNo);
    if (!g.arrivalProof && r.arrivalProof) g.arrivalProof = r.arrivalProof;
    if (!g.billDate && r.billDate) g.billDate = r.billDate;
    g.dispatchQty = +(g.dispatchQty + Number(r.dispatchQty || 0)).toFixed(3);
    g.receiptQty = +(g.receiptQty + Number(r.receiptQty || 0)).toFixed(3);
    g.billAmount = round(g.billAmount + Number(r.billAmount || 0));
  }
  return Array.from(map.values());
}

/**
 * Derive live Collection status for a given PO Number by matching orders & collections.
 */
export function collectionStatusForPo(po, rows = []) {
  const key = String(po || "").trim().toLowerCase();
  if (!key) return "Pending";
  const matched = rows.filter(
    (r) => String(r.po || "").trim().toLowerCase() === key,
  );
  if (!matched.length) return "Pending";
  const total = round(matched.reduce((s, r) => s + Number(r.total || 0), 0));
  const paid = round(matched.reduce((s, r) => s + Number(r.paid || 0), 0));
  const bal = round(matched.reduce((s, r) => s + Number(r.bal || 0), 0));
  if (total > 0 && bal <= 0) return "Collection Done";
  if (paid > 0 && bal > 0) return "Partial Collection";
  if (matched.some((r) => r.tasks?.some((t) => t.delay > 0))) return "Overdue";
  return "Pending Collection";
}

export function sampleReceipts() {
  return normalizeMaterialReceipts([
    {
      id: "MR-903-1",
      billNo: "903",
      doNo: "DO-436",
      po: "PO-7808",
      dSrNo: "D-2066",
      lgstSrNo: "LGST-1638",
      receivedDate: shift(today(), -7),
      grnNo: "00",
      arrivalProof: "https://example.com/grn-903",
      billDate: "",
      firmName: "PMMPL ORDER",
      party: "Westline Metals",
      product: "LC-60",
      truckNo: "CG04MU8288",
      transporterName: "Shree Ji Transporter",
      transporterRate: "₹11,100 Fixed",
      bilty: "676",
      dispatchQty: 5.04,
      receiptQty: 5.04,
      billAmount: 181440,
      daysTaken: "0d",
    },
    {
      id: "MR-903-2",
      billNo: "903",
      doNo: "DO-436",
      po: "PO-7808",
      dSrNo: "D-2067",
      lgstSrNo: "LGST-1639",
      receivedDate: shift(today(), -7),
      grnNo: "00",
      arrivalProof: "https://example.com/grn-903",
      billDate: "",
      firmName: "PMMPL ORDER",
      party: "Westline Metals",
      product: "Pasheat C",
      truckNo: "CG04MU8288",
      transporterName: "Shree Ji Transporter",
      transporterRate: "₹11,100 Fixed",
      bilty: "676",
      dispatchQty: 23.6,
      receiptQty: 23.6,
      billAmount: 362320,
      daysTaken: "0d",
    },
    {
      id: "MR-685",
      billNo: "685",
      doNo: "DO-3298",
      po: "PO-7812",
      dSrNo: "D-1431",
      lgstSrNo: "LGST-906",
      receivedDate: shift(today(), -1),
      grnNo: "00",
      arrivalProof: "https://example.com/grn-685",
      billDate: "",
      firmName: "PURAB ORDER",
      party: "Kalinganagar Steels",
      product: "Refractory bricks",
      truckNo: "OD02AB1120",
      transporterName: "Shree Ji Transporter",
      transporterRate: "₹480 / MT",
      bilty: "662",
      dispatchQty: 35.35,
      receiptQty: 35.35,
      billAmount: 417130,
      daysTaken: "0d",
    },
    {
      id: "MR-923",
      billNo: "923",
      doNo: "DO-3297",
      po: "PO-7811",
      dSrNo: "D-2104",
      lgstSrNo: "LGST-1675",
      receivedDate: shift(today(), -4),
      grnNo: "00",
      arrivalProof: "https://example.com/grn-923",
      billDate: "",
      firmName: "PMMPL ORDER",
      party: "Triveni Castings",
      product: "Refractory bricks",
      truckNo: "CG04JA4421",
      transporterName: "Direct Supply",
      transporterRate: "—",
      bilty: "Not required",
      dispatchQty: 30.2,
      receiptQty: 30.2,
      billAmount: 356360,
      daysTaken: "—",
    },
    {
      id: "MR-913",
      billNo: "913",
      doNo: "DO-3291",
      po: "PO-7805",
      dSrNo: "D-2087",
      lgstSrNo: "LGST-1658",
      receivedDate: shift(today(), -2),
      grnNo: "00",
      arrivalProof: "https://example.com/grn-913",
      billDate: "",
      firmName: "PMMPL ORDER",
      party: "Navya Cement",
      product: "Refractory bricks",
      truckNo: "KA01TR8821",
      transporterName: "Sri HuligemmaDevi Transport",
      transporterRate: "₹1,08,000 Fixed",
      bilty: "122",
      dispatchQty: 25,
      receiptQty: 25,
      billAmount: 295000,
      daysTaken: "0d",
    },
    {
      id: "MR-831",
      billNo: "831-01",
      doNo: "DO-831",
      po: "5000017196",
      dSrNo: "D-2099",
      lgstSrNo: "LGST-1680",
      receivedDate: shift(today(), -3),
      grnNo: "0",
      arrivalProof: "https://example.com/grn-831",
      billDate: shift(today(), -3),
      firmName: "PURAB ORDER",
      party: "Rashmi Metaliks Limited",
      product: "Pasheat K",
      truckNo: "WB33C9012",
      transporterName: "Laxmi Transport",
      transporterRate: "₹27,900 Fixed",
      bilty: "347",
      dispatchQty: 500,
      receiptQty: 500,
      billAmount: 17700,
      daysTaken: "0d",
    },
  ]);
}

export const ACCESS_FIRMS = [
  { key: "Purab", label: "Purab — PMMPL(ii)", prefix: "PMMPL(ii)" },
  { key: "Madhya", label: "Madhya — PMMPL", prefix: "PMMPL" },
  { key: "RKL", label: "RKL — PMPL", prefix: "PMPL" },
];

export const ACCESS_PAGES = [
  { id: 0, label: "Dashboard", group: "Workspace" },
  { id: 1, label: "Orders", group: "Workspace" },
  { id: 4, label: "Delivery", group: "Workspace" },
  { id: 5, label: "Payment reminders", group: "Workspace" },
  { id: 8, label: "Type Of Payment", group: "Operations" },
  { id: 9, label: "Partly Proforma Invoice", group: "Operations" },
  { id: 11, label: "Generate Proforma Invoice", group: "Operations" },
  { id: 10, label: "Partly Payment Reminder", group: "Operations" },
  { id: 3, label: "Collections", group: "Operations" },
  { id: 12, label: "User Access", group: "Admin" },
];

export const DEFAULT_USERS = [
  {
    id: "USR-1",
    userId: "admin@pasmin.com",
    shortId: "admin",
    name: "System Admin",
    password: "passary@123",
    role: "Admin",
    firms: ["Purab", "Madhya", "RKL"],
    pages: [0, 1, 4, 5, 8, 9, 11, 10, 3, 12],
    status: "Active",
  },
];

export function parseFirmAccessList(raw) {
  const allKeys = ACCESS_FIRMS.map((f) => f.key);
  const parts = Array.isArray(raw)
    ? raw
    : String(raw || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
  if (!parts.length) return [];
  if (parts.some((s) => /^all(\s+firms)?$/i.test(s))) return [...allKeys];
  const valid = [];
  for (const part of parts) {
    const low = part.toLowerCase();
    const hit = ACCESS_FIRMS.find(
      (f) => f.key.toLowerCase() === low || f.label.toLowerCase() === low || f.prefix.toLowerCase() === low,
    );
    if (hit && !valid.includes(hit.key)) valid.push(hit.key);
  }
  return valid;
}

export function parsePageAccessList(raw) {
  const allIds = ACCESS_PAGES.map((p) => p.id);
  const parts = Array.isArray(raw)
    ? raw
    : String(raw || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
  if (!parts.length) return [];
  if (parts.some((s) => /^all(\s+pages)?$/i.test(String(s)))) return [...allIds];
  const valid = [];
  for (const part of parts) {
    if (typeof part === "number" || /^\d+$/.test(String(part))) {
      const idNum = Number(part);
      if (ACCESS_PAGES.some((p) => p.id === idNum) && !valid.includes(idNum)) {
        valid.push(idNum);
      }
      continue;
    }
    const low = String(part).toLowerCase();
    const hit = ACCESS_PAGES.find((p) => p.label.toLowerCase() === low);
    if (hit && !valid.includes(hit.id)) valid.push(hit.id);
  }
  return valid;
}

export function loadDefaultUsers(storedList) {
  if (!Array.isArray(storedList) || !storedList.length) {
    return DEFAULT_USERS.map((u) => ({ ...u, firms: [...u.firms], pages: [...u.pages] }));
  }
  const normalized = storedList
    .filter((u) => u && String(u.userId || "").trim())
    .map((u) => {
      const parsedFirms = parseFirmAccessList(u.firms);
      const parsedPages = parsePageAccessList(u.pages);
      return {
        id: String(u.id || "USR-" + Date.now()),
        userId: String(u.userId || "").trim(),
        shortId: String(u.shortId || String(u.userId || "").split("@")[0] || "").trim(),
        name: String(u.name || u.userId || "User").trim(),
        password: String(u.password || ""),
        role: String(u.role || "User"),
        firms: parsedFirms.length ? parsedFirms : ["Purab"],
        pages: parsedPages.length ? parsedPages : [0],
        status: u.status === "Inactive" ? "Inactive" : "Active",
      };
    });
  return normalized.length ? normalized : DEFAULT_USERS.map((u) => ({ ...u }));
}

function userAvatarCode(name, userId) {
  const words = String(name || userId || "U").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(words[0] || "U").slice(0, 2).toUpperCase();
}

export function authenticateUser({ username = "", password = "", users = DEFAULT_USERS } = {}) {
  const u = String(username || "").trim().toLowerCase();
  const p = String(password || "");
  if (!u || !p) {
    return { ok: false, error: "Enter both Login ID and Password to continue." };
  }
  const pool = loadDefaultUsers(users);
  const acc = pool.find(
    (a) =>
      String(a.userId || "").trim().toLowerCase() === u ||
      (a.shortId && String(a.shortId).trim().toLowerCase() === u),
  );
  if (!acc) {
    return { ok: false, error: "Invalid Login ID. Check your User ID and try again." };
  }
  if (acc.status === "Inactive") {
    return { ok: false, error: "This account is inactive. Contact your administrator." };
  }
  if (acc.password !== p) {
    return { ok: false, error: "Incorrect password. Please try again." };
  }
  const allowedFirms = Array.isArray(acc.firms) ? [...acc.firms] : [];
  const allowedPages = Array.isArray(acc.pages) ? [...acc.pages] : [0];
  return {
    ok: true,
    session: {
      id: acc.id,
      userId: acc.userId,
      shortId: acc.shortId || acc.userId.split("@")[0],
      name: acc.name || acc.userId,
      role: acc.role || "User",
      code: userAvatarCode(acc.name, acc.userId),
      firms: allowedFirms,
      pages: allowedPages,
      loginAt: today(),
    },
  };
}

function matchesReceiptFirmLabel(firmStr, allowedUpperSet) {
  const txt = String(firmStr || "");
  if (allowedUpperSet.has("PURAB") && /purab|pmmpl\s*\(\s*ii\s*\)/i.test(txt)) return true;
  if (allowedUpperSet.has("MADHYA") && /madhya|\bpmmpl\b(?!\s*\(\s*ii\s*\))/i.test(txt)) return true;
  if (allowedUpperSet.has("RKL") && /rkl|\bpmpl\b|rourkela/i.test(txt)) return true;
  return false;
}

export function filterRecordsByFirm({
  orders = [],
  receipts = [],
  generatedPis = [],
  timings = [],
  firm = "All",
  firms = null,
} = {}) {
  const rawList =
    Array.isArray(firms) && firms.length
      ? firms.map((s) => String(s || "").trim()).filter(Boolean)
      : [String(firm || "All").trim()].filter(Boolean);
  const allFirmKeys = ACCESS_FIRMS.map((f) => f.key.toUpperCase());
  const selectedUpper = new Set(rawList.map((s) => s.toUpperCase()));
  if (
    !rawList.length ||
    selectedUpper.has("ALL") ||
    allFirmKeys.every((k) => selectedUpper.has(k))
  ) {
    return { orders, receipts, generatedPis, timings };
  }
  const orderFirmByPo = new Map();
  for (const o of orders) {
    const poKey = String(o.po || "").trim().toLowerCase();
    if (poKey && !orderFirmByPo.has(poKey)) {
      orderFirmByPo.set(poKey, String(o.firm || "Purab").trim().toUpperCase());
    }
  }
  const scopedOrders = orders.filter((x) =>
    selectedUpper.has(String(x.firm || "Purab").trim().toUpperCase()),
  );
  const orderIds = new Set(scopedOrders.map((x) => x.id));
  const scopedReceipts = receipts.filter((r) => {
    const poKey = String(r.po || "").trim().toLowerCase();
    if (poKey && orderFirmByPo.has(poKey)) {
      return selectedUpper.has(orderFirmByPo.get(poKey));
    }
    return matchesReceiptFirmLabel(r.firmName, selectedUpper);
  });
  const scopedGeneratedPis = generatedPis.filter((g) =>
    selectedUpper.has(String(g.firm || "Purab").trim().toUpperCase()),
  );
  const scopedTimings = timings.filter((t) => orderIds.has(t.id));
  return {
    orders: scopedOrders,
    receipts: scopedReceipts,
    generatedPis: scopedGeneratedPis,
    timings: scopedTimings,
  };
}
