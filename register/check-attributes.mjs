import assert from 'node:assert/strict';
import {lexicon,definition,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';
import {participant,prose} from './prose.js';

// A named value can precede its topic in the call. A time between them
// still has its own inspector target after the predicate.
const filing=['x','בקשה'],when=['t','מועד'],kind=['k','מטרת_תשלום'];
const name='מטרת_התשלום',role=([v])=>['role',v];
const args=[['value','פרסום'],role(when),role(filing)];
const body=['not',['call',name,args]];
const clause={body,witnesses:[]};
const row={name:'test',roles:[filing,when],clauses:[clause]};
const lex=lexicon({inputs:[{name,roles:[kind,when,filing]}],relations:[row]},
  {prose:true,orderedDays:['מועד']});
const plan=sentence(row,lex);
assert(matchesClause(plan,clause));
assert(!matchesClause(plan,{...clause,body:body[1]}));
assert(!matchesClause(plan,{...clause,body:['not',['call',name,[['value','שיווק'],...args.slice(1)]]]}));
const sites=[];
const rendered=definition(row,lex,(_,env,o)=>sites.push(o)).text.replace(/<[^>]*>/gu,'');
assert.match(rendered,/לגבי הבקשה, מטרת התשלום אינה ״פרסום״ באותו מועד/u);
assert.deepEqual(sites[0].mentions,['״פרסום״','באותו מועד','הבקשה']);
assert.deepEqual(sites[0].identities,[null,1,0]);
assert(sites[0].negative);

const field=(sort,label=sort)=>participant(lex,sort,label);
const literal=sort=>participant(lex,sort,'״א״',true);
const person=field('אדם','אדם ב׳'),request=field('בקשה');
function check(term,topic,sort,expected,deny=false){
  const value=literal(sort);
  for(const fields of [[topic,value],[value,topic]]){
    const {parts}=prose(term,fields,deny);
    assert.equal(parts.map(p=>p.text??p).join(''),expected);
    assert.deepEqual(parts.filter(p=>typeof p==='object').map(p=>p.position),
      [fields.indexOf(topic),fields.indexOf(value)]);
  }
}
check('מעמדו',person,'מעמד','מעמד אדם ב׳ הוא ״א״');
check('דרגתו',person,'דרגה','דרגת אדם ב׳ אינה ״א״',true);
check('תוכנו',field('מסמך'),'תוכן','תוכן המסמך הוא ״א״');
check('תכלית',request,'תכלית_בקשה','תכלית הבקשה היא ״א״');
check('תוכן התשובה',request,'תוכן_תשובה','לגבי הבקשה, תוכן התשובה הוא ״א״');
check('סוגה של הבקשה',request,'סוג_בקשה','סוג הבקשה הוא ״א״');
check('מינו של נכס',field('נכס'),'מין_נכס','מין הנכס הוא ״א״');
check('בקשה מסוג',request,'סוג_בקשה','הבקשה אינה מסוג ״א״',true);
check('מסוג מסמך',field('מסמך'),'סוג_מסמך','המסמך מסוג ״א״');
check('היא',request,'סוג_בקשה','הבקשה מסוג ״א״');
check('שייכת לקבוצה',request,'קבוצת_בקשה','הבקשה שייכת לקבוצה ״א״');
check('במעמד',person,'מעמד','אדם ב׳ אינו במעמד של ״א״',true);
check('בתפקיד',person,'תפקיד','אדם ב׳ בתפקיד ״א״');
check('במשרה',field('גורם'),'משרה','הגורם נושא במשרת ״א״');
check('נושא משרה',person,'משרה','אדם ב׳ אינו נושא במשרת ״א״',true);

check('משרת הכהונה',field('כהונה'),'משרה','הכהונה היא בתפקיד ״א״');
check('בעל תפקיד',field('כהונה'),'תפקיד','הכהונה אינה בתפקיד ״א״',true);
check('לתפקיד',field('מינוי'),'תפקיד_במינוי','המינוי הוא לתפקיד ״א״');
check('למשרה',field('מינוי'),'משרה','המינוי אינו למשרת ״א״',true);

const tenure=field('כהונה'),time=field('מועד'),scope=literal('תחום');
function say(label,args,deny=false){
  return prose(label,args,deny)?.parts.map(p=>p.text??p).join('');
}
assert.equal(say('רשאי להתפטר בכתב',[tenure,time]),'מותר להתפטר מן הכהונה בכתב באותו מועד');
assert.equal(say('רשאי לפרוש',[tenure],true),'אין רשות לפרוש מן הכהונה');
assert.match(say('רשאי להתפטר בכתב',[tenure,request]),/לעניין הכהונה והבקשה/u);
assert.equal(say('הוראה חלה',[scope,time]),'ההוראה בעניין ״א״ חלה באותו מועד');
assert.equal(say('חל ההסדר',[time,literal('הסדר')],true),'ההסדר ״א״ אינו חל באותו מועד');
assert.equal(say('חל הנוסח',[scope,time]),'הנוסח בעניין ״א״ חל באותו מועד');

// Neither a matching fragment nor argument order establishes ownership.
for(const [term,...fields] of [
  ['מעמדו',person,literal('מעמד_לקוח')],
  ['בתפקיד',person,literal('תפקיד'),request],
  ['במעמד',request,literal('מעמד_המבקש')],
  ['במעמד',field('שירות'),literal('מעמד')],
  ['מסלולו',field('התקשרות'),literal('מסלול')],
  ['במשרה',field('רשות'),literal('משרה')],
  ['בעל תפקיד',tenure,literal('גוף')],
  ['לתפקיד',field('מינוי'),literal('כהונה')],
  ['הוראה חלה',literal('אדם'),time],
  ['הוראה חלה',scope,request],
  ['הוראה חלה',scope,time,request],
  ['חל ההסדר',literal('רשות'),time],
  ['נושא משרה',person,field('תאגיד')],
  ['תכלית',request,literal('תכלית_תשלום')],
  ['תוכן התשובה',request,literal('תוכן_תשובה_נוספת')],
  ['סוגה של הבקשה',request,literal('סוג_הצעה')],
  ['בקשה מסוג',request,literal('סוג_סעיף')],
  ['הוא',request,literal('סוג_בקשה')],
  ['מינה',request,literal('מין_בקשה')],
  ['מעמדו',literal('אדם'),literal('מעמד')]
])assert.equal(prose(term,fields),null,term);
console.log('Property owners, distinct topics, categories, capacities and timed literals passed.');
