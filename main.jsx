import React, { useState as state } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ClipboardList,
  Files,
  Wallet,
  Truck,
  BellRing,
  History,
  Plus,
  ChevronRight,
  ChevronLeft,
  Search,
  Download,
  X,
  Monitor,
  CalendarDays,
  IndianRupee,
  Clock3,
  CheckCheck,
  RotateCcw,
  Printer,
  Menu,
  Layers,
  ArrowUpRight,
  FileCheck2,
  ChevronDown,
  Eye,
  EyeOff,
  CheckCircle2,
  Building2,
  Lock,
  User,
  Users,
  LogOut,
  ShieldCheck,
  Pencil,
  Trash2,
  KeyRound,
} from "lucide-react";
import {
  money,
  round,
  today,
  calc,
  terms,
  sum,
  stageQueues,
  isDocumentTask,
 piWorkflow,
  amountInWords,
  FIRMS,
  ACCESS_FIRMS,
  ACCESS_PAGES,
  loadDefaultUsers,
  authenticateUser,
  filterRecordsByFirm,
  nextPiNumber,
  normalizeExternalOrders,
  groupOrdersByPo,
  groupQueueByPo,
  allocatePoPayType,
  normalizeMaterialReceipts,
  groupReceiptsByBill,
  collectionStatusForPo,
} from "./model.js";
const pages = [
  "Dashboard",
  "Orders",
  "Proforma Invoice & Payment Reminder",
  "Collections",
  "Delivery",
  "Payment reminders",
  "Activity log",
  "Planned vs Actual",
  "Type Of Payment",
  "Partly Proforma Invoice",
  "Partly Payment Reminder",
  "Generate Proforma Invoice",
  "User Access",
];
const icons = [
  LayoutDashboard,
  ClipboardList,
  Files,
  Wallet,
  Truck,
  BellRing,
  History,
  Clock3,
  FileCheck2,
  Files,
  Files,
  Printer,
  Users,
];
const fmt = (d) =>
  d
    ? new Date(d + "T12:00").toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : "—";
const toIsoDate = (d) => {
  if (!d) return "";
  const s = String(d).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{2})[.\-/](\d{2})[.\-/](\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
};
const fmtDash = (d) => {
  const iso = toIsoDate(d);
  if (!iso) return d || "—";
  const [y, m, day] = iso.split("-");
  return `${day}-${m}-${y}`;
};
const fmtSlash = (d) => {
  const iso = toIsoDate(d);
  if (!iso) return d || "—";
  const [y, m, day] = iso.split("-");
  return `${day}/${m}/${y}`;
};
const shiftDays = (d, delta) => {
  const iso = toIsoDate(d || today());
  if (!iso) return "";
  const dt = new Date(iso + "T12:00:00Z");
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
};
const inrNum = (n) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(n || 0));
import { preview } from "./local.js";
const mode = document.documentElement.dataset.mode || "preview";
const isPreview = mode === "preview";
const sourceLabel = isPreview ? "Local preview · Sample data" : "Google Sheets";
async function rpc(method, payload) {
  if (isPreview) return preview(payload);
  if (mode === "server") {
    const response = await fetch("/api/workflow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method, payload }),
    });
    const result = await response.json();
    if (!response.ok || result.error)
      throw Error(result.error || "Cannot connect to the spreadsheet");
    return result.data;
  }
  return new Promise((resolve, reject) => {
    if (!window.google?.script?.run)
      return reject(
        Error("Open the deployed PMMPL Web App URL, ending in /exec."),
      );
    const api = window.google.script.run
      .withSuccessHandler(resolve)
      .withFailureHandler(reject);
    if (method === "loadOrders") api.loadOrders();
    else api.saveEntry(payload);
  });
}
const tag = (t) => (
  <span
    className={
      "tag " +
      (["Collected", "Completed", "Collection Done", "Received"].includes(t)
        ? "green"
        : t === "Overdue"
          ? "red"
          : "blue")
    }
  >
    {t}
  </span>
);
const status = (o) =>
  o.bal <= 0
    ? "Collected"
    : o.tasks.some((t) => t.delay)
      ? "Overdue"
      : "Pending";
const delStatus = (o) =>
  o.complete || o.delivered >= o.qty
    ? "Completed"
    : o.delivered > 0
      ? "Partial"
      : "Pending";
const PI = isDocumentTask;
const totalOf = (d) => round(+d.amount + Number(d.tds || 0));
const displayDocText = (s) =>
  String(s ?? "")
    .replaceAll("Partly Advance Partly Proforma Invoice", "Partly Advance")
    .replaceAll("Partly Advance Partly PI", "Partly Advance")
    .replaceAll("Advance PI", "Advance Proforma Invoice")
    .replaceAll("Generate PI", "Generate Proforma Invoice")
    .replaceAll("Partly PI", "Partly Proforma Invoice")
    .replaceAll("Partly PR", "Partly Payment Reminder")
    .replace(/\bPI\b/g, "Proforma Invoice")
    .replace(/\bPR\b/g, "Payment Reminder");
function Overview({ rows, go }) {
  const [months, set] = state(6);
  const total = sum(rows, "total"),
    paid = sum(rows, "paid"),
    balance = sum(rows, "bal");
  const data = Array.from({ length: months }, (_, i) => {
    let d = new Date(today() + "T12:00");
    d.setDate(1);
    d.setMonth(d.getMonth() + i - months + 1);
    const match = (x) =>
      x.date.startsWith(
        d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"),
      );
    return [
      d.toLocaleString("en", { month: "short" }),
      sum(rows.filter(match), "total"),
      rows
        .flatMap((x) => x.pay)
        .filter(match)
        .reduce((a, x) => a + totalOf(x), 0),
    ];
  });
  const high = Math.max(
    4,
    Math.ceil(Math.max(...data.flatMap((x) => x.slice(1))) / 400000) * 4,
  );
  const shares = terms.map(
    (_, i) =>
      (sum(
        rows.filter((o) => o.term === i),
        "bal",
      ) /
        (balance || 1)) *
      100,
  );
  return (
    <>
      <div className="stats">
        {[
          ["Order value", total, Layers, 1, rows.length + " orders"],
          [
            "Collected",
            paid,
            Wallet,
            3,
            Math.round((paid / (total || 1)) * 100) + "% received",
          ],
          [
            "Outstanding",
            balance,
            Clock3,
            5,
            rows.filter((o) => o.bal > 0).length + " open orders",
          ],
          [
            "Overdue orders",
            rows.filter((o) => status(o) === "Overdue").length,
            BellRing,
            5,
            "Follow up",
          ],
        ].map(([label, n, I, p, h], i) => (
          <button
            className={"card stat c" + i}
            key={label}
            onClick={() => go(p, i === 3 ? "Overdue" : "All")}
          >
            <span className="flex">
              <i>
                <I />
              </i>
              {label}
            </span>
            <strong>{i === 3 ? n : money(n).replace(".00", "")}</strong>
            <small>
              {h} <ArrowUpRight size={14} />
            </small>
          </button>
        ))}
      </div>
      <div className="charts">
        <section className="card">
          <div className="between">
            <h3>Collection overview</h3>
            <select name="months" aria-label="Collection months" value={months} onChange={(e) => set(+e.target.value)}>
              <option value="6">Last 6 months</option>
              <option value="3">Last 3 months</option>
            </select>
          </div>
          <small>
            <b />
            Order value
            <b className="mint" />
            Collected　 ·　₹ lakh
          </small>
          <div className="plot">
            {[0, 1, 2, 3, 4].map((n) => (
              <div key={n} style={{ bottom: n * 25 + "%" }}>
                <em>{(high * n) / 4}</em>
              </div>
            ))}
            {data.map(([month, a, b]) => (
              <aside
                key={month}
                title={
                  month + " · Orders " + money(a) + " · Collected " + money(b)
                }
              >
                <u style={{ height: a / high / 1000 + "%" }} />
                <u className="mint" style={{ height: b / high / 1000 + "%" }} />
                <em>{month}</em>
              </aside>
            ))}
          </div>
        </section>
        <section className="card">
          <h3>Outstanding by terms</h3>
          <div className="ringbox">
            <div
              className="ring"
              style={{
                background: balance
                  ? "conic-gradient(#163e9e " +
                  shares[0] +
                  "%,#17b9ad 0 " +
                  (shares[0] + shares[1]) +
                  "%,#ffb044 0)"
                  : "#eee",
              }}
            >
              <div>
                <strong>{rows.filter((o) => o.bal > 0).length}</strong>
                <small>Open orders</small>
              </div>
            </div>
            <div>
              {["Partly advance", "Full advance", "After delivery"].map(
                (l, i) => (
                  <p key={l}>
                    <b
                      style={{
                        background: ["#163e9e", "#17b9ad", "#ffb044"][i],
                      }}
                    />
                    {l}
                    <strong>{Math.round(shares[i])}%</strong>
                  </p>
                ),
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
function Timings({ timings, rows, open }) {
  const [q, find] = state(""),
    [stage, chooseStage] = state("All stages");
  const lookup = new Map(rows.map((x) => [x.id, x]));
  const filtered = timings.filter(
    (t) =>
      (stage === "All stages" || t.stage === stage) &&
      [t.id, t.ref, lookup.get(t.id)?.firm, lookup.get(t.id)?.party, lookup.get(t.id)?.po]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <section className="card table">
      <div className="between bar">
        <h3>
          Stage report <sup>{filtered.length}</sup>
        </h3>
        <div className="flex wrap">
          <label className="search">
            <Search />
            <input
              placeholder="Search party, PO, DO or Proforma Invoice"
              value={q}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <select value={stage} onChange={(e) => chooseStage(e.target.value)}>
            {["All stages", ...new Set(timings.map((t) => t.stage))].map(
              (v) => (
                <option key={v} value={v}>{displayDocText(v)}</option>
              ),
            )}
          </select>
        </div>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Order / Party",
                "Firm",
                "Stage",
                "Reference",
                "Planned",
                "Actual",
                "Delay (days)",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((t, i) => (
              <tr key={i}>
                <td>
                  {t.id}
                  <small>{lookup.get(t.id)?.party}</small>
                </td>
                <td>{lookup.get(t.id)?.firm || "—"}</td>
                <td>{displayDocText(t.stage)}</td>
                <td>{t.ref || "—"}</td>
                <td>{t.planned || "—"}</td>
                <td>{t.actual || "—"}</td>
                <td>
                  {t.delay ? (
                    <span className={+t.delay > 0 ? "tag red" : "tag green"}>
                      {t.delay}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <p className="empty">No matching records</p>}
      </div>
    </section>
  );
}
function paginate(items, page, size) {
  const total = items.length;
  const pagesCount = Math.max(1, Math.ceil(total / size));
  const cur = Math.min(Math.max(1, page), pagesCount);
  const start = (cur - 1) * size;
  return {
    items: items.slice(start, start + size),
    total,
    pagesCount,
    cur,
    start,
  };
}
function Pager({ total, cur, pagesCount, size, onPage, onSize }) {
  if (!total) return null;
  const start = (cur - 1) * size + 1;
  const end = Math.min(cur * size, total);
  const nums = [];
  for (let i = 1; i <= pagesCount; i++) {
    if (i === 1 || i === pagesCount || Math.abs(i - cur) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== "...") nums.push("...");
  }
  return (
    <div className="pager between noPrint">
      <div className="flex">
        <span>
          Showing {start}–{end} of {total}
        </span>
        <label className="flex" style={{ gap: 6 }}>
          <span>Rows</span>
          <select
            aria-label="Rows per page"
            value={size}
            onChange={(e) => {
              onSize(+e.target.value);
              onPage(1);
            }}
          >
            {[10, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex pagerBtns">
        <button
          type="button"
          className="outline"
          disabled={cur <= 1}
          onClick={() => onPage(cur - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft /> Prev
        </button>
        {nums.map((n, idx) =>
          n === "..." ? (
            <span key={"e" + idx} className="pagerEllipsis">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              className={n === cur ? "primary" : "outline"}
              onClick={() => onPage(n)}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          className="outline"
          disabled={cur >= pagesCount}
          onClick={() => onPage(cur + 1)}
          aria-label="Next page"
        >
          Next <ChevronRight />
        </button>
      </div>
    </div>
  );
}
function PassaryLogo({ className = "piLogo" }) {
  return (
    <svg viewBox="150 198 730 624" className={className} aria-hidden="true">
      <path
        d="M 156 816 L 156 286 Q 515 118 874 286 L 874 816 L 485 816 L 485 676 L 732 676 L 732 388 Q 515 296 298 388 L 298 816 Z"
        fill="#59612A"
      />
    </svg>
  );
}
function LoginScreen({ onLogin, users, sourceLabel, busy, error, ready, isPreview, onRetry }) {
  const [username, setUsername] = state("");
  const [password, setPassword] = state("");
  const [showPass, setShowPass] = state(false);
  const [authErr, setAuthErr] = state("");

  const handleSubmit = (ev) => {
    ev.preventDefault();
    if (!isPreview && !ready) {
      return setAuthErr("Waiting for Google Sheet login data to finish loading.");
    }
    const res = authenticateUser({
      username,
      password,
      users,
    });
    if (!res.ok) return setAuthErr(res.error);
    setAuthErr("");
    onLogin(res.session);
  };

  return (
    <div className="loginPage">
      <section className="card loginCardSingle" aria-label="User Login">
        <div className="loginSingleHead">
          <i className="loginBrandIcon">
            <PassaryLogo className="brandLogo" />
          </i>
          <div>
            <strong>Passary</strong>
            <small>Proforma Invoice System</small>
          </div>
          <span className="loginBadge">
            <ShieldCheck size={13} /> Workspace Login
          </span>
        </div>

        <div className="loginFormHead">
          <h1>Sign in to your account</h1>
          <small>Enter your Login ID and Password assigned by your administrator</small>
        </div>

        <form className="loginForm" onSubmit={handleSubmit}>
          <label className="loginField">
            <span>Login ID / Email</span>
            <div className="loginInputWrap">
              <User size={16} />
              <input
                name="username"
                type="text"
                autoComplete="username"
                required
                placeholder="Enter Login ID (e.g. admin or user@pasmin.com)"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (authErr) setAuthErr("");
                }}
              />
            </div>
          </label>

          <label className="loginField">
            <span>Password</span>
            <div className="loginInputWrap">
              <Lock size={16} />
              <input
                name="password"
                type={showPass ? "text" : "password"}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (authErr) setAuthErr("");
                }}
              />
              <button
                type="button"
                className="loginEyeBtn"
                aria-label={showPass ? "Hide password" : "Show password"}
                onClick={() => setShowPass(!showPass)}
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </label>

          {authErr && (
            <div className="loginErr" role="alert">
              {authErr}
            </div>
          )}

          {!isPreview && error && (
            <div className="loginErr" role="alert">
              <div>{error}</div>
              <button type="button" className="loginFillBtn" style={{ marginTop: 8 }} onClick={onRetry}>
                Retry Sheet Sync
              </button>
            </div>
          )}

          {isPreview && (() => {
            const defAdmin = (users || []).find((u) => u.id === "USR-1");
            if (defAdmin?.password !== "passary@123") return null;
            return (
              <div className="loginCredHint">
                <span>
                  Admin Login: <code>admin</code> / <code>passary@123</code>
                </span>
                <button
                  type="button"
                  className="loginFillBtn"
                  onClick={() => {
                    setUsername("admin");
                    setPassword("passary@123");
                    setAuthErr("");
                  }}
                >
                  Auto-fill
                </button>
              </div>
            );
          })()}

          <button type="submit" className="primary loginSubmitBtn" disabled={!isPreview && (!ready || busy)}>
            {!isPreview && (!ready || busy) ? "Loading Google Sheet…" : "Sign in to Workspace"}
          </button>
        </form>

        <div className="loginFoot">
          <small>
            <Monitor size={14} /> {sourceLabel}
          </small>
        </div>
      </section>
    </div>
  );
}
const AUTH_KEY = "pmmpl-auth-session-v1";
const USERS_KEY = "pmmpl-users-v1";
function App() {
  const [users, setUsers] = state(() => {
    if (!isPreview) return [];
    try {
      return loadDefaultUsers(JSON.parse(localStorage.getItem(USERS_KEY) || "null"));
    } catch {
      return loadDefaultUsers();
    }
  });
  const [userModal, setUserModal] = state(null);
  const [passModal, setPassModal] = state(null);
  const [session, setSession] = state(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
      if (!raw?.userId) return null;
      return raw;
    } catch {
      return null;
    }
  });
  const [notice, notify] = state("");
  const [data, save] = state([]),
    [view, setView] = state("Overview"),
    [page, setPage] = state(0),
    [query, search] = state(""),
    [filter, choose] = state("All"),
    [id, select] = state(""),
    [action, act] = state(""),
    [task, setTask] = state(null),
    [menu, toggle] = state(false),
    [collapsed, setCollapsed] = state(false),
    [term, change] = state(0),
    [doc, show] = state(null),
    [partyPo, setPartyPo] = state(""),
    [partyName, setPartyName] = state(""),
    [docFile, setDocFile] = state(null),
    [readingFile, setReadingFile] = state(false),
    [payMode, setPayMode] = state("RTGS"),
    [orderPo, setOrderPo] = state(""),
    [orderDo, setOrderDo] = state(""),
    [orderParty, setOrderParty] = state(""),
    [orderFirm, setOrderFirm] = state("Purab"),
    [orderItems, setOrderItems] = state([{ doNo: "", product: "", qty: "", rate: "" }]),
    [orderTab, setOrderTab] = state("Active"),
    [firmFilter, setFirmFilter] = state("All"),
    [mgrFilter, setMgrFilter] = state("All"),
    [prodFilter, setProdFilter] = state("All"),
    [poFrom, setPoFrom] = state(""),
    [poTo, setPoTo] = state(""),
    [expandedPos, setExpandedPos] = state(() => ({})),
    [expandedBills, setExpandedBills] = state(() => ({})),
    [expandedQueuePos, setExpandedQueuePos] = state(() => ({})),
    [payTypeQty, setPayTypeQty] = state(""),
    [payTypeGst, setPayTypeGst] = state("Yes"),
    [payTypeGstRate, setPayTypeGstRate] = state("18"),
    [colGst, setColGst] = state("Yes"),
    [colGstRate, setColGstRate] = state("18"),
    [colAmount, setColAmount] = state(""),
    [colPayType, setColPayType] = state("100% Payment"),
    [colPct, setColPct] = state(""),
    [docPayType, setDocPayType] = state("100% Payment"),
    [docPct, setDocPct] = state(""),
    [docAmount, setDocAmount] = state(""),
    [receipts, setReceipts] = state([]),
    [timings, setTimings] = state([]),
    [detailModal, setDetailModal] = state(null),
    [savedModal, setSavedModal] = state(null),
    [tblPage, setTblPage] = state(1),
    [pageSize, setPageSize] = state(10);
  const emptyPiSheet = {
    savedId: "",
    createdAt: "",
    orderId: "",
    doNo: "",
    orderIds: [],
    partIds: [],
    docIds: [],
    firm: "Purab",
    poKey: "",
    buyerName: "",
    buyerAddress: "",
    buyerGstin: "",
    invoiceNo: "",
    invoiceDate: today(),
    orderNo: "",
    orderDate: "",
    slNo: "1",
    itemDescription: "",
    uom: "MT",
   piQty: "",
    rate: "",
    dutyType: "GST",
    dutyRate: "18%",
    items: [
      { slNo: "1", itemDescription: "", uom: "MT",piQty: "", rate: "", dutyType: "GST", dutyRate: "18%" },
    ],
    advanceNote: "",
    remarks: "",
    paymentTerms: "",
    paymentType: "",
    lastDate: "",
    termsList: [
      "Prices ex-factory",
      "Payment as per agreed Proforma Invoice terms",
      "Subject to Kharagpur / Raipur Jurisdiction",
    ],
    invoiceValue: "",
    bankEntity: "PASSARY MINERALS PURAB PRIVATE LIMITED",
    bankName: "ICICI BANK",
    bankAcc: "777705070492",
    bankIfsc: "ICIC0004278",
    bankBranch: "MOWA, RAIPUR",
  };
  const [piSheet, setPiSheet] = state(emptyPiSheet);
  const [piTab, setPiTab] = state("Create");
  const [showPiPreview, setShowPiPreview] = state(false);
  const [remOrderId, setRemOrderId] = state("");
  const [remStartPreset, setRemStartPreset] = state("");
  const [remStart, setRemStart] = state("");
  const [remEnd, setRemEnd] = state("");
  const [remDebitNote, setRemDebitNote] = state("0");
  const [generatedPis, setGeneratedPis] = state(() => {
    if (!isPreview) return [];
    try {
      return JSON.parse(localStorage.getItem("pmmpl-generated-pis-v1") || "[]");
    } catch {
      return [];
    }
  });
  const allowedFirms = Array.isArray(session?.firms) && session.firms.length
    ? session.firms
    : ACCESS_FIRMS.map((f) => f.key);
  const allowedFirmList = ACCESS_FIRMS.filter(
    (f) => allowedFirms.includes("All") || allowedFirms.includes(f.key),
  );
  const defaultUserFirm = allowedFirmList[0]?.key || "Purab";
  const singleAllowedFirm = allowedFirmList.length === 1 ? allowedFirmList[0].key : "";
  const allowedPages = Array.isArray(session?.pages) && session.pages.length
    ? session.pages
    : [0];
  const allowedPageSet = new Set(allowedPages);
  const canAccessPage = (p) => !session || allowedPageSet.has(p);
  const firmBadgeText =
    allowedFirmList.length === ACCESS_FIRMS.length
      ? "All Firms"
      : allowedFirmList.map((f) => f.key).join(", ");
  const scoped = filterRecordsByFirm({
    orders: data,
    receipts,
    generatedPis,
    timings,
    firms: allowedFirms,
  });
  const rows = scoped.orders.map(calc),
    o = rows.find((x) => x.id === id);
  const scopedReceipts = scoped.receipts;
  const scopedGeneratedPis = scoped.generatedPis;
  const scopedTimings = scoped.timings;
  function persistUsers(nextList) {
    setUsers(nextList);
    if (isPreview) {
      try {
        localStorage.setItem(USERS_KEY, JSON.stringify(nextList));
      } catch {}
    }
    if (session) {
      const me = nextList.find((u) => u.id === session.id);
      if (!isPreview && (!me || me.status === "Inactive")) {
        handleLogout();
        return;
      }
      if (me) {
        const refreshed = {
          ...session,
          userId: me.userId,
          shortId: me.shortId,
          name: me.name,
          role: me.role,
          firms: me.firms,
          pages: me.pages,
        };
        setSession(refreshed);
        try {
          localStorage.setItem(AUTH_KEY, JSON.stringify(refreshed));
        } catch {}
      }
    }
  }
  function openCreateUser(existing = null) {
    if (existing?.id === "USR-1") return;
    if (existing) {
      setUserModal({
        mode: "edit",
        error: "",
        form: {
          id: existing.id,
          name: existing.name || "",
          userId: existing.userId || "",
          password: existing.password || "",
          role: existing.role || "User",
          firms: Array.isArray(existing.firms) ? [...existing.firms] : ["Purab"],
          pages: Array.isArray(existing.pages) ? [...existing.pages] : [0],
          status: existing.status || "Active",
        },
      });
    } else {
      setUserModal({
        mode: "create",
        error: "",
        form: {
          id: "",
          name: "",
          userId: "",
          password: "",
          role: "User",
          firms: ["Purab"],
          pages: [0, 1, 4],
          status: "Active",
        },
      });
    }
  }
  async function saveUserModal(ev) {
    ev.preventDefault();
    if (!userModal || userModal.form.id === "USR-1") return;
    const f = userModal.form;
    const name = f.name.trim();
    const userId = f.userId.trim();
    const password = String(f.password || "");
    if (!name || !userId || !password) {
      return setUserModal({ ...userModal, error: "Full Name, User ID, and Password are required." });
    }
    if (!f.firms.length) {
      return setUserModal({ ...userModal, error: "Select at least one Firm for access." });
    }
    if (!f.pages.length) {
      return setUserModal({ ...userModal, error: "Select at least one Page for access." });
    }
    const shortId = userId.includes("@") ? userId.split("@")[0].trim() : userId;
    const dup = users.find(
      (u) =>
        u.id !== f.id &&
        (u.userId.toLowerCase() === userId.toLowerCase() ||
          (u.shortId && u.shortId.toLowerCase() === shortId.toLowerCase())),
    );
    if (dup) {
      return setUserModal({ ...userModal, error: "A user with this Login ID already exists." });
    }
    const finalPages = [...f.pages];
    const nextUser = {
      id: f.id || "USR-" + Date.now(),
      name,
      userId,
      shortId,
      password,
      role: f.role || "User",
      firms: [...f.firms],
      pages: finalPages,
      status: f.status,
    };
    const nextList =
      userModal.mode === "edit"
        ? users.map((u) => (u.id === nextUser.id ? nextUser : u))
        : [nextUser, ...users];
    if (!isPreview) {
      const res = await sync({ kind: "userSave", id: nextUser.id, revision, f: nextUser });
      if (!res) return;
    } else {
      persistUsers(nextList);
      if (revision) await sync({ kind: "userSave", id: nextUser.id, revision, f: nextUser });
    }
    setUserModal(null);
    setSavedModal({
      title: userModal.mode === "edit" ? "User Access Updated" : "User ID Created",
      message: `${nextUser.name} (${nextUser.userId}) permissions saved successfully.`,
      details: [
        ["Login ID", nextUser.userId],
        ["Firm Access", nextUser.firms.join(", ")],
        ["Pages Granted", `${nextUser.pages.length} pages`],
      ],
    });
  }
  function openChangePassword(u) {
    setPassModal({
      id: u.id,
      name: u.name,
      userId: u.userId,
      newPass: "",
      confirmPass: "",
      showPass: false,
      error: "",
    });
  }
  async function savePasswordModal(ev) {
    ev.preventDefault();
    if (!passModal) return;
    const np = String(passModal.newPass || "");
    const cp = String(passModal.confirmPass || "");
    if (!np.trim()) {
      return setPassModal({ ...passModal, error: "Enter a new password." });
    }
    if (np !== cp) {
      return setPassModal({ ...passModal, error: "New Password and Confirm Password do not match." });
    }
    const targetUser = users.find((u) => u.id === passModal.id);
    const nextList = users.map((u) =>
      u.id === passModal.id ? { ...u, password: np } : u,
    );
    if (!isPreview && targetUser) {
      const res = await sync({ kind: "userSave", id: targetUser.id, revision, f: { ...targetUser, password: np } });
      if (!res) return;
    } else {
      persistUsers(nextList);
      if (revision && targetUser) {
        await sync({ kind: "userSave", id: targetUser.id, revision, f: { ...targetUser, password: np } });
      }
    }
    const targetName = passModal.name;
    const targetId = passModal.userId;
    setPassModal(null);
    setSavedModal({
      title: "Password Updated",
      message: `Password for ${targetName} (${targetId}) has been changed successfully.`,
      details: [["Login ID", targetId]],
    });
  }
  async function deleteUserRow(u) {
    if (u.id === "USR-1" || u.id === session?.id) return;
    if (!isPreview) {
      const res = await sync({ kind: "userDelete", id: u.id, revision });
      if (!res) return;
    } else {
      persistUsers(users.filter((x) => x.id !== u.id));
      if (revision) await sync({ kind: "userDelete", id: u.id, revision });
    }
    notify(`Removed user ${u.userId}`);
  }
  function handleLogin(nextSession) {
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify(nextSession));
    } catch {}
    const firmList = Array.isArray(nextSession.firms) && nextSession.firms.length
      ? nextSession.firms
      : ["Purab"];
    const firstFirm = firmList.includes("All") ? "Purab" : firmList[0];
    const firstPage = Array.isArray(nextSession.pages) && nextSession.pages.length
      ? nextSession.pages[0]
      : 0;
    setSession(nextSession);
    setPage(firstPage);
    setView(
      firstPage === 5
        ? "Reminder"
        : (firstPage >= 1 && firstPage <= 4) || (firstPage >= 8 && firstPage <= 10)
          ? "Pending"
          : "Overview",
    );
    setFirmFilter("All");
    setOrderFirm(firstFirm);
    setPiSheet((prev) => ({
      ...prev,
      firm: firstFirm,
      poKey: "",
    }));
    notify("");
  }
  function handleLogout() {
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch {}
    setSession(null);
    setUserModal(null);
    setPassModal(null);
    act("");
    setDetailModal(null);
    setSavedModal(null);
    setPage(0);
    setView("Overview");
    setFirmFilter("All");
    search("");
  }
  function go(p, f = "All") {
    if (session && !allowedPageSet.has(p)) return;
    setPage(p);
    setView(
      p === 5
        ? "Reminder"
        : (p >= 1 && p <= 4) || (p >= 8 && p <= 10)
          ? "Pending"
          : "Overview",
    );
    if (p === 11) {
      setPiTab("Create");
      setShowPiPreview(false);
    }
    notify("");
    choose(f);
    search("");
    setDetailModal(null);
    setFirmFilter("All");
    setMgrFilter("All");
    setProdFilter("All");
    setPoFrom("");
    setPoTo("");
    setTblPage(1);
    toggle(false);
  }
  function open(x, a = "", t = null) {
    select(x?.id || "");
    act(a);
    setTask(t);
    change(0);
    show(null);
    setPartyPo(x?.po || "");
    setPartyName(x?.party || "");
    setDocFile(null);
    setReadingFile(false);
    setPayMode("RTGS");
    setOrderPo("");
    setOrderDo("");
    setOrderParty("");
    setOrderFirm(defaultUserFirm);
    setOrderItems([{ doNo: "", product: "", qty: "", rate: "" }]);
    setPayTypeQty(String(t?.poGroup ? (t.poGroup.pendingQty || t.poGroup.poTotalQty) : (x?.qty || "")));
    setPayTypeGst("Yes");
    setPayTypeGstRate("18");
    const dueWithGst = t?.poGroup
      ? Math.min(t.poGroup.stageAmount || t.poGroup.poBalance, t.poGroup.poBalance)
      : Math.min(t?.amount || x?.bal || 0, x?.bal || 0);
    const initColPayType = x?.term === 0 ? "Part Payment" : "100% Payment";
    setColPayType(initColPayType);
    setColPct(initColPayType === "Part Payment" && dueWithGst > 0 ? "100" : "");
    setColGst("Yes");
    setColGstRate("18");
    setColAmount(dueWithGst > 0 ? String(dueWithGst) : "");
    const initDocPayType = a === "Partly PI" || a === "Partly PR" || x?.term === 0 ? "Part Payment" : "100% Payment";
    setDocPayType(initDocPayType);
    setDocPct(initDocPayType === "Part Payment" && dueWithGst > 0 ? "100" : "");
    setDocAmount(dueWithGst > 0 ? String(dueWithGst) : "");
  }
  function onOrderPoChange(val) {
    setOrderPo(val);
    const match = scoped.orders.find(
      (r) => r.po.trim().toLowerCase() === val.trim().toLowerCase(),
    );
    if (match) {
      setOrderParty(match.party);
      if (!orderDo.trim()) setOrderDo(match.doNo || match.id);
      if (FIRMS[match.firm]) setOrderFirm(match.firm);
      change(match.term);
    }
  }
  function onPartyPoChange(val) {
    setPartyPo(val);
    const match = scoped.orders.find(
      (r) => r.po.trim().toLowerCase() === val.trim().toLowerCase(),
    );
    if (match) setPartyName(match.party);
    else setPartyName("");
  }
  function readUploadFile(file, imageOnly, onReady, onError) {
    if (!file) return onReady(null);
    const allowedExt = imageOnly
      ? /\.(jpe?g|png|gif|webp|bmp)$/i
      : /\.(jpe?g|png|gif|webp|bmp|svg|pdf|csv)$/i;
    const allowedMime = imageOnly
      ? /^image\//i
      : /^(image\/|application\/pdf$|text\/csv$|application\/vnd\.ms-excel$)/i;
    if (!allowedExt.test(file.name) && !allowedMime.test(file.type)) {
      if (onError) onError();
      return alert(
        imageOnly
          ? "Please upload a Cheque image (JPG, PNG, etc.)."
          : "Please upload a JPG, image, PDF, or CSV file.",
      );
    }
    if (file.size > 5 * 1024 * 1024) {
      if (onError) onError();
      return alert("File size must be 5 MB or less.");
    }
    setReadingFile(true);
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      onReady({
        name: file.name,
        type: file.type || "",
        data: comma >= 0 ? result.slice(comma + 1) : result,
      });
      setReadingFile(false);
    };
    reader.onerror = () => {
      setReadingFile(false);
      if (onError) onError();
      alert("Could not read the selected file.");
    };
    reader.readAsDataURL(file);
  }
  function onDocFileChange(ev, imageOnly = false) {
    const file = ev.target.files?.[0];
    readUploadFile(file, imageOnly, setDocFile, () => {
      ev.target.value = "";
      setDocFile(null);
    });
  }
  const replacePoRef = React.useRef(null);
  function onReplacePoChange(ev, activeItem, po) {
    const file = ev.target.files?.[0];
    readUploadFile(
      file,
      false,
      async (uploadObj) => {
        ev.target.value = "";
        if (!uploadObj || !activeItem) return;
        await sync({
          kind: "orderLink",
          id: activeItem.id,
          revision,
          f: { date: today(), po, file: uploadObj },
        });
      },
      () => {
        ev.target.value = "";
      },
    );
  }
  const entries = (x) =>
    [
      ...x.parts.map((p) => ({ ...p, name: p.type + " selected" })),
      ...x.docs.map((d) => ({ ...d, name: d.type })),
      ...x.pay.map((p) => ({
        ...p,
        name: "Payment · " + p.mode,
        amount: totalOf(p),
      })),
      ...(x.ship || []).map((p) => ({
        ...p,
        name: "Delivered " + p.qty + " MT",
      })),
      { name: "Order created", date: x.date, amount: x.total },
    ].sort((a, b) => b.date.localeCompare(a.date));
  const workflow = [2, 3, 5, 8, 9, 10].includes(page);
  const queues = page <= 5 || page >= 8 ? stageQueues(rows, page, scopedGeneratedPis) : {};
  const prQueue = stageQueues(rows, 10, scopedGeneratedPis);
  const renderDocLink = (val, attDoc) => {
    if (!attDoc?.link) return val;
    return /^https?:/.test(attDoc.link) ? (
      <a href={attDoc.link} target="_blank" rel="noreferrer" onClick={(ev) => ev.stopPropagation()}>View</a>
    ) : /^data:/.test(attDoc.link) ? (
      <a href={attDoc.link} download={attDoc.fileName || (attDoc.id || "file") + "-attachment"} onClick={(ev) => ev.stopPropagation()}>Download</a>
    ) : val;
  };
  const findDoc = (x, t) =>
    t?.doc ||
    x?.docs?.find(
      (z) =>
        z.id === t?.ref ||
        (t?.name === "Advance PI" && z.type === "Advance PI") ||
        (t?.ref && z.part === t.ref),
    );
  const findPart = (x, t) =>
    x?.parts?.find((p) => p.id === (t?.doc?.part || t?.ref));
  const piHistory = groupQueueByPo(stageQueues(rows, 11).Pending, rows).map((g) => ({
    ...g,
    poLabel: g.po,
    partyLabel: g.party,
  }));
  const selectPartyPo = (poKey) => {
    if (!poKey) return setPiSheet(emptyPiSheet);
    const hit =piHistory.find((item) => item.key === poKey);
    if (!hit) return;
    const x0 = hit.rep.x;
    const t0 = hit.rep.t;
    const d0 = findDoc(x0, t0);
    const itemRows = hit.items.map(({ x, t }, idx) => {
      const d = findDoc(x, t);
      const p = findPart(x, t);
      const piQty = Number(d?.qty || p?.qty || x.qty || 0);
      return {
        slNo: String(idx + 1),
        itemDescription: x.product || "",
        uom: x.unit || "MT",
       piQty:piQty? piQty.toFixed(2) : "",
        rate: x.rate ? String(x.rate) : "",
        dutyType: "GST",
        dutyRate: "18%",
      };
    });
    const totalPiAmount = round(
      hit.items.reduce((s, { x, t }) => {
        const d = findDoc(x, t);
        return s + Number(d?.amount || t?.amount || 0);
      }, 0),
    );
    const totalAssess = round(
      itemRows.reduce((s, r) => s + round(Number(r.piQty || 0) * Number(r.rate || 0)), 0),
    );
    const totalGross = round(totalAssess * 1.18);
    let advanceNote = "";
    if (Math.abs(totalPiAmount - totalGross) >= 0.01) {
      if (totalPiAmount < totalAssess && totalAssess > 0) {
        advanceNote = `${round((totalPiAmount / totalAssess) * 100)
      }% OF THE BASIC VALUE AS ADVANCE`;
      } else if (totalGross > 0) {
        advanceNote = `${ round((totalPiAmount / totalGross) * 100) }% OF TOTAL GROSS VALUE(${(d0?.paymentType || "PART PAYMENT").toUpperCase()})`;
      }
    }
    const orderFirm = FIRMS[x0.firm] ? x0.firm : "Purab";
    const invDate = toIsoDate(d0?.date || t0?.actual || today());
    const sumQty = itemRows.reduce((s, r) => s + Number(r.piQty || 0), 0);
    setPiSheet({
      ...emptyPiSheet,
      firm: orderFirm,
      orderId: x0.id || "",
      doNo: hit.doNo || x0.doNo || x0.id || "",
      orderIds: hit.items.map(({ x }) => x.id),
      partIds: hit.items.map(({ t }) => t.ref).filter(Boolean),
      docIds: hit.items.map(({ x, t }) => findDoc(x, t)?.id).filter(Boolean),
      poKey,
      buyerName: hit.party || "",
      buyerAddress: x0.address || "",
      buyerGstin: x0.gstin || "",
      invoiceNo: nextPiNumber(orderFirm, invDate, generatedPis),
      invoiceDate: invDate,
      orderNo: hit.po || x0.id,
      orderDate: toIsoDate(x0.date || ""),
      slNo: "1",
      itemDescription: itemRows.map((r) => r.itemDescription).filter(Boolean).join(", "),
      uom: itemRows[0]?.uom || "MT",
      piQty: sumQty ? sumQty.toFixed(2) : "",
      rate: itemRows.length === 1 ? itemRows[0].rate : "",
      dutyType: "GST",
      dutyRate: "18%",
      items: itemRows,
      paymentTerms: terms[x0.term] || "",
      paymentType: d0?.paymentType || "",
      lastDate: toIsoDate(d0?.lastDate || ""),
      advanceNote,
      invoiceValue: totalPiAmount ? String(totalPiAmount) : "",
      bankEntity: FIRMS[orderFirm].name.toUpperCase(),
    });
  };
  const inQueue = workflow && page !== 5;
  const isOpsPage = [2, 3, 4, 8, 9, 10].includes(page);
  const actionable = inQueue && view === "Pending" && page !== 10;
  const showRowCol = ![1, 4, 10].includes(page) && (!isOpsPage || actionable || page === 2);
  const queueButton = (x, t) => {
    notify("");
    if (page === 3 || page === 5)
      open(x, "Record payment", { ...t, fromQueue: true });
    else
      open(x, PI(t) || t.name === "Delivery" ? t.name : "Record payment", {
        ...t,
        fromQueue: true,
      });
  };
  const taskStatus = (t) =>
    t.actual ? "Completed" : t.delay > 0 ? "Overdue" : "Pending";
  const filterQueueList = (entriesList) =>
    (entriesList || []).filter(({ x, t }) => {
      const d = findDoc(x, t);
      return (
        (filter === "All" ||
          filter === t.name ||
          (filter === "Overdue" && (t.delay > 0 || status(x) === "Overdue"))) &&
        [
          x.party,
          x.po,
          x.doNo,
          x.id,
          x.firm,
          t.name,
          t.ref,
          t.invoiceNo,
          x.product,
          terms[x.term],
          d?.uniqueNo,
          d?.partyPo,
          d?.partyName,
          d?.paymentType,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      );
    });
  const list = inQueue
    ? filterQueueList(
      page === 10
        ? [...(queues.Pending || []), ...(queues.History || [])]
        : queues[view],
    )
    : rows
      .flatMap((x) => {
        if (
          ![x.party, x.doNo, x.id, x.po, x.firm, x.product]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase()) ||
          (filter !== "All" && (page === 4 ? delStatus(x) : status(x)) !== filter)
        )
          return [];
        if (page === 6) return entries(x).map((e) => ({ x, e }));
        return [{ x, t: x.tasks[0] }];
      })
      .sort((a, b) => (page === 6 ? b.e.date.localeCompare(a.e.date) : 0));
  const queueCols = ({ x, t }) => {
    if (page === 8) {
      const partEntry = x.parts?.find((p) => p.id === t.ref);
      const rowStatus = t.actual ? "Completed" : x.bal <= 0 ? "Collection Done" : "Pending";
      return [
        ["Party / PO", (x.party || "") + " / " + (x.po || "")],
        ["Order no.", x.doNo || x.id],
        ["Firm", x.firm || "—"],
        ["Planned", fmt(t.due)],
        ["Status", rowStatus],
        ["Product", x.product],
        ["Type Of Proforma Invoice", displayDocText(terms[x.term])],
        ["Order Value", money(x.total)],
        ["Collected Amount", money(x.paid)],
        ["Balance", money(x.bal)],
        ["Qty", partEntry?.qty || x.qty],
      ];
    }
    const d = findDoc(x, t),
      p = findPart(x, t);
    const partyName = d?.partyName || x.party || "",
      partyPo = d?.partyPo || x.po || "";
    const genCopyUrl =
      t?.source === "Partly PR" || d?.type === "PR"
        ? ""
        : generatedPis.find(
            (g) =>
              (g.orderNo && partyPo && String(g.orderNo).trim().toLowerCase() === partyPo.trim().toLowerCase()) ||
              (g.doNo && x.doNo && String(g.doNo).trim().toLowerCase() === String(x.doNo).trim().toLowerCase()) ||
              (g.orderId && x.id && g.orderId === x.id),
          )?.driveUrl || "";
    const resolvedCopy = d?.link || genCopyUrl;
    const copyValue = resolvedCopy
      ? resolvedCopy.startsWith("data:")
        ? d?.fileName || "Uploaded file"
        : resolvedCopy
      : "—";
    if (page === 5 || page >= 9) {
      if (view === "History")
        return [
          ["Party / PO", partyName + " / " + partyPo],
          ["Order no.", x.doNo || x.id],
          ["Firm", x.firm || "—"],
          ["Entry date", fmt(d?.date || t.actual)],
          ["Unique No.", d?.uniqueNo || d?.id || x.doNo || x.id],
          ["Planned", fmt(t.due)],
          ["Status", t.actual ? "Completed" : "Pending"],
          ["Product", x.product],
          ...(page === 10 ? [] : [["Type Of Proforma Invoice", displayDocText(terms[x.term])]]),
          ["Type", displayDocText(p?.type || d?.type || "—")],
          ["Type Of Payment", d?.paymentType || "—"],
          ["Qty", d?.qty || p?.qty || x.qty],
          ["Amount", money(d?.amount ?? t.amount)],
          ["Last Date Of Collection", d?.lastDate ? fmt(d.lastDate) : "—"],
          ...(page === 5 || page === 10 ? [["Copy Of Payment Reminder", copyValue]] : []),
        ];
      return [
        ["Party / PO", (x.party || "") + " / " + (x.po || "")],
        ["Order no.", x.doNo || x.id],
        ["Firm", x.firm || "—"],
        ["Planned", fmt(t.due)],
        ["Status", t.actual ? "Completed" : "Pending"],
        ["Product", x.product],
        ...(page === 10 ? [] : [["Type Of Proforma Invoice", displayDocText(terms[x.term])]]),
        ["Type", displayDocText(p?.type || "—")],
        ["Qty", p?.qty || x.qty],
      ];
    }
    const piBalance = round((x.total || 0) - (x.paid || 0));
    const piStatus = piBalance <= 0 ? "Collection Done" : "Pending";
    return [
      ["Party / PO", partyName + " / " + partyPo],
      ["Order no.", x.doNo || x.id],
      ["Firm", x.firm || "—"],
      ...(page === 3 ? [["Proforma Invoice Number", x.term === 2 ? "—" : (t.invoiceNo || d?.uniqueNo || x.doNo || x.id)]] : []),
      ...(page !== 3 ? [["Stage / Ref.", [displayDocText(t.name), t.invoiceNo || t.ref].filter(Boolean).join(" · ")]] : []),
      ...(page === 2 ? [
        ["Planned", fmt(piWorkflow(x, t).updatePlanned)],
      ] : [["Planned", fmt(t.due)]]),
      ...(view === "History" ? [["Actual", fmt(t.actual)]] : []),
      ["Delay (days)", t.due ? t.delay : "—"],
      ["Status", page === 2 ? piStatus : taskStatus(t)],
      [page === 2 ? "Balance" : "Order balance", money(piBalance)],
      ["Product", x.product],
      [page === 2 ? "Type Of Proforma Invoice" : "Terms", displayDocText(terms[x.term])],
      ...(page === 3
        ? [
          ["Material Receipt", scopedReceipts.some((rc) => rc.po.trim().toLowerCase() === partyPo.trim().toLowerCase()) ? "Received" : "Pending"],
          ["Type Of Payment", d?.paymentType || "—"],
          ["QTY", d?.qty || p?.qty || x.qty],
          ["Last Date Of Collection", d?.lastDate ? fmt(d.lastDate) : "—"],
          ["Copy Of Proforma Invoice", copyValue],
        ]
        : []),
      ["Order date", fmt(x.date)],
      ["Order qty (MT)", x.qty],
      ["Delivered (MT)", x.delivered],
      ["Pending (MT)", +(x.qty - x.delivered).toFixed(3)],
      [page === 2 ? "Order Value" : "Order value", money(x.total)],
      [page === 2 ? "Collected Amount" : "Collected incl. TDS", money(x.paid)],
      [
        "Stage amount",
        t.amount > 0
          ? money(t.amount)
          : t.name === "Final collection"
            ? money(t.actual ? x.total : x.bal)
            : "—",
      ],
    ];
  };
  const hiddenPiCols = new Set([
    "Stage / Ref.",
    "Actual",
    "Delay (days)",
    "Delivered (MT)",
    "Pending (MT)",
  ]);
  const visibleQueueCols = (entry) =>
    queueCols(entry).filter(([name]) => page !== 2 || !hiddenPiCols.has(name));
  const headers = page === 1
    ? ["Party / PO", "Order no.", "Firm", "Order date", "Product", "Type Of Proforma Invoice", "Quantity (MT)", "Rate", "Order value", "Collected", "Balance", "Status", "Attachment"]
    : page === 4
      ? ["Party / PO", "Order no.", "Firm", "Order date", "Product", "Order qty (MT)", "Delivered (MT)", "Pending (MT)", "Delivery date", "Status"]
      : inQueue
        ? visibleQueueCols({ x: {}, t: {} }).map(([name]) => name)
        : [
          "Party / PO",
          "Order no.",
          "Firm",
          page === 6 ? "Activity" : "Next step",
          page === 6 ? "Date" : "Planned",
          page === 6 ? "Amount" : "Order value",
          "Balance",
          "Status",
        ];
  const cells = ({ x, t, e }) =>
    page === 1
      ? [x.party + " / " + x.po, x.doNo || x.id, x.firm || "—", fmt(x.date), x.product, displayDocText(terms[x.term]), x.qty, money(x.rate), money(x.total), money(x.paid), money(x.bal), status(x), x.link ? (x.fileName || "Attachment") : "—"]
      : page === 4
        ? [x.party + " / " + x.po, x.doNo || x.id, x.firm || "—", fmt(x.date), x.product, x.qty, x.delivered, +(x.qty - x.delivered).toFixed(3), fmt(x.complete || x.ship?.at(-1)?.date), delStatus(x)]
        : inQueue
          ? visibleQueueCols({ x, t }).map(([, v]) => v)
          : [
            x.party + " / " + x.po,
            x.doNo || x.id,
            x.firm || "—",
            displayDocText(e?.name || t?.name || "Complete"),
            fmt(e?.date || t?.due),
            page === 6 ? (e.amount ? money(e.amount) : "—") : money(x.total),
            money(x.bal),
            status(x),
          ];
  const poColVal = (g, name, fallback) => {
    const firstItem = g.rep.x;
    if (name === "Order no.") return g.doNo;
    if (name === "Product")
      return g.items.length > 1 ? `${g.items.length} products` : firstItem.product;
    if (name === "Order Value" || name === "Order value") return money(g.poOrderValue);
    if (name === "Collected Amount" || name === "Collected incl. TDS") return money(g.poCollected);
    if (name === "Balance" || name === "Order balance") return money(g.poBalance);
    if (name === "Qty" || name === "QTY" || name === "Order qty (MT)")
      return page === 8 && view === "Pending" ? g.poTotalQty : g.stageQty;
    if (name === "Delivered (MT)")
      return +g.poOrders.reduce((s, r) => s + Number(r.delivered || 0), 0).toFixed(3);
    if (name === "Pending (MT)")
      return +Math.max(0, g.poTotalQty - g.poOrders.reduce((s, r) => s + Number(r.delivered || 0), 0)).toFixed(3);
    if (name === "Stage amount")
      return g.stageAmount > 0 ? money(g.stageAmount) : "—";
    if (name === "Planned") return fmt(g.due);
    if (name === "Actual") return fmt(g.actual);
    if (name === "Delay (days)") return g.due ? g.delay : "—";
    if (name === "Status")
      return g.items.every(({ t }) => !!t.actual)
        ? "Completed"
        : page === 2 && g.poBalance <= 0
          ? "Collection Done"
          : g.delay > 0 && page !== 8
            ? "Overdue"
            : "Pending";
    return fallback;
  };
  const renderQueueGroupRow = (g, showAction, renderAction) => {
    const { x, t } = g.rep;
    const isExp = !!expandedQueuePos[g.key];
    const rowPairs = visibleQueueCols({ x, t });
    const docEntry = findDoc(x, t);
    return (
      <React.Fragment key={g.key}>
        <tr className="orderParentRow">
          <td
            className="expandCell"
            onClick={() =>
              setExpandedQueuePos((prev) => ({
                ...prev,
                [g.key]: !prev[g.key],
              }))
            }
          >
            <button
              type="button"
              className="expandBtn"
              aria-label={isExp ? "Collapse PO products" : "Expand PO products"}
            >
              {isExp ? <ChevronDown /> : <ChevronRight />}
            </button>
          </td>
          {rowPairs.map(([colName, v], j) => {
            const val = poColVal(g, colName, v);
            return (
              <td key={colName}>
                {j === 0 ? (
                  <div className="flex">
                    <i className={"c" + (rows.indexOf(x) % 4)}>
                      {g.party
                        .split(" ")
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")}
                    </i>
                    <div>
                      <strong>{g.party}</strong>
                      <small>
                        {g.po}{" "}
                        <span className="itemCountPill">
                          {g.items.length} {g.items.length === 1 ? "item" : "items"}
                        </span>
                      </small>
                    </div>
                  </div>
                ) : colName === "Status" || colName === "Material Receipt" ? (
                  tag(val)
                ) : (colName === "Copy Of Proforma Invoice" || colName === "Copy Of Payment Reminder" || colName === "Attachment") ? (
                  renderDocLink(val, docEntry)
                ) : (
                  val
                )}
              </td>
            );
          })}
          {showAction && <td>{renderAction(g, isExp)}</td>}
        </tr>
        {isExp &&
          g.items.map(({ x: cx, t: ct }, idx) => {
            const cPairs = visibleQueueCols({ x: cx, t: ct });
            const cDoc = findDoc(cx, ct);
            return (
              <tr key={cx.id + "-" + (ct.ref || idx)} className="orderChildRow">
                <td></td>
                {cPairs.map(([colName, cv], j) => (
                  <td key={colName} className="poQueueChildTd">
                    {j === 0 ? (
                      <div>
                        <strong>{cx.product}</strong>
                        <small>
                          {cx.doNo || cx.id} · Qty {cx.qty} × {money(cx.rate)}
                        </small>
                      </div>
                    ) : colName === "Status" || colName === "Material Receipt" ? (
                      tag(cv)
                    ) : (colName === "Copy Of Proforma Invoice" || colName === "Copy Of Payment Reminder" || colName === "Attachment") ? (
                      renderDocLink(cv, cDoc)
                    ) : (
                      cv
                    )}
                  </td>
                ))}
                {showAction && <td></td>}
              </tr>
            );
          })}
      </React.Fragment>
    );
  };
  function exportCsvRows(cols, dataRows, filename) {
    const csv = [cols, ...dataRows]
      .map((r) =>
        r
          .map(
            (v) =>
              '"' +
              String(v ?? "")
                .replace(/^([=+@\-])/, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv]));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function download() {
    exportCsvRows(
      headers,
      list.map(cells),
      (inQueue ? pages[page] + "-" + view : pages[page]) + ".csv",
    );
  }
  const [revision, setRevision] = state(""),
    [busy, setBusy] = state(true),
    [error, setError] = state("");
  const writing = React.useRef(false);
  async function sync(request) {
    if (writing.current) return false;
    writing.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await rpc(request ? "saveEntry" : "loadOrders", request);
      setTimings(result.timings);
      save(normalizeExternalOrders(result.orders));
      if (Array.isArray(result.receipts))
        setReceipts(normalizeMaterialReceipts(result.receipts));
      if (Array.isArray(result.generatedPis))
        setGeneratedPis(result.generatedPis);
      if (Array.isArray(result.users)) {
        const nextUsers = loadDefaultUsers(result.users);
        setUsers(nextUsers);
        if (isPreview) {
          try {
            localStorage.setItem(USERS_KEY, JSON.stringify(nextUsers));
          } catch {}
        }
        if (session) {
          const me = nextUsers.find((u) => u.id === session.id);
          if (!isPreview && (!me || me.status === "Inactive")) {
            handleLogout();
          } else if (me) {
            const refreshed = {
              ...session,
              userId: me.userId,
              shortId: me.shortId,
              name: me.name,
              role: me.role,
              firms: me.firms,
              pages: me.pages,
            };
            setSession(refreshed);
            try {
              localStorage.setItem(AUTH_KEY, JSON.stringify(refreshed));
            } catch {}
          }
        }
      } else if (!users.length) {
        setUsers(loadDefaultUsers());
      }
      setRevision(result.revision);
      return result;
    } catch (e) {
      setError(e.message || String(e));
      return false;
    } finally {
      setBusy(false);
      writing.current = false;
    }
  }
  React.useEffect(() => {
    sync();
  }, []);
  async function submit(ev) {
    ev.preventDefault();
    if (readingFile) return alert("Please wait for the file to finish loading.");
    const f = Object.fromEntries(new FormData(ev.target));
    for (const k in f) if (typeof f[k] === "string") f[k] = f[k].trim();
    for (const k of ["rate", "qty", "advance", "retention", "amount", "tds", "transport"])
      if (k in f) f[k] = +f[k];
    if (action === "New order") {
      const basePo = orderPo.trim();
      const baseDo = orderDo.trim();
      const baseParty = orderParty.trim();
      if (!baseParty || !basePo || !baseDo)
        return alert("Enter DO / Order number, Party PO number, and Party name.");
      const validItems = orderItems.map((it) => ({
        doNo: (it.doNo || baseDo).trim(),
        product: (it.product || "").trim(),
        qty: +it.qty,
        rate: +it.rate,
      }));
      if (
        !validItems.length ||
        validItems.some(
          (it) => !it.doNo || !it.product || round(it.rate * it.qty * 1.18) <= 0,
        )
      )
        return alert("Enter DO No., Product, Quantity and Rate for every product row.");
      const usedIds = new Set(data.map((r) => r.id.toLowerCase()));
      const nextUniqueId = (base) => {
        if (!usedIds.has(base.toLowerCase())) return base;
        let n = 2;
        while (usedIds.has((base + "-" + n).toLowerCase())) n++;
        return base + "-" + n;
      };
      let curRev = revision;
      let sharedLink = "";
      for (let idx = 0; idx < validItems.length; idx++) {
        const it = validItems[idx];
        const uid = nextUniqueId(it.doNo);
        usedIds.add(uid.toLowerCase());
        const item = {
          date: f.date,
          firm: orderFirm,
          id: uid,
          doNo: it.doNo,
          po: basePo,
          party: baseParty,
          product: it.product,
          qty: it.qty,
          rate: it.rate,
          term,
          advance: term === 1 ? 100 : term === 2 ? 0 : f.advance,
          retention: f.retention || 0,
          ...(sharedLink
            ? { link: sharedLink }
            : docFile
              ? { file: docFile }
              : {}),
          delivered: 0,
          docs: [],
          pay: [],
          parts: [],
        };
        const res = await sync({
          kind: "Orders",
          id: item.id,
          f: item,
          revision: curRev,
        });
        if (!res) return;
        curRev = res.revision;
        if (idx === 0 && docFile) {
          const saved = res.orders.find((r) => r.id === item.id);
          if (saved?.link && /^https?:/.test(saved.link)) sharedLink = saved.link;
        }
      }
      go(1);
      open(null);
      notify(basePo + " · Order created (" + validItems.length + " items).");
      setSavedModal({
        title: "Order Saved",
        message: "New order details have been saved successfully.",
        details: [
          ["PO Number", basePo],
          ["Party Name", baseParty],
          ["Products", String(validItems.length)],
        ],
      });
      return;
    }
    const x = structuredClone(data.find((r) => r.id === id));
    const num = String(
      1001 + rows.reduce((n, r) => n + r.parts.length + r.docs.length, 0),
    );
    if (action === "Delivery") {
      x.delivered = +(x.delivered + f.qty).toFixed(3);
      x.ship = [...(x.ship || []), f];
      if (x.delivered === x.qty)
        x.complete = x.ship
          .map((s) => s.date)
          .sort()
          .at(-1);
    } else if (action === "Payment type") {
      const grp = task?.poGroup;
      const poItems = grp?.poOrders?.length ? grp.poOrders : [o];
      const targetPo = grp?.po || x.po;
      if (f.partyPo !== targetPo) return alert("Enter this PO's Party Po No.");
      const maxPoQty = +(poItems.filter((r) => r.bal > 0).reduce((s, r) => s + Number(r.qty || 0), 0) || grp?.poTotalQty || o.qty).toFixed(3);
      if (!["PI", "PR"].includes(f.type) || !(f.qty > 0 && f.qty <= maxPoQty + 0.001))
        return alert("Select Proforma Invoice or Payment Reminder and enter a valid PO quantity.");
      const payTypeGstPct = payTypeGst === "Yes" ? Number(payTypeGstRate || 18) : 0;
      const alloc = allocatePoPayType(poItems, f.qty, payTypeGstPct);
      if (!alloc.slices.length || alloc.unallocatedQty > 0.001)
        return alert("Check entered quantity against pending PO items.");
      let curRev = revision;
      let serialNum = 1001 + rows.reduce((n, r) => n + r.parts.length + r.docs.length, 0);
      for (const sl of alloc.slices) {
        const partObj = {
          date: today(),
          partyPo: targetPo,
          type: f.type,
          qty: sl.qty,
          amount: sl.amount,
          id: (f.type === "PI" ? "PPI-" : "PPR-") + serialNum++,
        };
        const res = await sync({ kind: "parts", id: sl.item.id, revision: curRev, f: partObj });
        if (!res) return;
        curRev = res.revision;
      }
      const nextTarget = f.type === "PI" ? "Partly Proforma Invoice" : "Partly Payment Reminder";
      notify(targetPo + " · Payment type saved. Sent to " + nextTarget + " · View in Pending.");
      open(null);
      setSavedModal({
        title: "Payment Type Saved",
        message: "Submitted successfully and sent to " + nextTarget + ".",
        details: [
          ["PO Number", targetPo],
          ["Type", f.type === "PI" ? "Proforma Invoice" : "Payment Reminder"],
          ["Quantity", f.qty + " MT"],
        ],
      });
      return;
    } else if (action === "Record payment") {
      const grp = task?.poGroup;
      if (grp && grp.items.length > 1) {
        const totPaidInput = totalOf(f);
        if (totPaidInput <= 0 || totPaidInput > grp.poBalance)
          return alert("Check the amount including TDS against the PO outstanding balance.");
        const targets = grp.items
          .map(({ x: ix, t: it }) => {
            const docObj = ix.docs.find((z) => z.id === it.ref) || ix.parts.find((z) => z.id === it.ref);
            const docLeft = docObj
              ? round(
                  docObj.amount -
                    ix.pay
                      .filter((p) => p.ref === docObj.id || (docObj.part && p.ref === docObj.part))
                      .reduce((s, p) => s + totalOf(p), 0),
                )
              : ix.bal;
            const cap = Math.min(ix.bal, docLeft > 0 ? docLeft : ix.bal);
            return { ix, it, docObj, cap };
          })
          .filter((z) => z.cap > 0 && (!z.docObj || f.date >= z.docObj.date));
        const totalCap = round(targets.reduce((s, z) => s + z.cap, 0));
        if (!targets.length || totPaidInput > totalCap)
          return alert("Check date and remaining balance for PO items.");
        let remCash = round(f.amount);
        let remTds = round(f.tds || 0);
        let curRev = revision;
        let sharedLink = "";
        for (let idx = 0; idx < targets.length; idx++) {
          if (remCash + remTds <= 0) break;
          const { ix, it, cap } = targets[idx];
          const takeTotal = idx === targets.length - 1 ? round(remCash + remTds) : Math.min(cap, round(remCash + remTds));
          if (takeTotal <= 0) continue;
          const takeTds = Math.min(remTds, takeTotal);
          const takeCash = round(takeTotal - takeTds);
          remTds = round(remTds - takeTds);
          remCash = round(remCash - takeCash);
          const payEntry = {
            date: f.date,
            ref: it.ref || "",
            partyPo: grp.po,
            amount: takeCash,
            tds: takeTds,
            transport: idx === 0 ? f.transport || 0 : 0,
            mode: f.mode || "RTGS",
            paymentType: f.paymentType || "",
            gstType: colGst === "Yes" ? "Yes (" + (colGstRate || "18") + "%)" : "No",
            ...(sharedLink ? { link: sharedLink } : docFile ? { file: docFile } : {}),
          };
          const res = await sync({ kind: "pay", id: ix.id, revision: curRev, f: payEntry });
          if (!res) return;
          curRev = res.revision;
          if (idx === 0 && docFile) {
            const savedPay = res.orders.find((r) => r.id === ix.id)?.pay?.at(-1);
            if (savedPay?.link && /^https?:/.test(savedPay.link)) sharedLink = savedPay.link;
          }
        }
        notify(grp.po + " · Collection saved (" + money(totPaidInput) + ").");
        open(null);
        setSavedModal({
          title: "Collection Saved",
          message: "Payment collection entry saved successfully.",
          details: [
            ["PO Number", grp.po],
            ["Amount + TDS", money(totPaidInput)],
            ["Payment Mode", f.mode || "RTGS"],
          ],
        });
        return;
      }
      const d = x.docs.find((z) => z.id === f.ref) || x.parts.find((z) => z.id === f.ref);
      if (totalOf(f) <= 0 || totalOf(f) > o.bal)
        return alert(
          "Check the amount including TDS against the outstanding balance.",
        );
      if (
        d &&
        (f.date < d.date ||
          round(
            totalOf(f) +
            x.pay
              .filter((p) => p.ref === d.id || (d.part && p.ref === d.part))
              .reduce((s, p) => s + totalOf(p), 0),
          ) > d.amount)
      )
        return alert("Check document date and remaining amount.");
      x.pay.push(
        isCollectionForm
          ? {
            ...f,
            mode: f.mode || "RTGS",
            paymentType: f.paymentType || "",
            gstType: colGst === "Yes" ? "Yes (" + (colGstRate || "18") + "%)" : "No",
            ...(docFile ? { file: docFile } : {}),
          }
          : f,
      );
    } else {
      if (!f.uniqueNo || !f.partyPo || !f.partyName)
        return alert("Enter Unique No., Party Po No, and Party Name.");
      const grp = task?.poGroup;
      if (grp && grp.items.length > 1) {
        const type = action === "Advance PI" ? action : action.slice(7);
        const minReqDate = grp.items
          .map(({ x: ix, t: it }) => ix.parts?.find((p) => p.id === it.ref)?.date || ix.date)
          .sort()
          .at(-1);
        if (f.date < minReqDate) return alert("Entry date must be on or after part selection date.");
        if (f.amount <= 0 || f.amount > grp.poBalance)
          return alert("Check entered amount against PO outstanding balance.");
        let remAmt = round(f.amount);
        let remQty = +Number(f.qty || 0).toFixed(3);
        let curRev = revision;
        let serialNum = 1001 + rows.reduce((n, r) => n + r.parts.length + r.docs.length, 0);
        let sharedLink = "";
        for (let idx = 0; idx < grp.items.length; idx++) {
          const { x: ix, t: it } = grp.items[idx];
          const pItem = ix.parts?.find((p) => p.id === it.ref);
          const isLast = idx === grp.items.length - 1;
          const sliceAmt = isLast ? round(remAmt) : Math.min(ix.bal, round(pItem?.amount || ix.bal), remAmt);
          const sliceQty = isLast ? +remQty.toFixed(3) : +Math.min(ix.qty, Number(pItem?.qty || ix.qty), remQty).toFixed(3);
          if (sliceAmt <= 0 || sliceQty <= 0) continue;
          remAmt = round(remAmt - sliceAmt);
          remQty = +(remQty - sliceQty).toFixed(3);
          const docPayload = {
            date: f.date,
            uniqueNo: ix.doNo || f.uniqueNo,
            partyPo: f.partyPo,
            partyName: f.partyName,
            paymentType: f.paymentType,
            qty: sliceQty,
            amount: sliceAmt,
            lastDate: f.lastDate,
            ...(sharedLink ? { link: sharedLink } : docFile ? { file: docFile } : {}),
            type,
            part: it.ref || "",
            id: (type === "PR" ? "PR-" : "PI-") + serialNum++,
          };
          const res = await sync({ kind: "docs", id: ix.id, revision: curRev, f: docPayload });
          if (!res) return;
          curRev = res.revision;
          if (idx === 0 && docFile) {
            const savedDoc = res.orders.find((r) => r.id === ix.id)?.docs?.at(-1);
            if (savedDoc?.link && /^https?:/.test(savedDoc.link)) sharedLink = savedDoc.link;
          }
        }
        const docLabel = action === "Partly PR" ? "Payment Reminder" : "Proforma Invoice";
        notify(f.partyPo + " · " + docLabel + " saved · Completed.");
        open(null);
        setSavedModal({
          title: docLabel + " Saved",
          message: docLabel + " saved successfully and moved to History.",
          details: [
            ["PO Number", f.partyPo],
            ["Party Name", f.partyName],
            ["Amount", money(f.amount)],
          ],
        });
        return;
      }
      const type = action === "Advance PI" ? action : action.slice(7);
      x.docs.push({
        ...f,
        ...(docFile ? { file: docFile } : {}),
        type,
        part: task?.ref || "",
        id: (type === "PR" ? "PR-" : "PI-") + num,
      });
    }
    const kind = ["ship", "parts", "docs", "pay"].find(
      (k) => x[k]?.length > (o[k]?.length || 0),
    );
    if (!kind) return;
    const result = await sync({ kind, id, revision, f: x[kind].at(-1) });
    if (!result) return;
    const savedLabel =
      action === "Partly PR"
        ? "Payment Reminder"
        : action === "Partly PI" || action === "Advance PI"
          ? "Proforma Invoice"
          : action === "Record payment"
            ? "Collection"
            : displayDocText(action || task?.name || "Entry");
    if (!task?.fromQueue) {
      open(null);
      setSavedModal({
        title: savedLabel + " Saved",
        message: "Entry saved successfully.",
        details: [
          ["PO Number", o?.po || f.partyPo || "—"],
          ["Order No.", o?.doNo || id],
        ],
      });
      return;
    }
    const updated = calc(result.orders.find((r) => r.id === id));
    const group = stageQueues([updated], page, generatedPis);
    const completed =
      (action === "Record payment" && updated.bal <= 0) ||
      (task.name === "Payment type" && updated.parts.length > 0) ||
      group.History.some(
        ({ t }) =>
          page === 1 ||
          page === 5 ||
          (t.name === task.name && (t.ref || "") === (task.ref || "")),
      );
    const remaining =
      action === "Delivery"
        ? +(updated.qty - updated.delivered).toFixed(3) + " MT remaining"
        : money(updated.bal) + " outstanding";
    const summaryText =
      page === 8
        ? "Sent to " + (f.type === "PI" ? "Partly Proforma Invoice" : "Partly Payment Reminder") + "."
        : completed
          ? "Completed · Moved to History."
          : remaining + " · Still pending.";
    notify(id + " · " + displayDocText(task.name) + " saved. " + summaryText);
    open(null);
    setSavedModal({
      title: savedLabel + " Saved",
      message: summaryText,
      details: [
        ["PO Number", f.partyPo || o?.po || "—"],
        ["Party", f.partyName || o?.party || "—"],
        ...(f.amount ? [["Amount", money(f.amount)]] : f.qty ? [["Qty", f.qty + " MT"]] : []),
      ],
    });
  }
  function run(t) {
    open(o, PI(t) || t.name === "Delivery" ? t.name : "Record payment", t);
  }
  const field = (name, label, type = "text", value = "", props = {}) => (
    <label>
      {label}
      <input
        name={name}
        type={type}
        required
        defaultValue={value}
        {...(type === "number" ? { min: 0, step: 0.01 } : {})}
        {...props}
      />
    </label>
  );
  const part = o?.parts.find((p) => p.id === task?.ref);
  const available = o?.docs
    .map((d) => ({
      ...d,
      left: round(
        d.amount -
        o.pay
          .filter((p) => p.ref === d.id || (d.part && p.ref === d.part))
          .reduce((s, p) => s + totalOf(p), 0),
      ),
    }))
    .filter((d) => d.left > 0);
  const payment = action === "Record payment",
    creating = action === "New order",
    isDocForm = ["Advance PI", "Partly PI", "Partly PR"].includes(action),
    isCollectionForm =
      payment && (page === 3 || !!task?.useCollectionForm) && !!task?.fromQueue;
  const ref = task?.ref || "";
  if (!session)
    return (
      <LoginScreen
        onLogin={handleLogin}
        users={users}
        sourceLabel={sourceLabel}
        busy={busy}
        error={error}
        ready={!!revision}
        isPreview={isPreview}
        onRetry={() => sync()}
      />
    );
  if (!revision)
    return (
      <div className="bootScreen">
        <section className="card loaderCard" role="status" aria-live="polite">
          <div className="loaderOrb">
            <div className="loaderRingOuter" />
            <div className="loaderRingInner" />
            <PassaryLogo className="loaderLogo" />
          </div>
          <div className="loaderTitle">Passary Proforma Invoice System</div>
          <p className="loaderSub">{busy ? "Loading workspace…" : error}</p>
          {busy ? (
            <div className="loaderTrack" aria-hidden="true">
              <div className="loaderBar" />
            </div>
          ) : (
            <button className="primary" onClick={() => sync()}>
              Retry
            </button>
          )}
        </section>
      </div>
    );
  return (
    <>
      {busy && (
        <div className="overlay loaderOverlay" role="status" aria-live="polite" style={{ zIndex: 50 }}>
          <div className="card loaderPill">
            <div className="loaderOrb loaderOrbSm">
              <div className="loaderRingOuter" />
              <div className="loaderRingInner" />
              <PassaryLogo className="loaderLogo" />
            </div>
            <div className="loaderMeta">
              <strong>Syncing workspace…</strong>
              <small>Updating records securely</small>
              <div className="loaderTrack" aria-hidden="true">
                <div className="loaderBar" />
              </div>
            </div>
          </div>
        </div>
      )}
      {error && (
        <div className="overlay" style={{ zIndex: 55 }}>
          <section className="dialog card">
            <h3>Sync issue</h3>
            <p>{error}</p>
            <p>Refresh and verify the last entry before retrying.</p>
            <button
              onClick={() => {
                open(null);
                sync();
              }}
            >
              Refresh data
            </button>
          </section>
        </div>
      )}
      <nav className={[menu ? "visible" : "", collapsed ? "collapsed" : ""].filter(Boolean).join(" ")}>
        <div className="brand">
          <i>
            <PassaryLogo className="brandLogo" />
          </i>
          <div className="brandText">
            Passary<small>Proforma Invoice System</small>
          </div>
        </div>
        {(() => {
          const navOrder = [0, 1, 4, 5, 8, 9, 11, 10, 3, 12].filter((i) =>
            canAccessPage(i),
          );
          const groupOf = (i) => ([0, 1, 4, 5].includes(i) ? "Workspace" : i === 12 ? "Administration" : "Operations");
          let lastGrp = "";
          return navOrder.map((i) => {
            const p = pages[i];
            const I = icons[i];
            const grp = groupOf(i);
            const showGrp = grp !== lastGrp;
            lastGrp = grp;
            return (
              <React.Fragment key={p}>
                {showGrp && <h6>{grp}</h6>}
                <button
                  className={page === i ? "selected" : ""}
                  title={collapsed ? p : undefined}
                  onClick={() => go(i)}
                >
                  <I />
                  <span className="navLabel">{p}</span>
                </button>
              </React.Fragment>
            );
          });
        })()}
        <div className="foot">
          <small>
            <Monitor /> <span>{isPreview ? "Local preview" : "Google Sheets"}</span>
          </small>
          <button
            onClick={() => sync()}
            disabled={busy}
            title={collapsed ? "Refresh data" : undefined}
          >
            <RotateCcw className={busy ? "isSpinning" : undefined} />
            <span className="navLabel">Refresh data</span>
          </button>
          <button
            type="button"
            className="navLogoutBtn"
            onClick={handleLogout}
            title={collapsed ? "Sign out" : undefined}
          >
            <LogOut />
            <span className="navLabel">Sign out</span>
          </button>
        </div>
      </nav>
      <main className={collapsed ? "collapsed" : ""}>
        <header className="between">
          <div className="flex">
            <button className="hamb" onClick={() => toggle(!menu)}>
              <Menu />
            </button>
            <button
              type="button"
              className="collapseBtn"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight /> : <ChevronLeft />}
            </button>
            Finance <ChevronRight />
            {pages[page]}
          </div>
          <div className="flex headerRight">
            <span className="headerFirmPill" title={"Allowed Firms: " + firmBadgeText}>
              <Building2 size={14} />
              <span>{firmBadgeText}</span>
            </span>
            <span className="headerDateText flex">
              <CalendarDays />
              {fmt(today())}
            </span>
            <i title={session.name + " (" + session.userId + ")"}>{session.code}</i>
            <button
              type="button"
              className="logoutBtn"
              onClick={handleLogout}
              title="Sign out"
            >
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </div>
        </header>
        <article>
          <div className="between title">
            <div>
              <h1>{page === 0 ? "Collection dashboard" : pages[page]}</h1>
              <small>
                {
                  [
                    " ",
                    "View all order data",
                    "Prepare invoices and payment requests",
                    "Record receipts against open documents",
                    "View all delivery & material receipt records",
                    "Select a PO number to view and print its Payment Reminder",
                    "Order, document, delivery and payment history",
                    "Sheet timestamps in IST · Delay in calendar days · Negative means time left",
                    "Select Proforma Invoice or Payment Reminder and enter the quantity for orders with remaining balance",
                    "Prepare Proforma Invoice documents for Proforma Invoice selections submitted from Type Of Payment",
                    "View Payment Reminder data submitted from Type Of Payment",
                    "Generate formatted Proforma Invoices from Partly Proforma Invoice History",
                    "Create User IDs and assign page & firm access permissions",
                  ][page]
                }{" "}
                · {sourceLabel}
              </small>
            </div>
            {page === 1 && <button className="primary" onClick={() => open(null, "New order")}>
              <Plus />
              New order
            </button>}
            {page === 12 && (
              <button type="button" className="primary createUserBtn" onClick={() => openCreateUser()}>
                <Plus />
                Create User ID
              </button>
            )}
          </div>
          {[2, 3, 8, 9].includes(page) && (
            <div
              className="dashTabs noPrint"
              role="group"
              aria-label={pages[page] + " views"}
            >
              {[
                ["Pending", Clock3, groupQueueByPo(queues.Pending, rows).length, "Pending"],
                ["History", History, groupQueueByPo(queues.History, rows).length, "History"],
              ].map(([name, Icon, count, label]) => (
                <button
                  key={name}
                  aria-pressed={view === name}
                  onClick={() => {
                    setView(name);
                    notify("");
                    choose("All");
                    search("");
                    setTblPage(1);
                  }}
                >
                  <Icon />
                  <span>{label}</span>
                  {count !== null && <strong>{count}</strong>}
                </button>
              ))}
            </div>
          )}
          {page === 11 && (
            <div
              className="piSegTabs noPrint"
              role="group"
              aria-label="Generate Proforma Invoice views"
            >
              {[
                ["Create", "Create"],
                ["Generated PIs", "Generated Proforma Invoices (" + scopedGeneratedPis.length + ")"],
              ].map(([name, label]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={piTab === name}
                  onClick={() => {
                    setPiTab(name);
                    setShowPiPreview(false);
                    notify("");
                    search("");
                    setTblPage(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {notice && (
            <div className="notice between" role="status">
              {notice}
              <button aria-label="Dismiss" onClick={() => notify("")}>
                <X />
              </button>
            </div>
          )}
          {!page && !inQueue && <Overview rows={rows} go={go} />}
          {page === 12 ? (() => {
            const q = query.trim().toLowerCase();
            const filteredUsers = users.filter((u) =>
              !q ||
              [u.name, u.userId, u.role, ...(u.firms || []), ...(u.pages || []).map((pid) => pages[pid])]
                .join(" ")
                .toLowerCase()
                .includes(q),
            );
            const userPager = paginate(filteredUsers, tblPage, pageSize);
            return (
              <section className="card table">
                <div className="between bar">
                  <h3>
                    Users &amp; Permissions <sup>{filteredUsers.length}</sup>
                  </h3>
                  <div className="flex">
                    <label className="search">
                      <Search />
                      <input
                        name="userQuery"
                        placeholder="Search user name, ID, role or firm"
                        value={query}
                        onChange={(e) => {
                          search(e.target.value);
                          setTblPage(1);
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div className="scroll">
                  <table className="userAccessTbl">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Login ID</th>
                        <th>Role</th>
                        <th>Firm Access</th>
                        <th>Page Access</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userPager.items.map((u) => {
                        const hasAllFirms =
                          ACCESS_FIRMS.every((f) => (u.firms || []).includes(f.key)) ||
                          (u.firms || []).includes("All");
                        const hasAllPages = ACCESS_PAGES.every((pg) => (u.pages || []).includes(pg.id));
                        return (
                          <tr key={u.id}>
                            <td>
                              <div className="flex">
                                <i className="userTblAvatar">{(u.name || u.userId).slice(0, 2).toUpperCase()}</i>
                                <div>
                                  <strong>{u.name}</strong>
                                </div>
                              </div>
                            </td>
                            <td>
                              <code>{u.userId}</code>
                            </td>
                            <td>{u.role}</td>
                            <td>
                              <div className="accessTagWrap">
                                {hasAllFirms ? (
                                  <span className="pill accessPillBlue">All Firms</span>
                                ) : (
                                  (u.firms || []).map((fKey) => (
                                    <span key={fKey} className="pill accessPillBlue">
                                      {fKey}
                                    </span>
                                  ))
                                )}
                              </div>
                            </td>
                            <td>
                              {hasAllPages ? (
                                <span className="pill green">All Pages ({ACCESS_PAGES.length})</span>
                              ) : (
                                <div className="accessTagWrap">
                                  {(u.pages || []).slice(0, 3).map((pid) => (
                                    <span key={pid} className="pill accessPillGray">
                                      {pages[pid] || pid}
                                    </span>
                                  ))}
                                  {(u.pages || []).length > 3 && (
                                    <span className="pill accessPillGray">+{(u.pages || []).length - 3} more</span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td>{tag(u.status || "Active")}</td>
                            <td>
                              {u.id === "USR-1" ? (
                                <button
                                  type="button"
                                  className="outline userActBtn userPassBtn"
                                  onClick={() => openChangePassword(u)}
                                >
                                  <KeyRound size={13} /> Change Password
                                </button>
                              ) : (
                                <div className="flex">
                                  <button
                                    type="button"
                                    className="outline userActBtn"
                                    onClick={() => openCreateUser(u)}
                                  >
                                    <Pencil size={13} /> Edit
                                  </button>
                                  {u.id !== session?.id && (
                                    <button
                                      type="button"
                                      className="outline userDelBtn"
                                      aria-label={"Delete " + u.userId}
                                      onClick={() => deleteUserRow(u)}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!filteredUsers.length && <p className="empty">No matching user accounts</p>}
                </div>
                <Pager
                  total={userPager.total}
                  cur={userPager.cur}
                  pagesCount={userPager.pagesCount}
                  size={pageSize}
                  onPage={setTblPage}
                  onSize={setPageSize}
                />
              </section>
            );
          })() : page === 7 ? (
            <Timings timings={scopedTimings} rows={rows} open={open} />
          ) : page === 5 ? (() => {
            const allRemPoGroups = groupOrdersByPo(rows);
            const prPoSet = new Set(
              [...(prQueue.Pending || []), ...(prQueue.History || [])].map(({ x, t }) =>
                String(t?.doc?.partyPo || x.po || x.doNo || x.id || "").trim().toLowerCase(),
              ),
            );
            const remPoGroups = [
              ...allRemPoGroups.filter((g) => prPoSet.has(String(g.po || g.key || "").trim().toLowerCase())),
              ...allRemPoGroups.filter((g) => !prPoSet.has(String(g.po || g.key || "").trim().toLowerCase())),
            ];
            const remKey = String(remOrderId || "").trim().toLowerCase();
            const selectedGroup =
              (remKey &&
                remPoGroups.find(
                  (g) =>
                    String(g.key || "").trim().toLowerCase() === remKey ||
                    String(g.po || "").trim().toLowerCase() === remKey ||
                    (g.items || []).some((r) => String(r.id || "").trim().toLowerCase() === remKey),
                )) ||
              null;
            const poOrders = selectedGroup ? selectedGroup.items || [] : [];
            const rx = poOrders[0] || null;
            const remFirm = FIRMS[rx?.firm || "RKL"] || FIRMS.RKL;
            const doNos = [...new Set(poOrders.map((r) => r.doNo || r.id))].join(", ");
            const inRange = (d) =>
              (!remStart || !d || d >= remStart) && (!remEnd || !d || d <= remEnd);
            const lineRows = !selectedGroup
              ? []
              : poOrders.flatMap((item) => {
                const itemGenMatch = scopedGeneratedPis.find(
                  (g) => g.orderId === item.id || g.orderNo === item.po,
                );
                const itemPrDoc = item.docs?.find((d) => d.type === "PR");
                const itemBillNo =
                  itemGenMatch?.invoiceNo ||
                  itemPrDoc?.uniqueNo ||
                  itemPrDoc?.id ||
                  item.docs?.find((d) => d.type !== "Advance PI")?.uniqueNo ||
                  item.docs?.[0]?.uniqueNo ||
                  item.docs?.[0]?.id ||
                  "—";
                const ships = (item.ship || []).filter((s) => inRange(s.date));
                if (ships.length) {
                  return ships.map((s, idx) => {
                    const prodVal = round(Number(s.qty || 0) * Number(item.rate || 0));
                    const tax = round(prodVal * 0.18);
                    return {
                      po: item.po,
                      date: s.date,
                      doNo: item.doNo || item.id,
                      dispatchNo: s.dispatchNo || "DSP-" + (idx + 1),
                      billNo: itemBillNo,
                      party: item.party,
                      product: item.product,
                      qty: Number(s.qty || 0),
                      rate: Number(item.rate || 0),
                      vehicleNo: s.vehicleNo || "—",
                      prodVal,
                      advancePct: item.advance,
                      basicPct: round(
                        Math.max(0, 100 - Number(item.advance || 0) - Number(item.retention || 0)),
                      ),
                      retentionPct: item.retention,
                      tax,
                      total: round(prodVal + tax),
                    };
                  });
                }
                if (!inRange(item.date)) return [];
                const prodVal = round(Number(item.qty || 0) * Number(item.rate || 0));
                const tax = round(prodVal * 0.18);
                return [{
                  po: item.po,
                  date: item.date,
                  doNo: item.doNo || item.id,
                  dispatchNo: "—",
                  billNo: itemBillNo,
                  party: item.party,
                  product: item.product,
                  qty: Number(item.delivered || 0),
                  rate: Number(item.rate || 0),
                  vehicleNo: "—",
                  prodVal,
                  advancePct: item.advance,
                  basicPct: round(
                    Math.max(0, 100 - Number(item.advance || 0) - Number(item.retention || 0)),
                  ),
                  retentionPct: item.retention,
                  tax,
                  total: item.total,
                }];
              });
            const poBasicValue = round(
              poOrders.reduce((s, r) => s + Number(r.qty || 0) * Number(r.rate || 0), 0),
            );
            const poTotalValue = round(
              poOrders.reduce((s, r) => s + Number(r.total || 0), 0),
            );
            const advValue = round(
              poOrders.reduce((s, r) => s + (Number(r.total || 0) * Number(r.advance || 0)) / 100, 0),
            );
            const hasAnyShips = poOrders.some((r) => r.ship?.length > 0);
            const supplyDue = !selectedGroup
              ? 0
              : hasAnyShips
                ? round(lineRows.reduce((s, r) => s + r.total, 0))
                : round(
                  poOrders.reduce(
                    (s, r) => s + Number(r.delivered || 0) * Number(r.rate || 0) * 1.18,
                    0,
                  ),
                );
            const cashReceived = round(
              poOrders.reduce((s, r) => s + sum(r.pay, "amount"), 0),
            );
            const tdsDeducted = round(
              poOrders.reduce((s, r) => s + sum(r.pay, "tds"), 0),
            );
            const totalPaidWithTds = round(
              poOrders.reduce((s, r) => s + Number(r.paid || 0), 0),
            );
            const debitNum = Number(remDebitNote || 0);
            const paymentDue = selectedGroup
              ? round(poTotalValue - totalPaidWithTds - debitNum)
              : 0;
            const remStatus = !selectedGroup ? "—" : paymentDue <= 0 ? "COLLECTED" : "PENDING";
            const exportReminderCsv = () => {
              if (!rx) return;
              const cols = [
                "Party Po Number", "Date", "Delivery Order No.", "Dispatch No.", "Bill No.",
                "Party Name", "Product Name", "Quantity Delivered.", "Rate Of Material",
                "Vehicle Number.", "Value Of Product", "Advance %", "Basic %",
                "Retention %", "Tax 18%", "Total Amount", "Bill Due Status",
              ];
              const body = lineRows.map((r) => [
                r.po, fmtDash(r.date), r.doNo, r.dispatchNo, r.billNo, r.party, r.product,
                r.qty.toFixed(2), r.rate, r.vehicleNo, r.prodVal, r.advancePct + "%",
                r.basicPct + "%", r.retentionPct + "%", r.tax, r.total, remStatus,
              ]);
              exportCsvRows(cols, body, "Payment-Reminder-" + rx.po + ".csv");
            };
            return (
              <div className="piFormWrap">
                <div className="piSelectBanner remSelectBanner noPrint">
                  <div className="remBannerLeft">
                    <label className="piSelectBannerLabel">
                      <span>Choose PO Number</span>
                      <select
                        name="remPo"
                        aria-label="PO Number"
                        value={selectedGroup?.key || remOrderId}
                        onChange={(e) => setRemOrderId(e.target.value)}
                      >
                        <option value="">-- Select PO Number --</option>
                        {remPoGroups.map((g) => (
                          <option key={g.key} value={g.key}>
                            {g.po}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="piSelectBannerLabel">
                      <span>Credit Date</span>
                      <select
                        name="remStartPreset"
                        aria-label="Credit Date"
                        className="remBannerSelect"
                        value={remStartPreset}
                        onChange={(e) => {
                          const opt = e.target.value;
                          setRemStartPreset(opt);
                          if (opt === "30" || opt === "90") {
                            const endDt = today();
                            setRemEnd(endDt);
                            setRemStart(shiftDays(endDt, -Number(opt)));
                          } else if (opt === "") {
                            setRemStart("");
                            setRemEnd("");
                          }
                        }}
                      >
                        <option value="">All Dates</option>
                        <option value="30">30 Days</option>
                        <option value="90">90 Days</option>
                        <option value="custom">Custom</option>
                      </select>
                    </label>
                  </div>
                  <div className="remBannerDates">
                    <label className="piSelectBannerLabel">
                      <span>Start Date</span>
                      <input
                        type="date"
                        name="remStart"
                        className="remBannerInput"
                        value={remStart}
                        onChange={(e) => {
                          setRemStart(e.target.value);
                          setRemStartPreset("custom");
                        }}
                      />
                    </label>
                    <label className="piSelectBannerLabel">
                      <span>End Date</span>
                      <input
                        type="date"
                        name="remEnd"
                        className="remBannerInput"
                        value={remEnd}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRemEnd(val);
                          if ((remStartPreset === "30" || remStartPreset === "90") && val) {
                            setRemStart(shiftDays(val, -Number(remStartPreset)));
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <section id="print" className="card piFormCard remFormCard">
                  <div className="piFormDocTitle remDocTitleRow remTopTitle">
                    <span>Payment Reminder</span>
                  </div>

                  <div className="piFormBrandHead remBrandHead">
                    <div className="remBrandLeft">
                      <PassaryLogo className="piLogoSmall" />
                      <div className="piFormBrandName">{remFirm.name}</div>
                    </div>
                    <div className="piFormBrandMeta remBrandMeta">
                      <div>{remFirm.address}</div>
                      <div>
                        Phone No: {remFirm.phone} · Email: {remFirm.email}
                      </div>
                      <div>
                        GSTIN: {remFirm.gstin}
                        {remFirm.cin && remFirm.cin !== "—" ? ` · CIN: ${remFirm.cin}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="piInfoCards3">
                    <div className="piInfoCard">
                      <div className="piInfoCardHead">Purchase Order Details</div>
                      <div className="piInfoCardBody">
                        <div className="remKvRow">
                          <span>PO Number</span>
                          <strong>{rx ? rx.po : "—"}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Party Name</span>
                          <strong>{rx ? rx.party : "—"}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>DO / Order No.</span>
                          <strong>{rx ? doNos : "—"}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>PO Basic Value</span>
                          <strong>{inrNum(poBasicValue)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="piInfoCard">
                      <div className="piInfoCardHead">Payment Terms &amp; Retention</div>
                      <div className="piInfoCardBody">
                        <div className="remKvRow">
                          <span>Advance %</span>
                          <strong>{rx ? rx.advance + "%" : "—"}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Advance Value</span>
                          <strong>{inrNum(advValue)}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Retention %</span>
                          <strong>{rx ? rx.retention + "%" : "—"}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Bill Due Status</span>
                          <strong>{remStatus}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="piInfoCard">
                      <div className="piInfoCardHead">Supply &amp; Collection Summary</div>
                      <div className="piInfoCardBody">
                        <div className="remKvRow">
                          <span>Total Due Against Supply</span>
                          <strong>{inrNum(supplyDue)}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Total Due Against PO (A)</span>
                          <strong>{selectedGroup ? inrNum(poTotalValue) : "0.00"}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Total Payment Received</span>
                          <strong>{inrNum(cashReceived)}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Total TDS Deducted</span>
                          <strong>{inrNum(tdsDeducted)}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Total Paid &amp; TDS (B)</span>
                          <strong>{inrNum(totalPaidWithTds)}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="piItemsBox remTableBox">
                    <div className="remTableWrap">
                      <table className="piFormItemsTable remCleanTable">
                        <thead>
                          <tr>
                            {[
                              ["PO No.", "remText"],
                              ["Date", "remCenter"],
                              ["DO No.", "remText"],
                              ["Dispatch", "remText"],
                              ["Bill No.", "remText"],
                              ["Party Name", "remParty"],
                              ["Product", "remProd"],
                              ["Qty", "remNum"],
                              ["Rate", "remNum"],
                              ["Vehicle", "remText"],
                              ["Basic Amt", "remNum"],
                              ["Adv %", "remNum"],
                              ["Basic %", "remNum"],
                              ["Ret %", "remNum"],
                              ["Tax 18%", "remNum"],
                              ["Total Amt", "remNum"],
                              ["Status", "remCenter"],
                            ].map(([h, cls]) => (
                              <th key={h} className={cls}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {lineRows.map((r, idx) => (
                            <tr key={idx}>
                              <td className="remText">{r.po}</td>
                              <td className="remCenter">{fmtDash(r.date)}</td>
                              <td className="remText">{r.doNo}</td>
                              <td className="remText">{r.dispatchNo}</td>
                              <td className="remText">{r.billNo}</td>
                              <td className="remParty">{r.party}</td>
                              <td className="remProd">{r.product}</td>
                              <td className="remNum">{r.qty.toFixed(2)}</td>
                              <td className="remNum">{inrNum(r.rate)}</td>
                              <td className="remText">{r.vehicleNo}</td>
                              <td className="remNum">{inrNum(r.prodVal)}</td>
                              <td className="remNum">{r.advancePct}%</td>
                              <td className="remNum">{r.basicPct}%</td>
                              <td className="remNum">{r.retentionPct}%</td>
                              <td className="remNum">{inrNum(r.tax)}</td>
                              <td className="remNum">
                                <strong>{inrNum(r.total)}</strong>
                              </td>
                              <td className="remCenter">{tag(remStatus)}</td>
                            </tr>
                          ))}
                          {!lineRows.length && (
                            <tr>
                              <td colSpan={17} className="remEmptyCell">
                                {rx
                                  ? "No records matching selected Start / End Date."
                                  : "Select a PO Number from the dropdown above to load its full Payment Reminder details."}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="piSummaryWrap">
                      <div className="piWordsSummary">
                        <div>
                          <strong>Amount Due (in words):</strong>{" "}
                          {selectedGroup ? amountInWords(Math.max(0, paymentDue)) : "—"}
                        </div>
                      </div>
                      <div className="piTotalsBox">
                        <div>
                          <span>Total Due Against PO (A):</span>
                          <strong>{selectedGroup ? inrNum(poTotalValue) : "0.00"}</strong>
                        </div>
                        <div>
                          <span>Total Paid &amp; TDS (B):</span>
                          <strong>{inrNum(totalPaidWithTds)}</strong>
                        </div>
                        <div>
                          <span>Total Debit Note:</span>
                          <input
                            className="piNetInput"
                            type="number"
                            name="remDebitNote"
                            min={0}
                            step="0.01"
                            value={remDebitNote}
                            onChange={(e) => setRemDebitNote(e.target.value)}
                          />
                        </div>
                        <div className="piGrandRow">
                          <span>Payment Due:</span>
                          <strong>{money(paymentDue)}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                <div className="piBottomBar noPrint">
                  <button
                    className="outline"
                    type="button"
                    onClick={() => {
                      setRemStartPreset("");
                      setRemStart("");
                      setRemEnd("");
                      setRemDebitNote("0");
                    }}
                  >
                    Reset
                  </button>
                  <button
                    className="outline"
                    type="button"
                    disabled={!rx}
                    onClick={exportReminderCsv}
                    title="Export CSV"
                  >
                    <Download /> CSV
                  </button>
                  <button
                    className="piSaveBtn"
                    type="button"
                    disabled={!rx}
                    onClick={() => window.print()}
                  >
                    <Printer /> Print / PDF
                  </button>
                </div>
              </div>
            );
          })() : page === 11 ? (() => {
            const rawItems =
              Array.isArray(piSheet.items) && piSheet.items.length
                ? piSheet.items
                : [
                    {
                      slNo: piSheet.slNo || "1",
                      itemDescription: piSheet.itemDescription || "",
                      uom: piSheet.uom || "MT",
                      piQty: piSheet.piQty || "",
                      rate: piSheet.rate || "",
                      dutyType: piSheet.dutyType || "GST",
                      dutyRate: piSheet.dutyRate || "18%",
                    },
                  ];
            const sheetRows = rawItems.map((row) => {
              const qtyNum = Number(row.piQty || 0);
              const rateNum = Number(row.rate || 0);
              const rowAssess = round(qtyNum * rateNum);
              const pctMatch = String(row.dutyRate || "").match(/([\d.]+)/);
              const dutyPct = pctMatch ? Number(pctMatch[1]) : 0;
              const rowDuty = row.dutyType && dutyPct > 0 ? round((rowAssess * dutyPct) / 100) : 0;
              const rowGross = round(rowAssess + rowDuty);
              return { ...row, qtyNum, rateNum, rowAssess, rowDuty, rowGross };
            });
            const assessable = round(sheetRows.reduce((s, r) => s + r.rowAssess, 0));
            const dutyAmount = round(sheetRows.reduce((s, r) => s + r.rowDuty, 0));
            const grossValue = round(sheetRows.reduce((s, r) => s + r.rowGross, 0));
            const sumQty = +sheetRows.reduce((s, r) => s + r.qtyNum, 0).toFixed(3);
            const totalInvoice = piSheet.invoiceValue !== "" ? Number(piSheet.invoiceValue || 0) : grossValue;
            const setField = (k, v) => setPiSheet((prev) => ({ ...prev, [k]: v }));
            const updatePiItem = (idx, key, val) =>
              setPiSheet((prev) => {
                const cur =
                  Array.isArray(prev.items) && prev.items.length
                    ? prev.items
                    : [
                        {
                          slNo: prev.slNo || "1",
                          itemDescription: prev.itemDescription || "",
                          uom: prev.uom || "MT",
                          piQty: prev.piQty || "",
                          rate: prev.rate || "",
                          dutyType: prev.dutyType || "GST",
                          dutyRate: prev.dutyRate || "18%",
                        },
                      ];
                const next = cur.map((r, i) => (i === idx ? { ...r, [key]: val } : r));
                return {
                  ...prev,
                  items: next,
                  itemDescription: next.map((r) => r.itemDescription).filter(Boolean).join(", "),
                  piQty: next.reduce((s, r) => s + Number(r.piQty || 0), 0).toFixed(2),
                };
              });
            const saveGeneratedPi = async (autoSave = false) => {
              const invNo =
                piSheet.invoiceNo.trim() ||
                nextPiNumber(piSheet.firm || "Purab", piSheet.invoiceDate, generatedPis);
              if (!piSheet.buyerName.trim() || !invNo) {
                if (!autoSave) alert("Select a Party PO or enter Party Name and Invoice No.");
                return false;
              }
              const hit = piHistory.find((item) => item.key === piSheet.poKey);
              const firstEntry = hit?.items?.[0];
              const firstDoc = firstEntry ? findDoc(firstEntry.x, firstEntry.t) : null;
              const record = {
                ...piSheet,
                items: rawItems,
                itemDescription: rawItems.map((r) => r.itemDescription).filter(Boolean).join(", "),
                piQty: sumQty ? sumQty.toFixed(2) : piSheet.piQty,
                invoiceNo: invNo,
                orderId: piSheet.orderId || firstEntry?.x?.id || "",
                doNo: piSheet.doNo || hit?.doNo || firstEntry?.x?.doNo || piSheet.orderId || "",
                orderIds: piSheet.orderIds?.length ? piSheet.orderIds : (hit ? hit.items.map(({ x }) => x.id) : []),
                docId: piSheet.docId || firstDoc?.id || "",
                partId: piSheet.partId || firstEntry?.t?.ref || "",
                assessable,
                dutyAmount,
                grossValue,
                totalInvoice,
                savedId: piSheet.savedId || "GPI-" + Date.now(),
                createdAt: piSheet.createdAt || today(),
              };
              const res = await sync({
                kind: "generatedPi",
                id: record.orderId || record.invoiceNo,
                revision,
                f: record,
              });
              if (!res) return false;
              const savedRec =
                res.generatedPis?.find((g) => g.savedId === record.savedId) || record;
              setPiSheet(savedRec);
              if (!autoSave) {
                notify(
                  "Proforma Invoice " +
                  savedRec.invoiceNo +
                  " saved · View in Generated PIs tab.",
                );
                setSavedModal({
                  title: "Proforma Invoice Saved",
                  message: "Proforma Invoice has been generated and saved successfully.",
                  details: [
                    ["Proforma Invoice No.", savedRec.invoiceNo],
                    ["Party PO", savedRec.orderNo || "—"],
                    ["Party Name", savedRec.buyerName],
                    ["Total Payable", money(savedRec.totalInvoice)],
                    ...(savedRec.driveUrl ? [["Drive PI Copy", savedRec.driveUrl]] : []),
                  ],
                  actionLabel: "View Generated Proforma Invoices",
                  onAction: () => {
                    setPiTab("Generated PIs");
                    setSavedModal(null);
                  },
                });
              }
              return true;
            };
            const activeFirm = FIRMS[piSheet.firm || "Purab"] || FIRMS.Purab;
            const termList = Array.isArray(piSheet.termsList) ? piSheet.termsList : emptyPiSheet.termsList;
            const effectiveInvoiceNo =
              piSheet.invoiceNo ||
              nextPiNumber(activeFirm.key, piSheet.invoiceDate, generatedPis);
            const PiPreviewModal = showPiPreview && (
              <div
                className="overlay"
                onMouseDown={(e) => e.target === e.currentTarget && setShowPiPreview(false)}
              >
                <section className="dialog card wideDialog" role="dialog">
                  <div className="between noPrint" style={{ marginBottom: 12 }}>
                    <h2>Proforma Invoice Preview</h2>
                    <div className="flex">
                      <button
                        className="primary"
                        type="button"
                        onClick={async () => {
                          await saveGeneratedPi(true);
                          window.print();
                        }}
                      >
                        <Printer /> Print / PDF
                      </button>
                      <button
                        aria-label="Close"
                        type="button"
                        onClick={() => setShowPiPreview(false)}
                      >
                        <X />
                      </button>
                    </div>
                  </div>
                  <div id="print" className="piSheet">
                    <div className="piAccentBar" />
                    <table className="piDocTable">
                      <colgroup>
                        <col style={{ width: "6%" }} />
                        <col style={{ width: "22%" }} />
                        <col style={{ width: "6%" }} />
                        <col style={{ width: "9%" }} />
                        <col style={{ width: "11%" }} />
                        <col style={{ width: "14%" }} />
                        <col style={{ width: "9%" }} />
                        <col style={{ width: "9%" }} />
                        <col style={{ width: "14%" }} />
                      </colgroup>
                      <tbody>
                        <tr className="piTopRow">
                          <td colSpan={3} className="piBrandCell">
                            <div className="piLogoWrap">
                              <PassaryLogo className="piLogo" />
                              <div className="piCompanyTitle">{activeFirm.name}</div>
                              <div className="piTagline">IRON · MINERAL · REFRACTORY · FERRO ALLOYS</div>
                            </div>
                          </td>
                          <td colSpan={3} className="piHeadingCell">
                            <div className="piDocBadge">PROFORMA INVOICE</div>
                            <div className="piDocSub">Original for Recipient</div>
                          </td>
                          <td colSpan={3} className="piContactCell">
                            <div><strong>Regd. / Works:</strong> {activeFirm.address}</div>
                            <div><strong>Mobile:</strong> {activeFirm.phone}</div>
                            <div><strong>Email:</strong> {activeFirm.email}</div>
                            <div><strong>GSTIN:</strong> {activeFirm.gstin} &nbsp;|&nbsp; <strong>CIN:</strong> {activeFirm.cin}</div>
                          </td>
                        </tr>
                        <tr className="piPartyRow">
                          <td colSpan={3} className="piBuyerCell">
                            <div className="piSectionLabel">BILL TO / BUYER DETAILS</div>
                            <div className="piCenterBold piBuyerName">{piSheet.buyerName || "—"}</div>
                            {piSheet.buyerAddress && <div className="piCenter">{piSheet.buyerAddress}</div>}
                            {piSheet.buyerGstin && <div className="piCenterBold">GSTIN: {piSheet.buyerGstin}</div>}
                          </td>
                          <td colSpan={3} className="piInvCell">
                            <div className="piSectionLabel">INVOICE REFERENCE</div>
                            <div className="piInvGrid">
                              <span>INVOICE NO.</span>
                              <strong style={{ textAlign: "right" }}>{effectiveInvoiceNo}</strong>
                              <span>DATE</span>
                              <strong style={{ textAlign: "right" }}>{fmtDash(piSheet.invoiceDate)}</strong>
                            </div>
                          </td>
                          <td colSpan={3} className="piSupplierCell">
                            <div className="piSectionLabel">SUPPLIER DETAILS (WORKS)</div>
                            <div className="piSupplierName">{activeFirm.name.toUpperCase()}</div>
                            <div>{activeFirm.address}</div>
                            <div><strong>GST No.:</strong> {activeFirm.gstin} &nbsp;|&nbsp; <strong>ID:</strong> {activeFirm.email}</div>
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={9} className="piOrderRow">
                            <strong>ORDER NO.:</strong> {piSheet.orderNo || "—"} &nbsp;&nbsp; <strong>DATE:</strong> {fmtDash(piSheet.orderDate)}
                          </td>
                        </tr>
                        <tr className="piTableHead">
                          <th>SL. NO.</th>
                          <th>ITEM DESCRIPTION</th>
                          <th>UOM</th>
                          <th>QUANTITY (MT)</th>
                          <th>RATE (Rs.)/AU</th>
                          <th>TOTAL ASSESSABLE VALUE (Rs.)</th>
                          <th>TYPE OF DUTY</th>
                          <th>RATE OF DUTY</th>
                          <th>TOTAL GROSS VALUE</th>
                        </tr>
                        {sheetRows.map((r, rIdx) => (
                          <tr key={rIdx} className="piItemRow">
                            <td>{r.slNo || String(rIdx + 1)}</td>
                            <td><strong>{r.itemDescription || "—"}</strong></td>
                            <td>{r.uom || "MT"}</td>
                            <td>{r.qtyNum ? r.qtyNum.toFixed(2) : "0.00"}</td>
                            <td>{inrNum(r.rateNum)}</td>
                            <td className="piRightCalc">{inrNum(r.rowAssess)}</td>
                            <td>{r.dutyType || ""}</td>
                            <td>{r.dutyRate || ""}</td>
                            <td className="piRightCalc">{inrNum(r.rowGross)}</td>
                          </tr>
                        ))}
                        {piSheet.advanceNote && (
                          <tr className="piAdvanceRow">
                            <td colSpan={6} />
                            <td colSpan={2} className="piAdvanceLabel">{piSheet.advanceNote}</td>
                            <td className="piRightBold">{inrNum(totalInvoice)}</td>
                          </tr>
                        )}
                        <tr className="piTotalRow">
                          <td colSpan={2} className="piSectionCellHead">OUR BANKERS</td>
                          <td colSpan={3} className="piTotalLabel">TOTAL</td>
                          <td className="piRightCalc">{dutyAmount > 0 ? inrNum(dutyAmount) : "-"}</td>
                          <td colSpan={2} className="piTotalLabelSmall">NET PAYABLE (₹)</td>
                          <td className="piGrandTotal">{inrNum(totalInvoice)}</td>
                        </tr>
                        <tr className="piBankRow">
                          <td colSpan={2}>{piSheet.bankEntity}</td>
                          <td colSpan={7} rowSpan={5} className="piSignCell">
                            <div className="piSignBox">
                              <div className="piSignCompany">For {activeFirm.name.toUpperCase()}</div>
                              <div className="piSignLine">Authorised Signatory</div>
                            </div>
                          </td>
                        </tr>
                        <tr className="piBankRow"><td colSpan={2}>{piSheet.bankName}</td></tr>
                        <tr className="piBankRow"><td colSpan={2}>{piSheet.bankAcc}</td></tr>
                        <tr className="piBankRow"><td colSpan={2}>{piSheet.bankIfsc}</td></tr>
                        <tr className="piBankRow"><td colSpan={2}>{piSheet.bankBranch}</td></tr>
                        <tr>
                          <td colSpan={9} className="piWordsCell">
                            <span>TOTAL INVOICE VALUE :</span> {amountInWords(totalInvoice)} Only
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            );
            if (piTab === "Generated PIs") {
              const filteredGenerated = scopedGeneratedPis.filter((g) =>
                [g.buyerName, g.orderNo, g.orderId, g.firm, g.invoiceNo, g.itemDescription]
                  .join(" ")
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()),
              );
              const genPager = paginate(filteredGenerated, tblPage, pageSize);
              const exportGenerated = () => {
                const cols = ["Party", "Party PO", "Order no.", "Firm", "Invoice no.", "Invoice date", "Item", "Qty (MT)", "Rate", "Invoice Value", "Created"];
                const dataRows = filteredGenerated.map((g) => [
                  g.buyerName,
                  g.orderNo,
                  g.orderId || "—",
                  g.firm || "—",
                  g.invoiceNo,
                  fmtDash(g.invoiceDate),
                  g.itemDescription,
                  g.piQty,
                  money(g.rate),
                  money(g.totalInvoice),
                  fmt(g.createdAt),
                ]);
                const csv = [cols, ...dataRows]
                  .map((r) =>
                    r
                      .map((v) => '"' + String(v ?? "").replace(/^([=+@\-])/, "'$1").replaceAll('"', '""') + '"')
                      .join(","),
                  )
                  .join("\r\n");
                const a = document.createElement("a");
                a.href = URL.createObjectURL(new Blob(["\ufeff" + csv]));
                a.download = "Generated-PIs.csv";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              };
              return (
                <>
                  <section className="card table">
                    <div className="between bar">
                      <h3>
                        Generated Proforma Invoices <sup>{filteredGenerated.length}</sup>
                      </h3>
                      <div className="flex">
                        <label className="search">
                          <Search />
                          <input
                            placeholder="Search party, PO, DO or invoice no."
                            value={query}
                            onChange={(e) => {
                              search(e.target.value);
                              setTblPage(1);
                            }}
                          />
                        </label>
                        <button
                          className="outline"
                          onClick={exportGenerated}
                          title="Export CSV"
                        >
                          <Download />
                        </button>
                      </div>
                    </div>
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            {[
                              "Party / PO",
                              "Order no.",
                              "Firm",
                              "Invoice no.",
                              "Invoice date",
                              "Item",
                              "Qty (MT)",
                              "Invoice Value",
                              "Created",
                              "Proforma Invoice Attachment",
                            ].map((h) => (
                              <th key={h}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {genPager.items.map((g, i) => (
                            <tr key={g.savedId || genPager.start + i}>
                              <td>
                                <div className="flex">
                                  <i className={"c" + ((genPager.start + i) % 4)}>
                                    {(g.buyerName || "PI")
                                      .split(" ")
                                      .slice(0, 2)
                                      .map((w) => w[0])
                                      .join("")}
                                  </i>
                                  <div>
                                    <strong>{g.buyerName || "—"}</strong>
                                    <small>{g.orderNo || "—"}</small>
                                  </div>
                                </div>
                              </td>
                              <td>{g.doNo || g.orderId || "—"}</td>
                              <td>{g.firm || "—"}</td>
                              <td>{g.invoiceNo || "—"}</td>
                              <td>{fmtDash(g.invoiceDate)}</td>
                              <td>{Array.isArray(g.items) && g.items.length ? g.items.map((it) => it.itemDescription).filter(Boolean).join(", ") : (g.itemDescription || "—")}</td>
                              <td>{g.piQty || "—"}</td>
                              <td>{money(g.totalInvoice)}</td>
                              <td>{fmt(g.createdAt)}</td>
                              <td>
                                <div className="flex">
                                  <a
                                    href="#pi-attachment"
                                    onClick={(ev) => {
                                      ev.preventDefault();
                                      ev.stopPropagation();
                                      setPiSheet({ ...emptyPiSheet, ...g });
                                      setShowPiPreview(true);
                                    }}
                                  >
                                    View Proforma Invoice
                                  </a>
                                  {/^https?:\/\//i.test(String(g.driveUrl || g.piCopyUrl || "")) && (
                                    <a
                                      href={g.driveUrl || g.piCopyUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(ev) => ev.stopPropagation()}
                                    >
                                      Drive Copy
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!filteredGenerated.length && (
                        <p className="empty">
                          {scopedGeneratedPis.length
                            ? "No matching records"
                            : "No generated Proforma Invoices yet · Create and save a Proforma Invoice in the Generate Proforma Invoice tab."}
                        </p>
                      )}
                    </div>
                    <Pager
                      total={genPager.total}
                      cur={genPager.cur}
                      pagesCount={genPager.pagesCount}
                      size={pageSize}
                      onPage={setTblPage}
                      onSize={setPageSize}
                    />
                  </section>
                  {PiPreviewModal}
                </>
              );
            }
            return (
              <div className="piFormWrap">
                <div className="piSelectBanner remSelectBanner piOnlyBanner noPrint">
                  <label className="piSelectBannerLabel">
                    <span>Choose PO Number</span>
                    <select
                      aria-label="Party PO"
                      value={piSheet.poKey}
                      onChange={(e) => selectPartyPo(e.target.value)}
                    >
                      <option value="">-- Select PO Number --</option>
                      {piHistory.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.poLabel}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <section className="card piFormCard remFormCard noPrint">
                  <div className="piFormDocTitle remDocTitleRow remTopTitle">
                    <span>Proforma Invoice</span>
                  </div>

                  <div className="piFormBrandHead remBrandHead">
                    <div className="remBrandLeft">
                      <PassaryLogo className="piLogoSmall" />
                      <div className="piFormBrandName">{activeFirm.name}</div>
                    </div>
                    <div className="piFormBrandMeta remBrandMeta">
                      <div>{activeFirm.address}</div>
                      <div>Phone No: {activeFirm.phone} · Email: {activeFirm.email}</div>
                      <div>
                        GSTIN: {activeFirm.gstin}
                        {activeFirm.cin && activeFirm.cin !== "—" ? ` · CIN: ${activeFirm.cin}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="piFormGrid2">
                    <label className="piFormField">
                      <span>Proforma Invoice Number</span>
                      <input
                        placeholder="Invoice No."
                        value={effectiveInvoiceNo}
                        onChange={(e) => setField("invoiceNo", e.target.value)}
                      />
                    </label>
                    <label className="piFormField">
                      <span>Proforma Invoice Date</span>
                      <input
                        type="date"
                        value={toIsoDate(piSheet.invoiceDate)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPiSheet((prev) => ({
                            ...prev,
                            invoiceDate: val,
                            invoiceNo: prev.savedId
                              ? prev.invoiceNo
                              : nextPiNumber(prev.firm || "Purab", val, generatedPis),
                          }));
                        }}
                      />
                    </label>
                  </div>

                  <div className="piFormGrid3">
                    <label className="piFormField">
                      <span>Party Name</span>
                      <input
                        placeholder="Select Party PO or enter party name"
                        value={piSheet.buyerName}
                        onChange={(e) => setField("buyerName", e.target.value)}
                      />
                    </label>
                    <label className="piFormField">
                      <span>Party PO Number</span>
                      <input
                        placeholder="Party PO No."
                        value={piSheet.orderNo}
                        onChange={(e) => setField("orderNo", e.target.value)}
                      />
                    </label>
                    <label className="piFormField">
                      <span>Order Date</span>
                      <input
                        type="date"
                        value={toIsoDate(piSheet.orderDate)}
                        onChange={(e) => setField("orderDate", e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="piFormGrid3">
                    <label className="piFormField">
                      <span>Party Address</span>
                      <input
                        placeholder="Buyer address"
                        value={piSheet.buyerAddress}
                        onChange={(e) => setField("buyerAddress", e.target.value)}
                      />
                    </label>
                    <label className="piFormField">
                      <span>Buyer GSTIN</span>
                      <input
                        placeholder="Buyer GSTIN (optional)"
                        value={piSheet.buyerGstin}
                        onChange={(e) => setField("buyerGstin", e.target.value)}
                      />
                    </label>
                    <label className="piFormField">
                      <span>Order No. (DO)</span>
                      <input
                        placeholder="DO No."
                        value={piSheet.doNo || piSheet.orderId}
                        onChange={(e) => setField("doNo", e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="piFormGrid2">
                    <label className="piFormField">
                      <span>Payment Terms</span>
                      <input
                        placeholder="Payment terms"
                        value={piSheet.paymentTerms}
                        onChange={(e) => setField("paymentTerms", e.target.value)}
                      />
                    </label>
                    <label className="piFormField">
                      <span>Type Of Payment</span>
                      <input
                        placeholder="100% Payment / Part Payment"
                        value={piSheet.paymentType}
                        onChange={(e) => setField("paymentType", e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="piInfoCards3">
                    <div className="piInfoCard">
                      <div className="piInfoCardHead">Supplier &amp; Tax Details</div>
                      <div className="piInfoCardBody">
                        <div className="remKvRow">
                          <span>GSTIN</span>
                          <strong>{activeFirm.gstin}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>CIN</span>
                          <strong>{activeFirm.cin}</strong>
                        </div>
                        <div className="remKvRow">
                          <span>Email</span>
                          <strong>{activeFirm.email}</strong>
                        </div>
                      </div>
                    </div>
                    <div className="piInfoCard">
                      <div className="piInfoCardHead">Works / Billing Address</div>
                      <div className="piInfoCardBody">
                        {activeFirm.address}
                      </div>
                    </div>
                    <div className="piInfoCard">
                      <div className="piInfoCardHead">Our Bankers</div>
                      <div className="piInfoCardBody piBankInputs">
                        <input value={piSheet.bankEntity} onChange={(e) => setField("bankEntity", e.target.value)} />
                        <input value={piSheet.bankName} onChange={(e) => setField("bankName", e.target.value)} />
                        <input value={piSheet.bankAcc} onChange={(e) => setField("bankAcc", e.target.value)} />
                        <input value={piSheet.bankIfsc} onChange={(e) => setField("bankIfsc", e.target.value)} />
                        <input value={piSheet.bankBranch} onChange={(e) => setField("bankBranch", e.target.value)} />
                      </div>
                    </div>
                  </div>

                  <label className="piFormField">
                    <span>Advance / Part Payment Line Label</span>
                    <textarea
                      rows={2}
                      placeholder="e.g. 20% OF THE BASIC VALUE AS ADVANCE"
                      value={piSheet.advanceNote}
                      onChange={(e) => setField("advanceNote", e.target.value)}
                    />
                  </label>

                  <label className="piFormField">
                    <span>Proforma Invoice Notes / Description</span>
                    <textarea
                      rows={2}
                      placeholder="Describe goods / remarks"
                      value={piSheet.remarks}
                      onChange={(e) => setField("remarks", e.target.value)}
                    />
                  </label>

                  <div className="piItemsBox">
                    <table className="piFormItemsTable">
                      <thead>
                        <tr>
                          <th>S.NO</th>
                          <th>ITEM DESCRIPTION</th>
                          <th>UOM</th>
                          <th>QTY (MT)</th>
                          <th>RATE (₹)</th>
                          <th>ASSESSABLE VALUE</th>
                          <th>TYPE OF DUTY</th>
                          <th>RATE OF DUTY</th>
                          <th>GROSS VALUE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sheetRows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            <td>
                              <input
                                className="piCellInput piInputCenter"
                                value={row.slNo}
                                onChange={(e) => updatePiItem(rIdx, "slNo", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="piCellInput"
                                placeholder="Item description"
                                value={row.itemDescription}
                                onChange={(e) => updatePiItem(rIdx, "itemDescription", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="piCellInput piInputCenter"
                                value={row.uom}
                                onChange={(e) => updatePiItem(rIdx, "uom", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="piCellInput piInputCenter"
                                type="number"
                                step="0.01"
                                placeholder="0.00"
                                value={row.piQty}
                                onChange={(e) => updatePiItem(rIdx, "piQty", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="piCellInput piInputRight"
                                type="number"
                                step="0.01"
                                placeholder="0.00"
                                value={row.rate}
                                onChange={(e) => updatePiItem(rIdx, "rate", e.target.value)}
                              />
                            </td>
                            <td className="piRightCalc">{inrNum(row.rowAssess)}</td>
                            <td>
                              <input
                                className="piCellInput piInputCenter"
                                placeholder="GST"
                                value={row.dutyType}
                                onChange={(e) => updatePiItem(rIdx, "dutyType", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="piCellInput piInputCenter"
                                placeholder="18%"
                                value={row.dutyRate}
                                onChange={(e) => updatePiItem(rIdx, "dutyRate", e.target.value)}
                              />
                            </td>
                            <td className="piRightCalc">
                              <div className="between" style={{ gap: 6 }}>
                                <span>{inrNum(row.rowGross)}</span>
                                {sheetRows.length > 1 && (
                                  <button
                                    type="button"
                                    className="orderItemRemove"
                                    title="Remove item"
                                    onClick={() =>
                                      setPiSheet((prev) => ({
                                        ...prev,
                                        items: sheetRows.filter((_, i) => i !== rIdx),
                                      }))
                                    }
                                  >
                                    <X />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="piTermAddWrap" style={{ padding: "8px 12px 10px" }}>
                      <button
                        type="button"
                        className="outline"
                        onClick={() =>
                          setPiSheet((prev) => ({
                            ...prev,
                            items: [
                              ...rawItems,
                              {
                                slNo: String(rawItems.length + 1),
                                itemDescription: "",
                                uom: "MT",
                                piQty: "",
                                rate: "",
                                dutyType: "GST",
                                dutyRate: "18%",
                              },
                            ],
                          }))
                        }
                      >
                        <Plus /> Add Product Row
                      </button>
                    </div>

                    <div className="piSummaryWrap">
                      <div className="piWordsSummary">
                        <strong>Total Invoice Value (In Words):</strong>{" "}
                        {amountInWords(totalInvoice)} Only
                      </div>
                      <div className="piTotalsBox">
                        <div>
                          <span>Assessable Value:</span>
                          <strong>{inrNum(assessable)}</strong>
                        </div>
                        <div>
                          <span>GST / Duty Amount:</span>
                          <strong>{inrNum(dutyAmount)}</strong>
                        </div>
                        <div>
                          <span>Gross Value:</span>
                          <strong>{inrNum(grossValue)}</strong>
                        </div>
                        <div className="piGrandRow">
                          <span>Net Proforma Invoice Payable:</span>
                          <input
                            className="piNetInput"
                            type="number"
                            step="0.01"
                            placeholder={grossValue ? String(grossValue) : "0.00"}
                            value={piSheet.invoiceValue}
                            onChange={(e) => setField("invoiceValue", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="piTermsBox">
                    <div className="piTermsTitle">THE ABOVE</div>
                    {termList.map((termLine, idx) => (
                      <div className="piTermRow" key={idx}>
                        <span>{idx + 1}.</span>
                        <input
                          value={termLine}
                          onChange={(e) => {
                            const next = [...termList];
                            next[idx] = e.target.value;
                            setField("termsList", next);
                          }}
                        />
                        <button
                          type="button"
                          className="piTermDel"
                          title="Remove term"
                          onClick={() =>
                            setField(
                              "termsList",
                              termList.filter((_, j) => j !== idx),
                            )
                          }
                        >
                          <X />
                        </button>
                      </div>
                    ))}
                    <div className="piTermAddWrap">
                      <button
                        type="button"
                        className="outline"
                        onClick={() => setField("termsList", [...termList, ""])}
                      >
                        <Plus /> Add Term
                      </button>
                    </div>
                  </div>
                </section>

                <div className="piBottomBar noPrint">
                  <button
                    className="outline"
                    type="button"
                    onClick={() =>
                      setPiSheet({
                        ...emptyPiSheet,
                        firm: activeFirm.key,
                        bankEntity: activeFirm.name.toUpperCase(),
                        invoiceNo: nextPiNumber(activeFirm.key, today(), generatedPis),
                      })
                    }
                  >
                    Reset
                  </button>
                  <button
                    className="outline"
                    type="button"
                    onClick={() => setShowPiPreview(true)}
                  >
                    <Printer /> Preview
                  </button>
                  <button
                    className="piSaveBtn"
                    type="button"
                    onClick={() => saveGeneratedPi(false)}
                  >
                    Save Proforma Invoice
                  </button>
                </div>

                {PiPreviewModal}
              </div>
            );
          })() : page === 1 ? (() => {
            const poGroups = groupOrdersByPo(rows);
            const activeGroups = poGroups.filter((g) => g.active);
            const historyGroups = poGroups.filter((g) => !g.active);
            const uniqueFirms = [...new Set(rows.map((r) => r.firm).filter(Boolean))];
            const uniqueManagers = [...new Set(rows.map((r) => r.manager).filter(Boolean))];
            const uniqueProducts = [...new Set(rows.map((r) => r.product).filter(Boolean))];
            const tabGroups = orderTab === "Active" ? activeGroups : historyGroups;
            const filteredGroups = tabGroups.filter((g) => {
              const q = query.trim().toLowerCase();
              const matchesQ =
                !q ||
                [
                  g.po,
                  g.doNo,
                  g.party,
                  g.firm,
                  g.manager,
                  ...g.items.flatMap((it) => [it.id, it.doNo, it.product]),
                ]
                  .join(" ")
                  .toLowerCase()
                  .includes(q);
              const matchesFirm = firmFilter === "All" || g.firm === firmFilter;
              const matchesStatus = filter === "All" || g.status === filter;
              const matchesMgr =
                mgrFilter === "All" || g.items.some((it) => it.manager === mgrFilter);
              const matchesProd =
                prodFilter === "All" || g.items.some((it) => it.product === prodFilter);
              const matchesFrom = !poFrom || (g.date && g.date >= poFrom);
              const matchesTo = !poTo || (g.date && g.date <= poTo);
              return (
                matchesQ &&
                matchesFirm &&
                matchesStatus &&
                matchesMgr &&
                matchesProd &&
                matchesFrom &&
                matchesTo
              );
            });
            const orderPager = paginate(filteredGroups, tblPage, pageSize);
            const exportOrdersCsv = () => {
              const cols = [
                "PO Date", "Party PO", "DO No.", "Party Name", "Product",
                "Transporter Type", "Qty", "Dispatched", "Pending Qty", "Rate",
                "Pending PO", "Retention Payment", "Retention %", "Manager", "Status", "Firm",
              ];
              const csvRows = filteredGroups.flatMap((g) =>
                g.items.map((it) => [
                  fmtSlash(it.date),
                  it.po,
                  it.doNo || it.id,
                  it.party,
                  it.product,
                  it.transporterType || "—",
                  `${ it.qty } ${ it.unit || "MT" } `,
                  it.delivered,
                  +(it.qty - it.delivered).toFixed(3),
                  it.rate,
                  it.paymentToBeTaken || (it.bal > 0 ? "Yes" : "No"),
                  it.retentionPayment || (it.retention > 0 ? "Yes" : "No"),
                  it.retention ? it.retention + "%" : "—",
                  it.manager || "—",
                  status(it),
                  (FIRMS[it.firm]?.key || it.firm || "—").toUpperCase(),
                ]),
              );
              const csv = [cols, ...csvRows]
                .map((r) =>
                  r
                    .map((v) => '"' + String(v ?? "").replace(/^([=+@\-])/, "'$1").replaceAll('"', '""') + '"')
                    .join(","),
                )
                .join("\r\n");
              const a = document.createElement("a");
              a.href = URL.createObjectURL(new Blob(["\ufeff" + csv]));
              a.download = "Order-List.csv";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            };
            const hasActiveFilter =
              query || firmFilter !== "All" || filter !== "All" || mgrFilter !== "All" || prodFilter !== "All" || poFrom || poTo;
            return (
              <>
                <section className="card orderFilterCard">
                  <div className="between orderFilterTop">
                    <label className="search orderSearchWide">
                      <Search />
                      <input
                        name="orderQuery"
                        placeholder="Search by PO Number, Party Name or Firm..."
                        value={query}
                        onChange={(e) => {
                          search(e.target.value);
                          setTblPage(1);
                        }}
                      />
                    </label>
                    <div className="flex">
                      <button
                        type="button"
                        className="outline"
                        onClick={exportOrdersCsv}
                        title="Export CSV"
                      >
                        <Download />
                      </button>
                      <button
                        type="button"
                        className="outline"
                        onClick={() => sync()}
                        title="Refresh"
                      >
                        <RotateCcw />
                      </button>
                    </div>
                  </div>
                  <div className="flex wrap orderFilterRow">
                    <select
                      aria-label="Filter by firm"
                      value={firmFilter}
                      onChange={(e) => {
                        setFirmFilter(e.target.value);
                        setTblPage(1);
                      }}
                    >
                      <option value="All">All Firms</option>
                      {uniqueFirms.map((fm) => (
                        <option key={fm} value={fm}>
                          {fm}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by status"
                      value={filter}
                      onChange={(e) => {
                        choose(e.target.value);
                        setTblPage(1);
                      }}
                    >
                      <option value="All">All Status</option>
                      {["Pending", "Overdue", "Collected"].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by manager"
                      value={mgrFilter}
                      onChange={(e) => {
                        setMgrFilter(e.target.value);
                        setTblPage(1);
                      }}
                    >
                      <option value="All">All Managers</option>
                      {uniqueManagers.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by product"
                      value={prodFilter}
                      onChange={(e) => {
                        setProdFilter(e.target.value);
                        setTblPage(1);
                      }}
                    >
                      <option value="All">All Products</option>
                      {uniqueProducts.map((pr) => (
                        <option key={pr} value={pr}>
                          {pr}
                        </option>
                      ))}
                    </select>
                    <div className="flex poDateRange">
                      <span>PO Date:</span>
                      <input
                        type="date"
                        aria-label="PO Date from"
                        value={poFrom}
                        onChange={(e) => {
                          setPoFrom(e.target.value);
                          setTblPage(1);
                        }}
                      />
                      <span>to</span>
                      <input
                        type="date"
                        aria-label="PO Date to"
                        value={poTo}
                        onChange={(e) => {
                          setPoTo(e.target.value);
                          setTblPage(1);
                        }}
                      />
                    </div>
                    {hasActiveFilter && (
                      <button
                        type="button"
                        className="outline"
                        onClick={() => {
                          search("");
                          setFirmFilter("All");
                          choose("All");
                          setMgrFilter("All");
                          setProdFilter("All");
                          setPoFrom("");
                          setPoTo("");
                          setTblPage(1);
                        }}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </section>

                <section className="card table">
                  <div className="between bar">
                    <div className="flex">
                      <h3>Order List</h3>
                      <div className="orderSegTabs" role="group" aria-label="Order list status tabs">
                        {[
                          ["Active", activeGroups.length],
                          ["History", historyGroups.length],
                        ].map(([tabName, cnt]) => (
                          <button
                            key={tabName}
                            type="button"
                            aria-pressed={orderTab === tabName}
                            onClick={() => {
                              setOrderTab(tabName);
                              setTblPage(1);
                            }}
                          >
                            {tabName} ({cnt})
                          </button>
                        ))}
                      </div>
                    </div>
                    <small>{filteredGroups.length} orders</small>
                  </div>

                  <div className="scroll">
                    <table className="orderListTbl">
                      <thead>
                        <tr>
                          <th></th>
                          <th>PO Date</th>
                          <th>Party PO / DO No.</th>
                          <th>Party Name</th>
                          <th>Product</th>
                          <th>Transporter Type</th>
                          <th>Qty</th>
                          <th>Dispatched</th>
                          <th>Pending Qty</th>
                          <th>Rate</th>
                          <th>Pending PO</th>
                          <th>Retention Payment</th>
                          <th>Retention %</th>
                          <th>Manager</th>
                          <th>Status</th>
                          <th>Firm</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orderPager.items.map((g) => {
                          const isExp = !!expandedPos[g.key];
                          const unit = g.items[0]?.unit || "MT";
                          return (
                            <React.Fragment key={g.key}>
                              <tr
                                className={"orderParentRow" + (g.items.length === 1 && g.pendingQty > 0 ? "" : "")}
                                onClick={() =>
                                  setDetailModal({ groupKey: g.key, itemId: g.items[0]?.id })
                                }
                              >
                                <td
                                  className="expandCell"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    setExpandedPos((prev) => ({
                                      ...prev,
                                      [g.key]: !prev[g.key],
                                    }));
                                  }}
                                >
                                  <button
                                    type="button"
                                    className="expandBtn"
                                    aria-label={isExp ? "Collapse items" : "Expand items"}
                                  >
                                    {isExp ? <ChevronDown /> : <ChevronRight />}
                                  </button>
                                </td>
                                <td>{fmtSlash(g.date)}</td>
                                <td>
                                  <span className="poLink">{g.po}</span>
                                  <span className="itemCountPill">
                                    {g.items.length} {g.items.length === 1 ? "item" : "items"}
                                  </span>
                                </td>
                                <td>{g.party}</td>
                                <td>
                                  {g.items.length > 1
                                    ? `${ g.items.length } products`
                                    : g.items[0]?.product || "—"}
                                </td>
                                <td>{g.transporterType || "—"}</td>
                                <td>
                                  <strong>{g.qty.toLocaleString("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</strong>
                                </td>
                                <td>
                                  {g.delivered.toLocaleString("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                </td>
                                <td>
                                  <strong className="pendingQtyText">
                                    {g.pendingQty.toLocaleString("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                  </strong>
                                </td>
                                <td>
                                  {g.items.length === 1
                                    ? money(g.items[0].rate).replace(".00", "")
                                    : "—"}
                                </td>
                                <td>{g.paymentToBeTaken || "Yes"}</td>
                                <td>{g.retentionPayment || "No"}</td>
                                <td>{g.retention ? g.retention + "%" : "—"}</td>
                                <td>{g.manager || "—"}</td>
                                <td>{tag(g.status)}</td>
                                <td>{(FIRMS[g.firm]?.key || g.firm || "—").toUpperCase()}</td>
                              </tr>
                              {isExp &&
                                g.items.map((it) => {
                                  const pend = +Math.max(0, it.qty - it.delivered).toFixed(3);
                                  return (
                                    <tr
                                      key={it.id}
                                      className="orderChildRow"
                                      onClick={() =>
                                        setDetailModal({ groupKey: g.key, itemId: it.id })
                                      }
                                    >
                                      <td></td>
                                      <td>{fmtSlash(it.date)}</td>
                                      <td>
                                        <em>{it.doNo || it.id}</em>
                                      </td>
                                      <td>{it.party}</td>
                                      <td>{it.product}</td>
                                      <td>{it.transporterType || "—"}</td>
                                      <td>
                                        {it.qty} <small>{it.unit || unit}</small>
                                      </td>
                                      <td>{it.delivered}</td>
                                      <td className="pendingQtyText">{pend}</td>
                                      <td>{money(it.rate).replace(".00", "")}</td>
                                      <td>{it.paymentToBeTaken || (it.bal > 0 ? "Yes" : "No")}</td>
                                      <td>{it.retentionPayment || (it.retention > 0 ? "Yes" : "No")}</td>
                                      <td>{it.retention ? it.retention + "%" : "—"}</td>
                                      <td>{it.manager || "—"}</td>
                                      <td>{tag(status(it))}</td>
                                      <td>{(FIRMS[it.firm]?.key || it.firm || "—").toUpperCase()}</td>
                                    </tr>
                                  );
                                })}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                    {!filteredGroups.length && (
                      <p className="empty">No matching orders</p>
                    )}
                  </div>
                  <Pager
                    total={orderPager.total}
                    cur={orderPager.cur}
                    pagesCount={orderPager.pagesCount}
                    size={pageSize}
                    onPage={setTblPage}
                    onSize={setPageSize}
                  />
                </section>
              </>
            );
          })() : page === 4 ? (() => {
            const billGroups = groupReceiptsByBill(scopedReceipts).map((b) => ({
              ...b,
              collectionStatus: collectionStatusForPo(b.po, rows),
            }));
            const uniqueMrFirms = [...new Set(billGroups.map((b) => b.firmName).filter(Boolean))];
            const filteredBills = billGroups.filter((b) => {
              const q = query.trim().toLowerCase();
              const matchesQ =
                !q ||
                [
                  b.billNo,
                  b.doNo,
                  b.po,
                  b.party,
                  b.firmName,
                  b.grnNo,
                  b.transporterName,
                  ...b.items.flatMap((it) => [it.product, it.dSrNo, it.lgstSrNo, it.truckNo]),
                ]
                  .join(" ")
                  .toLowerCase()
                  .includes(q);
              const matchesFirm = firmFilter === "All" || b.firmName === firmFilter;
              const matchesStatus = filter === "All" || b.collectionStatus === filter;
              return matchesQ && matchesFirm && matchesStatus;
            });
            const mrPager = paginate(filteredBills, tblPage, pageSize);
            const exportMrCsv = () => {
              const cols = [
                "Bill No.", "DO No.", "PO No.", "Status", "D-Sr No.", "LGST-Sr No.",
                "Received Date", "GRN No.", "Bill Date", "Firm Name", "Party",
                "Product", "Transporter Name", "Transporter Rate", "Bilty",
                "Dispatch Qty", "Receipt Qty", "Bill Amount", "Days Taken", "Truck",
              ];
              const csvRows = filteredBills.flatMap((b) =>
                b.items.map((it) => [
                  b.billNo,
                  it.doNo || b.doNo,
                  it.po || b.po,
                  collectionStatusForPo(it.po || b.po, rows),
                  it.dSrNo || "—",
                  it.lgstSrNo || "—",
                  fmtSlash(it.receivedDate || b.receivedDate),
                  it.grnNo || b.grnNo,
                  it.billDate ? fmtSlash(it.billDate) : "—",
                  it.firmName || b.firmName,
                  it.party || b.party,
                  it.product || "—",
                  it.transporterName || b.transporterName,
                  it.transporterRate || b.transporterRate,
                  it.bilty || b.bilty,
                  it.dispatchQty,
                  it.receiptQty,
                  it.billAmount,
                  it.daysTaken || b.daysTaken,
                  it.truckNo || "—",
                ]),
              );
              const csv = [cols, ...csvRows]
                .map((r) =>
                  r
                    .map((v) => '"' + String(v ?? "").replace(/^([=+@\-])/, "'$1").replaceAll('"', '""') + '"')
                    .join(","),
                )
                .join("\r\n");
              const a = document.createElement("a");
              a.href = URL.createObjectURL(new Blob(["\ufeff" + csv]));
              a.download = "Material-Receipt-Delivery.csv";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            };
            const hasMrFilter = query || firmFilter !== "All" || filter !== "All";
            return (
              <>
                <section className="card orderFilterCard">
                  <div className="between orderFilterTop">
                    <label className="search orderSearchWide">
                      <Search />
                      <input
                        name="mrQuery"
                        placeholder="Search Bill No, DO, PO, Party, Product, D-Sr, LGST, GRN..."
                        value={query}
                        onChange={(e) => {
                          search(e.target.value);
                          setTblPage(1);
                        }}
                      />
                    </label>
                    <div className="flex">
                      <button
                        type="button"
                        className="outline"
                        onClick={exportMrCsv}
                        title="Export CSV"
                      >
                        <Download />
                      </button>
                      <button
                        type="button"
                        className="outline"
                        onClick={() => sync()}
                        title="Refresh"
                      >
                        <RotateCcw />
                      </button>
                    </div>
                  </div>
                  <div className="flex wrap orderFilterRow">
                    <select
                      aria-label="Filter by firm"
                      value={firmFilter}
                      onChange={(e) => {
                        setFirmFilter(e.target.value);
                        setTblPage(1);
                      }}
                    >
                      <option value="All">All Firms</option>
                      {uniqueMrFirms.map((fm) => (
                        <option key={fm} value={fm}>
                          {fm}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by collection status"
                      value={filter}
                      onChange={(e) => {
                        choose(e.target.value);
                        setTblPage(1);
                      }}
                    >
                      <option value="All">All Collection Status</option>
                      {["Collection Done", "Partial Collection", "Pending Collection", "Overdue", "Pending"].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    {hasMrFilter && (
                      <button
                        type="button"
                        className="outline"
                        onClick={() => {
                          search("");
                          setFirmFilter("All");
                          choose("All");
                          setTblPage(1);
                        }}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </section>

                <section className="card table">
                  <div className="between bar">
                    <h3>
                      Material Receipt <sup>{filteredBills.length}</sup>
                    </h3>
                    <small>Status matched by PO No. with Collections</small>
                  </div>
                  <div className="scroll">
                    <table className="mrTbl">
                      <thead>
                        <tr>
                          <th></th>
                          <th>Bill No.</th>
                          <th>DO No.</th>
                          <th>PO No.</th>
                          <th>Status</th>
                          <th>D-Sr No.</th>
                          <th>LGST-Sr No.</th>
                          <th>Received Date</th>
                          <th>GRN No.</th>
                          <th>Arrival Proof</th>
                          <th>Bill Date</th>
                          <th>Firm Name</th>
                          <th>Party</th>
                          <th>Transporter Name</th>
                          <th>Transporter Rate</th>
                          <th>Bilty</th>
                          <th>Dispatch Qty</th>
                          <th>Receipt Qty</th>
                          <th>Bill Amount</th>
                          <th>Days Taken</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mrPager.items.map((b) => {
                          const isExp = !!expandedBills[b.key];
                          return (
                            <React.Fragment key={b.key}>
                              <tr className="orderParentRow">
                                <td
                                  className="expandCell"
                                  onClick={() =>
                                    setExpandedBills((prev) => ({
                                      ...prev,
                                      [b.key]: !prev[b.key],
                                    }))
                                  }
                                >
                                  <button
                                    type="button"
                                    className="expandBtn"
                                    aria-label={isExp ? "Collapse receipt" : "Expand receipt"}
                                  >
                                    {isExp ? <ChevronDown /> : <ChevronRight />}
                                  </button>
                                </td>
                                <td>
                                  <strong>{b.billNo}</strong>
                                  <div className="mrSubCell">
                                    {b.items.length} {b.items.length === 1 ? "product" : "products"}
                                  </div>
                                </td>
                                <td>{b.doNo}</td>
                                <td>{b.po}</td>
                                <td>{tag(b.collectionStatus)}</td>
                                <td>{b.dSrList.join(", ") || "—"}</td>
                                <td>{b.lgstList.join(", ") || "—"}</td>
                                <td>{fmtSlash(b.receivedDate)}</td>
                                <td>{b.grnNo}</td>
                                <td>
                                  {b.arrivalProof ? (
                                    <a
                                      href={b.arrivalProof}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mrProofBtn"
                                    >
                                      <Eye size={13} /> View
                                    </a>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td>{b.billDate ? fmtSlash(b.billDate) : "—"}</td>
                                <td>{b.firmName}</td>
                                <td>{b.party}</td>
                                <td>{b.transporterName}</td>
                                <td>{b.transporterRate}</td>
                                <td>{b.bilty}</td>
                                <td>{b.dispatchQty}</td>
                                <td className="mrQtyHi">{b.receiptQty}</td>
                                <td>
                                  {b.billAmount ? (
                                    <>
                                      <strong>{inrNum(b.billAmount).replace(".00", "")}</strong>
                                      <div className="mrAmtSub">Qty × Rate</div>
                                    </>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td>{b.daysTaken}</td>
                              </tr>
                              {isExp &&
                                b.items.map((it) => (
                                  <tr key={it.id} className="orderChildRow">
                                    <td></td>
                                    <td>{it.product || "—"}</td>
                                    <td>{it.doNo || b.doNo}</td>
                                    <td>{it.po || b.po}</td>
                                    <td>{tag(collectionStatusForPo(it.po || b.po, rows))}</td>
                                    <td>{it.dSrNo || "—"}</td>
                                    <td>{it.lgstSrNo || "—"}</td>
                                    <td colSpan={13}>
                                      <span className="mrChildDetails">
                                        <span>Qty <strong>{it.dispatchQty}</strong></span>
                                        <span>Receipt Qty <strong>{it.receiptQty}</strong></span>
                                        <span>Truck <strong>{it.truckNo || "—"}</strong></span>
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                    {!filteredBills.length && (
                      <p className="empty">No matching material receipts</p>
                    )}
                  </div>
                  <Pager
                    total={mrPager.total}
                    cur={mrPager.cur}
                    pagesCount={mrPager.pagesCount}
                    size={pageSize}
                    onPage={setTblPage}
                    onSize={setPageSize}
                  />
                </section>
              </>
            );
          })() : (() => {
            const queueGroups = inQueue ? groupQueueByPo(list, rows) : [];
            const mainPager = paginate(inQueue ? queueGroups : list, tblPage, pageSize);
            return (
              <section className="card table">
                <div className="between bar">
                  <h3>
                    {page === 10
                      ? "Partly Payment Reminder"
                      : workflow
                        ? view + " · " + pages[page]
                        : [
                        inQueue
                          ? view === "History"
                            ? "Completed tasks"
                            : "Pending tasks"
                          : "Order tracker",
                        "All orders",
                        "Pending tasks",
                        "Collection queue",
                        "All deliveries",
                        "Outstanding orders",
                        "All activity",
                        "",
                        "",
                        "",
                        "",
                        "Proforma Invoices · Partly Proforma Invoice History",
                      ][page]}{" "}
                    <sup>{inQueue ? queueGroups.length : list.length}</sup>
                  </h3>
                  <div className="flex">
                    <label className="search">
                      <Search />
                      <input
                        name="query"
                        placeholder={
                          inQueue
                            ? "Party, PO, DO or stage"
                            : "Search party, PO or DO"
                        }
                        value={query}
                        onChange={(e) => {
                          search(e.target.value);
                          setTblPage(1);
                        }}
                      />
                    </label>
                    <select
                      name="filter"
                      aria-label={
                        inQueue ? "Filter by stage" : "Filter by status"
                      }
                      value={filter}
                      onChange={(e) => {
                        choose(e.target.value);
                        setTblPage(1);
                      }}
                    >
                      {(inQueue
                        ? [
                          "All",
                          ...new Set([
                            ...((page === 5 && actionable) || page === 10 ? ["Overdue"] : []),
                            ...(page === 10
                              ? [...(queues.Pending || []), ...(queues.History || [])]
                              : queues[view]
                            ).map(({ t }) => t.name),
                          ]),
                        ]
                        : page === 4
                          ? ["All", "Pending", "Partial", "Completed"]
                          : ["All", "Pending", "Overdue", "Collected"]
                      ).map((f) => (
                        <option key={f} value={f}>
                          {f === "All"
                            ? inQueue
                              ? "All stages"
                              : "All statuses"
                            : displayDocText(f)}
                        </option>
                      ))}
                    </select>
                    <button
                      className="outline"
                      onClick={download}
                      title="Export CSV"
                    >
                      <Download />
                    </button>
                  </div>
                </div>
                <div className="scroll">
                  <table className={inQueue && showRowCol ? "queueTable" : ""}>
                    <thead>
                      <tr>
                        {inQueue && <th></th>}
                        {headers.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                        {showRowCol && <th>
                          {actionable || page === 2 ? "Action" : inQueue ? "Details" : ""}
                        </th>}
                      </tr>
                    </thead>
                    <tbody>
                      {inQueue
                        ? mainPager.items.map((g) =>
                            renderQueueGroupRow(g, showRowCol, (grp, isExp) => {
                              const { x, t } = grp.rep;
                              if (page === 8) {
                                return actionable ? (
                                  <button
                                    className="primary updateStage"
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      open(x, "Payment type", { ...t, fromQueue: true, poGroup: grp });
                                    }}
                                  >
                                    Update Payment Type <ChevronRight />
                                  </button>
                                ) : (
                                  <button
                                    className="outline"
                                    onClick={() =>
                                      setExpandedQueuePos((prev) => ({ ...prev, [grp.key]: !prev[grp.key] }))
                                    }
                                  >
                                    {isExp ? "Hide" : "View"}
                                  </button>
                                );
                              }
                              if (page === 2) {
                                return (
                                  <div className="flex" style={{ gap: 6, justifyContent: "center" }}>
                                    {actionable && piWorkflow(x, t).canUpdate && (
                                      <button
                                        className="primary updateStage"
                                        onClick={(ev) => {
                                          ev.stopPropagation();
                                          queueButton(x, { ...t, poGroup: grp });
                                        }}
                                      >
                                        Make Advance Proforma Invoice <ChevronRight />
                                      </button>
                                    )}
                                  </div>
                                );
                              }
                              if (actionable) {
                                return (
                                  <button
                                    className="primary updateStage"
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      queueButton(x, { ...t, poGroup: grp });
                                    }}
                                  >
                                    {page === 9 ? "Make Proforma Invoice" : page === 10 ? "Make Payment Reminder" : "Update"} <ChevronRight />
                                  </button>
                                );
                              }
                              return (
                                <button
                                  className="outline"
                                  onClick={() =>
                                    setExpandedQueuePos((prev) => ({ ...prev, [grp.key]: !prev[grp.key] }))
                                  }
                                >
                                  {isExp ? "Hide" : "View"}
                                </button>
                              );
                            }),
                          )
                        : mainPager.items.map(({ x, t, e }, i) => (
                        <tr key={i}>
                          {cells({ x, t, e }).map((v, j) => {
                            const docEntry = page === 1 ? null : findDoc(x, t);
                            const displayParty = docEntry?.partyName || x.party;
                            const displayPo = docEntry?.partyPo || x.po;
                            return (
                              <td key={j}>
                                {j === 0 ? (
                                  <div className="flex">
                                    <i className={"c" + (rows.indexOf(x) % 4)}>
                                      {displayParty
                                        .split(" ")
                                        .slice(0, 2)
                                        .map((w) => w[0])
                                        .join("")}
                                    </i>
                                    <div>
                                      <strong>{displayParty}</strong>
                                      <small>{displayPo}</small>
                                    </div>
                                  </div>
                                ) : headers[j] === "Status" || headers[j] === "Material Receipt" ? (
                                  tag(v)
                                ) : (headers[j] === "Copy Of Proforma Invoice" || headers[j] === "Copy Of Payment Reminder" || headers[j] === "Attachment") ? (() => {
                                  const att = headers[j] === "Attachment" ? x : docEntry;
                                  if (!att?.link) return v;
                                  return /^https?:/.test(att.link) ? (
                                    <a
                                      href={att.link}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={(ev) => ev.stopPropagation()}
                                    >
                                      View
                                    </a>
                                  ) : /^data:/.test(att.link) ? (
                                    <a
                                      href={att.link}
                                      download={
                                        att.fileName ||
                                        (att.id || "file") + "-attachment"
                                      }
                                      onClick={(ev) => ev.stopPropagation()}
                                    >
                                      Download
                                    </a>
                                  ) : (
                                    v
                                  );
                                })() : (
                                  v
                                )}
                              </td>
                            );
                          })}
                          {showRowCol && <td>
                            <ChevronRight />
                          </td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!list.length && (
                    <p className="empty">
                      {inQueue && !queues[view].length
                        ? view === "Pending"
                          ? "No pending tasks"
                          : "No completed tasks yet"
                        : "No matching records"}
                    </p>
                  )}
                </div>
                <Pager
                  total={mainPager.total}
                  cur={mainPager.cur}
                  pagesCount={mainPager.pagesCount}
                  size={pageSize}
                  onPage={setTblPage}
                  onSize={setPageSize}
                />
              </section>
            );
          })()}
        </article>
      </main>
      {(action || (o && doc)) && (
        <div
          className="overlay"
          onMouseDown={(e) => e.target === e.currentTarget && open(null)}
        >
          <section className="dialog card" role="dialog">
            <div className="between">
              <h2>{(page === 2 || page === 8) && isDocForm ? "Make Advance Proforma Invoice" : action === "Payment type" ? page === 8 ? "Type Of Payment" : "Type of Payment" : displayDocText(action) || o.party}</h2>
              <button aria-label="Close" onClick={() => open(null)}>
                <X />
              </button>
            </div>
            {o && (
              <small>
                {task?.poGroup ? task.poGroup.doNo : (o.doNo || o.id)} · {o.firm ? o.firm + " · " : ""}{o.party} · {o.po} · {displayDocText(terms[o.term])}
              </small>
            )}
            {task?.poGroup && (
              <div className="poModalSummary">
                <div className="poModalSummaryTop">
                  <div>
                    <small>Party PO</small>
                    <strong>{task.poGroup.po} ({task.poGroup.poOrders.length} {task.poGroup.poOrders.length === 1 ? "item" : "items"})</strong>
                  </div>
                  <div>
                    <small>PO Order Value</small>
                    <strong>{money(task.poGroup.poOrderValue)}</strong>
                  </div>
                  <div>
                    <small>Collected</small>
                    <strong>{money(task.poGroup.poCollected)}</strong>
                  </div>
                  <div>
                    <small>PO Balance</small>
                    <strong>{money(task.poGroup.poBalance)}</strong>
                  </div>
                </div>
                {task.poGroup.poOrders.length > 0 && (
                  <div className="poModalProducts">
                    {task.poGroup.poOrders.map((it) => (
                      <div key={it.id} className="poModalProdRow">
                        <span>{it.doNo || it.id} · <strong>{it.product}</strong> ({it.qty} {it.unit || "MT"} × {money(it.rate)})</span>
                        <strong>{money(it.total)}{it.paid > 0 && it.bal !== it.total ? " · Bal " + money(it.bal) : ""}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {task?.fromQueue && action !== "Payment type" && (
              <p className="stageInfo">
                {(page === 2 || page === 8) && isDocForm ? "Make Advance Proforma Invoice" : displayDocText(task.name)} {task.poGroup ? task.poGroup.po : task.ref} ·{" "}
                {action === "Delivery"
                  ? +(o.qty - o.delivered).toFixed(3) + " MT remaining"
                  : money(task.poGroup ? task.poGroup.stageAmount : (task.amount > 0 ? Math.min(task.amount, o.bal) : o.bal)) + " due"}
              </p>
            )}
            {action ? (
              <form key={action + ref} onSubmit={submit}>
                {action !== "Payment type" && !isCollectionForm && field(
                  "date",
                  creating ? "Order date" : "Entry date",
                  "date",
                  today(),
                  { max: today(), min: part?.date || o?.date },
                )}
                {creating ? (() => {
                  const poExisting = orderPo.trim()
                    ? rows.filter(
                      (r) => r.po.trim().toLowerCase() === orderPo.trim().toLowerCase(),
                    )
                    : [];
                  const newQtySum = orderItems.reduce((s, it) => s + (+it.qty || 0), 0);
                  const newValSum = orderItems.reduce(
                    (s, it) => s + round((+it.qty || 0) * (+it.rate || 0) * 1.18),
                    0,
                  );
                  return (
                    <>
                      <label>
                        Firm
                        <select
                          name="firm"
                          required
                          value={singleAllowedFirm || orderFirm}
                          onChange={(e) => setOrderFirm(e.target.value)}
                          disabled={!!singleAllowedFirm}
                        >
                          {allowedFirmList.map((fObj) => (
                            <option key={fObj.key} value={fObj.key}>
                              {fObj.key} ({fObj.prefix})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Party PO number
                        <input
                          name="po"
                          type="text"
                          list="party-po-list"
                          required
                          value={orderPo}
                          onChange={(e) => onOrderPoChange(e.target.value)}
                          placeholder="e.g. 5000017196"
                        />
                        <datalist id="party-po-list">
                          {[...new Set(data.map((r) => r.po))].map((po) => (
                            <option key={po} value={po} />
                          ))}
                        </datalist>
                      </label>
                      <label>
                        DO / Order number
                        <input
                          name="doNo"
                          type="text"
                          required
                          value={orderDo}
                          onChange={(e) => setOrderDo(e.target.value)}
                          placeholder="e.g. DO-831"
                        />
                      </label>
                      <label>
                        Party name
                        <input
                          name="party"
                          type="text"
                          required
                          value={orderParty}
                          onChange={(e) => setOrderParty(e.target.value)}
                        />
                      </label>
                      <label>
                        Payment terms
                        <select
                          name="term"
                          value={term}
                          onChange={(e) => change(+e.target.value)}
                        >
                          {terms.map((v, i) => (
                            <option key={i} value={i}>
                              {displayDocText(v)}
                            </option>
                          ))}
                        </select>
                      </label>
                      {!term &&
                        field("advance", "Advance %", "number", 20, {
                          min: 0.01,
                          max: 99.99,
                        })}
                      {field("retention", "Retention %", "number", 0, {
                        max: 100,
                      })}
                      <label>
                        Attachment (optional)
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.csv,image/*,application/pdf,text/csv"
                          onChange={(e) => onDocFileChange(e)}
                        />
                        <small>
                          {docFile
                            ? docFile.name
                            : "JPG, PNG, PDF or CSV (max 5 MB)"}
                        </small>
                      </label>
                      <div className="orderItemsBox">
                        <div className="between">
                          <span className="orderItemsLabel">
                            Products (This PO)
                          </span>
                          <button
                            type="button"
                            className="outline"
                            onClick={() =>
                              setOrderItems([
                                ...orderItems,
                                { doNo: orderDo, product: "", qty: "", rate: "" },
                              ])
                            }
                          >
                            <Plus /> Add Product
                          </button>
                        </div>
                        <div className="orderItemsWrap">
                          <table className="orderItemsTbl">
                            <thead>
                              <tr>
                                <th>DO No.</th>
                                <th>Product</th>
                                <th>Qty (MT)</th>
                                <th>Rate (₹)</th>
                                <th>Value (incl. GST)</th>
                                <th></th>
                              </tr>
                            </thead>
                            <tbody>
                              {poExisting.map((ex) => (
                                <tr key={ex.id} className="orderItemSaved">
                                  <td>{ex.doNo || ex.id}</td>
                                  <td>{ex.product}</td>
                                  <td>{ex.qty} MT</td>
                                  <td>{money(ex.rate)}</td>
                                  <td>{money(ex.total)}</td>
                                  <td><small>Saved</small></td>
                                </tr>
                              ))}
                              {orderItems.map((it, idx) => (
                                <tr key={idx}>
                                  <td>
                                    <input
                                      type="text"
                                      placeholder={orderDo || "DO-831"}
                                      value={it.doNo}
                                      onChange={(e) =>
                                        setOrderItems(
                                          orderItems.map((row, rIdx) =>
                                            rIdx === idx
                                              ? { ...row, doNo: e.target.value }
                                              : row,
                                          ),
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      type="text"
                                      required
                                      placeholder="Product name"
                                      value={it.product}
                                      onChange={(e) =>
                                        setOrderItems(
                                          orderItems.map((row, rIdx) =>
                                            rIdx === idx
                                              ? { ...row, product: e.target.value }
                                              : row,
                                          ),
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      type="number"
                                      required
                                      min={0.001}
                                      step={0.001}
                                      placeholder="Qty"
                                      value={it.qty}
                                      onChange={(e) =>
                                        setOrderItems(
                                          orderItems.map((row, rIdx) =>
                                            rIdx === idx
                                              ? { ...row, qty: e.target.value }
                                              : row,
                                          ),
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      type="number"
                                      required
                                      min={0.01}
                                      step="any"
                                      placeholder="Rate"
                                      value={it.rate}
                                      onChange={(e) =>
                                        setOrderItems(
                                          orderItems.map((row, rIdx) =>
                                            rIdx === idx
                                              ? { ...row, rate: e.target.value }
                                              : row,
                                          ),
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    {money(round((+it.qty || 0) * (+it.rate || 0) * 1.18))}
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="orderItemRemove"
                                      disabled={orderItems.length <= 1}
                                      title="Remove product"
                                      onClick={() =>
                                        setOrderItems(
                                          orderItems.filter((_, rIdx) => rIdx !== idx),
                                        )
                                      }
                                    >
                                      <X />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="between orderItemsFoot">
                          <span>
                            {orderItems.length} new {orderItems.length === 1 ? "product" : "products"} · {+newQtySum.toFixed(3)} MT
                          </span>
                          <strong>New total: {money(newValSum)}</strong>
                        </div>
                      </div>
                    </>
                  );
                })() : action === "Payment type" ? (() => {
                  const grp = task?.poGroup;
                  const poItems = grp?.poOrders?.length ? grp.poOrders : [o];
                  const maxPoQty = +(poItems.filter((r) => r.bal > 0).reduce((s, r) => s + Number(r.qty || 0), 0) || grp?.poTotalQty || o.qty).toFixed(3);
                  const payTypeGstPct = payTypeGst === "Yes" ? Number(payTypeGstRate || 18) : 0;
                  const allocPreview = allocatePoPayType(poItems, Number(payTypeQty || 0), payTypeGstPct);
                  return (
                  <>
                    {field("partyPo", "Party Po No", "text", grp?.po || o.po, { readOnly: !!grp })}
                    <label>
                      Type
                      <select name="type" required>
                        <option value="PI">Proforma Invoice</option>
                        <option value="PR">Payment Reminder</option>
                      </select>
                    </label>
                    <label>
                      Qty
                      <input
                        name="qty"
                        type="number"
                        required
                        min={0.001}
                        step={0.001}
                        max={maxPoQty}
                        value={payTypeQty}
                        onChange={(e) => setPayTypeQty(e.target.value)}
                      />
                    </label>
                    <label>
                      GST
                      <select
                        value={payTypeGst}
                        onChange={(e) => setPayTypeGst(e.target.value)}
                      >
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                      </select>
                    </label>
                    {payTypeGst === "Yes" && (
                      <label>
                        GST %
                        <select
                          value={payTypeGstRate}
                          onChange={(e) => setPayTypeGstRate(e.target.value)}
                        >
                          {["5", "10", "12", "18", "28"].map((r) => (
                            <option key={r} value={r}>
                              {r}%
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label>
                      {payTypeGst === "Yes"
                        ? "PO Total Amount (incl. " + (payTypeGstRate || "18") + "% GST)"
                        : "PO Basic Amount (excl. GST)"}
                      <input
                        type="text"
                        readOnly
                        value={money(allocPreview.totalAmount)}
                      />
                    </label>
                  </>
                  );
                })() : action === "Delivery" ? (
                  field(
                    "qty",
                    "Delivered now (MT)",
                    "number",
                    +(o.qty - o.delivered).toFixed(3),
                    {
                      min: 0.001,
                      step: 0.001,
                      max: +(o.qty - o.delivered).toFixed(3),
                    },
                  )
                ) : isDocForm ? (() => {
                  const maxDocBal = task?.poGroup ? task.poGroup.poBalance : o.bal;
                  const docBase = task?.poGroup
                    ? Math.min(task.poGroup.stageAmount || maxDocBal, maxDocBal)
                    : Math.min(task?.amount || o.bal, o.bal);
                  return (
                  <>
                    {field("uniqueNo", "Unique No.", "text", task?.poGroup ? task.poGroup.doNo : (o.doNo || o.id))}
                    <label>
                      Party Po No
                      <input
                        name="partyPo"
                        type="text"
                        list="party-po-list"
                        required
                        value={partyPo}
                        onChange={(e) => onPartyPoChange(e.target.value)}
                      />
                      <datalist id="party-po-list">
                        {[...new Set(data.map((r) => r.po))].map((po) => (
                          <option key={po} value={po} />
                        ))}
                      </datalist>
                    </label>
                    <label>
                      Party Name
                      <input
                        name="partyName"
                        type="text"
                        required
                        value={partyName}
                        onChange={(e) => setPartyName(e.target.value)}
                      />
                    </label>
                    <label>
                      Type Of Payment
                      <select
                        name="paymentType"
                        value={docPayType}
                        onChange={(e) => {
                          const pt = e.target.value;
                          setDocPayType(pt);
                          if (pt === "100% Payment") {
                            setDocPct("");
                            setDocAmount(docBase > 0 ? String(docBase) : "");
                          } else {
                            const pctVal = Number(docPct) > 0 && Number(docPct) <= 100
                              ? Number(docPct)
                              : docBase > 0 && Number(docAmount) > 0
                                ? Math.min(100, round((Number(docAmount) / docBase) * 100))
                                : 100;
                            setDocPct(pctVal > 0 ? String(pctVal) : "");
                            if (docBase > 0 && pctVal > 0)
                              setDocAmount(String(round((docBase * pctVal) / 100)));
                          }
                        }}
                      >
                        <option value="100% Payment">100% Payment</option>
                        <option value="Part Payment">Part Payment</option>
                      </select>
                    </label>
                    {field("qty", "QTY", "number", task?.poGroup ? task.poGroup.stageQty : (part?.qty || o.qty), {
                      min: 0.001,
                      step: 0.001,
                      max: task?.poGroup ? task.poGroup.poTotalQty : o.qty,
                    })}
                    {docPayType === "Part Payment" && (
                      <label>
                        Percentage (%)
                        <input
                          type="number"
                          min={0.01}
                          max={100}
                          step="any"
                          placeholder="e.g. 50"
                          value={docPct}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setDocPct(raw);
                            const pNum = Number(raw);
                            if (docBase > 0 && pNum > 0)
                              setDocAmount(String(round((docBase * pNum) / 100)));
                            else if (raw === "") setDocAmount("");
                          }}
                        />
                      </label>
                    )}
                    <label>
                      Amount
                      <input
                        name="amount"
                        type="number"
                        required
                        min={0.01}
                        step="any"
                        max={maxDocBal}
                        value={docAmount}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setDocAmount(raw);
                          if (docPayType === "Part Payment" && docBase > 0) {
                            const aNum = Number(raw);
                            setDocPct(aNum > 0 ? String(round((aNum / docBase) * 100)) : "");
                          }
                        }}
                      />
                    </label>
                    {field(
                      "lastDate",
                      "Last Date Of Collection Of Payment",
                      "date",
                      task?.due || "",
                      { min: o.date },
                    )}
                    {action !== "Partly PI" && (
                      <label>
                        {action === "Partly PR" ? "Copy Of Payment Reminder (Optional)" : "Copy Of Proforma Invoice (Optional)"}
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.csv,image/*,application/pdf,text/csv"
                          onChange={onDocFileChange}
                        />
                        <small>
                          {docFile
                            ? docFile.name
                            : "JPG, image, PDF or CSV (max 5 MB)"}
                        </small>
                      </label>
                    )}
                  </>
                  );
                })() : isCollectionForm ? (() => {
                  const maxColBal = task?.poGroup ? task.poGroup.poBalance : o.bal;
                  const dueWithGst = task?.poGroup
                    ? Math.min(task.poGroup.stageAmount || maxColBal, maxColBal)
                    : Math.min(task?.amount || o.bal, o.bal);
                  const dueWithoutGst = round(dueWithGst / 1.18);
                  const calcGstBase = (gType, gRate) =>
                    gType === "No"
                      ? dueWithoutGst
                      : Number(gRate) === 18
                        ? dueWithGst
                        : round(dueWithoutGst * (1 + (Number(gRate) || 18) / 100));
                  const gstBase = calcGstBase(colGst, colGstRate);
                  return (
                  <>
                    <input type="hidden" name="ref" value={ref} />
                    <label>
                      Order No.
                      <input type="text" value={task?.poGroup ? task.poGroup.doNo : (o.doNo || o.id)} readOnly />
                    </label>
                    <label>
                      Party Po No
                      <input name="partyPo" type="text" value={task?.poGroup ? task.poGroup.po : o.po} readOnly />
                    </label>
                    {field(
                      "date",
                      "Actual Payment Received Date",
                      "date",
                      today(),
                      { max: today(), min: part?.date || o?.date },
                    )}
                    <label>
                      Payment Mode
                      <select
                        name="mode"
                        required
                        value={payMode}
                        onChange={(e) => setPayMode(e.target.value)}
                      >
                        {["RTGS", "NEFT", "Cheque", "UPI", "Cash"].map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Type Of Payment
                      <select
                        name="paymentType"
                        required
                        value={colPayType}
                        onChange={(e) => {
                          const pt = e.target.value;
                          setColPayType(pt);
                          if (pt === "100% Payment") {
                            setColPct("");
                            setColAmount(gstBase > 0 ? String(gstBase) : "");
                          } else {
                            const pctVal = Number(colPct) > 0 && Number(colPct) <= 100
                              ? Number(colPct)
                              : gstBase > 0 && Number(colAmount) > 0
                                ? Math.min(100, round((Number(colAmount) / gstBase) * 100))
                                : 100;
                            setColPct(pctVal > 0 ? String(pctVal) : "");
                            if (gstBase > 0 && pctVal > 0)
                              setColAmount(String(round((gstBase * pctVal) / 100)));
                          }
                        }}
                      >
                        <option value="100% Payment">100% Payment</option>
                        <option value="Part Payment">Part Payment</option>
                      </select>
                    </label>
                    <label>
                      GST
                      <select
                        name="gstType"
                        required
                        value={colGst}
                        onChange={(e) => {
                          const gVal = e.target.value;
                          setColGst(gVal);
                          const nextBase = calcGstBase(gVal, colGstRate);
                          const pctNum = colPayType === "Part Payment" && Number(colPct) > 0 ? Number(colPct) : 100;
                          setColAmount(
                            nextBase > 0
                              ? String(colPayType === "Part Payment" ? round((nextBase * pctNum) / 100) : nextBase)
                              : "",
                          );
                        }}
                      >
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                      </select>
                    </label>
                    {colGst === "Yes" && (
                      <label>
                        GST %
                        <select
                          required
                          value={colGstRate}
                          onChange={(e) => {
                            const rVal = e.target.value;
                            setColGstRate(rVal);
                            const nextBase = calcGstBase("Yes", rVal);
                            const pctNum = colPayType === "Part Payment" && Number(colPct) > 0 ? Number(colPct) : 100;
                            setColAmount(
                              nextBase > 0
                                ? String(colPayType === "Part Payment" ? round((nextBase * pctNum) / 100) : nextBase)
                                : "",
                            );
                          }}
                        >
                          {["5", "10", "12", "18", "28"].map((r) => (
                            <option key={r} value={r}>
                              {r}%
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {colPayType === "Part Payment" && (
                      <label>
                        Percentage (%)
                        <input
                          type="number"
                          min={0.01}
                          max={100}
                          step="any"
                          placeholder="e.g. 50"
                          value={colPct}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setColPct(raw);
                            const pNum = Number(raw);
                            if (gstBase > 0 && pNum > 0)
                              setColAmount(String(round((gstBase * pNum) / 100)));
                            else if (raw === "") setColAmount("");
                          }}
                        />
                      </label>
                    )}
                    <label>
                      Received Amount
                      <input
                        name="amount"
                        type="number"
                        required
                        min={0}
                        step="any"
                        max={maxColBal}
                        value={colAmount}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setColAmount(raw);
                          if (colPayType === "Part Payment" && gstBase > 0) {
                            const aNum = Number(raw);
                            setColPct(aNum > 0 ? String(round((aNum / gstBase) * 100)) : "");
                          }
                        }}
                      />
                    </label>
                    {field("tds", "TDS Amount", "number", 0, { min: 0 })}
                    {field("transport", "Transportation Charge", "number", 0, { min: 0 })}
                    <label>
                      File (Attachment)
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.csv,image/*,application/pdf,text/csv"
                        onChange={(e) => onDocFileChange(e)}
                      />
                      <small>
                        {docFile
                          ? docFile.name
                          : "Optional attachment (JPG, PNG, PDF or CSV, max 5 MB)"}
                      </small>
                    </label>
                  </>
                  );
                })() : (
                  <>
                    {action === "Payment type" && (
                      <>
                        <label>
                          Type
                          <select name="type">
                            <option value="PI">Proforma Invoice</option>
                            <option value="PR">Payment Reminder</option>
                          </select>
                        </label>
                        {field("qty", "Quantity (MT)", "number", o.qty, {
                          min: 0.001,
                          step: 0.001,
                          max: o.qty,
                        })}
                      </>
                    )}
                    {payment && (
                      <label>
                        Against
                        {task?.fromQueue && ref ? (
                          <>
                            <input type="hidden" name="ref" value={ref} />
                            <strong>{ref}</strong>
                          </>
                        ) : (
                          <select name="ref" defaultValue={ref}>
                            <option value="">Direct / final collection</option>
                            {available.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.id} · {money(d.left)}
                              </option>
                            ))}
                          </select>
                        )}
                      </label>
                    )}
                    {field(
                      "amount",
                      payment ? "Received amount (₹)" : "Amount incl. GST (₹)",
                      "number",
                      payment
                        ? ""
                        : action === "Payment type" && o.term === 1
                          ? o.total
                          : Math.min(task?.amount || o.bal, o.bal),
                      {
                        min: payment ? 0 : 0.01,
                        max:
                          action === "Payment type" && o.term === 1
                            ? o.total
                            : o.bal,
                      },
                    )}
                    {payment && (
                      <>
                        {field("tds", "TDS (₹)", "number", 0)}
                        <label>
                          Mode
                          <select name="mode">
                            {["RTGS", "NEFT", "Cheque", "UPI", "Cash"].map(
                              (m) => (
                                <option key={m}>{m}</option>
                              ),
                            )}
                          </select>
                        </label>
                        {field(
                          "utr",
                          "UTR / Cheque no. (optional)",
                          "text",
                          "",
                          { required: false },
                        )}
                      </>
                    )}
                    {action !== "Payment type" &&
                      !isDocForm &&
                      field("link", "Document link (optional)", "url", "", {
                        required: false,
                      })}
                  </>
                )}
                <div className="flex">
                  <button
                    type="button"
                    className="outline"
                    onClick={() => open(null)}
                  >
                    Cancel
                  </button>
                  <button className="primary" disabled={readingFile}>
                    {readingFile ? (
                      <>
                        <span className="btnSpinner" aria-hidden="true" /> Reading file…
                      </>
                    ) : creating ? (
                      "Create order"
                    ) : action === "Payment type" ? (
                      "Submit"
                    ) : (
                      "Save entry"
                    )}
                  </button>
                </div>
              </form>
            ) : doc ? (
              <>
                <div id="print">
                  <h2>
                    Passary Proforma Invoice System ·{" "}
                    {doc.id
                      ? doc.type === "PR"
                        ? "Payment Reminder"
                        : "Proforma invoice"
                      : "Payment reminder"}
                  </h2>
                  <p>
                    {o.party} · {o.po} · {o.id}
                  </p>
                  <p>
                    {doc.id || "Statement"} · {fmt(doc.date || today())}
                  </p>
                  <p>
                    {o.product} · Order {o.qty} MT × {money(o.rate)} + 18% GST
                  </p>
                  <p>
                    Order value {money(o.total)} · Received incl. TDS{" "}
                    {money(o.paid)}
                  </p>
                  <h2>
                    {doc.id ? "Document amount" : "Outstanding"}{" "}
                    {money(doc.amount ?? o.bal)}
                  </h2>
                  <small>Passary Proforma Invoice System · For reference</small>
                </div>
                <div className="flex">
                  <button className="outline" onClick={() => show(null)}>
                    Back
                  </button>
                  <button className="primary" onClick={() => window.print()}>
                    <Printer />
                    Print / PDF
                  </button>
                </div>
              </>
            ) : null}
          </section>
        </div>
      )}
      {detailModal && (() => {
        const poGroups = groupOrdersByPo(rows);
        const grp = poGroups.find((g) => g.key === detailModal.groupKey);
        if (!grp) return null;
        const activeItem =
          grp.items.find((it) => it.id === detailModal.itemId) || grp.items[0];
        const poCopyLink = activeItem.link || grp.link || "";
        const poCopyName = activeItem.fileName || grp.fileName || "po-copy";
        return (
          <div
            className="overlay"
            onMouseDown={(e) => e.target === e.currentTarget && setDetailModal(null)}
          >
            <section className="dialog card orderDetailDlg" role="dialog" aria-label="Order Details">
              <div className="between orderDetailHead">
                <div>
                  <h2>Order Details</h2>
                  <small>
                    DO: {activeItem.doNo || activeItem.id} · PO: {grp.po}
                  </small>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setDetailModal(null)}
                >
                  <X />
                </button>
              </div>

              <div className="detailSec">
                <div className="detailSecTitle">BASIC INFORMATION</div>
                <div className="detailGrid3">
                  <div>
                    <small>DO Number</small>
                    <strong>{activeItem.doNo || activeItem.id}</strong>
                  </div>
                  <div>
                    <small>Party PO Number</small>
                    <strong>{grp.po}</strong>
                  </div>
                  <div>
                    <small>Firm Name</small>
                    <strong>{(FIRMS[activeItem.firm]?.key || activeItem.firm || "—").toUpperCase()}</strong>
                  </div>
                  <div>
                    <small>Party Name</small>
                    <strong>{activeItem.party || "—"}</strong>
                  </div>
                  <div style={{ gridColumn: "span 2" }}>
                    <small>GST Number</small>
                    <strong>{activeItem.gstin || "—"}</strong>
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <small>Address</small>
                    <strong>{activeItem.address || "—"}</strong>
                  </div>
                </div>
              </div>

              <div className="detailSec">
                <div className="detailSecTitle">CONTACT &amp; ORDER DETAILS</div>
                <div className="detailGrid3">
                  <div>
                    <small>Contact Person</small>
                    <strong>{activeItem.contactPerson || "—"}</strong>
                  </div>
                  <div>
                    <small>WhatsApp No.</small>
                    <strong>{activeItem.whatsapp || "—"}</strong>
                  </div>
                  <div>
                    <small>Order Received From</small>
                    <strong>{activeItem.receivedFrom || "—"}</strong>
                  </div>
                  <div>
                    <small>Type of Proforma Invoice</small>
                    <strong>{displayDocText(terms[activeItem.term]) || "—"}</strong>
                  </div>
                  <div>
                    <small>Customer Category</small>
                    <strong>{activeItem.customerCategory || "—"}</strong>
                  </div>
                  <div>
                    <small>Marketing Manager</small>
                    <strong>{activeItem.manager || "—"}</strong>
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <small>Type of Application</small>
                    <strong>{activeItem.applicationType || "—"}</strong>
                  </div>
                </div>
              </div>

              <div className="detailSec">
                <div className="detailSecTitle">PRODUCTS (THIS PO)</div>
                <div className="orderItemsWrap">
                  <table className="orderItemsTbl detailProductsTbl">
                    <thead>
                      <tr>
                        <th>DO No.</th>
                        <th>Product</th>
                        <th>Qty</th>
                        <th>Rate</th>
                        <th>Alumina %</th>
                        <th>Iron %</th>
                        <th>Advance %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grp.items.map((it) => (
                        <tr
                          key={it.id}
                          className={it.id === activeItem.id ? "orderItemSaved" : ""}
                          onClick={() =>
                            setDetailModal({ groupKey: grp.key, itemId: it.id })
                          }
                        >
                          <td>{it.doNo || it.id}</td>
                          <td>{it.product}</td>
                          <td>
                            {it.qty} {it.unit || "MT"}
                          </td>
                          <td>{money(it.rate).replace(".00", "")}</td>
                          <td>{it.alumina || "0%"}</td>
                          <td>{it.iron || "0%"}</td>
                          <td>{(it.advance || 0) + "%"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="detailSec">
                <div className="detailSecTitle">LOGISTICS &amp; PACKAGING</div>
                <div className="detailGrid3">
                  <div>
                    <small>Transporter Type</small>
                    <strong>{activeItem.transporterType || "—"}</strong>
                  </div>
                  <div>
                    <small>Type of Packaging</small>
                    <strong>{activeItem.packagingType || "—"}</strong>
                  </div>
                  <div>
                    <small>Lead Time (Reach Factory)</small>
                    <strong>{activeItem.leadTimeFactory || "—"}</strong>
                  </div>
                  <div>
                    <small>TC Required</small>
                    <strong>{activeItem.tcRequired || "—"}</strong>
                  </div>
                  <div style={{ gridColumn: "span 2" }}>
                    <small>PO Copy</small>
                    <div className="flex poCopyActions">
                      {poCopyLink ? (
                        /^data:/.test(poCopyLink) ? (
                          <a
                            href={poCopyLink}
                            download={poCopyName}
                            className="viewPoLink"
                          >
                            <Eye size={14} /> View PO
                          </a>
                        ) : (
                          <a
                            href={poCopyLink}
                            target="_blank"
                            rel="noreferrer"
                            className="viewPoLink"
                          >
                            <Eye size={14} /> View PO
                          </a>
                        )
                      ) : (
                        <span className="mutedText">No PO uploaded</span>
                      )}
                      <input
                        ref={replacePoRef}
                        type="file"
                        style={{ display: "none" }}
                        accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.csv,image/*,application/pdf,text/csv"
                        onChange={(ev) => onReplacePoChange(ev, activeItem, grp.po)}
                      />
                      <button
                        type="button"
                        className="replacePoBtn"
                        onClick={() => replacePoRef.current?.click()}
                      >
                        <RotateCcw size={13} /> {poCopyLink ? "Replace PO" : "Upload PO"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="detailSec">
                <div className="detailSecTitle">PAYMENT &amp; TERMS</div>
                <div className="detailGrid3">
                  <div>
                    <small>Payment to Be Taken</small>
                    <strong>
                      {activeItem.paymentToBeTaken || (activeItem.bal > 0 ? "Yes" : "No")}
                    </strong>
                  </div>
                  <div>
                    <small>Retention Payment</small>
                    <strong>
                      {activeItem.retentionPayment || (activeItem.retention > 0 ? "Yes" : "No")}
                    </strong>
                  </div>
                  <div>
                    <small>Lead Time (Final Payment)</small>
                    <strong>{activeItem.leadTimePayment || "—"}</strong>
                  </div>
                  <div>
                    <small>Free Replacement (FOC)</small>
                    <strong>{activeItem.foc || "No"}</strong>
                  </div>
                  <div>
                    <small>Proforma Invoice Due Date</small>
                    <strong>
                      {activeItem.piDueDate ? fmtSlash(activeItem.piDueDate) : "—"}
                    </strong>
                  </div>
                  <div>
                    <small>Reference No.</small>
                    <strong>{activeItem.refNo || "0"}</strong>
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <small>Specific Concern</small>
                    <strong>{activeItem.specificConcern || "—"}</strong>
                  </div>
                </div>
              </div>

              <div className="detailSec">
                <div className="detailSecTitle">STATUS</div>
                <div className="flex">
                  {tag(status(activeItem))}
                  <small>Order Date: {fmtSlash(activeItem.date)}</small>
                </div>
              </div>

              <div className="detailFoot">
                <button
                  type="button"
                  className="outline"
                  onClick={() => setDetailModal(null)}
                >
                  Close
                </button>
              </div>
            </section>
          </div>
        );
      })()}
      {userModal && (
        <div
          className="overlay noPrint"
          role="dialog"
          aria-modal="true"
          aria-label={userModal.mode === "edit" ? "Edit User ID" : "Create User ID"}
          onMouseDown={(e) => e.target === e.currentTarget && setUserModal(null)}
        >
          <section className="dialog card userAccessDlg">
            <div className="between">
              <h2>{userModal.mode === "edit" ? "Edit User Access" : "Create New User ID"}</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setUserModal(null)}
              >
                <X />
              </button>
            </div>
            <small>
              Configure Login ID, password, allowed Firm units, and allowed Pages for this user
            </small>
            <form className="userAccessForm" onSubmit={saveUserModal}>
              <label>
                Full Name
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={userModal.form.name}
                  onChange={(e) =>
                    setUserModal({
                      ...userModal,
                      error: "",
                      form: { ...userModal.form, name: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Login ID / Email
                <input
                  name="userId"
                  type="text"
                  required
                  placeholder="e.g. ramesh@pasmin.com"
                  value={userModal.form.userId}
                  onChange={(e) =>
                    setUserModal({
                      ...userModal,
                      error: "",
                      form: { ...userModal.form, userId: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="text"
                  required
                  placeholder="Set login password"
                  value={userModal.form.password}
                  onChange={(e) =>
                    setUserModal({
                      ...userModal,
                      error: "",
                      form: { ...userModal.form, password: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Role
                <select
                  name="role"
                  value={userModal.form.role}
                  onChange={(e) =>
                    setUserModal({
                      ...userModal,
                      form: { ...userModal.form, role: e.target.value },
                    })
                  }
                >
                  <option value="User">User</option>
                  <option value="Manager">Manager</option>
                  <option value="Admin">Admin</option>
                </select>
              </label>
              {userModal.form.id !== "USR-1" && (
                <label>
                  Account Status
                  <select
                    name="status"
                    value={userModal.form.status}
                    onChange={(e) =>
                      setUserModal({
                        ...userModal,
                        form: { ...userModal.form, status: e.target.value },
                      })
                    }
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>
              )}

              <div className="accessSection">
                <div className="between accessSecHead">
                  <span>Firm Access ({userModal.form.firms.length} selected)</span>
                  <button
                    type="button"
                    className="accessToggleAllBtn"
                    onClick={() => {
                      const allF = ACCESS_FIRMS.map((f) => f.key);
                      const isAll = userModal.form.firms.length === allF.length;
                      setUserModal({
                        ...userModal,
                        error: "",
                        form: { ...userModal.form, firms: isAll ? [] : allF },
                      });
                    }}
                  >
                    {userModal.form.firms.length === ACCESS_FIRMS.length ? "Clear All" : "Select All Firms"}
                  </button>
                </div>
                <div className="accessCheckGrid">
                  {ACCESS_FIRMS.map((fObj) => {
                    const checked = userModal.form.firms.includes(fObj.key);
                    return (
                      <label key={fObj.key} className={"accessCheckPill" + (checked ? " isChecked" : "")}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const nextF = checked
                              ? userModal.form.firms.filter((k) => k !== fObj.key)
                              : [...userModal.form.firms, fObj.key];
                            setUserModal({
                              ...userModal,
                              error: "",
                              form: { ...userModal.form, firms: nextF },
                            });
                          }}
                        />
                        <span>{fObj.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="accessSection">
                <div className="between accessSecHead">
                  <span>Page Access ({userModal.form.pages.length} selected)</span>
                  <button
                    type="button"
                    className="accessToggleAllBtn"
                    onClick={() => {
                      const allP = ACCESS_PAGES.map((pg) => pg.id);
                      const isAll = userModal.form.pages.length === allP.length;
                      setUserModal({
                        ...userModal,
                        error: "",
                        form: { ...userModal.form, pages: isAll ? [] : allP },
                      });
                    }}
                  >
                    {userModal.form.pages.length === ACCESS_PAGES.length ? "Clear All" : "Select All Pages"}
                  </button>
                </div>
                <div className="accessCheckGrid">
                  {ACCESS_PAGES.map((pg) => {
                    const checked = userModal.form.pages.includes(pg.id);
                    const locked = userModal.form.id === "USR-1" && pg.id === 12;
                    return (
                      <label key={pg.id} className={"accessCheckPill" + (checked ? " isChecked" : "")}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() => {
                            if (locked) return;
                            const nextP = checked
                              ? userModal.form.pages.filter((pid) => pid !== pg.id)
                              : [...userModal.form.pages, pg.id];
                            setUserModal({
                              ...userModal,
                              error: "",
                              form: { ...userModal.form, pages: nextP },
                            });
                          }}
                        />
                        <span>{pg.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {userModal.error && (
                <div className="loginErr" style={{ gridColumn: "1 / -1" }} role="alert">
                  {userModal.error}
                </div>
              )}

              <div className="flex">
                <button
                  type="button"
                  className="outline"
                  onClick={() => setUserModal(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary saveUserAccessBtn">
                  {userModal.mode === "edit" ? "Save Permissions" : "Create User ID"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {passModal && (
        <div
          className="overlay noPrint"
          role="dialog"
          aria-modal="true"
          aria-label="Change Password"
          onMouseDown={(e) => e.target === e.currentTarget && setPassModal(null)}
        >
          <section className="dialog card passDlg">
            <div className="between">
              <h2>Change Password</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPassModal(null)}
              >
                <X />
              </button>
            </div>
            <small>
              {passModal.name} · {passModal.userId} (only password can be changed)
            </small>
            <form className="userPassForm" onSubmit={savePasswordModal}>
              <label>
                New Password
                <div className="loginInputWrap">
                  <Lock size={15} />
                  <input
                    name="newPass"
                    type={passModal.showPass ? "text" : "password"}
                    required
                    placeholder="Enter new password"
                    value={passModal.newPass}
                    onChange={(e) =>
                      setPassModal({
                        ...passModal,
                        error: "",
                        newPass: e.target.value,
                      })
                    }
                  />
                  <button
                    type="button"
                    className="loginEyeBtn"
                    aria-label={passModal.showPass ? "Hide password" : "Show password"}
                    onClick={() =>
                      setPassModal({ ...passModal, showPass: !passModal.showPass })
                    }
                  >
                    {passModal.showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>
              <label>
                Confirm New Password
                <div className="loginInputWrap">
                  <Lock size={15} />
                  <input
                    name="confirmPass"
                    type={passModal.showPass ? "text" : "password"}
                    required
                    placeholder="Re-enter new password"
                    value={passModal.confirmPass}
                    onChange={(e) =>
                      setPassModal({
                        ...passModal,
                        error: "",
                        confirmPass: e.target.value,
                      })
                    }
                  />
                </div>
              </label>
              {passModal.error && (
                <div className="loginErr" role="alert">
                  {passModal.error}
                </div>
              )}
              <div className="flex">
                <button
                  type="button"
                  className="outline"
                  onClick={() => setPassModal(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary savePassBtn">
                  Update Password
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {savedModal && (
        <div
          className="overlay savedOverlay noPrint"
          role="dialog"
          aria-modal="true"
          aria-label={savedModal.title}
          onMouseDown={(e) => e.target === e.currentTarget && setSavedModal(null)}
        >
          <section className="dialog card savedPopup">
            <div className="savedIconRing">
              <CheckCircle2 />
            </div>
            <h3>{savedModal.title}</h3>
            <p className="savedMsg">{savedModal.message}</p>
            {Array.isArray(savedModal.details) && savedModal.details.length > 0 && (
              <div className="savedDetails">
                {savedModal.details.map(([k, v]) => (
                  <div key={k} className="savedDetailRow">
                    <span>{k}</span>
                    {/^https?:\/\//i.test(String(v || "")) ? (
                      <a href={v} target="_blank" rel="noopener noreferrer">
                        Open Drive File
                      </a>
                    ) : (
                      <strong>{v || "—"}</strong>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="savedActions">
              {savedModal.actionLabel && (
                <button
                  type="button"
                  className="outline"
                  onClick={savedModal.onAction}
                >
                  {savedModal.actionLabel}
                </button>
              )}
              <button
                type="button"
                className="primary"
                onClick={() => setSavedModal(null)}
              >
                OK
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
