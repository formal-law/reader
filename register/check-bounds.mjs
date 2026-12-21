import assert from 'node:assert/strict';
import {lexicon,sentence,reading} from './hebrew.js';
import {meaning,matchesClause} from './layout.js';
import {boundedValue,clausePlan} from './plan.js';

const file=['f','File'], seats=['n','Number'];
const call=(id,...args)=>['call',id,args.map(x=>['role',x])];
const value=(test,k,v='n')=>['compare',test,['role',v],['value',String(k)]];
const and=(...xs)=>xs.reduce((l,r)=>['and',l,r]);
const range=(a,b)=>and(call('seats','f','n'),value('≥',a),value('<',b));
const inside=expr=>['some',...seats,expr];
const bound=(expr,inline=false)=>({roles:[file],clauses:[{body:expr,witnesses:inline?[]:[seats]}]});
const inputs=[{name:'seats',roles:[file,seats]},{name:'ok',roles:[file]},{name:'over',roles:[seats]}];
const row={slot:'n',text:'ב{f}',quantity:{plural:'מקומות'}};
function vocab(field=1,nominal=row,calendar=[]){
  const analyze=field===null?undefined:()=>({forRelation:id=>
    id==='seats'?[{value:field,total:false,bound:{assumption:0}}]:[]});
  return lexicon({inputs,relations:[]},{
    sorts:{File:'תיק'},frames:{'File,Number':{words:{seats:{nominal}}}},calendar
  },analyze);
}
function render(book,lex=vocab()){
  const tree=sentence(book,lex);
  assert(matchesClause(tree,book.clauses[0]));
  const calls=[],operators=[];
  const html=reading(book,lex,(n,e,o)=>calls.push([n,o]),(node,text)=>operators.push([node.kind,text,meaning(node)]));
  return {tree,calls,operators,text:html.replace(/<[^>]*>/g,''),html};
}
const common=range(6,10);
for(const book of [bound(common),bound(inside(common),true)]){
  const view=render(book);
  assert(view.text.includes('יש בתיק לפחות 6 ופחות מ־10 מקומות'));
  assert.equal(view.calls[0][1].single,0);
  assert.equal(view.calls[0][1].assumption,undefined);
  assert.deepEqual(view.operators.filter(x=>x[0]==='compare').map(x=>x[2]),[value('≥',6),value('<',10)]);
  for(const rule of [vocab(null),vocab(0)]){
    const generic=render(book,rule);
    assert(!generic.text.includes('מקומות'));
    assert(generic.text.includes('ערך שאינו קטן מ־6 וקטן מ־10'));
  }
}
const outside=render(bound(['not',inside(common)],true));
assert(outside.text.includes('אין בתיק לפחות 6 ופחות מ־10 מקומות'));
assert.deepEqual(outside.operators.find(x=>x[0]==='not')[2],['not',inside(common)]);
const separate=and(inside(and(common[1][1],common[1][2])),inside(and(common[1][1],common[2])));
const split=render(bound(separate,true));
assert.equal(split.calls.length,2);
assert.notDeepEqual(split.calls[0][1].identities,split.calls[1][1].identities);
assert(!matchesClause(split.tree,bound(inside(common),true).clauses[0]));
assert(!matchesClause(split.tree,bound(common).clauses[0]));
const perverse=render(bound(range(32,7)));
assert(perverse.text.includes('לפחות 32 ופחות מ־7'));
const promoted=render(bound(and(call('ok','f'),common,call('ok','f'))));
assert.deepEqual(promoted.calls.map(([n])=>n[1]),['ok','seats','ok']);
assert.deepEqual(promoted.operators.find(x=>x[0]==='witness')[2],common);
for(const mixed of [
  and(common,call('over','n')),and(call('over','n'),common),
  and(common,value('≤',24,'f')),['or',common[1],common[2]]
]){
  const plan=clausePlan(bound(mixed),vocab().lookup);
  assert(!boundedValue(plan.tree,1,{clause:true}));
  assert(!render(bound(mixed)).text.includes('מקומות'));
}
assert(!render(bound(range(1,2))).text.includes('מקומות'));
const unit={slot:2,text:'תקופה ב{1}',quantity:{unit:'ימים'}};
const unitView=render(bound(common),vocab(null,unit));
assert(unitView.text.includes('תקופה בתיק של לפחות 6 ופחות מ־10 ימים'));
assert.equal(unitView.calls[0][1].wording.unit,'ימים');
const cal=vocab(null,{slot:2,text:'מועד ב{1}'},['Number']);
const dates=render(bound(range(20240229,20240301)),cal);
assert(dates.text.includes('לא לפני 29 בפברואר 2024 ולפני 1 במרץ 2024'));
const mixed=render(bound(range(20230229,20230301)),cal);
assert(!mixed.text.includes('במרץ'));
assert(mixed.text.includes('20230229')&&mixed.text.includes('20230301'));
console.log('One count, independent counts, upper keys, exact date pairs and competing conditions passed.');
