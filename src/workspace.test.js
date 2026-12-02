import { test } from "node:test";
import assert from "node:assert/strict";
import { asBackup, makeWorkspace, parseBackup, parseWorkspace } from "./workspace.js";

const workspace = makeWorkspace([{id:"OP-1",title:"Evaluation",date:"2026-11-24",time:"15:00"}],[{id:"SRC-1",name:"Publisher"}]);
workspace.tasks["OP-1"] = {saved:true,owner:"Proposal desk",dueOn:"2026-11-23",note:"Check eligibility"};
workspace.reviews["SRC-1"] = {date:"2026-11-22"};

test("workspace backup round trip preserves opportunities, sources and local work", () => {
  assert.deepEqual(parseBackup(JSON.stringify(asBackup(workspace))),workspace);
});

test("workspace restore rejects wrong format, malformed data and invalid deadline fields", () => {
  assert.throws(()=>parseBackup("not json"),/not valid JSON/);
  assert.throws(()=>parseBackup(JSON.stringify(workspace)),/Backup v1/);
  assert.throws(()=>parseWorkspace({...workspace,opportunities:[{id:"x",title:12}]}),/not a valid/);
  assert.throws(()=>parseWorkspace({...workspace,opportunities:[{id:"x",title:"Bad date",date:"tomorrow"}]}),/not a valid/);
  assert.throws(()=>parseWorkspace({...workspace,tasks:{x:{saved:true,dueOn:"2026-02-30"}}}),/not a valid/);
});
