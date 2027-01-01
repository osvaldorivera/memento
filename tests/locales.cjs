const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {JSDOM}=require('jsdom');
const languages=['es','fr','pt','ja'];
const html=readFileSync('downloads/web/index.html','utf8');
const bundle=readFileSync('downloads/web/app.js','utf8');
const scripts=['i18n',...languages.map(l=>'i18n/'+l),'i18n/phrases','i18n/runtime']
  .map(name=>readFileSync(name+'.js','utf8')).join('\n;\n');
assert.ok(bundle.includes(scripts),'offline shell must include the current catalogs');
const slots=text=>(text.match(/\{\d+\}/g)||[]).sort().join(',');
(async()=>{
  for(const [index,lang] of languages.entries()){
    const {window:w}=new JSDOM(html,{url:'https://memento.observer/app/',runScripts:'outside-only'});
    w.localStorage.setItem('memento.language',lang);
    w.eval(scripts);
    const all=w.MESTO_I18N,d=w.document;
    const check=(source,translated)=>{
      assert.ok(translated?.trim(),lang+' missing '+source);
      assert.equal(slots(translated),slots(source),lang+' '+source);
    };
    for(const [key,value] of Object.entries(all.en))check(value,all[lang][key]);
    for(const [source,row] of Object.entries(all.phrases))check(source,row[index]);
    assert.equal(d.documentElement.lang,lang);
    assert.equal(d.querySelector('.language').value,lang);
    assert.equal(d.title,all[lang].title);
    assert.equal(d.querySelector('#settings h2').textContent.trim(),all[lang].settingsTitle);
    const name=d.querySelector('#activeProfile');
    name.textContent='Reading';
    const button=d.querySelector('#confirmData');
    button.textContent='Replace tables';
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(name.textContent,'Reading');
    assert.equal(button.textContent,all[lang].replaceTables);
    assert.ok(w.mementoLocale.format('Replace all tables with {0} profiles? Active profile: {1}, age {2}, estimate {3} years.',1,'Reading',35,80).includes('Reading'));
    const select=d.querySelector('.language');
    d.querySelector('#webBar').dataset.state='temporary';
    w.confirm=()=>false;
    select.value='en';
    await select.onchange();
    assert.equal(select.value,lang);
    assert.equal(w.localStorage.getItem('memento.language'),lang);
    w.close();
    const run=(...args)=>execFileSync('./memento',['--lang',lang,...args],{encoding:'utf8'});
    const chart=run('--plain','--age','35','--life','80');
    assert.ok(chart.includes(['Edad','Âge','Idade','年齢'][index]));
    assert.ok(chart.includes('1820')&&chart.includes('2340'));
    assert.ok(run('--help').includes('milestone X'));
  }
  console.log('PASS: offline catalog parity, substitutions, dynamic labels, private names, CLI charts and help in es/fr/pt/ja');
})().catch(error=>{console.error(error);process.exitCode=1});
