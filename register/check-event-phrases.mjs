// Exercise the event grammar through real calls, including reversed fields.
import assert from 'node:assert/strict';
import {definition,lexicon,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';
import {eventWords,participant,prose} from './prose.js';

const date=['d','תאריך'],cutoff=['t','תאריך'];
const ref=([name])=>['role',name];
const dict={prose:true,calendar:['תאריך'],orderedDays:['רגע']};
function read(name,type,{deny=false,range=false,dateFirst=false,collision}={}){
  const item=['x',type],roles=dateFirst?[date,item]:[item,date];
  const inputs=[{name,roles}];
  if(collision)inputs.push({name:collision,roles});
  const call=['call',name,roles.map(ref)];
  let body=range?['some',...date,['and',call,['compare',range,ref(date),ref(cutoff)]]]:call;
  if(deny)body=['not',body];
  const rule={name:'answer',roles:[item,range?cutoff:date],clauses:[{body,witnesses:[]}]};
  const lex=lexicon({inputs,relations:[rule]},dict);
  const tree=sentence(rule,lex);
  assert(matchesClause(tree,rule.clauses[0]));
  const origins=[];
  const result=definition(rule,lex,(node,env,o)=>{
    assert.deepEqual(node,call);
    return origins.push(o);
  });
  assert.equal(origins.length,1);
  const [origin]=origins;
  assert.deepEqual(origin.identities,dateFirst?[range?2:1,0]:[0,range?2:1]);
  return {text:result.text.replace(/<[^>]*>/gu,''),origin,tree,clause:rule.clauses[0]};
}

const ended=read('סיום_השירות','שירות',{range:'<',dateFirst:true});
assert.equal(ended.text,'אם השירות הסתיים לפני יום הייחוס');
assert.equal(ended.origin.implicit,0);
assert.deepEqual(ended.origin.mentions,['','השירות']);
assert(!matchesClause(ended.tree,read('סיום_השירות','שירות',{range:'≤',dateFirst:true}).clause));
for(const [name,type,subject,verb] of [
  ['תחילת_כהונה','כהונה','הכהונה','החלה'],
  ['סיום_כהונה','כהונה','הכהונה','הסתיימה'],
  ['סוף_תקופה','תקופה','התקופה','הסתיימה'],
  ['תום_חכירה','חכירה','החכירה','תמה'],
  ['פקיעת_חכירה','חכירה','החכירה','פקעה'],
  ['הדבר_הוחזר','דבר','הדבר','הוחזר'],
  ['המסמך_הוחזר','מסמך','המסמך','הוחזר'],
  ['החוב_שולם','חוב','החוב','שולם']
]){
  const yes=read(name,type,{range:'≤'}),no=read(name,type,{range:'≤',deny:true});
  assert.equal(yes.text,'אם '+subject+' '+verb+' עד יום הייחוס (כולל)');
  assert.equal(no.text,'אם '+subject+' לא '+verb+' עד יום הייחוס (כולל)');
  assert.equal(no.origin.implicit,1);
  assert(!matchesClause(no.tree,yes.clause));
}
for(const [name,type] of [['תחילת_הצו','צו'],['צו_בוטל','מעשה'],['המסמך_הוחזרה','מסמך'],
  ['סיום_שירות','אדם'],['סוף_תקופה_נוספת','תקופה'],['לא_הוחזר','מסמך']]){
  const opaque=read(name,type,{range:'≤',deny:true});
  assert.equal(opaque.origin.wording.kind,'identifier');
  assert(opaque.text.includes('״'+name.replaceAll('_',' ')+'״'));
}

const transaction=read('נעשתה_ביום','עסקה',{dateFirst:true});
assert.equal(transaction.text,'אם העסקה נעשתה באותו תאריך');
assert.deepEqual(transaction.origin.mentions,['באותו תאריך','העסקה']);
assert.equal(read('הסתיים_ביום','רישום').text,'אם הרישום הסתיים באותו תאריך');
assert.equal(read('ישיבה_ביום','ישיבה').text,'אם הישיבה התקיימה באותו תאריך');
assert.equal(read('פורסם_מדד_ביום','מדד',{dateFirst:true}).text,'אם המדד פורסם באותו תאריך');
assert.equal(read('הפעולה_בוצעה_בתאריך','פעולה',{deny:true}).text,'אם הפעולה לא בוצעה באותו תאריך');
assert.equal(read('נעשתה_ביום','עסקה',{deny:true,range:'<'}).text,'אם העסקה לא נעשתה לפני יום הייחוס');
assert.equal(read('נפרע_במועד','חוב').text,'אם החוב נפרע במועד באותו תאריך');
for(const [name,collision] of [['נחתם_ביום','נחתם'],['נחתם_בתאריך','נחתם_ביום'],['המסמך_נחתם','מסמך_נחתם']]){
  const separate=read(name,'מסמך',{collision});
  assert.equal(separate.origin.wording.kind,'identifier');
}

const lex=lexicon({inputs:[],relations:[]},dict);
const field=(type,label=type,constant=false)=>participant(lex,type,label,constant);
const item=field('עסקה'),day=field('תאריך','תאריך י׳'),instant=field('רגע');
assert.equal(prose('נעשתה ביום',[item,day]).parts.at(-1).text,'בתאריך י׳');
for(const args of [[item,instant],[item,field('תאריך','x',true)],[item,day,instant],
    [item,day,field('תאריך')],[item,day,item],[field('עסקה','x',true),day],
    [item,{...day,calendar:false}]]){
  assert.equal(prose('נעשתה ביום',args),null);
  assert.equal(eventWords('נעשתה ביום',args,1,false,true),null);
}
for(const term of ['נעשתה ביום ביום','נעשתה או הוגשה ביום','לא נעשתה ביום','״נעשתה ביום״'])
  assert.equal(prose(term,[item,day]),null);
assert.equal(eventWords('תחילת תקופה',[field('תקופה'),day,field('תקופה')],1,false,true),null);
assert.equal(prose('נאמן ביום',[field('אדם'),field('הליך'),day]),null);
assert.equal(prose('סיום שירות',[field('שירות')]),null);
assert.equal(prose('סיום שירות',[field('שירות','s',true),day]),null);
console.log('Event subjects, interval polarity, calendar slots and distinct declarations passed.');
