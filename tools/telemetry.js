// Embedded in the protected HTML during packing. No input values or DOM text enter the queue.
export function setupJournal() {
  const noop=()=>{};
  if(location.protocol==='file:' || location.pathname!=='/gift')return noop;
  const panel=document.createElement('div');
  panel.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:12px;padding:15px 10px 24px;font:13px system-ui;color:inherit';
  const status=document.createElement('span');
  panel.append(status);
  document.getElementById('secretsButton').closest('footer').after(panel);
  const post=(op,data={})=>fetch('/api/portal?op='+op,{
    method:'POST',headers:{'Content-Type':'application/json','X-Lovely':'1'},body:JSON.stringify(data),keepalive:true
  });
  const button=(title,action)=>{
    const el=document.createElement('button');
    el.type='button';el.textContent=title;el.onclick=action;el.style.cssText='font:inherit;color:inherit;text-decoration:underline;padding:9px';
    panel.append(el);return el;
  };
  let consent='';
  try{consent=sessionStorage.getItem('lovelyConsent')||''}catch{}
  const queue=[];
  let seq=0,timer,busy=false;
  function stop(){
    consent='';queue.length=0;clearTimeout(timer);
    try{sessionStorage.removeItem('lovelyConsent')}catch{}
    status.textContent='История не отправляется';
    stopButton.hidden=true;
  }
  const stopButton=button('Отключить отправку',()=>{
    stop();post('stop').catch(()=>{});
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  button('Выйти',async()=>{
    stop();
    try{if((await post('logout')).ok){location.replace('/');return}}catch{}
    status.textContent='Не удалось выйти. Проверь интернет и повтори.';
  });
  if(!consent || !crypto.randomUUID){stop();return noop}
  status.textContent='Автор видит ответы и действия';
  const visit=crypto.randomUUID();
  async function flush(){
    if(!consent||busy||!queue.length)return;
    busy=true;
    const batch=queue.slice(0,25);
    try{
      const r=await post('events',{batch,consent});
      if(r.ok)queue.splice(0,batch.length);
      else if([401,403].includes(r.status))stop();
      else if(r.status===400)queue.splice(0,batch.length);
    }catch{}finally{
      busy=false;
      if(queue.length && consent)timer=setTimeout(flush,queue[0]===batch[0]?4000:100);
    }
  }
  const log=(kind,...args)=>{
    if(!consent || queue.length>=500)return;
    queue.push({id:crypto.randomUUID(),visit,seq:++seq,time:Date.now(),kind,args});
    if(queue.length===1)timer=setTimeout(flush,300);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  window.addEventListener('pagehide',flush);
  window.addEventListener('online',flush);
  log('visit');
  return log;
}
