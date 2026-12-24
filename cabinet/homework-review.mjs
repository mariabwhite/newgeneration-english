import {el,button,api,link,labels,marks,dateLabel,reviewLink} from "./homework-common.mjs";
import {collect,verifiedKeys,originalPanel} from "./homework-exercises.mjs";
const root=document.querySelector('#review'),params=new URLSearchParams(location.search);
const id=Number(params.get("id"));
const title=(n,text)=>el("h"+n,{},text);
const info=text=>el("p",{class:"muted"},text);
const pill=(text,state)=>el("span",{class:"pill "+state},text);
function diff(a,b){
  const out=el("div",{class:"change"});
  const words=v=>v.split(/(\s+)/);
  const x=words(a),y=words(b);
  if(x.length*y.length>300000){out.append(el('del',{},a), ' ',el('ins',{},b));return out}
  const d=Array.from({length:x.length+1},()=>new Uint32Array(y.length+1));
  for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)d[i][j]=x[i]===y[j]?d[i+1][j+1]+1:Math.max(d[i+1][j],d[i][j+1]);
  let i=0,j=0;
  while(i<x.length||j<y.length){
    if(x[i]===y[j]){out.append(x[i++]);j++}
    else if(j===y.length||i<x.length&&d[i+1][j]>=d[i][j+1])out.append(el('del',{},x[i++]));
    else out.append(el('ins',{},y[j++]));
  }
  return out;
}
async function init(){
  if(!id)throw Error("Choose an assignment from your dashboard.");
  const {teacher,item,versions}=await api(id);
  const chosen=versions.find(x=>x.version===Number(params.get("v")))||versions.at(-1);
  const editable=teacher&&chosen&&!chosen.decision&&!item.withdrawn&&chosen===versions.at(-1);
  const back=teacher?"teacher":"student";
  const head=el("header",{},el("a",{href:"./"+back+".html"},"← Dashboard"),
    el("a",{href:item.path,target:"_blank",rel:"noopener"},"Full lesson ↗"),
    button("Light / dark",()=>document.body.classList.toggle("light")));
  root.replaceChildren(head);
  if(!chosen&&!item.submitted){
    root.append(title(1,item.title),info("No submission yet."));return;
  }
  const response=await fetch(item.path);
  if(!response.ok||response.url.includes("/login.html"))throw Error("Please sign in to open the original lesson.");
  const source=new DOMParser().parseFromString(await response.text(),"text/html");
  const keys=verifiedKeys(source);
  const original=collect(item.module,source,item.legacy||null);
  const sections=chosen?.sections||original;
  const previous=chosen&&versions[chosen.version-2];
  const state=chosen?.decision||item.status;
  const waiting=el('span',{role:'status',id:'saving'},editable?'Draft ready':'Read only');
  const body=el('div',{class:'work'});
  const summary=el('div',{class:'summary'});
  const notes=structuredClone(chosen?.notes||{});
  const nav=el('nav',{'aria-label':'Sections'});
  const related=el('details',{},el('summary',{},'Other submissions for this lesson'));
  related.hidden=true;
  api().then(({items})=>{
    for(const other of items){
      if(other.id===id||other.path!==item.path||other.student!==item.student||!other.submitted)continue;
      related.append(el('a',{href:reviewLink(other.id)},other.title+' · '+dateLabel(other.submitted)));
      related.hidden=false;
    }
  }).catch(()=>{});
  const entries=[];
  const progress=el('div',{class:'tools'});
  const history=el('details',{},el('summary',{},'Activity history'),info('Assigned · '+dateLabel(item.assigned)),
    item.history.map(event=>info(labels[event.status]+' · '+dateLabel(event.at))));
  if(editable)await api(id,{assignment:id,action:'start',version:chosen.version,revision:chosen.revision});
  const versionsNav=el('div',{class:'tools'},versions.map(x=>el("a",{class:x===chosen?'current':'',href:reviewLink(id)+'&v='+x.version},'Version '+x.version+(x.decision?' · '+labels[x.decision]:''))));
  root.append(el('div',{class:'kicker'},item.name+' · '+item.level+' · '+(teacher?'Teacher review':'My work')),
    title(1,item.lesson),title(2,item.title),pill(editable?'Under review':labels[state],state),
    info('Submitted '+dateLabel(chosen?.submitted||item.submitted)+(chosen?.published?' · Reviewed '+dateLabel(chosen.published):'')),
    versionsNav,history);
  if(!chosen||chosen.version===1&&item.recovered){
    root.append(el("p",{class:"warning"},"Legacy submission. No snapshot was saved at submission time. Missing data does not mean the student skipped the task. "+(chosen?"Work reconstructed from progress on "+dateLabel(item.recovered):"Only identifiable current answers are shown.")));
    if(teacher&&!chosen&&!item.withdrawn&&original.length)root.append(button("Review recovered work",async e=>{
      if(!confirm("Save the current reconstruction for review? It may differ from the original submission. You can request a fresh submission by returning it for revision."))return;
      e.currentTarget.disabled=true;
      try{await api(id,{assignment:id,action:"recover",sections:original});location.reload()}
      catch(error){root.append(info(error.message))}
    },"primary"));
  }
  if(!teacher&&item.status==='revision')root.append(el('a',{class:'primary',href:link(item)},'Revise and resubmit →'));
  const switchTo=(filter)=>{
    const targets=entries.filter(filter);
    const next=targets.find(x=>x.box.getBoundingClientRect().top>100)||targets[0];
    if(next){next.box.scrollIntoView({block:'start'});next.box.focus({preventScroll:true})}
  };
  function bad(x){return ['error','revise','partial','missing'].includes(notes[x.key]?.mark)||(!notes[x.key]?.mark&&x.grade==='error')}
  const errors=button('Next issue',()=>switchTo(bad));
  const pending=button('Next unchecked',()=>switchTo(x=>!notes[x.key]?.mark));
  progress.append(errors,pending,button('General feedback',()=>document.querySelector('#general').scrollIntoView()),waiting);
  root.append(summary,progress,el('div',{class:'columns'},nav,body));
  let dirty=false,revision=chosen?.revision,serial=Promise.resolve(),timer,locked=false;
  const request=action=>({assignment:id,version:chosen.version,revision,action,notes});
  function save(action='save'){
    clearTimeout(timer);
    serial=serial.catch(()=>{}).then(async()=>{
      if(!dirty&&action==='save')return;
      waiting.textContent="Saving…";
      const data=structuredClone(request(action));
      dirty=false;
      try{
        const res=await api(id,data);
        revision=res.revision;
        waiting.textContent=dirty?'Unsaved changes':'Saved';
      }catch(e){dirty=true;waiting.textContent=e.message;throw e}
    });
    return serial;
  }
  function changed(){
    dirty=true;waiting.textContent='Unsaved changes';update();
    clearTimeout(timer);timer=setTimeout(()=>save().catch(()=>{}),350);
  }
  if(editable){
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty)save().catch(()=>{})});
    window.addEventListener("beforeunload",e=>{
      if(dirty||waiting.textContent==="Saving…"){e.preventDefault();e.returnValue=''}
    });
    window.addEventListener('pagehide',()=>{if(dirty)api(id,request("save"),true).catch(()=>{})});
  }
  function update(){
    const count=fn=>entries.filter(fn).length;
    const checked=count(x=>notes[x.key]?.mark);
    const result=x=>notes[x.key]?.mark||x.grade;
    summary.replaceChildren(...[['Items',entries.length],['Answered',count(x=>x.row.answer.trim())],['Correct',count(x=>result(x)==='correct')],['Incorrect',count(x=>result(x)==='error')],['Reviewed',checked],['Unchecked',entries.length-checked],['To revise',count(bad)]].map(([name,n])=>el('div',{},el('b',{},String(n)),name)));
    errors.disabled=!count(bad);pending.disabled=entries.length===checked;
  }
  function readNote(note,answer){
    if(!note)return null;
    return el("div",{class:"feedback"},note.mark&&pill(marks[note.mark],note.mark),
      note.correction&&el('div',{},title(4,'Teacher correction'),el('p',{class:'correction'},note.correction),answer&&diff(answer,note.correction)),
      note.comments.map((c,i)=>el('div',{},el('p',{},c),info(note.author+' · '+dateLabel(note.dates?.[i]||note.at)))),
      !note.comments.length&&info(note.author+' · '+dateLabel(note.at)));
  }
  function editor(key,answer){
    const panel=el('div',{class:'editor'});
    if(!editable){const note=readNote(notes[key],answer);if(note)panel.append(note);return panel}
    const note=notes[key]||{mark:'',correction:'',comments:[]};
    const commit=()=>{notes[key]=note;changed()};
    if(answer!==undefined){
      const select=el('select',{'aria-label':'Manual assessment'},el('option',{value:''},'Not reviewed'),
        Object.entries(marks).map(([value,label])=>el('option',{value},label)));
      select.value=note.mark;
      select.onchange=()=>{note.mark=select.value;commit()};
      const changes=el('div');
      const correction=el('textarea',{'aria-label':'Teacher correction',placeholder:'Corrected answer',rows:2});
      correction.value=note.correction;
      function preview(){changes.replaceChildren();if(note.correction)changes.append(diff(answer,note.correction))}
      correction.oninput=()=>{note.correction=correction.value;preview();commit()};
      preview();panel.append(select,correction,changes);
    }
    const list=el('div');
    function comments(){
      list.replaceChildren();
      note.comments.forEach((c,i)=>{
        const field=el('textarea',{'aria-label':'Comment',placeholder:'Write a comment',rows:2});
        field.value=c;field.oninput=()=>{note.comments[i]=field.value;commit()};
        list.append(field,button('Remove comment',()=>{note.comments.splice(i,1);comments();commit()}));
      });
    }
    comments();panel.append(list,button('+ Comment',()=>{note.comments.push('');comments();[...list.querySelectorAll('textarea')].at(-1).focus()}));
    if(note.at)panel.append(info(note.author+' · '+dateLabel(note.at)));
    return panel;
  }
  for(const section of sections){
    const key=String(section.index);
    const trusted=original.find(s=>s.index===section.index);
    const name=trusted?.title||section.title;
    nav.append(el('a',{href:'#section-'+key},name));
    const area=el('section',{id:'section-'+key},title(2,name));
    const context=trusted?.context||section.context;
    if(context){
      if(!section.rows.length)area.append(el("p",{},context));
      const material=el('details',{},el('summary',{},'Original lesson material'));
      material.ontoggle=()=>{
        if(!material.open||material.children.length>1)return;
        material.append(originalPanel(source,item.path,section)||el('p',{},context));
      };
      area.append(material);
    }
    if(!section.rows.length)area.append(info('No individually identifiable response fields. Review the section manually.'));
    section.rows.forEach((row,j)=>{
      const token=key+'.'+j;
      const correct=row.automatic?row.automatic.key:keys.get(JSON.stringify([row.prompt,row.options]));
      const grade=!row.answer.trim()?'missing':row.automatic?row.automatic.result||'manual':correct?(correct.trim().toLowerCase()===row.answer.trim().toLowerCase()?'correct':'error'):'manual';
      const box=el('article',{tabindex:'-1','data-grade':grade},el("div",{class:'kicker'},(j+1)+' · '+row.type),
        title(3,row.prompt),row.options.length?el('div',{class:'options'},row.options.map(o=>pill(o,row.answer.split(' · ').includes(o)?'selected':''))):null,
        title(4,'Student answer'),el('p',{class:'answer'},row.answer||(!chosen?'Unavailable':'No answer recorded')),
        pill(({correct:'Auto · Correct',error:'Auto · Incorrect',missing:chosen?'Unanswered':'Unconfirmed',manual:'Manual review'})[grade],grade),
        correct&&info('Answer key: '+correct));
      const prev=previous?.sections.find(s=>s.index===section.index);
      const before=prev?.rows[j];
      if(before&&before.prompt===row.prompt){
        box.append(el('details',{class:'previous',open:before.answer!==row.answer? '':null},
          el('summary',{},before.answer===row.answer?'Unchanged':'Changed since previous submission'),
          el('p',{},before.answer||'Previously unanswered'),diff(before.answer,row.answer),readNote(previous.notes[token],before.answer)));
      }
      box.append(editor(token,row.answer));
      entries.push({key:token,box,grade,row});area.append(box);
    });
    area.append(title(3,'Section feedback'));
    if(previous?.notes[key])area.append(info('Previous version'),readNote(previous.notes[key]),info('Current version'));
    area.append(editor(key));
    body.append(area);
  }
  nav.append(el('a',{href:'#general'},'General feedback'),related);
  const general=el('section',{id:'general'},title(2,'General feedback'));
  if(previous?.notes.general)general.append(info('Previous version'),readNote(previous.notes.general),info('Current version'));
  general.append(editor('general'));
  body.append(general);
  if(editable){
    async function finish(action){
      if(locked||!confirm(action==='accepted'?'Publish feedback and accept this version?':'Publish feedback and return for revision?'))return;
      locked=true;body.inert=true;
      try{await save();await save(action);location.reload()}
      catch(e){locked=false;body.inert=false;alert(e.message)}
    }
    general.append(el('div',{class:'tools'},button('Save draft',()=>save().catch(e=>alert(e.message))),
      button('Return for revision',()=>finish('revision')),button('Accept homework',()=>finish('accepted'),'primary')));
  }
  update();
}
init().catch(e=>root.replaceChildren(info(e.message),el('a',{href:'/cabinet/'},"Back to dashboard")));
