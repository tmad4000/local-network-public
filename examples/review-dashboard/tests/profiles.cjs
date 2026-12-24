const fs=require('fs'),vm=require('vm'),assert=require('assert');
const path=require('path');const W=path.join(__dirname,'..');
const script=fs.readFileSync(W+'/src/profiles/paging.js','utf8');
function fixture(n){const findings=[],sources=[];for(let i=0;i<n;i++){const sid='whatsapp:fixture:'+i;sources.push({source_id:sid,date:'2024-03-10T08:00:00Z',direction:'inbound',source_file:'Synthetic fixture',line:i+1,source_record_id:String(i),reviewed_excerpts:[{text:'Citation body '+i}]});findings.push({canonical_id:'finding:fixture:'+i,title:'Fictional unique '+i,body:'Research café discussion',kind:'resource',source_created_at:'2024-03-10T08:00:00Z',roles:{resource_shared_by:[{label:'Fictional Person'}]},source_ids:[sid]});}return {findings,sources};}
function environment(data,hash=''){
 const nodes=new Map(),handlers={};
 class Node{
  constructor(tag='div',text=''){this.tagName=tag.toUpperCase();this._text=text;this.children=[];this.value='';this.hidden=false;this.attributes={};this.handlers={};}
  set id(v){this._id=v;nodes.set(v,this);}get id(){return this._id;}
  set textContent(v){this._text=String(v);this.children=[];}get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
  append(...items){this.children.push(...items);}replaceChildren(...items){this.children=[];this._text='';this.append(...items);}
  setAttribute(k,v){this.attributes[k]=String(v);}addEventListener(k,fn){this.handlers[k]=fn;}focus(){this.focused=true;}scrollIntoView(){this.scrolled=true;}
 }
 const get=id=>{if(!nodes.has(id)){const n=new Node();n.id=id;}return nodes.get(id);};get('profile-page-data').textContent=JSON.stringify(data);get('profile-citation-picker').hidden=true;
 const location={hash},context={document:{getElementById:get,createElement:t=>new Node(t),createTextNode:t=>new Node('text',t)},location,history:{state:null,replaceState:(a,b,url)=>{location.hash=url;}},window:{addEventListener:(k,fn)=>handlers[k]=fn},URLSearchParams,Map,Set,Number};
 vm.createContext(context);vm.runInContext(script.replace(/\}\)\(\);\s*$/,"window.__test={state,readRoute,renderFindings,renderSourcePicker,showSource,route,windowFor,setFilter,askBucket};})();"),context);
 return {get,context,change:hash=>{location.hash=hash;handlers.hashchange();},api:context.window.__test};
}
const countCards=e=>e.get('profile-findings-results').children.filter(n=>n.tagName==='ARTICLE').length;
const empty=environment(fixture(0));assert.equal(countCards(empty),0);assert(empty.get('profile-findings-results').textContent.includes('No findings'));assert.equal(empty.api.windowFor(0,100,50).page,1);
const small=environment(fixture(13));assert.equal(countCards(small),13);assert.equal(small.get('profile-source-detail').children.length,0);assert.equal(small.get('profile-source-list').children.length,0);
const large=environment(fixture(913));assert.equal(countCards(large),50);assert.equal(large.get('profile-source-detail').children.length,0);
large.change('#findings?q=&page=19');assert.equal(countCards(large),13);assert.equal(large.api.state.page,19);assert.equal(large.get('profile-findings-results').children[0].id,'finding:fixture:900');
assert(large.get('profile-pager-top').children.find(n=>n.textContent==='Next').disabled);
assert.equal(large.get('profile-pager-top').textContent,large.get('profile-pager-bottom').textContent);
large.change('#source-whatsapp%3Afixture%3A912');assert.equal(large.get('profile-source-detail').children.length,1);assert(large.get('profile-source-detail').textContent.includes('Citation body 912'));assert(large.get('profile-source-detail').textContent.includes('line 913'));assert(large.get('profile-source-detail').textContent.includes('inbound'));assert(large.get('profile-source-detail').textContent.includes('2024-03-10'));
const back=large.get('profile-source-detail').children[0].children.at(-1);assert.equal(back.href,'#findings?q=&page=19');large.change(back.href);assert.equal(countCards(large),13);
large.change('#findings?q=CAFE+research&page=1');assert.equal(countCards(large),50);assert.equal(large.get('profile-findings-count').textContent,'913 of 913 findings · 50 per page');
large.change('#findings?q=unique+900&page=100');assert.equal(countCards(large),1);assert.equal(large.api.state.page,1);
large.change('#findings?q=zzzz_missing&page=2');assert.equal(countCards(large),0);assert.equal(large.api.state.page,1);
large.change('#finding%3Afixture%3A900');assert.equal(countCards(large),13);assert.equal(large.api.state.page,19);
large.change('');assert.equal(countCards(large),50);assert.equal(large.api.state.page,1);assert.equal(large.api.state.query,'');
large.get('profile-citation-toggle').handlers.click();assert.equal(large.get('profile-source-list').children.length,50);assert(!large.get('profile-citation-picker').hidden);
large.api.state.sourcePage=999;large.api.renderSourcePicker();assert.equal(large.get('profile-source-list').children.length,13);assert.equal(large.api.state.sourcePage,19);
assert.equal(large.api.showSource('does-not-exist',false),false);assert(large.get('profile-source-detail').textContent.includes('not available'));
const direct=environment(fixture(913),'#source-whatsapp:fixture:912');assert(direct.get('profile-source-detail').textContent.includes('Citation body 912'));assert.equal(countCards(direct),50);
const initialLast=environment(fixture(913),'#findings?q=&page=19');assert.equal(countCards(initialLast),13);
const report={passed:true,cases:[0,13,913],default_finding_page_size:50,last_page_913:13,top_bottom_pagers_match:true,case_diacritic_word_search:true,empty_and_shrink_clamping:true,direct_finding_fragment_opens_own_page:true,citations_materialized_on_request:true,source_date_direction_locator_excerpt_preserved:true,source_fragment_plain_and_encoded:true,back_to_matching_findings:true,initial_route_restore:true,invalid_source_safe:true};
console.log(JSON.stringify(report));

const grouped=fixture(2);grouped.findings[0].kind='ask';
const selected=environment(grouped,'#findings?category=ask&page=1');
assert.equal(countCards(selected),1);
assert.equal(selected.api.state.category,'ask');
assert(selected.api.route().includes('category=ask'));
selected.change('#findings?category=unknown');
assert.equal(countCards(selected),2);

// Request direction depends only on exact roles, never the profile's identity.
const requests=fixture(4);requests.person_id='demo-person-1';requests.person_name='Fictional Person';requests.people={'demo-person-1':'Fictional Person'};
for(const row of requests.findings)row.kind='ask';
requests.findings[0].roles={asked_by:[{actor_id:'self',label:'Demo Owner'}]};
requests.findings[1].roles={asked_by:[{actor_id:'demo-person-1',label:'Fictional Person'}]};
requests.findings[2].roles={asked_by:[{actor_id:'self',label:'Demo Owner'},{actor_id:'demo-person-1',label:'Fictional Person'}]};
requests.findings[3].roles={};const asks=environment(requests);
for(const bucket of ['mine','theirs','both','other']){asks.api.setFilter('ask',bucket);assert.equal(countCards(asks),1);assert(asks.api.route().includes('asker='+bucket));}
asks.api.setFilter('all');assert.equal(countCards(asks),4);assert(asks.get('profile-pager-top').hidden);assert(asks.get('profile-pager-bottom').hidden);
console.log('Passed exact requester partitions and quiet small-profile pagination.');

// Relations keep exact direction and evidence, with bounded pages per category.
for(const n of [0,2,25,26,913]){
 const d=fixture(Math.max(1,n));d.person_id='fixture-person';d.person_name='Fictional Person';d.people={'fixture-person':'Fictional Person','fixture-peer':'Fictional Peer'};d.relations={people:Array.from({length:n},(_,i)=>({id:'r'+i,from:'fixture-person',to:'fixture-peer',from_label:'Fictional Person',to_label:'Fictional Peer',type:'asked',date:'2025-01-01',source_ids:[d.sources[i].source_id],finding_ids:[d.findings[i].canonical_id],finding_titles:{[d.findings[i].canonical_id]:'Fictional request '+i}})),projects:[],institutions:[]};
 const x=environment(d);x.change('#relations?category=people');assert.equal(x.get('profile-relations-results').children.filter(e=>e.tagName==='ARTICLE').length,n?1:0);const reached=new Set();for(let page=1;page<=Math.max(1,Math.ceil(n/25));page++){x.change('#relations?category=people&view=interactions&page='+page);const cards=x.get('profile-relations-results').children.filter(e=>e.tagName==='ARTICLE');assert(cards.length<=25);for(const card of cards)reached.add(card.attributes['data-relation']);}assert.equal(reached.size,n);assert.equal(x.get('profile-relations-top').textContent,x.get('profile-relations-bottom').textContent);x.change('#relations?category=institutions');assert(x.get('profile-relations-results').textContent.includes('No reviewed canonical institution'));x.change('#findings?q=&page=1');assert.equal(x.get('findings').open,true);x.get('findings').open=false;x.change('#'+encodeURIComponent(d.findings[0].canonical_id));assert.equal(x.get('findings').open,true);x.get('findings').open=false;x.change('#source-'+encodeURIComponent(d.sources[0].source_id));assert(x.get('profile-source-detail').textContent.includes('Citation body'));
}
console.log('Passed collapsible direct routes and0/2/25/26/913 relation pages, categories and source access.');
const profileHtml=fs.readFileSync(W+'/site/wiki/demo-person-1.html','utf8');const backScript=[...profileHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes("const value=new URLSearchParams(location.search).get('return')"));assert(backScript);for(const value of ['People.html#identity=unidentified&page=2','wiki/demo-person-2.html#relations?category=people&page=2','https://example.com/']){const back={href:'../People.html'};vm.runInNewContext(backScript,{URLSearchParams,location:{search:'?return='+encodeURIComponent(value)},document:{getElementById:()=>back}});assert.equal(back.href,value.startsWith('https:')?'../People.html':'../'+value);}console.log('Passed actual profile return guard for People identity filters and relation pages.');

const statusFixture=fixture(3);statusFixture.findings[0].kind='ask';statusFixture.findings[1].kind='task';const statusProfile=environment(statusFixture);const walkStatus=n=>[n,...n.children.flatMap(walkStatus)];const slots=walkStatus(statusProfile.get('profile-findings-results')).filter(n=>n.attributes['data-task-id']);assert.deepEqual(slots.map(n=>n.attributes['data-task-id']),['finding:fixture:0','finding:fixture:1']);assert(statusProfile.get('profile-findings-results').textContent.includes('Source outcome: Not recorded'));console.log('Passed ask/task right-side user-status placeholders with separate explicit source outcome.');
