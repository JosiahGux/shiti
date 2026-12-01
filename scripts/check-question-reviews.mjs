// Render the actual TSX component to verify every option is present in both answer states.
import {readFile,writeFile,mkdir,unlink} from "node:fs/promises";
import assert from "node:assert/strict";
import ts from "typescript";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
const root=new URL("../",import.meta.url),temp=new URL("outputs/question-details-check.mjs",root);
await mkdir(new URL("outputs/",root),{recursive:true});
const source=await readFile(new URL("app/question-details.tsx",root),"utf8");
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}});
await writeFile(temp,outputText);
try{
 const {QuestionSource,QuestionReview}=await import(temp.href+"?v="+Date.now());
 const bank=JSON.parse(await readFile(new URL("data/study-bank.json",root),"utf8"));
 const escape=s=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#x27;"}[c]));
 for(const q of bank){
  const metadata=renderToStaticMarkup(React.createElement(QuestionSource,{q}));
  for(const s of q.sources){assert.ok(metadata.includes(escape(s.file)),q.id+" source");assert.ok(metadata.includes(`第 ${s.page} 页`),q.id+" page");}
  const wrong=q.options.find(o=>!q.answer.includes(o.id));
  for(const correct of [true,false]){
   const html=renderToStaticMarkup(React.createElement(QuestionReview,{q,answer:{selected:correct?q.answer:[wrong.id],correct,at:new Date().toISOString()},last:false,onNext(){}}));
   assert.ok(html.includes(escape(q.title)),q.id+" stem");
   for(const o of q.options){assert.ok(html.includes(`<h4 class="review-option-text">${escape(o.text)}</h4>`),q.id+" option "+o.id);assert.ok(html.includes(escape(o.explanation)),q.id+" reason "+o.id);}
   assert.ok(html.includes("你的选择"));assert.ok(html.includes("下一题"));if(!correct)assert.ok(html.includes("未选中"));
  }
 }
 const legacy={...bank[0],project:undefined,sources:undefined};assert.ok(renderToStaticMarkup(React.createElement(QuestionSource,{q:legacy})).includes(escape(legacy.source)));
 console.log(`PASS: ${bank.length}道题来源展示与${bank.length*2}种答题解析渲染（题干、全部选项、原因、个人选择、漏选、下一题）；旧来源字段兼容。`);
}finally{await unlink(temp);}
