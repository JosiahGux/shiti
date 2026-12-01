import { getStudyUser,getAccount,sameOrigin,sessionCookie } from "../../../../lib/auth";
import { randomHex,passwordHash,verifyPassword } from "../../../../lib/auth-crypto";
import { database } from "../../../../lib/storage";
export async function POST(request:Request){
 if(!sameOrigin(request))return Response.json({error:"请求来源不匹配"},{status:403});
 if(!await getStudyUser())return Response.json({error:"请先登录"},{status:401});
 try{
  const text=await request.text();if(text.length>2000)return Response.json({error:"请求过大"},{status:413});
  const {currentPassword,newPassword}=JSON.parse(text);
  if(typeof currentPassword!=="string"||typeof newPassword!=="string"||currentPassword.length>128||newPassword.length<8||newPassword.length>128)return Response.json({error:"新密码需要 8–128 个字符"},{status:400});
  const account=await getAccount();if(!await verifyPassword(currentPassword,account.salt,account.password_hash))return Response.json({error:"当前密码不正确"},{status:400});
  if(currentPassword===newPassword)return Response.json({error:"新密码需要与当前密码不同"},{status:400});
  const salt=randomHex(),hash=await passwordHash(newPassword,salt),secret=randomHex();
  const result=await database().prepare("UPDATE accounts SET salt=?,password_hash=?,session_secret=?,version=version+1 WHERE id='default' AND version=?").bind(salt,hash,secret,account.version).run();
  if(!result.meta.changes)return Response.json({error:"密码已在其他设备更新，请重新登录"},{status:409});
  return Response.json({ok:true},{headers:{"Cache-Control":"no-store","Set-Cookie":await sessionCookie({...account,salt,password_hash:hash,session_secret:secret,version:account.version+1},request)}});
 }catch{return Response.json({error:"修改密码失败，请稍后重试"},{status:503});}
}
