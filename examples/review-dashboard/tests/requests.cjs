// Asks & to-dos: whose move, hidden noise, and one status shared with Findings.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const payload=JSON.parse(fs.readFileSync('site/Requests.html','utf8').match(/<script id="browse-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const script=fs.readFileSync('src/browse/requests.js','utf8');
function environment(data,hash='',saved={}) {
  const nodes=new Map(),store=new Map([[data.editsKey,JSON.stringify(saved)]]);
  class Node {
    constructor(tag='div',text=''){this.tagName=tag;this._text=text;this.children=[];this.value='';this.dataset={};}
    set textContent(v){this._text=String(v);this.children=[];} get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
    append(...n){this.children.push(...n);} replaceChildren(...n){this.children=n;this._text='';} setAttribute(){} addEventListener(){}
  }
  const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
  get('browse-data').textContent=JSON.stringify(data);
  const ctx={document:{getElementById:get,createElement:t=>new Node(t),createTextNode:t=>new Node('text',t),querySelectorAll:()=>[]},
    window:{addEventListener(){}},location:{hash},history:{replaceState(){}},URLSearchParams,Date,
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}};
  vm.createContext(ctx);vm.runInContext(script,ctx);
  return {get,store,run:code=>vm.runInContext(code,ctx)};
}
const all=environment(payload);
assert(payload.rows.length>0&&all.run('results().length')>0);
assert(all.run("results().every(r=>r.on.includes('me'))"),'the first tab is what is on me');
assert(all.run("state.tab='others';results().length>0&&results().every(r=>r.on.includes('others'))"));
assert(all.run("state.tab='all';results().every(r=>!['closed','archived'].includes(status(r)))"));
const row={id:'a',kind:'ask',title:'Ask',body:'',date:'2026-01-01',status:'not_set',routine:false,through:'',on:['me'],who:'',people:['p'],sources:[]};
const base={editsKey:'my-network-ask-edits-v1:fictional',people:{p:'Person'},rows:[row,{...row,id:'b',routine:true},{...row,id:'c',through:'2000-01-01'},{...row,id:'d',on:[]}]};
const small=environment(base);
assert.equal(small.run("results().map(r=>r.id).join()"),'a','routine and likely expired asks are hidden');
assert.equal(small.run("state.hidden='1';results().map(r=>r.id).join()"),'a,b,c');
assert.equal(small.run("state.tab='all';results().length"),4,'an unrecorded direction still appears under All');
assert.equal(environment(base,'#person=p').run('state.tab'),'all');
// A status saved here keeps the expiry chosen in Findings, and the key is the one Findings reads.
const kept=environment(base,'',{a:{status:'',expiry:'date',date:'2099-01-01'}});
kept.run("saveStatus(data.rows[0],'closed')");
assert.deepEqual(JSON.parse(kept.store.get(base.editsKey)).a,{status:'closed',expiry:'date',date:'2099-01-01'});
assert.equal(kept.run("results().some(r=>r.id==='a')"),false);
assert.equal(environment(base,'',{c:{expiry:'none'}}).run("results().map(r=>r.id).join()"),'a,c');
assert(fs.readFileSync('src/viewer.template.html','utf8').includes("'my-network-ask-edits-v1:' + (data.synthetic ? 'fictional'"));
console.log('Passed ask ownership tabs, hidden noise, deep links and shared status storage.');
