// 用法：node scripts/import-questions.mjs data/your-bank.json [--url https://你的网址] [--replace-demo]
// 服务令牌仅从环境变量读取，绝不输出或写入文件。
import {readFile} from "node:fs/promises";
const args=process.argv.slice(2),file=args[0],urlIndex=args.indexOf("--url");
if(!file){console.error("用法：node scripts/import-questions.mjs 文件.json [--url 网站地址] [--replace-demo]");process.exit(1);}
const url=urlIndex>=0?args[urlIndex+1]:"http://127.0.0.1:5178";
const token=process.env.SITES_SERVICE_TOKEN;
const importSecret=process.env.STUDY_IMPORT_TOKEN;
if(!url || (!url.startsWith("https://")&&!url.startsWith("http://127.0.0.1:")&&!url.startsWith("http://localhost:")))throw new Error("云端导入地址必须使用 HTTPS");
const bank=JSON.parse(await readFile(file,"utf8"));
const {bankSchema}=await import("../lib/validation.ts");bankSchema.parse(bank);
if(!url.includes("127.0.0.1")&&!url.includes("localhost")&&!importSecret)throw new Error("云端导入需要 STUDY_IMPORT_TOKEN 独立导入密钥，请仅注入当前进程环境");
for(let i=0;i<bank.length;i+=80){
 const response=await fetch(`${url.replace(/\/$/,"")}/api/questions/import`,{method:"POST",redirect:"error",headers:{"Content-Type":"application/json",...(token?{"OAI-Sites-Authorization":`Bearer ${token}`}:{ }),...(importSecret?{"Authorization":`Bearer ${importSecret}`}:{})},body:JSON.stringify({questions:bank.slice(i,i+80),replaceDemo:i===0&&args.includes("--replace-demo")})});
 if(!response.ok)throw new Error(`第 ${Math.floor(i/80)+1} 批导入失败 (${response.status})：${await response.text()}`);
 console.log(`已导入 ${Math.min(i+80,bank.length)} / ${bank.length} 道题`);
}
