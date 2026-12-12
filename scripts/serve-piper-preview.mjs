// Private HTTPS LAN preview. Never bind 0.0.0.0, public IP, or expose a tunnel.
import https from 'node:https';import fs from 'node:fs';import path from 'node:path';import {networkInterfaces} from 'node:os';
const [host,cert,key]=process.argv.slice(2),port=8443;
function privateIP(ip){return /^10\.\d+\.\d+\.\d+$/.test(ip)||/^192\.168\.\d+\.\d+$/.test(ip)||/^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(ip)}
if(!host||!privateIP(host)||!Object.values(networkInterfaces()).flat().some(n=>n?.address===host))throw Error('Choose a private LAN IPv4 assigned to this computer.');
const root=fs.realpathSync('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
https.createServer({cert:fs.readFileSync(cert),key:fs.readFileSync(key)},(req,res)=>{try{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
 const url=new URL(req.url,'https://'+host+':'+port),relative=decodeURIComponent(url.pathname).replace(/^\/+/,''),file=path.resolve(root,relative||'index.html');
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()||!fs.realpathSync(file).startsWith(root+path.sep)){res.writeHead(404);res.end();return}
 const size=fs.statSync(file).size;
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res)
 }catch{res.writeHead(400);res.end()}}).listen(port,host,()=>console.log('PRIVATE TEST: https://'+host+':'+port+'/ (Ctrl+C to stop; no Convex, no tunnel)'));
