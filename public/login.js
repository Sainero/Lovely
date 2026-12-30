let channel;
try{
  channel=new BroadcastChannel('lovely-access');
  channel.onmessage=({data})=>{
    if(data==='close-admin')window.dispatchEvent(new Event('guest-login'));
  };
}catch{/* No cross-tab notifications on older browsers. */}

export async function api(op,data={}) {
  const res=await fetch('/api/portal?op='+op,{
    method:'POST', headers:{'Content-Type':'application/json','X-Lovely':'1'},
    body:JSON.stringify(data), cache:'no-store', redirect:'error', signal:AbortSignal.timeout(18000)
  });
  const result=await res.json().catch(()=>({}));
  if(!res.ok){
    let message=result.error==='config'?'Сайт ещё не настроен. Проверь переменные Vercel.':
      res.status===401?'Пароль не подошёл. Проверь его и попробуй снова.':res.status===429?'Слишком много попыток. Попробуй через минуту.':
      'Сервис недоступен. Повтори попытку позже.';
    const error=new Error(message); error.status=res.status;throw error;
  }
  if(op==='logout-admin'||(op==='login'&&result.role==='guest'))channel?.postMessage('close-admin');
  return result;
}

const form=document.querySelector('#login');
if(form) {
  const submit=form.querySelector('button[type=submit]');
  const reveal=document.querySelector('#reveal');
  const field=document.querySelector('#password');
  const message=document.querySelector('#message');
  const share=document.querySelector('#share');
  function visible(on){
    field.type=on?'text':'password';
    reveal.setAttribute('aria-label',on?'Скрыть пароль':'Показать пароль');
    reveal.setAttribute('aria-pressed',String(on));
  }
  reveal.onclick=()=>visible(field.type==='password');
  function clearError(){
    field.removeAttribute('aria-invalid');
    message.textContent='';
  }
  field.addEventListener('input',clearError);
  window.addEventListener('pageshow',e=>{
    share.checked=false;
    if(e.persisted){form.reset();visible(false);clearError();submit.disabled=false;form.removeAttribute('aria-busy')}
  });
  form.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    clearError();
    visible(false);
    submit.disabled=true;
    form.setAttribute('aria-busy','true');
    try{
      const {role,consent}=await api('login',{password:field.value,share:share.checked});
      if(!['admin','guest'].includes(role))throw Error();
      try{
        sessionStorage.removeItem('lovelyConsent');
        if(role==='guest'&&share.checked&&consent&&consent!=='off')sessionStorage.setItem('lovelyConsent',consent);
      }catch{/* Sharing stays disabled if the browser blocks storage. */}
      form.reset();
      location.replace(role==='admin'?'/admin':'/gift');
    }catch(err){
      submit.disabled=false;
      form.removeAttribute('aria-busy');
      message.textContent=err.status?err.message:'Не удалось подключиться. Проверь интернет.';
      if(err.status===401){
        field.setAttribute('aria-invalid','true');
        field.focus();field.select();
      }
    }
  };
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const snow=document.querySelector('.snow');
    for(let i=0;i<38;i++){
      const flake=document.createElement('i');
      flake.style.cssText='left:'+Math.random()*100+'%;--size:'+(1+Math.random()*3)+'px;animation-duration:'+(7+Math.random()*12)+'s;animation-delay:-'+Math.random()*20+'s';
      snow.append(flake);
    }
  }
}
