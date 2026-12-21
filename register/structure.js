// Render only syntax. A lexical identifier may contain a word like "or".
// Its display text is always a single call, even in the simplified style.
export const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
export const name = s => '<bdi>'+escape(s.replaceAll('_',' '))+'</bdi>';
export const bind = ([x,s]) => name(s)+(x?' <bdi class="variable">'+escape(x)+'</bdi>':'');
export const bindings = xs => xs.map(bind).join(', ');

export function printer(words, register) {
  function expr(node, context, parent='') {
    const [kind,a,b,c,d] = node;
    const inner = n => expr(n,context,kind);
    const op = k => '<strong>'+escape(words[k])+'</strong>';
    const scope = n => '('+inner(n)+')';
    const bound = (vars, body) => '('+expr(body,context.concat(vars))+')';
    switch(kind) {
      case 'call': {
        const key = register(node,context);
        const args = b.length ? '<span class="args"> ('+b.map(inner).join(', ')+')</span>' : '';
        return '<a class="predicate" data-call="'+key+'" href="#call-'+key+'">'+name(a)+args+'</a>';
      }
      case 'role': return '<bdi class="variable">'+escape(a)+'</bdi>';
      case 'value': return '<bdi class="constant">'+escape(a)+'</bdi>';
      case 'and': case 'or': {
        const text = inner(a)+' '+op(kind)+' '+inner(b);
        return parent && parent!==kind && ['and','or'].includes(parent)?'('+text+')':text;
      }
      case 'not': return op(kind)+' '+(a[0]==='call'?inner(a):scope(a));
      case 'equal': return inner(a)+' = '+inner(b);
      case 'compare': return inner(b)+' '+escape(words[a])+' '+inner(c);
      case 'every': case 'some': case 'count':
        return op(kind)+' '+bind([a,b])+' '+op('where')+' '+bound([[a,b]],c);
      case 'applies': return op(kind)+' «'+escape(a)+'» '+op('for')+' '+inner(b);
      case 'across': return op(a?'allRecords':'someRecords')+' '+
        (b===null?'':op('vary')+' '+b.map(inner).join(', ')+' ')+
        (d.length?op('matching')+' '+d.map(([x,y])=>inner(x)+' ↔ '+inner(y)).join(', ')+' ':'')+scope(c);
      case 'sum': return op(kind)+' '+bind(b)+' '+(a.length?op('for')+' '+bindings(a)+' ':'')+
        op('where')+' '+bound(a.concat([b]),c);
      case 'size': return op(kind)+' '+name(a);
      case 'measured': return escape(a)+' '+name(b);
      case 'add': case 'mul': case 'sub':
        return '('+inner(a)+' '+escape(words[kind])+' '+inner(b)+')';
      default: throw Error('Unknown syntax node '+kind);
    }
  }
  return expr;
}

// Project a call onto the ordered heading roles it uses. The short form
// requires every role. A subset has to be named explicitly by the renderer.
export function sharedFrame(rule, lookup, {subsets=false}={}) {
  if (rule.coverage || rule.clauses.length !== 1 || !rule.roles.length) return null;
  const sorts = rule.roles.map(([,s]) => s);
  if (new Set(sorts).size !== sorts.length) return null;
  const roles = rule.roles.map(([x]) => x);
  if (roles.includes("") || new Set(roles).size !== roles.length) return null;
  const clause = rule.clauses[0];
  if (clause.witnesses.length) return null;
  function visit(node) {
    const [op,a,b] = node;
    if (op === 'and' || op === 'or') {
      const left = visit(a), right = visit(b);
      if (!left || !right) return null;
      const parts = x => x.op === op ? x.parts : [x];
      return {op,parts:[...parts(left),...parts(right)]};
    }
    const call = op === 'not' ? a : node;
    if (call[0] !== 'call') return null;
    const [,predicate,args] = call;
    const fields = lookup(predicate)?.roles;
    if (!args.length || fields?.length !== args.length) return null;
    if (!subsets && args.length !== sorts.length) return null;
    const slots = args.map(([,x]) => roles.indexOf(x));
    if (!args.every(([kind],i) => kind === 'role' && slots[i] >= 0 &&
        (!i || slots[i-1] < slots[i]) && fields[i][1] === sorts[slots[i]])) return null;
    return {op,call,slots};
  }
  return visit(clause.body);
}
