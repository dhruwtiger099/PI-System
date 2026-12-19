
const BOOK_ = "1A83-s2927hfFc3nAitj6WSNm4dDzitFF-vFAtv8W3Dc";
const DEFAULT_DRIVE_FOLDER_ID_ = "17KH1-r02tAq1VMINPJnbIWqJ6qN6eXzo";
const FIRM_META_ = {
  Purab: {
    prefix: "PMMPL(ii)",
    name: "Passary Minerals Purab Private Limited",
    address: "C/o Bansal Cement Pvt. Ltd., Tata Metaliks Road, J.L. No. 114, L.R. Khatian No. 379, Plot No. 39, Mathura Kismat, Kharagpur, West Medinipur, WB - 721303",
    phone: "+91 79780 34810",
    email: "pmpurab@gmail.com",
    gstin: "19AAKCP0139Q1ZT",
    cin: "U74999WB2018PTC227104",
  },
  Madhya: {
    prefix: "PMMPL",
    name: "Passary Minerals Madhya Private Limited",
    address: "Shop No 207-209 & 218-220, Shriram Business Park, Block C, Vidhan Sabha Road, Ama Seoni, Raipur, Chhattisgarh, 493111",
    phone: "+91 7223844007",
    email: "pmmpl@pasmin.com · jayant@pasmin.com",
    gstin: "22AHCP9274B1ZI",
    cin: "C14100CT2014PTC001598",
  },
  RKL: {
    prefix: "PMPL",
    name: "Passary Minerals Private Limited",
    address: "Kachary Road, Rourkela - 769012, Sundargarh, Odisha, India",
    phone: "+91 6612500547",
    email: "info@pasmin.com · marketing@pasmin.com",
    gstin: "21AABCP0611Q1ZD",
    cin: "—",
  },
};
function extractDriveFolderId_(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  const match = s.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  const id = match ? match[1] : s;
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(id) || /^[0-9a-f]{64}$/i.test(id)) return "";
  return id;
}
function resolveDriveFolderId_(req) {
  const fromReq = req && req.driveFolderId ? extractDriveFolderId_(req.driveFolderId) : "";
  let fromProp = "";
  try {
    if (typeof PropertiesService !== "undefined" && PropertiesService.getScriptProperties) {
      fromProp = extractDriveFolderId_(
        PropertiesService.getScriptProperties().getProperty("PMMPL_DRIVE_FOLDER_ID") || "",
      );
    }
  } catch {}
  return fromReq || fromProp || DEFAULT_DRIVE_FOLDER_ID_;
}
function saveBlobToDriveFolder_(blob, folderId) {
  const fid = extractDriveFolderId_(folderId) || resolveDriveFolderId_();
  let file;
  if (fid && typeof DriveApp !== "undefined" && typeof DriveApp.getFolderById === "function") {
    let folder;
    try {
      folder = DriveApp.getFolderById(fid);
    } catch (err) {
      throw Error("Cannot open Drive folder " + fid + ": " + (err && err.message ? err.message : err));
    }
    file = folder.createFile(blob);
  } else {
    file = DriveApp.createFile(blob);
  }
  try {
    if (file && typeof file.setSharing === "function" && DriveApp.Access && DriveApp.Permission) {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }
  } catch {}
  return file.getUrl();
}
function escHtml_(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function buildGeneratedPiBlob_(f) {
  const firmKey = FIRM_META_[f.firm] ? f.firm : "Purab";
  const firm = FIRM_META_[firmKey];
  const invNo = String(f.invoiceNo || "Proforma-Invoice").trim();
  const safeBase = invNo.replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "Proforma-Invoice";
  const items = Array.isArray(f.items) && f.items.length
    ? f.items
    : [{
        slNo: "1",
        itemDescription: f.itemDescription || "—",
        uom: f.uom || "MT",
        piQty: f.piQty || "",
        rate: f.rate || "",
        dutyType: f.dutyType || "GST",
        dutyRate: f.dutyRate || "18%",
      }];
  const itemRowsHtml = items.map((it, idx) => {
    const qty = Number(it.piQty || 0);
    const rate = Number(it.rate || 0);
    const assessable = round_(qty * rate);
    const dutyPct = String(it.dutyType || "").toUpperCase() === "NONE" ? 0 : (parseFloat(it.dutyRate || "18") || 0);
    const gross = round_(assessable * (1 + dutyPct / 100));
    return "<tr>" +
      "<td>" + escHtml_(it.slNo || String(idx + 1)) + "</td>" +
      "<td>" + escHtml_(it.itemDescription || "—") + "</td>" +
      "<td>" + escHtml_(it.uom || "MT") + "</td>" +
      "<td class='num'>" + escHtml_(qty ? qty.toFixed(2) : "—") + "</td>" +
      "<td class='num'>" + escHtml_(rate ? rate.toFixed(2) : "—") + "</td>" +
      "<td class='num'>" + escHtml_(assessable.toFixed(2)) + "</td>" +
      "<td>" + escHtml_(it.dutyType || "GST") + " " + escHtml_(it.dutyRate || "") + "</td>" +
      "<td class='num'>" + escHtml_(gross.toFixed(2)) + "</td>" +
      "</tr>";
  }).join("");
  const termsHtml = (Array.isArray(f.termsList) ? f.termsList : [])
    .filter(Boolean)
    .map((t, i) => "<li>" + (i + 1) + ". " + escHtml_(t) + "</li>")
    .join("");
  const html = "<!DOCTYPE html><html><head><meta charset='UTF-8'><style>" +
    "body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#0f172a;margin:24px;}" +
    ".head{border:1px solid #cbd5e1;padding:12px 14px;border-radius:6px;margin-bottom:12px;}" +
    ".title{font-size:16px;font-weight:700;color:#143e9e;margin:0 0 4px;}" +
    ".sub{font-size:10px;color:#475569;line-height:1.4;}" +
    ".grid{width:100%;border-collapse:collapse;margin-bottom:12px;}" +
    ".grid td,.grid th{border:1px solid #cbd5e1;padding:6px 8px;vertical-align:top;}" +
    ".grid th{background:#f1f5f9;font-size:10px;text-transform:uppercase;color:#334155;}" +
    ".num{text-align:right;font-variant-numeric:tabular-nums;}" +
    ".tot{width:320px;margin-left:auto;border-collapse:collapse;margin-bottom:12px;}" +
    ".tot td{border:1px solid #cbd5e1;padding:5px 8px;}" +
    ".pay{background:#eff6ff;font-weight:700;color:#1e3a8a;}" +
    "ul{list-style:none;padding:0;margin:4px 0 0;font-size:10px;color:#334155;}" +
    "</style></head><body>" +
    "<div class='head'><div class='title'>PROFORMA INVOICE</div>" +
    "<div><strong>" + escHtml_(firm.name) + "</strong></div>" +
    "<div class='sub'>" + escHtml_(firm.address) + "<br>Phone: " + escHtml_(firm.phone) + " | Email: " + escHtml_(firm.email) + " | GSTIN: " + escHtml_(firm.gstin) + " | CIN: " + escHtml_(firm.cin) + "</div></div>" +
    "<table class='grid'>" +
    "<tr><td width='50%'><strong>Party Name:</strong> " + escHtml_(f.buyerName || "—") + "<br><strong>Address:</strong> " + escHtml_(f.buyerAddress || "—") + "<br><strong>Buyer GSTIN:</strong> " + escHtml_(f.buyerGstin || "—") + "</td>" +
    "<td width='50%'><strong>PI No.:</strong> " + escHtml_(invNo) + "<br><strong>PI Date:</strong> " + escHtml_(f.invoiceDate || "—") + "<br><strong>Party PO:</strong> " + escHtml_(f.orderNo || "—") + " | <strong>DO:</strong> " + escHtml_(f.doNo || f.orderId || "—") + "<br><strong>Terms:</strong> " + escHtml_(f.paymentTerms || "—") + (f.paymentType ? " (" + escHtml_(f.paymentType) + ")" : "") + "</td></tr></table>" +
    "<table class='grid'><thead><tr><th>Sl.</th><th>Description</th><th>UOM</th><th class='num'>Qty</th><th class='num'>Rate</th><th class='num'>Assessable</th><th>Duty</th><th class='num'>Gross</th></tr></thead><tbody>" +
    itemRowsHtml + "</tbody></table>" +
    (f.advanceNote ? "<p><strong>Note:</strong> " + escHtml_(f.advanceNote) + "</p>" : "") +
    "<table class='tot'>" +
    "<tr><td>Assessable Value</td><td class='num'>" + escHtml_(round_(Number(f.assessable || 0)).toFixed(2)) + "</td></tr>" +
    "<tr><td>GST / Duty</td><td class='num'>" + escHtml_(round_(Number(f.dutyAmount || 0)).toFixed(2)) + "</td></tr>" +
    "<tr><td>Gross Value</td><td class='num'>" + escHtml_(round_(Number(f.grossValue || 0)).toFixed(2)) + "</td></tr>" +
    "<tr class='pay'><td>Net Proforma Invoice Payable</td><td class='num'>" + escHtml_(round_(Number(f.totalInvoice || f.invoiceValue || 0)).toFixed(2)) + "</td></tr>" +
    "</table>" +
    (termsHtml ? "<div><strong>Terms &amp; Conditions</strong><ul>" + termsHtml + "</ul></div>" : "") +
    "</body></html>";
  const rawBlob = Utilities.newBlob(html, "text/html", safeBase + ".html");
  if (rawBlob && typeof rawBlob.getAs === "function") {
    try {
      const pdfBlob = rawBlob.getAs("application/pdf");
      if (pdfBlob) {
        if (typeof pdfBlob.setName === "function") pdfBlob.setName(safeBase + ".pdf");
        return pdfBlob;
      }
    } catch {}
  }
  return rawBlob;
}
const ORDER_BASE_HEAD_ =
  "Timestamp|Order No|Order Date|Party PO|Party Name|Product|Qty MT|Rate|Terms|Advance %|Retention %|SO Link|Order Value|Collected|Balance|Status|Delivered MT|Pending MT|Delivery complete|Advance PI · Planned|Advance PI · Actual|Advance PI · Delay (days)|Payment type · Planned|Payment type · Actual|Payment type · Delay (days)|Final collection · Planned|Final collection · Actual|Final collection · Delay (days)";
const COL_BASE_HEAD_ =
  "Timestamp|Order No|Receipt Date|Document ID|Received|TDS|Mode|UTR / Cheque|Proof Link|Total";
const HEAD_ = {
  Orders: ORDER_BASE_HEAD_ + "|Firm|DO No|Meta",
  Parts:
    "Timestamp|Order No|Entry Date|Part ID|Type|Qty MT|Amount|Make PI / PR · Planned|Make PI / PR · Actual|Make PI / PR · Delay (days)",
  Documents:
    "Timestamp|Order No|Entry Date|Document ID|Type|Part ID|Amount|Copy Link|Collection · Planned|Collection · Actual|Collection · Delay (days)|Unique No|Party PO|Party Name|Type Of Payment|Qty MT|Last Date Of Collection",
  Collections: COL_BASE_HEAD_ + "|Party Po No|Transportation Charge|Type Of Payment|GST Type",
  Delivery: "Timestamp|Order No|Delivery Date|Qty MT",
};
const TERMS_ = [
  "Partly Advance Partly PI",
  "100% Advance",
  "100% After Delivery",
];
function setup(){
  const state=loadOrders();
  console.log("Connected to PMMPL. Order count: "+state.orders.length);
}
function book_(){
  return SpreadsheetApp.openById(BOOK_);
}
function require_(ok, s) {
  if (!ok) throw Error(s);
}
function round_(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
function guard_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}
function loadOrders() {
  return guard_(() => read_(book_()));
}
function fmtDate_(v) {
  return v instanceof Date
    ? Utilities.formatDate(v, "Asia/Kolkata", "yyyy-MM-dd")
    : String(v || "");
}
function fmtTs_(v) {
  return v instanceof Date
    ? Utilities.formatDate(v, "Asia/Kolkata", "MM/dd/yyyy HH:mm:ss")
    : String(v || "");
}
function readReceipts_(ss) {
  const mrSh =
    ss.getSheetByName("Material Receipt") || ss.getSheetByName("MaterialReceipt");
  const receipts = [];
  if (mrSh && mrSh.getLastRow() > 1) {
    const mrRows = mrSh.getDataRange().getValues();
    const mrHdr = mrRows.shift().map((h) => String(h || "").trim());
    mrRows.forEach((r) => {
      if (!r.some((v) => v !== "")) return;
      const obj = {};
      mrHdr.forEach((h, idx) => {
        if (h) obj[h] = r[idx] instanceof Date ? fmtDate_(r[idx]) : r[idx];
      });
      receipts.push(obj);
    });
  }
  return receipts;
}
const PAGE_LABELS_ = {
  0: "Dashboard",
  1: "Orders",
  3: "Collections",
  4: "Delivery",
  5: "Payment reminders",
  8: "Type Of Payment",
  9: "Partly Proforma Invoice",
  10: "Partly Payment Reminder",
  11: "Generate Proforma Invoice",
  12: "User Access",
};
const LOGIN_HEAD_ = [
  "User ID", "Full Name", "Login ID / Email", "Short ID", "Password",
  "Role", "Firm Access", "Page Access", "Status", "Updated At",
];
function parseLoginPages_(raw) {
  if (Array.isArray(raw)) return raw.map(Number).filter((n) => n in PAGE_LABELS_);
  const txt = String(raw || "").trim();
  if (!txt) return [0];
  if (/^all(\s+pages)?$/i.test(txt)) return Object.keys(PAGE_LABELS_).map(Number);
  const out = [];
  txt.split(",").forEach((part) => {
    const s = part.trim();
    if (!s) return;
    if (/^\d+$/.test(s) && Number(s) in PAGE_LABELS_) {
      if (out.indexOf(Number(s)) < 0) out.push(Number(s));
      return;
    }
    const low = s.toLowerCase();
    for (const k in PAGE_LABELS_) {
      if (PAGE_LABELS_[k].toLowerCase() === low && out.indexOf(Number(k)) < 0) {
        out.push(Number(k));
      }
    }
  });
  return out.length ? out : [0];
}
function parseLoginFirms_(raw) {
  if (Array.isArray(raw)) return raw.filter(Boolean);
  const txt = String(raw || "").trim();
  if (!txt) return ["Purab"];
  if (/^all(\s+firms)?$/i.test(txt)) return ["Purab", "Madhya", "RKL"];
  return txt.split(",").map((s) => s.trim()).filter(Boolean);
}
function readUsers_(ss) {
  const sh = ss.getSheetByName("Login") || ss.getSheetByName("Users");
  const users = [], loginKeys = [];
  if (!sh || sh.getLastRow() < 2) return { users, loginKeys };
  const rows = sh.getDataRange().getValues();
  const uh = hdrIndexMap_(rows.shift() || []).first;
  rows.forEach((r, idx) => {
    if (!r.some((v) => v !== "")) return;
    const g = (name) => (name in uh ? String(r[uh[name]] || "").trim() : "");
    const userId = g("Login ID / Email");
    if (!userId) return;
    const uid = g("User ID") || ("USR-" + (idx + 1));
    const uObj = {
      id: uid,
      name: g("Full Name") || userId,
      userId,
      shortId: g("Short ID") || userId.split("@")[0],
      password: g("Password"),
      role: g("Role") || "User",
      firms: parseLoginFirms_(g("Firm Access")),
      pages: parseLoginPages_(g("Page Access")),
      status: g("Status") === "Inactive" ? "Inactive" : "Active",
    };
    users.push(uObj);
    loginKeys.push([uid, userId, g("Updated At")]);
  });
  return { users, loginKeys };
}
const GENERATED_PI_HEAD_ = [
  "Saved ID", "Invoice No", "Invoice Date", "Firm", "Party PO",
  "Order No (DO)", "Party Name", "Item Description", "Qty", "Rate",
  "Total Invoice", "Data JSON",
];
function readGeneratedPis_(ss) {
  const sh = ss.getSheetByName("Generated PIs");
  const generatedPis = [], piKeys = [];
  if (!sh || sh.getLastRow() < 2) return { generatedPis, piKeys };
  const rows = sh.getDataRange().getValues();
  const gh = hdrIndexMap_(rows.shift() || []).first;
  rows.forEach((r) => {
    if (!r.some((v) => v !== "")) return;
    const g = (name) => (name in gh ? r[gh[name]] : "");
    let obj = {};
    try {
      const rawJson = String(g("Data JSON") || "").trim();
      if (rawJson) obj = JSON.parse(rawJson);
    } catch {}
    const savedId = String(g("Saved ID") || obj.savedId || "").trim();
    const invoiceNo = String(g("Invoice No") || obj.invoiceNo || "").trim();
    if (!savedId && !invoiceNo) return;
    const rec = {
      ...obj,
      savedId: savedId || ("GPI-" + invoiceNo),
      invoiceNo,
      invoiceDate: obj.invoiceDate || fmtDate_(g("Invoice Date")),
      firm: obj.firm || String(g("Firm") || "Purab"),
      orderNo: obj.orderNo || String(g("Party PO") || ""),
      doNo: obj.doNo || String(g("Order No (DO)") || ""),
      buyerName: obj.buyerName || String(g("Party Name") || ""),
      itemDescription: obj.itemDescription || String(g("Item Description") || ""),
      piQty: obj.piQty || String(g("Qty") || ""),
      rate: obj.rate || Number(g("Rate") || 0),
      totalInvoice: obj.totalInvoice || Number(g("Total Invoice") || 0),
    };
    generatedPis.push(rec);
    piKeys.push([rec.savedId, rec.invoiceNo, rec.totalInvoice]);
  });
  return { generatedPis: generatedPis.reverse(), piKeys };
}
function saveGeneratedPiEntry_(ss, req) {
  const f = req.f || {};
  let sh = ss.getSheetByName("Generated PIs");
  if (!sh && typeof ss.insertSheet === "function") {
    sh = ss.insertSheet("Generated PIs");
    sh.getRange(1, 1, 1, GENERATED_PI_HEAD_.length).setValues([GENERATED_PI_HEAD_]);
  }
  require_(sh, "Missing tab Generated PIs");
  const vals = sh.getLastRow() >= 1 ? sh.getDataRange().getValues() : [GENERATED_PI_HEAD_];
  const hdr = vals[0] && vals[0].length ? vals[0] : GENERATED_PI_HEAD_;
  const gh = hdrIndexMap_(hdr).first;
  const idCol = "Saved ID" in gh ? gh["Saved ID"] : 0;
  const savedId = String(f.savedId || req.id || ("GPI-" + Date.now())).trim();
  const invNo = String(f.invoiceNo || "").trim();
  require_(invNo.length > 0, "Invoice No is required.");
  let existingRow = -1;
  for (let r = 1; r < vals.length; r++) {
    if (String(vals[r][idCol] || "").trim() === savedId) {
      existingRow = r + 1;
      break;
    }
  }
  let driveUrl = String(f.driveUrl || f.piCopyUrl || "").trim();
  if (f.file && typeof f.file === "object" && f.file.data) {
    const safeName = String(f.file.name || (invNo + ".pdf")).replace(/[^\w.\-() ]+/g, "_").slice(-120) || "Proforma-Invoice.pdf";
    const fBlob = Utilities.newBlob(
      Utilities.base64Decode(f.file.data),
      String(f.file.type || "application/pdf"),
      safeName,
    );
    driveUrl = saveBlobToDriveFolder_(fBlob, resolveDriveFolderId_(req));
  } else if (typeof DriveApp !== "undefined") {
    driveUrl = saveBlobToDriveFolder_(buildGeneratedPiBlob_(f), resolveDriveFolderId_(req));
  }
  const savedRecord = { ...f, savedId };
  if (driveUrl) {
    savedRecord.driveUrl = driveUrl;
    savedRecord.piCopyUrl = driveUrl;
  }
  const rowVals = [
    savedId,
    invNo,
    String(f.invoiceDate || ""),
    String(f.firm || "Purab"),
    String(f.orderNo || ""),
    String(f.doNo || ""),
    String(f.buyerName || ""),
    String(f.itemDescription || ""),
    Number(f.piQty || 0),
    Number(f.rate || 0),
    round_(Number(f.totalInvoice || f.invoiceValue || 0)),
    JSON.stringify(savedRecord),
  ];
  const targetRow = existingRow > 1 ? existingRow : sh.getLastRow() + 1;
  const rng = sh.getRange(targetRow, 1, 1, rowVals.length);
  rng.setNumberFormats([rowVals.map((v) => (typeof v === "number" ? "0.00#" : "@"))]);
  rng.setValues([rowVals]);
  if (driveUrl) {
    const topSh = ss.getSheetByName("Type Of Payment");
    if (topSh && topSh.getLastRow() >= 7) {
      const topVals = topSh.getDataRange().getValues();
      const topHdr = hdrIndexMap_(topVals[5] || []).first;
      const piCopyCol = topHdr["PI Copy"];
      if (piCopyCol != null && piCopyCol >= 0) {
        const matchPo = String(f.orderNo || "").trim().toLowerCase();
        const matchDo = String(f.doNo || f.orderId || "").trim().toLowerCase();
        for (let r = 6; r < topVals.length; r++) {
          const rDo = String(topVals[r][topHdr["DO Number"]] || "").trim().toLowerCase();
          const rPo = String(topVals[r][topHdr["Party PO Number"]] || "").trim().toLowerCase();
          if ((matchPo && rPo === matchPo) || (!matchPo && matchDo && rDo === matchDo)) {
            topSh.getRange(r + 1, piCopyCol + 1, 1, 1).setValues([[driveUrl]]);
          }
        }
      }
    }
  }
  SpreadsheetApp.flush();
  return read_(ss);
}
function saveUserEntry_(ss, req) {
  const { kind, id, f } = req;
  let sh = ss.getSheetByName("Login") || ss.getSheetByName("Users");
  if (!sh && typeof ss.insertSheet === "function") {
    sh = ss.insertSheet("Login");
    sh.getRange(1, 1, 1, LOGIN_HEAD_.length).setValues([LOGIN_HEAD_]);
  }
  require_(sh, "Missing tab Login");
  const vals = sh.getLastRow() >= 1 ? sh.getDataRange().getValues() : [LOGIN_HEAD_];
  const hdr = vals[0] && vals[0].length ? vals[0] : LOGIN_HEAD_;
  const uh = hdrIndexMap_(hdr).first;
  const uidCol = "User ID" in uh ? uh["User ID"] : 0;
  const emailCol = "Login ID / Email" in uh ? uh["Login ID / Email"] : 2;
  const findRow = (targetId) => {
    for (let r = 1; r < vals.length; r++) {
      if (String(vals[r][uidCol] || "").trim() === targetId) return r + 1;
    }
    return -1;
  };
  if (kind === "userDelete") {
    const delId = String(id || (f && f.id) || "").trim();
    require_(delId && delId !== "USR-1", "Cannot delete System Admin.");
    const rn = findRow(delId);
    if (rn > 1 && typeof sh.deleteRow === "function") sh.deleteRow(rn);
    SpreadsheetApp.flush();
    return read_(ss);
  }
  require_(kind === "userSave" && f, "Invalid user payload");
  const uid = String(f.id || id || "").trim() || ("USR-" + Date.now());
  const pass = String(f.password || "");
  require_(pass.trim().length > 0 && pass.length <= 200, "Password is required.");
  const existingRow = findRow(uid);
  const nowTs = fmtTs_(new Date());
  if (uid === "USR-1") {
    if (existingRow > 1) {
      const passCol = "Password" in uh ? uh["Password"] : 4;
      const updCol = "Updated At" in uh ? uh["Updated At"] : 9;
      sh.getRange(existingRow, passCol + 1, 1, 1).setNumberFormats([["@"]]);
      sh.getRange(existingRow, passCol + 1, 1, 1).setValues([[pass]]);
      sh.getRange(existingRow, updCol + 1, 1, 1).setValues([[nowTs]]);
    }
    SpreadsheetApp.flush();
    return read_(ss);
  }
  const name = String(f.name || "").trim();
  const userId = String(f.userId || "").trim();
  require_(name.length > 0 && userId.length > 0 && !/^[=+@\-\s]/.test(name) && !/^[=+@\-\s]/.test(userId), "Invalid Name or Login ID.");
  const shortId = String(f.shortId || (userId.indexOf("@") >= 0 ? userId.split("@")[0] : userId)).trim();
  for (let r = 1; r < vals.length; r++) {
    const rUid = String(vals[r][uidCol] || "").trim();
    const rMail = String(vals[r][emailCol] || "").trim().toLowerCase();
    if (rUid && rUid !== uid && rMail === userId.toLowerCase()) {
      throw Error("A user with this Login ID already exists.");
    }
  }
  const firmsArr = parseLoginFirms_(f.firms);
  const pagesArr = parseLoginPages_(f.pages);
  require_(firmsArr.length > 0 && pagesArr.length > 0, "Select at least one Firm and Page.");
  const firmText = firmsArr.join(", ");
  const pageText = pagesArr.map((pid) => PAGE_LABELS_[pid] || String(pid)).join(", ");
  const roleText = ["Admin", "Manager", "User"].includes(f.role) ? f.role : "User";
  const statusText = f.status === "Inactive" ? "Inactive" : "Active";
  const rowVals = [uid, name, userId, shortId, pass, roleText, firmText, pageText, statusText, nowTs];
  const targetRow = existingRow > 1 ? existingRow : sh.getLastRow() + 1;
  const rng = sh.getRange(targetRow, 1, 1, rowVals.length);
  rng.setNumberFormats([rowVals.map(() => "@")]);
  rng.setValues([rowVals]);
  SpreadsheetApp.flush();
  return read_(ss);
}
function hdrIndexMap_(hdr) {
  const first = {}, last = {};
  hdr.forEach((h, i) => {
    const k = String(h || "").trim();
    if (!k) return;
    if (!(k in first)) first[k] = i;
    last[k] = i;
  });
  return { first, last };
}
function readNewBook_(ss) {
  const ordSh = ss.getSheetByName("Order");
  require_(ordSh, "Missing tab Order");
  const ordVals = ordSh.getLastRow() > 0 ? ordSh.getDataRange().getValues() : [];
  const ordHdr = ordVals.length ? ordVals.shift() : [];
  const oh = hdrIndexMap_(ordHdr).first;
  const topSh = ss.getSheetByName("Type Of Payment");
  const topRows = [];
  let topHdr = { first: {}, last: {} };
  if (topSh && topSh.getLastRow() >= 6) {
    const allTop = topSh.getDataRange().getValues();
    topHdr = hdrIndexMap_(allTop[5] || []);
    for (let r = 6; r < allTop.length; r++) {
      if (allTop[r].some((v) => v !== "")) topRows.push({ rowNum: r + 1, row: allTop[r] });
    }
  }
  const orders = [], keys = [], timings = [], seenDo = {};
  ordVals.forEach((row, idx) => {
    if (!row.some((v) => v !== "")) return;
    const g = (name) => (name in oh ? row[oh[name]] : "");
    const doNo = String(g("DO Number") || "").trim();
    if (!doNo) return;
    seenDo[doNo] = (seenDo[doNo] || 0) + 1;
    const id = seenDo[doNo] === 1 ? doNo : doNo + "-" + seenDo[doNo];
    const po = String(g("Party PO Number") || "").trim();
    const product = String(g("Product") || "").trim();
    const date = fmtDate_(g("Order Date"));
    const qty = +(g("Qty") || 0);
    const rate = +(g("Rate") || 0);
    const delivered = +(g("Dispatched") || 0);
    const rawTerm = String(g("Type of PI") || "");
    const termIdx = TERMS_.indexOf(rawTerm);
    const term = termIdx >= 0 ? termIdx : /100%\s*advance/i.test(rawTerm) ? 1 : /partly/i.test(rawTerm) ? 0 : 2;
    const collected = +(g("Collected") || 0);
    const complete = fmtDate_(g("Delivery complete"));
    const docs = [], parts = [], pay = [], ship = [];
    if (delivered > 0) ship.push({ date: complete || date, qty: delivered });
    const matchTop = topRows.find(({ row: tr }) => {
      const tDo = String(tr[topHdr.first["DO Number"]] || "").trim();
      const tPo = String(tr[topHdr.first["Party PO Number"]] || "").trim();
      const tProd = String(tr[topHdr.first["Product"]] || "").trim();
      return tDo === doNo && (!po || tPo === po) && (!product || !tProd || tProd === product);
    });
    let payTaken = collected;
    if (matchTop) {
      const tr = matchTop.row, rn = matchTop.rowNum;
      const cell = (k, useLast) => {
        const i = (useLast ? topHdr.last : topHdr.first)[k];
        return i == null ? "" : tr[i];
      };
      const plan1 = fmtDate_(cell("Planned Date")), act1 = fmtDate_(cell("Actual Date")), del1 = cell("Delay");
      const selType = /reminder|\bPR\b/i.test(String(cell("Type") || "")) ? "PR" : cell("Type") ? "PI" : "";
      const plan2 = fmtDate_(cell("Planned 1")), act2 = fmtDate_(cell("Actual 1")), del2 = cell("Delay 1");
      const piCopy = String(cell("PI Copy") || "").trim();
      const plan3 = fmtDate_(cell("Planned 2")), act3 = fmtDate_(cell("Actual 2")), del3 = cell("Delay 2");
      const colVal = +(cell("Collection Value") || 0);
      if (colVal > payTaken) payTaken = colVal;
      const partId = selType ? (selType === "PR" ? "PPR-" : "PPI-") + rn : "";
      const amount = round_(qty * rate * 1.18);
      if (term === 0) timings.push({ id, stage: "Payment type", ref: partId, planned: plan1, actual: act1, delay: del1 === "" ? "" : String(del1) });
      if (act1 && selType) {
        parts.push({ date: act1, id: partId, type: selType, qty, amount });
        timings.push({ id, stage: "Partly " + selType, ref: partId, planned: plan2, actual: act2, delay: del2 === "" ? "" : String(del2) });
      }
      if (act2 && selType) {
        const docId = piCopy && !/^https?:/i.test(piCopy) ? piCopy : (selType === "PR" ? "PR-" : "PI-") + rn;
        docs.push({ date: act2, id: docId, type: selType, part: partId, amount, link: /^https?:/i.test(piCopy) ? piCopy : "", partyPo: po, partyName: String(g("Party Name") || ""), qty });
        timings.push({ id, stage: selType === "PR" ? "PR follow-up" : "PI collection", ref: docId, planned: plan3, actual: act3, delay: del3 === "" ? "" : String(del3) });
      }
      if (payTaken > 0) pay.push({ date: act3 || date, ref: "", amount: payTaken, tds: 0, mode: "RTGS", utr: "", link: "" });
      keys.push(["Type Of Payment", id, String(tr[0] || ""), rn]);
    } else if (payTaken > 0) {
      pay.push({ date, ref: "", amount: payTaken, tds: 0, mode: "RTGS", utr: "", link: "" });
    }
    keys.push(["Order", id, date, idx]);
    orders.push({
      id, doNo, po, date, firm: String(g("Firm Name") || "Purab"),
      party: String(g("Party Name") || ""), product, qty,
      unit: String(g("Unit") || "MT"), delivered, rate, term,
      advance: +(g("Advance %") || 0), retention: +(g("Retention %") || 0),
      complete, transporterType: String(g("Transporter Type") || ""),
      paymentToBeTaken: String(g("Pending PO") || ""),
      retentionPayment: String(g("Retention Payment") || ""),
      manager: String(g("Marketing Manager") || ""),
      gstin: String(g("GST Number") || ""), address: String(g("Address") || ""),
      contactPerson: String(g("Contact Person") || ""),
      whatsapp: String(g("WhatsApp No.") || ""),
      receivedFrom: String(g("Order Received From") || ""),
      customerCategory: String(g("Customer Category") || ""),
      applicationType: String(g("Type of Application") || ""),
      alumina: String(g("Alumina %") || ""), iron: String(g("Iron %") || ""),
      packagingType: String(g("Type of Packaging") || ""),
      leadTimeFactory: String(g("Lead Time (Reach Factory)") || ""),
      tcRequired: String(g("TC Required") || ""),
      leadTimePayment: String(g("Lead Time (Final Payment)") || ""),
      foc: String(g("Free Replacement (FOC)") || ""),
      piDueDate: fmtDate_(g("PI Due Date")), refNo: String(g("Reference No.") || ""),
      specificConcern: String(g("Specific Concern") || ""),
      link: String(g("PO Copy") || ""), docs, parts, pay, ship,
    });
  });
  const receipts = readReceipts_(ss);
  const { users, loginKeys } = readUsers_(ss);
  const { generatedPis, piKeys } = readGeneratedPis_(ss);
  const revision = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([keys, loginKeys, piKeys, orders])),
  );
  return { orders, receipts, users, generatedPis, revision, counts: { Order: ordVals.length + 1, topNextRow: (topRows.length ? topRows[topRows.length - 1].rowNum : 6) + 1 }, timings, mode: "new" };
}
function saveNewBook_(ss, state, req, text, number, isDate, link, date, saveUpload_) {
  const { kind, id, f } = req;
  const o = state.orders.find((x) => x.id === id);
  const ordSh = ss.getSheetByName("Order");
  const ordHdr = hdrIndexMap_(ordSh.getRange(1, 1, 1, ordSh.getLastColumn()).getValues()[0]).first;
  const topSh = ss.getSheetByName("Type Of Payment");
  const topHdrVals = topSh && topSh.getLastRow() >= 6 ? topSh.getRange(6, 1, 1, topSh.getLastColumn()).getValues()[0] : [];
  const topHdr = hdrIndexMap_(topHdrVals);
  const findOrdRows = (matchId, matchPo) => {
    const vals = ordSh.getDataRange().getValues(), out = [], seen = {};
    for (let r = 1; r < vals.length; r++) {
      const doNo = String(vals[r][ordHdr["DO Number"]] || "").trim();
      if (!doNo) continue;
      seen[doNo] = (seen[doNo] || 0) + 1;
      const uid = seen[doNo] === 1 ? doNo : doNo + "-" + seen[doNo];
      const rPo = String(vals[r][ordHdr["Party PO Number"]] || "").trim();
      if (uid === matchId || (matchPo && rPo === String(matchPo))) out.push({ rowNum: r + 1, vals: vals[r] });
    }
    return out;
  };
  const findTopRows = (doNo, po, product) => {
    if (!topSh || topSh.getLastRow() < 7) return [];
    const vals = topSh.getDataRange().getValues(), out = [];
    for (let r = 6; r < vals.length; r++) {
      const tDo = String(vals[r][topHdr.first["DO Number"]] || "").trim();
      const tPo = String(vals[r][topHdr.first["Party PO Number"]] || "").trim();
      const tProd = String(vals[r][topHdr.first["Product"]] || "").trim();
      if (tDo === doNo && (!po || tPo === po) && (!product || !tProd || tProd === product)) out.push({ rowNum: r + 1, vals: vals[r] });
    }
    return out;
  };
  const setCell = (sh, rowNum, colIdx, val) => {
    if (sh && colIdx != null && colIdx >= 0) sh.getRange(rowNum, colIdx + 1, 1, 1).setValues([[val]]);
  };
  if (kind === "Orders") {
    text(id);
    require_(id === f.id && !/[?*~]/.test(id) && !state.orders.some((r) => r.id.toLowerCase() === id.toLowerCase()), "Invalid or duplicate order number");
    const qty = number(f.qty, 0.001, 1e8, 3), rate = number(f.rate, 0.01, 1e10), total = round_(qty * rate * 1.18);
    require_([0, 1, 2].includes(f.term) && total > 0 && total <= 1e12, "Check payment terms and order total.");
    const orderLink = f.file ? saveUpload_(f.file, false) : link;
    const rn = ordSh.getLastRow() + 1;
    const doVal = f.doNo ? text(f.doNo) : id;
    const ordRow = [
      doVal, text(f.po), date, f.firm || "Purab", text(f.party), text(f.product),
      qty, f.unit || "MT", 0, `=ROUND(MAX(0,G${rn}-I${rn}),3)`, rate, TERMS_[f.term],
      number(f.advance, 0, 100), number(f.retention, 0, 100), `=ROUND(G${rn}*K${rn}*1.18,2)`,
      0, `=ROUND(O${rn}-P${rn},2)`, "Pending", "", f.transporterType || "",
      f.paymentToBeTaken || "Yes", f.retentionPayment || (Number(f.retention) > 0 ? "Yes" : "No"),
      f.manager || "", f.gstin || "", f.address || "", f.contactPerson || "",
      String(f.whatsapp || ""), f.receivedFrom || "", f.customerCategory || "",
      f.applicationType || "", f.alumina || "0%", f.iron || "0%", f.packagingType || "",
      f.leadTimeFactory || "", f.tcRequired || "", String(f.leadTimePayment || ""),
      f.foc || "No", f.piDueDate || "", String(f.refNo || "0"), f.specificConcern || "", orderLink,
    ];
    ordSh.getRange(rn, 1, 1, ordRow.length).setValues([ordRow]);
    if (topSh && f.term !== 2) {
      const trn = state.counts.topNextRow;
      const topRow = [
        fmtTs_(new Date()), doVal, text(f.po), date, f.firm || "Purab", text(f.party),
        text(f.product), qty, f.unit || "MT", 0, qty, rate, TERMS_[f.term],
        number(f.advance, 0, 100), number(f.retention, 0, 100), total, 0, total, "Pending", orderLink,
        `=IF(D${trn}="","",WORKDAY.INTL(D${trn},2,11))`, "", `=IF(U${trn}="","",MAX(0,IF(V${trn}="",TODAY(),V${trn})-U${trn}))`, "",
        `=IF(V${trn}="","",WORKDAY.INTL(V${trn},IF(X${trn}="Payment Reminder",0,1),11))`, "", `=IF(Y${trn}="","",MAX(0,IF(Z${trn}="",TODAY(),Z${trn})-Y${trn}))`, "", "",
        `=IF(Z${trn}="","",WORKDAY.INTL(Z${trn},IF(X${trn}="Payment Reminder",0,3),11))`, "", `=IF(AD${trn}="","",MAX(0,IF(AE${trn}="",TODAY(),AE${trn})-AD${trn}))`, total, 0,
      ];
      topSh.getRange(trn, 1, 1, topRow.length).setValues([topRow]);
    }
  } else if (kind === "orderLink") {
    require_(o, "Order not found");
    const newLink = f.file ? saveUpload_(f.file, false) : link;
    findOrdRows(id, f.po).forEach((m) => setCell(ordSh, m.rowNum, ordHdr["PO Copy"], newLink));
    findTopRows(o.doNo || o.id, f.po || o.po, o.product).forEach((m) => setCell(topSh, m.rowNum, topHdr.first["PO Copy"], newLink));
  } else {
    require_(o && date >= o.date, "Check order and date.");
    const total = round_(o.qty * o.rate * 1.18);
    const received = (list) => list.reduce((s, v) => s + v.amount + v.tds, 0);
    const balance = round_(total - received(o.pay));
    const ordHits = findOrdRows(id, "");
    const topHits = findTopRows(o.doNo || o.id, o.po, o.product);
    if (kind === "ship") {
      const addQty = number(f.qty, 0.001, +(o.qty - o.delivered).toFixed(3), 3);
      const nextDel = +(o.delivered + addQty).toFixed(3);
      ordHits.forEach((m) => {
        setCell(ordSh, m.rowNum, ordHdr["Dispatched"], nextDel);
        if (nextDel >= o.qty) setCell(ordSh, m.rowNum, ordHdr["Delivery complete"], date);
      });
      topHits.forEach((m) => {
        setCell(topSh, m.rowNum, topHdr.first["Dispatched"], nextDel);
        setCell(topSh, m.rowNum, topHdr.first["Pending Qty"], +Math.max(0, o.qty - nextDel).toFixed(3));
      });
    } else if (kind === "parts") {
      require_([0, 1, 2].includes(o.term) && ["PI", "PR"].includes(f.type), "Invalid payment selection");
      number(f.qty, 0.001, o.qty, 3);
      number(f.amount, 0.01, o.term === 1 ? total : balance);
      const label = f.type === "PR" ? "Payment Reminder" : "Proforma Invoice";
      topHits.forEach((m) => {
        setCell(topSh, m.rowNum, topHdr.first["Actual Date"], date);
        setCell(topSh, m.rowNum, topHdr.first["Type"], label);
      });
    } else if (kind === "docs") {
      require_(["100% Payment", "Part Payment"].includes(f.paymentType), "Invalid type of payment");
      require_(isDate(f.lastDate), "Invalid last date of collection");
      const uniqueNo = text(f.uniqueNo);
      text(f.partyPo);
      text(f.partyName);
      number(f.qty, 0.001, 1e8, 3);
      number(f.amount, 0.01, balance);
      const docLink = f.file ? saveUpload_(f.file, false) : link;
      topHits.forEach((m) => {
        setCell(topSh, m.rowNum, topHdr.first["Actual 1"], date);
        setCell(topSh, m.rowNum, topHdr.last["Status"], "Done");
        setCell(topSh, m.rowNum, topHdr.first["PI Copy"], docLink || uniqueNo);
      });
    } else {
      require_(kind === "pay", "Unknown action");
      const val = round_(number(f.amount, 0, balance) + number(f.tds, 0, balance));
      require_(val > 0 && val <= balance, "Payment exceeds balance.");
      if (f.file) saveUpload_(f.file, false);
      const nextPaid = round_(received(o.pay) + val);
      const nextBal = round_(total - nextPaid);
      ordHits.forEach((m) => {
        setCell(ordSh, m.rowNum, ordHdr["Collected"], nextPaid);
        if (nextBal <= 0) setCell(ordSh, m.rowNum, ordHdr["Status"], "Collected");
      });
      topHits.forEach((m) => {
        setCell(topSh, m.rowNum, topHdr.first["Collected"], nextPaid);
        setCell(topSh, m.rowNum, topHdr.first["Balance"], nextBal);
        setCell(topSh, m.rowNum, topHdr.last["Collection Value"], nextPaid);
        if (nextBal <= 0) {
          setCell(topSh, m.rowNum, topHdr.first["Actual 2"], date);
          setCell(topSh, m.rowNum, topHdr.first["Status"], "Collected");
        }
      });
    }
  }
  SpreadsheetApp.flush();
  return read_(ss);
}
function read_(ss) {
  if (!ss.getSheetByName("Orders") && ss.getSheetByName("Order"))
    return readNewBook_(ss);
  const map = new Map(),
    counts = {},
    keys = [],
    timings = [];
  for (const name of Object.keys(HEAD_)) {
    const sh = ss.getSheetByName(name);
    require_(sh, "Missing tab " + name);
    const width =
      { Orders: 13, Collections: 9, Parts: 7, Documents: 8 }[name] ||
      HEAD_[name].split("|").length;
    const n = Math.max(1, sh.getLastRow());
    const values = sh
      .getRange(1, 1, n, HEAD_[name].split("|").length)
      .getValues();
    const hdr = values.shift().join("|");
    require_(
      hdr === HEAD_[name] ||
        (name === "Orders" &&
          (hdr === ORDER_BASE_HEAD_ ||
            hdr === ORDER_BASE_HEAD_ + "|Firm" ||
            hdr === ORDER_BASE_HEAD_ + "|Firm|DO No")) ||
        (name === "Collections" &&
          (hdr === COL_BASE_HEAD_ ||
            hdr === COL_BASE_HEAD_ + "|Party Po No|Transportation Charge")),
      "Check headers on " + name,
    );
    let last = 1;
    values.forEach((row, i) => {
      if (!row[1]) {
        require_(
          !row.slice(0, width).some((v) => v !== "") &&
            !(name === "Documents" && row.slice(11).some((v) => v !== "")),
          "Missing order number on " + name,
        );
        return;
      }
      last = i + 2;
      const [stamp, key, raw, a, b, c, d, e, f, g, h, j] = row;
      const id = String(key),
        date =
          raw instanceof Date
            ? Utilities.formatDate(raw, "Asia/Kolkata", "yyyy-MM-dd")
            : String(raw);
      keys.push([name, id, String(stamp), i]);
      function timing(stage, start, ref) {
        const format = (v) =>
          v instanceof Date
            ? Utilities.formatDate(v, "Asia/Kolkata", "MM/dd/yyyy HH:mm:ss")
            : String(v || "");
        const lag = row[start + 2];
        timings.push({
          id,
          stage,
          ref: ref || "",
          planned: format(row[start]),
          actual: format(row[start + 1]),
          delay: typeof lag === "number" ? lag.toFixed(2) : format(lag),
        });
      }
      if (name === "Orders") {
        if (f !== TERMS_[2]) timing("Advance PI", 19);
        if (f === TERMS_[0]) timing("Payment type", 22);
        if (f === TERMS_[2]) timing("Final collection", 25);
      }
      if (name === "Parts") timing("Partly " + b, 7, a);
      if (name === "Documents")
        timing(b === "PR" ? "PR follow-up" : "PI collection", 8, a);

      if (name === "Orders") {
        require_(
          !map.has(id) && TERMS_.includes(f),
          "Invalid or duplicate order " + id,
        );
        let extraMeta = {};
        try {
          if (row[30]) extraMeta = JSON.parse(String(row[30]));
        } catch {}
        map.set(id, {
          ...extraMeta,
          id,
          date,
          po: String(a),
          party: String(b),
          product: String(c),
          qty: +d,
          rate: +e,
          term: TERMS_.indexOf(f),
          advance: +g,
          retention: +h,
          link: j,
          firm: String(row[28] || ""),
          doNo: String(row[29] || "") || id,
          delivered: 0,
          complete: "",
          docs: [],
          pay: [],
          ship: [],
          parts: [],
        });
        return;
      }
      const x = map.get(id);
      require_(x, "Unknown order " + id + " in " + name);
      if (name === "Parts")
        x.parts.push({ date, id: a, type: b, qty: +c, amount: +d });
      if (name === "Documents") {
        const formatOptDate = (v) =>
          v instanceof Date
            ? Utilities.formatDate(v, "Asia/Kolkata", "yyyy-MM-dd")
            : String(v || "");
        x.docs.push({
          date,
          id: a,
          type: b,
          part: c,
          amount: +d,
          link: e,
          uniqueNo: String(row[11] || ""),
          partyPo: String(row[12] || ""),
          partyName: String(row[13] || ""),
          paymentType: String(row[14] || ""),
          qty: row[15] === "" || row[15] == null ? "" : +row[15],
          lastDate: formatOptDate(row[16]),
        });
      }
      if (name === "Collections")
        x.pay.push({
          date,
          ref: a,
          amount: +b,
          tds: +c,
          mode: d,
          utr: String(e),
          link: f,
          partyPo: String(row[10] || ""),
          transport: row[11] === "" || row[11] == null ? 0 : +row[11],
          paymentType: String(row[12] || ""),
          gstType: String(row[13] || ""),
        });
      if (name === "Delivery") {
        x.ship.push({ date, qty: +a });
        x.delivered = +(x.delivered + Number(a)).toFixed(3);
        if (x.delivered === x.qty)
          x.complete = x.ship
            .map((v) => v.date)
            .sort()
            .pop();
      }
    });
    counts[name] = last;
  }
  const orders = Array.from(map.values()).reverse();
  const receipts = readReceipts_(ss);
  const { users, loginKeys } = readUsers_(ss);
  const { generatedPis, piKeys } = readGeneratedPis_(ss);
  const revision = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      JSON.stringify([keys, loginKeys, piKeys, orders]),
    ),
  );
  return { orders, receipts, users, generatedPis, revision, counts, timings };
}
function saveEntry(req) {
  return guard_(() => {
    const ss = book_(),
      state = read_(ss);
    require_(
      state.revision === req.revision,
      "Data changed. Close the form, refresh and check your entry before saving again.",
    );
    const { kind, id, f } = req;
    if (kind === "userSave" || kind === "userDelete")
      return saveUserEntry_(ss, req);
    if (kind === "generatedPi")
      return saveGeneratedPiEntry_(ss, req);
    const o = state.orders.find((x) => x.id === id);
    const text = (v, optional = false) => {
      require_(
        typeof v === "string" &&
          (optional || v.trim().length > 0) &&
          v.length <= 1500 &&
          !/^[=+@\-\s]/.test(v),
        "Invalid text or formula prefix.",
      );
      return v;
    };
    const number = (v, low, high, places = 2) => {
      require_(
        Number.isFinite(v) && v >= low && v <= high && +v.toFixed(places) === v,
        "Check amount or quantity.",
      );
      return v;
    };
    const isDate = (v) =>
      typeof v === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(v) &&
      new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v;
    const saveUpload_ = (file, imageOnly = false) => {
      require_(
        typeof file === "object" &&
          typeof file.name === "string" &&
          typeof file.data === "string" &&
          file.data.length > 0 &&
          file.data.length <= 14000000,
        "Invalid file upload.",
      );
      const safeName =
        file.name.replace(/[^\w.\-() ]+/g, "_").slice(-120) || "attachment";
      const allowedExt = imageOnly
        ? /\.(jpe?g|png|gif|webp|bmp)$/i
        : /\.(jpe?g|png|gif|webp|bmp|svg|pdf|csv)$/i;
      const mime = String(file.type || "");
      const allowedMime = imageOnly
        ? /^image\//i
        : /^(image\/|application\/pdf$|text\/csv$|application\/vnd\.ms-excel$)/i;
      require_(
        allowedExt.test(safeName) || allowedMime.test(mime),
        imageOnly
          ? "Only image files (JPG, PNG, etc.) are allowed."
          : "Only JPG, image, PDF, or CSV files are allowed.",
      );
      const resolvedMime =
        mime ||
        (/\.pdf$/i.test(safeName)
          ? "application/pdf"
          : /\.csv$/i.test(safeName)
            ? "text/csv"
            : "image/jpeg");
      const blob = Utilities.newBlob(
        Utilities.base64Decode(file.data),
        resolvedMime,
        safeName,
      );
      return saveBlobToDriveFolder_(blob, resolveDriveFolderId_(req));
    };
    const link = text(f.link || "", true);
    require_(!link || /^https?:\/\//i.test(link), "Invalid link");
    const date = f.date;
    require_(
      isDate(date) &&
        date <= Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"),
      "Invalid entry date",
    );
    if (state.mode === "new")
      return saveNewBook_(ss, state, req, text, number, isDate, link, date, saveUpload_);
    let name, fields, extraFields;
    if (kind === "Orders") {
      text(id);
      require_(
        id === f.id &&
          !/[?*~]/.test(id) &&
          !state.orders.some((r) => r.id.toLowerCase() === id.toLowerCase()),
        "Invalid or duplicate order number",
      );
      const qty = number(f.qty, 0.001, 1e8, 3),
        rate = number(f.rate, 0.01, 1e10),
        total = round_(qty * rate * 1.18);
      require_(
        [0, 1, 2].includes(f.term) && total > 0 && total <= 1e12,
        "Check payment terms and order total.",
      );
      const orderLink = f.file ? saveUpload_(f.file, false) : link;
      name = "Orders";
      fields = [
        text(f.po),
        text(f.party),
        text(f.product),
        qty,
        rate,
        TERMS_[f.term],
        number(f.advance, 0, 100),
        number(f.retention, 0, 100),
        orderLink,
        total,
      ];
      const metaKeys = [
        "gstin", "address", "contactPerson", "whatsapp", "receivedFrom",
        "customerCategory", "manager", "applicationType", "unit", "alumina", "iron",
        "transporterType", "packagingType", "leadTimeFactory", "tcRequired",
        "paymentToBeTaken", "retentionPayment", "leadTimePayment", "foc",
        "piDueDate", "refNo", "specificConcern",
      ];
      const metaObj = {};
      metaKeys.forEach((mk) => {
        if (f[mk] !== undefined && f[mk] !== null && String(f[mk]).trim() !== "")
          metaObj[mk] = String(f[mk]).trim().slice(0, 300);
      });
      const metaJson = Object.keys(metaObj).length ? JSON.stringify(metaObj) : "";
      if (f.firm || f.doNo || metaJson) {
        if (f.firm) require_(["Purab", "Madhya", "RKL"].includes(f.firm), "Invalid firm");
        extraFields = [f.firm || "", f.doNo ? text(f.doNo) : "", metaJson];
      }
    } else if (kind === "orderLink") {
      require_(o, "Order not found");
      const newLink = f.file ? saveUpload_(f.file, false) : link;
      const sh = ss.getSheetByName("Orders");
      const vals = sh.getRange(1, 1, state.counts.Orders, 4).getValues();
      for (let r = 1; r < vals.length; r++) {
        if (String(vals[r][1]) === id || (f.po && String(vals[r][3]) === String(f.po))) {
          sh.getRange(r + 1, 12, 1, 1).setValues([[newLink]]);
        }
      }
      SpreadsheetApp.flush();
      return read_(ss);
    } else {
      require_(o && date >= o.date, "Check order and date.");
      const received = (list) => list.reduce((s, v) => s + v.amount + v.tds, 0);
      const balance = round_(round_(o.qty * o.rate * 1.18) - received(o.pay));
      const serial =
        1001 +
        state.orders.reduce((n, x) => n + x.parts.length + x.docs.length, 0);
      if (kind === "ship") {
        name = "Delivery";
        fields = [number(f.qty, 0.001, +(o.qty - o.delivered).toFixed(3), 3)];
      } else if (kind === "pay") {
        const value = round_(
          number(f.amount, 0, balance) + number(f.tds, 0, balance),
        );
        require_(value > 0 && value <= balance, "Payment exceeds balance.");
        if (f.ref) {
          const doc = o.docs.find((d) => d.id === f.ref) ||
            o.parts.find((p) => p.id === f.ref && !o.docs.some((d) => d.part === p.id));
          require_(
            doc &&
              date >= doc.date &&
              value <=
                round_(
                  doc.amount - received(o.pay.filter((p) => p.ref === f.ref || (doc.part && p.ref === doc.part))),
                ),
            "Check document balance.",
          );
        }
        const payMode = f.mode || "RTGS";
        if (f.strictPay) {
          require_(
            ["RTGS", "Cheque"].includes(payMode),
            "Payment mode must be RTGS or Cheque.",
          );
          text(f.utr);
          if (payMode === "Cheque")
            require_(Boolean(f.file || link), "Cheque image is required.");
        } else {
          require_(
            ["RTGS", "NEFT", "Cheque", "UPI", "Cash"].includes(payMode),
            "Invalid payment mode",
          );
        }
        const payLink = f.file ? saveUpload_(f.file, false) : link;
        const transport = f.transport == null || f.transport === "" ? 0 : number(f.transport, 0, 1e10);
        const partyPo = f.partyPo ? text(f.partyPo) : "";
        const paymentType = f.paymentType ? String(f.paymentType) : "";
        require_(["", "100% Payment", "Part Payment"].includes(paymentType), "Invalid payment type");
        const gstType = f.gstType ? text(String(f.gstType), true) : "";
        name = "Collections";
        fields = [
          f.ref || "",
          f.amount,
          f.tds,
          payMode,
          text(f.utr || "", true),
          payLink,
        ];
        if (partyPo || transport > 0 || paymentType || gstType)
          extraFields = [partyPo || o.po, transport, paymentType, gstType];
      } else if (kind === "parts") {
        require_(
          [0, 1, 2].includes(o.term) && ["PI", "PR"].includes(f.type),
          "Invalid payment selection",
        );
        const orderTotal = round_(o.qty * o.rate * 1.18);
        name = "Parts";
        fields = [
          (f.type === "PI" ? "PPI-" : "PPR-") + serial,
          f.type,
          number(f.qty, 0.001, o.qty, 3),
          number(f.amount, 0.01, o.term === 1 ? orderTotal : balance),
        ];
      } else {
        require_(kind === "docs", "Unknown action");
        if (f.type === "Advance PI")
          require_(
            o.term !== 2 && !f.part && !o.docs.some((d) => d.type === f.type),
            "Invalid advance PI",
          );
        else
          require_(
            o.parts.some(
              (p) => p.id === f.part && p.type === f.type && p.date <= date,
            ) && !o.docs.some((d) => d.part === f.part),
            "Check PI/PR selection.",
          );
        require_(
          ["100% Payment", "Part Payment"].includes(f.paymentType),
          "Invalid type of payment",
        );
        require_(isDate(f.lastDate), "Invalid last date of collection");
        const uniqueNo = text(f.uniqueNo),
          partyPo = text(f.partyPo),
          partyName = text(f.partyName),
          docQty = number(f.qty, 0.001, 1e8, 3);
        let docLink = f.file ? saveUpload_(f.file, false) : link;
        name = "Documents";
        fields = [
          (f.type === "PR" ? "PR-" : "PI-") + serial,
          f.type,
          f.part || "",
          number(f.amount, 0.01, balance),
          docLink,
        ];
        extraFields = [
          uniqueNo,
          partyPo,
          partyName,
          f.paymentType,
          docQty,
          Utilities.parseDate(f.lastDate, "Asia/Kolkata", "yyyy-MM-dd"),
        ];
      }
    }
    const sh = ss.getSheetByName(name),
      i = state.counts[name] + 1;
    if (i > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 500);
    const row = [
      new Date(),
      id,
      Utilities.parseDate(date, "Asia/Kolkata", "yyyy-MM-dd"),
      ...fields,
    ];
    const formatCell = (v, k) =>
      v instanceof Date
        ? k === 0
          ? "MM/dd/yyyy HH:mm:ss"
          : "MM/dd/yyyy"
        : typeof v === "string"
          ? "@"
          : "0.00#";
    const range = sh.getRange(i, 1, 1, row.length);
    range.setNumberFormats([row.map(formatCell)]);
    range.setValues([row]);
    if (extraFields) {
      const extraCol = name === "Orders" ? 29 : name === "Collections" ? 11 : 12;
      const extraRange = sh.getRange(i, extraCol, 1, extraFields.length);
      extraRange.setNumberFormats([extraFields.map((v) => formatCell(v, 1))]);
      extraRange.setValues([extraFields]);
    }
    SpreadsheetApp.flush();
    return read_(ss);
  });
}

// Optional API-only project. Never add the UI or other public handlers.
function doPost(e) {
 function reply(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON)}
 try {
   const key=PropertiesService.getScriptProperties().getProperty('PMMPL_KEY')
   if(!key||!/^[0-9a-f]{64}$/.test(key))throw Error()
   const {message,signature}=JSON.parse(e.postData.contents)
   if(typeof message!=='string'||message.length>15000000||typeof signature!=='string')throw Error()
   const expected=Utilities.base64Encode(Utilities.computeHmacSha256Signature(message,key,Utilities.Charset.UTF_8))
   let diff=expected.length^signature.length
   for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^signature.charCodeAt(i)
   if(diff!==0)throw Error()
   const {time,method,payload}=JSON.parse(message)
   if(!Number.isFinite(time)||Math.abs(Date.now()-time)>90000||!['loadOrders','saveEntry'].includes(method))throw Error()
   try{
     return reply({data:method==='loadOrders'?loadOrders():saveEntry(payload)})
   }catch(err){return reply({error:err.message})}
 }catch(err){return reply({error:'Request rejected. Check the server key and clock.'})}
}
