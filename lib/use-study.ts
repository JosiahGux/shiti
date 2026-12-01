"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { applyAction, emptyState, type State, type Question, type Action } from "./engine";
type Bundle = {bank:Question[];state:State;revision:number};
type Pending = {id:string;action:Action};
export function useStudy(userId:string) {
 const key=`shiti-v1:${userId}`;
 const [bundle,setBundle]=useState<Bundle>({bank:[],state:emptyState(),revision:0});
 const [loading,setLoading]=useState(true),[status,setStatus]=useState("正在连接"),[error,setError]=useState("");
 const canonical=useRef<Bundle>({bank:[],state:emptyState(),revision:0}), pending=useRef<Pending[]>([]), busy=useRef(false), mounted=useRef(false);
 const display=useCallback(()=> {
   const base=canonical.current; let state=base.state;
   for(const item of pending.current) { try {state=applyAction(state,item.action,base.bank,String(item.action.at));} catch {} }
   const view={...base,state}; setBundle(view);
   try {localStorage.setItem(key,JSON.stringify({bundle:base,pending:pending.current}));} catch {setError("浏览器缓存空间不足，请保持联网完成同步");}
 },[key]);
 const sync=useCallback(async()=>{
  if(busy.current || !mounted.current) return;
  busy.current=true;
  try {
   if(pending.current.length) setStatus("正在保存");
   while(pending.current.length) {
    const item=pending.current[0];
    const response=await fetch("/api/study",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(item)});
    if(response.status===401){window.location.assign("/login");return;}
    const data=await response.json() as Bundle & {error?:string};
    if(!response.ok) {
      if(response.status===400) {pending.current.shift();setError(data.error || "记录发生冲突，已同步最新进度");continue;}
      throw new Error(data.error || "暂时无法连接");
    }
    canonical.current=data;pending.current.shift();display();
   }
   const response=await fetch("/api/study",{cache:"no-store"});if(response.status===401){window.location.assign("/login");return;}
    const data=await response.json() as Bundle & {error?:string};
   if(!response.ok) throw new Error(data.error || "连接失败");
   canonical.current=data; display(); setStatus(pending.current.length?"等待保存":"已同步云端");
  } catch {setStatus(pending.current.length?"离线 · 待同步":"离线 · 本地缓存");}
  finally {busy.current=false;setLoading(false);}
 },[display]);
 useEffect(()=>{
  mounted.current=true;
  try {const saved=localStorage.getItem(key);if(saved){const data=JSON.parse(saved);if(data.bundle?.bank && data.bundle?.state){canonical.current=data.bundle;pending.current=Array.isArray(data.pending)?data.pending:[];display();setLoading(false);}}} catch {}
  void sync(); const timer=setInterval(()=>{if(document.visibilityState==="visible")void sync();},5000);
  const online=()=>void sync(); const visible=()=>{if(document.visibilityState==="visible")void sync();};
  window.addEventListener("online",online);window.addEventListener("focus",online);document.addEventListener("visibilitychange",visible);
  return()=>{mounted.current=false;clearInterval(timer);window.removeEventListener("online",online);window.removeEventListener("focus",online);document.removeEventListener("visibilitychange",visible);};
 },[key,display,sync]);
 const dispatch=useCallback((action:Action)=>{
   action={...action,at:new Date().toISOString()};
   try { let current=canonical.current.state; for(const p of pending.current) {try{current=applyAction(current,p.action,canonical.current.bank,String(p.action.at));}catch{}} applyAction(current,action,canonical.current.bank,String(action.at)); }
   catch(e){setError(e instanceof Error?e.message:"操作失败");return false;}
   pending.current.push({id:crypto.randomUUID(),action});setError("");setStatus("等待保存");display();void sync();return true;
 },[display,sync]);
 return {...bundle,loading,status,error,setError,dispatch,retry:sync};
}
