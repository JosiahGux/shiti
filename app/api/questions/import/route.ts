import { importAuthorized, sameOrigin } from "../../../../lib/auth";
import { database } from "../../../../lib/storage";
import { bankSchema } from "../../../../lib/validation";
export const dynamic="force-dynamic";
// 导入必须持有默认账户会话或独立服务密钥。
export async function POST(request:Request) {
 if(!await importAuthorized(request))return Response.json({error:"请先登录"},{status:401});
 if(!sameOrigin(request)) return Response.json({error:"来源不匹配"},{status:403});
 try {
   const text=await request.text(); if(text.length>8_000_000) return Response.json({error:"单次导入不能超过 8 MB，请拆分文件"},{status:413});
   const body=JSON.parse(text), bank=bankSchema.parse(body.questions), db=database();
   const statements=[];
   if(body.replaceDemo===true) statements.push(db.prepare("DELETE FROM questions WHERE json_extract(payload,'$.demo')=1"));
   statements.push(...bank.map(q=>db.prepare("INSERT INTO questions(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload").bind(q.id,JSON.stringify(q))));
   statements.push(db.prepare("INSERT OR IGNORE INTO metadata(key,value) VALUES('seeded','1')"));
   // 小批次保持单次导入事务；更大的题库使用脚本拆成 <= 80 道一批。
   if(bank.length>80) return Response.json({error:"每批最多 80 题，请使用导入脚本"},{status:400});
   await db.batch(statements); return Response.json({ok:true,imported:bank.length});
 } catch(e) { return Response.json({error:e instanceof Error?e.message:"导入失败"},{status:400}); }
}
