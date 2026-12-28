// A single heading governs all its alternatives. Only a local binding
// may acquire a new name from the particular branch under it.
import assert from 'node:assert/strict';
import {definition,lexicon,groundSentences,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';
import {roleDescription,participant} from './prose.js';

const ref=([name])=>['role',name], value=x=>['value',x];
const test=(...fields)=>['call','בדיקת_מסמכים',fields.map(ref)];
const clause=(body,...witnesses)=>({body,witnesses});
const strip=html=>html.replace(/<[^>]*>/gu,'');
const date=['יום','תאריך'], local=['א','תאריך'], item=['ב','מסמך'];
function read(roles,clauses,fields,dict={}){
  const rule={name:'מסקנה',roles,clauses};
  const lex=lexicon({inputs:[{name:'בדיקת_מסמכים',roles:fields}],relations:[rule]},
    {prose:true,calendar:['תאריך'],nouns:{תאריך:'m',מסמך:'m',רשות:'f'},...dict});
  const calls=[],logic=[];
  const display=definition(rule,lex,(_,__,origin)=>calls.push(origin),
    (piece,word,i)=>logic.push([piece.kind,word,i]));
  assert(display);
  const plans=clauses.length===1?[sentence(rule,lex)]:groundSentences(rule,lex).items;
  assert(plans.every((p,i)=>matchesClause(p,clauses[i])));
  if(display.groups)return {lead:strip(display.groups.lead),items:display.groups.items.map(strip),calls,logic};
  return {text:strip(display.text),calls};
}

const before=['compare','<',ref(local),ref(date)];
const options=read([item,date],[clause(['and',test(item,date),['compare','≥',ref(date),value('20250101')]]),clause(['and',test(item,local),before],local)],[item,date]);
assert.match(options.lead,/יום הייחוס/u);
assert.match(options.items[0],/יום הייחוס/u);
assert.match(options.items[1],/לפני יום הייחוס/u);
assert.match(options.items[1],/פעם אחת לפני יום הייחוס/u);
const crossing=read([item,date],[clause(['and',test(item,date),['and',test(item,local),before]],local)],[item,date]);
assert.match(crossing.text,/יום הייחוס.*תאריך א׳.*תאריך א׳ קודם ליום הייחוס/su);
const day=['יום','תאריך'],stamp=['ת','תאריך'];
const unnamed=read([item,stamp],[clause(['and',test(item,stamp),['and',test(item,day),
  ['compare','≤',ref(day),ref(stamp)]]],day)],[item,stamp]);
assert.doesNotMatch(unnamed.text,/תאריך יום/u);
assert.match(unnamed.text,/יום מסוים/u);
assert.deepEqual(options.calls.map(c=>c.identities),[[0,1],[0,2]]);
const sender=['שולח','רשות'], recipient=['נמען','רשות'];
const direction=read([sender,recipient],[clause(test(sender,recipient)),clause(test(recipient,sender))],[sender,recipient]);
assert.match(direction.lead,/השולח והנמען/u);
assert.deepEqual(direction.calls.map(c=>c.mentions),[['השולח','הנמען'],['הנמען','השולח']]);
const extra=['ג','שולח'];
const collision=read([sender,recipient],[clause(test(sender,recipient)),clause(['and',test(recipient,sender),['equal',ref(extra),value('רשום')]],extra)],[sender,recipient]);
assert.match(collision.lead,/רשות שולח/u);
// In a construct chain only the complement takes the article. A
// possible addressee must remain possible after a preposition as well.
const syntax=lexicon({inputs:[],relations:[]},{prose:true});
for(const [bare,definite,after] of [
  ['בעל_היתר','בעל ההיתר','לבעל ההיתר'],
  ['מוסר_ההודעה','מוסר ההודעה','למוסר ההודעה'],
  ['נמען_אפשרי','הנמען האפשרי','לנמען האפשרי']
]){
  const r=roleDescription('אדם',bare);
  assert.equal(r.definite,definite);
  assert.equal(participant(syntax,'אדם',definite).prep('ל'),after);
  assert.equal(roleDescription('טופס',bare),null);
}
const applicant=['מבקש','אדם'],other=['בן_זוג_או_הורה','אדם'];
const scoped=read([applicant,other],[clause(test(applicant,other))],[applicant,other]);
assert.match(scoped.text,/אדם \(בן זוג או הורה\)/u);

// A neutral field with no lexical agreement is still a complete test.
// The quoted alternative contains its own "or" and stays on two lines.
const type=['נ','סוג_מיוחד'];
const option=label=>clause(['and',['equal',ref(type),value(label)],['compare','≥',ref(date),value('20250401')]]);
const rows=read([type,date],[option('ראשי'),option('ישיר_או_עקיף')],[]);
assert.match(rows.items[0],/הערך של סוג מיוחד הוא ״ראשי״ וכן התאריך אינו מוקדם מ־1 באפריל 2025/u);
assert.match(rows.items[1],/מתקיימים כל אלה/u);
assert.deepEqual(rows.logic.filter(([kind])=>kind==='compare').map(x=>x[2]),[0,1]);
const pair=label=>['and',['equal',ref(type),value(label)],['compare','≥',ref(date),value('20250401')]];
const together=read([type,date],[clause(['or',pair('ראשי'),pair('משני')])],[]);
const separate=read([type,date],[clause(['or',pair('ראשי'),pair('ישיר_או_עקיף')])],[]);
assert.equal(together.text.match(/ וכן /gu).length,2);
assert.doesNotMatch(separate.text,/ וכן /u);

// The relative pronoun mentions the time once. Keep its field number
// even when the template originally spoke the arguments out of order.
const relative=(deny,settings,fields=[item,date])=>{
  const call=test(...fields);
  const body=['some',...date,deny?['not',call]:call];
  return read([item],[clause(body)],fields,settings);
};
const frame={pattern:'{2:definite} הוגש {1:at}',negativePattern:'{2:definite} לא הוגש {1:at}'};
const dict={frames:{'תאריך,מסמך':{words:{בדיקת_מסמכים:frame}}}};
const positive=relative(false,dict,[date,item]),negative=relative(true,dict,[date,item]);
assert.match(positive.text,/יש תאריך שבו המסמך הוגש$/u);
assert.match(negative.text,/יש תאריך שבו המסמך לא הוגש$/u);
assert.deepEqual(negative.calls[0].mentions,['שבו','המסמך']);
assert.equal(negative.calls[0].negative,true);
const opaque=relative(false);
assert.match(opaque.text,/יש תאריך שבו מתקיים התנאי ״בדיקת מסמכים״ לגבי המסמך$/u);
assert.deepEqual(opaque.calls[0].mentions,['המסמך','שבו']);
const property=relative(false,{frames:{'מסמך,תאריך':{words:{בדיקת_מסמכים:{pattern:'תאריך {1:definite} הוא {2:definite}'}}}}});
assert.match(property.text,/תאריך המסמך הוא התאריך/u);

// A day used only as an inclusive upper bound is the day of inquiry.
// A direct event date or a mixed alternative does not pass that test.
function opening(sign,mixed=false){
  const ended=['call','נמסר',[ref(item),ref(local)]];
  const until=['compare',sign,ref(local),ref(date)];
  const clauses=[clause(['and',ended,until],local)];
  if(mixed)clauses.push(clause(['call','נמסר',[ref(item),ref(date)]]));
  const roles=[item,date];
  const rule={name:'המסמך_נמסר',roles,clauses};
  const lex=lexicon({inputs:[{name:'נמסר',roles}],relations:[rule]},
    {prose:true,calendar:['תאריך'],nouns:{תאריך:'m',מסמך:'m'}});
  const {conclusion}=definition(rule,lex,()=>0,undefined,{conclusions:true});
  assert.deepEqual(conclusion.parts.filter(p=>p.position!==undefined).map(p=>p.sort).sort(),['מסמך','תאריך']);
  return conclusion.parts.map(p=>p.text??p).join('');
}
assert.equal(opening('≤'),'נכון ליום הייחוס, המסמך נמסר');
assert(!opening('≤',true).includes('נכון ל'));
assert(!opening('=').includes('נכון ל'));
