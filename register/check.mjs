import {hebrewTerms} from './hebrew-terms.js';
import assert from 'node:assert/strict';
import {lexicon, reading, alternatives} from './hebrew.js';

const strip=s=>s.replace(/<[^>]*>/g,'');
const roles=[['פ','אדם'],['ד','דירה']];
const symbol = name => ({name,roles});
const inputs=['בעל_הדירה','שוכר_או_חוכר','גר_בדירה','פטור'].map(symbol);
const call = i => ['call',inputs[i].name,roles.map(([x])=>['role',x])];
const body=['and',['or',call(0),call(1)],['not',call(3)]];
const rule={...symbol('רשאי_להגיש_בקשה'),clauses:[{witnesses:[],body}]};
const plain=lexicon({inputs,relations:[rule]});
const print=(r,lex=plain,calls=[])=>reading(r,lex,node=>calls.push(node));
const calls=[];
const html=print(rule,plain,calls);
assert.deepEqual(calls,[call(0),call(1),call(3)]);
assert(html.includes('״שוכר או חוכר״'));
assert(html.includes('אינו מתקיים'));
assert.equal(html.match(/<li>/g).length,4);
assert.equal(print(rule,lexicon({id:'different',inputs:inputs.toReversed(),relations:[rule]})),html);

const withBody=body=>({...rule,clauses:[{witnesses:[],body}]});
for(const unsafe of [
  {...rule,coverage:call(2)}, {...rule,clauses:[...rule.clauses,...rule.clauses]},
  {...rule,clauses:[{body,witnesses:[['ע','עד']]}]},
  {...rule,roles:[['פ','אדם'],['ד','אדם']]},
  withBody(['call','גר_בדירה',call(2)[2].toReversed()]),
  withBody(['call','גר_בדירה',[['role','פ'],['unknown','ד']]]),
  withBody(['call','external',call(2)[2]]),
  withBody(['not',['call','external',call(2)[2]]]), withBody(['some','פ','אדם',call(2)])
]){
  const trace=[];
  assert.equal(print(unsafe,plain,trace),null);
  assert.equal(trace.length,0);
}
const negated=[];
assert(print(withBody(['not',body]),plain,negated).includes('אינם מתקיימים כולם יחד'));
assert.deepEqual(negated,calls);
const custom=lexicon({inputs,relations:[rule]}, {frames:{
  'אדם,דירה':{subject:'אדם', scope:'ביחס לדירה', words:{
    בעל_הדירה:{positive:'הוא בעל הדירה'},
    גר_בדירה:{positive:'הוא גר בדירה'}
  }}
}});
for(const indices of [[0,2],[2,0]]){
  const trace=[];
  const changed=print(withBody(['or',...indices.map(call)]),custom,trace);
  assert.deepEqual(trace,indices.map(call));
  assert.equal(changed.match(/<li>/g).length,2);
  assert(changed.includes('הוא גר בדירה'));
}

// Calls on distinct subsets of a heading must retain their arguments.
const person={name:'שוטר',roles:[roles[0]]}, asset={name:'רשומה',roles:[roles[1]]};
const one=['call','שוטר',[['role','פ']]], two=['call','רשומה',[['role','ד']]];
const relation=withBody(['and',['not',one],two]);
const vocabulary=lexicon({inputs:[person,asset],relations:[relation]},hebrewTerms);
const origins=[];
const mixed=reading(relation,vocabulary,(_,__,origin)=>origins.push(origin));
assert(strip(mixed).includes('האדם אינו שוטר'));
assert.deepEqual(origins.map(({negative,slots})=>[negative,slots]),[[true,[0]],[false,[1]]]);
assert.deepEqual(origins[0].mentions,['האדם']);
assert.deepEqual(origins[1].mentions,['דירה']);
assert(mixed.includes('לגבי <span data-argument="0">דירה</span></a>'));
assert.deepEqual(origins.map(o=>o.wording.kind),['class','identifier']);
assert.equal(print(withBody(['call','רשומה',[['role','פ']]]),vocabulary),null);

// The head has three fields. Its test mentions only the first
// and third. Each word belongs to its position within the call, even
// when the literal name contains an operator or markup.
{
  const roles=[['x','אדם'],['y','רשות'],['z','ועדה']];
  const site=['call','הודעה_או_<דיון>',[['role','x'],['role','z']]];
  const doc={inputs:[{name:site[1],roles:[roles[0],roles[2]]}],relations:[]};
  const rule={name:'review',roles,clauses:[{body:['not',site],witnesses:[]}]};
  const trace=[],ops=[];
  const result=reading(rule,lexicon(doc,hebrewTerms),(node,env,o)=>trace.push(o),
    piece=>ops.push(piece.kind));
  assert(strip(result).includes('לא מתקיים התנאי ״הודעה או &lt;דיון&gt;״ לגבי האדם והוועדה'));
  assert.deepEqual(ops,['not']);
  assert.deepEqual(trace[0].slots,[0,2]);
  assert.deepEqual(trace[0].mentions,['האדם','הוועדה']);
  assert(result.includes('<span data-argument="1">הוועדה</span></a>'));
  const raw=reading(rule,lexicon(doc),()=>0);
  assert(strip(raw).includes('לגבי אדם וועדה'));
}

const role=[roles[0]];
const verbs=['מבצע','סוהר','חייל'].map(name=>({name,roles:role}));
const relationOf=name=>['call',name,[['role','פ']]];
const a=relationOf('מבצע'), b=['not',relationOf('סוהר')], c=['not',relationOf('חייל')];
const classified={...withBody(['and',a,['and',b,c]]),roles:role};
const dictionary=lexicon({inputs:verbs,relations:[classified]}, {frames:{
  אדם:{words:{מבצע:{personVerb:'מבצע את הפעולה'},סוהר:{personNoun:'סוהר'},חייל:{personNoun:'חייל'}}}
}});
assert(print(classified,dictionary).includes('למעט'));
const different={...withBody(['and',a,['or',b,c]]),roles:role};
assert(!print(different,dictionary).includes('למעט'));
const n=i=>['not',call(i)];
for(const op of ['and','or']){
  const trace=[];
  const result=reading(withBody([op,n(0),n(1)]),plain,(node,_,origin)=>{
    trace.push([node,origin.negative]);
    return trace.length;
  });
  assert.deepEqual(trace,[[call(0),true],[call(1),true]]);
  assert.equal(result.includes('אף אחד'),op==='and');
  assert.equal(result.includes('לפחות אחד'),op==='or');
  assert(result.includes('״שוכר או חוכר״'));
}
const trace=[];
assert(print(withBody(['and',call(2),['and',n(0),n(1)]]),plain,trace).includes('ובלבד שלא'));
assert.deepEqual(trace,[call(2),call(0),call(1)]);
assert(!print(withBody(['and',call(2),['or',n(0),n(1)]])).includes('ובלבד שלא'));
for(const [name,direct] of [['נשלחה_הודעה',true],['נשלחה_הודעה_או_תזכורת',false],['נשלחה_הודעה_והתקבלה',false]]){
  const r=withBody(['not',['call',name,call(0)[2]]]);
  assert.equal(print(r,lexicon({inputs:[symbol(name)],relations:[r]})).includes('לא נשלחה'),direct);
}
console.log('Scoped Hebrew readings, reordered alternatives and explicit fallbacks passed.');

// Separately labelled grounds stay separate, even for identical conditions.
const grounds={...rule,clauses:[call(0),call(0),['or',n(1),call(2)]].map((body,i)=>({
  label:String(i),body,witnesses:[]
}))};
const sites=[];
const groups=alternatives(grounds,plain,(node,env,o)=>sites.push([node,o.clause,o.negative]));
assert.equal(groups.items.length,3);
assert.deepEqual(sites,[[call(0),0,false],[call(0),1,false],[call(1),2,true],[call(2),2,false]]);
assert(groups.items[2].includes('לפחות אחד'));
const fail=()=>assert.fail('registered part of an unsupported rule');
for(const tail of [{body:call(0),witnesses:roles},{body:['not',['call','external',call(0)[2]]],witnesses:[]}]){
  assert.equal(alternatives({...grounds,clauses:[...grounds.clauses,tail]},plain,fail),null);
}
assert.equal(alternatives({...grounds,coverage:call(0)},plain,fail),null);
const entries={roles:role,clauses:[[['role','פ'],['value','<X>']],[['value','Y_Z'],['role','פ']]]
  .map(args=>({body:['equal',...args],witnesses:[]}))};
const enumeration=alternatives(entries,plain,fail);
assert(enumeration.items[0].includes('&lt;X&gt;'));
assert(enumeration.items[1].includes('Y Z'));
assert.equal(alternatives({...entries,roles:[['wrong','אדם']]},plain,fail),null);
console.log('Clause origins, nested alternatives, enumeration and atomic fallback passed.');

// A matching signature alone cannot determine the direction of a transfer.
const pair=[['א','אדם'],['ב','אדם']];
const sent={name:'כתב',roles:pair};
const writing=lexicon({inputs:[sent],relations:[]},{frames:{
  'אדם,אדם':{words:{כתב:{pattern:'{א} כתב ל{ב}'}}}
}});
const boundRule=(body,split=2)=>({roles:pair.slice(0,split),
  clauses:[{witnesses:pair.slice(split),body}]});
const send=(from,to)=>['call','כתב',[['role',from],['role',to]]];
const opposite=['and',send('א','ב'),send('ב','א')];
const traceSlots=[];
const rendered=reading(boundRule(opposite,1),writing,(n,env,o)=>{
  assert.deepEqual(env,pair);
  return traceSlots.push([o.slots,o.witnesses]);
});
assert.deepEqual(traceSlots,[[[0,1],[false,true]],[[1,0],[true,false]]]);
assert(strip(rendered).includes('אדם א׳ כתב לאדם ב׳'));
assert(strip(rendered).includes('אדם ב׳ כתב לאדם א׳'));
assert(!rendered.includes('אין זהות'));
assert(strip(print(boundRule(send('א','א')),writing)).includes('אדם א׳ כתב לאדם א׳'));
const same=['equal',['role','א'],['role','ב']];
assert(print(boundRule(['and',opposite,['not',same]]),writing).includes('אין זהות'));
assert(print(boundRule(same),writing).includes('יש זהות'));
assert.equal(reading(boundRule(send('א','ג')),writing,fail),null);
assert.equal(reading({...boundRule(opposite),roles:[pair[0],pair[0]]},writing,fail),null);
assert.equal(reading({...boundRule(opposite,1),roles:[['א','מסמך']]},writing,fail),null);
console.log('Repeated types, witness scope, identity and argument direction passed.');

// An independent vocabulary can use the same subject plan. Neither
// an unrelated actor nor a different connective licenses a relative.
const place=['מ','מקום'], agent=['א','אדם'];
const both=[place,agent];
const site=name=>({name,roles:both});
const events=['בדק','חתם'].map(site);
const names=lexicon({inputs:events,relations:[]},{frames:{'מקום,אדם':{words:{
  בדק:{nominal:{slot:2,text:'בודק ל{1}'}},
  חתם:{relative:{slot:2,text:'חתם ב{1}'}}
}}}});
const at=(id,p)=>['call',id,[['role','מ'],['role',p]]];
const restrict=(op,p='א')=>({roles:p==='א'?[place]:[place,['ב','אדם']],
  clauses:[{witnesses:[agent],body:[op,at('בדק','א'),at('חתם',p)]}]});
assert.equal(strip(print(restrict('and'),names)),'אם יש בודק למקום שחתם במקום');
assert(!print(restrict('or'),names).includes('בודק'));
assert(!print(restrict('and','ב'),names).includes('בודק'));
const numeric=(op,right,left=['role','ד'])=>({roles:[['ד','תאריך']],
  clauses:[{witnesses:[],body:['compare',op,left,right]}]});
const calendar=lexicon({inputs:[],relations:[]},{calendar:['תאריך']});
for(const [op,phrase] of [['<','לפני'],['≤','לא יאוחר מ־'],['=','ביום'],['≥','לא לפני'],['>','אחרי']]){
  const q=numeric(op,['value','20240229']);
  assert(strip(print(q,calendar)).includes(phrase));
  assert(strip(print(q,calendar)).includes('29 בפברואר 2024'));
  assert(strip(print(q)).includes('20240229'));
}
assert(strip(print(numeric('<',['value','20230229']),calendar)).includes('20230229'));
const money=numeric('≤',['value','9007199254740993'],['sub',['role','ד'],
  ['mul',['value','2'],['add',['value','3'],['value','5']]]]);
assert.equal(strip(print(money,calendar)),'אם הערך של (תאריך פחות (2 כפול (3 ועוד 5))) אינו עולה על 9007199254740993');
assert.equal(print(numeric('≤',['value','10'],['role','missing'])),null);
console.log('Subject sharing, date boundaries, exact numerals and arithmetic grouping passed.');

// "Exactly one" licenses a definite. Mere uniqueness permits absence.
const siteLexicon={frames:{'מקום,אדם':{words:{
  בדק:{nominal:{slot:2,text:'בודק ל{1}',definite:'הבודק של ה{1}'}},
  חתם:{relative:{slot:2,text:'חתם ב{1}'}}
}}}};
for(const [value,total,definite] of [[1,true,true],[1,false,false],[0,true,false]]){
  const siteVocabulary=lexicon({inputs:events,relations:[]},siteLexicon,
    ()=>({forRelation:id=>id==='בדק'?[{value,total,bound:{assumption:0}}]:[]}));
  const refs=[];
  const text=strip(reading(restrict('and'),siteVocabulary,(node,env,o)=>refs.push(o)));
  assert.equal(text.includes('הבודק של המקום'),definite);
  assert.equal(text.includes('אם יש'),!definite);
  assert.equal(refs[0].assumption,definite?0:undefined);
  assert.equal(refs[0].introduces,1);
  assert.deepEqual(refs[1].describedBy,[null,{key:1,position:1}]);
}
console.log('Total, partial and wrong-slot bounds select the appropriate article.');
