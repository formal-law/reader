import assert from 'node:assert/strict';
import {lexicon,sentence,reading} from './hebrew.js';
import {matchesClause,meaning} from './layout.js';

const person=['p','אדם'],date=['d','תאריך'],request=['r','בקשה'];
const ref=([name])=>['role',name];
const call=({name,roles})=>['call',name,roles.map(ref)];
const inputs=[
  {name:'נכח_באימוץ',roles:[person,date]},
  {name:'חבר_ועדת_האימוץ',roles:[date,person]},
  {name:'הוגשה',roles:[request,date]},
  {name:'אישור_הבקשה',roles:[date,request]}
];
const [attended,member,submitted,approved]=inputs.map(call);
const doc={inputs,relations:[]};
const prose=lexicon(doc,{prose:true});
const count=(body,who=person)=>['count',...who,body];
const limit=(left,op='≥',right=['value','3'])=>['compare',op,left,right];
const plain=text=>text.replace(/<[^>]+>/gu,'');
function check(body,roles=[date],lex=prose){
  const clause={body,witnesses:[]},rule={name:'test',roles,clauses:[clause]};
  const phrase=sentence(rule,lex);
  assert(matchesClause(phrase,clause));
  const calls=[],signals=[];
  const html=reading(rule,lex,(node,env,origin)=>calls.push({node,env,origin}),
    piece=>signals.push({piece,expr:meaning(piece)}));
  assert.deepEqual(Array.from(html.matchAll(/data-call="(\d+)"/g),m=>Number(m[1])),calls.map((_,i)=>i+1));
  return {html,calls,signals,phrase};
}

const both=['and',attended,member],either=['or',attended,member];
for(const [op,words] of Object.entries({'<':'קטן מ־','≤':'אינו עולה על ','=':'הוא ','≥':'הוא לפחות ','>':'עולה על '})){
  const body=limit(count(both),op);
  const {html,calls,signals,phrase}=check(body);
  assert.equal(plain(html.split('<ol')[0]),'אם מספר האנשים שלגביהם מתקיימים כל התנאים הבאים '+words+'3:');
  assert(html.endsWith('</ol>'));
  assert.deepEqual(signals.map(s=>s.expr),[body[2],both,body]);
  assert.equal(signals.at(-1).piece.source,body);
  assert.deepEqual(calls.map(x=>x.node),[attended,member]);
  assert.deepEqual(calls.map(x=>x.origin.slots),[[1,0],[0,1]]);
  assert(!matchesClause(phrase,{body:limit(count(either),op),witnesses:[]}));
  assert(!matchesClause(phrase,{body:limit(count(both),op,['value','4']),witnesses:[]}));
}

// A denial still takes the entire comparison. Only the group and its
// calls see the counted person. The bound sees just the surrounding day.
const threshold=limit(count(either),'≤',['value','9007199254740993']);
const denied=['not',threshold];
const nested=check(['some',...date,denied],[]);
assert.match(plain(nested.html),/התנאי הבא אינו מתקיים:מספר האנשים שלגביהם מתקיים לפחות אחד מהתנאים הבאים אינו עולה על 9007199254740993:/u);
assert.deepEqual(nested.signals.slice(1).map(s=>s.expr),[denied,threshold[2],either,threshold]);
assert.deepEqual(nested.signals.slice(1).map(s=>s.piece.outer),[[date],[date],[date,person],[date]]);
assert.deepEqual(nested.calls.map(x=>x.env),[[date,person],[date,person]]);
assert.match(nested.html,/data-comparison="≤" data-logic="5"/);
assert.match(plain(check(limit(count(['or',submitted,approved],request))).html),/מספר הבקשות שלגביהן מתקיים לפחות אחד מהתנאים הבאים הוא לפחות 3:/u);

// Repeated claims still have separate links. A common subject cannot
// swallow either the heading or the next independently bound population.
const repeated=['and',['and',attended,attended],attended];
const siblings=check(['and',limit(count(repeated)),limit(count(either))]);
assert.equal(siblings.html.split('3</bdi>:<ol').length-1,2);
assert.deepEqual(siblings.calls.map(x=>x.origin.identities),[[1,0],[1,0],[1,0],[2,0],[0,2]]);

// On screen the threshold precedes the list. Its link must still
// identify the outer comparison, even with a comparison inside.
const inner=limit(ref(date),'<');
const compound=check(limit(count(['and',attended,inner])));
assert.deepEqual(Array.from(compound.html.matchAll(/data-comparison="([^"]+)" data-logic="(\d+)"/g),
  m=>[m[1],compound.signals[Number(m[2])-1].expr]),[['≥',compound.phrase.parts.at(-1).source],['&lt;',inner]]);
assert(compound.html.endsWith('</ol>'));
assert(check(limit(count(both),'=',ref(date))).html.endsWith('</ol>'));
const amount=['a','שקלים'],minimum=['m','שקלים'];
const payment={name:'תשלום',roles:[person,amount,date]};
const sumLex=lexicon({...doc,inputs:inputs.concat(payment)},{prose:true});
const filters=['and',call(payment),limit(ref(amount),'>')];
const total=['sum',[person],amount,filters];
const test=limit(total,'≥',ref(minimum));
const summed=check(test,[date,minimum],sumLex);
assert(summed.html.endsWith('</ol>'));
assert.match(plain(summed.html.split('<ol')[0]),/סכום הערכים.*כל התנאים הבאים אינו קטן מ־.*:/u);
assert.deepEqual(summed.calls[0].origin.identities,[2,3,0]);
assert.equal(summed.signals.at(-1).piece.outer,undefined);
assert.deepEqual(summed.signals.at(-1).expr,test);
assert.deepEqual(summed.calls[0].env,[date,minimum,person,amount]);
assert(!matchesClause(summed.phrase,{body:limit(total,'>',ref(minimum)),witnesses:[]}));
assert(!matchesClause(summed.phrase,{body:limit(total,'≥',ref(amount)),witnesses:[]}));
assert(check(limit(total),[date],sumLex).html.endsWith('</ol>'));
assert.match(check(limit(total,'≥',['add',ref(minimum),['value','1']]),[date,minimum],sumLex).html,
  /<\/ol> <strong data-comparison="≥"/);
assert.match(check(limit(count(both)),[date],lexicon(doc)).html,/<\/ol> <strong data-comparison="≥"/);
assert(!check(limit(count(attended))).html.includes('<ol'));
console.log('Count headings, comparison order, nested negation and inspector scopes passed.');
