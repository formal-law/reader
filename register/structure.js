// Render only syntax. A lexical identifier may contain a word like "or".
// Its display text is always a single call, even in the simplified style.
export const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
export const name = s => '<bdi>'+escape(s.replaceAll('_',' '))+'</bdi>';
export const bind = ([x,s]) => name(s)+(x?' <bdi class="variable">'+escape(x)+'</bdi>':'');
export const bindings = xs => xs.map(bind).join(', ');

export function printer(words, register, binderKey, operatorKey) {
  function expr(node, context, parent='') {
    const [kind,a,b,c,d] = node;
    const inner = n => expr(n,context,kind);
    const operator=text=>{
      const key=operatorKey?.(node,context);
      return Number.isSafeInteger(key)?'<strong data-logic="'+key+'" role="button" tabindex="0">'+
        escape(text)+'</strong>':escape(text);
    };
    const op = k => {
      const key=k===kind&&['some','every','count','sum'].includes(kind)?binderKey?.(node):null;
      const mark=Number.isSafeInteger(key)?' data-binder="'+key+'"':'';
      return '<strong'+mark+'>'+escape(words[k])+'</strong>';
    };
    const scope = n => '('+inner(n)+')';
    const bound = (vars, body) => '('+expr(body,context.concat(vars))+')';
    switch(kind) {
      case 'call': {
        const key = register?.(node,context);
        const argument=(term,i)=>register?'<span data-argument="'+i+'">'+inner(term)+'</span>':inner(term);
        const args = b.length ? '<span class="args"> ('+b.map(argument).join(', ')+')</span>' : '';
        if(!register)return name(a)+args;
        return '<a class="predicate" data-call="'+key+'" href="#call-'+key+'">'+name(a)+args+'</a>';
      }
      case 'role': return '<bdi class="variable">'+escape(a)+'</bdi>';
      case 'value': return '<bdi class="constant">'+escape(a)+'</bdi>';
      case 'and': case 'or': {
        const text = inner(a)+' '+op(kind)+' '+inner(b);
        return parent && parent!==kind && ['and','or'].includes(parent)?'('+text+')':text;
      }
      case 'not': return op(kind)+' '+(a[0]==='call'?inner(a):scope(a));
      case 'equal': return inner(a)+' '+operator('=')+' '+inner(b);
      case 'compare': return inner(b)+' '+operator(words[a])+' '+inner(c);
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
        return '('+inner(a)+' '+operator(words[kind])+' '+inner(b)+')';
      default: throw Error('Unknown syntax node '+kind);
    }
  }
  return expr;
}

export {clausePlan, sharedFrame, relativeSubject} from './plan.js';
