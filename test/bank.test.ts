import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bankSchema} from "../lib/validation.ts";
import {applyAction,emptyState,type Question} from "../lib/engine.ts";
const bank:Question[]=JSON.parse(readFileSync(new URL("../data/study-bank.json",import.meta.url),"utf8"));
const original:Record<string,string[]>=JSON.parse(readFileSync(new URL("./bank-answer-map.json",import.meta.url),"utf8"));
test("334题完整校验入库，7份原PDF文件页码与项目均可回查",()=>{
 const parsed=bankSchema.parse(bank);assert.equal(parsed.length,334);
 assert.equal(new Set(parsed.flatMap(q=>q.sources!.map(s=>s.file))).size,7);
 for(const q of parsed){assert.equal(q.revision,2);assert.ok(q.project);assert.ok(q.sources?.every(s=>s.file.endsWith(".pdf")&&s.page>0));assert.equal(q.options.length,4);assert.ok(q.options.every(o=>o.text&&o.explanation));}
});
test("改版保留全部题目ID与正确答案字母，历史判分不会改变",()=>{
 assert.deepEqual(Object.keys(original).sort(),bank.map(q=>q.id).sort());
 for(const q of bank)assert.deepEqual(q.answer,original[q.id],q.id);
});
test("来源字段拒绝非法页码，不丢弃结构化原文件信息",()=>{
 const q=structuredClone(bank[0]);q.sources![0].page=0;assert.equal(bankSchema.safeParse([q]).success,false);
 q.sources![0].page=5;const p=bankSchema.parse([q])[0];assert.deepEqual(p.sources,q.sources);assert.equal(p.project,q.project);
});
test("改版题目继续答题保留已存统计、错题和收藏",()=>{
 const q=bank[0],s=emptyState();s.stats[q.id]={total:4,correct:1,wrong:3,lastAt:"2026-12-01T00:00:00Z",mistake:true};s.favorites=[q.id];
 let next=applyAction(s,{type:"start",mode:"single",sessionId:"revision-check",qid:q.id},bank);
 next=applyAction(next,{type:"answer",sessionId:"revision-check",qid:q.id,selected:q.answer},bank);
 assert.equal(next.stats[q.id].total,5);assert.equal(next.stats[q.id].correct,2);assert.equal(next.stats[q.id].wrong,3);assert.equal(next.stats[q.id].mistake,true);assert.deepEqual(next.favorites,[q.id]);
});
