import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
export function validateRequest(request, key){
 const fail=()=>{throw Error("Preflight refused: incorrect or missing scoped production key or target confirmation")};
 if(!request||request.action!=="dry-run-only"||request.plan!=="free"||request.region!=="aws-eu-west-1"||request.noPaymentMethod!==true||request.rcSha!=="e5f612da6d548b73c726a85e72659079c98c0d1b")fail();
 if(typeof request.url!=="string"||!/^https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.eu-west-1\.convex\.cloud$/.test(request.url))fail();
 if(typeof key!=="string"||!key.startsWith("prod:")||!key.includes("|"))fail();
 const expected=new URL(request.url).hostname.replace(/\.eu-west-1\.convex\.cloud$/,"");
 const divider=key.indexOf("|");
 if(key.slice(5,divider)!==expected||!key.slice(divider+1).trim())fail();
 return true;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{validateRequest(JSON.parse(readFileSync(process.argv[2],"utf8")),process.env.CONVEX_DEPLOY_KEY);console.log("PASS: user-confirmed Free/Ireland/no-payment flags and exact production key target match. Dashboard billing is not independently queried.")}
 catch{console.error("Refused: missing or mismatched preflight configuration. No key or target credential was printed.");process.exitCode=1}
}
