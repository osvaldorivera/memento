// Actual browser persistence and service worker test for CI and local Macs.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  const {preview}=await import('./serve.mjs');
  const {url,server,pin}=await preview(0);
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--ignore-certificate-errors-spki-list='+pin]});
    const context=await browser.newContext({reducedMotion:'reduce',locale:'en-US'});
    const errors=[],requests=[];
    context.on('request',r=>requests.push([r.method(),r.url()]));
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    const response=await page.goto(url+'#install');
    assert.equal(new URL(response.url()).protocol,'https:');
    assert.ok(await page.evaluate(()=>window.isSecureContext));
    await page.locator('#installDialog[open]').waitFor();
    await page.waitForFunction(()=>document.querySelector('#offline').textContent.includes('Ready'));
    await page.keyboard.press('Escape');
    for(const width of [320,390,768,1366]){
      await page.setViewportSize({width,height:875});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:'.build/web-'+width+'.png',fullPage:true});
    }
    await page.locator('#customize').click();
    await page.fill('#age','24');
    await page.click('#lifeForm button[type=submit]');
    await page.click('#confirmEstimate');
    await page.waitForFunction(()=>document.querySelector('#webBar').dataset.state==='saved');
    const record=await page.evaluate(async()=>{
      const req=indexedDB.open('memento-tables');
      return new Promise((resolve,reject)=>{
        req.onerror=reject;
        req.onsuccess=()=>{
          const db=req.result;
          const read=db.transaction('local').objectStore('local').get('tables');
          read.onerror=reject;
          read.onsuccess=()=>{
            const r=read.result;
            resolve([r.key.extractable,r.key.algorithm.length,r.iv.length,r.age===undefined]);
            db.close();
          };
        };
      });
    });
    assert.deepEqual(record,[false,256,12,true]);
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#lived').textContent==='1,248');
    await page.click('#data');await page.click('#forget');await page.click('#confirmData');
    await page.waitForFunction(()=>document.querySelector('#webBar')?.dataset.state==='sample');
    assert.deepEqual(await context.cookies(),[]);
    for(const [method,target] of requests){
      assert.equal(method,'GET');assert.ok(target.startsWith(url));assert.equal(new URL(target).search,'');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: IndexedDB, offline reload, erase and browser network boundaries');
  }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
