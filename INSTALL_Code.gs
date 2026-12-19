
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
function doGet(){
  return ui_().setTitle("Passary PI System").addMetaTag("viewport","width=device-width, initial-scale=1");
}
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

function ui_(){
 const chunks=[
  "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"
];
 const compressed=Utilities.newBlob(Utilities.base64Decode(chunks.join("")),"application/x-gzip","app.html.gz");
 return HtmlService.createHtmlOutput(Utilities.ungzip(compressed).getDataAsString("UTF-8"));
}
