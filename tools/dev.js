import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import handler from '../api/portal.js';
if(process.env.VERCEL)throw Error('Local use only');
process.env.LOVELY_LOCAL='1';
const port=Number(process.env.PORT||4173);
const files={'/':'index.html','/admin':'admin.html'};
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',txt:'text/plain',woff:'font/woff',ttf:'font/ttf',webp:'image/webp',svg:'image/svg+xml'};
createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/gift')req.url='/api/portal?op=gift';
  if(path==='/gift'||path==='/api/portal')return handler(req,res);
  const file=files[path] || path.slice(1);
  if(!/^[a-z0-9-]+\.(?:html|css|js|txt|woff|ttf|webp|svg)$/.test(file)){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',types[file.split('.').pop()]);
  res.setHeader('Cache-Control','no-store');
  try {res.end(await readFile('public/'+file))}
  catch {res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
