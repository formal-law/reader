// Given a Hereby collection, check a third reading of each edition. The
// structural printer and the Hebrew planner see only the actual rule tree.
// Neither can recover a call by looking at the controlled page.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readingIndex,wordLinks} from '../reading.mjs';
import {linkProjection,checkedLayout} from '../wording.mjs';
import {composeProvisions} from '../realization.mjs';
import {printer} from '../register/structure.js';
import {lexicon,definition} from '../register/hebrew.js';

const {kind,content}=JSON.parse(readFileSync(process.argv[2]??0));
assert.equal(kind,'collection');
const totals={editions:0,definitions:0,natural:0,explicit:0,calls:0,questions:0,controlled:0};
for (const book of content) for (const ed of book.editions) {
  const doc=ed.structure, index=readingIndex(doc);
  assert.deepEqual(index.unresolved,[]);
  const lex=lexicon(doc);
  const output=wordLinks(index);
  const seen=new Set();
  function occurrence(node,env,origin) {
    const call=index.at(node);
    assert.equal(call.op,'call');
    assert(!seen.has(call.id));
    seen.add(call.id);
    const phrase={node,origin};
    output.attach(phrase,call);
    for (const [i,arg] of call.args.entries()) {
      const actual=node[2][i];
      assert.equal(index.at(actual),arg);
      const binder=index.byId.get(arg.target);
      const position=binder?env.findIndex(([x])=>x===binder.name):null;
      if (binder) assert.deepEqual(env[position],[arg.name,arg.sort]);
      if (origin) {
        assert.equal(origin.slots[i],position);
        if (origin.scopes && binder) assert.equal(origin.scopes[i],binder.scope);
      }
      output.attach(phrase,arg);
    }
    if (origin) assert.equal(origin.purpose,call.purpose);
    if (call.peer) ++totals.questions;
    return ++totals.calls;
  }
  const raw=printer({},occurrence);
  for (const a of doc.assumptions) raw(a,[]);
  for (const rule of doc.relations) {
    ++totals.definitions;
    const rendered=definition(rule,lex,occurrence,undefined,{tables:true});
    if (rendered) ++totals.natural;
    else {
      ++totals.explicit;
      if (rule.coverage) raw(rule.coverage,rule.roles);
      for (const c of rule.clauses) raw(c.body,rule.roles.concat(c.witnesses));
    }
  }
  assert.equal(seen.size,index.calls.length);
  for (const [lang,styles] of Object.entries(ed.styles)) {
    for (const [style,changes] of Object.entries(styles.versions)) {
      const blocks=ed[lang].slice();
      for (const [i,j] of changes) blocks[i]=styles.blocks[j];
      const links=linkProjection(index,blocks,styles.mentions);
      const layout=composeProvisions(links,blocks,ed,lang,{
        shorten:style.split(',').includes('coordination'),prefix:lang==='he'?'אם':'if'
      });
      const visible=checkedLayout(links,layout);
      assert.equal(visible.restored.size,0);
      for (const call of index.calls) for (const site of [call,...call.args]) {
        assert.equal(output.words(site.id).length,1);
        assert(links.words(site.id).length);
        assert(links.words(site.id).every(p=>links.meaning(p).includes(site)));
        if (links.words(site.id).some(p=>p.kind!=='implicit')) assert(visible.words(site.id).length);
        assert(visible.words(site.id).every(p=>visible.meaning(p).includes(site)));
      }
      ++totals.controlled;
    }
  }
  ++totals.editions;
}
console.log(JSON.stringify(totals));
