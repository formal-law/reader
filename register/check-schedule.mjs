import assert from 'node:assert/strict';
import {alternatives,groundSentences,lexicon} from './hebrew.js';
import {meaning,matchesClause} from './layout.js';

const roles=[['id','Line'],['amt','Amount'],['y','Year']];
const permit={name:'approved',roles:[roles[0]]};
const other={name:'direct',roles:[roles[0]]};
const lex=lexicon({inputs:[permit,other],relations:[]},
  {sorts:{Year:'שנה',Line:'שורה',Amount:'סכום'},groupDigits:['Amount']});
const val=(field,n,op='=')=>['compare',op,['role',field],['value',String(n)]];
const call=p=>['call',p,[['role','id']]];
const plan=(id,cap,...more)=>[val('y',2024),val('id',id),val('amt',cap,'≤'),...more];
const clause=(label,tests)=>({label,witnesses:[],body:tests.reduce((a,b)=>['and',a,b])});
const a=plan(18,125000),b=plan(18,'9007199254740993',call('approved')),c=plan(20,0,call('direct'),call('approved'));
const rule=(rows,extra={})=>({name:'cap',roles,clauses:rows.map((r,i)=>clause('row '+i,r)),...extra});
const book=rule([a,b,c,a]);
const options={tables:true};
const calls=[],cues=[];
const show=r=>alternatives(r,lex,(node,env,o)=>calls.push([node,o.clause]),
  (piece,text,i)=>cues.push([i,meaning(piece)]),options);
const table=show(book);
assert.deepEqual(table.headings,['שנה','שורה','סכום (לכל היותר)']);
assert.equal(table.items.length,4);
assert(table.items[1].cells[2].includes('9,007,199,254,740,993'));
assert(table.items[0].cells[0].includes('2024'));
assert(!table.items[0].cells[0].includes('2,024'));
assert.equal(table.items[0].condition,null);
assert(table.items[2].condition.includes('מתקיימים כל אלה'));
assert.deepEqual(table.items[0].cells[0].split('data-logic=')[0],table.items[3].cells[0].split('data-logic=')[0]);
assert.deepEqual(calls,[[call('approved'),1],[call('direct'),2],[call('approved'),2]]);
assert.deepEqual(cues.filter(([,x])=>x[0]==='compare'),[a,b,c,a].flatMap((tests,i)=>tests.slice(0,3).map(t=>[i,t])));
const {items}=groundSentences(book,lex,options);
assert(items.every((row,i)=>matchesClause(row,book.clauses[i])));
items[1].parts[0].parts[2].value='<';
assert(!matchesClause(items[1],book.clauses[1]));
items[2].parts[0].parts.pop();
assert(!matchesClause(items[2],book.clauses[2]));
for(const changed of [
  [a,b], [a,b,[c[1],c[0],c[2]]], [a,b,[c[0],c[0],c[2]]],
  [a,b,[c[0],c[2]]], [a,b,[c[0],c[1],val('amt',0,'<')]],
  [a,b,[c[0],call('approved'),c[1],c[2]]],
  [a,b,[['or',c[0],c[1]],c[2]]]
]){
  const irregular=show(rule(changed));
  assert(irregular&&!irregular.headings);
}
assert(!alternatives(book,lex,()=>1).headings);
assert.equal(show({...book,coverage:call('approved')}),null);
console.log('Tabular headings, exact caps, duplicate lines, residual conditions and irregular rows passed.');
