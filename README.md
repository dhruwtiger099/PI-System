<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F172A,50:1E3A5F,100:2563EB&height=170&section=header&text=PI%20Management%20System&fontSize=34&fontColor=FFFFFF&fontAlignY=38&animation=fadeIn" width="100%" alt="PI Management System header" />

<img src="https://readme-typing-svg.demolab.com?font=Segoe+UI&weight=500&size=18&duration=2800&pause=900&color=1E3A5F&center=true&vCenter=true&width=650&lines=Purchase+%26+Proforma+Invoice+Management;Google+Sheets+%2B+Apps+Script+Integration;Orders+%7C+Collections+%7C+Delivery+Tracking" alt="Project tagline animation" />

<br/>

[![React](https://img.shields.io/badge/React-19-1E3A5F?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Google Apps Script](https://img.shields.io/badge/Google-Apps%20Script-2563EB?style=flat-square&logo=googleappsscript&logoColor=white)](https://developers.google.com/apps-script)
[![Google Sheets](https://img.shields.io/badge/Google-Sheets-0F766E?style=flat-square&logo=googlesheets&logoColor=white)](https://www.google.com/sheets/about/)
[![Node.js](https://img.shields.io/badge/Node.js-24-334155?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/Status-Private%20Project-64748B?style=flat-square)](#)

</div>

---

## ✦ Project Navigation

<div align="center">

[Overview](#pi-management-system-pi-system) ·
[Features](#features) ·
[Workflow](#workflow) ·
[Tech Stack](#technology-stack) ·
[Setup](#run-locally) ·
[Deployment](#deployment-options) ·
[Security](#security--access) ·
[Author](#author)

</div>

---

# PI Management System (PI System)

A React-based Purchase/Proforma Invoice workflow application integrated with Google Sheets and Google Apps Script. The project supports order tracking, payment-term routing, Proforma Invoice (PI) and Payment Reminder (PR) workflows, collections, delivery tracking, user access management, and operational reporting.

> **Important:** The repository contains both an offline/local preview and Google Sheets-connected deployment options. The local preview uses browser storage and sample data; it is not a live accounting database.

## Features

<div align="center">

<table>
<tr>
<td align="center" width="33%">
<strong>📦 Order Lifecycle</strong><br/>
<sub>Order → PI / PR → Collection → Delivery</sub>
</td>
<td align="center" width="33%">
<strong>📊 Data & Reporting</strong><br/>
<sub>Google Sheets-backed operational views</sub>
</td>
<td align="center" width="33%">
<strong>🔐 Access Control</strong><br/>
<sub>User IDs, firm and page permissions</sub>
</td>
</tr>
</table>

</div>


<div align="center">

| 📦 Order Management | 🧾 PI / PR Workflow | 💳 Collections | 🚚 Delivery Tracking |
|:---:|:---:|:---:|:---:|
| Order lifecycle | Partial PI & reminders | Receipts & outstanding | Partial & final delivery |

</div>


- **Dashboard:** Collection overview, outstanding-by-payment-terms view, and operational timing information.
- **Orders:** Create and manage purchase orders, including party, firm, quantity, rate, GST, and payment terms.
- **Type Of Payment:** Route orders into the relevant PI or PR process.
- **Proforma Invoice (PI):** Manage partial PI workflow and generate Proforma Invoice documents.
- **Payment Reminder (PR):** Manage partial payment-reminder workflow.
- **Collections:** Track receipts, outstanding balances, and collection progress.
- **Delivery:** Track partial and completed deliveries.
- **Payment reminders:** View payment follow-up work.
- **User Access:** Administer user IDs and assign firm/page access.
- **Firm-based access:** The application model includes the Purab, Madhya, and RKL firm groups.
- **Reporting:** Planned vs Actual reporting and workflow timing views.
- **Attachments:** Supports attachment links and Google Drive upload configuration in the connected setup.

## Workflow

The main operational flow is:

1. Create an order.
2. Select the applicable payment type/term.
3. Route the order through the PI or PR process, as applicable.
4. Generate the required PI document or record the payment reminder.
5. Record collections and monitor outstanding balances.
6. Track delivery until the order is completed.

Orders are considered complete after the required payment and delivery conditions are satisfied. Partial receipts and partial deliveries remain in progress.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19 |
| Build tooling | esbuild |
| UI icons | lucide-react |
| Backend / API | Google Apps Script |
| Data source | Google Sheets |
| Optional local bridge | Node.js HTTP server |
| File storage integration | Google Drive |
| Tests | Node.js built-in test runner |

## Project Structure

```text
PI-System-main/
├── apps-script/
│   ├── Code.gs
│   ├── Index.html
│   └── appsscript.json
├── artifacts/
│   └── workflow-audit-2026-12-19/
├── tests/
│   ├── backend.test.js
│   ├── mock.js
│   └── server.test.js
├── API_ONLY.gs
├── INSTALL_Code.gs
├── PMMPL-React.html
├── backend.gs
├── build.js
├── index.html
├── local.js
├── main.jsx
├── model.js
├── model.test.js
├── server.js
├── style.css
├── package.json
```

## Run Locally

<div align="center">

**Quick Start**

```bash
npm ci
npm run dev
```

</div>


### Requirements

- Node.js 24 (as specified by the project setup)
- npm
- Chrome or Microsoft Edge

### Install dependencies

Open a terminal in the project directory and run:

```bash
npm ci
```

### Start the development app

```bash
npm run dev
```

Open:

```text
http://127.0.0.1:5173/
```

The default local mode runs as an offline preview using sample data and browser `localStorage`. It does not synchronize with Google Sheets.

### Windows quick start

You can also run:

```text
START.cmd
```

This checks that Node.js is available, opens the local app URL, and starts the Node server.

## Build, Preview, and Test

```bash
# Build the bundled application and generated deployment files
npm run build

# Run the test suite
npm test

# Start the server
npm start

# Build in development/preview mode
npm run preview
```

Run the workflow audit scripts, if needed:

```bash
node artifacts/workflow-audit-2026-12-19/run.mjs
```

An optional browser smoke test is available (requires Chrome):

```bash
node artifacts/workflow-audit-2026-12-19/browser.mjs
```

## Deployment Options

### Option 1: Private Google Apps Script Web App (recommended in the project setup)

This option hosts the React application through Google Apps Script and uses the Google spreadsheet as its data backend. It does not require Node.js on the user's PC after deployment.

1. Open the Google spreadsheet configured for this project and go to **Extensions → Apps Script**.
2. Back up any existing custom Apps Script code before changing it.
3. Use **one** deployment variant:
   - Replace the earlier UI script with `INSTALL_Code.gs`; or
   - Use a fresh Apps Script project and the split files `apps-script/Code.gs` and `apps-script/Index.html` together.
4. Do not combine `INSTALL_Code.gs`, `backend.gs`, `API_ONLY.gs`, and the split UI files in the same project. They are different deployment variants.
5. If using the split project, include the supplied `apps-script/appsscript.json` manifest when required by the existing project scopes.
6. Save the project, select and run `setup`, and approve the requested Google permissions.
7. Confirm the setup completes and review the Apps Script execution log.
8. Select **Deploy → New deployment → Web app**.
9. Set **Execute as** to **Me** and **Who has access** to **Only myself** for a private deployment.
10. Deploy, authorize, and open the generated `/exec` URL in a new browser tab.

Keep the deployment private unless your organization's security policy explicitly approves a different access model. When code changes are made, deploy a new version as required by Apps Script.

## Security & Access

- Never commit API secrets, passwords, or private spreadsheet data.
- Keep the Apps Script deployment access as restrictive as possible.
- Use a dedicated Google account/project where appropriate and review requested scopes before authorizing.
- The application includes user ID and password access controls. Review the configured users and change/remove any sample or initial credentials before real use.
- Grant users only the firms and pages they need.
- Do not use the local sample-data preview for real transactions.

## Verification Status & Known Limitations

The repository includes a workflow audit dated **19 December 2026**. It reports that the automated test suite passed **22/22 tests**, while a separate 10-scenario workflow audit found gaps in the Google Sheets adapter's save/reload behavior. The audit identifies issues involving partial PI/PR quantities and amounts, receipt metadata (including payment mode and TDS), Advance PI reconstruction, repeated selections, and GST rates other than 18%.

The audit used isolated test data and a spreadsheet test double; it did **not** test live Google authorization, real Google Sheets writes, real payments, or live Drive uploads. Therefore, passing automated tests should not be treated as confirmation that every live workflow is production-ready. Review and resolve the audit findings and validate the complete workflow with approved test data before using the system for live financial operations.

See `artifacts/workflow-audit-2026-12-19/REPORT.md` for the detailed scenarios and evidence.

## Author

<div align="center">

**Created by [dhruwtiger099](https://github.com/dhruwtiger099)**

[![GitHub Profile](https://img.shields.io/badge/Visit-GitHub%20Profile-0F172A?style=for-the-badge&logo=github&logoColor=white)](https://github.com/dhruwtiger099)

</div>

---

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:2563EB,50:1E3A5F,100:0F172A&height=100&section=footer" width="100%" alt="Navy blue footer wave" />

**Built to streamline PI operations and workflow visibility.**

[![GitHub](https://img.shields.io/badge/GitHub-dhruwtiger099-0F172A?style=for-the-badge&logo=github&logoColor=white)](https://github.com/dhruwtiger099)

<sub>© PI Management System · Created by <a href="https://github.com/dhruwtiger099">dhruwtiger099</a></sub>

</div>

