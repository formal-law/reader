import {escape as esc, name, clausePlan, relativeSubject} from './structure.js';
import {occurrence,template,labelled,conclusion} from './atom.js';
import {declarations} from './declarations.js';
import {distinctIntroductions,subjectPlan} from './subjects.mjs';
import {vocabulary} from './vocabulary.js';
import {boundedValue,tablePlan,membership,description,eventDate,eventRange,dependencies,valueBinding,projectedPeriods,sharedFacts,factsBy} from './plan.js';
import {describe,describeValue} from './descriptions.js';
import {bounds,dateBound,dateRestriction,limits,literal,comparison} from './measurements.js';
import {inflect,classify,identityWords,fieldForm} from './inflection.js';
import {fieldNoun,quantityName} from './fields.js';
import {form, html, matchesClause, cue} from './layout.js';
import {participant,prose,eventWords,namedTest,roleDescription,roleNoun,timeNames,quantityNames,pluralNoun,valuePhrase,nominalFact,
  officeDefinition,nominalLabel} from './prose.js';

const spaced = s => s.replaceAll('_',' ').replace(/([א-ת])([0-9]{4})(?![0-9])/gu,'$1 $2');

// Reuse labels only in the edition that defines the symbols. A shortened
// name which collides with another symbol keeps its identifying prefix.
export function lexicon(doc,dict={},analyzeKeys) {
  const keys=analyzeKeys?.(doc);
  const types=declarations(doc);
  const symbols=vocabulary(doc,dict,{spell:spaced,types});
  const sort=s=>symbols.sortName(s);
  const fields=new Map();
  function field(s){
    if(!dict.prose)return;
    if(!fields.has(s))fields.set(s,fieldNoun(sort(s)));
    return fields.get(s);
  }
  const noun=(s,text,labelled)=>{
    const role=dict.prose&&labelled&&roleNoun(sort(s),text);
    if(role)return {text,labelled,agreement:role.agreement,afterPrefix:role.afterPrefix};
    const n=Object.hasOwn(dict.nouns??{},s)?dict.nouns[s]:field(s);
    if(!n)return null;
    return {text,labelled,agreement:typeof n==='string'?n:n.agreement,
      definite:labelled?undefined:n.definite,afterPrefix:labelled?undefined:n.afterPrefix};
  };
  // Proper names belong to a particular sort. A literal with no entry
  // retains its spelling and cannot license grammatical agreement.
  const proper=(s,value)=>{
    const named=sort=>Object.hasOwn(dict.values??{},sort)&&Object.hasOwn(dict.values[sort],value)?
      dict.values[sort][value]:null;
    const roster=types.domain(s);
    if(roster&&!roster.includes(value))return null;
    const carrier=types.carrier(s);
    if(carrier===null)return null;
    const entry=named(s)??(carrier!==s?named(carrier):null);
    return entry?{...entry,labelled:true}:null;
  };
  const digits=(sort,value)=>dict.groupDigits?.includes(sort)&&/^-?[1-9][0-9]{3,}$/.test(value)?
    value.replace(/\B(?=(?:[0-9]{3})+(?![0-9]))/g,','):value;
  const calendar=s=>dict.calendar?.includes(s)===true;
  const yearSpan=s=>calendar(s)&&dict.yearSpans?.includes(s)===true;
  const orderedDay=s=>dict.orderedDays?.includes(s)===true;
  const temporal=s=>calendar(s)||orderedDay(s)||dict.times?.includes(s)===true;
  const countNoun=s=>dict.countNouns?.includes(s)===true||!!(dict.prose&&types.sort(s)?.[0]==='unit'&&
    !temporal(s)&&(quantityName(sort(s))||field(s)));
  // An integer is a duration only in an explicitly registered unit.
  function duration(sort,value){
    const unit=dict.durations?.[sort];
    if(!unit)return null;
    if(value===undefined)return unit.variable;
    if(!/^([1-9]\d*|0)$/.test(value))return null;
    return value==='1'?unit.one:value==='2'?unit.two:value+' '+unit.many;
  }
  const single=(id,slot)=>keys?.forRelation(id).find(f=>f.value===slot);
  const unique=(id,slot)=>keys?.forRelation(id).find(f=>f.value===slot&&f.total);
  const determines=keys&&dependencies(symbols.lookup,single);
  return {...symbols,types,sort,noun,proper,digits,calendar,yearSpan,orderedDay,temporal,countNoun,duration,single,unique,
    determines,prose:dict.prose===true};
}

// Only negate a finite verb directly when its scope is unambiguous.
// Unknown fragments stay quoted, including names with internal alternatives.
const past=new Set(['חלפה','חלפו','נשלחה','הוגשה','הוגש','נשלח','נמסרה','נמסר',
  'נפטר','נפטרה','ניתנה','נקבעה','התקבלה','התקבל','שולמה','התייצב','התקיימה']);
const intro=op=>op==='or'?'מתקיים לפחות אחד מאלה':'מתקיימים כל אלה';
function join(parts,conjunction){
  if(parts.length<2)return parts.join('');
  return parts.slice(0,-1).join(', ')+' <strong>'+conjunction+'</strong>'+parts.at(-1);
}
function list(items) {
  return ['<ol class="conditions">',...items.flatMap(item=>['<li>',item,'</li>']),'</ol>'];
}

function sequence(items,conjunction,separator=', ') {
  return items.flatMap((item,i)=>i?[i===items.length-1?conjunction:separator,item]:[item]);
}

function groupList(kind, lead, items) {
  return form(kind,[cue(lead),':',...list(items)]);
}

function checkedSentence(r,lex,conclusions=false) {
  const body=sentence(r,lex,false,conclusions);
  return body&&matchesClause(body,r.clauses[0])?body:null;
}
export function reading(r,lex,register,annotate) {
  const body=checkedSentence(r,lex);
  return body?html(body,register,annotate):null;
}

function reference(type,v,labelled){
  return labelled?type+' '+v.replaceAll('_',' ')+(/^[א-ת]$/.test(v)?'׳':''):type;
}
// A status test can be unary or dated. Follow the binding slot even
// under negation and inside a quantifier. A relationship with a second
// party or an object can still need the title to identify the parties.
function testsTitle(node,lex,slot,title){
  if(node.call&&node.args[0]?.slot===slot&&
      (node.args.length===1||node.args.length===2&&lex.temporal(node.args[1].sort))){
    const term=lex.term(node.call[1]);
    return term===title.title||term===title.definite;
  }
  return node.parts?.some(part=>testsTitle(part,lex,slot,title))||
    node.body&&testsTitle(node.body,lex,slot,title);
}

// A descriptive variable can name a role, but must not silently
// supply the very classification being defined ("the director is a
// director") or stand in for the sort of another participant.
function roleReference(r,lex,{variable,sort,slot},types,labelled,tree){
  const type=lex.sort(sort);
  if(labelled&&variable.replaceAll('_',' ')===type){
    const noun=lex.noun(sort,type,false);
    if(['m','f'].includes(noun?.agreement))return type+(noun.agreement==='f'?' זו':' זה');
  }
  const title=roleDescription(type,variable);
  // With one person in scope say "the person is an inspector".
  // Keep distinct names when another person needs a label.
  if(title&&!labelled&&['אדם','איש'].includes(type)&&testsTitle(tree,lex,slot,title))return;
  if(title&&![title.title,title.definite].some(t=>lex.term(r.name)===t||types.has(t)))
    return title.definite;
  // A short Hebrew variable may be a role, an adjective or just an
  // abbreviation. Mark it as a label on the same person. In particular
  // it need not assert the qualification being tested.
  if(labelled&&['אדם','איש'].includes(type)&&/^[א-ת]{2,}$/u.test(variable))
    return type+' ('+variable+')';
  // In a compound label, "or" and other connectors belong to the
  // name. They must not read as an alternative in the enclosing rule.
  if(labelled&&variable.includes('_')){
    const label=variable.replaceAll('_',' ');
    if(label.startsWith(type+' ')&&simple([label])&&!types.has(label))return label;
    if(participant(lex,sort,type).actor)return type+' ('+label+')';
  }
}
// The list after "regarding" names the heading fields, including those
// not repeated in an individual condition. Never give these positions to
// a local witness.
function fieldName(text,i){
  return '<span data-heading-field="'+i+'">'+name(text)+'</span>';
}

const wordingText=parts=>parts.map(p=>typeof p==='string'?p:p.text??p.parts.join('')).join(' ');

// A final modifier or an internal connective could take the "if" of
// the outer sentence. Keep such claims separate.
function simple(parts){
  // A single word in a person label cannot introduce a clause.
  const text=wordingText(parts).replace(/(אדם|איש) \([א-ת]{2,}\)/gu,'$1');
  return !/[,:;()]/u.test(text)&&!/(^|\s)(או|וגם|וכן|אם|אלא|למעט|ובלבד)(\s|$)/u.test(text);
}

// Keep near-duplicates on separate lines so a single extra qualifier
// is easy to spot. This affects layout alone, never the choice of words.
function distinctShortLabels([a,b]){
  if(a.length+b.length>60)return false;
  const left=a.split(' '),right=b.split(' ');
  return left.some(w=>!right.includes(w))&&right.some(w=>!left.includes(w));
}

// A delivery may already have happened by the day on which its
// consequences are tested. Do not say it happened on that day. Require
// every ground to use the time field solely as the inclusive upper
// bound of a local time of the same sort.
function atCutoff(declaration,fields,words){
  const i=words?.timeAdverb;
  if(i===undefined||declaration?.coverage||!declaration?.clauses?.length||
     fields[i]?.constant||words.parts.at(-1)?.position!==i||words.parts.at(-2)!==' ')return words;
  const [variable,sort]=declaration.roles[i];
  const mentions=t=>Array.isArray(t)&&(t[0]==='role'?t[1]===variable:t.some(mentions));
  function soleBound({body,witnesses}){
    let bound=false;
    function visit(t){
      if(t[0]==='and')return visit(t[1])&&visit(t[2]);
      if(!mentions(t))return true;
      if(t[0]!=='compare'||!['≤','≥'].includes(t[1]))return false;
      const [a,b]=t[1]==='≤'?[t[2],t[3]]:[t[3],t[2]];
      if(b[0]!=='role'||b[1]!==variable||a[0]!=='role'||
         !witnesses.some(([v,s])=>v===a[1]&&s===sort))return false;
      bound=true;
      return true;
    }
    return visit(body)&&bound;
  }
  if(!declaration.clauses.every(soleBound))return words;
  const f=fields[i];
  const text='נכון ל'+(f.typed?(f.g==='f'?'אותה ':'אותו ')+f.type:f.definite);
  return {...words,parts:[{position:i,text},', ',...words.parts.slice(0,-2)],timeAdverb:undefined};
}

// A label ending in עד may mean a witness, an inclusive deadline, a
// strict boundary or a whole interval. Use the event in the definition
// only when the complete body proves this particular reading. This
// remains a single link to the helper, with the original argument slots.
function byCutoff(lex,declaration,term,args,deny){
  if(!term.endsWith(' עד')||!args.at(-1)?.time||args.length<2||args.length>3||
     args.some(p=>p.constant||!p.known||p.numeric)||
     args.slice(0,-1).some(p=>p.time)||args.filter(p=>p.actor).length>1||
     new Set(args.map(p=>p.type)).size!==args.length)return;
  // An obligation or permission can depend on a past event without
  // itself asserting the event. Keep any declared effect visible.
  if(lex.types.category(declaration?.name)!==undefined)return;
  const result=factsBy(declaration,lex.lookup);
  if(!result||deny&&result.excluded)return;
  const {fact,excluded}=result;
  if([fact,excluded].some(id=>id&&(lex.word(id)||/[״()]/u.test(lex.term(id))||
     ![undefined,'Event','State'].includes(lex.types.category(id)))))return;
  const at=args.length-1,time=args[at];
  const date=time.typed?(time.g==='f'?'אותה ':'אותו ')+time.type:time.definite;
  const lead=['עד ',{position:at,text:date},' (כולל) '];
  const event=lex.term(fact);
  if(!excluded&&lex.types.category(fact)!=='State'){
    // Only a complete event can take this time phrase. A state may
    // hold at some point but cease before the cutoff. Compound labels
    // can also name their own actor.
    const verb=eventWords(event,args,at,deny);
    if(verb?.implicit===at)return {parts:[...lead,...verb.parts.slice(0,-1)],separator:'',kind:'grammar'};
  }
  const parts=[...lead,deny?'לא התקיים':'התקיים',' לגבי '];
  for(let i=0;i<at;i++){
    if(i)parts.push(' ו');
    parts.push({position:i,text:args[i].definite});
  }
  parts.push(' התנאי ״'+event+'״');
  if(excluded)parts.push(' ולא התקיים התנאי ״'+lex.term(excluded)+'״');
  return {parts,separator:'',kind:'identifier'};
}

// Use the same positive frame on either side of a definition. In the
// conclusion all participants must be introduced, never inherited from
// a neighbouring clause, a local witness or a particular record.
function introduce(r,lex,refs){
  const entry=lex.word(r.name);
  if(entry?.statement||!r.roles.length||
     JSON.stringify(lex.lookup(r.name)?.roles)!==JSON.stringify(r.roles))return null;
  const nouns=r.roles.map(([,sort],i)=>lex.noun(sort,refs[i],refs[i]!==lex.sort(sort)));
  function apply(words,kind){
    return words&&simple(words.parts)?conclusion(r,words,lex.wording(r.name,kind)):null;
  }
  if(entry?.verb)return apply(inflect(entry.verb,r.roles,nouns,false),'verb');
  if(entry?.pattern)return apply(template(entry.pattern,refs,(i,request)=>fieldForm(nouns[i],request,true)),'pattern');
  if(entry?.classNoun||entry?.adjective)return nouns.length===1?apply(classify(entry,nouns[0],false),'class'):null;
  if(lex.prose&&!entry){
    const fields=r.roles.map(([,sort],i)=>participant(lex,sort,refs[i]));
    const words=prose(lex.term(r.name),fields);
    return words&&simple(words.parts)?conclusion(r,atCutoff(r,fields,words),lex.wording(r.name,'grammar')):null;
  }
  return null;
}

// A lexical name describes a constant of one sort. Keep its original
// spelling accessible even for an enumeration or an omitted subject.
function member(lex,sort,value,{quote=false,label}={}){
  const proper=lex.proper(sort,value);
  const raw=value.replaceAll('_',' ');
  const text=proper?.text??label??(quote?'״'+raw+'״':raw);
  const title='<bdi class="constant" title="'+esc(value)+'">'+esc(text)+'</bdi>';
  const item={sort,value};
  if(proper)item.wording={text,source:proper.source??'vocabulary'};
  return {term:form('value',[title],{value}),item};
}

// The caller retains the label and position of each ground. No partial
// clauses are registered if one branch requires the explicit printer.
export function groundSentences(r,lex,{tables=false,conclusions=false,guarded=false}={}) {
  if(r.coverage||r.clauses.length<2)return null;
  const types=r.roles.map(([,s])=>lex.sort(s));
  const values=r.clauses.map(c=>{
    const [tag,left,right]=c.body;
    if(tag!=='equal'||r.roles.length!==1||c.witnesses.length)return null;
    const [role,value]=left[0]==='role'?[left,right]:[right,left];
    return role[0]==='role'&&role[1]===r.roles[0][0]&&value[0]==='value'?value[1]:null;
  });
  if(values.every(v=>v!==null))return {
    lead:'כל '+name(types[0])+' ברשימה שלהלן',
    items:values.map((v,i)=>{
      const [variable,sort]=r.roles[0];
      const role=form('role',[],{value:variable,slot:0});
      const {term,item}=member(lex,r.roles[0][1],v);
      const args=r.clauses[i].body[1][0]==='role'?[role,term]:[term,role];
      return form('clause',[form('equal',args,{cell:true,member:item,source:r.clauses[i].body})],{
        bindings:[{variable,sort,slot:0,scope:'head'}]
      });
    })
  };
  // Keep the heading's references stable even if only one alternative
  // introduces a local of the same sort.
  const plans=r.clauses.map(c=>clausePlan({...r,clauses:[c]},lex.lookup,lex.types.comparable));
  if(plans.some(p=>!p))return null;
  const labelled=new Set(types.filter(t=>types.indexOf(t)!==types.lastIndexOf(t)));
  for(const p of plans)for(const b of p.bindings.slice(r.roles.length)){
    const type=lex.sort(b.sort);
    if(types.includes(type))labelled.add(type);
  }
  const table=tables&&tablePlan(plans);
  const labels=r.roles.map(([v],i)=>reference(types[i],v,labelled.has(types[i])));
  // A date can be the only date in one alternative and the reference
  // date for a local event in another. Choose its name once for the
  // whole definition. Keep the local bindings private to each plan.
  let group;
  if(lex.prose&&!table&&!guarded&&labelled.size){
    const heads=plans[0].bindings.slice(0,types.length);
    const slots=heads.concat(plans.flatMap(p=>p.bindings.slice(types.length)))
      .map(({variable,sort,scope},slot)=>({variable,sort,scope,slot}));
    const all=slots.map(b=>lex.sort(b.sort)),occupied=new Set(all);
    const dates=timeNames(all,slots);
    for(const [i,b] of heads.entries()){
      if(!labelled.has(types[i]))continue;
      labels[i]=dates.refs.get(i)??roleReference(r,lex,b,occupied,true)??labels[i];
    }
    group={labels,occupied};
  }
  // After a change of scope, name the original topic on parallel
  // lists of bare conditions. Keep the lists short if the preceding
  // ground already ends by naming the heading fields in order.
  function endsWithHeading(tree){
    if(tree.op==='and')return endsWithHeading(tree.parts.at(-1));
    if(tree.op==='or')return tree.parts.every(endsWithHeading);
    if(!tree.call)return false;
    const slots=tree.slots.filter(slot=>slot!==null);
    return slots.length===labels.length&&slots.every((slot,i)=>slot===i);
  }
  let resume=false;
  const branches=plans.map(p=>{
    if(p.frame!=='shared')resume=labels.length>1&&!table&&!guarded&&!endsWithHeading(p.tree);
    return realize(r,lex,p,{conditionOnly:true,labelledTypes:labelled,group,table,resume});
  });
  if(branches.some(branch=>!branch))return null;
  if(table){
    const headings=table.columns.map(c=>labels[c.slot]+(c.test==='='?'':' ('+limits[c.test]+')'));
    return {lead:'די בהתאמה לשורה אחת בטבלה',headings,items:branches};
  }
  const subject=conclusions&&introduce(r,lex,labels);
  if(subject)return {conclusion:subject,lead:'אם מתקיימת לפחות אחת מהחלופות שלהלן',items:branches};
  const scope=!labels.length||labels.length===1&&labels[0]==='מקרה'?'':'לעניין '+join(labels.map(fieldName),'ו')+', ';
  return {lead:scope+'די באחת מהחלופות שלהלן',items:branches};
}

function checkedGroups(r,lex,options) {
  const groups=groundSentences(r,lex,options);
  return groups&&groups.items.every((item,i)=>matchesClause(item,r.clauses[i]))?groups:null;
}

export function alternatives(r,lex,register,annotate,options) {
  const groups=checkedGroups(r,lex,options);
  return groups?renderGroups(groups,register,annotate):null;
}

function renderGroups(groups,register,annotate){
  return {
    lead:groups.lead,headings:groups.headings,
    items:groups.items.map((branch,i)=>{
      const render=x=>html(x,(node,env,origin)=>
        register(node,env,{...origin,clause:i}),(piece,text)=>annotate?.(piece,text,i));
      if(!groups.headings)return render(branch);
      const terms=branch.parts[0].parts;
      const n=groups.headings.length;
      return {cells:terms.slice(0,n).map(render),condition:terms[n]?render(terms[n]):null};
    })
  };
}

// In a reading view the uninflected name stands above the definition as
// its own title. Give the top-level test a lead of its own. Only the outer
// condition can supply that lead. A witness, proviso or negation between
// the title and a list must keep its scope.
function underTitle(clause){
  const [opening,body,...rest]=clause.parts;
  if(clause.complete||!body||typeof opening!=='string')return clause;
  const group=body?.parts?.[0]?.indicator;
  if(!rest.length&&opening.endsWith('אם ')&&['and','or'].includes(body?.kind)&&group===intro(body.kind)){
    const lead=body.kind==='and'?'התנאים המצטברים':'די באחד מאלה';
    // The heading fields belong to this whole list, including any
    // field absent from one of its items. Move the intact field markup.
    const ending=', אם ';
    if(body.kind==='and'&&opening.startsWith('לעניין ')&&opening.endsWith(ending))
      return {...clause,parts:[{...body,parts:[cue(lead),' ',opening.slice(0,-ending.length),...body.parts.slice(1)]}]};
    return {...clause,parts:[opening.slice(0,-3),{...body,parts:[cue(lead),...body.parts.slice(1)]}]};
  }
  const lead=opening.replace(/^(לעניין .*?, )?אם /u,'$1הכלל חל אם ');
  return {...clause,parts:[lead,body,...rest]};
}

// Coverage governs the use of the whole definition. When it fails the
// provider answers for that particular tuple. Conjoining it to the body
// would silently replace the provider's answer with a negative.
export function definition(r,lex,register,annotate,options){
  let coverage=null;
  const head=r.coverage?{...r,coverage:null}:r;
  if(r.coverage){
    if(r.coverage[0]!=='call')return null;
    const guard={body:r.coverage,witnesses:[]};
    const local={...head,clauses:[guard]};
    const plan=clausePlan(local,lex.lookup,lex.types.comparable);
    if(!plan)return null;
    coverage=realize(local,lex,{...plan,frame:'explicit'},{conditionOnly:true});
    if(!coverage||!matchesClause(coverage,guard))return null;
  }
  const conclusions=!!options?.conclusions&&!r.coverage;
  const groups=checkedGroups(head,lex,{...options,conclusions,guarded:!!coverage});
  let clause=groups?null:checkedSentence(head,lex,conclusions);
  if(options?.topics&&clause&&!r.coverage&&!clause.conclusion&&!lex.statement(r.name)){
    clause=underTitle(clause);
    if(!matchesClause(clause,r.clauses[0]))return null;
  }
  if(!groups&&!clause)return null;
  return {
    conclusion:groups?.conclusion??clause?.conclusion,
    // A grammatical subject and its predicate form one sentence, even
    // when the predicate starts with a linked value or an inspected test.
    continuesHeading:!!(clause&&!coverage&&(clause.conclusion||
      lex.statement(r.name)&&typeof clause.parts[0]==='string'&&clause.parts[0].startsWith('אם '))),
    coverage:coverage&&html(coverage,(n,env,o)=>register(n,env,{...o,coverage:true})),
    groups:groups&&renderGroups(groups,register,annotate),
    text:clause&&html(clause,register,annotate)
  };
}

export function sentence(r,lex,conditionOnly=false,conclusions=false) {
  const plan=clausePlan(r,lex.lookup,lex.types.comparable);
  return plan&&realize(r,lex,plan,{conditionOnly,conclusions});
}

function realize(r,lex,plan,{conditionOnly=false,labelledTypes=new Set(),group,table=null,conclusions=false,resume=false}){
  const {tree,env,clause,bindings}=plan;
  const shared=plan.frame==='shared', bound=plan.frame==='explicit';
  const types=bindings.map(b=>lex.sort(b.sort));
  // Disjoint existential scopes can reuse a spelling. Only simultaneous
  // choices need labels. Reuse never supplies a shared binding.
  const separate=new Set();
  for(const b of bindings)for(const i of b.outer??bindings.slice(0,b.slot).map(t=>t.slot)){
    if(types[i]===types[b.slot]){separate.add(i);separate.add(b.slot)}
  }
  // A single-ground rule may name its own fields more precisely than
  // their sorts. Locals and repeated sorts retain their binding labels.
  const fields=!conditionOnly&&lex.word(r.name)?.fields;
  const times=lex.prose&&(!conditionOnly||group)&&timeNames(types,bindings,clause.body);
  const occupied=group?.occupied??new Set(types);
  const counts=lex.prose&&!conditionOnly?quantityNames(plan,lex):null;
  // Retain the bare title only when it actually names this binding.
  // An initial ה on an arbitrary field name need not be an article.
  const titles=new Map();
  const introduction=slot=>name(times?.introductions?.get(slot)??titles.get(slot)?.title??refs[slot]);
  function relativeLink(slot){
    if(!lex.prose)return ' כך ש';
    const type=types[slot];
    if(lex.temporal(bindings[slot].sort))return type==='עת'?' שבה ':' שבו ';
    const role=titles.get(slot);
    if(role)return role.agreement==='f'?' שלגביה ':' שלגביו ';
    if(type==='אדם'||type==='גורם'||type==='צד')return ' שלגביו ';
    if(type==='חברה'||type==='רשות'||type==='ועדה')return ' שלגביה ';
    return ' כך ש';
  }
  const refs=bindings.map(({variable:v},i)=>{
    if(group&&i<r.roles.length)return group.labels[i];
    const labelled=labelledTypes.has(types[i])||separate.has(i);
    const local=fields&&!labelled&&i<r.roles.length&&Object.hasOwn(fields,v)&&fields[v];
    const chosen=local||times?.refs?.get(i)||counts?.get(i);
    if(chosen)return chosen;
    const text=lex.prose&&(!conditionOnly||group&&labelled)&&roleReference(r,lex,bindings[i],occupied,labelled,tree);
    if(text){
      const title=roleNoun(types[i],text);
      if(title)titles.set(i,title);
      return text;
    }
    return reference(types[i],v,labelled);
  });
  // Two disjoint scopes can bind the same spelling independently.
  if(new Set(refs.slice(0,env.length)).size!==env.length||
     bindings.some(b=>b.outer?.some(i=>refs[i]===refs[b.slot])))return null;
  const forms=lex.frame(r);
  const word=x=>x.call&&lex.word(x.call[1]);
  const phrase=x=>x.call&&word(x)?.[x.op==='not'?'negative':'positive'];
  function role(slot,text='') {
    return form('role',[text],{value:bindings[slot].variable,slot});
  }
  function mark(x,words,construction){
    const atom=occurrence(x,words,plan,refs);
    if(words.timeAdverb!==undefined)atom.timeAdverb=words.timeAdverb;
    const wording=lex.wording(x.call[1],construction);
    const embedded=word(x)?.embedded;
    if(embedded){
      // Only literal wording can carry these notes. A value filling a
      // template field must never be mistaken for a fixed phrase.
      const literals=typeof words==='string'?[words]:words.parts.filter(t=>typeof t==='string');
      const fixed=embedded.filter(text=>literals.some(t=>t.includes(text)));
      if(fixed.length)wording.fixed=fixed;
    }
    atom.origin.wording=wording;
    return atom;
  }
  const argument=q=>q.op==='role'?refs[q.slot]:
    lex.proper(q.sort,q.value)?.text??(lex.prose?lex.duration(q.sort,q.value):null)??'״'+q.value.replaceAll('_',' ')+'״';
  const names=x=>x.args.map(argument);
  const explicit=x=>labelled('״'+lex.term(x.call[1])+'״',names(x));
  const nounFor=q=>q.op==='value'?lex.proper(q.sort,q.value):
    lex.noun(q.sort,refs[q.slot],refs[q.slot]!==types[q.slot]);
  function spoken(x,allowNames,standalone){
    if(!lex.prose||!x.call||!x.args.length)return null;
    const args=x.args.map(q=>participant(lex,q.sort,argument(q),q.op==='value'));
    const term=lex.term(x.call[1]);
    const declaration=lex.lookup(x.call[1]);
    const words=!word(x)&&(prose(term,args,x.op==='not',declaration)||
      byCutoff(lex,declaration,term,args,x.op==='not'))||
      allowNames&&namedTest(term,args,x.op==='not',standalone,declaration?.roles);
    return words?premise(x,atCutoff(declaration,args,words),'','',words.kind):null;
  }
  // An ordered subset has no repeated sorts or constants. Name the
  // actual participants without assigning a grammatical agent to any
  // of them. The words belong to the call even without a lexical entry.
  function about(x){
    const lead=x===tree||x.op==='not'?'מתקיים התנאי ':'';
    const parts=[lead+'״'+lex.term(x.call[1])+'״ לגבי '];
    for(const [i,q] of x.args.entries()){
      if(i)parts.push(i===x.args.length-1?' ו':', ');
      const text=identityWords(nounFor(q))?.subject??argument(q);
      parts.push({position:i,text});
    }
    return premise(x,{parts,separator:''},cue('לא '));
  }
  function classification(x,options){
    const entry=x.call&&x.args.length===1&&word(x);
    if(!entry?.classNoun&&!entry?.adjective)return null;
    const words=classify(entry,nounFor(x.args[0]),x.op==='not',options);
    return words&&simple(words.parts)?mark(x,words,'class'):null;
  }
  const signed=(x,atom)=>x.op==='not'?form('not',[atom]):atom;
  // Keep a single subject visible in a short series of classifications
  // or verbs. The lexicon can put that subject in different fields.
  function coordinated(x){
    if(x.parts.length>3||x.parts.some(t=>!t.call))return null;
    const verbs=!!word(x.parts[0])?.verb;
    const joiner=x.op==='and'?' ו':' או ';
    const pieces=[];
    let subject,width=0;
    for(const [i,t] of x.parts.entries()){
      const previous=x.parts[i-1];
      const repeat=!!(!verbs&&i&&t.op==='call'&&previous.op==='call'&&word(previous)?.classNoun);
      const atom=verbs?verb(t,{implicit:i>0}):classification(t,{implicit:i>0,repeat});
      if(!atom||!simple(atom.parts))return null;
      const position=atom.origin.syntax.subject;
      const slot=t.slots[position];
      if(slot==null||i>0&&slot!==subject)return null;
      // An intervening participant of the same type can compete for
      // the missing subject. State both calls in full in that case.
      if(t.args.some((q,j)=>j!==position&&lex.types.comparable(q.sort,t.args[position].sort)))return null;
      subject=slot;
      width+=wordingText(atom.parts).length;
      if(width>110)return null;
      if(i===0)atom.origin.introduces=position;
      else pieces.push(cue(joiner));
      pieces.push(signed(t,atom));
    }
    return form(x.op,pieces,{sharedSubject:subject});
  }
  function verb(x,options){
    const entry=x.call&&word(x)?.verb;
    if(!entry)return null;
    const nouns=x.args.map(nounFor);
    const words=inflect(entry,lex.lookup(x.call[1]).roles,nouns,x.op==='not',options);
    return words&&mark(x,words,'verb');
  }
  function finite(x){
    const atom=verb(x)??classification(x);
    return atom&&signed(x,atom);
  }
  function premise(x,text,before='',after='',construction) {
    const atom=mark(x,text,construction);
    return x.op==='not'?form('not',[before,atom,after]):atom;
  }
  function fill(x,pattern){
    return template(pattern,names(x),(i,request)=>{
      const q=x.args[i];
      if(request==='office'&&q.op==='value')return 'בתפקיד '+argument(q);
      if(request==='duration'){
        if(q.op==='value')return lex.duration(q.sort,q.value);
        // Keep the variable name if this is one of several durations.
        return refs[q.slot]===types[q.slot]?lex.duration(q.sort):null;
      }
      return fieldForm(nounFor(q),request);
    });
  }
  // A time argument may be expressed by the surrounding interval. Use the
  // selected vocabulary first, then try a timed verb in the shared grammar.
  function during(x,slot,denied=false,{range=false,modifier=false}={}){
    if((x.op!=='call'&&!(modifier&&x.op==='not'))||x.slots.includes(null)||
       x.slots.filter(i=>i===slot).length!==1)return null;
    if(lex.prose&&!word(x)){
      const args=x.args.map(q=>participant(lex,q.sort,argument(q)));
      const event=eventWords(lex.term(x.call[1]),args,x.slots.indexOf(slot),denied,range);
      return event&&simple(event.parts)?mark(x,event,modifier?'relative':'event'):null;
    }
    const entry=word(x);
    if(!entry||!modifier&&!entry.event)return null;
    const pattern=entry[denied?'negativePattern':'pattern'];
    if(!pattern||pattern.requests.at(-1)!=='at'||pattern.literals.at(-1)!==''||
       !pattern.literals.at(-2).endsWith(' '))return null;
    const implicit=pattern.order.at(-1);
    if(x.slots[implicit]!==slot)return null;
    const words=fill(x,pattern);
    if(!words||!simple(words.parts))return null;
    words.implicit=implicit;
    words.parts.at(-2).text='';
    words.parts[words.parts.length-3]=words.parts.at(-3).trimEnd();
    return mark(x,words,modifier?'relative':'event');
  }

  // A choice of a starting event, a cutoff and the absence of an event
  // in the closed interval. Follow the same two endpoints through all
  // three comparisons. A strict bound or a different witness cannot take
  // the words for an inclusive interval.
  function interval(){
    if(tree.op!=='and'||tree.parts.length!==3||clause.witnesses.length!==1)return;
    const [start,cut,absence]=tree.parts;
    const inner=absence.op==='not'&&absence.body;
    if(inner?.op!=='some'||inner.body.op!=='and'||inner.body.parts.length!==3)return;
    const [event,lower,upper]=inner.body.parts;
    const from=r.roles.length,at=inner.binding.slot,to=cut.right?.slot;
    const sort=bindings[from].sort;
    if(!lex.temporal(sort)||bindings[at].sort!==sort||bindings[to]?.sort!==sort||
       bindings[to].scope!=='head'||r.roles.filter(([,s])=>lex.temporal(s)).length!==1)return;
    const test=(t,op,l,r)=>t.op==='compare'&&t.test===op&&t.left.op==='role'&&
      t.left.slot===l&&t.right.op==='role'&&t.right.slot===r;
    if(!test(cut,'≤',from,to)||!test(lower,'≥',at,from)||!test(upper,'≤',at,to))return;
    const choices=(start.op==='or'?start.parts:[start]).map(t=>during(t,from));
    const missing=during(event,at,true);
    if(!missing||choices.includes(null))return;
    if(event.slots.includes(from))return;
    const labels=refs.slice(0,from);
    labels[to]='מועד הבדיקה';
    const heading=introduce(r,lex,labels);
    if(!heading)return;
    const first=choices.length===1?choices[0]:form('or',sequence(choices,cue(' או '),cue(' או ')));
    const boundary=(t,subject,operator,end)=>form('compare',[
      role(t.left.slot,subject),cue(operator),role(t.right.slot,end)
    ],{value:t.test,source:t.source});
    const excluded=form('some',[form('and',[missing,' ',
      boundary(lower,'','מ','אותו מועד'),' ',boundary(upper,'','ועד ',name(labels[to])),
      ' (כולל שני המועדים)'])],{slot:at,value:[inner.binding.variable,sort],source:inner.source});
    const body=form('and',[first,', ',cue('ובלבד ש'),
      boundary(cut,'מועד זה',' אינו מאוחר מ',name(labels[to])),' ',cue('וש'),form('not',[excluded])]);
    return form('clause',['אם ',form('witness',[cue('יש מועד שבו'),' ',body],{slot:from})],
      {bindings,witnessSlot:from,conclusion:heading});
  }

  // In “if …, the term is N years”, N is still the exact last equality
  // of the clause. Only an explicitly named output can supply its unit.
  function measuredResult(){
    const output=lex.word(r.name)?.result;
    if(!output||tree.op!=='and'||tree.parts.length!==2||clause.witnesses.length||
       bindings.some(b=>b.scope!=='head'||!b.uses.length))return;
    const [when,equality]=tree.parts;
    if(equality.op!=='compare'||equality.test!=='='||equality.left.op!=='role'||
       equality.right.op!=='value')return;
    const slot=equality.left.slot;
    if(bindings[slot].variable!==output.field||bindings[slot].uses.length!==1)return;
    const duration=lex.duration(output.unit,equality.right.value);
    if(!duration)return;
    const terms=(when.op==='or'?when.parts:[when]).map(t=>t.op==='call'&&point(t));
    if(terms.some(t=>!t?.realized||t.origin.wording.kind!=='pattern'))return;
    const test=terms.length===1?terms[0]:form('or',sequence(terms,cue(' או '),cue(' או ')));
    const result=form('compare',[role(slot,name(output.subject)),cue(output.feminine?' היא ':' הוא '),
      literal(equality.right,esc(duration))],{value:equality.test,source:equality.source});
    return form('clause',['אם ',form('and',[test,', ',result])],{bindings,complete:true});
  }
  // A sentence about the heading context cannot stand for a witness,
  // a constant or one of two visible contexts of the same sort.
  function statement(x){
    if(!x.call||r.roles.length!==1||x.slots.length!==1||x.slots[0]!==0)return null;
    if(x.scope.env.slice(1).some(([,s])=>s===r.roles[0][1]))return null;
    return lex.statement(x.call[1],r.name);
  }
  function assertion(x,positiveOnly=false){
    const row=statement(x);
    if(!row)return null;
    const deny=x.op==='not'&&!positiveOnly;
    const direct=deny&&row.negative;
    const text=direct||row.positive;
    const atom=mark(x,text,'statement');
    if(row.base)Object.assign(atom.origin.wording,{caller:row.caller,base:row.base[direct?1:0]??row.base[0]});
    if(!deny)return atom;
    return direct?form('not',[atom]):form('not',['התנאי ״',atom,'״ ',cue('אינו מתקיים')]);
  }
  // Keep changes of scope visible. Only coordinate short independent
  // statements at the root. Internal alternatives stay inside an item.
  function inline(x){
    if(x!==tree||!shared||x.parts.length>3||x.parts.every(t=>t.op==='not'))return null;
    let width=0;
    for(const part of x.parts){
      const phrase=statement(part)?.[part.op==='not'?'negative':'positive'];
      if(!phrase||!simple([phrase]))return null;
      width+=phrase.length;
    }
    if(width>110)return null;
    const words=x.parts.map(t=>assertion(t));
    const connective=x.op==='or'?' או ':' וכן ';
    return form(x.op,sequence(words,cue(connective),x.op==='or'?cue(connective):', '));
  }
  // Keep every field and every negation attached to its original call.
  // A short pair of complete assertions can also occupy a single list
  // item. Each branch must still be a complete, unambiguous sentence.
  function assertions(x,alternative){
    if(x.parts.length>4)return null;
    // Each ground is itself an alternative, with its own citation.
    // Keep a bound variable's introduction outside this shortcut.
    const ground=conditionOnly&&x===tree&&r.clauses.length>1&&!table&&!clause.witnesses.length;
    const pair=lex.prose&&(alternative||ground)&&x.op==='and'&&x.parts.length===2;
    if(x!==tree&&!pair&&(!lex.prose||x.parts.some(t=>t.op!=='compare')))return null;
    // A short list may include an ordinary date or numeric boundary and
    // an identified office. No nested connectives or unworded constants.
    const plain=y=>y.op==='equal'&&y.args[0].op==='role'&&y.args[1].op==='value'&&
      (pair?simple([argument(y.args[1])]):nounFor(y.args[0])&&nounFor(y.args[1]))||
      y.op==='compare'&&y.left.op==='role'&&y.right.op==='value'&&
        (lex.countNoun(y.left.sort)||dateBound(lex,y.left.sort,y.right.value,y.test));
    if(!x.parts.every(y=>y.call||plain(y)))return null;
    const terms=x.parts.map(t=>point(t));
    let size=0;
    for(const [i,term] of terms.entries()){
      if(!x.parts[i].call){
        size+=html(term,()=>0).replace(/<[^>]+>/g,'').length;
        continue;
      }
      const atom=term.kind==='not'?term.parts.find(t=>t?.kind==='call'):term;
      if(!atom?.realized||!['class','verb','pattern','grammar'].includes(atom.origin.wording.kind)||
        !simple(atom.parts))return null;
      size+=wordingText(atom.parts).length;
    }
    if(size>(pair?95:135))return null;
    const connective=x.op==='or'?' או ':' וכן ';
    return form(x.op,sequence(terms,cue(connective),x.op==='or'?cue(connective):', '));
  }
  function condition(x){
    const statement=assertion(x,true);
    if(statement)return statement;
    const text=lex.term(x.call[1]);
    return mark(x,/(^| )(או|וגם)($| )/.test(text)?'״'+text+'״':text);
  }
  const language={lex,word,role,mark,fill,verb,names};

  // Use the same introduction plan as a published controlled book.
  // The fragment adapter derives its subject from a checked verb frame.
  // Walk the clause plan by occurrence, since sibling scopes can use
  // exactly the same variable names and even the same literal tree.
  function introductions(){
    const at=path=>path.split('.').slice(1).reduce((t,step)=>
      t?.op==='some'&&step==='r'?t.body:t?.parts?.[step==='l'?0:1],tree);
    const proposal=subjectPlan(clause,(node,path)=>{
      const term=at(path);
      if(term?.source!==node)return;
      const atom=verb(term);
      if(!atom||!simple(atom.parts))return;
      return {term,position:atom.origin.syntax.subject,roles:lex.lookup(node[1]).roles};
    },lex.types.comparable);
    if(!proposal)return;
    const names=[],pieces=[];
    const witness=proposal.kind==='witness';
    for(const {relative,main,field,path} of proposal.groups){
      const local=witness?null:at(path.slice(0,-2));
      const slot=witness?r.roles.length:local.binding.slot;
      const start=relative??main;
      if(start.frame.term.slots[start.position]!==slot||main.frame.term.slots[main.position]!==slot)return;
      const first=verb(start.frame.term,{introducing:true});
      if(!first)return;
      names.push(first.origin.mentions[start.position]);
      let body=first;
      if(relative){
        const next=verb(main.frame.term,{implicit:true});
        if(!next)return;
        first.origin.introduces=start.position;
        body=form('and',[first,cue(' ו'),next],{sharedSubject:slot});
      }
      const parts=[cue('יש'),' ',body];
      pieces.push(witness?form('witness',parts,{slot}):form('some',parts,{slot,value:field,source:local.source}));
    }
    if(!distinctIntroductions(proposal.groups,names))return;
    return pieces.length===1?pieces[0]:form('and',[pieces[0],cue(' וכן '),pieces[1]]);
  }

  // Give the binding a noun phrase and use it as the subject of its
  // tests. Keep the source call in the conjunction: a failed lookup
  // cannot satisfy it. In particular, do not negate a partial lookup.
  function fieldAssertion(tree,b,{heading,allowOpaque=true}={}){
    if(!lex.prose||!lex.determines)return;
    const field=valueBinding(tree,b,lex.determines);
    if(!field)return;
    const {source,position,tests,slot}=field;
    if(word(source)?.nominal)return;
    // A verb already supplies its own subject. Attach the bounds to
    // the event itself, without first turning it back into a noun.
    if(lex.temporal(b.sort)){
      const range=bounds(tests,role,lex);
      const event=range?.dated&&during(source,slot);
      if(event){
        event.origin.introduces=position;
        return {content:form('relative',[event,' ',...sequence(range.predicates,cue(' ו'))]),
          rangeAnchor:range.predicates[0].parts.at(-1)};
      }
    }
    const args=source.args.map(q=>participant(lex,q.sort,argument(q)));
    const inHeading=heading&&r.roles.length===1&&source.slots.includes(0);
    const [first]=tests;
    const adverb=args[position].time&&tests.length===1&&first.op==='call'&&
      !dateRestriction(lex,first)&&during(first,slot,false,{modifier:true});
    const label=valuePhrase(lex.term(source.call[1]),args,position,{inHeading,adverb,allowOpaque});
    if(!label)return;
    const parts=[];
    let rangeAnchor;
    for(const test of tests){
      if(adverb){parts.push(adverb);continue}
      if(test.op==='compare'){
        const phrase=comparison(test,refs,lex,aggregate,calendarDay,label.agreement);
        const left=phrase.parts[0];
        if(left.kind!=='role'||left.slot!==slot)return;
        // Retain the operand and inspector, sharing its spoken subject.
        phrase.parts[0]=role(slot);
        phrase.parts[1]='';
        if(['value','role'].includes(test.right.op))rangeAnchor??=phrase.parts.at(-1);
        parts.push(phrase);
        continue;
      }
      const cutoff=args[position].time&&dateRestriction(lex,test);
      if(cutoff){
        const words={parts:['חל '+cutoff,{position:0,text:''}],implicit:0,separator:''};
        parts.push(signed(test,mark(test,words,'relative')));
        continue;
      }
      if(test.op==='not'&&!lex.unique(source.call[1],position))return;
      let atom=verb(test,{relative:true})??classification(test,{implicit:true});
      if(atom){
        if(test.slots[atom.origin.syntax.subject]!==slot)return;
        atom.origin.wording.kind='relative';
      }else{
        if(test.args.length!==1||word(test)||test.op!=='call')return;
        const target=participant(lex,b.sort,types[slot]);
        const phrase=prose(lex.term(test.call[1]),[target]);
        if(phrase?.parts[0]?.position!==0||phrase.parts[0].text!==target.definite||
           phrase.parts[1]!==' '||!simple(phrase.parts))return;
        const parts=[{position:0,text:''},...phrase.parts.slice(2)];
        atom=mark(test,{parts,implicit:0,separator:''},'relative');
      }
      parts.push(signed(test,atom));
    }
    const head=mark(source,label.words,'field');
    head.origin.introduces=position;
    head.origin.anchor=true;
    const content=form('relative',[head,' ',...sequence(parts,cue(' ו'))]);
    return {content,rangeAnchor};
  }

  // The first link asserts the event, so a missing event still
  // fails the condition. The second restricts its time. A negative
  // test stays attached to the date, never to the event itself.
  function datedAssertion(tree,b){
    if(!lex.prose||!lex.temporal(b.sort))return;
    const pair=eventDate(tree,b);
    if(!pair)return;
    const {event,test}=pair;
    const lead=during(event,b.slot);
    if(!lead)return;
    const deny=test.op==='not', position=test.slots.indexOf(b.slot);
    const when=word(test)?.[deny?'negativeWhen':'when']??dateRestriction(lex,test);
    let modifier,link=' ';
    if(test.slots.length===1&&when){
      modifier=mark(test,{parts:[when,{position,text:''}],implicit:position,separator:''},'relative');
    }else{
      modifier=during(test,b.slot,deny,{modifier:true});
      if(!modifier)return;
      link=types[b.slot]==='עת'?' בעת שבה ':' במועד שבו ';
    }
    lead.origin.anchor=true;
    lead.origin.introduces=event.slots.indexOf(b.slot);
    return form('relative',[lead,link,signed(test,modifier)]);
  }

  // Keep each link on the day it contributes. The comparison still
  // carries both operands and the exact addition for the inspector.
  function period({start,end,middle,test}){
    function endpoint({call,index,moment},prefix){
      const ref=refs[moment.slot];
      const label=ref.replace(/^(מועד|רגע|זמן) (?=ה|זה$)/u,'יום ');
      const text=label!==ref?prefix+label:(prefix==='מ'?'מה':'ועד ה')+'יום שבו חל '+ref;
      const parts=[{position:index,text},{position:1-index,text:''}];
      const atom=mark(call,{parts,implicit:1-index,separator:''},'day');
      atom.origin.introduces=1-index;
      return atom;
    }
    let limit;
    if(test.op==='compare'){
      const count=test.right.right.value.slice(0,-4);
      const years=lex.duration('שנים',count);
      if(!years)return;
      const verb=count==='1'?'חלפה':'חלפו';
      const from=/^[א-ת]/u.test(years)?'מ':'מ־';
      const sign={'<':'פחות '+from,'≤':'לכל היותר ','=':'בדיוק ','≥':'לפחות ','>':'יותר '+from}[test.test];
      const span=form('anniversary',[form('value',[esc(years)],{value:count}),role(start.day.slot)],
        {source:test.right.source});
      limit=form('compare',[role(end.day.slot),cue(verb+' '+sign),span],
        {value:test.test,source:test.source});
      // Give the embedded addition its own target, separate from the
      // comparison and the two predicate links.
      span.cell=true;
    }else{
      const pattern=word(test)?.[test.op==='not'?'negativePattern':'pattern'];
      if(!pattern||test.slots.includes(null)||test.slots[pattern.order[0]]!==start.day.slot||
         test.slots[pattern.order[1]]!==end.day.slot||pattern.literals[0]!=='מ'||
         pattern.literals[1]!==' עד '||!pattern.literals[2].startsWith(' '))return;
      const phrase=fill(test,pattern);
      if(!phrase)return;
      const label=phrase.parts.slice(4).map(p=>p.text??p).join('').trim();
      if(!label)return;
      limit=signed(test,mark(test,label,'period'));
    }
    const parts=[endpoint(start,'מ'),' ',endpoint(end,'ועד ')];
    if(middle)parts.push(' (',point(middle),')');
    parts.push(' ',limit);
    return form('relative',parts);
  }

  // Introduce the common participants once. A context shared by all
  // alternatives is one witness. Each arm keeps its own quantifiers,
  // including when an inner person has the same type as a head field.
  function factOpening(first){
    const facts=sharedFacts(first);
    if(!facts)return;
    const {arms,common}=facts;
    const fields=common.map(i=>participant(lex,bindings[i].sort,types[i]));
    if(fields.some(p=>!p.known||p.numeric)||new Set(fields.map(p=>p.type)).size!==fields.length)return;
    const times=common.filter(i=>lex.temporal(bindings[i].sort));
    const [time]=times;
    if(times.length!==1||bindings[time].scope!=='witness'||bindings[time].uses.length<=arms.length)return;
    const contexts=common.filter(i=>i!==time&&bindings[i].scope==='witness');
    if(contexts.length>1||contexts.some(i=>!fields[common.indexOf(i)].context||
       bindings[i].uses.length!==arms.length))return;
    const titles=arms.map(({atom})=>!word(atom)&&nominalFact(lex.term(atom.call[1])));
    if(titles.some(t=>!t))return;
    const topics=common.filter(i=>bindings[i].scope==='head');
    if(!topics.length||r.roles.some(([,sort],i)=>!lex.temporal(sort)&&!topics.includes(i))||
       !tree.parts.some(t=>t.op==='compare'&&(t.left.slot===time||t.right.slot===time)))return;
    const document=topics.filter(i=>fields[common.indexOf(i)].document);
    const [item]=document;
    const classified=document.length===1&&titles.every(t=>t.document)&&
      (types[item]==='מסמך'||titles.some(t=>t.stem===types[item]));
    const names=arms.map(({locals,atom})=>locals.map(({binding:b})=>{
      const p=participant(lex,b.sort,types[b.slot]);
      if(!p.known||p.time||p.numeric||!['m','f'].includes(p.g))return;
      const other=common.find(i=>types[i]===p.type);
      if(other!==undefined&&atom.slots.indexOf(other)>atom.slots.indexOf(b.slot))return;
      return p.type+(other!==undefined?p.g==='f'?' כלשהי':' כלשהו':'');
    }));
    if(names.some(labels=>labels.length>2||labels.some(l=>!l)||new Set(labels).size!==labels.length))return;
    const lead=contexts.length?'במסגרת '+types[contexts[0]]+', ':'';
    const subject=classified?fields[common.indexOf(item)]:null;
    const stem=titles[0].stem;
    const label=subject?.definite??(titles.every(t=>t.stem===stem)&&(titles[0].document||titles[0].event)?'ה'+stem:'האירוע');
    const plural=arms.length>1;
    const title=subject?subject.definite+' '+(subject.g==='f'?'היא':'הוא')+
      (plural?(subject.g==='f'?' אחת מאלה':' אחד מאלה'):''):
      plural?'התקיים לפחות אחד מאלה':'יש';
    return {contexts,time,topics,label,arms,make(){
      const options=arms.map(({atom,locals},index)=>{
        let phrase=mark(atom,(plural?'':lead+title+' ')+titles[index].label,'nominal');
        for(let i=locals.length-1;i>=0;i--){
          const {binding,source}=locals[i];
          const link=i===locals.length-1?' בעניין ':' ו';
          phrase=form('some',[phrase,cue(link+esc(names[index][i]))],
            {value:[binding.variable,binding.sort],slot:binding.slot,source});
        }
        return phrase;
      });
      if(plural)return groupList('or',esc(lead+title),options);
      return options[0];
    }};
  }

  function withPeriods(start,subject,wrap){
    if(!lex.prose||tree.op!=='and'||!clause.witnesses.length)return;
    const periods=projectedPeriods(tree,bindings,lex);
    const first=tree.parts[0];
    const opening=!conditionOnly&&factOpening(first);
    if(!periods.length&&!opening)return;
    const absorbed=new Set(),replacements=new Map(),skip=new Set();
    let heading=subject;
    if(opening){
      const {time,contexts,topics,label,arms}=opening;
      const heads=refs.slice(0,r.roles.length);
      for(const i of topics){
        if(arms.some(a=>a.locals.some(l=>types[l.binding.slot]===types[i]))&&
           bindings.every(t=>t.slot===i||types[t.slot]!==types[i]||arms.some(a=>a.locals.some(l=>l.binding===t))))
          heads[i]=types[i];
      }
      const stamp=heads.findIndex((_,i)=>lex.temporal(bindings[i].sort));
      if(stamp!==-1&&bindings[stamp].sort===bindings[time].sort&&heads[stamp]==='רגע הייחוס')
        heads[stamp]='מועד הייחוס';
      if(subject){
        heading=introduce(r,lex,heads);
        if(!heading)return;
      }else start='לעניין '+join(heads.map(fieldName),'ו')+', '+start;
      heads.forEach((ref,i)=>refs[i]=ref);
      refs[time]=(['תאריך','יום'].includes(types[time])?'יום ':'מועד ')+label;
      for(const slot of [time,...contexts])absorbed.add(slot);
      replacements.set(first,opening.make());
    }
    for(const pair of periods){
      const phrase=period(pair);
      if(!phrase)continue;
      absorbed.add(pair.start.day.slot);
      absorbed.add(pair.end.day.slot);
      replacements.set(pair.start.call,phrase);
      skip.add(pair.end.call);
      if(pair.middle)skip.add(pair.middle);
      skip.add(pair.test);
    }
    if(!absorbed.size)return;
    const rest=bindings.filter(b=>b.scope==='witness'&&!absorbed.has(b.slot));
    const binder=rest.length?'יש '+join(rest.map(b=>introduction(b.slot)),'ו')+
      (rest.length===1?relativeLink(rest[0].slot):' כך ש'):'';
    const items=tree.parts.filter(t=>!skip.has(t)).map(t=>replacements.get(t)??point(t));
    const body=items.length===1?items[0]:groupList('and',intro('and'),items);
    return {...wrap(start+binder,body),conclusion:heading||undefined};
  }

  // An existential event and its comparisons form one assertion. A
  // negated existential denies that event in the whole interval, not
  // just at one of its endpoints. Never move through another quantifier.
  function timedEvent(body,b,denied){
    if(!lex.prose||!lex.temporal(b.sort))return null;
    const span=eventRange(body,b);
    if(!span)return null;
    const {event,first,bounds}=span;
    const at=event.slots.indexOf(b.slot);
    if(event.args.some((q,i)=>i!==at&&lex.temporal(q.sort)))return null;
    let atom=during(event,b.slot,denied,{range:true});
    // Prefer a named field to a generic event when the endpoint is
    // another role. A negated interval still denies the whole event.
    if(!atom&&first&&!denied&&!word(event)){
      const field=fieldAssertion(body,b,{allowOpaque:false});
      if(field?.rangeAnchor)return {body:field.content,rangeAnchor:field.rangeAnchor};
    }
    // Keep opaque names intact. The bound supplies the final time
    // field, while the other arguments keep their declared order.
    if(!atom&&!word(event)&&at===event.args.length-1){
      const term=lex.term(event.call[1]);
      const parts=['התנאי ״'+term+'״'];
      const remaining=event.args.slice(0,at);
      if(remaining.length){
        const args=remaining.map(q=>participant(lex,q.sort,argument(q),q.op==='value'));
        parts.push(' לגבי ');
        for(const [i,p] of args.entries()){
          if(i)parts.push(i+1===args.length?' ו':', ');
          parts.push({position:i,text:p.definite});
        }
      }
      parts.push(denied?' לא התקיים':' התקיים לפחות פעם אחת',{position:at,text:''});
      atom=mark(event,{parts,implicit:at,separator:''},'identifier');
    }
    if(!atom)return null;
    let rangeAnchor;
    const range=bounds.map(({t,left,endpoint,lower,inclusive},i)=>{
      const from=/^[א-ת]/u.test(refs[endpoint.slot])?'החל מ':'החל מ־';
      const link=lower?(inclusive?from:'אחרי '):(i?'ו':'')+(inclusive?'עד ':'לפני ');
      const field=role(endpoint.slot,name(refs[endpoint.slot]));
      rangeAnchor??=field;
      const boundary=role(b.slot);
      const parts=left?[boundary,cue(link),field]:[cue(link),field,boundary];
      if(inclusive&&!lower)parts.push(' (כולל)');
      return form('compare',parts,{value:t.test,source:t.source});
    });
    const period=sequence(range,' ');
    return {body:form('and',first?[atom,' ',...period]:[...period,' ',atom]),rangeAnchor};
  }

  // A sole participant can be named by the relative pronoun itself.
  // With other fields present the test states the participants in full.
  function relativeTest(x,slot,body){
    const atom=body.kind==='not'?body.parts.find(p=>p.kind==='call'):body;
    const link=relativeLink(slot);
    // In "there is a day on which ...", the relative already supplies
    // the time. Move only a marked adverb of this very call. A date
    // that is the value of a property must remain in the predicate.
    if(lex.prose&&x.call&&lex.temporal(bindings[slot].sort)&&
       x.args.filter(a=>lex.temporal(a.sort)).length===1&&x.slots.includes(slot)){
      const pattern=atom?.origin?.wording.kind==='pattern'&&word(x)?.[x.op==='not'?'negativePattern':'pattern'];
      const at=pattern?.requests?.at(-1)==='at'?pattern.order.at(-1):atom?.timeAdverb;
      // Templates end in a literal (possibly empty). Generated
      // adverbs end in the argument itself.
      const end=atom?.parts.at(-1)===''?-2:-1;
      if(at!==undefined&&x.slots[at]===slot&&atom.parts.at(end)?.position===at&&
         typeof atom.parts.at(end-1)==='string'&&atom.parts.at(end-1).endsWith(' ')){
        const pronoun={...role(slot,link.trim()),position:at};
        const parts=atom.parts.slice(0,end);
        parts[parts.length-1]=parts.at(-1).trimEnd();
        const mentions=atom.origin.mentions.with(at,link.trim());
        const revised={...atom,origin:{...atom.origin,mentions},parts:[pronoun,' ',...parts]};
        return [' ',signed(x,revised)];
      }
    }
    if(!lex.prose||!x.call||atom?.origin?.wording.kind!=='identifier')return [link,body];
    // A time without an adverb in the test still needs "when".
    if(lex.temporal(bindings[slot].sort)&&atom.detailFrom!==undefined)return [link,body];
    if(x.slots.length!==1||x.slots[0]!==slot||link===' כך ש')return [' כך ש',body];
    const label='התנאי ״'+lex.term(x.call[1])+'״';
    const words=x.op==='not'?label+' אינו מתקיים':'מתקיים '+label;
    return [' ',premise(x,{parts:[{position:0,text:link.trim()},words]},'','','identifier')];
  }

  function quantified(x,negative=false,continuation=false){
    const {slot,variable,sort}=x.binding;
    const exists=x.op==='some';
    const bind=parts=>form(x.op,parts,{value:[variable,sort],slot,source:x.source});
    const timed=exists&&!continuation&&timedEvent(x.body,x.binding,negative);
    if(timed){
      const range={...bind([timed.body]),rangeAnchor:timed.rangeAnchor};
      return negative?form('not',[range]):range;
    }
    const field=exists&&!continuation&&!negative&&fieldAssertion(x.body,x.binding);
    if(field?.rangeAnchor)return {...bind([field.content]),rangeAnchor:field.rangeAnchor};
    const bound=exists&&!continuation&&boundedValue(x.body,slot);
    const bounded=bound&&describeValue(bound,language);
    const subject=exists&&!continuation&&description(x.body,x.binding);
    const relative=subject&&describe(subject,language,false);
    const chain=exists&&x.body.op==='some';
    const [guard,result]=x.body.parts??[];
    const restriction=!exists&&x.body.op==='or'&&x.body.parts.length===2&&
      guard.op==='not'&&guard.call&&guard.slots.includes(slot);
    const parts=[];
    if(chain){
      parts.push(introduction(slot),quantified(x.body,false,true));
    }else if(restriction){
      // Only the body of this universal is an implication. No assertion
      // is made that anyone satisfies its antecedent.
      const condition=point({...guard,op:'call',antecedent:true},true);
      parts.push(introduction(slot),', ',form('implies',[cue('אם'),' ',condition,', ',cue('אז'),' ',point(result,true)]));
    }else if(relative){
      parts.push(relative.content);
    }else if(bounded){
      parts.push(bounded.content);
    }else{
      const body=point(x.body,true);
      parts.push(introduction(slot));
      if(continuation)parts.push(' כך ש',body);
      else if(exists)parts.push(...relativeTest(x.body,slot,body));
      else parts.push(x.body.parts||lex.prose&&x.body.call?' ':' מתקיים ש',body);
    }
    if(continuation)return bind([cue(chain?', ':' ו'),...parts]);
    if(negative)return form('not',[cue(chain?'אין צירוף של':'אין'),' ',bind(parts)]);
    return bind([cue(chain?'יש צירוף של':exists?'יש':'לכל'),' ',...parts]);
  }

  // A sum over a total, single-valued date-to-day mapping is just that
  // date's day number. Keep the sum binder and its call in the checked tree.
  function calendarDay(q,asDate=false){
    if(q.op!=='sum'||q.locals.length!==1||q.body.op!=='call')return null;
    const {body}=q, [amount]=q.locals;
    const unit=word(body)?.dayNumber;
    if(!unit||body.args.length!==2||body.slots[1]!==amount.slot||
       body.slots[0]===null||body.slots[0]===amount.slot||
       !lex.calendar(body.args[0].sort)||!lex.unique(body.call[1],1))return null;
    const atom=mark(body,{parts:[{position:0,text:argument(body.args[0])},{position:1,text:''}],
      implicit:1,separator:''},'dayNumber');
    const parts=asDate?[atom]:[cue('מספרו של'),' ',atom,' בלוח'];
    return form('sum',parts,{value:[[],[amount.variable,amount.sort]],slots:[amount.slot],unit});
  }
  function aggregate(q,filterGroup){
    const value=q.locals.map(b=>[b.variable,b.sort]);
    const amount=q.locals.at(-1).slot;
    const body=q.body;
    if(q.op==='count'){
      const field=body.op==='call'&&word(body)?.counted;
      const slot=field?.slot-1;
      const nominal=field&&body.slots[slot]===amount&&body.slots.filter(i=>i===amount).length===1&&
        !body.slots.includes(null);
      const plural=lex.prose&&pluralNoun(types[amount]);
      const relative=plural&&participant(lex,q.locals[0].sort,types[amount]).g==='f'?
        ' שלגביהן ':' שלגביהם ';
      const condition=!nominal&&(filterGroup??point(body,true));
      const parts=nominal?[cue('מספר'),' ',mark(body,fill(body,field.text),'counted')]:
        plural?[cue('מספר'),' ',name(plural),relative,condition]:
        [cue('מספר הערכים מסוג'),' ',name(refs[amount]),' שעבורם ',condition];
      return form('count',parts,{value:value[0],slot:amount});
    }
    const day=calendarDay(q);
    if(day)return day;
    const slots=q.locals.map(b=>b.slot);
    const index=slots.length>1?' לכל צירוף של '+join(slots.map(i=>name(refs[i])),'ו')+
      ' שעבורו ':' שעבורם ';
    return form('sum',[cue('סכום הערכים של'),' ',name(refs[amount]),index,filterGroup??point(body)],
      {value:[value.slice(0,-1),value.at(-1)],slots});
  }

  function comparisonPhrase(x){
    const {left,right}=x;
    if(!lex.prose||!['count','sum'].includes(left.op)||!['value','role'].includes(right.op)||!left.body.parts)
      return comparison(x,refs,lex,aggregate,calendarDay);
    // A single threshold belongs to the aggregate, even when its
    // last filter has a bound of its own. Keep inline choices intact.
    const group=point(left.body,left.op==='count');
    const listed=group.parts[0]?.indicator===intro(group.kind);
    const lead=group.kind==='and'?'מתקיימים כל התנאים הבאים':'מתקיים לפחות אחד מהתנאים הבאים';
    // A shared topic belongs with the items, outside the new heading.
    const body=!listed?group:group.topic?groupList(group.kind,lead,left.body.parts.map(y=>point(y))):
      {...group,parts:[cue(lead),...group.parts.slice(1)]};
    const test=comparison(x,refs,lex,q=>aggregate(q,body),calendarDay);
    return listed?{...test,filterList:body}:test;
  }

  function across(x){
    const report=n=>mark(n,explicit(n));
    const sources=x.sources?form('sources',[' כאשר רשאים להשתנות רק הממצאים שבבסיס ',
      ...sequence(x.sources.map(report),' ו')]):form('record',[]);
    const pairs=x.pairs.map(([current,alternative])=>form('pair',[
      'התשובה על ',report(current),' ברשומה הנוכחית זהה לתשובה על ',report(alternative),' בחלופה'
    ]));
    const reports=form('reports',pairs.length?[', שבה ',...sequence(pairs,' וכן ')]:[]);
    const lead=x.all?'בכל חלופה מותרת':'בחלופה מותרת אחת לפחות';
    const body=point(x.body);
    return form('across',[cue(lead),sources,reports,' מתקיים התנאי הבא:',...list([body])],{value:x.all});
  }

  function choice(x){
    const group=membership(x);
    if(!group)return null;
    const {exclude,rows}=group;
    const first=rows[0].role;
    const noun=nounFor(first);
    const words=identityWords(noun,exclude);
    const subject=words?.subject??'הערך של '+refs[first.slot];
    const verb=words?.verb??(exclude?'אינו':'הוא');
    const items=rows.map(({role:ref,value,left},i)=>{
      const {term,item}=member(lex,value.sort,value.value,{quote:true});
      const variable=role(ref.slot);
      const test=form('equal',left?[variable,term]:[term,variable]);
      const cell=exclude?form('not',[test]):test;
      return {...cell,cell:true,member:item,source:x.parts[i].source};
    });
    if(!exclude&&items.length<=3)
      return form('or',[esc(subject+' '+verb)+' ',...sequence(items,cue(' או '))]);
    // A plural name cannot be "one of" the entries. The value of
    // the field is singular even when its label is plural.
    const lead=lex.prose&&['mp','fp'].includes(noun?.agreement)?
      'הערך של '+subject+(exclude?' אינו':' הוא')+' אחד מאלה':
      subject+' '+verb+' '+(words?.one??'אחד')+' מאלה';
    return groupList(x.op,esc(lead),items);
  }
  function identity(x){
    const neg=x.op==='not';
    const [left,right]=x.args;
    const names=x.args.map(argument);
    const constant=x.args.find(q=>q.op==='value');
    const fixed=constant&&member(lex,constant.sort,constant.value,{quote:true});
    // Use the same neutral subject as a list of alternatives when
    // the field has no reviewed agreement. The value is not a noun cue.
    const words=fixed&&left.op==='role'&&(identityWords(nounFor(left),neg)??
      (lex.prose&&{subject:'הערך של '+names[0],verb:neg?'אינו':'הוא'}));
    const side=(q,i)=>q.op==='role'?role(q.slot,name(names[i])):fixed.term;
    if(lex.prose&&!fixed&&left.sort===right.sort){
      const noun=nounFor(left),other=nounFor(right);
      const subject=fieldForm(noun,'definite')??names[0];
      // ל absorbs a title's article, מ retains it. A label beginning
      // with ה may instead start with the noun itself, as in הוראה א׳.
      let label=names[1];
      if(other)label=neg?fieldForm(other,'definite')??label:other.afterPrefix??label;
      if(/^ועדה(?: |$)/u.test(label))label='ו'+label;
      const prefix=(neg?'מ':'ל')+(/^[א-ת]/u.test(label)?'':'־');
      const adjective=noun?.agreement==='mp'?(neg?'שונים':'זהים'):
        noun?.agreement==='fp'?(neg?'שונות':'זהות'):(neg?'שונה':'זהה');
      const test=form('equal',[role(left.slot,name(subject)),' '+adjective+' ',role(right.slot,name(prefix+label))]);
      return {...(neg?form('not',[test]):test),cell:true,source:x.source};
    }
    if(words){
      const text=[role(left.slot,name(words.subject)),' '+esc(words.verb)+' ',fixed.term];
      const test=form('equal',text);
      return {...(neg?form('not',[test]):test),cell:true,member:fixed.item,source:x.source};
    }
    const both=form('equal',[side(left,0),' לבין ',side(right,1)],{member:fixed?.item,source:neg?x.source[1]:x.source});
    if(neg)return form('not',[cue('אין זהות בין '),both],{source:x.source});
    both.parts.unshift(cue('יש זהות בין '));
    return both;
  }
  // Say the participants once for a list of otherwise uninflected
  // names. Sharing needs identical bindings, not just identical types.
  // A role reversal, constant or two possible agents keeps the details.
  function commonTopic(x,items,standalone){
    if(!lex.prose||items.length<2||shared&&(!resume||x!==tree))return;
    const first=x.parts[0];
    if(!first.call||!first.slots.length||first.slots.includes(null))return;
    const subjects=first.args.map(a=>participant(lex,a.sort,argument(a)));
    if(!subjects.every(p=>p.known)||subjects.filter(p=>p.actor).length>1||
       new Set(subjects.map(p=>p.type)).size!==subjects.length)return;
    for(const [i,t] of x.parts.entries()){
      if(!t.call||word(t)||t.slots.length!==first.slots.length||
         !t.slots.every((s,index)=>s===first.slots[index]))return;
      const atom=t.op==='not'?items[i].parts.find(p=>p?.kind==='call'):items[i];
      if(atom?.kind!=='call')return;
      if(shared){
        if(t.op!=='call'||atom.realized)return;
      }else if(!atom.realized||atom.origin.wording.kind!=='identifier')return;
    }
    const topics=subjects.map((p,i)=>({topicSlot:first.slots[i],text:p.definite}));
    // Two short names in a single list item can stay on one line.
    // A word such as "or" inside a name is never a cue.
    if(!standalone&&topics.length<=2&&items.length===2&&x.parts.every(t=>t.op==='call')&&
       distinctShortLabels(x.parts.map(t=>lex.term(t.call[1])))){
      const labels=x.parts.map(t=>mark(t,'״'+lex.term(t.call[1])+'״','identifier'));
      const both=x.op==='and';
      return form(x.op,['לגבי ',...sequence(topics,' ו'),' ',
        cue(both?'מתקיימים שני התנאים':'מתקיים לפחות אחד משני התנאים'),' ',
        ...sequence(labels,cue(both?' ו':' או '))],{topic:true});
    }
    const tests=x.parts.map(t=>{
      if(t.op!=='not')return condition(t);
      const label=mark(t,'״'+lex.term(t.call[1])+'״','identifier');
      return form('not',['התנאי ',label,cue(' אינו מתקיים')]);
    });
    return form(x.op,[cue(intro(x.op)),' לעניין ',...sequence(topics,' ו'),':',...list(tests)],{topic:true});
  }
  function point(x,standalone=x===tree,alternative=false){
    if(x.op==='across')return across(x);
    if(x.op==='applies')return form('applies',[
      cue('חלה החלופה'),' ״'+esc(x.label)+'״ של ',mark(x.target,explicit(x.target))
    ],{value:x.label});
    if(x.op==='some'||x.op==='every')return quantified(x);
    if(x.op==='not'&&x.body){
      if(x.body.op==='some')return quantified(x.body,true);
      if(x.body.op==='applies')return form('not',[cue('לא'),' ',point(x.body)]);
      if(x.body.parts){
        const lead=x.body.op==='and'?'התנאים שלהלן אינם מתקיימים כולם יחד':'אף אחד מאלה אינו מתקיים';
        return form('not',[cue(lead),':',form(x.body.op,list(x.body.parts.map(y=>point(y))))]);
      }
      return form('not',[cue('התנאי הבא אינו מתקיים'),':',...list([point(x.body)])]);
    }
    if(x.op==='compare')return comparisonPhrase(x);
    if(x.parts){
      const short=choice(x)??coordinated(x)??inline(x)??assertions(x,alternative);
      if(short)return short;
      const bare=y=>y.op==='not'&&y.call&&!word(y)?.verb&&!word(y)?.personNoun&&
        !word(y)?.negative&&!word(y)?.adjective&&!word(y)?.classNoun;
      if(shared&&x.parts.every(bare)){
        const all=x.op==='and';
        const lead=all?'לא מתקיים אף אחד מאלה':'לפחות אחד מהתנאים הבאים אינו מתקיים';
        return groupList(all?'none':'notAll',lead,x.parts.map(condition));
      }
      if(shared&&x===tree&&x.op==='and'){
        const cut=x.parts.findIndex(bare);
        if(cut>0&&!x.parts.slice(0,cut).some(y=>y.parts)&&cut<=x.parts.length-2&&x.parts.slice(cut).every(bare)){
          const required=cut===1?point(x.parts[0]):groupList('and',intro('and'),
            x.parts.slice(0,cut).map(y=>point(y)));
          const lead='ובלבד שלא יתקיים אף אחד מאלה';
          return form('except',[required,cut===1?', ':' ',cue(lead),':',...list(x.parts.slice(cut).map(condition))]);
        }
      }
      // When every alternative is a pair, use the shortcut only if
      // all the pairs can be read on a single line. A long or negated
      // sibling often tests the very same fields in the other direction.
      const parallel=lex.prose&&x.op==='or'&&x.parts.every(y=>y.op==='and'&&y.parts.length===2);
      const compact=x.op==='or'&&(!parallel||x.parts.every(y=>assertions(y,true)));
      const items=x.parts.map(y=>point(y,false,compact));
      return commonTopic(x,items,standalone)??groupList(x.op,intro(x.op),items);
    }
    const inflected=assertion(x)??finite(x);
    if(inflected)return inflected;
    if(x.call&&word(x)?.verb){
      // Do not silently share a tuple when a reviewed direction no longer fits.
      return premise(x,explicit(x),'',cue(' אינו מתקיים'));
    }
    const pattern=word(x)?.[x.op==='not'?'negativePattern':'pattern'];
    if(!shared&&x.slots.length){
      const args=names(x);
      if(!x.call)return identity(x);
      if(x.slots.includes(null)){
        // An office or duration must be requested by the template. Other
        // constants need a proper name registered for that sort.
        const allowed=pattern&&pattern.order.every((slot,i)=>
          x.slots[slot]!==null||['duration','office'].includes(pattern.requests[i])||
          lex.proper(x.args[slot].sort,x.args[slot].value));
        const words=allowed&&fill(x,pattern);
        return words?premise(x,words,'','','pattern'):spoken(x,true,standalone)??premise(x,explicit(x),'',cue(' אינו מתקיים'));
      }
      if(args.length===1&&word(x)?.personNoun){
        const subject=args[0]==='אדם'?'האדם':args[0];
        return premise(x,{parts:[{position:0,text:subject},x.op==='not'?'אינו':'הוא',word(x).personNoun]},'','','class');
      }
      const words=pattern&&fill(x,pattern);
      if(words)return premise(x,words,'','','pattern');
      const fallback=spoken(x,true,standalone);
      if(fallback)return fallback;
      if(bound)return premise(x,explicit(x),'',cue(' אינו מתקיים'));
      return about(x);
    }
    if(phrase(x))return premise(x,phrase(x),'','','phrase');
    const words=pattern&&fill(x,pattern);
    if(words)return premise(x,words,'','','pattern');
    if(word(x)?.personNoun)return premise(x,(x.op==='not'?'אינו ':'הוא ')+word(x).personNoun,'','','class');
    const generated=spoken(x,false);
    if(generated)return generated;
    const text=lex.term(x.call[1]);
    if(x.op!=='not')return condition(x);
    if(past.has(text.split(' ')[0])&&!/(^| )(או|וגם|לא|אלא|ו[^ ]+)($| )/.test(text))
      return premise(x,'לא '+text,'','','negation');
    return premise(x,'״'+text+'״','התנאי ',cue(' אינו מתקיים'));
  }

  // A post may be defined by an office predicate or by equality with a
  // named office. Keep the former linked and the latter a literal. Only
  // a time shared by the post and the holder may move into the heading.
  function appointment(){
    if(!lex.prose||lex.word(r.name)||clause.witnesses.length||!r.roles.length||r.roles.length>2)return;
    const single=r.roles.length===1;
    let holder;
    if(shared&&tree.op==='call'){
      const entry=word(tree);
      if(!entry)holder=lex.term(tree.call[1]);
      else if(single)holder=entry.classNoun;
      else {
        const pattern=entry.pattern;
        if(pattern?.order.join()!=='0,1'||pattern.requests.join()!=='definite,at'||
           pattern.literals[0]||pattern.literals[2])return;
        holder=/^ הוא (.+) $/u.exec(pattern.literals[1])?.[1];
      }
    }else if(single&&tree.op==='equal'&&tree.args[0].slot===0&&tree.args[1].op==='value'){
      const {sort,value}=tree.args[1];
      holder=lex.proper(sort,value)?.text??value.replaceAll('_',' ');
    }
    if(!holder)return;
    const post=officeDefinition(lex.term(r.name),holder,participant(lex,bindings[0].sort,refs[0]));
    if(!post)return;
    const parts=[{position:0,text:post.title}];
    if(!single){
      const at=lex.temporal(bindings[1].sort)&&fieldForm(nounFor(tree.args[1]),'at',true);
      if(!at)return;
      parts.push({position:1,text:at});
    }
    const heading=conclusion(r,{parts},lex.wording(r.name,'grammar'));
    if(!heading)return;
    if(tree.call)return form('clause',['הוא ',mark(tree,post.name,'grammar')],{bindings,conclusion:heading});
    const {sort,value}=tree.args[1];
    const fixed=member(lex,sort,value,{label:post.name});
    const body=form('equal',[role(0),'הוא ',fixed.term],{cell:true,member:fixed.item,source:tree.source});
    return form('clause',[body],{bindings,conclusion:heading});
  }
  // Membership tables supply a noun phrase, not an "if" condition.
  if(conclusions&&!conditionOnly&&!table){
    const special=appointment()??interval()??measuredResult();
    if(special)return special;
  }
  const subject=conclusions&&!conditionOnly&&!table&&tree.op!=='equal'&&!membership(tree)&&
    introduce(r,lex,refs.slice(0,r.roles.length));
  const wrap=(...parts)=>form('clause',parts,{bindings:plan.bindings,conclusion:subject||undefined});
  if(conclusions&&lex.prose&&!conditionOnly&&!table&&!clause.witnesses.length&&!lex.statement(r.name)){
    const scope=()=>join(r.roles.map(([,sort],i)=>{
      const who=participant(lex,sort,refs[i]);
      return fieldName(who.known?who.definite:refs[i],i);
    }),'ו');
    // A single uninflected name sharing the entire heading tuple can
    // stand as the name of the condition, never as a guessed verb.
    if(shared&&tree.op==='call'&&!word(tree)&&tree.slots.length&&
       !(r.roles.length===1&&types[0]==='מקרה')&&nominalLabel(lex.term(tree.call[1]))){
      const body=point(tree);
      if(body.text&&body.origin?.wording?.kind==='identifier'){
        const label=lex.term(tree.call[1]);
        const term=mark(tree,'״'+label+'״');
        if(subject)return wrap('אם מתקיים התנאי ',term);
        return wrap('התנאי לגבי '+scope()+' הוא ',term);
      }
    }
    // A reflexive identity or a comparison of the same literal has a
    // fixed truth value. Keep both operands and the test in the inspector.
    const equality=!tree.call&&(tree.op==='equal'||tree.op==='not'&&tree.args);
    const sameSlot=equality&&tree.args[0].op==='role'&&tree.args[0].slot===tree.args[1].slot;
    const sameNumber=tree.op==='compare'&&tree.left.op==='value'&&tree.right.op==='value'&&
      tree.left.value===tree.right.value;
    if(sameSlot||sameNumber){
      const always=sameSlot?tree.op==='equal':['≤','=','≥'].includes(tree.test);
      const text=always?'ללא תנאי נוסף':'התנאי אינו מתקיים לעולם';
      const lead=always&&subject||!r.roles.length?'':'לגבי '+scope()+', ';
      const test=sameNumber?
        form('compare',[literal(tree.left,''),cue(text),literal(tree.right,'')],{value:tree.test,source:tree.source}):
        form('equal',[role(tree.args[0].slot),text,role(tree.args[1].slot)],{source:tree.source,cell:true});
      const body=sameSlot&&!always?form('not',[{...test,cell:false,source:tree.source[1]}],{source:tree.source,cell:true}):test;
      return always?wrap(lead,body):form('clause',[lead,body],{bindings});
    }
  }
  if(table){
    const columns=table.columns.length;
    const cells=tree.parts.slice(0,columns).map(t=>{
      const {slot,sort}=t.left;
      const value=t.right.value;
      const date=dateBound(lex,sort,value,t.test);
      const number='<bdi dir="ltr" title="'+esc(value)+'">'+esc(lex.digits(sort,value))+'</bdi>';
      return form('compare',[role(slot),literal(t.right,date||number)],
        {value:t.test,cell:true,source:t.source});
    });
    const rest=tree.parts.slice(columns).map(y=>point(y));
    if(rest.length)cells.push(rest.length===1?rest[0]:groupList('and',intro('and'),rest));
    return wrap(form('and',cells));
  }
  if(bound){
    const start=conditionOnly?'':'אם ';
    if(!clause.witnesses.length&&r.roles.length===1){
      if(tree.op==='equal'&&tree.args.some(a=>a.op==='value')){
        const constant=tree.args.find(a=>a.op==='value');
        if(lex.proper(constant.sort,constant.value)){
          const {term,item}=member(lex,constant.sort,constant.value);
          const variable=role(0);
          return wrap(form('equal',tree.args[0]===constant?[term,variable]:[variable,term],
            {cell:true,member:item,source:tree.source}));
        }
      }
      const values=choice(tree);
      if(values)return wrap(start,values);
      if(tree.args&&!tree.call&&tree.args[0].op==='role'&&tree.args[1].op==='value'&&nounFor(tree.args[0]))
        return wrap(start,identity(tree));
    }
    if(clause.witnesses.length===1&&r.roles.every((_,i)=>bindings[i].uses.length)){
      const slot=r.roles.length;
      const dated=datedAssertion(tree,bindings[slot]);
      if(dated)return {...wrap(start,form('witness',[dated],{slot})),witnessSlot:slot};
      const timed=timedEvent(tree,bindings[slot],false);
      if(timed)return {...wrap(start,form('witness',[timed.body],{slot})),witnessSlot:slot};
      const field=fieldAssertion(tree,bindings[slot],{heading:subject});
      if(field)return {...wrap(start,form('witness',[field.content],{slot})),witnessSlot:slot};
    }
    const joined=withPeriods(start,subject,wrap);
    if(joined)return joined;
    const d=relativeSubject(plan);
    const relative=d&&describe(d,language,true);
    const range=!relative&&clause.witnesses.length===1&&boundedValue(tree,r.roles.length,{clause:true});
    const described=relative||range&&describeValue(range,language);
    if(described){
      const {slot,prefix,suffix=[]}=relative?d:range;
      const {definite,content}=described;
      const words=definite?[content]:[cue('יש'),' ',content];
      const statement=form('witness',words,{slot});
      const text=!prefix.length&&!suffix.length?statement:prefix.length===1&&!suffix.length?
        form('and',[point(prefix[0]),', ',cue('ו'),statement]):
        groupList('and',intro('and'),[...prefix.map(point),statement,...suffix.map(point)]);
      // A bound may constrain only part of a heading. Keep every role
      // of that heading visible even when a value needs no repetition.
      const scope=range&&!conditionOnly&&!subject&&r.roles.length&&
        !(r.roles.length===1&&types[0]==='מקרה'&&lex.statement(r.name))?
        'לעניין '+join(refs.slice(0,r.roles.length).map(fieldName),'ו')+', ':'';
      return {...wrap(scope+start,text),witnessSlot:slot};
    }
    const scope=join(refs.slice(0,r.roles.length).map(fieldName),'ו');
    const introduced=introductions();
    if(introduced){
      const context=scope&&!conditionOnly&&!subject&&r.roles.some((_,i)=>!bindings[i].uses.length);
      const phrase=wrap((context?'לעניין '+scope+', ':'')+start,introduced);
      return clause.witnesses.length?{...phrase,witnessSlot:r.roles.length}:phrase;
    }
    if(tree.op==='compare'&&!clause.witnesses.length&&plan.bindings.every(b=>b.uses.length))
      return wrap(start,point(tree));
    const witnesses=refs.slice(r.roles.length,env.length);
    const binder=witnesses.length?'יש '+join(witnesses.map((_,i)=>introduction(i+r.roles.length)),'ו'):'';
    const body=point(tree);
    const [link,condition]=witnesses.length===1?relativeTest(tree,r.roles.length,body):
      [witnesses.length?' כך ש':'',body];
    const contextOnly=r.roles.length===1&&types[0]==='מקרה'&&!separate.has(0)&&lex.statement(r.name);
    const accounted=lex.prose&&r.roles.every((_,i)=>bindings[i].uses.length);
    return wrap((scope&&!conditionOnly&&!subject&&!contextOnly&&!accounted?'לעניין '+scope+', ':'')+start+binder+link,condition);
  }
  if(conditionOnly)return wrap(point(tree));
  if(subject)return wrap('אם ',point(tree));

  if(shared){
    const action=tree.parts?coordinated(tree):finite(tree);
    if(action)return wrap('אם ',action);
  }
  if(shared&&forms){
    const parts=tree.op==='and'?tree.parts:[tree];
    const first=parts[0], noun=first.op==='call'&&word(first)?.noun;
    if(first.op==='call'&&word(first)?.personVerb&&parts.length>1&&
       parts.slice(1).every(x=>x.op==='not'&&word(x)?.personNoun)){
      const action=mark(first,word(first).personVerb,'phrase');
      const excluded=parts.slice(1).map(x=>mark(x,word(x).personNoun,'class'));
      return wrap('מי ש',form('except',[action,', ',cue('למעט'),' ',...sequence(excluded,cue(' או '))]));
    }
    const rest=noun?parts.slice(1):parts;
    const scope=forms.scope?', '+esc(forms.scope)+',':'';
    if(forms.subject&&tree.op==='or'&&tree.parts.every(phrase)){
      const pronoun=forms.gender==='f'?'בה':'בו';
      return wrap(esc(forms.subject)+' ש',groupList('or','מתקיים '+pronoun+scope+' לפחות אחד מאלה',tree.parts.map(y=>point(y))));
    }
    if((noun||forms.subject)&&!scope&&rest.length&&rest.every((x,i)=>phrase(x)||(i===rest.length-1&&i>0&&x.op==='or'&&x.parts.every(phrase)))){
      const modifiers=sequence(rest.map(y=>point(y)),cue(' ו'),cue(' ו'));
      const parts=noun?[mark(first,noun,'class'),' ש',...modifiers]:modifiers;
      return wrap(noun?'':esc(forms.subject)+' ש',tree.op==='and'?form('and',parts):parts[0]);
    }
  }

  const labels=refs.slice(0,r.roles.length);
  const scope=join(labels.map(fieldName),'ו');
  if(!r.roles.length||r.roles.length===1&&labels[0]==='מקרה')return wrap('אם ',point(tree));
  // A role already named in full in the body needs no second introduction.
  // In a shared frame an uninflected call may instead inherit its fields
  // from the introduction: keep it unless every call spells them out.
  if(lex.prose&&r.roles.every((_,i)=>bindings[i].uses.length)){
    const body=point(tree);
    const spelled=t=>t.topic||(t.kind==='call'?t.realized&&t.origin.implicit===undefined:
      !t.kind||t.parts.every(spelled));
    if(spelled(body))return wrap('אם ',body);
  }
  if(!shared&&forms?.actor&&tree.parts){
    const [subject,...others]=labels;
    const about=join(others.map((label,i)=>fieldName(label,i+1)),'ול');
    const quantifier=tree.op==='or'?'לפחות אחד מאלה':'כל אלה';
    const verb=tree.op==='or'?'מתקיים':'מתקיימים';
    const pronoun=forms.gender==='f'?'לגביה':'לגביו';
    return wrap(fieldName(subject,0)+' ש',groupList(tree.op,verb+' '+pronoun+', ביחס ל'+about+', '+quantifier,
      tree.parts.map(y=>point(y))));
  }
  return wrap('לעניין '+scope+', אם ',point(tree));
}
