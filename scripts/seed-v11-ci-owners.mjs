import {readFileSync} from "node:fs";
import {randomBytes,createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
const env=readFileSync(".env.local","utf8");
if(!/^(?:VITE_)?CONVEX_URL=http:\/\/(?:127\.0\.0\.1|localhost):\d+\/?\s*$/m.test(env)||process.env.CONVEX_DEPLOY_KEY)throw Error("Only disposable loopback allowed");
const codes=Array.from({length:4},()=>randomBytes(24).toString("hex"));
for(const code of codes)execFileSync("npx",["convex","run","admission:issueOwnerCode",JSON.stringify({digest:createHash("sha256").update(code).digest("hex")})],{stdio:"pipe"});
process.stdout.write(codes.join(","));
