import {escape as esc,name} from './structure.js';

// The sentence is a tree of connective choices interleaved with literal
// wording. Source formulas are inputs, never a substitute for the choices
// made in the sentence. Leaves are calls, references and literal values.
export function form(kind, parts, fields={}) {
  return {kind, parts, ...fields};
}

// Visible words such as "except" explain the enclosing constructor.
// A lexical occurrence of "or" in a predicate never becomes a cue.
export function cue(text) {
  return {indicator:text};
}

// A choice of legal wording such as "except" has a meaning independent
// of the printed language. Expand that choice (including its scope) to
// check the structure of the sentence or explain it to a reader.
export function meaning(phrase) {
  let nodes=phrase.parts.filter(x=>x.kind);
  if(phrase.kind==='call'&&phrase.realized){
    // Inflected calls store their actual mentions in reading order. Recover
    // the argument list from them, including the subject of a relative.
    nodes=nodes.toSorted((a,b)=>a.position-b.position);
    if(nodes.some((x,i)=>x.position!==i))return null;
  }
  const children = nodes.map(meaning);
  const {kind, value}=phrase;
  switch(kind) {
    case 'role': return ['role',value];
    case 'value': return ['value',value];
    case 'measured': return ['measured',...value];
    case 'size': return ['size',value];
    case 'call': return ['call',value,children];
    // In a calendar expression the day or duration is read before
    // the year or starting date. Restore the exact integer operations.
    case 'monthDay': {
      if(children.length!==2||nodes[0].kind!=='value'||nodes[1].kind!=='mul')return null;
      const [,a,b]=children[1];
      const scaled=(role,factor)=>role?.[0]==='role'&&sameExpression(factor,['value','10000']);
      return scaled(a,b)||scaled(b,a)?['add',children[1],children[0]]:null;
    }
    case 'anniversary':
      if(children.length!==2||nodes[0].kind!=='value'||nodes[1].kind!=='role')return null;
      return ['add',children[1],['value',nodes[0].value+'0000']];
    case 'equal': case 'add': case 'sub': case 'mul': return [kind,...children];
    case 'compare': return ['compare',value,...children];
    case 'not': return ['not',...children];
    case 'applies': return ['applies',value,only(children)];
    case 'record': return null;
    case 'sources': case 'reports': case 'pair': return children;
    case 'across': {
      const [sources,reports,body]=children;
      if(children.length!==3)throw Error('An alternative needs a domain, reports and body');
      return ['across',value,sources,body,reports];
    }
    case 'none': return combine('and',children.map(x=>['not',x]));
    case 'notAll': return combine('or',children.map(x=>['not',x]));
    case 'except': return combine('and',[children[0],...children.slice(1).map(x=>['not',x])]);
    case 'implies': return ['or',['not',children[0]],...children.slice(1)];
    case 'relative': return combine('and',children);
    case 'witness': return only(children);
    case 'and': case 'or': return combine(kind,children);
    case 'clause': return {
      witnesses:phrase.bindings.filter(b=>b.scope==='witness').map(b=>[b.variable,b.sort]),
      body:only(children)
    };
    case 'some': case 'every': case 'count': return [kind,...value,only(children)];
    case 'sum': return ['sum',...value,only(children)];
    default: throw Error('Unknown layout '+kind);
  }
}

function only(xs) {
  if(xs.length!==1)throw Error('Expected one body in a binding');
  return xs[0];
}
function combine(kind,xs){
  if(xs.length<2)throw Error('Missing branch in '+kind);
  return xs.reduce((left,right)=>[kind,left,right]);
}

function declarations(node){
  if(node.kind==='sum')return node.value[0].concat([node.value[1]]);
  return ['some','every','count'].includes(node.kind)?[node.value]:[];
}

// Markup may surround several semantic parts. Keep their source order
// and let only the lexical adapter pick the order inside an atom.
export function html(phrase, register, annotate) {
  // The callback's keys belong to this rendering alone. Share a
  // description by binding identity within this ground, never by name.
  const anchors=new WeakMap(),ranges=new WeakMap(),filterLists=new WeakMap();
  function emit(piece,parent,outer=[],anchor,descriptions) {
    if(typeof piece==='string')return piece;
    if(piece.topicSlot!==undefined)return name(piece.text);
    if(piece.indicator!==undefined){
      const compare=parent.kind==='compare'?' data-comparison="'+
        ({'<':'&lt;','>':'&gt;','≤':'≤','≥':'≥','=':'='})[parent.value]+'"':'';
      const key=annotate?.(outer.length?{...parent,outer}:parent,piece.indicator);
      const target=Number.isSafeInteger(key)?' data-logic="'+key+'" role="button" tabindex="0"':'';
      return '<strong'+compare+target+'>'+piece.indicator+'</strong>';
    }
    if(piece.kind==='call'){
      const {identities,introduces}=piece.origin;
      const describedBy=piece.origin.inherited?identities.map((_,position)=>({key:anchor,position})):
        identities?.map(slot=>descriptions?.get(slot)??null);
      const origin=describedBy?.some(Boolean)?{...piece.origin,describedBy}:piece.origin;
      const key=register(piece.call,piece.context,origin);
      if(piece.origin.anchor)anchors.set(piece,key);
      if(introduces!==undefined&&identities?.[introduces]!=null)
        descriptions?.set(identities[introduces],{key,position:introduces});
      const elements=piece.realized&&piece.parts.map(part=>{
        if(typeof part==='string')return part;
        const text=emit(part,piece);
        return text?'<span data-argument="'+part.position+'">'+text+'</span>':'';
      });
      const join=parts=>parts.filter(Boolean).join(piece.separator);
      const content=!elements?piece.text:piece.detailFrom===undefined?join(elements):
        join(elements.slice(0,piece.detailFrom))+'<small>'+join(elements.slice(piece.detailFrom))+'</small>';
      return '<a class="predicate" data-call="'+key+'" href="#call-'+key+'">'+content+'</a>';
    }
    // In a short time range there is no separate word for "exists".
    // Keep the quantifier inspector on the visible endpoint. Its
    // neighbouring preposition still opens the comparison inspector.
    if(annotate&&piece.rangeAnchor)
      ranges.set(piece.rangeAnchor,outer.length?{...piece,outer}:piece);
    const locals=declarations(piece);
    const inner=locals.length?outer.concat(locals):outer;
    // The spoken subject belongs to this description or coordination.
    // Later branches can use the same binding without referring back to it.
    if(piece.kind==='relative'||piece.sharedSubject!==undefined)descriptions=new Map(descriptions);
    // The bound completes the heading above an aggregate’s filters.
    // Render in source order so the items keep the local bindings and the
    // comparison stays outside it. Delay only the colon and list markup.
    if(piece.filterList)filterLists.set(piece.filterList,null);
    const parts=piece.parts.map(part=>{
      const text=emit(part,piece,part.indicator===undefined?inner:outer,anchor,descriptions);
      if(part.origin?.anchor)anchor=anchors.get(part);
      return text;
    });
    if(filterLists.has(piece))filterLists.set(piece,parts.splice(1).join(''));
    if(piece.filterList)parts.push(filterLists.get(piece.filterList));
    const content=parts.join('');
    const range=ranges.get(piece);
    if(range)return emit(cue(content),range);
    return piece.cell?emit(cue(content),piece,outer):content;
  }
  return emit(phrase);
}

// Rebracketing adjoining conjunctions or disjunctions is allowed.
// No commutation, distribution, duplicate elimination or renaming.
function sameExpression(left,right) {
  if(!Array.isArray(left)||!Array.isArray(right))return left===right;
  if(left.length!==right.length)return false;
  const kind=left[0];
  if(left.length===3&&(kind==='and'||kind==='or')&&right[0]===kind){
    const terms=(expr,out=[])=>{
      if(expr[0]===kind){
        terms(expr[1],out);
        terms(expr[2],out);
      }else out.push(expr);
      return out;
    };
    const xs=terms(left),ys=terms(right);
    return xs.length===ys.length&&xs.every((x,i)=>sameExpression(x,ys[i]));
  }
  return left.every((x,i)=>sameExpression(x,right[i]));
}

// The ordered fields shown by the inspector must name exactly the bindings
// used in the sentence, even when it mentions them in a different order.
function traced(node,visible,bindings){
  const {origin,context}=node;
  if(!origin||context?.length!==visible.length||!visible.every((slot,i)=>
    context[i][0]===bindings[slot].variable&&context[i][1]===bindings[slot].sort))return false;
  const args=node.parts.filter(p=>p.kind);
  if(node.call?.[0]!=='call'||node.call[1]!==node.value||node.call[2]?.length!==args.length)return false;
  if(node.realized&&origin.mentions?.length!==args.length)return false;
  const {syntax}=origin;
  if(syntax&&(!node.realized||!syntax.word||!node.parts.includes(esc(syntax.word))||
     !args.some(x=>x.position===syntax.subject)))return false;
  return args.length===origin.identities?.length&&args.length===origin.slots?.length&&
    args.every((p,i)=>{
      const slot=p.kind==='role'?p.slot:null;
      const position=node.realized?p.position:i;
      const source=node.call[2][position];
      if(node.realized){
        const text=origin.mentions[position];
        const hidden=origin.implicit===position||!!origin.syntax?.relative&&origin.syntax.subject===position;
        if(typeof text!=='string'||p.parts.length!==1||p.parts[0]!==esc(text)||
           (text==='')!==hidden||hidden&&slot===null)return false;
      }
      return source?.[0]===p.kind&&source[1]===p.value&&origin.identities[position]===slot&&
        origin.slots[position]===(slot===null?null:visible.indexOf(slot));
    });
}

// A coordinated predicate may borrow precisely the subject spoken in
// the first conjunct or alternative. The field number need not agree.
function subjectMatches(origin,shared,anchor){
  const {syntax,implicit,introduces,identities,mentions}=origin;
  if(syntax?.relative||origin.wording?.kind==='relative'){
    const position=syntax?.relative?syntax.subject:implicit;
    return !shared&&anchor&&identities[position]!=null&&identities[position]===anchor.identities[anchor.introduces];
  }
  if(!shared)return !syntax||(implicit===undefined&&introduces===undefined);
  const position=syntax?.subject;
  if(position===undefined||identities[position]!==shared.slot)return false;
  return shared.first?introduces===position&&implicit===undefined&&!!mentions?.[position]:
    introduces===undefined&&implicit===position&&mentions?.[position]==='';
}

// Identically spelled variables in sibling scopes are distinct. Formula
// equality alone cannot detect a misplaced reference between those scopes.
function scoped(phrase){
  const {bindings,witnessSlot}=phrase;
  if(!bindings.every((b,i)=>b.slot===i))return false;
  const top=bindings.filter(b=>!b.outer).map(b=>b.slot);
  const seen=new Set(top);
  // The reader may introduce a clause witness after independent conjuncts.
  // Its syntactic scope in the book still covers the entire clause. Check
  // that the shorter spoken scope actually includes all of its uses.
  let introduced=false;
  function visit(node,visible,inside=false,positive=true,anchor,shared){
    if(shared&&node.kind!=='call'&&node.kind!=='not')return false;
    if(node.kind==='role'){
      return (inside||node.slot!==witnessSlot)&&visible.includes(node.slot)&&
        bindings[node.slot]?.variable===node.value;
    }
    if(node.kind==='witness'){
      if(!positive||introduced||node.slot!==witnessSlot||bindings[node.slot]?.scope!=='witness')return false;
      introduced=inside=true;
    }
    if(node.kind==='call'){
      if(!traced(node,visible,bindings))return false;
      if(!subjectMatches(node.origin,shared,anchor))return false;
      if(node.origin.inherited&&(!anchor||node.origin.implicit!==anchor.introduces||
        !sameExpression(node.origin.identities,anchor.identities)))return false;
    }
    for(const [i,field] of declarations(node).entries()){
      const slot=node.kind==='sum'?node.slots[i]:node.slot;
      const b=bindings[slot];
      if(!b||seen.has(slot)||b.scope!==node.kind||!sameExpression(b.outer,visible)||
          !sameExpression(field,[b.variable,b.sort]))return false;
      seen.add(slot);
      visible=visible.concat(slot);
    }
    // A spoken topic is outside the formula. It must supply the entire
    // ordered argument list of every item, including a negated item.
    const topics=node.parts.filter(p=>p.topicSlot!==undefined);
    if(node.topic||topics.length){
      if(!node.topic||!topics.length||!['and','or'].includes(node.kind)||
         topics.some(p=>!visible.includes(p.topicSlot)||!p.text))return false;
      const slots=topics.map(p=>p.topicSlot);
      for(const part of node.parts.filter(p=>p.kind)){
        const call=part.kind==='not'?part.parts.find(p=>p.kind):part;
        if(call?.kind!=='call'||call.realized||!sameExpression(call.origin.identities,slots))return false;
      }
    }
    const conjunct=positive&&(node.kind==='clause'||node.kind==='and');
    const slot=node.sharedSubject;
    if(slot!==undefined&&(!['and','or'].includes(node.kind)||!visible.includes(slot)))return false;
    let first=true;
    for(const part of node.parts){
      if(!part.kind)continue;
      const borrow=slot!==undefined?{slot,first}:node.kind==='not'?shared:undefined;
      if(!visit(part,visible,inside,conjunct,anchor,borrow))return false;
      first=false;
      if(part.origin?.anchor){
        if(node.kind!=='relative'||part.origin.introduces===undefined)return false;
        anchor=part.origin;
      }
    }
    return true;
  }
  return visit(phrase,top)&&seen.size===bindings.length&&(introduced===(witnessSlot!==undefined));
}

export function matchesClause(phrase,clause) {
  if(phrase?.kind!=='clause'||!scoped(phrase))return false;
  const result=meaning(phrase);
  return sameExpression(result.witnesses,clause.witnesses)&&sameExpression(result.body,clause.body);
}
