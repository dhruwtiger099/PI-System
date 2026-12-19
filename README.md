# PMMPL · Standalone React

The app fills its own browser tab. All five workflow pages have Pending, History and Update. Click a row for details. The Dashboard and Planned vs Actual report remain available.

## 1. Direct preview

Double-click PMMPL-React.html in Chrome or Edge. This offline preview uses sample data and localStorage. It never syncs to Google. Do not use it for real transactions. No installation required.

## 2. Private full-page React app with live Google Sheet (recommended)

The React app is bundled into INSTALL_Code.gs. Google hosts the app in a standalone tab. The spreadsheet remains the data backend. This does not require Node on your PC.

1. Open https://docs.google.com/spreadsheets/d/1rkSr7S_gVMzQk6FaViWkdIPgs0Tb3jJUZB46T0at7q4/edit once. Go to Extensions → Apps Script. Save a backup of any custom code. Replace only the earlier PMMPL Code.gs with INSTALL_Code.gs, or use a fresh standalone Apps Script project in the same Google account. Do not combine variants. If you previously set explicit current-only scopes, use the included apps-script/appsscript.json manifest. A fresh project with automatic scopes is simplest.
2. Save, select setup and Run. Review the Google permissions. The script opens the configured spreadsheet by ID and needs spreadsheet access outside the Sheet UI. Verify the order count in Execution log.
3. Deploy → New deployment → Web app. Execute as Me, Who has access Only myself. Keep the deployment private. Deploy, authorize and copy the URL ending in /exec.
4. Bookmark that URL and open it directly in a new tab. Close Google Sheets. The app shows Google Sheets as its data source. Refresh data reads the five existing tabs. No sample data is inserted. On later changes update the deployment to a new version.
5. If you prefer split source files use apps-script/Code.gs and apps-script/Index.html together instead of INSTALL_Code.gs. Do not paste backend.gs alone.

## 3. Independent React frontend on Windows

Node 24. Open PowerShell in the extracted folder.

    npm ci
    npm run dev

Open http://127.0.0.1:5173/ in Chrome. Without .env it runs the local preview. START.cmd uses the prebuilt app with Node. npm run build regenerates the bundled app, backend variants and HTML. npm test runs the model and mocked backend checks.

### Optional localhost connection for a separately hosted React frontend

Use this only if you specifically need localhost to talk to Google. The private app in section 2 is simpler. This option exposes a network-reachable API protected by signed requests. Do not use the private UI script for this endpoint.

1. Create a separate blank project at script.google.com. Paste only API_ONLY.gs. Do not add the UI, INSTALL_Code.gs, or other script files. Run setup as the Sheet owner.
2. Generate a private key locally with PowerShell using Node. Keep it private and out of source control.

       node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

3. In Apps Script → Project Settings → Script properties, add PMMPL_KEY with that value. Deploy this API-only project as a web app, execute as Me. Only if your organization permits a publicly reachable endpoint, select Anyone. The endpoint verifies a server-side HMAC and timestamp before accessing data. Protect the key like a password. If your organization disallows this access, use section 2.
4. Copy .env.example to .env alongside server.js. Set PMMPL_ENDPOINT to this API-only /exec URL and PMMPL_KEY to the same private value. Restart npm run dev. The local server binds only to 127.0.0.1 and never sends the key to React. Do not expose the localhost server publicly. Check the Google Sheets label and compare the order count. Keep the PC clock accurate.
5. The app does not fall back to sample data on a live sync error. Refresh before retrying a failed save.

## Workflow

Orders close after delivery and collection. PI & PR lists document steps. Collections closes a document when the full amount including TDS has been received. Delivery closes on full quantity. Payment reminders close when the balance is settled. Partial receipts and shipments remain pending. History is stage-specific. The Planned vs Actual report uses the Sheet formulas, including the first receipt timestamp. Pending queues show operational completion at day precision. Existing headers and formula anchors in row 2 must remain in place. One product per order, 18% GST, retention for reference, attachment links only. No automatic outbound reminders.

Testing covered the local UI and simulated Google calls. Real Google authorization and deployment are separate.
