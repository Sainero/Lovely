import { setupJournal } from './telemetry.js';
export function instrument(source) {
  let html=source;
  function swap(from,to) {
    if(html.split(from).length!==2)throw Error('Проверь место вставки: '+from);
    html=html.replace(from,()=>to);
  }
  function before(marker,code){swap(marker,code+marker)}
  function after(marker,code){swap(marker,marker+code)}
  before("const KEY='krol-post-v3'",'const journal=('+setupJournal.toString()+')();\n');
  swap('Ответы и выбор останутся только в этом браузере.','Отправку истории можно отключить внизу страницы. Текст своих ответов видишь только ты.');
  before('const koQ=[', "function recordStory(...args){if(!koPreviewing && !edit && book && koHere())journal(...args)}\n");
  swap('if(!edit)it.r=true;', "if(!edit){journal('note',cur+1);it.r=true;}");
  swap('S.items[cur].f=!S.items[cur].f;paintNote();', "S.items[cur].f=!S.items[cur].f;if(!edit)journal('favorite',cur+1,+S.items[cur].f);paintNote(true);");
  swap('function paintNote(){','function paintNote(favOnly=false){');
  swap("journal('note',cur+1);","if(!favOnly)journal('note',cur+1);");
  after("if(!known){S.secrets.push(id);","if(!edit)journal('secret',Object.keys(secrets).indexOf(id)+1);");
  after('const final=index===4;', "if(!preview&&!edit)journal('mail',index);");
  after("night=!night;theme();","if(!edit)journal('theme',+night);");
  after("$('soundButton').onclick=()=>{sound=!sound;","if(!edit)journal('sound',+sound);");
  before('function openCashGame()', 'let journalDemoGame=false;\n');
  swap('function openCashGame(){','function openCashGame(demo=false){journalDemoGame=demo===true;');
  swap("$('settingsDialog').close();openCashGame()","$('settingsDialog').close();openCashGame(true)");
  after('function startCashRun(){',"if(!edit&&!journalDemoGame)journal('game');");
  after('};u.result=result;', "if(!edit&&!journalDemoGame)journal('result',Math.round(g.score),Math.round(result.payout));");
  after("document.body.classList.add('ko-open');","recordStory('talk');");
  after("if(koHere())return;\n cancelAnimationFrame(koRAF);","if(!koPreviewing&&!edit&&book){if(koDraft)journal('abandoned');journal('exit')}");
  after("d.dataset.step=letter?'reply':String(n);","if(letter)recordStory('reply');else if(n<=5)recordStory('question',n);");
  swap("$('koBack').onclick=()=>letter?koPaint()", "$('koBack').onclick=()=>{recordStory('back',n);return letter?koPaint()");
  swap("n>0&&koGo(n-1);","n>0&&koGo(n-1)};");
  before('book.answers[n]=input.value.trim();',"recordStory('answer',n,3);");
  after('book.answers[book.page]=Number(b.dataset.ans);',"recordStory('answer',book.page,book.answers[book.page]);");
  before('book.spent=true;book.choice=c;', "recordStory('decision',c);");
  after('book.pick=Number(b.dataset.ticket);',"recordStory('pick',book.pick);");
  after('book.ticket=book.pick;', "recordStory('ticket',book.ticket);");
  after('book.claimed=true;koGo(9);',"recordStory('claim');");
  after('function fcReplayMenu(){',"recordStory('replay');");
  after('function fcTry(how){',"recordStory(({watch:'watch',choice:'change',talk:'retry',game:'play',cancel:'cancel'})[how]);");
  after('function fcCancelDraft(){',"recordStory('abandoned');");
  after('if(fcMovie||fcBox.open)return;', "recordStory('movie',data.choice,+repeat);");
  before('fcMovie=null;clearTimeout(m.hide);',"recordStory(natural?'end':'skip',Math.round(m.time));");
  after("$('fcAgain').onclick=()=>{","recordStory('restart');");
  before("$('fcTime').oninput=", "$('fcTime').onchange=e=>recordStory('seek',Math.round(+e.target.value));\n");
  after("fcSeek(m.time+(e.key==='ArrowRight'?3:-3))",";recordStory('seek',Math.round(m.time))");
  before('m.paused=value;m.system=bySystem&&value;', "if(!bySystem&&!m.scrub&&m.paused!==value&&!m.system)recordStory(value?'pause':'resume',Math.round(m.time));");
  swap("m.scrub=false;if(m.wasPlaying)fcPause(false)","if(m.wasPlaying)fcPause(false);m.scrub=false");
  return html;
}
