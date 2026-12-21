import assert from 'node:assert/strict';
import {declarations} from './declarations.js';
import {lexicon,reading,definition} from './hebrew.js';

const types={
  domains:[['Person',['Ada','Bo']],['Site',[]]],
  sorts:[['Sender',['role','Person']],['Recipient',['role','Person']],
    ['Person',['kind','Actor']],['Site',['kind','Actor']],['Rate',['unit',['fee'],['day']]]],
  categories:[['recipient','Participant'],['sent','Event']]
};
const index=declarations({types});
assert(index.comparable('Sender','Recipient'));
assert(index.comparable('Sender','Person'));
assert(!index.comparable('Sender','Site'));
assert(!index.comparable('Site','Person'));
assert.deepEqual(index.domain('Recipient'),['Ada','Bo']);
assert.deepEqual(index.domain('Site'),[]);
assert.equal(index.domain('Missing'),undefined);
assert.deepEqual(index.sort('Rate'),['unit',['fee'],['day']]);
assert.equal(index.category('sent'),'Event');
assert.equal(index.category('Missing'),undefined);

const role=x=>['role',x], value=x=>['value',x];
const pair=[['from','Sender'],['to','Recipient']];
const event={name:'sent',roles:pair};
const style={sorts:{Sender:'שולח',Recipient:'מקבל',Site:'מקום'},
  values:{Person:{Ada:{text:'עדה',agreement:'f'}}},
  nouns:{Recipient:'m'},
  frames:{'Sender,Recipient':{words:{sent:{
    requiresCategory:'Event',
    verb:{lemma:'כתב',tense:'past',subject:'from',complements:[['ל','to']]}
  }}}}};
const lex=t=>lexicon({types:t,inputs:[event],relations:[]},style);
const rule=(body,roles=pair)=>({name:'q',roles,clauses:[{witnesses:[],body}]});
const identity=rule(['equal',role('from'),role('to')]);
const rendered=(book,t=types)=>reading(book,lex(t),()=>1)?.replace(/<[^>]*>/g,'');
assert(rendered(identity).includes('זהות בין שולח לבין מקבל'));
assert.equal(reading(identity,lex(undefined),()=>1),null);
assert.equal(rendered({...identity,roles:[pair[0],['to','Site']]}),undefined);
const note=rule(['call','sent',[value('Ada'),role('to')]],[pair[1]]);
assert(rendered(note).includes('עדה כתבה למקבל'));
assert(!rendered(note,{...types,categories:[['sent','Other']]}).includes('כתבה'));
assert(!rendered(note,{...types,categories:[]}).includes('כתבה'));
assert(!rendered(note,{...types,categories:[...types.categories,['sent','Other']]}).includes('כתבה'));
// A common roster supports identity. It never licenses reversing a call.
assert.equal(rendered(rule(['call','sent',[role('to'),role('from')]])),undefined);
for(const sorts of [
  [...types.sorts,['Sender',['role','Site']]],
  [['Recipient',['role','Sender']],['Sender',['role','Person']]],
  [['Recipient',['role','Sender']],['Sender',['role','Recipient']]]
])assert.equal(rendered(identity,{...types,sorts}),undefined);
const selections=['Ada','Bo'].map(n=>({label:n,witnesses:[],body:['equal',role('to'),value(n)]}));
const members=[];
definition({roles:[pair[1]],clauses:selections},lex(types),()=>1,piece=>members.push(piece.member));
assert.deepEqual(members,[
  {sort:'Recipient',value:'Ada',wording:{text:'עדה',source:'vocabulary'}},
  {sort:'Recipient',value:'Bo'}
]);
console.log('Shared carriers allow identity but preserve direction, categories and typed member references.');

const eq=(x,name,reverse=false)=>['equal',...(reverse?[value(name),role(x)]:[role(x),value(name)])];
const variable=eq('to','Ada'), other=eq('to','Bo',true);
const names=['or',variable,other],deny=['and',['not',variable],['not',other]];
const list=(body,roles=[pair[1]])=>{
  const items=[],operations=[];
  const result=definition(rule(body,roles),lex(types),()=>1,(node,text)=>{
    if(node.member)items.push([node.kind,node.member.value]);
    operations.push([node.kind,text]);
  });
  return {text:result.text.replace(/<[^>]*>/g,''),items,operations};
};
assert.equal(list(variable).text,'עדה');
assert.equal(list(names).text,'אם המקבל הוא עדה או ״Bo״');
assert.deepEqual(list(names).items,[['equal','Ada'],['equal','Bo']]);
assert.deepEqual(list(deny).items,[['not','Ada'],['not','Bo']]);
for(const body of [names,deny]){
  const trace=[];
  definition(rule(body,[pair[1]]),lex(types),()=>1,piece=>{
    if(piece.member)trace.push(piece.source);
  });
  assert.equal(trace[0],body[1]);
  assert.equal(trace[1],body[2]);
}
assert(list(deny).text.includes('המקבל אינו אחד מאלה'));
assert(list(['and',variable,other]).text.includes('מתקיימים כל אלה'));
assert(list(['or',['not',variable],['not',other]]).text.includes('לפחות אחד מאלה'));
assert(list(['or',variable,eq('from','Bo')],pair).text.includes('לפחות אחד מאלה'));
assert(!list(['or',variable,eq('to','<admin>')]).text.includes('<admin>'));
assert(!rendered(rule(variable,[pair[1]]),{...types,domains:[['Person',['Bo']]]}).includes('עדה'));
console.log('Lists preserve choice, individual exclusions, binder changes and reversed operands.');
