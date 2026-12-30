import { api } from './login.js';
const $=id=>document.getElementById(id);
const clock=t=>new Date(t).toLocaleTimeString('ru-RU');
const day=t=>new Date(t).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'2-digit'});
const money=n=>n.toLocaleString('ru-RU')+' ₽';
const node=(tag,text,cls='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
};
const simple={
  visit:'Открытие подарка',game:'Начало игры',talk:'Открытие разговора',exit:'Выход из разговора',
  replay:'Открытие меню «Переиграть»',watch:'Посмотреть ещё раз',change:'Изменить решение',
  retry:'Начать разговор заново',play:'Сыграть ещё раз',cancel:'Выход из меню повтора',
  abandoned:'Новая попытка отменена',restart:'Ролик запущен с начала',claim:'Выигрыш получен',
  reply:'Открытие формы «Мой ответ»'
};
const letters=['note','favorite','mail','secret'];
const games=['game','result','play','pick','ticket','claim'];
const category=k=>letters.includes(k)?'letters':games.includes(k)?'games':
  ['visit','theme','sound'].includes(k)?'general':'conversation';
let entries=[], catalog, loading=false,more=false,epoch=0;
function describe({kind:k,a,b}){
  if(Object.hasOwn(simple,k))return simple[k];
  switch(k){
    case 'question':return a===5?'Открыт главный вопрос':'Вопрос '+(a+1)+' · '+catalog.questions[a].prompt;
    case 'answer':return 'Ответ '+(a+1)+' · '+option(a,b);
    case 'decision':return 'Решение · '+catalog.choices[a];
    case 'back':return 'Назад · '+(a<5?'из вопроса '+(a+1):a===5?'от главного вопроса':'после решения');
    case 'movie':return (b?'Повтор финала':'Запуск финала')+' · '+catalog.choices[a];
    case 'end':return 'Ролик дошёл до конца';
    case 'skip':return 'Ролик закрыт на '+a+' с';
    case 'seek':return 'Перемотка на '+a+' с';
    case 'pause':return 'Пауза на '+a+' с';
    case 'resume':return 'Продолжение с '+a+' с';
    case 'pick':return 'Выбор билета · '+catalog.tickets[a];
    case 'ticket':return 'Билет подтверждён · '+catalog.tickets[a];
    case 'note':return 'Открыта записка № '+a;
    case 'favorite':return 'Записка № '+a+(b?' добавлена в избранное':' убрана из избранного');
    case 'mail':return a===4?'Открыто последнее письмо':'Открыт конверт № '+(a+1);
    case 'result':return 'Игра завершена · счёт '+a+' · выигрыш '+money(b);
    case 'secret':return 'Найден секрет № '+a;
    case 'theme':return a?'Ночная тема':'Дневная тема';
    case 'sound':return a?'Звук включён':'Звук выключен';
    default:return 'Событие';
  }
}
function option(q,b){return b===3?'Свой ответ (текст скрыт)':catalog.questions[q].options[b]}
function render(){
  const selected=$('visit').value, filter=$('filter').value;
  const rows=entries.filter(e=>!selected||e.visit===selected);
  const ofKind=k=>rows.filter(e=>e.kind===k);
  const stats=[
    [new Set(rows.map(r=>r.visit)).size,'Посещений'],
    [new Set(ofKind('note').map(e=>e.a)).size,'Разных записок'],
    [ofKind('decision').length,'Решений'],
    [ofKind('movie').filter(r=>r.b===1).length+ofKind('restart').length,'Повторов ролика']
  ];
  $('stats').replaceChildren(...stats.map(([value,title])=>{
    const el=node('div',title,'metric');el.prepend(node('strong',value));return el;
  }));
  const items=rows.filter(e=>!filter||category(e.kind)===filter);
  const timeline=document.createDocumentFragment();
  for(const entry of items){
    const time=node('time',clock(entry.happened_at));
    time.append(node('small',day(entry.happened_at)));
    const desc=node('div',describe(entry),['answer','decision','ticket'].includes(entry.kind)?'important':'');
    const el=node('div','','entry');el.append(time,desc);timeline.append(el);
  }
  $('timeline').replaceChildren(items.length?timeline:node('p','Событий пока нет.'));
  const steps=document.createDocumentFragment();
  if(catalog){
    const questions=catalog.questions.map(q=>q.prompt).concat('Главное решение','Подтверждённый билет');
    const ordered=rows.slice().reverse();
    questions.forEach((prompt,i)=>{
      const values=ordered.filter(r=>i<5?r.kind==='answer'&&r.a===i:r.kind===(i===5?'decision':'ticket'))
        .map(r=>i<5?option(i,r.b):i===5?catalog.choices[r.a]:catalog.tickets[r.a]);
      if(!values.length)return;
      const el=node('div','','step');el.append(node('strong',i<5?(i+1)+'. '+prompt:prompt),node('p',values.join(' → ')));
      steps.append(el);
    });
  }
  $('steps').replaceChildren(steps.childNodes.length?steps:node('p','Здесь появятся выбранные варианты.'));
}
function updateVisits(){
  const value=$('visit').value;
  const sessions=new Map();
  entries.forEach(e=>sessions.set(e.visit,e.happened_at));
  $('visit').replaceChildren(new Option('Все посещения',''));
  for(const [id,t] of sessions)$('visit').add(new Option(day(t)+' · '+clock(t),id));
  if(sessions.has(value))$('visit').value=value;
}
function lock(){
  epoch++;entries=[];catalog=null;more=false;
  $('board').hidden=true;$('auth').hidden=false;document.body.classList.add('gate');
  updateVisits();render();
}
async function load(append=false){
  if(loading)return;
  loading=true;
  const current=epoch;
  try{
    const result=await api('history',{offset:append?entries.length:0});
    if(current!==epoch)return;
    $('auth').hidden=true;$('board').hidden=false;document.body.classList.remove('gate');
    catalog=result.catalog;
    const merged=append?[...entries,...result.rows]:result.rows;
    entries=[...new Map(merged.map(r=>[r.id,r])).values()].sort((a,b)=>
      Date.parse(b.happened_at)-Date.parse(a.happened_at)||b.seq-a.seq);
    more=result.rows.length===500;
    $('older').hidden=!more;
    $('info').textContent=result.storage==='none'?'База не подключена. Добавь переменные Supabase и выполни supabase.sql.':
      (result.storage==='local'?'Тестовый журнал на компьютере':'Supabase')+' · обновлено в '+clock(Date.now())+
      ' · загружено '+entries.length+(more?' · есть более ранние события':'')+
      (append?' · автообновление приостановлено':' · обновление каждые 15 с');
    updateVisits();render();
  }catch(e){
    if(current!==epoch)return;
    if(e.status===401){lock();return}
    const msg='Нет связи с журналом. Проверь подключение, ключи Vercel и таблицу Supabase.';
    $($('board').hidden?'message':'info').textContent=msg;
  }finally{loading=false}
}
$('visit').onchange=render;$('filter').onchange=render;
$('refresh').onclick=()=>load();$('older').onclick=()=>load(true);
$('logout').onclick=async()=>{
  try{await api('logout-admin');lock()}catch{$('info').textContent='Не удалось выйти. Попробуй ещё раз.'}
};
window.addEventListener('signed-in',()=>load());
window.addEventListener('pageshow',e=>{if(e.persisted){lock();load()}});
setInterval(()=>{if(!document.hidden&&!$('board').hidden&&entries.length<=500)load()},15000);
load();
