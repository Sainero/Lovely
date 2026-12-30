import { test, after, before } from 'node:test';
import { strict as assert } from 'node:assert';
import { randomUUID, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Script } from 'node:vm';
import handler from '../api/portal.js';
import { unpack, labels } from '../server/gift.js';
import { instrument } from '../tools/instrument.js';
import { validate } from '../server/store.js';

const server=createServer(handler);
const env=process.env;
let base;
before(async()=>{
  env.VERCEL='1';
  env.GIFT_PASSWORD=randomBytes(16).toString('hex');
  env.ADMIN_PASSWORD=randomBytes(20).toString('hex');
  delete env.SUPABASE_URL;
  delete env.SUPABASE_SECRET_KEY;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port+'/api/portal?op=';
});
after(()=>server.close());
function post(op,data={},cookie=''){
  return fetch(base+op,{method:'POST',headers:{cookie,'content-type':'application/json','x-lovely':'1'},body:JSON.stringify(data)});
}
function cookie(response){
  const value=response.headers.getSetCookie()[0];
  assert.match(value,/HttpOnly; SameSite=Strict; .*Secure/);
  return value.split(';')[0];
}
function sample(){
  return {id:randomUUID(),visit:randomUUID(),seq:1,time:Date.now(),kind:'answer',args:[0,1]};
}
test('Пакет распаковывается, сценарий валиден и соответствует исходному файлу',()=>{
  const text=gunzipSync(unpack()).toString();
  const file='50-prichin-KROLL-Finale (5).html';
  if(existsSync(file))assert.ok(text===instrument(readFileSync(file,'utf8')),'Снова запусти npm run pack:gift');
  new Script(text.split('</script><script>')[1].split('</script>')[0]);
  assert.equal(labels().choices.length,2);
  assert.equal(labels().questions.length,5);
  assert.equal(labels().tickets.length,3);
  assert.equal(text.includes(env.GIFT_KEY),false);
});
test('Запросы с текстом и недопустимыми полями не попадают в журнал',()=>{
  const valid=sample();
  assert.equal(validate([{...valid,args:[1,'private']}]),undefined);
  assert.equal(validate([{...valid,kind:'toString'}]),undefined);
  assert.equal(validate([{...valid,args:[5,0]}]),undefined);
  assert.equal(validate(Array(26).fill(valid)),undefined);
  const rows=validate([{...valid,args:[2,3],message:'private'}]);
  assert.equal(rows[0].b,3);
  assert.equal('message' in rows[0],false);
});
test('Доступ разделён, ключи не попадают в HTML, без базы отправка отключена',async()=>{
  assert.equal((await fetch(base+'gift',{redirect:'manual'})).status,303);
  assert.equal((await post('guest',{password:'invalid'})).status,401);
  assert.equal((await post('history')).status,401);
  const guest=await post('guest',{password:env.GIFT_PASSWORD,share:true});
  const session=cookie(guest);
  assert.equal((await guest.json()).consent,'off');
  assert.equal((await post('history',{},session)).status,401);
  const page=await fetch(base+'gift',{headers:{cookie:session}});
  assert.equal(page.status,200);
  assert.match(page.headers.get('cache-control'),/no-store/);
  assert.ok((await page.text()).includes('id="gift-data"'));
  const admin=cookie(await post('admin',{password:env.ADMIN_PASSWORD}));
  assert.equal((await (await post('history',{},admin)).json()).storage,'none');
  assert.equal((await fetch(base+'gift',{redirect:'manual',headers:{cookie:admin}})).status,303);
  assert.equal((await post('history',{},admin.slice(0,-2)+'xx!')).status,401);
});
test('Согласие, запись, чтение истории и отключение отправки через имитацию Supabase',async()=>{
  const original=globalThis.fetch;
  env.SUPABASE_URL='https://test-only.supabase.co';
  env.SUPABASE_SECRET_KEY='sb_secret_test';
  const recorded=[];
  globalThis.fetch=async (url,options)=>{
    if(!String(url).startsWith(env.SUPABASE_URL+'/rest/v1/lovely_events?'))return original(url,options);
    assert.equal(options.headers.apikey,env.SUPABASE_SECRET_KEY);
    if(options.method==='POST'){
      recorded.push(...JSON.parse(options.body));
      return new Response(null,{status:201});
    }
    return Response.json(recorded);
  };
  try{
    const batch=[sample()];
    const off=cookie(await post('guest',{password:env.GIFT_PASSWORD}));
    assert.equal((await post('events',{batch,consent:'off'},off)).status,403);
    const on=await post('login',{password:env.GIFT_PASSWORD,share:true});
    const session=cookie(on);
    const {consent}=await on.json();
    assert.equal((await post('events',{batch,consent:'off'},session)).status,403);
    assert.equal((await post('events',{batch,consent},session)).status,200);
    const stopped=cookie(await post('stop',{},session));
    assert.equal((await post('events',{batch,consent},stopped)).status,403);
    const adminLogin=await post('login',{password:env.ADMIN_PASSWORD,share:true});
    assert.deepEqual(await adminLogin.json(),{role:'admin',consent:'off'});
    const admin=cookie(adminLogin);
    const report=await (await post('history',{},admin)).json();
    assert.equal(report.rows.length,1);
    assert.equal(report.rows[0].id,batch[0].id);
    assert.equal((await post('history',{before:{id:batch[0].id,seq:1,received_at:'invalid'}},admin)).status,400);
    assert.equal((await post('history',{before:{id:batch[0].id,seq:1,received_at:'2026-01-02T03:04:05.123456+00:00'}},admin)).status,200);
  }finally{globalThis.fetch=original}
});
test('Один вход для обеих ролей. Предыдущий сеанс другой роли завершается',async()=>{
  assert.equal((await post('login',{password:'wrong',role:'admin'})).status,401);
  const owner=await post('login',{password:env.ADMIN_PASSWORD,share:true});
  assert.deepEqual(await owner.json(),{role:'admin',consent:'off'});
  const author=cookie(owner);
  assert.match(owner.headers.getSetCookie()[1],/^__Host-lovely_guest=; .*Max-Age=0/);
  const guest=await post('login',{password:env.GIFT_PASSWORD,role:'admin'},author);
  assert.deepEqual(await guest.json(),{role:'guest',consent:'off'});
  assert.match(guest.headers.getSetCookie()[1],/^__Host-lovely_admin=; .*Max-Age=0/);
  assert.equal((await post('history',{},cookie(guest))).status,401);
  assert.equal((await post('admin',{password:env.GIFT_PASSWORD})).status,401);
  assert.equal((await post('guest',{password:env.ADMIN_PASSWORD})).status,401);
});
