# Hereby reader

Run `python3 -B pack_reader.py reader.pyz` to package the offline renderer, then `python3 -B reader.pyz publication.json --out index.html`. Run `python3 -B publish_book.py BOOK --law PATH --out publication.json` to export a book with Hereby. The bundled runtime and renderer come from Hereby revision `20dcd40`.

## Rule fragments

`register/structure.js` renders the trees returned by `law structure BOOK`. Supply operator words and a callback that registers each occurrence with its ordered arguments and surrounding bindings. The callback returns an integer key. The host can then attach local definition links, distinguish external calls and present its own inspection panel. This path needs no evaluator, evidence or case roster. Serve it as an ES module.

### Hebrew reading style

`register/hebrew.js` takes the parsed declarations and optional lexical data. It needs no source quotation, case facts or book ID. The host selects any vocabulary. Bind terms by relation identity and ordered sorts. The grammatical subject, inflected words and namespace conventions are presentation data. The tree determines polarity, grouping and whether a noun can introduce the other conjuncts.

`sharedFrame` factors out a repeated tuple only for one unguarded clause whose leaves use exactly the heading roles in the same order and with the same sorts. Constants, unknown calls and negated groups keep the explicit rendering. For different ordered subsets of the heading the reader names the participants again. Each typed phrase pattern must use every slot exactly once. For example, a two-place predicate may present the second participant before the first. The inspector still receives the original call. A negated group is never treated as a list of independent negative calls. The exclusion form needs a positive description of a person and individually negated class nouns on that same participant.

When a type repeats or a clause binds a witness, `boundFrame` instead
keeps every argument. Each mention points to a slot in the heading followed
by the witnesses. Sorts are checked against the called predicate in call
order. The Hebrew renderer distinguishes repeated types by their variable
names. Two slots can denote one individual. Only an explicit equality or
its negation asserts identity or difference. Witnesses stay under one
existential binder across the whole clause. A missing phrase pattern falls
back to an ordered argument list. Conflicting binders and unused witnesses
keep the explicit rendering.

For conditions on one shared tuple, the Hebrew reader can state the scope of
negation once above a list. A conjunction of negative calls excludes every
item. A disjunction of negative calls requires at least one item to fail.
Only a final run of exclusions in a top-level conjunction can be introduced
as a proviso. Each item retains its negative polarity in the inspector.
Names with an internal alternative stay atomic. A small verb vocabulary
allows direct negation in simple past-tense phrases. Other unfamiliar
fragments keep a quoted condition name.

For a rule with several clauses, call `alternatives(rule, lex, register)`.
Its `lead` introduces `items` in the original clause order. Associate each
item with its own label and citations. The callback receives the zero-based
clause index in `origin.clause`. A disjunction inside one clause remains
inside its item. If each clause equates the only role with a constant, the
items instead enumerate those constants, retaining repetitions. All branches
must qualify before any call is registered.

Returning null means the host should render the explicit tree. Keep the original nodes for inspection in both modes.

Run `node register/check.mjs` with Node 22. It checks a new vocabulary, alternatives in either order, lexical disjunction and conditions that must stay explicit.
