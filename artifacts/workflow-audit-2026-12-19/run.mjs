import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { calc, stageQueues, allocatePoPayType, terms } from '../../model.js';
import { preview } from '../../local.js';

// Isolated functional audit: no .env, network, real spreadsheet, or real payments.
const root = new URL('../../', import.meta.url);
const out = new URL('./', import.meta.url);
const source = readFileSync(new URL('backend.gs', root), 'utf8');
const fixture = readFileSync(new URL('tests/backend.test.js', root), 'utf8');
const header = name => runInNewContext(fixture.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\]);`))[1]);
function sheetAdapter() {
  const tables = { Order: [header('ordHead')], 'Type Of Payment': [[], [], [], [], [], header('topHead')],
    'Generated PIs': [['Saved ID','Invoice No','Invoice Date','Firm','Party PO','Order No (DO)','Party Name','Item Description','Qty','Rate','Total Invoice','Data JSON']] };
  function sheet(name) {
    const table = tables[name];
    if (!table) return null;
    const width = () => Math.max(1, ...table.map(r => r.length));
    const range = (row, col, h, w) => ({
      getValues: () => Array.from({length:h}, (_, i) => Array.from({length:w}, (_, j) => table[row-1+i]?.[col-1+j] ?? '')),
      setValues: values => values.forEach((r, i) => { const target = table[row-1+i] ??= []; r.forEach((v,j) => target[col-1+j] = v); }),
      setNumberFormats() {},
    });
    return { getLastRow: () => table.length, getLastColumn: width, getMaxRows: () => 1000,
      getDataRange: () => range(1,1,table.length,width()), getRange: range };
  }
  const api = runInNewContext(source + ';({loadOrders,saveEntry})', {
    SpreadsheetApp: {openById: () => ({getSheetByName:sheet}), flush() {}},
    LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
    Utilities: {DigestAlgorithm:{SHA_256:1}, computeDigest: (_,v) => v, base64EncodeWebSafe:v=>v,
      formatDate: d=>d.toISOString().slice(0,10), parseDate:d=>new Date(d+'T12:00:00Z')},
  });
  return { load: () => api.loadOrders(), save: req => api.saveEntry(req), tables };
}
const cases = [
  {n:1, term:0, route:'PI', mode:'RTGS', gst:18, label:'Partly advance / PI / full collection'},
  {n:2, term:0, route:'PR', mode:'NEFT', gst:18, qty:5, label:'Partly advance / PR / half quantity and partial payment'},
  {n:3, term:1, route:'PI', mode:'RTGS', gst:18, advance:true, label:'100% Advance / advance PI / collection'},
  {n:4, term:1, route:'PR', mode:'Cash', gst:18, prepaid:true, label:'100% Advance / paid first / PR selection'},
  {n:5, term:2, mode:'Cheque', gst:18, label:'100% After Delivery / full payment / cheque'},
  {n:6, term:2, mode:'UPI', gst:18, partial:true, tds:10, label:'100% After Delivery / partial payment + TDS'},
  {n:7, term:0, route:'PI', mode:'Cash', gst:0, label:'PI / without GST'},
  {n:8, term:0, route:'PR', mode:'UPI', gst:5, label:'PR / GST 5%'},
  {n:9, term:0, route:'PI', mode:'NEFT', gst:28, label:'PI / GST 28%'},
  {n:10, term:0, route:'PR', mode:'RTGS', gst:18, repeated:true, label:'PR / two separate partial selections'},
];
const results = [];
for (const environment of ['local-preview', 'google-sheet-adapter-mock']) {
  let adapter;
  const storage = new Map();
  if (environment === 'local-preview') {
    globalThis.localStorage = {getItem:k=>storage.get(k)??null, setItem:(k,v)=>storage.set(k,v)};
    globalThis.crypto ??= webcrypto;
    storage.set('pmmpl-standalone-preview-v1', JSON.stringify({orders:[],generatedPis:[],revision:'audit-start'}));
    adapter = {load:()=>preview(), save:req=>preview(req)};
  } else adapter = sheetAdapter();
  let snap = await adapter.load();
  const save = async (id,kind,f) => {
    snap = await adapter.save({id, kind, f:{date:'2026-12-18',...f},revision:snap.revision});
    if (!snap.orders) throw Error(JSON.stringify(snap));
    return snap.orders.find(o=>o.id===id);
  };
  for (const c of cases) {
    const id = `QA-20261219-${String(c.n).padStart(2,'0')}`;
    const checks = [], operations = [];
    const check = (name,actual,expected) => checks.push({name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
    const entry = {id, doNo:id, po:`QA-PO-${c.n}`, party:`QA Test Customer ${c.n}`, product:'QA Refractory',
      firm:['Purab','Madhya','RKL'][(c.n-1)%3], term:c.term, qty:10,rate:100,advance:c.term===1?100:c.term===2?0:20,
      retention:0, delivered:0,complete:'',docs:[],parts:[],pay:[]};
    let x;
    const act = async(kind,f) => {operations.push({kind,f}); x=await save(id,kind,f); return x;};
    try {
      await act('Orders',entry);
      check('Created order',x.id,id);
      check('Term preserved',x.term,c.term);
      if (c.term===2) {
        check('After Delivery bypasses Type Of Payment',stageQueues([calc(x)],8).Pending.length,0);
        await act('ship',{qty:4});
        check('Partial delivery remains Pending',stageQueues([calc(x)],4).Pending.length,1);
        await act('ship',{qty:6});
        check('Full delivery moves to History',stageQueues([calc(x)],4).History.length,1);
      }
      if (c.prepaid) {
        await act('pay',{amount:1180,tds:0,mode:c.mode,paymentType:'100% Payment',utr:'QA-PREPAID'});
        check('Advance fully settled',calc(x).bal,0);
      }
      if (c.advance) {
        await act('docs',{id:id+'-ADV',type:'Advance PI',amount:1180,qty:10,paymentType:'100% Payment',uniqueNo:id+'-ADV',partyPo:entry.po,partyName:entry.party,lastDate:'2026-12-28'});
        check('Advance PI survives reload',x.docs.some(d=>d.type==='Advance PI'),true);
        if (!x.docs.length) throw Error('Advance PI save returned success but no document exists after reload');
      } else if (c.route) {
        const qty = c.repeated?3:c.qty??10;
        const alloc = allocatePoPayType([calc(x)],qty,c.gst);
        const requested = Math.round(qty*100*(1+c.gst/100)*100)/100;
        check('Selected GST amount',alloc.totalAmount,requested);
        const part = {id:id+'-PART1',type:c.route,qty,amount:alloc.totalAmount,partyPo:entry.po};
        await act('parts',part);
        check('Selected quantity survives reload',x.parts.at(-1)?.qty,qty);
        check('Selected amount survives reload',x.parts.at(-1)?.amount,alloc.totalAmount);
        check('Correct document queue',stageQueues([calc(x)],c.route==='PI'?9:10).Pending.length,1);
        if (c.repeated) {
          await act('parts',{...part,id:id+'-PART2',qty:2,amount:236});
          check('Both selections retained',x.parts.length,2);
          check('Selected quantities total 5',x.parts.reduce((s,p)=>s+p.qty,0),5);
        }
        const partRef=x.parts.at(-1)?.id;
        await act('docs',{id:id+'-DOC',part:partRef,type:c.route,amount:alloc.totalAmount,qty,paymentType:c.qty?'Part Payment':'100% Payment',uniqueNo:id+'-DOC',partyPo:entry.po,partyName:entry.party,lastDate:'2026-12-28'});
        check('Document survives reload',x.docs.length,1);
        if (!x.docs.length) throw Error('Document missing after reload');
        check('Document amount preserved',x.docs[0].amount,alloc.totalAmount);
        check('Document payment type preserved',x.docs[0].paymentType,c.qty?'Part Payment':'100% Payment');
        if(c.route==='PI') {
          check('PI waits for generation before Collections',stageQueues([calc(x)],3,[]).Pending.length,0);
          await act('generatedPi',{savedId:id+'-GPI',invoiceNo:'QA/PI/2026-27/'+c.n,invoiceDate:'2026-12-18',firm:entry.firm,orderId:id,orderNo:entry.po,docId:x.docs[0].id,partId:partRef,buyerName:entry.party,piQty:qty,totalInvoice:alloc.totalAmount});
        }
        check(c.prepaid?'Prepaid document has no pending collection':'Document enters Collections',stageQueues([calc(x)],3,snap.generatedPis).Pending.length,c.prepaid?0:1);
      }
      if (!c.prepaid) {
        const ref = x.docs.at(-1)?.id || '';
        const due = c.term===2?1180:operations.filter(o=>o.kind==='docs').at(-1).f.amount;
        const settlement = c.partial?590:due;
        const tds=c.tds||0;
        const payload={ref,amount:settlement-tds,tds,mode:c.mode,utr:'QA-UTR-'+c.n,paymentType:c.partial?'Part Payment':'100% Payment',partyPo:entry.po,transport:25,gstType:c.gst===0?'No':`Yes (${c.gst}%)`,link:'https://example.com/qa-receipt.pdf'};
        await act('pay',payload);
        check('Balance after collection',calc(x).bal,Math.round((1180-settlement)*100)/100);
        const receipt=x.pay.at(-1);
        for(const field of ['mode','tds','ref','paymentType','transport','gstType','utr','link']) check('Receipt '+field+' preserved',receipt?.[field],payload[field]);
        if(c.qty) check('Fully paid partial PR moves to Collections History',stageQueues([calc(x)],3,snap.generatedPis).History.length,1);
        if(c.partial) check('Partial collection stays Pending',stageQueues([calc(x)],3,snap.generatedPis).Pending.length,1);
        if(!c.partial && !c.qty && c.gst===18 && !c.repeated) {
          if(!x.complete) await act('ship',{qty:10});
          check('Delivered and fully paid order closes',stageQueues([calc(x)],1).History.length,1);
        }
        if(c.repeated) check('Partially settled order remains Pending',stageQueues([calc(x)],1).Pending.length,1);
      }
    } catch(e) { checks.push({name:'Workflow completes',pass:false,error:e.message}); }
    results.push({environment,id,scenario:c.label,term:terms[c.term],route:c.route||'Direct collection',mode:c.mode,gst:c.gst,
      pass:checks.every(t=>t.pass),checks,operations,final:x});
  }
  const safeSnapshot={orders:snap.orders,generatedPis:snap.generatedPis,revision:'audit-export'};
  writeFileSync(new URL(environment+'-entries.json',out),JSON.stringify(safeSnapshot,null,2));
}
writeFileSync(new URL('results.json',out),JSON.stringify({date:'2026-12-19',scope:'Isolated local preview and mocked current Google Sheet adapter; real Sheets, Drive and Google formulas not exercised',results},null,2));
for(const r of results) console.log(r.environment,r.id,r.pass?'PASS':'FAIL',r.checks.filter(t=>!t.pass).map(t=>t.name+(t.error?': '+t.error:'')).join('; '));
console.log('Totals:',JSON.stringify(Object.fromEntries(['local-preview','google-sheet-adapter-mock'].map(env=>[env,{pass:results.filter(r=>r.environment===env&&r.pass).length,fail:results.filter(r=>r.environment===env&&!r.pass).length}]))));
