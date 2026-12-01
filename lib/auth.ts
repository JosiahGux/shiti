import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "cloudflare:workers";
import { database } from "./storage";
import { equalSecret, makeSession, validSession } from "./auth-crypto";
export const SESSION_COOKIE = "shiti_session";
export type Account = {id:string;user_id:string;username:string;password_hash:string;salt:string;session_secret:string;version:number};
export async function getAccount():Promise<Account> {
 const db=database();const existing=await db.prepare("SELECT * FROM accounts WHERE id='default'").first<Account>();
 if(existing)return existing;
 const hash=env.STUDY_BOOTSTRAP_PASSWORD_HASH,salt=env.STUDY_BOOTSTRAP_SALT,secret=env.STUDY_BOOTSTRAP_SESSION_SECRET;
 if(!hash||!salt||!secret||!/^[a-f0-9]{64}$/.test(hash)||!/^[a-f0-9]{64}$/.test(salt)||!/^[a-f0-9]{64}$/.test(secret))throw new Error("登录配置尚未就绪，请稍后重试");
 // 首次切换时沿用唯一旧学习主体，不复制或清空原来的统计与流水。
 const legacy=await db.prepare("SELECT user_id FROM learner WHERE user_id NOT LIKE 'local_%' ORDER BY revision DESC LIMIT 1").first<{user_id:string}>();
 await db.prepare("INSERT OR IGNORE INTO accounts(id,user_id,username,password_hash,salt,session_secret,version) VALUES('default',?,?,?,?,?,1)").bind(legacy?.user_id || "default-user", "admin",hash,salt,secret).run();
 const account=await db.prepare("SELECT * FROM accounts WHERE id='default'").first<Account>();if(!account)throw new Error("无法初始化默认账户");return account;
}
export async function getStudyUser() {
 const token=(await cookies()).get(SESSION_COOKIE)?.value;
 if(!token || !/^\d+\.\d+\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token))return null;
 const account=await getAccount();
 if(!await validSession(token,account.session_secret,account.version))return null;
 return {userId:account.user_id,username:account.username};
}
export async function requireStudyUser(){const user=await getStudyUser();if(!user)redirect("/login");return user;}
export function sameOrigin(request:Request){const origin=request.headers.get("origin");return (!origin||origin===new URL(request.url).origin)&&request.headers.get("sec-fetch-site")!=="cross-site";}
export async function sessionCookie(account:Account,request:Request){
 const host=new URL(request.url).hostname;const secure=!["localhost","127.0.0.1","[::1]"].includes(host);
 return `${SESSION_COOKIE}=${await makeSession(account.session_secret,account.version)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure?"; Secure":""}`;
}
export function clearedSessionCookie(request:Request){const host=new URL(request.url).hostname;return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${!["localhost","127.0.0.1","[::1]"].includes(host)?"; Secure":""}`;}
export async function importAuthorized(request:Request){
 const secret=env.STUDY_IMPORT_SECRET,auth=request.headers.get("authorization")||"";
 if(secret&&auth.startsWith("Bearer ")&&await equalSecret(auth.slice(7),secret))return true;
 return !!await getStudyUser();
}
