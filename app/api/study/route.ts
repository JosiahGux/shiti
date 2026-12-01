import { getChatGPTUser } from "../../chatgpt-auth";
import { getBank, readState, mutate } from "../../../lib/storage";
export const dynamic="force-dynamic";
const headers = {"Cache-Control":"no-store"};
export async function GET() {
 const user=await getChatGPTUser(); if(!user) return Response.json({error:"请先登录"},{status:401,headers});
 try { const bank=await getBank(); return Response.json({bank,...await readState(user.userId)},{headers}); }
 catch(e) { console.error(e); return Response.json({error:"无法读取数据库，请稍后重试"},{status:503,headers}); }
}
export async function POST(request:Request) {
 const user=await getChatGPTUser(); if(!user) return Response.json({error:"请先登录"},{status:401,headers});
 if(request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({error:"请求来源不匹配"},{status:403});
 try {
   const text=await request.text(); if(text.length>30000) return Response.json({error:"请求过大"},{status:413});
   const {id,action}=JSON.parse(text);
   if(typeof id!=="string" || !/^[a-zA-Z0-9_-]{1,120}$/.test(id) || !action || typeof action.type!=="string") throw new Error("请求格式不正确");
   const bank=await getBank(); return Response.json({bank,...await mutate(user.userId,id,action,bank)},{headers});
 } catch(e) { const message=e instanceof Error?e.message:"保存失败"; return Response.json({error:message},{status:400,headers}); }
}
