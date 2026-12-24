import { h, ref, onMounted, onUnmounted } from "./assets/vendor/vue-3.5.47.mjs";

export const LessonTimer = {
  props: ["role","roomId"],
  setup({role,roomId}) {
    const teacher = role === "teacher";
    const topic = "lab-sync:" + roomId;
    const dialog = ref(null), remaining = ref(0), minutes = ref(5), seconds = ref(0);
    const busy = ref(false), error = ref(""), ready = ref(false), expired = ref(false);
    const mode=ref("Countdown"), started=ref(0), stopped=ref(null);
    let cursor = 0, end = 0, interval, poll, pending, disposed = false;
    const pad = n => String(n).padStart(2,"0");
    const clock = () => pad(Math.floor(remaining.value/60))+":"+pad(remaining.value%60);
    function tick(){
      remaining.value = started.value ? Math.max(0,Math.floor((Date.now()-started.value)/1000))
        : stopped.value ?? Math.max(0,Math.ceil((end-Date.now())/1000));
      expired.value=end>0&&!remaining.value&&Date.now()-end<10000;
    }
    // Read the same ordered events after reconnects and on a late join.
    function read(){
      if (pending) return pending;
      clearTimeout(poll);
      pending = (async()=>{
        let more;
        do {
          const response = await window.ngeLessonRequest("events?topic="+encodeURIComponent(topic)+"&after="+cursor,
            {cache:"no-store",signal:AbortSignal.timeout(6000)});
          if(!response.ok)throw Error();
          const {events} = await response.json();
          for(const [id,event] of events){
            cursor=id;
            if(event.event!=="lesson-timer"||event.payload?.role!=="teacher")continue;
            const value=event.payload.end;
            if(!Number.isSafeInteger(value)||value<0)continue;
            end=value;
            const {start,elapsed}=event.payload;
            started.value=!end&&Number.isSafeInteger(start)&&start>0?start:0;
            stopped.value=!end&&!started.value&&Number.isSafeInteger(elapsed)&&elapsed>=0?elapsed:null;
            if(started.value||stopped.value!==null)mode.value="Stopwatch";
            else if(end)mode.value="Countdown";
          }
          more=events.length===200;
        } while(more&&!disposed);
        ready.value=true;
        tick();
      })().catch(()=>{ready.value=false}).finally(()=>{
        pending=null;
        if(!disposed)poll=setTimeout(read,ready.value?650:2000);
      });
      return pending;
    }
    async function change(duration,extra={}){
      if(!teacher||busy.value)return;
      busy.value=true;
      error.value="";
      try {
        const response=await window.ngeLessonRequest("events",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({topic,type:"broadcast",event:"lesson-timer",
            payload:{role,end:duration?Date.now()+duration*1000:0,...extra}}),
          signal:AbortSignal.timeout(6000)
        });
        if(!response.ok)throw Error();
        await pending;
        await read();
        if(!ready.value)throw Error();
        dialog.value.close();
      }catch{error.value="Could not sync the timer. Check your connection."}
      finally{busy.value=false}
    }
    onMounted(()=>{
      read();
      interval=setInterval(tick,200);
      document.addEventListener("visibilitychange",read);
    });
    onUnmounted(()=>{
      disposed=true;
      clearTimeout(poll);
      clearInterval(interval);
      document.removeEventListener("visibilitychange",read);
    });
    function field(label,value,max){
      return h("label",{},[label,h("input",{type:"number",inputmode:"numeric",min:0,max,step:1,
        value:value.value,onInput:e=>{value.value=e.target.value;error.value=""}})]);
    }
    return ()=>{
      const frozen=stopped.value!==null;
      const active=!!started.value||(!frozen&&remaining.value>0);
      const up=mode.value==="Stopwatch";
      const finished=expired.value;
      const label=active||frozen?clock():finished?"Time’s up":"Timer";
      const control=h("button",{type:"button",class:"lesson-action lesson-timer",
        disabled:!teacher,"data-running":active,"aria-label":teacher?"Timer, "+label:"Lesson timer, "+label,
        title:teacher?"Set or stop the lesson timer":"The teacher controls this timer",
        onClick:teacher?()=>{error.value="";dialog.value.showModal()}:undefined
      },[h("span",{"aria-hidden":"true"},started.value?"↑":frozen?"Ⅱ":"◷"),label,!ready.value&&active?" · offline":null]);
      if(!teacher)return control;
      return [control,h("dialog",{ref:dialog,class:"lesson-dialog timer-dialog","aria-label":"Lesson timer"},[
        h("header",{class:"lesson-dialog__header"},[
          h("h2","Lesson timer"),
          h("button",{type:"button",class:"lesson-action","aria-label":"Close timer",onClick:()=>dialog.value.close()},"×")
        ]),
        h("form",{class:"lesson-dialog__body",onSubmit:e=>{
          e.preventDefault();
          if(active)return;
          if(up)return change(0,{start:Date.now()});
          const duration=Number(minutes.value)*60+Number(seconds.value);
          if(!Number.isInteger(duration)||duration<1){error.value="Enter at least one second.";return}
          change(duration);
        }},[
          !active&&h("div",{class:"timer-modes"},["Countdown","Stopwatch"].map(name=>
            h("button",{type:"button",class:"lesson-action"+(mode.value===name?" lesson-action--primary":""),
              "aria-pressed":mode.value===name,disabled:busy.value,onClick:()=>{mode.value=name;error.value=""}},name))),
          active||up?h("output",active||frozen?clock():"00:00"):h("div",{class:"timer-fields"},[field("Minutes",minutes,99),field("Seconds",seconds,59)]),
          h("p",up?"Everyone in this lesson can see the elapsed time.":"Everyone in this lesson can see the countdown."),
          error.value&&h("p",{role:"alert"},error.value),
          active?h("button",{type:"button",class:"lesson-action lesson-action--primary",disabled:busy.value,
            onClick:e=>{e.preventDefault();tick();change(0,started.value?{elapsed:remaining.value}:{})}},up?"Stop stopwatch":"Stop timer"):
            h("button",{type:"submit",class:"lesson-action lesson-action--primary",disabled:busy.value||!ready.value},up?(frozen?"Restart from zero":"Start stopwatch"):"Start timer"),
          frozen&&up&&h("button",{type:"button",class:"lesson-action",disabled:busy.value,onClick:()=>change(0)},"Reset")
        ])
      ])];
    };
  }
};
