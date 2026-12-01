import { getAccount, sameOrigin, sessionCookie } from "../../../../lib/auth";
import { verifyPassword, equalSecret } from "../../../../lib/auth-crypto";
import { database } from "../../../../lib/storage";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 if(!sameOrigin(request))return Response.json({error:"请求来源不匹配"},{status:403});
 try{
  const text=await request.text();if(text.length>2000)return Response.json({error:"请求过大"},{status:413});
  const {username,password}=JSON.parse(text);if(typeof username!=="string"||typeof password!=="string"||username.length>100||password.length>128)return Response.json({error:"用户名或密码错误"},{status:401});
  const db=database(),window=Math.floor(Date.now()/900000),ip=request.headers.get("cf-connecting-ip")||"local";
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));const key=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("")+":"+window;
  await db.prepare("INSERT INTO login_attempts(key,attempts,window) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=attempts+1").bind(key,window).run();
  const count=await db.prepare("SELECT attempts FROM login_attempts WHERE key=?").bind(key).first<{attempts:number}>();
  if((count?.attempts||0)>5)return Response.json({error:"尝试次数过多，请 15 分钟后重试"},{status:429,headers:{"Retry-After":"900","Cache-Control":"no-store"}});
  const account=await getAccount();const validPassword=await verifyPassword(password,account.salt,account.password_hash);
  if(!await equalSecret(username,account.username)||!validPassword)return Response.json({error:"用户名或密码错误"},{status:401,headers:{"Cache-Control":"no-store"}});
  await db.batch([db.prepare("DELETE FROM login_attempts WHERE key=?").bind(key),db.prepare("DELETE FROM login_attempts WHERE window<?").bind(window-2)]);
  return Response.json({ok:true},{headers:{"Set-Cookie":await sessionCookie(account,request),"Cache-Control":"no-store"}});
 }catch{return Response.json({error:"登录暂不可用，请稍后重试"},{status:503,headers:{"Cache-Control":"no-store"}});}
}
