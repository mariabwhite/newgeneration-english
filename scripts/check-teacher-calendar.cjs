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
        JSON.stringify({role:"teacher",teacher_password:"fixture-only"})));
      let rows=[{student:"fixture",id:"lesson",name:"Demo",date:"2026-12-27",linked:false,revision:"before",topic:"Example"}];
      await page.route("**/*",route=>{
        const req=route.request(),url=new URL(req.url()),path=url.pathname.slice(1);
        if(url.hostname==="fixture.invalid" && /^cabinet\/[\w.-]+$/.test(path) && fs.existsSync(path)){
          return route.fulfill({path});
        }
        if(path==="functions/v1/all-data")return route.fulfill({json:{students:[],teacher:{name:"Test"},contracts:[],reports:[]}});
        if(path==="auth/v1/token")return route.fulfill({json:{access_token:"mock"}});
        if(path==="rest/v1/rpc/nge_teacher_calendar" && req.headers().authorization==="Bearer mock"){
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
      await cal.locator("input[type=email]").fill("demo@example.invalid");
      await cal.locator("input[type=password]").fill("fixture");
      await cal.locator("button[type=submit]").click();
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
