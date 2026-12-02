import {createServer, request} from "node:http";
import {createReadStream, existsSync, statSync} from "node:fs";
import {resolve, sep, extname} from "node:path";

const port=Number(process.env.PORT || 5188);
const base=resolve(import.meta.dirname,"dist");
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml"};
if(!existsSync(resolve(base,"index.html"))) throw Error("Run npm run build first, or use the prebuilt release.");

const server=createServer((req,res)=>{
  try {
    const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    if(pathname==="/api"||pathname.startsWith("/api/")||pathname==="/healthz"){
      const upstream=request({hostname:"127.0.0.1",port:Number(process.env.API_PORT||5190),path:req.url,method:req.method,headers:{...req.headers,host:`127.0.0.1:${process.env.API_PORT||5190}`}},(response)=>{
        res.writeHead(response.statusCode||502,response.headers);response.pipe(res);
      });
      upstream.on("error",()=>{if(!res.headersSent)res.writeHead(503,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify({error:"Shared API is unavailable"}));});
      req.pipe(upstream);return;
    }
    const file=resolve(base,"."+pathname+(pathname==="/"?"index.html":""));
    if(!file.startsWith(base+sep)||!Object.hasOwn(types,extname(file))||!existsSync(file)||!statSync(file).isFile()){
      res.writeHead(404).end("Not found");return;
    }
    res.writeHead(200,{"Content-Type":types[extname(file)],"X-Content-Type-Options":"nosniff","Cache-Control":"no-store"});
    if(req.method==="HEAD")res.end();else createReadStream(file).pipe(res);
  }catch{res.writeHead(400).end("Bad request");}
});
server.on("error",(error)=>{
  console.error(error.code==="EADDRINUSE" ? `Port ${port} is already in use. Open the existing instance or set PORT to another value.` : error.message);
  process.exitCode=1;
});
server.listen(port,"127.0.0.1",()=>console.log("IP3 Opportunity Intelligence: http://127.0.0.1:"+port+"/"));
