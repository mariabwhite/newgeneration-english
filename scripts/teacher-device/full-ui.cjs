const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");

async function main(){
  const browser=await chromium.launch();
  try {
    for (const width of [390,1366]){
      const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:"block"});
      page.setDefaultTimeout(4000);
      const errors=[],writes=[];
      page.on("pageerror",e=>errors.push(e.message));
      await page.addInitScript(()=>localStorage.setItem("nge_session_v2",
        JSON.stringify({role:"teacher",deviceUnlock:true})));
      let rows=[{student:"fixture",id:"lesson",name:"Demo",date:"2026-12-27",linked:false,revision:"before",topic:"Example"}];
      await page.route("**/*",route=>{
        const req=route.request(),url=new URL(req.url()),path=url.pathname.slice(1);
        if(url.hostname==="fixture.invalid" && (path.startsWith('cabinet/assets/vendor/')|| /^cabinet\/[\w.-]+$/.test(path)) && fs.existsSync(path)){
          if(path==="cabinet/teacher.html")return route.fulfill({contentType:"text/html",body:fs.readFileSync(path,"utf8").replace("<head>",'<head><script src="/cabinet/lab-client.js"></script>')});
          return route.fulfill({path});
        }
        if(path==="api/teacher-device/data")return route.fulfill({json:{students:[{id:"fixture",name:"Demo",lessons:[],schedule:""}],teacher:{name:"Test"},contracts:[],reports:[],lessons:rows}});
        if(path==="api/teacher-device/status")return route.fulfill({json:{paired:true,authorized:true}});
        if(path==="api/teacher-device/lab")return route.fulfill({json:{items:[],events:[]}});
        if(path==="cabinet/lesson-catalog.json")return route.fulfill({json:[]});
        if(path==="auth/v1/token")return route.fulfill({json:{access_token:"mock"}});
        if(path==="api/teacher-device/calendar"){
          const data=req.postDataJSON();
          if(data.operation==="list")return route.fulfill({json:rows});
          writes.push(data);
          if(data.operation==="move")rows=[{...rows[0],date:data.target_date,revision:"after"}];
          else rows=[];
          return route.fulfill({json:{warning:rows.length?null:"NO_SUBSCRIPTION"}});
        }
        return route.abort();
      });
      await page.goto("https://fixture.invalid/cabinet/teacher.html?bust=1");
      const cal=page.locator("#calendar");
      await page.locator("[data-start-lesson]").first().click();
      await page.locator("#teacherLessonTitle").waitFor();
      await page.locator(".lesson-action--close").first().click();
      assert.equal(await page.evaluate(()=>window.ngeLab.current()),true);
      assert.equal(await cal.locator("input[type=email]:visible").count(),0);
      assert.equal(await page.evaluate(()=>localStorage.getItem("nge-room-session")),null);
      await cal.getByText("Перенести",{exact:true}).click();
      await cal.locator("input[type=date]").fill("2026-12-28");
      await cal.getByText("Подтвердить").click();
      await cal.getByText("28.12.2026 · Demo").waitFor();
      assert(await cal.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await cal.getByText("Завершить",{exact:true}).click();
      await cal.getByText(/Списания не будет/).waitFor();
      await cal.getByText("Подтвердить").click();
      await cal.getByText(/Урок завершён без списания/).waitFor();
      assert.deepEqual(writes.map(w=>[w.operation,w.expected_revision]),[["move","before"],["completed","after"]]);
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(width,"OK");
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
