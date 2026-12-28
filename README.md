# Hereby reader

Run `python3 -B pack_reader.py reader.pyz` to package the offline renderer, then `python3 -B reader.pyz publication.json --out index.html`. Run `python3 -B publish_book.py BOOK --law PATH --out publication.json` to export a book with Hereby. The bundled runtime and renderer match Hereby revision `2466c2a`.

In the collection, repeat `ask` in a book link to compare answers. For
example, `#inspection?ask=grant(port)&ask=rebate(port)` shows which
payments can be due together. Each row replays one possible case. In
`#filing?rule=credit.via&inspect=represents` expand the library fields
to compare the formal argument names with the local declaration.

## Rule fragments

`register/structure.js` renders the trees returned by `law structure BOOK`. Supply operator words and a callback that registers each occurrence with its ordered arguments and surrounding bindings. The callback returns an integer key. The host can then attach local definition links, distinguish external calls and present its own inspection panel. This path needs no evaluator, evidence or case roster. Serve it as an ES module.

### From a rule to a sentence

`clausePlan(rule, lookup)` in `register/structure.js` analyzes one clause
without looking at the language of the document. Each binding records its
sort, position, scope and occurrences. The tree keeps references to source
nodes, ordered argument slots and both operands of each comparison. A zero-place claim has no implied participant.
The frame specifies whether the heading tuple can be shared, only subsets
are used in order, or arguments must stay explicit. An unsupported clause
returns null before any occurrences are registered. This is a presentation
analysis of parsed syntax. It does not replace the book type checker.

`relativeSubject(plan)` finds a positive description of a local binding.
It must account for every visible role exactly once. One noun can carry
several conditions on this same binding. A conjunction may have independent
calls before this description. Moving the introduction past them is safe
only if they do not use the binding. The decoder separately checks that
the spoken scope includes all its uses and never crosses an alternative or
negation. A single condition can also introduce the witness by itself.

### What the renderer checks

The planner in `register/plan.js` resolves identities against the scope
of a clause. A language adapter builds a sentence from those bindings.
The sentence consists of literal wording, operator cues and structured
parts from `register/layout.js`. It can be inspected before producing HTML.
For example, a proviso has one required expression followed by the
excluded conditions. The same operator can be realized by different
words depending on the language.

`meaning(sentence)` expands the chosen sentence structure. The renderer
compares the resulting expression with the original clause **before**
registering any links. It accepts reassociation of adjacent conjunctions
or adjacent disjunctions, keeping order and multiplicity. It checks nested
connectives, signs, comparisons, arithmetic operands and local bindings.
A mismatch selects the explicit printer. A host can give `reading` and
`alternatives` a fourth callback to make the individual cues inspectable.
Every link is checked against its intended predicate, arguments and
lexical environment, even in a sentence with no nested quantifiers.

This checks the sentence structure. It cannot establish the accuracy of a
word, whether a pronoun sounds ambiguous to a human, or the fidelity of
the author's interpretation. Those require separate review. The same
distinction applies to the syntactic export and the executable book.

### Hebrew reading style

`register/hebrew.js` takes the parsed declarations and optional lexical data. It needs no source quotation, case facts or book ID. The host selects any vocabulary. Bind terms by relation identity and ordered sorts. The grammatical subject, inflected words and namespace conventions are presentation data. The tree determines polarity, grouping and whether a noun can introduce the other conjuncts.

`sharedFrame` factors out a repeated tuple only for one unguarded clause whose leaves use exactly the heading roles in the same order and with the same sorts. A constant argument always retains its identity. Unknown calls keep the explicit rendering. For different ordered subsets of the heading the reader names the participants again. Each typed phrase pattern must use every slot exactly once. For example, a two-place predicate may present the second participant before the first. The inspector still receives the original call. A negated group is never treated as a list of independent negative calls. The exclusion form needs a positive description of a person and individually negated class nouns on that same participant.

When a type repeats or a clause binds a witness, the explicit frame
keeps every argument. Each mention points to a slot in the heading followed
by the witnesses. Sorts are checked against the called predicate in call
order. The Hebrew renderer distinguishes repeated types by their variable
names. Two slots can denote one individual. Only an explicit equality or
its negation asserts identity or difference. Witnesses stay under one
existential binder across the whole clause. A missing phrase pattern falls
back to an ordered argument list. Conflicting binders and unused witnesses
keep the explicit rendering.

In lexical data a `nominal` or `relative` entry gives the one-based
`slot` of the grammatical subject and `text` with a placeholder for each
remaining argument. This slot must match the shared binding at that call
site. A comparison keeps the original operand order, arithmetic grouping
and exact numeral strings. Calendar wording requires a sort explicitly
listed in the vocabulary's `calendar` array and a valid Gregorian YYYYMMDD
literal. This convention supplies no date arithmetic or deadline policy.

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

Run `node register/check.mjs` and `node register/check-layout.mjs` with Node 22. The suite checks altered grouping, changed polarity, arithmetic mutations, a new vocabulary, alternatives in either order, lexical disjunction and conditions that must stay explicit.

A host may supply a cardinality analysis as the third argument to
`lexicon(doc, dictionary, analyzeKeys)`. A nominal with a reviewed
`definite` variant can then use it when the subject slot is total and
single-valued for the other arguments. The grammar preserves the original
existential structure. The annotation on the noun includes the assumption
index so the host can offer a direct link. Absent this analysis or if only
an upper bound is available, the indefinite reading remains.

### Hebrew prose for unannotated declarations

Enable `prose: true` in the Hebrew vocabulary to use `register/prose.js`.
Authored words have priority. The additional grammar considers the printed
name, the types of the arguments, their positions and polarity. It can
identify the request and the applicant in either order, qualify an event
by its date and name a duration. An interval needs the same two endpoints
in all the comparisons. The shorter wording for an inclusive interval
cannot describe a strict boundary.

Set `topics: true` on `definition` when a bare definition name appears
as its own title. The sentence introduces a list of cumulative conditions
or alternatives once. A witness or negation keeps its own introduction.
An independent result sentence can follow the title directly.

With `conclusions: true`, a single definition can name the holder of a
post directly. The post and the office must refer to the same field.
They may share a time. A predicate keeps its link to the declaration,
and a named value keeps its equality test. A further condition, a
negation or an action by the officeholder requires a fuller reading.
An identity between two occurrences of the same binding can express
an unconditional rule. Two fields of the same type remain distinct.

A person's variable can have the same name as a condition about
that person. When no label is needed to distinguish people, the
Hebrew reading can say “the person is an inspector” and leave the
status to the test. This applies to a single person argument with
an optional time. Keep separate names for two people and check
the direction of relationships in the formal declaration.

Calendar comparisons recognize a year multiplied by 10000 in either
order for dates declared in `yearSpans`. The start of a day can be
compared with an instant declared in `orderedDays` at a scale of 100.
Only the appropriate half-open bounds can use start-of-period wording.
The inspector retains the factor order, literal offset and comparison.

The grammar treats a term with no suitable phrase as a named test.
A single trailing time can accompany the name. Smaller text lists the
remaining arguments in declaration order. The rendering
remains a hypothesis about the language. Recovering the original syntax
cannot certify the interpretation of a word or who did something.
Run `node register/check-prose.mjs` for examples of both outcomes.

### Agreement and argument order

A verb entry says which declared field supplies its grammatical subject.
A complement pairs a preposition with another field. Literal complements
such as a destination built into a predicate consume no fields. For example,
a predicate with fields `sender`, `item`, `recipient` may use

```js
const verb = {
  lemma:'מסר', tense:'past', subject:'sender',
  complements:[['את','item'], ['ל','recipient']]
};
```

Use this as `{verb}` under the predicate in its ordered sort frame. Named
fields are resolved against each declaration even if two sorts coincide.
Positions start at one. For positional references with repeated sorts,
supply the exact `columns` list of declared field names, including empty
names. For anonymous fields the vocabulary author is responsible for
the convention. No algorithm can detect two anonymous fields of the same
sort exchanging meanings while their declarations stay identical.

Supply a `nouns` dictionary keyed by the original sort. The agreement classes
`m`, `f`, `mp`, `fp` apply to common nouns. A noun requiring a different
spelling after a prefix can supply e.g.
`{agreement:'f', afterPrefix:'וועדה'}`. Agreement describes the language
of the noun. It makes no assertion about the sex of the referent.
`verbs.js` contains reviewed third-person past forms and singular present
and future forms. Missing agreement, a missing verb form, unsafe direction
or incomplete argument use restores the explicit arguments.

An inflected call retains its actual mentions in reading order. The
decoder reconstructs the argument order from those mentions. A shared
subject in a relative clause has an empty mention and the original
binding. The host receives `origin.mentions` in argument order and
`origin.syntax` with the subject index, agreement and tense. Both
`subject` in this callback and `data-argument` in HTML start at zero.
Run `node register/check-verbs.mjs` to check the tables and reversals.

### Optional verb suggestions

A vocabulary author can compare the tables against the generator in
[rootem](https://github.com/elazarg/rootem) with its `root_verb_tables`
submodule present. Use a trusted checkout. The following commands import
its Python code locally. Neither the published page nor the tests need it.

```sh
python3 -IB tools/review_verbs.py ../rootem
python3 -IB tools/review_verbs.py ../rootem --suggest ידע הפעיל
```

The first command shows disagreements and ambiguous candidates. The
second lists candidates for one root and binyan. Both leave the vocabulary
unchanged. Tested with rootem `e6955e5` and tables `798ddfe`. A unique
suggestion can still be wrong. For instance, on these versions the feminine
singular past of הודיע comes back as הודיע where the reader uses הודיעה.
The tool has no role in selecting the meaning, subject or tense of a call.

### Bindings inside conditions

`some` and `every` introduce a fresh slot in the plan, visible only in
their body. The context passed to the call inspector contains precisely
the enclosing bindings, including clause witnesses. The argument positions
in `origin.slots` index that context. Use `origin.identities` when linking
two mentions within the same clause. A clause-wide identifier distinguishes
even two sibling binders with the same spelling and sort. The decoder
checks these identities separately from its comparison of formulas.
Shadowing and unused bound variables select the explicit printer.

The Hebrew adapter may put consecutive existential variables in one
list. A negation governs the entire group. A positive call paired with
a bound on the value in its last position can introduce a value directly.
A value over a threshold can coexist with another value below it. The
existential remains in the expression and can be inspected. For a universal
with the two alternatives `not P(x) or Q(x)`, the adapter can print
“for every x, if P(x) then Q(x)”. This says nothing about the existence
of any x satisfying P. The inspector can use `origin.antecedent` and the
operator callback's `piece.outer` for enclosing quantifiers.

Run `node register/check-scope.mjs` to check mixed quantifiers, binder
capture, grouped negation, thresholds and universal conditions.

### One value satisfying several bounds

`boundedValue` groups a positive relation with consecutive literal
comparisons on the same local value. Both the clause witness and an
inline existential can introduce the value. Each comparison keeps its
operand order, operator and literal. A numeric range with contradictory
ends still shows both tests. If either date is invalid the whole range
retains its numeric reading. Separate existential choices stay separate.

A `nominal` can supply `quantity:{unit:'ימים'}` to name a measured
amount. A `quantity:{plural:'חברים'}` entry can instead describe how
many individuals there are. For this construction the reader requires
an upper bound of one count per key. The existential is still explicit.
The callback gives the assumption index in `origin.single`, separate
from the totality evidence needed for a definite description. Both
constructions leave singular and dual numerals to the ordinary display.
The unit word comes from the vocabulary. It does not check or convert
units in the book. Run `node register/check-bounds.mjs`.

### Participants and fixed values

`register/atom.js` assigns a position to each argument occurrence in a
lexical pattern, an inflected clause or an explicit argument list.
Slots in the calling clause and positions in the called relation are
different. In `sent(x,item,x)` the two mentions of x have distinct
positions and the same slot. A constant has position and value, with
`null` as its slot. Reversing arguments or changing a constant can
therefore invalidate a sentence independently of its wording.

In the explicit printer, supplying a registration callback also marks
each argument with its zero-based `data-argument` position. Use the
original syntax node supplied to that callback to locate the call in
the rule. A phrase and its explicit rendering can then point to the
same argument even when they print the arguments in different orders.
In a shortened phrase an argument can be implicit. In that case link
the whole occurrence and select the position in its explanation.

When only a subset of a heading with distinct sorts is used in a call,
the Hebrew adapter can list them after לגבי. Each visible noun belongs
to that call, with its own argument index. The adapter uses a definite
article only with a known noun form for an already bound participant.
The construction supplies no agent or direction. Calls involving a
constant, a local witness or a repeated sort keep their ordered list
unless another checked lexical construction applies.

An operator callback receives `piece.source` for a comparison, arithmetic
operation or identity test, including an identity printed as one name in
a list. A negative identity can point to the whole negation. Its inner
equality holds the two operands. A host can pass a fourth argument
`operatorKey(node, context)` to the explicit printer. Returning an integer
marks that operator with a keyboard-accessible `data-logic` key. Both
callbacks point into the parsed syntax even if two tests have identical
operands and spelling. The decoder still rebuilds the expression from
the sentence and checks it independently of these links.

A proper name needs a sort and a value in the host vocabulary. For
example `values:{Authority:{Police:{text:'משטרת ישראל',agreement:'f'}}}`
allows the authority to be realized in a verb frame. A fixed destination
in a lexical entry alone is still part of the predicate. It cannot be
selected as a participant of the rule.

Separate grounds can use different local variables, including two
independent variables with identical names. The heading keeps stable
labels for its arguments across those grounds. A call receives the
environment of its own ground only.

### Schedules

A host can opt in with
`alternatives(rule, lex, register, annotate, {tables:true})`. A regular
schedule returns `headings` and ordered rows in `items`. Each row has
`cells` and an optional `condition`, all rendered fragments. If there are
no headings, items remain the alternative fragments. Keep the row's
condition next to its cells and associate it with its own ground and source.

`tablePlan` requires at least three alternatives with at least two heading
fields. Every alternative must start with one literal comparison for
each field, in the same order and with the same operators. Clause witnesses,
disjunctions in those positions and changes of field order keep the list
view. Each cell retains its comparison for inspection even if its operator
moves into the column heading. The remaining tests are a conjunction on
that row. Duplicate rows, labels and original order survive. The adapter
can group digits on explicitly chosen sorts via `groupDigits`, without
converting the strings to floating point. Run `node register/check-schedule.mjs`.

### Amounts and populations

A `count` binds a value of one sort inside its condition. The adapter can
use a lexical `counted` noun with a one-based `slot` and a `text` pattern
for the remaining positions. For example `{slot:1,text:'בעלי ה{2}'}`
can label the people counted by a direct call about an account. The
counted argument must occur once in that position. A different population
or a compound condition retains the explicit counting scope.

A `sum` keeps the complete ordered list of local bindings. Every satisfying
tuple contributes its last value once. Distinct tuples with equal amounts
are still distinct. The renderer also keeps `size`, measured literals and
all operand order and grouping. `node register/check-quantities.mjs` checks
these cases, including nested scopes and a change of the amount field.

### Definitions, applicability and alternatives

Use `definition(rule, lex, register, annotate, options)` for a complete
definition. A successful result has an optional `coverage` fragment plus
either `text` or `groups`. Display the coverage separately. It specifies
where to consult the clauses. Elsewhere a provider supplies the answer
about that tuple. The older body-only functions decline a guarded rule.
No links are registered until all branches and the guard have been checked.

Enable `options.conclusions` if the host can print a structured heading.
An optional `conclusion` uses the same positive verb, classification or
phrase pattern as a call. Its `parts` are strings and mentions in reading
order. Escape the strings and each mention's `text` for HTML and join
with `separator`. A mention identifies its zero-based `position` in the
signature, `variable` and `sort`. Use that position to find the binder in
the occurrence index. Each declared field must appear exactly once.
A heading introduces fields, so it adds no call to the rule. Guards,
membership lists and tables retain their own introductions. An explicit
list after לעניין marks each name with `data-heading-field` using the
same positions. Local variables never acquire these markers.

In a full Hebrew `pattern` or `negativePattern`, a slot can request a
form from the noun vocabulary. For instance, `{p:topic} הגיש בקשה {c:ל}`
can introduce אדם and later resume it as האדם. The committee ועדה
appears as לוועדה. Use `definite` for a definite noun in either position.
Prepositions and את belong to the whole mention. A label such as אדם ב׳
already identifies its referent and gets no article. An unavailable
form disables the phrase. Bare slots retain the printed role name.
The [conclusion checks](register/check-conclusions.mjs) swap field
order, damage links, change noun features and test separate grounds.

`applies` selects one labelled ground, whose identity reaches the inspector
as `origin.appliedGround`. `across` retains the quantifier, the source cells
or whole-record scope, and each ordered pair of reports. `origin.purpose`
distinguishes a source, a current report and an alternative report.
Matching can compare different questions. An empty set of matches
satisfies the universal and fails the existential. Run
`node register/check-alternatives.mjs` to exercise these distinctions.

### Trying a new corpus

```sh
law structure BOOK | node tools/check_structure.mjs --strict
node tools/check_structure.mjs exports/*.json.gz
```

The check runs with no book vocabulary. It compares the ordered calls,
lexical environments, coverage and clause locations against the explicit
printer. It also checks the link order and the identity of the original
syntax nodes. To require a structured sentence for every definition use
`--strict`. Otherwise the tool reports each fallback and continues.
A successful run measures structural coverage only. It neither translates
identifiers nor checks the phrasing of the text.

### Compare with controlled publication

Run `node tools/check_projection.mjs collection.json` with a collection
exported by Hereby's `views/audit.py --export`. The test associates each
call in a fragment with a single occurrence in [reading.mjs](reading.mjs)
and resolves each variable in the active scope. It checks the same
occurrences against every controlled language and style using
[wording.mjs](wording.mjs). A question evaluated in two records must
have two addresses, even when the page prints a single phrase. Whether
a description of evidence mentions a further claim is a choice in the
controlled vocabulary. It introduces no test in the fragment.

The report counts definitions accepted by the Hebrew sentence planner,
including those with literal predicate names, separately from whole
definitions requiring the explicit printer. Neither count measures
fluency. A checked publication must keep the Hereby rule tree alongside
its words for this comparison.

The controlled reader can also compose whole provisions from named
vocabulary, optional noun forms and restricted relative clauses. Its
[planner](provision.mjs) reconstructs the ordered arguments from the
proposed dependencies. The [language adapters](realization.mjs) choose
the surface forms. When a positive condition binds a role to a name,
[a separate check](identity.mjs) follows the equality from every use,
including the heading. The comparison also checks the occurrence links
after these transformations. A fragment does not need these additional
forms to be readable.

An edition can introduce a [witness](introductions.mjs) in a phrase
or in a verb. A verb needs a declared actor and event. Later descriptions
and a pair of alternative directions must refer to the same event.
In a [table of cases](classification.mjs) the value of a field can supply
the caption. The reader checks each assignment against the corresponding
role and can show the result in signature order.

Section locations are separate from this grammar. A publication can
attach one source paragraph to several grounds, or provide several
passages for a heading. Select a number in **Explain** to read its
source. The [publisher guide](https://github.com/formal-law/hereby/blob/2466c2a/views/interface.md)
describes the citation and vocabulary fields.

### Lexical choices and references

Declare technical prefixes in the book's optional `namespace` array.
Include the literal separator in each entry, for example `["A_", "B_"]`.
A name with two matching prefixes keeps its original spelling. Existing
regular expressions also work. Only declared symbols can be abbreviated.
The lookup key and the slot order always come from the original tree.

Display names are resolved across the whole edition. Keep the spelling of
an existing identifier, including an external reference. Give a reviewed
label precedence over an abbreviation and a single definition precedence
over unlabelled inputs. For remaining collisions a host may supply
`qualify(text, section)`. The renderer uses it only for a definition whose
grounds all identify the same single, known section. If that display name
is also ambiguous, retain the distinguishing name from the book. The
wording metadata records the section when it was used. The same collision
check applies independently to sort aliases. See
`node register/check-vocabulary.mjs`.

`register/vocabulary.js` indexes entries by predicate and declared field
sorts. A template may contain named fields such as
`{sender} שלח ל{recipient}`. It follows those fields even if the declaration
switches their order. Numbers such as `{1}` index fields from one. When
a sort repeats, numbers require a `columns` list containing the complete
sequence of field names, including an empty string for each unnamed
field. The same rule applies to the omitted slot of a relative, nominal
or counted noun. A changed convention, missing argument, repeated field
or missing placeholder disables that construction. See
`node register/check-vocabulary.mjs`.

The callback's `origin.wording` carries the chosen construction and its
source. An identifier from the syntax, a shortened name, a lexical pattern
and an inflected verb can all have the same meaning. Vocabulary entries
can have a `source` such as `shared` or `book`. In a verb frame,
`origin.syntax.fixed` lists the literal complements with no argument.
A role filled with a proper name still occupies an argument position.

Where a noun introduces a variable the callback marks its zero-based
position in `origin.introduces`. For a later occurrence in that sentence
`origin.describedBy[i]` can give the earlier callback's `key` and the
argument `position` introducing argument i. Null entries have no such
description. The reference uses the actual binding in the sentence.
Callback keys are local to the rendered document.

### Descriptions of one witness

An optional `head` on a `nominal` selects the noun used to describe
the witness. For instance a term for a representative can name the file
explicitly and realize the representative as the noun. A second relation
can supply a `qualifier` with the same `head` and a `text` such as
מטעם הרשות. Its `form` is either `phrase` for a following modifier or
`clause` for a predicate of that noun. The author vouches for grammatical
compatibility and the meaning of the words. The renderer requires distinct
sorts and the very same ordered bindings. It may then coordinate alternative
phrases under the original disjunction and name the participants once.
The operator has its own link. Each alternative has independent links to
the noun's argument positions in `origin.describedBy`.

An entry's optional `embedded` list marks words such as the donor in a
predicate about a transaction. Matching literal fragments are reported in
`origin.wording.fixed`. A field filled with the same spelling never supplies
this mark. The list does not add a person to the model or assert that the
same person must fill any other role. See `node register/check-descriptions.mjs`
for an independent vocabulary and changes that prohibit sharing.

### Whole statements in a context

`statements(sort, entries, contexts)` creates a vocabulary layer for
single-argument assertions. An entry gives a positive expression and an
optional direct negative. A context is a caller name mapped to replacement
entries. The caller's wording replaces the entire pair, so an unavailable
negative is expressed by negating that caller's positive statement. This
can change neither the predicate nor its arguments.

The Hebrew adapter may omit the argument only for a call about the sole
heading variable, with no second visible variable of that sort. It can
coordinate short statements of one logical kind. Lists keep internal
alternatives separate from the connective between calls. The adapter
leaves the identities of any people named within the statement to the
formalization. A word inside the phrase cannot supply an extra field.

`lex.statement(id)` returns the base reading. Supply a calling predicate
as a second argument for a contextual reading. `lex.contexts(id)` lists
those variants. When a statement uses one, `origin.wording.caller` and
`origin.wording.base` allow a host to show the ordinary interpretation
too. Run `node register/check-statements.mjs` to exercise this boundary.

### Shared Hebrew terms

A host can use `composeVocabulary(['shared',hebrewTerms],['book',local])`
with the optional vocabulary in `register/hebrew-terms.js`. The shared
terms apply to the listed spellings and signatures only. The host chooses
whether those conventions fit the book. A local entry replaces the entire
sense of that predicate. The other entries remain available.

A unary predicate may name a `classNoun` or an `adjective`. The grammar
supplies the subject, pronoun or negation according to its noun class.
For example, the same framework renders החברה אינה ממשלתית and
האדם הוא עובד מדינה. A short conjunction or disjunction can share its
grammatical subject when every position refers to that one binding. Each
negative predicate retains its own negation. Merely taking an argument
of type person does not make a rule a definition of a kind of person.
Run `node register/check-classes.mjs` for mixed signs, repeated sorts,
changes of subject and local vocabulary overrides.

Two or three short verb phrases can also share a subject. For example,
in הוועדה חתמה על המסמך ולא אישרה את המסמך the committee signs but
does not approve. The two declarations can put the committee in different
fields. Each verb selects its own field. The clause must bind both to
the same variable. A competing participant on the same carrier keeps
both subjects explicit. The reader never infers that a second action was
performed by the first actor from the wording alone.

The layout records the shared slot, the visible introduction and each
omitted field. The decoder compares the printed field spans with the
corresponding mentions and checks that each omitted subject refers to
that introduction inside the same conjunction or disjunction. The
inspector can follow `origin.describedBy` back to the first call.
The link ends with the group, even when a later condition uses the same
variable. Run `node register/check-verbs.mjs` for field reversals, both
connectives and all four sign combinations.

### Keeping one witness or two

Both renderers use `subjects.mjs`. A person who visits a site and
signs its report is one witness. Someone visiting and someone signing
is a different condition. The planner restores the missing subject of
each verb at the field specified for that predicate, then compares the
result with the original clause and witness list. The register
adapter uses its inflection and noun vocabulary for the words. The
collection uses the controlled dictionary and a checked subject field.
An unknown form or competing reference keeps both participants visible.

Run `node register/check-verbs.mjs` to exercise a committee in different
argument positions, two local choices and a competing participant.

### Linking separate choices

The visible variables of a condition determine when repeated type
names need distinguishing labels. Two disjoint scopes can each introduce
“a person”. The two slots remain distinct even if the author uses the
same variable name twice. A host can find the original node of a
quantifier through the operator callback's `piece.source`.
For the explicit printer an optional third argument, `binderKey(node)`,
can supply an integer `data-binder` key for an individual binder.
Keep these keys local to the appropriate clause and edition.

### Declared types and named values

The optional `types` index in `hereby.structure/1` supplies explicit
rosters, role carriers, kinds, units, axes and relation categories.
`register/declarations.js` keeps an unavailable domain distinct from
an empty roster. The reader can use a common carrier for identity
tests and the name of a fixed individual. Argument matching still
checks each declared role in order. Conflicting declarations disable
shortcuts that rely on them. The syntax check alone cannot validate
a book or establish its legal effect.

An entry may specify `requiresCategory`. For example an event phrasing
can require the explicit category `Event`. If it is absent or different,
the reader leaves that phrasing out. This category is independent of
the grammatical `classNoun`, `adjective` and `verb` entries.

The operator callback exposes `member.sort` and `member.value` for
an identity test with a fixed value, including one member of a list.
A typed name also carries the vocabulary source in `member.wording`.
The reader can list alternatives for one variable or exclude a list of
values for it. Each member expands to its own test with its original
operand order and sign. Run `node register/check-declarations.mjs`.

## Time and quantities in Hebrew

A host can supply time sorts, count nouns and duration units alongside the vocabulary. A pattern can refer to a specific time with `{2:at}` and a duration with `{count:duration}`. The latter requires a registered unit and retains the literal count or a reference to the declared variable. A pair of dates of the same sort needs named fields or an explicit column convention. A single-ground definition can give an unambiguous heading variable a more specific label with `fields`. Run `node register/check-time.mjs` for the binding and negation checks.

With `prose` enabled, a known field name can supply agreement and the definite article in a two-noun construct. Explicit vocabulary takes precedence. A list of named tests can state its participants once if each test refers to the same bindings in the same order. Constants and ambiguous pairs keep their own argument lists.

The adapter can express a time choice as an event with one or two bounds. The event and comparisons must account for every use of that choice. Negation covers the entire interval. The endpoint opens the time choice in the inspector and the preposition opens the original comparison. A host that uses eight-digit dates can opt specific calendar sorts into `yearSpans`. This recognizes exact multiples of 10,000 added to a date and valid month-day offsets from a year multiplied by 10,000. No rounding to another day is implied. Run `node register/check-prose.mjs` for examples and checks against changes in scope, endpoints and arithmetic.

A local date can also connect an event to a second test. In a conjunction of two calls, an affirmative event with a time adverb can carry a test of that same date. The second call may supply `when` and `negativeWhen` for a unary date test, or a full predicate whose final field uses `at`. The event stays affirmative even when the test is negated. This form needs no assumption that a date is always available. Both calls keep their own links, and the inspector traces the second date back to the event.

## Local values in Hebrew

With `prose` and the book's cardinality analysis enabled, the reader can
use a field as the subject of its tests. For example, a lookup of a
parcel's weight followed by two bounds can read as one statement about
the weight. The first positive call must supply the value. Each later
test must refer to that binding exactly once. A repeated argument, an
alternative or a change of scope leaves the fuller form available.

`lex.determines(id, position)` checks whether fixing the other arguments
allows at most one result. It can follow keys through positive calls in
a single definition, including a chain through a local variable. The
search never relies on a circular proof or a provider fallback. It
doesn't establish existence. The source call remains an affirmative
part of the condition and retains its own link. Negating a classification
of a partial field keeps the explicit choice.

A unary date test defined by a single calendar comparison can state its
cutoff on its link. The date, direction and inclusion of the endpoint
come from that comparison. For a negated test with an exact complementary
bound, only the bound changes. Calendar validation and the restrictions
on positions within a day apply here too.

### Event alternatives and calendar periods

A set of positive alternatives can introduce one event when the same
participants occur in the same order in each alternative. An arm can
quantify its own participants. Their descriptions and inspector targets
stay in that arm. The event date can then refer to the common subject.
A repeated field, a different topic or a shared local used elsewhere
prevents that shorter introduction.

An ordered position within a day can have a separate calendar date.
The renderer recognises the definition
`day * 100 ≤ position < day * 100 + 100` in either operand order.
It can use two such local dates as linked endpoints of a period if
the period accounts for both dates' remaining uses. The original
comparison of positions is preserved, since events on the same day
can occur in either order. A whole-year cutoff requires a declared
calendar supporting year offsets. The comparison and the addition
remain individually inspectable.

### Reading a condition in context

In Hebrew prose mode an unrecognized name can be quoted as one test
about the participants. In a list the introduction supplies the verb.
After a quantifier the condition needs its own verb. A single time can
follow the participants. A pair of people, repeated sorts and constants
keep the ordered details unless a more specific grammatical frame fits.
Quoting a name does not verify its meaning.

A role label can supply the first mention, later definite mentions and
agreement. For instance a field named “sender” may have the type
“authority”. Agreement follows the displayed noun, while the signature
and the inspector still use the type. A constant cannot introduce a
role. In a property such as the purpose of a proceeding, a fixed value
and the proceeding can appear in either argument order.

Short conditions that must both hold can share one line inside a list
of alternatives. Two short test names can share a topic if exactly the
same bindings occupy the same positions. Both tests keep their links.
Long participant lists and names that differ only by an extra qualifier
stay on separate lines.

A literal or variable bound on a count or sum can finish the list
heading before the individual tests appear. The renderer registers the comparisons in
source order and places the list after the bound. Thus the comparison
inside a list item and the comparison on the aggregate have different
inspector targets even if both use the same sign.

Exercise these cases with `node register/check-prose.mjs`,
`node register/check-introductions.mjs`, `node register/check-identities.mjs`
and `node register/check-count-lists.mjs`.

### Dates and people in Hebrew

Keep a reference date stable across alternatives. A local event may
have its own name, or need a separate label when a mention of the
reference date intervenes. The condition “as of” is appropriate when
every ground uses the time only as an inclusive upper bound on a local
witness of the same sort. Inspect the called definition as well as the
caller. A direct event, a strict bound or mixed grounds need their
original time wording.

For an inclusive cutoff, `factsBy` in `register/plan.js` checks the
entire definition. The local time belongs to the event, the public
time to its bound. A second, excluded occurrence may have its own
local time but must have the same public bound and participants.
Denial of the pair keeps the named test. See the [date sharing
experiment](register/date-sharing.md) for what the planner must
establish before a time phrase can be shared.

A field name identifies a position. It cannot prove a person's status
or require different people. Use a directed Hebrew relation only with
the matching predicate, two distinct references and a complete pair of
roles in the called declaration. Follow those positions even if the
caller has them in the opposite order. An ambiguous call keeps its
arguments visible. For an attribute, distinguish the entity it names
from any other participant in the test.

Run the `check-ground-names`, `check-left-dates`, `check-cutoffs`, `check-event-phrases`,
`check-relationships` and `check-attributes` scripts in `register/` with
Node (each has extension `.mjs`). They include counterexamples, such
as an apparent event date that is actually a property.
