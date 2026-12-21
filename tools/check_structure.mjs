// Exercise a new book without packaging a site or providing evidence.
// Each trace records exact source objects, not just equal spellings.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {definition,lexicon} from '../register/hebrew.js';
import {printer} from '../register/structure.js';

const args=process.argv.slice(2);
const files=args.filter(x=>x!=='--strict');
if(args.includes('--help')){
  console.log('node tools/check_structure.mjs [--strict] [BOOK.structure.json[.gz] ...]\nReads one hereby.structure/1 document from stdin when no files are given.');
  process.exit(0);
}
const totals={documents:0,rules:0,projected:0,calls:0,explicit:0};
for(const file of files.length?files:['-']){
  const bytes=readFileSync(file==='-'?0:file);
  const doc=JSON.parse(bytes[0]===31&&bytes[1]===139?gunzipSync(bytes):bytes);
  assert.equal(doc.format,'hereby.structure/1',file);
  totals.documents++;
  const lex=lexicon(doc);
  for(const r of doc.relations){
    const where=(file==='-'?'stdin':file)+' '+r.name;
    const expected=[],actual=[];
    const trace=(location,body,env)=>printer({},(node,vars)=>
      expected.push({location,node,vars}))(body,env);
    if(r.coverage)trace('coverage',r.coverage,r.roles);
    r.clauses.forEach((clause,i)=>trace(i,clause.body,r.roles.concat(clause.witnesses)));
    const rendered=definition(r,lex,(node,vars,origin)=>{
      const location=origin.coverage?'coverage':origin.clause??0;
      const slots=node[2].map(([tag,x])=>tag==='value'?null:vars.findIndex(([y])=>x===y));
      assert(!slots.includes(-1),where);
      assert.deepEqual(origin.slots,slots,where);
      return actual.push({location,node,vars})-1;
    },undefined,{tables:true});
    totals.rules++;
    if(!rendered){
      assert.equal(actual.length,0,where);
      console.error('Explicit rendering required for '+where);
      totals.explicit++;
      continue;
    }
    assert.equal(!!rendered.coverage,!!r.coverage,where);
    assert.equal(rendered.groups?.items.length??1,r.clauses.length,where);
    assert.deepEqual(actual,expected,where);
    actual.forEach((site,i)=>assert.equal(site.node,expected[i].node,where));
    const html=[rendered.coverage,rendered.text,...(rendered.groups?.items??[]).flatMap(
      item=>typeof item==='string'?[item]:[...item.cells,item.condition])].join('');
    const links=Array.from(html.matchAll(/data-call="(\d+)"/g),m=>Number(m[1]));
    assert.deepEqual(links,expected.map((_,i)=>i),where);
    totals.projected++;
    totals.calls+=actual.length;
  }
}
console.log(JSON.stringify(totals));
if(args.includes('--strict')&&totals.explicit)process.exitCode=1;
