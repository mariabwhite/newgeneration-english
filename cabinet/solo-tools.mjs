import {mountLessonBoard} from './local-shared-board.mjs';
import {LessonTimer} from './lesson-timer.mjs';
import {createApp,h} from './assets/vendor/vue-3.5.47.mjs';

function notice(title,text){
 const dialog=document.createElement('dialog');
 dialog.className='lesson-dialog';
 const body=document.createElement('div'),heading=document.createElement('h2'),desc=document.createElement('p'),close=document.createElement('button');
 body.className='lesson-dialog__body';heading.textContent=title;desc.textContent=text;
 close.textContent='OK';close.className='lesson-action';close.onclick=()=>dialog.close();
 body.append(heading,desc,close);dialog.append(body);document.body.append(dialog);
 dialog.onclose=()=>dialog.remove();dialog.showModal();
}
function control(label,click){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.className='lesson-action';b.onclick=click;return b;
}
export function install(bar){
 if(!new URLSearchParams(location.search).get('sync')){
  const request=window.ngeLessonRequest,log=[];
  window.ngeLessonRequest=async(route,init)=>{
   const q=new URL(route,'https://local.invalid/').searchParams;
   const event=init?.body?JSON.parse(init.body):null;
   const topic=event?.topic||q.get('topic');
   if(!['lab-sync:personal','lesson-board:personal'].includes(topic))return request(route,init);
   if(event)log.push([log.length+1,event]);
   return Response.json({events:log.filter(([id,item])=>id>Number(q.get('after'))&&item.topic===topic).slice(0,200)});
  };
  const tools=document.createElement('div'),board=document.createElement('div'),timer=document.createElement('div');
  tools.id=tools.className='local-lesson-room-tools';tools.append(board,timer);bar.prepend(tools);
  mountLessonBoard('personal',board,null,'personal');
  createApp({render:()=>h(LessonTimer,{role:'teacher',roomId:'personal'})}).mount(timer);
  timer.append(control('Lesson chat',()=>notice('Самостоятельный урок','Доска и таймер работают в этой вкладке. Для чата откройте приглашение преподавателя в кабинете.')));
  const label=document.createElement('small');label.textContent='Личный режим';label.style.cssText='background:var(--card,#fff);color:var(--text,#222);padding:4px;text-align:center;border-radius:8px';tools.prepend(label);
 }
 if(!document.querySelector('.speaking-bottom-dock')){
  const dock=document.createElement('div');dock.className='speaking-bottom-dock';
  dock.append(control('Vocabulary',()=>{
   const text=window.getSelection()?.toString().trim();
   const word=prompt('Слово для словаря',text||'')?.trim();
   if(!word)return;
   if(!JSON.parse(localStorage.getItem('nge_session_v2'))?.studentId){
    const key='nge-personal-vocabulary:'+location.pathname;
    const words=new Set(JSON.parse(localStorage.getItem(key)||'[]'));
    words.add(word);localStorage.setItem(key,JSON.stringify([...words]));
    notice('Vocabulary',[...words].join(', '));return;
   }
   window.dispatchEvent(new CustomEvent('lesson-vocabulary-save',{detail:{word}}));
  }),control('Results',()=>{
   const marks=[...document.querySelectorAll('.mark-done')].filter(x=>x.getClientRects().length);
   const result=document.querySelector('.lp-fab-btn');
   if(!marks.length&&result){result.click();return}
   const all=marks.length?marks:[...document.querySelectorAll('input:not([type=hidden]):not([type=password]),textarea,select')].filter(x=>x.getClientRects().length&&!x.closest('dialog'));
   const done=all.filter(x=>marks.length?x.classList.contains('done'):x.matches('[type=checkbox],[type=radio]')?x.checked:!!x.value);
   notice('Results',(marks.length?'Выполнено заданий':'Заполнено полей')+': '+done.length+' / '+all.length);
  }));
  bar.append(dock);
 }
}
