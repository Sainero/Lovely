import {api} from './login.js';
const $=id=>document.getElementById(id);
function el(tag,cls='',text=''){
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=text;
  return node;
}
const glyphs={
  post:'M2 9l10-7 10 7v12H2z M2 9l10 7 10-7M2 21l7-7m6 0 7 7 M12 11c-2-1-4-3-3-4s2-1 3 0c1-1 2-1 3 0s-1 3-3 4',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2zM7 3v4m10-4v4M3 10h18m-14 4h2m3 0h2m-7 3h2',
  refresh:'M20 5v6h-6M4 19v-6h6M4.6 8.5A8 8 0 0 1 20 11M4 13a8 8 0 0 0 15.4 2.5',
  logout:'M10 3H5q-2 0-2 2v14q0 2 2 2h5m5-15 6 6-6 6m6-6H8',
  heart:'M12 21S2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-10 13-10 13Z',
  down:'M6 9l6 6 6-6',
  bubble:'M12 3a10 9 0 0 0-8.6 13.6L2 21l5.5-1.1A10 9 0 1 0 12 3z M8 10h8m-8 4h4',
  film:'M3 5h18v14H3z M3 9h18M8 5l3 4m3-4 3 4M10 12l4 2-4 2z',
  play:'M10 8l6 4-6 4z M12 2a10 10 0 1 0 .1 0z',
  clock:'M12 2a10 10 0 1 0 .1 0z M12 6v6l4 2',
  search:'M10 3a7 7 0 1 0 .1 0z M15 15l6 6',
  sort:'M8 5v14l-4-4M8 19l4-4M13 5h8m-8 4h6m-6 4h4',
  entry:'M2 12h12m-5-5 5 5-5 5M14 3h5q2 0 2 2v14q0 2-2 2h-5',
  mail:'M3 5h18v14H3z M3 6l9 7 9-7',
  change:'M3 8h17l-4-4m5 12H4l4 4',
  check:'M12 2a10 10 0 1 0 .1 0z M7 12l3 3 7-7',
  game:'M8 6h8c4 0 5 4 6 11-1 4-4 3-7-1H9c-3 4-6 5-7 1C3 10 4 6 8 6zM6 11h4m-2-2v4m7-1h.1m2-2h.1',
  ticket:'M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 1 0 0-6zM14 5v2m0 4v2m0 4v2',
  note:'M5 3h14v12l-6 6H5zM13 21v-6h6M9 8h6m-6 3h4',
  star:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z',
};
function icon(key){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',glyphs[key]||glyphs.clock);svg.append(path);return svg;
}
function mark(name,color=''){
  const m=el('span','mark tone '+color);m.append(icon(name));return m;
}
document.querySelectorAll('[data-icon]').forEach(n=>n.replaceWith(icon(n.dataset.icon)));
const dateFmt=new Intl.DateTimeFormat('ru-RU',{year:'numeric',month:'long',day:'numeric'});
const shortFmt=new Intl.DateTimeFormat('ru-RU',{month:'short',day:'numeric'});
const timeFmt=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const day=t=>dateFmt.format(new Date(t));
const clock=t=>timeFmt.format(new Date(t));
const short=t=>shortFmt.format(new Date(t));
const stamp=t=>short(t)+' · '+clock(t);
const money=n=>n.toLocaleString('ru-RU')+' ₽';
const capitalize=s=>s[0].toLocaleUpperCase('ru')+s.slice(1);
$('timezone').textContent='Часовой пояс · '+Intl.DateTimeFormat().resolvedOptions().timeZone;
const groups={
  letters:['note','favorite','mail','secret'],
  games:['game','result','play','pick','ticket','claim'],
  general:['visit','theme','sound'],
  movies:['movie','restart','pause','resume','skip','seek','end','watch'],
  answers:['answer','decision']
};
const labels={
  visit:'Открытие подарка',game:'Начало игры',talk:'Открытие разговора',exit:'Выход из разговора',
  replay:'Меню «Переиграть»',watch:'Посмотреть ещё раз',change:'Изменить решение',
  retry:'Начать разговор заново',play:'Сыграть ещё раз',cancel:'Выход из меню повтора',
  abandoned:'Новая попытка отменена',restart:'Ролик запущен с начала',claim:'Выигрыш получен',
  reply:'Открытие формы «Мой ответ»'
};
const group=k=>Object.keys(groups).find(g=>groups[g].includes(k))||'conversation';
const matchGroup=(g,k)=>!g||g===group(k)||(g==='conversation'&&['answers','movies'].includes(group(k)));
let all=[],catalog,sessions,selected=[],display=80,oldest=false,leaving=false,busy=false,pending=false,locked=false,cap=3000;
const option=(q,b)=>b===3?'Свой ответ (текст скрыт)':catalog.questions[q].options[b];
function describe({kind:k,a,b}){
  if(Object.hasOwn(labels,k))return [labels[k]];
  switch(k){
    case 'question':return a===5?['Открыт главный вопрос']:['Вопрос '+(a+1),capitalize(catalog.questions[a].prompt)];
    case 'answer':return ['Ответ '+(a+1),option(a,b)];
    case 'decision':return ['Решение',catalog.choices[a]];
    case 'back':return ['Назад',a<5?'Из вопроса '+(a+1):a===5?'От главного вопроса':'После решения'];
    case 'movie':return [b?'Повтор финала':'Запуск финала',catalog.choices[a]];
    case 'end':return ['Ролик дошёл до конца'];
    case 'skip':return ['Ролик закрыт на '+a+' с'];
    case 'seek':return ['Перемотка на '+a+' с'];
    case 'pause':return ['Пауза на '+a+' с'];
    case 'resume':return ['Продолжение с '+a+' с'];
    case 'pick':return ['Выбор билета',catalog.tickets[a]];
    case 'ticket':return ['Билет подтверждён',catalog.tickets[a]];
    case 'note':return ['Открыта записка № '+a];
    case 'favorite':return ['Записка № '+a+(b?' добавлена в избранное':' убрана из избранного')];
    case 'mail':return [a===4?'Открыто последнее письмо':'Открыт конверт № '+(a+1)];
    case 'result':return ['Игра завершена','Счёт '+a+' · выигрыш '+money(b)];
    case 'secret':return ['Найден секрет № '+a];
    case 'theme':return [a?'Ночная тема':'Дневная тема'];
    case 'sound':return [a?'Звук включён':'Звук выключен'];
    default:return ['Событие'];
  }
}
function metric(value,label,key,color){
  const item=el('div','metric'),copy=el('div');
  copy.append(el('strong','',value),el('small','',label));
  item.append(mark(key,color),copy);return item;
}
function historyBlock(id,rows,summary,detail,cls){
  if(!rows.length){
    const block=el('div',cls);block.append(summary);return block;
  }
  const block=el('details',cls);
  block.id='history-'+id;
  block.open=$(block.id)?.open||false;
  const list=el('div','log');
  for(const row of rows){
    const item=el('div','history-item');
    item.append(el('span','',detail(row)),el('time','',stamp(row.happened_at)));
    list.append(item);
  }
  block.append(summary,list);return block;
}
function result(id,glyph,color,title,subtitle,rows,detail=r=>describe(r).join(' · ')){
  const line=el(rows.length?'summary':'div','result'),text=el('span');
  text.append(el('strong','',title),el('span','prompt',subtitle));
  line.append(mark(glyph,color),text);
  if(rows.length)line.append(icon('down'));
  return historyBlock(id,rows,line,detail,'block');
}
function answerCard(question,i,rows,cancelled){
  const latest=rows.findLast(r=>!cancelled.has(r.id)),line=el(rows.length?'summary':'div'),copy=el('span'),when=el('span','when');
  copy.append(el('span','prompt',capitalize(question.prompt)),
    el('span',latest?'value':'value muted',latest?option(i,latest.b):rows.length?'Попытка отменена':'Пока без ответа'));
  if(rows.length){
    if(rows.length>1)when.append(el('span','change',rows.length+'×'));
    else when.append(clock(rows[0].happened_at).slice(0,5));
    when.append(icon('down'));
  }
  line.append(el('span','number',i+1),copy,when);
  return historyBlock('q'+i,rows,line,r=>option(i,r.b)+(cancelled.has(r.id)?' · попытка отменена':''),'step');
}
// A replay can be abandoned. Keep its selections in the history, not in the current answer.
function cancelledAnswers(rows){
  const drafts=new Map(),cancelled=new Set();
  for(const {visit,kind,id} of rows){
    if(kind==='retry'||kind==='change')drafts.set(visit,[]);
    if(kind==='answer')drafts.get(visit)?.push(id);
    if(kind==='abandoned')for(const key of drafts.get(visit)||[])cancelled.add(key);
    if(['abandoned','exit','decision'].includes(kind))drafts.delete(visit);
  }
  return cancelled;
}
let noteNumber=0;
function noteDetails(){
  const info=$('note-info');
  if(!noteNumber){info.textContent='Нажми на номер, чтобы увидеть подробности.';return}
  const activity=selected.filter(row=>row.a===noteNumber);
  const views=activity.filter(r=>r.kind==='note');
  const favorite=activity.find(r=>r.kind==='favorite');
  info.textContent='№ '+noteNumber+' · Открытий — '+views.length+
    (views.length?' · Последнее '+stamp(views[0].happened_at):'')+
    (favorite?(favorite.b?' · В избранном':' · Убрано из избранного'):'');
}
function renderNotes(rows,notes){
  const counts=new Map(),favorites=new Set();
  for(const r of rows){
    if(r.kind==='note')counts.set(r.a,(counts.get(r.a)||0)+1);
    if(r.kind==='favorite')r.b?favorites.add(r.a):favorites.delete(r.a);
  }
  const total=Math.max(50,...counts.keys(),...favorites);
  $('opened').textContent=notes.size+' из '+total;
  const frag=document.createDocumentFragment();
  for(let n=1;n<=total;n++){
    const count=counts.get(n)||0,fav=favorites.has(n);
    const button=el('button',count>1?'again':count?'read':'',n);
    if(fav)button.append(icon('heart'));
    button.title='Записка № '+n+' · Открытий — '+count+(fav?' · В избранном':'');
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-pressed',String(noteNumber===n));
    button.onclick=()=>{
      $('map').querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      noteNumber=noteNumber===n?0:n;
      button.setAttribute('aria-pressed',String(noteNumber===n));
      noteDetails();
    };
    frag.append(button);
  }
  $('map').replaceChildren(frag);
  noteDetails();
}
function renderSummary(){
  const rows=selected.slice().reverse();
  const of=(...kinds)=>rows.filter(r=>kinds.includes(r.kind));
  const decisions=of('decision'),last=decisions.at(-1);
  const localDecisions=last?decisions.filter(r=>r.visit===last.visit):[];
  const previous=localDecisions.slice(0,-1).reverse().find(r=>r.a!==last.a);
  const movies=of('movie','restart');
  const visits=new Set(rows.map(r=>r.visit));
  const answers=of('answer'),notes=new Set(of('note').map(r=>r.a));
  const seen=new Map();
  let changes=0;
  for(const d of decisions){
    if(seen.has(d.visit)&&seen.get(d.visit)!==d.a)changes++;
    seen.set(d.visit,d.a);
  }
  $('headline').textContent=rows.length?'Последнее решение':'Журнал автора';
  $('decision').textContent=last?catalog.choices[last.a]:rows.length?'Решение ещё не принято':'Пока нет событий';
  $('previous').textContent=last?(previous?'До этого — «'+catalog.choices[previous.a]+'» · ':'')+stamp(last.happened_at):
    rows.length?'Последнее действие · '+stamp(rows.at(-1).happened_at):'Здесь появятся ответы и действия, которыми с тобой поделятся.';
  $('stats').replaceChildren(
    $('visit').value?metric(rows.length,'Событий','clock','violet'):metric(visits.size,'Посещений','entry','violet'),
    metric(notes.size,'Открыто записок','mail',''),
    metric(movies.length,'Запусков финала','play','teal'),
    metric(changes,'Изменений решения','change','amber')
  );
  const questions=catalog?.questions||[];
  $('progress').textContent=new Set(answers.map(r=>r.a)).size+' из '+(questions.length||5);
  const cancelled=cancelledAnswers(rows);
  $('steps').replaceChildren(...questions.map((q,i)=>answerCard(q,i,answers.filter(r=>r.a===i),cancelled)));
  renderNotes(rows,notes);
  if(!questions.length)$('steps').append(el('p','empty','Нет данных о вопросах'));
  const tickets=of('ticket'),picks=of('pick'),games=of('result'),plays=of('game');
  const repeat=movies.filter(r=>r.kind==='restart'||r.b===1).length;
  const results=[
    result('decisions','heart','','История решений', 'Всего решений · '+decisions.length+'   /   Изменений · '+changes,decisions,r=>catalog.choices[r.a]),
    result('films','play','teal','Просмотров до конца · '+of('end').length+' из '+movies.length,
      'Повторов без выбора · '+repeat+'   /   Закрыто раньше · '+of('skip').length,of(...groups.movies)),
    result('prize','ticket','amber',tickets.length?'Последний подтверждённый билет':'Нет подтверждённого билета',
      tickets.length?catalog.tickets[tickets.at(-1).a]:'Выборов билета · '+picks.length,of('pick','ticket','claim')),
    result('game','game','violet','Партий · '+plays.length,games.length?'Лучший выигрыш · '+money(games.reduce((n,r)=>Math.max(n,r.b),0)):'Нет результатов',of('game','result'))
  ];
  $('results').replaceChildren(...results);
}
function eventIcon(k){
  if(k==='decision'||k==='favorite')return mark('heart');
  if(k==='secret')return mark('star','amber');
  if(k==='answer')return mark('check');
  if(k==='end')return mark('check','teal');
  if(k==='change'||k==='replay'||k==='retry')return mark('change','violet');
  if(k==='exit')return mark('logout','gray');
  if(group(k)==='movies')return mark('play','teal');
  if(group(k)==='letters')return mark(k==='note'?'note':'mail','violet');
  if(group(k)==='games')return mark(k==='pick'||k==='ticket'?'ticket':'game','amber');
  return mark(k==='visit'?'entry':'bubble','gray');
}
function renderTimeline(reset=false){
  if(reset){display=80;$('stream').scrollTop=0}
  const query=$('query').value.toLocaleLowerCase('ru').trim();
  const filtered=selected.filter(r=>matchGroup($('filter').value,r.kind)
    &&(!query||[...describe(r),stamp(r.happened_at)].join(' ').toLocaleLowerCase('ru').includes(query)));
  if(oldest)filtered.reverse();
  $('count').textContent=filtered.length===selected.length?filtered.length:filtered.length+' из '+selected.length;
  const frag=document.createDocumentFragment();
  let prior='';
  for(const row of filtered.slice(0,display)){
    const date=day(row.happened_at);
    if(date!==prior){frag.append(el('div','day',date));prior=date}
    const line=el('div','entry');
    const [title,subtitle]=describe(row);
    const copy=el('div',row.kind==='decision'||row.kind==='answer'?'focus':'',title);
    if(subtitle)copy.append(el('span','sub',subtitle));
    const time=el('time','',clock(row.happened_at));
    time.dateTime=row.happened_at;
    if(!$('visit').value && sessions.size>1)time.append(el('span','visit-no','Визит '+sessions.get(row.visit).index));
    line.append(eventIcon(row.kind),copy,time);frag.append(line);
  }
  if(!filtered.length)frag.append(el('p','empty',selected.length?'По этим условиям ничего нет':'Пока нет событий'));
  $('timeline').replaceChildren(frag);
  $('more').hidden=filtered.length<=display;
}
function render(reset=false){
  selected=all.filter(r=>!$('visit').value||r.visit===$('visit').value);
  renderSummary();
  renderTimeline(reset);
}
function updateVisits(){
  const value=$('visit').value;
  sessions=new Map();
  for(const row of all)sessions.set(row.visit,{date:row.happened_at});
  $('visit').replaceChildren(new Option('Все посещения',''));
  let i=sessions.size;
  for(const [id,s] of sessions){
    s.index=i--;
    $('visit').add(new Option('Визит '+s.index+' · '+stamp(s.date),id));
  }
  if(sessions.has(value))$('visit').value=value;
}
function warn(message=''){
  $('warning').textContent=message;
  $('warning').hidden=!message;
}
function leave(){
  leaving=true;
  $('board').hidden=true;
  location.replace('/');
}
function cover(){
  locked=true;
  $('board').inert=true;
  $('board').style.visibility='hidden';
  $('loading').textContent='Открываю журнал…';
  $('loading').hidden=false;
}
async function load(force=false){
  if(leaving)return;
  if(busy){pending=true;return}
  busy=true;
  $('refresh').disabled=true;
  try{
    let result=await api('history',{offset:0});
    const rows=new Map();
    const first=result.rows[0];
    const changed=force||!sessions||all.length<result.rows.length||first?.id!==all.newest;
    if(changed){
      catalog=result.catalog;
      while(true){
        for(const row of result.rows)rows.set(row.id,row);
        if(result.rows.length<500||rows.size>=cap)break;
        const {received_at,seq,id}=result.rows.at(-1);
        result=await api('history',{offset:rows.size,before:{received_at,seq,id}});
        if(!result.rows.length||rows.has(result.rows.at(-1).id))break;
      }
    }
    if(leaving||pending||document.hidden)return;
    $('info').classList.toggle('off',result.storage==='none');
    $('info').textContent=(result.storage==='local'?'Локально · ':result.storage==='none'?'База отключена · ':'Обновлено в ')+clock(Date.now());
    warn(result.storage==='none'?'База не подключена. Проверь настройки Supabase.':'');
    if(changed){
      all=Array.from(rows.values()).sort((a,b)=>Date.parse(b.happened_at)-Date.parse(a.happened_at)||b.seq-a.seq);
      all.newest=first?.id;
      $('partial').hidden=result.rows.length<500||rows.size<cap;
      updateVisits();render();
    }
    locked=false;
    $('board').inert=false;
    $('board').style.visibility='';
    $('loading').hidden=true;
    $('board').hidden=false;
  }catch(e){
    if(e.status===401){leave();return}
    if(locked){$('loading').textContent='Нет связи с журналом. Повторю через 15 секунд.';return}
    if(!sessions){$('loading').textContent='Журнал недоступен. Повторю через 15 секунд.';return}
    $('info').classList.add('off');
    $('info').textContent='Нет связи';
    $('loading').hidden=true;
    $('board').hidden=false;
    warn('Не удалось обновить журнал. Проверь сеть и подключение к базе.');
  }finally{
    $('refresh').disabled=false;
    busy=false;
    if(pending&&!leaving){pending=false;load(true)}
  }
}
$('visit').onchange=()=>{noteNumber=0;render(true)};
$('query').oninput=$('filter').onchange=()=>renderTimeline(true);
$('more').onclick=()=>{display+=80;renderTimeline()};
$('older').onclick=()=>{cap+=3000;load(true)};
$('order').onclick=()=>{
  oldest=!oldest;
  $('order').classList.toggle('reversed',oldest);
  $('order').title=oldest?'Сначала старые':'Сначала новые';
  $('order').setAttribute('aria-label',$('order').title);
  renderTimeline(true);
};
$('refresh').onclick=()=>load(true);
$('logout').onclick=async()=>{
  $('logout').disabled=true;
  try{await api('logout-admin');leave()}
  catch{warn('Не удалось выйти. Попробуй ещё раз.');$('logout').disabled=false}
};
window.addEventListener('guest-login',leave);
window.addEventListener('pagehide',cover);
window.addEventListener('pageshow',e=>{if(e.persisted)load(true)});
document.addEventListener('visibilitychange',()=>document.hidden?cover():load());
setInterval(()=>{if(!document.hidden)load()},15000);
load();
