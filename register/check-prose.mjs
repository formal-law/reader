// Synthetic declarations exercise the grammar independently of any law.
import assert from 'node:assert/strict';
import {lexicon,definition,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';
import {dateBound} from './measurements.js';

const person=['p','אדם'],app=['a','בקשה'],time=['t','מועד'],other=['q','אדם'];
const years=['n','מספרי'];
const ref=([v])=>['role',v];
const call=(id,...fields)=>['call',id,fields.map(ref)];
const inputs=[
  ['הגיש',person,app,time],['הסכים',person,other],['הוגשה',app,time],
  ['שנות_ותק',person,years],['תנאי_או_חלופה',person],
  ['מינוי_ורשימות',['s','מקום']]
].map(([name,...roles])=>({name,roles}));
const lex=lexicon({inputs,relations:[]},{prose:true,nouns:{בקשה:'f',אדם:'m'},orderedDays:['מועד']});
const strip=text=>text.replace(/<[^>]+>/gu,'');
function read(roles,body,witnesses=[]){
  const r={name:'question',roles,clauses:[{body,witnesses}]};
  const plan=sentence(r,lex);
  assert(plan&&matchesClause(plan,r.clauses[0]));
  const origins=[];
  const result=definition(r,lex,(node,_,origin)=>origins.push({node,...origin}),undefined,{conclusions:true});
  return {html:result.text,text:strip(result.text),origins};
}
const submitted=call('הגיש',person,app,time);
const fact=read([app,person,time],submitted);
assert.match(fact.text,/האדם הגיש את הבקשה באותו מועד/u);
assert.deepEqual(fact.origins[0].identities,[1,0,2]);
assert.match(read([app,person,time],['not',submitted]).text,/האדם לא הגיש את הבקשה/);
assert.match(read([app,time],call('הוגשה',app,time)).text,/הבקשה הוגשה באותו מועד/);
const uncertain=read([person,other],call('הסכים',other,person));
assert.deepEqual(uncertain.origins[0].identities,[1,0]);
assert.equal(uncertain.origins[0].wording.kind,'identifier');
assert(!uncertain.text.includes('הסכים לאדם'));
// Two short labels can look like a verb or the adjective "other".
// Neither introduces an action or an inequality. Keep both bindings.
{
  const x=['אחר','אדם'],y=['דן','אדם'];
  const named=read([x,y],call('הסכים',y,x));
  assert.match(named.text,/אדם \(דן\).*אדם \(אחר\)/u);
  assert.deepEqual(named.origins[0].identities,[1,0]);
  const single=['א','אדם'];
  const mixed=read([x,single],call('הסכים',single,x));
  assert.match(mixed.text,/אדם א׳.*אדם \(אחר\)/u);
  assert(!read([x,app,time],call('הגיש',x,app,time)).text.includes('(אחר)'));
  const labels=read([x,app,time],['and',call('הגיש',x,app,time),call('הסכים',y,x)],[y]);
  assert.match(labels.text,/אדם \(אחר\) הגיש את הבקשה/u);
  assert.deepEqual(labels.origins.map(o=>o.identities),[[0,1,2],[3,0]]);
}
const place=['s','מקום'];
assert(!read([place],call('מינוי_ורשימות',place)).text.includes('המקום הוא מינוי'));
assert(!read([person],call('תנאי_או_חלופה',person)).html.includes('<ol'));
assert(uncertain.html.includes('<small>'));
const seniority=call('שנות_ותק',person,years);
const comparison=['compare','≥',ref(years),['value','5']];
const experience=read([person],['and',seniority,comparison],[years]);
assert.match(experience.text,/יש לאדם ותק של לפחות 5 שנים/);
assert.equal(experience.origins[0].implicit,1);
for(const op of ['<','≥'])assert.match(dateBound(lex,'מועד','2024022900',op),/29 בפברואר 2024/);
for(const op of ['≤','>','='])assert.equal(dateBound(lex,'מועד','2024022900',op),null);
for(const value of ['2024022901','2023022900','2024013200','2024003100'])
  assert.equal(dateBound(lex,'מועד',value,'<'),null);
assert.equal(dateBound(lex,'פריט','2024022900','<'),null);
console.log('Hebrew roles, argument order, polarity, durations and ordered dates passed.');

// A new predicate with an existing verb and a new field order must still
// bind the object correctly. A changed participant must fail the check.
const deed=['d','מעשה'];
const declarations=[{name:'ביצע',roles:[deed,person]},{name:'הועבר',roles:[person,other]}];
const testLex=lexicon({inputs:declarations,relations:[]},{prose:true});
const act=call('ביצע',deed,person);
const rule={name:'test',roles:[person,deed],clauses:[{witnesses:[],body:act}]};
const tree=sentence(rule,testLex);
assert(matchesClause(tree,rule.clauses[0]));
const body=definition(rule,testLex,(_,env,o)=>{
  assert.deepEqual(o.identities,[1,0]);
  return 1;
}).text;
assert.match(strip(body),/האדם ביצע את המעשה/);
const bad=structuredClone(tree);
const findRole=node=>node?.kind==='role'?node:node?.parts?.map(findRole).find(Boolean);
findRole(bad).slot=1;
assert(!matchesClause(bad,rule.clauses[0]));

// A negative equality has two arguments, unlike a negative group.
// It must not interrupt the binding of another measurement.
const who=call('שנות_ותק',person,years);
const different=['not',['equal',ref(person),ref(other)]];
const checked=read([person,other,years],['and',who,['and',different,comparison]]);
assert.match(checked.text,/אדם p שונה מאדם q/);
assert.match(checked.text,/מספר שנות הוותק/);
const both=read([person,other,years],['and',who,['and',call('שנות_ותק',other,years),comparison]]);
assert(!both.text.includes('מספר שנות הוותק'));

// A topical heading can introduce a list directly, but the question of
// whether any or every option is sufficient stays with that outer list.
function topic(input,body,roles=[person]){
  const r={name:'topic',roles,clauses:[{body,witnesses:[]}]};
  const chosen=lexicon({inputs:input,relations:[r]},{prose:true});
  const result=definition(r,chosen,()=>1,undefined,{conclusions:true,topics:true});
  return strip(result.text);
}
const facts=['תנאי_ראשון','תנאי_שני'].map(name=>({name,roles:[person]}));
const cases=facts.map(f=>call(f.name,person));
assert.match(topic(facts,['and',...cases]),/התנאים המצטברים לעניין אדם:/);
assert.match(topic(facts,['or',...cases]),/די באחד מאלה:/);
assert.doesNotMatch(topic(facts,['not',['and',...cases]]),/התנאים המצטברים/);
assert.doesNotMatch(topic([{name:'עד_ארבעים',roles:[person]}],call('עד_ארבעים',person)),/האדם הוא עד/);
const account=['a','חשבון'];
const owner={name:'בעל',roles:[account,person]};
assert.match(topic([owner],['not',call(owner.name,...owner.roles)],owner.roles),/האדם אינו בעל החשבון/);

// A chapter with no authored vocabulary. The time of submission is in
// the first field; a different field supplies the time of approval.
const start=['s','מועד'],local=['w','מועד'];
const eventInputs=[{name:'הגיש',roles:[time,person,app]},{name:'אישר',roles:[app,time,person]}];
const cmp=(l,op,r)=>['compare',op,ref(l),ref(r)];
const submit=call('הגיש',start,person,app),approve=call('אישר',app,local,person);
const checkInterval=(op,otherTime=local)=>{
  const inner=['and',['and',approve,cmp(otherTime,op,start)],cmp(local,'≤',time)];
  const body=['and',['and',submit,cmp(start,'≤',time)],['not',['some',...local,inner]]];
  const rule={name:'חייב_לדווח',roles:[person,app,time],clauses:[{body,witnesses:[start]}]};
  const lex=lexicon({inputs:eventInputs,relations:[rule]},{prose:true,orderedDays:['מועד']});
  const seen=[];
  const phrase=sentence(rule,lex,false,true);
  assert(matchesClause(phrase,rule.clauses[0]));
  const rendered=definition(rule,lex,(n,e,o)=>seen.push(o.identities),undefined,{conclusions:true});
  assert.deepEqual(seen,[[3,0,1],[1,4,0]]);
  return strip(rendered.text);
};
assert.match(checkInterval('≥'),/האדם הגיש את הבקשה.*האדם לא אישר את הבקשה מאותו מועד ועד מועד הבדיקה/);
assert.doesNotMatch(checkInterval('>'),/כולל שני המועדים/);
assert.doesNotMatch(checkInterval('≥',time),/כולל שני המועדים/);
console.log('Heading scope, ambiguity, reversed actors and generic event windows passed.');

// Use the actual fields, not their order in the title or a sample law.
function example(roles,inputs,body,dict={},witnesses=[]){
  const r={name:'example',roles,clauses:[{body,witnesses}]};
  const lx=lexicon({inputs,relations:[r]},{prose:true,orderedDays:['מועד'],...dict});
  const plan=sentence(r,lx,false,true);
  assert(matchesClause(plan,r.clauses[0]));
  const refs=[];
  const {text}=definition(r,lx,(n,e,o)=>refs.push(o),undefined,{conclusions:true,topics:true});
  return {plan,refs,clause:r.clauses[0],text:strip(text)};
}
const appointed=name=>example([time,person],[{name,roles:[person,time]}],call(name,person,time)).text;
assert.match(appointed('מינה_השר'),/השר מינה את האדם/);
assert.doesNotMatch(appointed('מינה_לבדיקה'),/האדם מינה/);
assert.doesNotMatch(appointed('אישר_המנהל'),/האדם אישר/);
assert.match(appointed('רשאי_למסור'),/מותר למסור לעניין האדם/);
assert.match(example([person],[{name:'חייב_להודיע',roles:[person]}],
  ['not',call('חייב_להודיע',person)]).text,/אין חובה להודיע/);
const category=['k','סוג_עבירה'];
assert.match(example([category],[],['equal',ref(category),['value','קלה']]).text,/סוג העבירה הוא/);

const proceeding=['g','הליך'];
const end=call('הסתיים_הליך',proceeding,local);
const finish=[{name:end[1],roles:[proceeding,local]}];
const missing=body=>['not',['some',...local,body]];
const until=(op,reverse=false)=>example([proceeding,time],finish,missing(
  ['and',end,reverse?cmp(time,op,local):cmp(local,op,time)]));
assert.match(until('≤').text,/ההליך לא הסתיים עד מועד הייחוס \(כולל\)/);
assert.match(until('≥',true).text,/ההליך לא הסתיים עד מועד הייחוס \(כולל\)/);
assert.match(until('<').text,/ההליך לא הסתיים לפני מועד הייחוס/);
assert.match(until('<',true).text,/ההליך לא הסתיים אחרי מועד הייחוס/);
assert.match(until('≥').text,/ההליך לא הסתיים החל ממועד הייחוס/);
assert.equal(until('=').refs[0].implicit,undefined);
assert.equal(until('≤').refs[0].implicit,1);
const cutoff=until('≤');
assert(!matchesClause(cutoff.plan,until('<').clause));
const ranged=example([proceeding,start,time],finish,missing(
  ['and',end,['and',cmp(start,'<',local),cmp(time,'≥',local)]]));
assert.match(ranged.text,/לא הסתיים אחרי מועד s ועד מועד t \(כולל\)/);
assert.deepEqual(ranged.refs[0].identities,[0,3]);
const unrelated=example([proceeding,start,time],finish,missing(
  ['and',end,['and',cmp(start,'≤',time),cmp(local,'≤',time)]]));
assert.equal(unrelated.refs[0].implicit,undefined);
const witness=example([proceeding,time],finish,['and',cmp(time,'>',local),end],{},[local]);
assert.match(witness.text,/לפני מועד הייחוס ההליך הסתיים/);

// A list of labels can borrow a single visible tuple. Changing its
// order, a negation or a participant must fail the structural check.
const tests=['סימן_ראשון','סימן_שני'].map(name=>({name,roles:[app,person]}));
const pair=(second=person)=>['or',call(tests[0].name,app,person),['not',call(tests[1].name,app,second)]];
const grouped=example([person,app],tests,pair());
assert.match(grouped.text,/די באחד מאלה לעניין הבקשה והאדם:/);
assert.equal(grouped.refs[1].negative,true);
assert.deepEqual(grouped.refs.map(o=>o.identities),[[1,0],[1,0]]);
const swapped=structuredClone(grouped.plan);
const heading=swapped.parts.find(p=>p.topic).parts.filter(p=>p.topicSlot!==undefined);
[heading[0].topicSlot,heading[1].topicSlot]=[heading[1].topicSlot,heading[0].topicSlot];
assert(!matchesClause(swapped,grouped.clause));
assert(!example([person,app,other],tests,pair(other)).plan.parts.some(p=>p.topic));

const date=['when','תאריך'],birth=['birth','תאריך'],year=['year','שנה'];
const amount=n=>['value',String(n)];
const dates={calendar:['תאריך'],yearSpans:['תאריך'],durations:{שנים:{one:'שנה אחת',two:'שנתיים',many:'שנים'}}};
const deadline=(n,factor=10000)=>example([date,year],[],['compare','≤',ref(date),
  ['add',['mul',ref(year),amount(factor)],amount(n)]],dates);
assert.match(deadline(131).text,/אינו מאוחר מ־31 בינואר באותה שנה/);
assert(!matchesClause(deadline(131).plan,deadline(130).clause));
for(const input of [deadline(229),deadline(230),deadline(131,100),deadline(1332)])
  assert.match(input.text,/כפול/);
const anniversary=(n,dict=dates)=>example([date,birth],[],['compare','≥',ref(date),
  ['add',ref(birth),amount(n)]],dict);
assert.match(anniversary(10000).text,/תחלוף שנה אחת/);
assert.match(anniversary(600000).text,/יחלפו 60 שנים/);
assert(!matchesClause(anniversary(600000).plan,anniversary(600001).clause));
assert.match(anniversary(600001).text,/ועוד/);
assert.match(anniversary(600000,{calendar:['תאריך']}).text,/ועוד/);
console.log('Event boundaries, shared topics, authority, dates and exact arithmetic passed.');

// The date and its operator are separate keyboard targets. The user can
// still inspect the time choice even though the sentence has no "exists".
const inlineTime=missing(['and',end,cmp(local,'≤',time)]);
const inspection={name:'inspect',roles:[proceeding,time],clauses:[{body:inlineTime,witnesses:[]}]};
const checkedLex=lexicon({inputs:finish,relations:[inspection]},{prose:true,orderedDays:['מועד']});
const markers=[];
const short=definition(inspection,checkedLex,()=>1,piece=>markers.push(piece));
const choice=markers.findIndex(m=>m.kind==='some'&&m.source===inlineTime[1]);
const boundary=markers.findIndex(m=>m.kind==='compare'&&m.source===inlineTime[1][3][2]);
for(const position of [choice,boundary]){
  assert(position>=0);
  assert(short.text.includes('data-logic="'+(position+1)+'" role="button" tabindex="0"'));
}
assert.equal(strip(short.text),cutoff.text.replace(/^הכלל חל /u,''));
const annual=deadline(131);
const dateRule={name:'cutoff',roles:[date,year],clauses:[annual.clause]};
const dateLex=lexicon({inputs:[],relations:[dateRule]},{...dates,prose:true});
const arithmetic=[];
definition(dateRule,dateLex,()=>1,piece=>arithmetic.push(piece.source));
assert(arithmetic.includes(annual.clause.body[3][1]));

// A local date connects the event to its restriction. It need not
// exist independently or be unique. Retain both calls, even when the
// date is the first field of the event and not pronounced separately.
const rulesAt=[...eventInputs,{name:'valid',roles:[time]}];
const validAt=t=>call('valid',t);
const temporalWords={frames:{מועד:{words:{valid:{
  when:'ביום התחילה או לאחריו',negativeWhen:'לפני יום התחילה',
  pattern:'ההסדר חל {1:at}',negativePattern:'ההסדר אינו חל {1:at}'
}}}}};
const dated=(body,roles=[person,app],dict=temporalWords)=>
  example(roles,rulesAt,body,dict,[start]);
const dateTest=validAt(start);
const after=dated(['and',submit,dateTest]);
const before=dated(['and',submit,['not',dateTest]]);
assert.match(after.text,/האדם הגיש את הבקשה ביום התחילה או לאחריו/);
assert.match(before.text,/האדם הגיש את הבקשה לפני יום התחילה/);
assert.deepEqual(after.refs.map(o=>o.identities),[[2,0,1],[2]]);
assert.equal(before.refs[1].negative,true);
assert.deepEqual(after.refs[1].describedBy,[{key:1,position:0}]);
assert(!matchesClause(after.plan,before.clause));
const attached=structuredClone(after.plan);
const event=attached.parts.at(-1).parts[0].parts[0];
event.origin.introduces=1;
assert(!matchesClause(attached,after.clause));
for(const changed of [
  dated(['or',submit,dateTest]),
  dated(['and',['not',submit],dateTest]),
  dated(['and',submit,validAt(time)],[person,app,time]),
  dated(['and',['and',submit,dateTest],cmp(start,'<',time)],[person,app,time])
])assert(!changed.refs.some(o=>o.anchor));
const withoutAdverb={frames:{מועד:{words:{valid:{
  pattern:'ההסדר חל {1:at}',negativePattern:'ההסדר אינו חל {1:at}'
}}}}};
const meeting=['conference','ישיבה'];
const atMeeting=example([meeting],[{name:'מועד_הישיבה',roles:[meeting,time]},...rulesAt],
  ['and',call('מועד_הישיבה',meeting,start),['not',dateTest]],withoutAdverb,[start]);
assert.match(atMeeting.text,/הישיבה התקיימה במועד שבו ההסדר אינו חל/);
console.log('Event dates keep their original tests, polarity and binding identity.');

// A lookup may produce a measured amount or a participant. No lexeme
// proves uniqueness, and a partial key never licenses a negated lookup.
function boundField(label,sort,body,{total=false,key=0,inline=false}={}){
  const value=['v',sort];
  const source=call(label,value,app);
  const target=call('qualified',value);
  const test=body(value,source,target);
  const clause={body:inline?['some',...value,test]:test,witnesses:inline?[]:[value]};
  const row={name:'policy',roles:[app],clauses:[clause]};
  const inputs=[{name:label,roles:[value,app]},{name:'qualified',roles:[value]}];
  const dict={prose:true,countNouns:[sort],frames:{אדם:{words:{qualified:{adjective:'כשיר'}}}}};
  const lx=lexicon({inputs,relations:[row]},dict,()=>({
    forRelation:id=>id===label?[{value:key,total,bound:{assumption:0}}]:[]
  }));
  const plan=sentence(row,lx);
  assert(matchesClause(plan,clause));
  const origins=[],markers=[];
  const text=definition(row,lx,(n,e,o)=>origins.push(o),p=>markers.push(p)).text;
  return {text:strip(text),markers,origins,clause,plan};
}
const band=(v,source)=>['and',source,['and',['compare','≥',ref(v),amount(5)],['compare','<',ref(v),amount(12)]]];
for(const inline of [false,true]){
  const result=boundField('סכום','מספר',band,{inline});
  assert.match(result.text,/הסכום של הבקשה הוא לפחות 5 וקטן מ־12/);
  assert.deepEqual(result.markers.filter(p=>p.kind==='compare').map(p=>p.value),['≥','<']);
  assert.equal(result.markers.some(p=>p.kind==='some'&&p.source===result.clause.body),inline);
}
assert.match(boundField('שעות_עבודה_בשבוע','כמות',band).text,/מספר שעות עבודה בשבוע .* הוא לפחות 5/);
assert.match(boundField('כמות','מספר',band).text,/הכמות של הבקשה היא לפחות 5 וקטנה מ־12/);
const personField=(body,options)=>boundField('מגיש','אדם',body,options);
const joinField=(v,s,t)=>['and',s,t];
const excludeField=(v,s,t)=>['and',s,['not',t]];
const participantField=personField(joinField);
assert.equal(participantField.origins[0].introduces,0);
assert.deepEqual(participantField.origins[1].describedBy,[{key:1,position:0}]);
assert.match(participantField.text,/מגיש הבקשה כשיר/);
const excludedField=personField(excludeField,{total:true});
assert.equal(excludedField.origins[1].negative,true);
assert(!matchesClause(participantField.plan,excludedField.clause));
for(const unchanged of [
  personField(joinField,{key:1}),personField(excludeField),
  personField((v,s,t)=>['or',s,t]),personField((v,s,t)=>['and',['not',s],t]),
  personField((v,s,t)=>['and',s,['or',t,t]])
])assert.notEqual(unchanged.origins[0].wording.kind,'field');
console.log('Field bindings keep both endpoints, role agreement, inspector links and existence guards.');

// A date can modify an ordinary predicate with no literal boundary.
const reference=['stamp','תאריך'];
const posted={name:'מסירה',roles:[app,reference]};
const effective={name:'eligible',roles:[reference]};
const lookupDate={name:'eligibleFrom',roles:[app],clauses:[{witnesses:[reference],
  body:['and',call(posted.name,app,reference),call(effective.name,reference)]}]};
const dateWords={prose:true,calendar:['תאריך'],frames:{תאריך:{words:{
  eligible:{pattern:'ההסדר חל {1:at}'}
}}}};
const fieldLex=lexicon({inputs:[posted,effective],relations:[lookupDate]},dateWords,
  ()=>({forRelation:id=>id===posted.name?[{value:1,total:false}]:[]}));
assert.match(strip(definition(lookupDate,fieldLex,()=>1).text),/ביום המסירה של הבקשה ההסדר חל/);

// A comparison to another date can carry the same field. Under a
// negation of the entire interval, absence must still be an answer.
function relativeDate({negative=false,operator='≤',key=true}={}){
  const body=['and',call(posted.name,app,reference),cmp(reference,operator,date)];
  const quantified=['some',...reference,body];
  const row={name:'check',roles:[app,date],clauses:[{witnesses:[],
    body:negative?['not',quantified]:quantified}]};
  const lx=lexicon({inputs:[posted],relations:[row]},dateWords,key?
    ()=>({forRelation:id=>id===posted.name?[{value:1,total:false}]:[]}):undefined);
  const plan=sentence(row,lx);
  assert(matchesClause(plan,row.clauses[0]));
  const origins=[],markers=[];
  const output=definition(row,lx,(n,e,o)=>origins.push(o),p=>markers.push(p));
  assert(markers.some(p=>p.kind==='some'&&p.source===quantified));
  assert(markers.some(p=>p.kind==='compare'&&p.source===body[2]));
  return {kind:origins[0].wording.kind,text:strip(output.text)};
}
assert.equal(relativeDate().kind,'field');
assert.match(relativeDate().text,/יום המסירה של הבקשה אינו מאוחר/);
assert.match(relativeDate({operator:'<'}).text,/יום המסירה של הבקשה קודם/);
assert.notEqual(relativeDate({negative:true}).kind,'field');
assert.notEqual(relativeDate({key:false}).kind,'field');
console.log('Named date fields, relative endpoints and negated intervals passed.');

// The event, its alternatives and its time limit are independent.
// Test on a different subject with an anonymous conversion. Only the
// second arm introduces a document and a person.
function reviewPeriod({name='clock',years=3,offset=0,strict=false,flip=false,
                       scale=100,upper='<',guard=false,extra=false,reverse=false,
                       missingOrder=false,wrongDay=false,movePerson=false,
                       yearSpans=['תאריך'],swap=false}={}){
  const filing=['filing','בקשה'],caseFile=['case','הליך'];
  const stamp=['clockField','רגע'],end=['deadline','רגע'];
  const a=['a','תאריך'],b=['b','תאריך'],item=['item','מסמך'];
  const args=(x,y)=>reverse?[y,x]:[x,y];
  const base=['mul',...args(ref(a),amount(scale))];
  const lower=flip?['compare','≤',base,ref(stamp)]:['compare','≥',ref(stamp),base];
  const rest=['compare',upper,ref(stamp),['add',base,amount(100)]];
  const projection={name,roles:args(stamp,a),coverage:guard?call('available',stamp):null,
    clauses:[{witnesses:[],body:['and',...args(lower,rest)]}]};
  const shared=[filing,caseFile,person];
  const branch=[filing,caseFile,...(movePerson?[other,person]:[person,other]),item,stamp];
  const direct=call('בקשת_הארכה',...shared,stamp);
  const nested=['some',...other,['some',...item,call('בקשת_אישור',...branch)]];
  const choice=['or',direct,nested];
  const order=cmp(stamp,'≤',end);
  const deadline=['compare',strict?'<':'≤',ref(wrongDay?a:b),['add',ref(wrongDay?b:a),amount(years*10000+offset)]];
  const parts=[choice,...(missingOrder?[]:[order]),call(name,...args(stamp,a)),
    call(name,...args(end,b)),deadline,...(extra?[cmp(a,'<',b)]:[])];
  const row={name:'rule',roles:[filing,person,end],clauses:[{
    witnesses:swap?[b,stamp,a,caseFile]:[caseFile,stamp,a,b],body:parts.reduce((x,y)=>['and',x,y])
  }]};
  const inputs=[{name:direct[1],roles:[...shared,stamp]},{name:'בקשת_אישור',roles:branch},
    {name:'available',roles:[stamp]}];
  const lx=lexicon({inputs,relations:[projection,row]},{prose:true,...dates,yearSpans,orderedDays:['רגע']});
  const plan=sentence(row,lx,false,true);
  assert(matchesClause(plan,row.clauses[0]));
  const origins=[],markers=[];
  const result=definition(row,lx,(n,env,o)=>origins.push({id:n[1],env,...o}),p=>markers.push(p),
    {conclusions:true,topics:true});
  assert.deepEqual(origins.map(o=>o.id),[direct[1],'בקשת_אישור',name,name]);
  assert(markers.some(p=>p.source===nested)&&markers.some(p=>p.source===nested[3]));
  assert(markers.some(p=>p.source===deadline));
  assert.deepEqual(markers.filter(p=>p.kind==='compare').map(p=>p.value),
    parts.filter(p=>p[0]==='compare').map(p=>p[1]));
  return {plan,origins,text:strip(result.text),clause:row.clauses[0],markers,deadline};
}
for(const flip of [false,true])for(const reverse of [false,true]){
  const result=reviewPeriod({flip,reverse,swap:reverse,name:flip?'convert':'bucket'});
  assert.match(result.text,/מיום הבקשה ועד יום הייחוס חלפו לכל היותר 3 שנים/);
  assert.match(result.text,/במסגרת הליך/);
  assert.doesNotMatch(result.text,/יש צירוף|יש תאריך| · /);
  assert(result.markers.some(p=>p.source===result.deadline[3]));
  assert.deepEqual(result.origins.slice(-2).map(o=>o.introduces),reverse?[0,0]:[1,1]);
  assert.deepEqual(result.origins.map(o=>o.env.length),[7,9,7,7]);
  assert(!matchesClause(result.plan,reviewPeriod({years:4}).clause));
}
assert.match(reviewPeriod({years:1,strict:true}).text,/פחות משנה אחת/);
assert.match(reviewPeriod({years:2}).text,/לכל היותר שנתיים/);
for(const options of [{scale:10},{upper:'≤'},{offset:1},{guard:true},{extra:true},
                      {wrongDay:true},{missingOrder:true},{yearSpans:[]}]){
  const result=reviewPeriod(options);
  assert(!result.origins.some(o=>o.wording.kind==='day'));
  assert(!result.text.includes('לכל היותר 3 שנים'));
}
assert.notEqual(reviewPeriod({movePerson:true}).origins[0].wording.kind,'nominal');
console.log('Day conversion, shared alternatives, nested roles and strict and inclusive anniversaries passed.');

// The post is the shared participant, not a condition imposed on an
// unnamed person. Check lexical forms, literals and the direction of
// the link independently of the name of any declaration in a book.
{
  const entity=['e','גוף'],authority=['u','רשות'],title='מפקח';
  function post(name,roles,holder,body,entry){
    const row={name,roles,clauses:[{body,witnesses:[]}]};
    const inputs=holder?[{name:holder,roles}]:[];
    const dict={prose:true,orderedDays:['מועד'],nouns:{מועד:'m'},
      frames:{[roles.map(x=>x[1]).join(',')]:{words:entry?{[holder]:entry}:{}}}};
    const lx=lexicon({inputs,relations:[row]},dict);
    const calls=[];
    const plan=sentence(row,lx,false,true);
    assert(matchesClause(plan,row.clauses[0]));
    const result=definition(row,lx,(node,_,o)=>calls.push({node,...o}),undefined,{conclusions:true,topics:true});
    const head=result.conclusion;
    return {calls,heading:head?.parts.map(p=>p.text??p).join(head.separator),text:strip(result.text),
      joined:result.continuesHeading};
  }
  const named='שר_בריאות',office=call(named,entity);
  const direct=post(title,[entity],named,office);
  assert.equal(direct.heading,'המפקח');
  assert(direct.joined);
  assert.equal(direct.text,'הוא שר הבריאות');
  assert.deepEqual(direct.calls.map(x=>x.node),[office]);
  assert.deepEqual(direct.calls[0].identities,[0]);
  const appointed=post(title,[authority],null,['equal',ref(authority),['value','שר_חוץ']]);
  assert.equal(appointed.heading,'המפקח');
  assert(appointed.joined);
  assert.equal(appointed.text,'הוא שר החוץ');
  assert.equal(appointed.calls.length,0);
  const timed=post(title,[person,time],'portfolio',call('portfolio',person,time),
    {pattern:'{1:definite} הוא שר הפנים {2:at}'});
  assert.equal(timed.heading,'המפקח במועד הנדון');
  assert.equal(timed.text,'הוא שר הפנים');
  assert.deepEqual(timed.calls[0].identities,[0,1]);
  const acted=post(title,[person,time],'action',call('action',person,time),
    {pattern:'שר הפנים מינה את {1:definite} {2:at}'});
  assert.match(acted.text,/שר הפנים מינה את האדם/);
  for(const row of [post(title,[app],named,call(named,app)),post(title,[entity],named,['not',office]),
    post(title,[entity],named,['and',office,office]),
    post(title,[entity],'שר_הבריאות_חתם',call('שר_הבריאות_חתם',entity))])
    assert.notEqual(row.heading,'המפקח');
  const when=post('other',[entity],named,['not',office]);
  assert.match(when.text,/הגוף אינו שר הבריאות/);
  assert(when.calls[0].negative);
  const opaque=post('other',[entity],'תנאי_מסגרת',call('תנאי_מסגרת',entity));
  assert.equal(opaque.text,'התנאי לגבי הגוף הוא ״תנאי מסגרת״');
  assert(!opaque.joined);
  assert.equal(opaque.calls[0].wording.kind,'identifier');
  const ended=post('other',[app],'הוגשה_בקשה',call('הוגשה_בקשה',app));
  assert(!ended.text.includes('התנאי לגבי'));
  const about='בקשה_לגבי';
  const topic=example([entity,app],[{name:about,roles:[entity,app]}],call(about,entity,app));
  assert.match(topic.text,/הבקשה נוגעת לגוף/);
  assert.deepEqual(topic.refs[0].mentions,['לגוף','הבקשה']);
  const supervised='גוף_מפוקח';
  assert.match(example([entity],[{name:supervised,roles:[entity]}],['not',call(supervised,entity)]).text,/הגוף אינו מפוקח/);
  assert.match(example([app],[],['equal',ref(app),ref(app)]).text,/ללא תנאי נוסף/);
  assert.match(example([app],[],['not',['equal',ref(app),ref(app)]]).text,/אינו מתקיים לעולם/);
  assert.doesNotMatch(example([person,other],[],['equal',ref(person),ref(other)]).text,/ללא תנאי נוסף/);
  const fixed=test=>example([],[],['compare',test,amount(3),amount(3)]);
  assert.match(fixed('=').text,/ללא תנאי נוסף/);
  assert.match(fixed('<').text,/אינו מתקיים לעולם/);
  assert(!matchesClause(fixed('=').plan,fixed('<').clause));
}

// The order of factors, bounds and actual references survives a change
// in reading order. A year boundary is not a date numbered January 0.
{
  const scale=['mul',amount(10000),ref(year)];
  const march=['add',scale,amount(315)];
  const when=(lhs,test,rhs,dict=dates)=>example([year,date],[],['compare',test,lhs,rhs],dict);
  const before=when(ref(date),'<',march);
  assert.match(before.text,/חל לפני 15 במרץ באותה שנה/);
  assert.match(when(march,'≤',ref(date)).text,/15 במרץ באותה שנה אינו מאוחר/);
  assert(!matchesClause(before.plan,deadline(315).clause));
  assert.match(when(ref(date),'<',['add',scale,amount(10000)]).text,/לפני תחילת השנה הבאה/);
  assert.match(when(scale,'≤',ref(date)).text,/תחילת השנה אינה מאוחרת מהתאריך/);
  const later=['add',ref(date),amount(20000)];
  assert.match(when(scale,'≤',later).text,/תחילת השנה אינה מאוחרת מהמועד שבו יחלפו שנתיים מהתאריך/);
  assert.match(when(later,'<',scale).text,/המועד שבו יחלפו שנתיים מהתאריך חל לפני תחילת השנה/);
  assert.match(when(scale,'<',ref(date)).text,/כפול/);
  assert.match(when(ref(date),'=',march,{calendar:['תאריך']}).text,/כפול/);
  const day=(n,op)=>example([date,time],[],['compare',op,ref(time),['mul',ref(date),amount(n)]],dates);
  assert.match(day(100,'≥').text,/אינו מוקדם מתחילת היום הנדון/);
  assert.match(day(100,'>').text,/כפול/);
  assert.match(day(101,'≥').text,/כפול/);
}
console.log('Direct roles, nominal conditions, reflexive tests and ordered calendar factors passed.');

// The topic is shared only within the two alternatives. A quoted 'or'
// is part of a single condition. An unrelated participant or a negative
// arm keeps the full list, as does a reversal of the same arguments.
{
  const sign='סימן_או_אות',note='פרט_משלים',marker='תנאי_מסגרת';
  const inputs=[{name:sign,roles:[app,person]},{name:note,roles:[app,person]},
    {name:marker,roles:[person]}];
  const first=call(sign,app,person),second=call(note,app,person);
  const packet=(last,who=[person,app])=>example(who,inputs,
    ['and',call(marker,person),['or',first,last]]);
  const together=packet(second);
  assert.match(together.text,/לגבי הבקשה והאדם מתקיים לפחות אחד משני התנאים ״סימן או אות״ או ״פרט משלים״/u);
  assert.deepEqual(together.refs.map(o=>o.identities),[[0],[1,0],[1,0]]);
  assert.doesNotMatch(packet(call(note,app,other),[person,app,other]).text,/משני התנאים/u);
  assert.doesNotMatch(packet(['not',second]).text,/משני התנאים/u);
  assert(!matchesClause(together.plan,packet(['not',second]).clause));
  const similar='סימן_או_אות_נוסף';
  inputs.push({name:similar,roles:[app,person]});
  assert.doesNotMatch(packet(call(similar,app,person)).text,/משני התנאים/u);
  const separate=example([person,app],inputs,['and',call(marker,person),['not',second]]);
  assert.match(separate.text,/התנאי ״פרט משלים״ אינו מתקיים לגבי הבקשה והאדם/u);
  assert.deepEqual(separate.refs[1].mentions,['הבקשה','האדם']);
}

// The head of the Hebrew construct sets agreement, regardless of
// argument position. A second variable cannot be read as a fixed value.
{
  const goal=['goal','מטרה'],literal=['value','תיעוד'],name='מטרת_ההליך';
  const input={name,roles:[goal,proceeding]};
  const property=['call',name,[literal,ref(proceeding)]];
  const assigned=example([proceeding],[input],property);
  assert.match(assigned.text,/מטרת ההליך היא ״תיעוד״/u);
  assert.deepEqual(assigned.refs[0].mentions,['״תיעוד״','ההליך']);
  assert.match(example([proceeding],[input],['not',property]).text,/מטרת ההליך אינה ״תיעוד״/u);
  assert.doesNotMatch(example([proceeding,goal],[input],call(name,goal,proceeding)).text,/מטרת ההליך היא/u);
}

// In each arm one number goes with one year. Do not let the same
// connective cross the boundary of a negated existential.
{
  const q=['q','מספר'];
  const limit=(n,v)=>['compare','=',ref(v),amount(n)];
  const clause=n=>['and',limit(2025+n,year),limit(n,q)];
  const values=example([year,q],[],['or',clause(1),clause(2)],{countNouns:['שנה','מספר']});
  assert.match(values.text,/השנה היא שנת 2026 וכן המספר הוא 1השנה היא שנת 2027 וכן המספר הוא 2/u);
  const pair=['and',limit(2026,year),['equal',ref(q),amount(1)]];
  const neither=example([year],[],['not',['some',...q,pair]],{countNouns:['שנה','מספר']});
  assert.match(neither.text,/אין מספר כך שמתקיימים כל אלה/u);
}

// A title supplied by a variable cannot establish that the person
// qualifies. Keep names where the same sort has two positions.
{
  const inspector=['מפקח','אדם'],recipient=['מקבל','אדם'];
  function status(roles,body,fields){
    const lex=lexicon({inputs:[
      {name:'מפקח',roles:fields},{name:'הסכים',roles:[inspector,recipient]}
    ],relations:[]},{prose:true,nouns:{אדם:'m',בקשה:'f'},orderedDays:['מועד']});
    const rule={name:'question',roles,clauses:[{body,witnesses:[]}]};
    const plan=sentence(rule,lex);
    assert(plan&&matchesClause(plan,rule.clauses[0]));
    return strip(definition(rule,lex,()=>0,undefined,{conclusions:true}).text);
  }
  const single=[inspector],dated=[inspector,time];
  const atTime=call('מפקח',...dated);
  assert.equal(status(single,call('מפקח',inspector),single),'אם האדם הוא מפקח');
  assert.equal(status(dated,atTime,dated),'אם האדם הוא מפקח באותו מועד');
  assert.equal(status(dated,['not',atTime],dated),'אם האדם אינו מפקח באותו מועד');
  assert.match(status([time],['some',...inspector,atTime],dated),/יש אדם שלגביו האדם הוא מפקח/);
  const pair=['and',atTime,call('הסכים',inspector,recipient)];
  assert.match(status([...dated,recipient],pair,dated),/המפקח והמקבל/);
  const application=[inspector,app];
  assert.match(status(application,call('מפקח',...application),application),/המפקח הוא מפקח בבקשה/);
}

// A change of scope can separate a list of names from its heading.
// Keep adjacent lists parallel after the interruption. Never treat
// the new label as an argument or supply a missing second argument.
{
  const doc=['d','מסמך'],detail=['s','פרט'],roles=[doc,detail];
  const inputs=[
    {name:'ברשימה',roles},{name:'צו_לגילוי',roles},{name:'חתום',roles:[doc]},
    {name:'רישום_הפוך',roles:[detail,doc]}
  ];
  const reading=(bodies,prose=true)=>{
    const r={name:'קביעה',roles,clauses:bodies.map(body=>({body,witnesses:[]}))};
    const chosen=lexicon({inputs,relations:[r]},{prose});
    const calls=[];
    const result=definition(r,chosen,(node,env,o)=>calls.push(o.identities));
    return [result.groups.items.map(strip),calls];
  };
  const listed=call('ברשימה',doc,detail);
  const both=['and',listed,call('צו_לגילוי',doc,detail)];
  const part=call('חתום',doc);
  const reversed=['and',listed,call('רישום_הפוך',detail,doc)];
  const topic='לעניין המסמך והפרט';
  const [items,calls]=reading([both,part,both,both,reversed]);
  assert.deepEqual(items.map(s=>s.includes(topic)),[false,false,true,true,false]);
  assert.deepEqual(calls,[[0,1],[0,1],[0],[0,1],[0,1],[0,1],[0,1],[0,1],[1,0]]);
  assert(!reading([part,both],false)[0].some(s=>s.includes(topic)));
  assert(!reading([part,['and',listed,['not',call('צו_לגילוי',doc,detail)]]])[0][1].includes(topic));
  assert(reading([reversed,['or',listed,call('צו_לגילוי',doc,detail)]])[0][1].includes(topic));
  const restored=['and',part,listed];
  assert(!reading([restored,both])[0][1].includes(topic));
  assert(reading([['or',part,listed],both])[0][1].includes(topic));
  assert(!reading([['or',restored,listed],both])[0][1].includes(topic));
}
