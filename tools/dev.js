import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import handler from '../api/portal.js';
if(process.env.VERCEL)throw Error('Local use only');
process.env.LOVELY_LOCAL='1';
const port=Number(process.env.PORT||4173);
const files={'/':'index.html','/admin':'admin.html','/base.css':'base.css','/admin.js':'admin.js','/login.js':'login.js','/robots.txt':'robots.txt'};
const types={html:'text/html',css:'text/css',js:'text/javascript',txt:'text/plain'};
createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/gift')req.url='/api/portal?op=gift';
  if(path==='/gift'||path==='/api/portal')return handler(req,res);
  if(!Object.hasOwn(files,path)){res.writeHead(404);return res.end()}
  const file=files[path];
  res.setHeader('Content-Type',types[file.split('.').pop()]+'; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  res.end(await readFile('public/'+file));
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
