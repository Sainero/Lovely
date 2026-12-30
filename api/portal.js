import { createHash, createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { unpack, labels } from '../server/gift.js';
import { available, local, validate, insert, history, validCursor } from '../server/store.js';

const digest = s=>createHash('sha256').update(s).digest();
const equals = (a,b)=>typeof a==='string' && typeof b==='string' && timingSafeEqual(digest(a),digest(b));
const password = admin=>admin?process.env.ADMIN_PASSWORD:process.env.GIFT_PASSWORD;
const name = admin=> (local()?'':'__Host-') + (admin?'lovely_admin':'lovely_guest');
function sign(admin,value){
  return createHmac('sha256',process.env.GIFT_KEY).update(JSON.stringify([name(admin),password(admin),value])).digest('base64url');
}
function session(req,admin){
  const prefix=name(admin)+'=';
  const raw=(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(prefix))?.slice(prefix.length);
  if(!raw) return;
  const [expires,consent,sig]=raw.split('.');
  if(Number(expires)>Date.now() && equals(sign(admin,expires+'.'+consent),sig))return consent;
}
function cookie(res,admin,consent){
  const ttl=admin?14400:86400;
  const msg=(Date.now()+ttl*1000)+'.'+consent;
  const token=consent?msg+'.'+sign(admin,msg):'';
  const line=name(admin)+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(consent?ttl:0)+(local()?'':'; Secure');
  res.setHeader('Set-Cookie',[...(res.getHeader('Set-Cookie')||[]),line]);
}
const attempts=new Map();
async function bodyOf(req){
  if(Number(req.headers['content-length'])>16000) return;
  if(req.body!==undefined)return typeof req.body==='string'?JSON.parse(req.body):req.body;
  let raw='';
  req.setEncoding('utf8');
  for await (const chunk of req){raw+=chunk;if(raw.length>16000)return}
  return JSON.parse(raw);
}
export default async function handler(req,res) {
  const json=(status,obj={})=>{
    res.statusCode=status;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
  };
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  try {
    const url=new URL(req.url,'http://localhost');
    const op=req.query?.op || url.searchParams.get('op');
    const admin=op==='admin'||op==='history'||op==='logout-admin';
    if(!/^[\w-]{43}$/.test(process.env.GIFT_KEY||'') || !(password(false)?.length>=12)
      || !(password(true)?.length>=16) || equals(password(true),password(false))) return json(503,{error:'config'});
    if(op==='gift' && req.method==='GET'){
      if(!session(req,false)){res.writeHead(303,{Location:'/'});return res.end()}
      const data=unpack();
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.setHeader('Content-Encoding','gzip');
      res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; media-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
      return res.end(data);
    }
    if(req.method!=='POST' || !/^application\/json\b/i.test(req.headers['content-type']||'') ||
       req.headers['x-lovely']!=='1' || (req.headers.origin && req.headers.origin!==(local()?'http':'https')+'://'+req.headers.host))
      return json(403);
    let data;
    try{data=await bodyOf(req)}catch{return json(400)}
    if(!data || typeof data!=='object')return json(400);
    if(op==='login'||op==='guest'||op==='admin'){
      const ip=req.headers['x-real-ip']||req.socket?.remoteAddress||'unknown';
      const key=String(ip);
      const now=Date.now();
      if(attempts.size>2000)attempts.clear();
      const last=attempts.get(key);
      if(last?.until>now && last.count>=10)return json(429);
      // Check both secrets on the server. Older login forms remain role-specific.
      const isAdmin=equals(data.password,password(true)) && op!=='guest';
      const isGuest=equals(data.password,password(false)) && op!=='admin';
      if(!isAdmin&&!isGuest){
        attempts.set(key,last?.until>now?{...last,count:last.count+1}:{until:now+60000,count:1});
        return json(401);
      }
      attempts.delete(key);
      const consent=isGuest && available() && data.share===true ?randomUUID():'off';
      cookie(res,isAdmin,consent);
      cookie(res,!isAdmin,null);
      return json(200,{role:isAdmin?'admin':'guest',consent});
    }
    const token=session(req,admin);
    if(!token)return json(401);
    if(op==='logout'||op==='logout-admin'){cookie(res,admin,null);return json(200)}
    if(op==='stop'){cookie(res,false,'off');return json(200)}
    if(op==='history'){
      if(!available())return json(200,{storage:'none',rows:[]});
      const offset=data.offset??0;
      if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)return json(400);
      if(data.before!=null && !validCursor(data.before))return json(400);
      return json(200,{storage:local()?'local':'Supabase',catalog:labels(),rows:await history(offset,data.before)});
    }
    if(op==='events'){
      if(!available() || token==='off' || !equals(data.consent,token)) return json(403);
      const rows=validate(data.batch);
      if(!rows)return json(400);
      await insert(rows);
      return json(200);
    }
    return json(404);
  }catch{ return json(503,{error:'unavailable'}) }
}
