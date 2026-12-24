// Preserve the established numeric module IDs for previously assigned lessons.
export function lessonParts(document = window.document) {
  const standard = [...document.querySelectorAll("section.section, section.block, section.lab-section, section.canon-l-section, section.lesson-section")];
  const extra = [...document.querySelectorAll(
    "div.section:has(> .section-head), section.card[id], .round-card, .tab-content:has(.game-card), section.wl-chapter, section.wl-finale"
  )].filter(node => !node.closest("dialog,nav,.round-card .round-card") &&
    !standard.some(part => part.contains(node) || node.contains(part)));
  if (standard.length || extra.length) return [...standard, ...extra];
  for (const selector of [
    ".ri-scene", ".mech[id]", ".ex-hdr", "section:not(.ri-cover,.ri-hero,.ri-badge-final)", ".page",
  ]) {
    const nodes = Array.from(document.querySelectorAll(selector)).filter(node =>
      !node.closest("dialog,nav,template,.local-homework-footer") && !node.matches(".ex-hdr:empty"));
    if (nodes.length) return nodes;
  }
  return [];
}

// Some trainers separate headings from the exercise instead of wrapping both.
export function partContent(part) {
  const nodes = [part];
  if (part.matches(".ex-hdr")) {
    for (let el = part.nextElementSibling; el && !el.matches(".ex-hdr,footer,script,.local-homework-footer"); el = el.nextElementSibling) nodes.push(el);
  }
  return nodes;
}


const omit = 'nav,header.topbar,dialog,footer,script,style,template,svg,.lesson-tabs,.lesson-homework-fixed,.local-homework-footer,#lesson-tools-bar,.lab-teacher-banner,.vocab-add-overlay,.vocab-add-modal,.vocab-box,.lab-lex-box,.lab-vocab-section,.vocab-card,.lab-hw-overlay,.lp-overlay,.lab-hw-add,.lp-submit,.vb-overlay,[id^="vbWord"],[id^="vbIpa"],#vbRu,#vbEx,#labTeacherBar,[data-review-note],.lab-id-overlay,.palette-select,.lab-telemost-fab';
const choices = '.tf-b,.tfns .btns button,.choice[data-ans],.choice[data-correct],.mcq-opts button,.mc-opts button,.mc-opt,.tf-btn,.choice-btn,.choice-row .choice,.answer-option,.opts button[data-v],.options button[data-answer],.tf-item2 button,.mcq-options button,button[data-choice],.pill-row .pill,.q-options button,.tf-options button,.quiz-options button';
const placements = '.drop-gap,.drop-slot,.ord-slot,.target-line .slot,.tm-tense-slot,.dm-zone,.gap[data-answer],.gap[data-correct],.dropzone,.drop-zone,.sort-bin,.match-slot,.dd-slot,.drop-target,.sort-zone,.word-slot';
const sequences='.ro-slot,.scramble-slot,.sb-slots,.target-line:has(.slot)';
const controls = [choices,placements,sequences,'textarea,input:not([type]),input:is([type=text],[type=radio],[type=checkbox],[type=number]),select,[contenteditable=true],.mic-transcript,.grader-transcript,.oge-transcript,.match-card,.match-item[data-pair]'].join(',');
const clean = v=>String(v||'').replace(/\s+/g,' ').trim();
const label = el=>clean(el?.textContent);
function prose(el) {
  if (!el) return '';
  const copy = el.cloneNode(true);
  copy.querySelectorAll(omit+',button,.answer,.key,.solution,.explanation,.sample-reveal,.check-result,.feedback,.lab-send-pill').forEach(n=>n.remove());
  copy.querySelectorAll('input,textarea,select,[contenteditable=true]').forEach(n=>n.replaceWith(' ___ '));
  return clean(copy.textContent);
}
function prompt(el,root){
  const row=el.closest('.mcq-row,.mc-q,.tf-item2,.tf-item,.q-row,.question,.quiz-item,.dict-q,.builder,.gap-row,.exercise,.question-card,fieldset,tr,li,p');
  const stem=row?.querySelector('.mcq-q,.q-text,.question-text,.prompt,.builder-prompt,legend,.stem');
  let text=prose(stem || row || el.parentElement);
  if(!text.replace(/_/g,'').trim() || text.length>1100){
    text=prose(el.previousElementSibling || el.parentElement?.previousElementSibling).slice(-700);
  }
  return text || el.getAttribute('aria-label') || el.placeholder || label(root.querySelector('h3,h2,h4')) || 'Response';
}
function legacyKey(el) {
  const path=[];
  for(let n=el;n&&n.tagName!=='BODY';n=n.parentElement){
    if(n.dataset.lpKey||n.id)return [n.dataset.lpKey?'k:'+n.dataset.lpKey:'#'+n.id,...path].join('/');
    if(!n.parentElement)break;
    path.unshift([...n.parentElement.children].indexOf(n));
  }
  return path.join('/');
}
const lastPick = new WeakSet();
const selections = new WeakMap();
const attemptedPairs=new WeakMap();
const rotating=new Map();
const attemptedDrops=new WeakMap();
const trainerAnswers=new Map();
export function trackChoices(){
  document.addEventListener('change',e=>{if(e.target.matches('select'))e.target.dataset.studentChoice='1'},true);
  document.addEventListener('click',e=>{
    const slot=document.getElementById('mech-slot');
    if(slot&&e.target.closest?.('.mech-btn,.stab,.tabs button')){
      const target=slot.closest('#app')||slot.parentElement;
      const mode=label(document.querySelector('.stab.active'))+' · '+label(document.querySelector('.mech-btn.active'));
      for(const row of describe([slot],null).rows){
        if(row.answer.trim())trainerAnswers.set(mode+'|'+row.prompt,{target,row:{...row,prompt:mode+' · '+row.prompt}});
      }
    }
    const tile=e.target.closest?.('.match-card,.match-item[data-pair]');
    const grid=tile?.closest('.match-row,.match');
    if(grid && !tile.matches('.paired,.match,.matched')){
      const first=grid.querySelector('.sel');
      const side=x=>x.dataset.side||String(x.classList.contains('right-col'));
      if(first && first!==tile && side(first)!==side(tile)){
        const left=first.matches('.right-col,[data-side=r]')?tile:first;
        attemptedPairs.set(left,left===tile?first:tile);
      }
    }
    const zone=e.target.closest?.('.dm-zone');
    const sticker=zone?.closest('.dragmap')?.querySelector('.dm-sticker.sel');
    if(sticker)attemptedDrops.set(zone,label(sticker)||sticker.dataset.word);
    const random=e.target.closest?.('.quiz-phrase,.fx-opt');
    if(random){
      const selector=random.matches('.quiz-phrase')?'.quiz-phrase':'.fx-opt';
      const prompt=label(document.querySelector(selector==='.quiz-phrase'?'#phrasePrompt':'#fx-error'));
      rotating.set(prompt,{target:random.parentElement, row:{type:'Choice',prompt,options:[...document.querySelectorAll(selector)].map(label),answer:label(random)}});
    }
    const option=e.target.closest?.(choices);
    if(!option || option.closest(omit))return;
    const prev=selections.get(option.parentElement);
    if(prev)lastPick.delete(prev);
    lastPick.add(option);selections.set(option.parentElement,option);
  },true);
}
function describe(roots,legacy,covered=[]){
  const rows=[], seen=new Set(),targets=[];
  const state=el=>legacy?.[legacyKey(el)] || {};
  const flags=el=>legacy ? state(el).c||[] : [...el.classList];
  const picked=el=>flags(el).some(x=>['wrong','bad','miss','is-incorrect','picked','selected','is-selected','sel','is-picked','chosen','checked'].includes(x));
  for(const root of roots){
    for(const el of root.querySelectorAll(controls)){
      if(seen.has(el)||covered.some(node=>node.contains(el))||el.closest(omit)||el.matches('[type=hidden],[readonly],#paletteSelect,[name=theme],[id*=Theme],[id*=Palette],#labTeacherWord,#labQuickWord,[id*=voice i],.tts-voice,.theme-select,.lang-toggle'))continue;
      let answer='',options=[],type='Writing',target=el;
      if(el.matches('input[type=checkbox],input[type=radio]')){
        const group=el.closest('fieldset,.question,.quiz-item,.q-row,.mcq-row,.options,.choices')||el.parentElement.parentElement;
        const inputs=[...group.querySelectorAll('input[type='+el.type+']')].filter(x=>x.name===el.name);
        const text=x=>label(x.labels?.[0]||x.closest('label')) || (x.value!=='on'?x.value:'Option '+(inputs.indexOf(x)+1));
        options=inputs.map(text); inputs.forEach(x=>seen.add(x));
        answer=inputs.filter(x=>legacy?state(x).checked:x.checked).map(text).join(' · ');
        target=group;type=el.type==='radio'?'Choice':'Multiple choice';
      }else if(el.matches('select')){
        if(el.closest('.audio-controls,.player,.speed-control,.controls-bar')||/speed|rate|theme|palette|language/i.test(el.id+' '+el.className))continue;
        type='Dropdown';options=[...el.options].filter(x=>x.value).map(label);
        const val=legacy?state(el).v:el.value;
        answer=val?label([...el.options].find(x=>x.value===val)):'';
        if(/^[-–—_…]+$/.test(answer) || (!legacy && el.selectedIndex===0&&!flags(el).some(x=>['wrong','right','ok','bad'].includes(x))&&!el.dataset.studentChoice))answer='';
      }else if(el.matches('input,textarea,[contenteditable=true]')){
        type=el.matches('input')?'Gap':'Writing';
        answer=legacy?state(el).v??state(el).t??'':el.value??el.textContent;
        if(el.defaultValue && answer===el.defaultValue)answer='';
      }else if(el.matches(choices)){
        type='Choice';target=el.parentElement;
        const group=[...target.querySelectorAll(choices)].filter(x=>x.parentElement===target);
        group.forEach(x=>seen.add(x));options=group.map(label);
        let selected=group.filter(x=>picked(x)||(!legacy&&x.getAttribute('aria-pressed')==='true'));
        if(!selected.length)selected=group.filter(x=>lastPick.has(x));
        // This trainer shuffles options and locks the question only on a correct click.
        // A saved position alone cannot identify the option after a reload.
        const item=target.closest('.mc-item[data-a]');
        if(item&&target.matches('.mc-opts')&&item.querySelector('.gap-mini')&&
           [...item.ownerDocument.scripts].some(s=>s.textContent.includes('const answer = item.dataset.a;')&&
             /if\s*\(v\s*===\s*answer\)\s*\{\s*btn\.classList\.add\('correct'\)/.test(s.textContent))&&
           group.every(x=>x.matches('.mc-opt[data-v]'))){
          const locked=group.filter(x=>flags(x).includes('correct'));
          const keyed=group.filter(x=>x.dataset.v===item.dataset.a);
          if(locked.length===1&&keyed.length===1)selected=keyed;
          else if(legacy)selected=[];
        }
        // In this template the click handler marks only the pressed option.
        if(!selected.length&&el.closest('.mcq-row[data-ans] .mcq-opts'))selected=group.filter(x=>flags(x).includes('right'));
        answer=selected.map(label).join(' · ');
      }else if(el.matches('.match-card,.match-item')){
        type='Matching';
        const pair=el.dataset.pair||el.dataset.match;
        if(!pair)continue;
        const grid=el.closest('.match-row,.match')||root;
        const mates=[...grid.querySelectorAll('.match-card,.match-item')].filter(x=>x!==el&&(x.dataset.pair||x.dataset.match)===pair);
        if(mates.length!==1)continue;
        seen.add(mates[0]);
        const left=el.matches('.right-col,[data-side=r]')?mates[0]:el;
        const right=left===el?mates[0]:el;
        const complete=x=>flags(x).some(f=>['matched','match','paired'].includes(f));
        const selected=complete(left)&&complete(right)?right:attemptedPairs.get(left);
        options=[...grid.querySelectorAll('.right-col,[data-side=r]')].map(label);
        if(selected)answer=label(left)+' ↔ '+label(selected);
      }else if(el.matches(sequences)){
        type='Sequence';
        const slots=[...el.children];
        slots.forEach(x=>seen.add(x));
        answer=slots.map(x=>legacy?state(x).t:label(x)).filter(v=>v&&!/^[_…]+$/.test(v)).join(' → ');
        options=[...el.parentElement.querySelectorAll('.ro-pill,.scr-line,.sb-w,.word-bank button')].map(label);
      }else if(el.matches(placements)){
        if(el.matches('.dm-zone')&&!el.closest('.dragmap')?.querySelector('.dm-sticker'))continue;
        type=el.matches('.ord-slot,.target-line .slot')?'Sequence':'Placement';
        const children=[...el.querySelectorAll('.chip,.token,[draggable=true],.bank-word,.sort-item,.dm-sticker')].map(label);
        const value=legacy?state(el).t:children.length?children.join(' → '):el.matches('.filled,.placed,[data-placed]')?label(el):'';
        answer=value||'';
        if(el.matches('.dm-zone')&&!legacy)answer=attemptedDrops.get(el)||(el.matches('.filled')?el.dataset.word||answer:'');
      }else{
        type='Transcript';answer=legacy?state(el).t||'':label(el);
      }
      const question=type==='Matching'?label(el):prompt(el,root);
      rows.push({type,prompt:question,options,answer:String(answer)});
      targets.push(target);
    }
  }
  for(const {target,row} of [...rotating.values(),...trainerAnswers.values()]){
    if(roots.some(n=>n.contains(target))&&!covered.some(n=>n.contains(target))){
      rows.push(row);targets.push(target);
    }
  }
  return {rows,targets};
}

export function collect(module,doc=document,legacy=null,visitor){
  const parts=lessonParts(doc);
  const groups=parts.length?parts:[doc.body];
  if(legacy)parts.forEach((part,i)=>{if(!part.id)part.id='lp-section-'+i});
  const output=[],covered=[];
  groups.forEach((part,index)=>{
    if(module!=='all'&&String(index)!==module)return;
    const roots=partContent(part);
    covered.push(...roots);
    const {rows,targets}=describe(roots,legacy);
    const title=label(part.querySelector('h2,h3,.game-title,.mech-title,.ri-title'))||'Section '+(index+1);
    const context=roots.map(prose).join('\n').slice(0,30000);
    output.push({index,title,context,rows});
    visitor?.(index,targets,roots.at(-1),rows);
  });
  if(module==='all' && parts.length){
    const {rows,targets}=describe([doc.body],legacy,covered);
    if(rows.length){
      output.push({index:parts.length,title:'Additional exercises',context:'',rows});
      visitor?.(parts.length,targets,doc.body,rows);
    }
  }
  return output;
}

// Read answer keys from the actual lesson, never from submission data.
export function verifiedKeys(doc){
  const keys=new Map();
  const code=[...doc.scripts].map(s=>s.textContent).join('\n');
  if(code.includes('.mcq-opts')&&code.includes('dataset.ans')&&code.includes('dataset.v')){
    for(const row of doc.querySelectorAll('.mcq-row[data-ans]')){
      const buttons=[...row.querySelectorAll('.mcq-opts button[data-v]')];
      const correct=buttons.find(x=>x.dataset.v.toLowerCase()===row.dataset.ans.toLowerCase());
      if(correct)keys.set(JSON.stringify([prose(row.querySelector('.mcq-q')),buttons.map(label)]),label(correct));
    }
  }
  if(code.includes('.cloze-in')&&code.includes('dataset.ans')){
    for(const field of doc.querySelectorAll('input.cloze-in[data-ans]')){
      if(field.dataset.ans && !/[|/—]/.test(field.dataset.ans))keys.set(JSON.stringify([prompt(field,doc),[]]),field.dataset.ans);
    }
  }
  return keys;
}


// Only trusted markup fetched from the lesson is used for the optional original view.
// Student input is applied as text, never parsed as HTML. No scripts or form submission.
export function originalPanel(source,path,section){
  const frame=document.createElement("iframe");
  frame.title=section.title;
  frame.setAttribute("sandbox","");
  frame.loading="lazy";
  const copy=source.cloneNode(true);
  const roots=lessonParts(copy);
  const root=roots[section.index] || (!roots.length&&section.index===0?copy.body:null);
  if(!root)return null;
  const nodes=partContent(root);
  const {rows,targets}=describe(nodes,null);
  const used=new Set();
  rows.forEach((r,i)=>{
    const match=section.rows.find(x=>!used.has(x)&&x.prompt===r.prompt&&x.type===r.type&&JSON.stringify(x.options)===JSON.stringify(r.options));
    if(!match)return;
    used.add(match);
    const field=targets[i];
    if(field.matches("textarea"))field.textContent=match.answer;
    if(field.matches("input"))field.setAttribute("value",match.answer);
    if(field.matches("select"))for(const o of field.options)o.toggleAttribute("selected",label(o)===match.answer);
    if(field.matches(placements))field.textContent=match.answer||"___";
    for(const child of field.querySelectorAll("button,label,.choice,.pill")){
      if(match.answer&&match.answer.split(" · ").includes(label(child)))child.style.outline="3px solid #dd713b";
    }
    if(match.answer){
      const text=copy.createElement("span");
      text.textContent="Student: "+match.answer;
      text.style.cssText="display:block;padding:6px 10px;background:#fff3dc;color:#472f1a;white-space:pre-wrap;overflow-wrap:anywhere";
      (field.closest('tr')||field).after(text);
    }
  });
  if(root!==copy.body){
    for(const n of nodes)n.style.setProperty('display','block','important');
    copy.body.replaceChildren(...nodes);
  }
  copy.querySelectorAll('script,base,iframe,object,embed,meta[http-equiv],link:not([rel=stylesheet]),nav,footer,dialog,form button[type=submit]').forEach(e=>e.remove());
  for(const n of copy.querySelectorAll('*')){
    for(const a of [...n.attributes])if(/^on/i.test(a.name))n.removeAttribute(a.name);
    if(n.matches('input,textarea,button,select'))n.disabled=true;
    if(n.matches('a'))n.removeAttribute('href');
  }
  const base=copy.createElement('base');base.href=new URL(path,location.origin).href;
  const policy=copy.createElement('meta');policy.httpEquiv='Content-Security-Policy';
  policy.content="default-src 'none'; img-src "+location.origin+" data:; media-src "+location.origin+"; style-src "+location.origin+" 'unsafe-inline'; font-src "+location.origin+" data:; form-action 'none'";
  copy.head.prepend(policy,base);
  frame.srcdoc='<!doctype html>'+copy.documentElement.outerHTML;
  return frame;
}
