import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {clockTime, deadline, identifyDuplicates, isoDate, isActive, parseOpportunities, parseSources, recommend, safeLink, scanState, toCsv, trackOf} from "./model.js";
import {researched} from "./research.js";

const data=JSON.parse(fs.readFileSync(new URL("./snapshot.json",import.meta.url)));
const ops=parseOpportunities(data.opportunityRows,data.trackerName).records;
const sources=parseSources(data.registryRows,data.registryName).records;
const now=new Date("2026-11-22T13:00:00+06:00");

test("workbook schemas and source provenance",()=>{
  assert.equal(ops.length,40);
  assert.equal(sources.length,75);
  assert.equal(sources.filter((s)=>s.origin==="Supplied workbook").length,71);
  assert.equal(sources.filter((s)=>s.checked).length,16);
  assert.equal(ops.find((a)=>a.id==="OPP-2026-038").time,"16:20");
  assert.equal(ops.find((a)=>a.id==="OPP-2026-002").date,"2026-11-23");
});
test("strict dates, times and permitted links",()=>{
  assert.equal(isoDate("2026-02-31"),"");
  assert.equal(isoDate(46351.6805),"2026-11-25");
  assert.equal(clockTime("12:00 AM"),"00:00");
  assert.equal(clockTime("4:20 PM"),"16:20");
  assert.equal(clockTime("24:00"),"");
  assert.equal(safeLink("javascript:alert(1)"),"");
  assert.equal(safeLink("https://user:pass@example.com"),"");
});
test("date and time gating in Dhaka",()=>{
  const record={date:"2026-11-22",time:"13:00",status:"Open"};
  assert.equal(deadline(record,new Date(+now-1000)).state,"Due today");
  assert.equal(deadline(record,now).state,"Elapsed");
  assert.equal(deadline({...record,time:""},now).state,"Confirm time today");
  const stale=ops.find((a)=>a.id==="OPP-2026-014");
  assert.equal(stale.status,"Open");
  assert.equal(deadline(stale,now).state,"Elapsed");
  assert.equal(recommend(stale,deadline(stale,now)).label,"Archive");
  assert.equal(isActive(deadline({...record,track:"Pipeline"},now)),false);
});
test("deduplicates confirmed C2 duplicate without collapsing distinct roles on one page",()=>{
  const dup=identifyDuplicates([...ops,...researched]);
  assert.deepEqual([...dup],[["OPP-2026-010","OPP-2026-039"]]);
  assert.equal(ops.find((r)=>r.id==="OPP-2026-003").url,ops.find((r)=>r.id==="OPP-2026-016").url);
});
test("fit is review-only; listed research is provisional",()=>{
  const direct=ops.find((a)=>a.id==="OPP-2026-002");
  assert.equal(recommend(direct,deadline(direct,now)).label,"Review first");
  assert.equal(recommend(researched[0],deadline(researched[0],now)).label,"Verify notice");
  assert.equal(trackOf("NGO EOI"),"Partnership");
  assert.equal(trackOf("Individual consultant"),"Individual");
  assert.equal(trackOf("Firm + individual"),"Firm + individual");
});
test("source cadence and CSV formula safety",()=>{
  assert.equal(scanState({cadence:"Daily"},{date:"2026-11-21"},"2026-11-22"),"Review due");
  assert.equal(scanState({cadence:"Weekly"},{date:"2026-11-21"},"2026-11-22"),"Reviewed locally");
  assert.equal(toCsv([["=1+1",'a"b']]),"\"'=1+1\",\"a\"\"b\"");
});
