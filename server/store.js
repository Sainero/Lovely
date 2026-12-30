import { appendFile, readFile } from 'node:fs/promises';

const limits = {
  visit:[], note:[999], favorite:[999,1], mail:[4], secret:[999], game:[], result:[100000000,100000000],
  talk:[], question:[5], answer:[4,3], decision:[1], replay:[], watch:[], change:[], retry:[], play:[],
  cancel:[], abandoned:[], movie:[1,1], end:[600], skip:[600], pause:[600], resume:[600], seek:[600],
  restart:[], pick:[2], ticket:[2], claim:[], back:[9], exit:[], theme:[1], sound:[1], reply:[]
};
export const local = () => !process.env.VERCEL && process.env.LOVELY_LOCAL === '1';
const dbUrl = () => process.env.SUPABASE_URL?.trim().replace(/\/$/,'');
export const available = () => local() || Boolean(/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(dbUrl()) && process.env.SUPABASE_SECRET_KEY);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const within = (n,low,high) => Number.isInteger(n) && low<=n && n<=high;

export function validate(batch) {
  if (!Array.isArray(batch) || !within(batch.length,1,25)) return;
  const rows=[];
  for(const item of batch) {
    if(!item || typeof item.kind!=='string' || !Object.hasOwn(limits,item.kind)) return;
    const {id,visit,seq,time,kind,args}=item;
    if(!uuid.test(id) || !uuid.test(visit) || typeof id!=='string' || typeof visit!=='string'
      || !within(seq,1,1000000) || !within(time,Date.now()-86400000,Date.now()+3600000)) return;
    if(!Array.isArray(args) || args.length!==limits[kind].length || !args.every((v,i)=>within(v,0,limits[kind][i])))return;
    rows.push({id,visit,seq,happened_at:new Date(time).toISOString(),kind,a:args[0]??null,b:args[1]??null});
  }
  return rows;
}

async function database(query, rows) {
  const key=process.env.SUPABASE_SECRET_KEY.trim();
  const headers={apikey:key,'Content-Type':'application/json'};
  if(key.startsWith('eyJ')) headers.Authorization='Bearer '+key;
  if(rows) headers.Prefer='resolution=ignore-duplicates,return=minimal';
  const res=await fetch(dbUrl()+'/rest/v1/lovely_events?'+query,{
    method:rows?'POST':'GET',headers,body:rows?JSON.stringify(rows):undefined,
    signal:AbortSignal.timeout(6000),redirect:'error'
  });
  if(!res.ok) throw Error('Database unavailable');
  if(!rows) return res.json();
}
export async function insert(rows) {
  if(!local()) return database('on_conflict=id',rows);
  await appendFile('events.jsonl',rows.map(r=>JSON.stringify({...r,received_at:new Date().toISOString()})+'\n').join(''));
}
// The cursor follows the database's exact order, including ties within one batch.
// Preserve the original microseconds instead of passing the timestamp through Date.
export function validCursor(value) {
  return value && typeof value.id==='string' && uuid.test(value.id) &&
    within(value.seq,1,1000000) && typeof value.received_at==='string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(value.received_at) &&
    Number.isFinite(Date.parse(value.received_at));
}
export async function history(offset, before) {
  if(!local()) {
    const query=new URLSearchParams({select:'id,visit,seq,happened_at,received_at,kind,a,b',order:'received_at.desc,seq.desc,id.desc',limit:'500'});
    if(before){
      const {received_at:t,seq:s,id}=before;
      query.set('or',`(received_at.lt.${t},and(received_at.eq.${t},seq.lt.${s}),and(received_at.eq.${t},seq.eq.${s},id.lt.${id}))`);
    }else query.set('offset',String(offset));
    return database(query.toString());
  }
  const raw=await readFile('events.jsonl','utf8').catch(e=>{if(e.code==='ENOENT') return '';throw e});
  const all=raw.trim().split('\n').filter(Boolean).map(s=>JSON.parse(s));
  const sorted=[...new Map(all.map(r=>[r.id,r])).values()].reverse();
  if(before){
    const i=sorted.findIndex(r=>r.id===before.id);
    if(i>=0)offset=i+1;
  }
  return sorted.slice(offset,offset+500);
}
