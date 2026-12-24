// Generated-script Node VM behavior only; no browser automation or visual claim.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(process.argv[2]||'site/wiki/index.html','utf8');
const blocks=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const script=blocks.find(s=>s.includes('directory-records'));assert(script);
const responsive=blocks.filter(s=>s.includes('index-toc')&&s.includes('matchMedia')&&s!==script).join('\n');
const returnPath=html.match(/<template id="directory-records"[^>]*data-return-path="([^"]+)"/)?.[1]||'person-profiles/index.html';
function run(n,hash='',mobile=false){
 class Element{constructor(){this.children=[];this.dataset={};this.value='';this.attributes={};}addEventListener(k,f){this[k]=f;}setAttribute(k,v){this.attributes[k]=String(v);}append(...v){this.children.push(...v);}replaceChildren(...v){this.children=v;}focus(){}scrollIntoView(){}}
 const ids=new Map(),byId=id=>{if(!ids.has(id))ids.set(id,new Element());return ids.get(id);};
 const rows=Array.from({length:n},(_,i)=>{const a={href:'demo-'+i+'.html',getAttribute(){return 'demo-'+i+'.html'}};return {dataset:{search:i===0?'José Research café':i===1?'Jose Engineer':'Fictional Reader '+i},querySelector:()=>a,a};});
 byId('directory-records').dataset.returnPath=returnPath;byId('directory-records').content={querySelectorAll:()=>rows};byId('index-toc').open=true;
 const events={},location={hash,pathname:'/'+returnPath,search:''},route=(a,b,u)=>location.hash=u.includes('#')?'#'+u.split('#')[1]:'';
 const context={document:{getElementById:byId,createElement:()=>new Element()},location,history:{replaceState:route,pushState:route},window:{matchMedia:()=>({matches:mobile})},addEventListener:(k,f)=>events[k]=f,URLSearchParams};
 vm.runInNewContext(script+'\n'+responsive,context);
 return {rows,get:byId,location,change(h){location.hash=h;events.hashchange();}};
}
for(const n of [0,1,50,51,137,1000]){
 const e=run(n),seen=new Set(),pages=Math.max(1,Math.ceil(n/50));
 for(let p=1;p<=pages;p++){e.change('#page='+p);const rows=e.get('directory-page').children;assert(rows.length<=50);for(const row of rows)seen.add(row.a.href.split('?')[0]);assert.equal(e.get('directory-pages-top').children.length,e.get('directory-pages-bottom').children.length);}
 assert.equal(seen.size,n);assert.equal(e.get('directory-page').children.length,n?(n%50||50):0);
 if(pages>1){assert(e.get('directory-pages-top').children.at(-1).disabled);e.get('directory-pages-top').children[0].onclick();assert.equal(e.location.hash,pages>2?'#page='+(pages-1):'');}
 e.get('search').value='zzzz';e.get('search').input();assert.equal(e.get('directory-page').children.length,0);assert(e.get('directory-pages-top').hidden);
}
const e=run(137,'#q=CAFE+JOSE');assert.equal(e.get('directory-page').children.length,1);assert(e.rows[0].a.href.includes(encodeURIComponent(returnPath+'#q=CAFE+JOSE')));e.get('search').value='jose';e.get('search').input();assert.equal(e.get('directory-page').children.length,2);assert.equal(e.location.hash,'#q=jose');
assert.equal(run(2,'#themes',true).location.hash,'#themes');assert.equal(run(2,'#themes',true).get('index-toc').open,false);assert(run(2).get('index-toc').open);
const template=html.match(/<template id="directory-records"[^>]*>([\s\S]+?)<\/template>/)[1];assert((template.match(/<li data-search=/g)||[]).length>0);
console.log('Passed generated directory 0/1/50/51/137/1000-row paging, exact/last/previous pages, full-corpus multiword/case/diacritic search, empty/clamped results, return hashes, theme anchors and mobile disclosure (VM only).');
