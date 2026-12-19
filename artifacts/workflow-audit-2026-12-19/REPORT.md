# PI System: 10-entry workflow audit

Date: 19 December 2026

**Verdict: The project is not fully correct.** The local-preview functional scenarios passed 9/10. The current Google Sheet adapter, exercised against an isolated spreadsheet test double, failed at least one required persistence or workflow check in each of the 10 scenarios. This does not mean every operation failed: basic order creation, total settlement, and delivery worked in several scenarios, but saved details or intermediate workflow states were incorrect.

The existing automated suite separately passed **22/22** tests (`npm.cmd test`). Those tests do not assert all the round-trip properties examined here.

## Scope and method

- Read README, frontend forms and submit handlers, model/queue logic, local preview storage, Google Apps Script backend, server bridge, and existing tests.
- Created 10 fresh QA orders through the actual `preview()` save implementation, and repeated the same 10 scenarios through actual `saveEntry()` / `loadOrders()` functions in `backend.gs`, using the current `Order` / `Type Of Payment` sheet layout.
- Tested PI and PR routes; all three payment terms; 100% Payment and Part Payment; RTGS, NEFT, Cheque, UPI and Cash; partial delivery, partial receipts, TDS, and repeated selections.
- Entry IDs: `QA-20261219-01` through `QA-20261219-10`. Each order starts with qty 10 × rate 100, a default order value of 1,180 including 18% GST.
- In a separate headless Chrome profile, loaded the saved local-preview test snapshot, signed in, checked Orders and Type Of Payment rendering, and verified the actual form offers `Proforma Invoice` and `Payment Reminder`.
- The functional saves were made through application functions, not by manually filling all forms in the browser. Browser verification is a separate UI smoke check.
- **No requests were sent to live Google Sheets, no real payments were made, and no application source files were changed.** Google authorization, live Drive uploads, and spreadsheet formula recalculation were not tested. Test snapshots exclude the user/password list.

## Ten entries

| ID suffix | Scenario | Payment mode | Local preview | Sheet adapter mock |
|---|---|---|---|---|
| 01 | Partly Advance → PI → full collection → delivery | RTGS | Pass | Fail: receipt reference/metadata and document payment type lost |
| 02 | Partly Advance → PR for qty 5 / amount 590 → receipt 590 | NEFT | Pass | Fail: reload changes qty to 10 and amount to 1,180; PR remains pending |
| 03 | 100% Advance → Advance PI → collection → delivery | RTGS | Pass | Fail: Advance PI save succeeds but reload returns no document |
| 04 | 100% Advance → full receipt → PR selection/document | Cash | Pass | Fail: document submission blocked after balance reaches zero |
| 05 | 100% After Delivery → shipments 4 + 6 → full receipt | Cheque | Pass | Fail: payment mode and receipt details lost |
| 06 | 100% After Delivery → partial receipt of 580 + TDS 10 | UPI | Pass | Fail: reload shows 590 cash, zero TDS and RTGS |
| 07 | PI selection without GST: amount 1,000 | Cash | Pass* | Fail: selection/document reload as 1,180 and receipt details lost |
| 08 | PR selection with 5% GST: amount 1,050 | UPI | Pass* | Fail: selection/document reload as 1,180 and receipt details lost |
| 09 | PI selection with 28% GST: expected amount 1,280 | NEFT | Fail: amount capped to 1,180 | Fail: same GST cap plus metadata loss |
| 10 | Two PR selections: qty 3 / amount 354, then qty 2 / amount 236 | RTGS | Pass | Fail: second selection overwrites first; reload returns one selection for qty 10 |

*Pass means the selected document/receipt amounts survive and outstanding balance is consistent with the application's fixed-18% order value. It does not establish that the GST design is correct: entry 07 leaves 180 outstanding and entry 08 leaves 130 outstanding despite collection of the selected document amount. Business expectations for order-level GST need to be settled before using these options for final settlement.

## Verified defects

1. **Partial quantity and amount are discarded by the Sheet adapter.** `saveNewBook_()` validates `f.qty` and `f.amount` for `parts`, but writes only the date/type. `readNewBook_()` reconstructs the selection and document using the entire order quantity and `qty * rate * 1.18`. In entry 02, qty 5 / amount 590 becomes qty 10 / amount 1,180 after reload. This also prevents the paid partial PR from moving to Collections History correctly.

2. **The Sheet adapter loses receipt details.** Saving a payment updates aggregate collection totals, but does not retain the individual mode, TDS, UTR, document reference, attachment link, transportation charge, GST choice or payment type. Reload synthesizes a single RTGS receipt with zero TDS. Entry 06 proves that cash 580 + TDS 10 becomes cash 590 + TDS 0; the total balance is correct, but its accounting breakdown is wrong. Cheque, NEFT, UPI and Cash also reload as RTGS. The document's `paymentType` is omitted on reload too.

3. **Advance PI is not reconstructed by the current Sheet adapter.** The generic document-save path sets `Actual 1`/`PI Copy`, but the read path only reconstructs a document when a PI/PR selection exists, and reconstructs its type as PI or PR. Entry 03 returns success on save and then returns `docs: []`.

4. **Paid advance → subsequent document is blocked.** The UI/model offers payment-type selection after full advance collection. In entry 04, selection succeeds, but the next positive-amount document is rejected because the backend requires its amount to be no greater than the remaining balance, which is zero.

5. **Repeated selections overwrite history in the Sheet adapter.** The adapter stores one date and one type in the matching sheet row; `readNewBook_()` reads only one matching row. Entry 10 should retain selections of 3 and 2 units, but reload returns one selection of 10 units. The local preview preserves both selections.

6. **28% GST is capped at the fixed-18% order balance.** `calc()` computes every order at 18%. `allocatePoPayType()` computes the selected GST amount and then caps it to that order's balance. A 1,000 basic value at 28% should display 1,280; entry 09 produces 1,180. The UI offers 28%, so its displayed calculation is inconsistent with the chosen rate.

## Workflow understood

Orders are grouped by PO. Type Of Payment routes PI selections to Partly Proforma Invoice and PR selections to Partly Payment Reminder. PI documents enter Collections after Generate Proforma Invoice; PR documents enter Collections directly. 100% After Delivery orders bypass the PI/payment-type pages and appear in Collections. Partial receipts and partial delivery should remain pending; an order completes after both full payment and full delivery. The advance PI path also has a collection action, and full advance collection allows subsequent payment-type selection.

## Evidence and reproduction

- [Structured assertions, submitted payloads and resulting records](results.json)
- [Ten saved local-preview orders](local-preview-entries.json)
- [Ten saved Sheet-adapter orders](google-sheet-adapter-mock-entries.json)
- [Orders browser screenshot](orders.png)
- [Type Of Payment browser screenshot](type-of-payment.png)
- [Type Of Payment form screenshot](payment-type-form.png)
- [Browser checks](browser-results.json)

Run functional checks from the project root:

```powershell
node artifacts/workflow-audit-2026-12-19/run.mjs
```

Optional isolated Chrome smoke check (Chrome must be installed; desktop/network sandbox restrictions may need an approved run):

```powershell
node artifacts/workflow-audit-2026-12-19/browser.mjs
```

All test artifacts are stored in this folder. The scripts create isolated test state and do not read `.env` or use the live API. Existing browser data is not modified. No fixes have been applied as part of this audit.
