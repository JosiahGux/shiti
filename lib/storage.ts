import { env } from "cloudflare:workers";
import demoBank from "../data/questions.json";
import { applyAction, emptyState, type Question, type State, type Action } from "./engine";
export function database() { if (!env.DB) throw new Error("数据库尚未连接"); return env.DB; }
export async function getBank(): Promise<Question[]> {
 const db = database();
 const seeded = await db.prepare("SELECT value FROM metadata WHERE key='seeded'").first();
 if (!seeded) await db.batch([...demoBank.map(q => db.prepare("INSERT INTO questions (id,payload) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM metadata WHERE key='seeded') ON CONFLICT(id) DO NOTHING").bind(q.id,JSON.stringify(q))), db.prepare("INSERT OR IGNORE INTO metadata(key,value) VALUES('seeded','1')")]);
 const result = await db.prepare("SELECT payload FROM questions ORDER BY id").all<{payload:string}>();
 return result.results.map(q => JSON.parse(q.payload));
}
export async function readState(userId: string) {
 const db=database();
 await db.prepare("INSERT OR IGNORE INTO learner(user_id,body,revision) VALUES(?,?,0)").bind(userId, JSON.stringify(emptyState())).run();
 const row=await db.prepare("SELECT body,revision FROM learner WHERE user_id=?").bind(userId).first<{body:string;revision:number}>();
 if(!row) throw new Error("无法读取学习记录");
 return {state:JSON.parse(row.body) as State,revision:row.revision};
}
export async function mutate(userId:string,id:string,action:Action,bank:Question[]) {
 const db=database();
 for(let i=0;i<8;i++) {
   const existing=await db.prepare("SELECT id FROM mutations WHERE user_id=? AND id=?").bind(userId,id).first();
   if(existing) return readState(userId);
   const current=await readState(userId);
   const suppliedAt = typeof action.at === 'string' && Number.isFinite(Date.parse(action.at)) && Date.parse(action.at) <= Date.now()+300000 ? action.at : new Date().toISOString();
   const next=applyAction(current.state,action,bank,suppliedAt);
   // D1 batch 原子执行；版本条件同时保护流水写入和状态更新。
   const result=await db.batch([
     db.prepare("INSERT OR IGNORE INTO mutations(user_id,id,payload,created_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM learner WHERE user_id=? AND revision=?)").bind(userId,id,JSON.stringify(action),new Date().toISOString(),userId,current.revision),
     db.prepare("UPDATE learner SET body=?,revision=revision+1 WHERE user_id=? AND revision=?").bind(JSON.stringify(next),userId,current.revision)
   ]);
   if(result[1].meta.changes) return readState(userId);
 }
 throw new Error("其他设备正在保存，请稍后重试");
}
