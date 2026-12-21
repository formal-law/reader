import assert from 'node:assert/strict';
import {argumentOrder} from './plan.js';
import {lexicon, reading, sentence} from './hebrew.js';
import {matchesClause} from './layout.js';
import {paradigms, conjugate} from './verbs.js';

const keys=new Set(),features=[['past','m'],['past','f'],['past','mp'],
  ['present','m'],['present','f'],['future','m'],['future','f']];
for(const {root,stem,forms} of paradigms){
  assert(root&&stem&&!keys.has(forms[0]));
  keys.add(forms[0]);
  assert.equal(forms.length,features.length);
  features.forEach(([t,a],i)=>{
    assert.match(forms[i],/^[א-ת]+$/u);
    assert.equal(conjugate(forms[0],t,a),forms[i]);
  });
  assert.equal(conjugate(forms[0],'past','fp'),forms[2]);
  assert.equal(conjugate(forms[0],'future','mp'),null);
}
assert.equal(conjugate('הודיע','past','f'),'הודיעה');
assert.equal(conjugate('הודיע','present','f',true),'אינה מודיעה');
assert.equal(conjugate('חתם','future','f',true),'לא תחתום');
assert.equal(conjugate('שילם','past','m',true),'לא שילם');
assert.equal(conjugate('unknown','past','m'),null);
console.log(keys.size*features.length,'reviewed verb forms, polarity and absent forms passed.');

// A reusable sense is indexed by the ordered sorts. Bind repeated
// sorts by field names, even when the fields are reordered.
const fields=[['sender','Person'],['item','File'],['recipient','Person']];
const rule=(roles,body,witnesses=[])=>({roles,clauses:[{body,witnesses}]});
const call=(...args)=>['call','sent',args.map(a=>['role',a])];
const sender='sender', recipient='recipient', item='item';
const sense={lemma:'מסר',tense:'past',subject:sender,complements:[['את',item],['ל',recipient]]};
const names={Person:'אדם',File:'מסמך',Authority:'רשות',Council:'ועדה'};
const nouns={Person:'m',File:'m',Authority:'f',Council:{agreement:'f',afterPrefix:'וועדה'}};
function vocabulary(roles,verb=sense,lexemes=nouns) {
  const entry={name:'sent',roles};
  const signature=roles.map(([,s])=>s).join(',');
  return lexicon({inputs:[entry],relations:[]},{
    sorts:names,nouns:lexemes,frames:{[signature]:{words:{sent:{verb}}}}
  });
}
const strip=s=>s.replace(/<[^>]*>/g,'');
const render=(r,lex=vocabulary(fields),seen=[])=>reading(r,lex,(node,env,o)=>seen.push(o));
const heading=[['א','Person'],['ד','File'],['ב','Person']];
const sent=call('א','ד','ב');
const sentRule=rule(heading,sent);
const reversed=[fields[2],fields[1],fields[0]];
for(const [declaration,args,order] of [
  [fields,sent,[0,1,2]],[reversed,call('ב','ד','א'),[2,1,0]]
]){
  const seen=[];
  const text=render(rule(heading,args),vocabulary(declaration),seen);
  assert(strip(text).includes('אדם א׳ מסר את המסמך לאדם ב׳'));
  assert.deepEqual(Array.from(text.matchAll(/data-argument="(\d+)"/g),m=>Number(m[1])),order);
  assert.equal(seen[0].syntax.subject,order[0]);
  assert.deepEqual(order.map(i=>seen[0].mentions[i]),['אדם א׳','את המסמך','לאדם ב׳']);
}
assert(strip(render(sentRule,vocabulary(reversed))).includes('אדם ב׳ מסר את המסמך לאדם א׳'));
assert(strip(render(rule(heading,call('א','ד','א')))).includes('אדם א׳ מסר את המסמך לאדם א׳'));
const parsed=sentence(sentRule,vocabulary(fields));
assert(matchesClause(parsed,sentRule.clauses[0]));
const atom=parsed.parts.find(t=>t.kind==='call');
const mentions=atom.parts.filter(p=>p.kind==='role');
mentions[0].position=2;
assert(!matchesClause(parsed,sentRule.clauses[0]));
mentions[2].position=0;
assert(!matchesClause(parsed,sentRule.clauses[0]));
console.log('Named participants, reversed order, reflexive call and changed argument traces passed.');

const anon=fields.map(([,s])=>['',s]);
const byIndex={...sense,subject:1,complements:[['את',2],['ל',3]]};
const positional={...byIndex,columns:['','','']};
assert.deepEqual(argumentOrder(anon,[1,2,3],positional.columns),[0,1,2]);
assert(strip(render(sentRule,vocabulary(anon,positional))).includes('אדם א׳ מסר את המסמך לאדם ב׳'));
for(const invalid of [
  vocabulary(anon,sense),vocabulary(anon,byIndex),vocabulary(reversed,positional),
  vocabulary(fields,{...sense,subject:'other'}),
  vocabulary(fields,{...sense,complements:[['ל',recipient]]}),
  vocabulary(fields,{...sense,complements:[['ל',recipient],['ל',recipient]]}),
  vocabulary(fields,{...sense,complements:[['x',item],['ל',recipient]]}),
  vocabulary(fields,sense,{Person:'m'}),vocabulary(fields,{...sense,tense:'unknown'})
]){
  const text=strip(render(sentRule,invalid));
  assert(!text.includes('מסר'));
  assert(text.includes('״sent״ (אדם א׳, מסמך, אדם ב׳)'));
}
const meeting=[['c','Council'],['d','File']];
const accepted={lemma:'אישר',subject:1,tense:'past',complements:[['את',2]]};
const approval=call('c','d');
assert.equal(strip(render(rule(meeting,approval),vocabulary(meeting,accepted))),'אם הוועדה אישרה את המסמך');
assert.equal(strip(render(rule(meeting,['not',approval]),vocabulary(meeting,accepted))),'אם הוועדה לא אישרה את המסמך');
const refused={...accepted,tense:'present',lemma:'החזיק',complements:[['ב',2]]};
assert.equal(strip(render(rule(meeting,['not',approval]),vocabulary(meeting,refused))),'אם הוועדה אינה מחזיקה במסמך');
const hostile={...accepted,complements:['<img>', ['את',2]]};
assert(render(rule(meeting,approval),vocabulary(meeting,hostile)).includes('&lt;img&gt;'));
console.log('Positional conventions, explicit fallbacks, agreement and escaping passed.');

// One committee signs and approves the same document. Approval names
// the committee last. A different committee must be spoken again.
const decisions=lexicon({relations:[],inputs:[
  {name:'signed',roles:meeting},{name:'approved',roles:meeting.toReversed()}
]},{sorts:names,nouns,frames:{
  'Council,File':{words:{signed:{verb:{lemma:'חתם',tense:'past',subject:'c',complements:[['על','d']]}}}},
  'File,Council':{words:{approved:{verb:{...accepted,subject:'c',complements:[['את','d']]}}}}
}});
const signed=['call','signed',[['role','c'],['role','d']]];
const decision=(v='c')=>['call','approved',[['role','d'],['role',v]]];
const negative=q=>['not',q];
for(const op of ['and','or'])for(const first of [signed,negative(signed)])
  for(const second of [decision(),negative(decision())]){
    const r=rule(meeting,[op,first,second]),sites=[];
    const prefix=first[0]==='not'?'לא ':'',suffix=second[0]==='not'?'לא ':'';
    const content=reading(r,decisions,(_,env,origin)=>sites.push(origin)-1);
    assert.equal(strip(content),'לעניין ועדה ומסמך, אם הוועדה '+prefix+'חתמה על המסמך'+
      (op==='and'?' ו':' או ')+suffix+'אישרה את המסמך');
    assert.deepEqual(sites.map(s=>s.syntax.subject),[0,1]);
    assert.deepEqual(sites[1].describedBy,[null,{key:0,position:0}]);
    assert.deepEqual(sites[1].mentions,['את המסמך','']);
    assert.equal(sites[1].implicit,1);
    assert(matchesClause(sentence(r,decisions),r.clauses[0]));
  }
const other=rule([...meeting,['z','Council']],['and',signed,decision('z')]);
const alternatives=[];
const both=strip(render(other,decisions,alternatives));
assert(both.includes('ועדה c חתמה')&&both.includes('ועדה z אישרה'));
assert(!alternatives[1].describedBy);
const repeat=rule(heading,['and',sent,sent]);
assert.equal(strip(render(repeat)).split('אדם א׳ מסר').length,3);
console.log('Shared verb subjects, reversed fields, rival subjects and independent negations passed.');

// A witness can be carried across the two verbs. Two separately bound
// councils with the same spelling must each be introduced by their own
// quantifier. Both scopes and argument positions survive into the HTML.
const someCouncil=body=>['some','c','Council',body];
const joint=['and',signed,decision()];
const split=['and',someCouncil(signed),someCouncil(decision())];
for(const [body,witnesses,common,quantifiers] of [
  [joint,[meeting[0]],true,0],[someCouncil(joint),[],true,1],[split,[],false,2]
]){
  const r=rule([meeting[1]],body,witnesses),uses=[],sources=[];
  const text=reading(r,decisions,(_,env,origin)=>uses.push({env,origin})-1,piece=>{
    if(piece.kind==='some')sources.push(piece.source);
  });
  assert.equal(strip(text),'אם יש ועדה שחתמה על המסמך'+
    (common?' ואישרה':' וכן יש ועדה שאישרה')+' את המסמך');
  assert.deepEqual(sources,!quantifiers?[]:quantifiers===1?[body]:[body[1],body[2]]);
  assert.deepEqual(uses.map(s=>s.env),[[meeting[1],meeting[0]],[meeting[1],meeting[0]]]);
  assert.deepEqual(uses.map(s=>s.origin.identities),[[1,0],[0,common?1:2]]);
  assert.deepEqual(uses[1].origin.describedBy,common?[null,{key:0,position:0}]:undefined);
  const linked=sentence(r,decisions);
  assert(matchesClause(linked,r.clauses[0]));
  assert(!matchesClause(linked,{body:common?split:someCouncil(joint),witnesses}));
}
console.log('One council and two local choices keep distinct introductions and exact operator links.');

// A named institution is a real argument, even when the heading omits it.
// A literal embedded in the verb frame cannot acquire this provenance.
const agency=[['item','Item'],['sender','Person'],['recipient','Authority']];
const report={name:'notified',roles:agency};
const notify={lemma:'הודיע',subject:'sender',tense:'past',
  complements:[['ל','recipient'],['על','item']]};
const style={sorts:{...names,Item:'נכס'},nouns:{...nouns,Item:'m'},
  values:{Authority:{Police:{text:'משטרת ישראל',agreement:'f'},Court:{text:'בית המשפט',agreement:'m'}}},
  frames:{'Item,Person,Authority':{words:{notified:{verb:notify}}}}};
const lex=lexicon({inputs:[report],relations:[]},style);
const addressed=to=>rule([['i','Item'],['s','Person']],['call',report.name,[
  ['role','i'],['role','s'],['value',to]
]]);
const seen=[];
const text=render(addressed('Police'),lex,seen);
assert(strip(text).includes('האדם הודיע למשטרת ישראל על הנכס'));
assert.deepEqual(seen[0].mentions,['על הנכס','האדם','למשטרת ישראל']);
assert.deepEqual(seen[0].slots,[0,1,null]);
assert.deepEqual(seen[0].scopes,['head','head','constant']);
assert(!matchesClause(sentence(addressed('Police'),lex),addressed('Court').clauses[0]));
assert(strip(render(addressed('Court'),lex)).includes('לבית המשפט'));
const unknown=render(addressed('<Police>'),lex);
assert(!unknown.includes('<Police>')&&unknown.includes('&lt;Police&gt;'));
assert(!unknown.includes('הודיע'));
const wrongSort=lexicon({inputs:[report],relations:[]},{...style,values:{Item:style.values.Authority}});
assert(!render(addressed('Police'),wrongSort).includes('משטרת ישראל'));
console.log('Named institutions, changed recipients and unrecognized fixed values passed.');
