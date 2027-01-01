// Run the shipped single file against a real rasterizer. DOM layout, dialogs
// and browser scheduling are stubbed, so this complements tests/browser.cjs.
const {JSDOM} = require('jsdom');
const {createCanvas, Path2D} = require('@napi-rs/canvas');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const html = fs.readFileSync('downloads/memento.html','utf8');
const {window:w} = new JSDOM(html, {runScripts:'outside-only', pretendToBeVisual:true});
const $ = id => w.document.getElementById(id);
const code = w.document.querySelector('script').textContent;
assert.ok(html.includes(createHash('sha256').update(code).digest('base64')));
const observers = [];
const images = new Map();
let width = 1040;
let download;
Object.assign(w, {
  TextEncoder, Path2D, Blob,
  matchMedia: () => ({matches:true, addEventListener(){}}),
  IntersectionObserver: class {observe(){} disconnect(){}},
  ResizeObserver: class {constructor(cb){observers.push(cb)} observe(){} disconnect(){}},
});
Object.assign(w.HTMLDialogElement.prototype, {
  showModal(){this.open=true}, close(){this.open=false; this.dispatchEvent(new w.Event('close'))}
});
w.HTMLElement.prototype.scrollIntoView = () => {};
w.HTMLCanvasElement.prototype.getContext = function(){
  if(!images.has(this)) images.set(this,createCanvas(this.width,this.height));
  return images.get(this).getContext('2d');
};
w.HTMLCanvasElement.prototype.toBlob = function(cb) {
  cb(new Blob([images.get(this).toBuffer('image/png')], {type:'image/png'}));
};
w.URL.createObjectURL = b => {download=b;return 'blob:mock'};
w.HTMLAnchorElement.prototype.click = () => {};
for(const el of [$('surface'),$('weeks')]) Object.defineProperty(el,'clientWidth',{get:()=>width});
Object.defineProperty($('weeks'),'clientHeight',{get:()=>$('weeks').height});
for (const prop of ['width','height']) {
  const d = Object.getOwnPropertyDescriptor(w.HTMLCanvasElement.prototype,prop);
  Object.defineProperty($('weeks'),prop,{get(){return d.get.call(this)},set(v){
    d.set.call(this,v);
    if(images.has(this)) images.get(this)[prop]=v;
  }});
}
(async()=>{
const tick = () => new Promise(resolve=>setImmediate(resolve));
process.env.MEMENTO_DIR = fs.mkdtempSync('.build/page-');
const profile = {postMessage(p) {
  const read = p === 'read';
  return JSON.parse(execFileSync('./memento',[read?'--profile':'--save-profile'],
    {input:read?'':JSON.stringify(p), encoding:'utf8'}));
}};
w.webkit = {messageHandlers:{profile}};
w.eval(code);
await tick();
assert.ok($('failure').hidden);
assert.equal($('lived').textContent,'1,820');
assert.equal($('motion').getAttribute('aria-label'),'Play dot fill');
const untouched=profile.postMessage('read');
assert.equal($('headerGlass').classList.contains('running'),false);
$('headerGlass').click();
assert.equal($('headerGlass').classList.contains('running'),true);
assert.equal($('hg-glass'),null);
assert.deepEqual(profile.postMessage('read'),untouched);
$('motion').click();
assert.equal($('motion').getAttribute('aria-label'),'Pause dot fill');
$('motion').click();
const key = k=>$('weeks').dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true}));
$('weeks').focus();
key('Home');key('ArrowDown');
assert.equal($('weeks').getAttribute('aria-valuenow'),'105');
const tallHeight = $('weeks').height;
w.innerHeight = 340;
w.dispatchEvent(new w.Event('resize'));
assert.ok($('weeks').height < tallHeight);
assert.equal($('weeks').getAttribute('aria-valuemax'),'4160');
w.innerHeight = 768;
w.dispatchEvent(new w.Event('resize'));
assert.equal($('weeks').height,tallHeight);
width=295;
observers[0]();
key('Home');key('ArrowDown');
assert.equal($('weeks').getAttribute('aria-valuenow'),'53');
key('Escape');
assert.equal($('weeks').getAttribute('aria-valuenow'),'1821');
$('edit').click();
const submit = id=>$(id).dispatchEvent(new w.Event('submit',{cancelable:true}));
for (const age of ['', '90', '21.5', '-1']) {
  $('age').value=age;
  submit('lifeForm');
  assert.ok($('settings').open && $('error').textContent);
  assert.equal($('lived').textContent,'1,820');
}
$('age').value='20';
submit('lifeForm');
assert.ok(!$('estimateReview').hidden);
assert.match($('estimateReviewText').textContent,/change to the model, not time passing/);
assert.equal($('lived').textContent,'1,820');
$('cancelEstimate').click();
assert.ok($('estimateReview').hidden);
assert.equal($('lived').textContent,'1,820');
submit('lifeForm');
assert.ok(!$('estimateReview').hidden);
$('confirmEstimate').click();
await tick();
assert.ok($('estimateReview').hidden);
assert.equal($('lived').textContent,'1,040');
$('milestone').click();
const now=new Date();
const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
$('milestoneName').value='Graduation'; $('milestoneStart').value=today;
submit('milestoneForm');
await tick();
let saved=profile.postMessage('read');
assert.equal(saved.milestones[0].name,'Graduation');
assert.equal(saved.milestones[0].start_week,20*52);
$('edit').click(); $('shape').value='square'; submit('lifeForm');
await tick();
saved=profile.postMessage('read');
assert.equal(saved.shape,'square');
assert.equal(saved.milestones[0].start_week,20*52);
$('profileButton').click();
$('profileName').value='Sibling'; $('profileAge').value='42'; $('profileSpan').value='91';
submit('profileForm');
await tick();
saved=profile.postMessage('read');
assert.equal(saved.active_profile,'Sibling');
assert.equal(saved.age,42);
assert.equal(saved.profiles.length,2);
$('profileButton').click();
$('profilesList').querySelector('[aria-label="Use default profile"]').click();
await tick();
saved=profile.postMessage('read');
assert.equal(saved.active_profile,'default');
assert.equal(saved.age,20);
assert.equal(saved.shape,'square');
assert.equal(saved.milestones[0].name,'Graduation');
$('profileButton').click();
$('profileName').value='Parent'; $('profileAge').value='67'; $('profileSpan').value='94';
submit('profileForm');
await tick();
saved=profile.postMessage('read');
assert.equal(saved.active_profile,'Parent');
assert.equal(saved.profiles.length,3);
$('profileButton').click();
$('profilesSearch').value='sib';
$('profilesSearch').dispatchEvent(new w.Event('input',{bubbles:true}));
assert.equal($('profilesList').children.length,1);
assert.equal($('profilesList').textContent.includes('Sibling'),true);
$('profilesSearch').value='';
$('profilesSearch').dispatchEvent(new w.Event('input',{bubbles:true}));
$('profilesList').querySelector('[aria-label="Use Sibling profile"]').click();
await tick();
saved=profile.postMessage('read');
assert.equal(saved.active_profile,'Sibling');
assert.equal(saved.age,42);
$('activity').click();
$('minutes').value='2000';
submit('taskForm');
assert.ok($('taskError').textContent);
$('minutes').value='480';
submit('taskForm');
await tick();
assert.equal(saved.span,91);
assert.match($('projection').textContent,/728 weeks lived/);
$('activity').click();
w.document.querySelector('[data-min="60"]').click();
submit('taskForm'); await tick();
saved=profile.postMessage('read');
assert.equal(saved.minutes,540);
assert.deepEqual(saved.activities.map(a=>a.name),['Sleep','Reading']);
assert.match($('projection').textContent,/Reading.*91 weeks lived/);
// Follow the same blocks through the compact and wide board layouts.
for(const size of [295,1040]){
  width=size; observers[0]();
  key('Home');
  assert.match($('weeks').getAttribute('aria-valuetext'),/Sleep/);
  const cols=size===295?52:104;
  for(let i=0;i<728/cols;i++)key('ArrowDown');
  assert.equal($('weeks').getAttribute('aria-valuenow'),'729');
  assert.match($('weeks').getAttribute('aria-valuetext'),/Reading/);
  key('Escape');
  assert.doesNotMatch($('weeks').getAttribute('aria-valuetext'),/Reading|Sleep/);
}
// Verify the terminal PNG independently of its CSV output.
const png=execFileSync('./memento',['--png']);
const start=png.indexOf('IDAT')+4;
const pixels=require('node:zlib').inflateSync(png.subarray(start,start+png.readUInt32BE(start-8)));
for(let i=0;i<91*52;i++){
  const col=i%104,row=Math.floor(i/104);
  const x=9+14*col+Math.floor(12.04*Math.floor(col/26));
  const y=9+14*row+Math.floor(12.04*Math.floor(row/5));
  assert.equal(pixels[y*(png.readUInt32BE(16)+1)+x+1],i<728?4:i<819?5:i<2184?1:i===2184?3:0);
}
$('activity').click();
assert.match($('dailyBudget').textContent,/900/);
$('task').value='Work'; $('minutes').value='901';
submit('taskForm'); await tick();
assert.match($('taskError').textContent,/900/);
assert.equal(profile.postMessage('read').revision,saved.revision);
$('tasks').close();
$('expand').click();
assert.ok($('panel').classList.contains('expanded'));
$('expand').click();
  $('download').click(); $('csv').click();
  assert.equal(await download.text(),execFileSync('./memento',['--csv'],{encoding:'utf8'}));
  const rows=(await download.text()).trim().split('\n').slice(1);
  assert.equal(rows.length,91*52);
  rows.forEach((row,i)=>assert.equal(row.split(',').at(-3),i<728?'"Sleep"':i<819?'"Reading"':'"None"'));
  $('download').click(); $('png').click();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(download.type,'image/png');
  fs.writeFileSync('.build/activity.png',Buffer.from(await download.arrayBuffer()));
  $('remove').click();
  await tick();
  assert.ok($('overlay').hidden);
  assert.equal(profile.postMessage('read').activities.length,2);
  $('activity').click(); $('toggleStack').click(); await tick();
  assert.equal(profile.postMessage('read').minutes,540);
  $('activity').click();
  $('savedTasks').lastElementChild.querySelector('button').click();
  $('task').value='Books'; $('minutes').value='120';
  submit('taskForm'); await tick();
  assert.match($('projection').textContent,/Books.*182 weeks lived/);
  $('activity').click();
  $('savedTasks').firstElementChild.lastElementChild.click(); await tick();
  assert.deepEqual(profile.postMessage('read').activities,[{name:'Books',minutes:120}]);
  // Simulate WebKit's asynchronous save replies without opening a system panel.
  w.FileReader = class {
    readAsDataURL() { this.result = 'data:text/csv;base64,YQ=='; this.onload(); }
  };
  const save = {};
  w.webkit = {messageHandlers:{save}};
  $('download').click();
  for (const answer of ['cancel','error','saved']) {
    save.postMessage = async ({ext}) => {
      assert.equal(ext, 'csv');
      if (answer === 'error') throw new Error('Write denied');
      return answer === 'saved';
    };
    $('csv').click();
    assert.ok($('png').disabled);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal($('exports').open, answer !== 'saved');
    assert.equal(!!$('saveError').textContent, answer === 'error');
    assert.ok(!$('png').disabled);
  }
  console.log('PASS: embedded Blood, controls, keyboard, validation, shape, milestone mapping, activity, PNG, terminal CSV parity');
  w.close();
})().catch(e=>{w.close();throw e});
