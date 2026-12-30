export async function api(op,data={}) {
  const res=await fetch('/api/portal?op='+op,{
    method:'POST', headers:{'Content-Type':'application/json','X-Lovely':'1'},body:JSON.stringify(data)
  });
  const result=await res.json().catch(()=>({}));
  if(!res.ok){
    let message=result.error==='config'?'Сайт ещё не настроен. Проверь переменные Vercel.':
      res.status===401?'Проверь пароль и попробуй снова.':res.status===429?'Слишком много попыток. Попробуй через минуту.':
      'Сервис недоступен. Повтори попытку позже.';
    const error=new Error(message); error.status=res.status;throw error;
  }
  return result;
}
const form=document.querySelector('#login');
const admin=!document.querySelector('#share');
form.onsubmit=async e=>{
  e.preventDefault();
  const button=form.querySelector('button');
  const message=document.querySelector('#message');
  message.textContent='';button.disabled=true;
  try{
    const {consent}=await api(admin?'admin':'guest',{
      password:document.querySelector('#password').value,
      share:document.querySelector('#share')?.checked===true
    });
    form.reset();
    if(admin)window.dispatchEvent(new Event('signed-in'));
    else{
      try{
        sessionStorage.removeItem('lovelyConsent');
        if(consent!=='off')sessionStorage.setItem('lovelyConsent',consent);
      }catch{}
      location.replace('/gift');
    }
  }catch(err){
    message.textContent=err.status?err.message:'Не удалось подключиться. Проверь интернет.';
  }finally{button.disabled=false}
};
