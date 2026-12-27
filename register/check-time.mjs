// Timed assertions must retain the people, instants, signs and literal counts.
import assert from 'node:assert/strict';
import {definition,lexicon,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';

const person=['p','person'],time=['t','time'],start=['a','date'],end=['b','date'];
const days=['count','days'];
const call=(id,...args)=>['call',id,args.map(field=>Array.isArray(field)?['role',field[0]]:['value',field])];
const not=x=>['not',x];
const rule=(roles,body)=>({name:'answer',roles,clauses:[{body,witnesses:[]}]});
const words={
  nouns:{person:'m',time:'m'},sorts:{person:'אדם',time:'מועד',date:'תאריך'},
  durations:{days:{one:'יום אחד',two:'יומיים',many:'ימים',variable:'מספר הימים הנקוב'}},
  frames:{
    'person,time':{words:{status:{pattern:'{1:definite} רשום {2:at}',negativePattern:'{1:definite} אינו רשום {2:at}'}}},
    'days,date,date':{words:{elapsed:{
      pattern:'מ{a} עד {b} חלפו יותר מ־{count:duration}',negativePattern:'מ{a} עד {b} לא חלפו יותר מ־{count:duration}'
    }}}
  }
};
function render(r,roles=[days,start,end]){
  const lex=lexicon({inputs:[{name:'status',roles:[person,time]},{name:'elapsed',roles}],relations:[r]},words);
  assert(matchesClause(sentence(r,lex),r.clauses[0]));
  return definition(r,lex,()=>1).text.replace(/<[^>]+>/gu,'');
}
const yes=call('status',person,time);
const triple=rule([person,time],['and',yes,['and',not(yes),yes]]);
const text=render(triple);
assert.equal((text.match(/באותו מועד/g)??[]).length,3);
assert.equal((text.match(/אינו רשום/g)??[]).length,1);
const elapsed=count=>rule([start,end],not(call('elapsed',count,start,end)));
assert.match(render(elapsed('14')), /מתאריך a עד תאריך b לא חלפו יותר מ־14 ימים/);
assert.match(render(elapsed('2')), /יומיים/);
assert.match(render(elapsed('1')), /יום אחד/);
assert(!render(elapsed('many')).includes('חלפו'));
assert(!render(elapsed('3'),[days,['x','date'],['y','date']]).includes('חלפו'));
assert.match(render(elapsed('3'),[days,end,start]), /מתאריך b עד תאריך a/);
console.log('Timed claims and named endpoints round-trip with negation.');

// Reading an aggregate as a day requires one and only one day per date.
// The checked clause must still contain both sums, in their original order.
const calendar={name:'serial',roles:[['','date'],['','index']]};
function mapping(total){
  return lexicon({relations:[],inputs:[calendar]},
    {...words,calendar:['date'],frames:{'date,index':{words:{serial:{dayNumber:'days'}}}}},
    ()=>({forRelation:()=>[{total,value:1,keys:[0]}]}));
}
const number=(date,idx)=>['sum',[],[idx,'index'],call('serial',date,[idx,'index'])];
const offset=['add',number(start,'x'),['value','14']];
for(const [operator,phrase] of [['>','חל אחרי היום'],['≥','אינו מוקדם מהיום'],['=','חל ביום'],
                               ['<','חל לפני היום'],['≤','אינו מאוחר מהיום']]){
  const r=rule([start,end],['compare',operator,number(end,'y'),offset]);
  const lex=mapping(true);
  const out=definition(r,lex,()=>1).text.replace(/<[^>]+>/gu,'');
  assert(matchesClause(sentence(r,lex),r.clauses[0]));
  assert(out.includes(phrase)&&out.includes('14 ימים'));
  assert(!out.includes('סכום הערכים'));
  assert(definition(r,mapping(false),()=>1).text.includes('סכום הערכים'));
}
console.log('Calendar arithmetic requires a total map and preserves each comparison.');
