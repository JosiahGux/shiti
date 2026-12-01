export const PASSWORD_ITERATIONS = 100000;
const encoder = new TextEncoder();
export const randomHex = (length = 32) => toHex(crypto.getRandomValues(new Uint8Array(length)));
export const toHex = (bytes: Uint8Array | ArrayBuffer) => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
export function fromHex(value: string) { if(!/^(?:[0-9a-f]{2})+$/.test(value)) throw new Error("Invalid hex");return Uint8Array.from(value.match(/../g)!, pair => parseInt(pair,16)); }
export async function passwordHash(password: string, salt: string) {
 const key = await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
 const bits = await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:fromHex(salt),iterations:PASSWORD_ITERATIONS},key,256);
 return toHex(bits);
}
export async function equalSecret(a: string, b: string) {
 const [left,right] = await Promise.all([crypto.subtle.digest("SHA-256",encoder.encode(a)),crypto.subtle.digest("SHA-256",encoder.encode(b))]);
 const x=new Uint8Array(left),y=new Uint8Array(right);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
export async function verifyPassword(password:string,salt:string,expected:string) { return equalSecret(await passwordHash(password,salt),expected); }
async function sessionKey(secret:string,usage:KeyUsage[]) {return crypto.subtle.importKey("raw",fromHex(secret),{name:"HMAC",hash:"SHA-256"},false,usage);}
export async function makeSession(secret:string,version:number,now=Date.now()) {
 const expiry=Math.floor(now/1000)+30*24*60*60;
 const payload=`${version}.${expiry}.${randomHex(16)}`;
 const signature=await crypto.subtle.sign("HMAC",await sessionKey(secret,["sign"]),encoder.encode(payload));
 return `${payload}.${toHex(signature)}`;
}
export async function validSession(token:string,secret:string,version:number,now=Date.now()) {
 if(!/^\d+\.\d+\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token))return false;
 const [v,expiry,nonce,signature]=token.split(".");
 if(Number(v)!==version || Number(expiry)<=Math.floor(now/1000) || Number(expiry)>Math.floor(now/1000)+31*24*60*60)return false;
 return crypto.subtle.verify("HMAC",await sessionKey(secret,["verify"]),fromHex(signature),encoder.encode(`${v}.${expiry}.${nonce}`));
}
