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
  const descriptions=new Map();
  function emit(piece,parent,outer=[]) {
    if(typeof piece==='string')return piece;
    if(piece.indicator!==undefined){
      const compare=parent.kind==='compare'?' data-comparison="'+
        ({'<':'&lt;','>':'&gt;','≤':'≤','≥':'≥','=':'='})[parent.value]+'"':'';
      const key=annotate?.(outer.length?{...parent,outer}:parent,piece.indicator);
      const target=Number.isSafeInteger(key)?' data-logic="'+key+'" role="button" tabindex="0"':'';
      return '<strong'+compare+target+'>'+piece.indicator+'</strong>';
    }
    if(piece.kind==='call'){
      const {identities,introduces}=piece.origin;
      const describedBy=identities?.map(slot=>descriptions.get(slot)??null);
      const origin=describedBy?.some(Boolean)?{...piece.origin,describedBy}:piece.origin;
      const key=register(piece.call,piece.context,origin);
      if(introduces!==undefined&&identities?.[introduces]!=null)
        descriptions.set(identities[introduces],{key,position:introduces});
      const content=piece.realized?piece.parts.map(part=>{
        if(typeof part==='string')return part;
        const text=emit(part,piece);
        return text?'<span data-argument="'+part.position+'">'+text+'</span>':'';
      }).filter(Boolean).join(piece.separator):piece.text;
      return '<a class="predicate" data-call="'+key+'" href="#call-'+key+'">'+content+'</a>'+(piece.after||'');
    }
    const locals=declarations(piece);
    const inner=locals.length?outer.concat(locals):outer;
    const content=piece.parts.map(part=>emit(part,piece,part.indicator===undefined?inner:outer)).join('');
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

// Identically spelled variables in sibling scopes are distinct. Formula
// equality alone cannot detect a misplaced reference between those scopes.
function scoped(phrase){
  const {bindings}=phrase;
  if(!bindings.some(b=>b.outer))return true;
  const top=bindings.filter(b=>!b.outer).map(b=>b.slot);
  const seen=new Set(top);
  function visit(node,visible){
    if(node.kind==='role'){
      return visible.includes(node.slot)&&bindings[node.slot]?.variable===node.value;
    }
    for(const [i,field] of declarations(node).entries()){
      const slot=node.kind==='sum'?node.slots[i]:node.slot;
      const b=bindings[slot];
      if(!b||seen.has(slot)||b.scope!==node.kind||!sameExpression(b.outer,visible)||
          !sameExpression(field,[b.variable,b.sort]))return false;
      seen.add(slot);
      visible=visible.concat(slot);
    }
    return node.parts.every(x=>!x.kind||visit(x,visible));
  }
  return visit(phrase,top)&&seen.size===bindings.length;
}

export function matchesClause(phrase,clause) {
  if(phrase?.kind!=='clause'||!scoped(phrase))return false;
  const result=meaning(phrase);
  return sameExpression(result.witnesses,clause.witnesses)&&sameExpression(result.body,clause.body);
}
