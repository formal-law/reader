# Hereby reader

Run `python3 -B pack_reader.py reader.pyz` to package the offline renderer, then `python3 -B reader.pyz publication.json --out index.html`. Run `python3 -B publish_book.py BOOK --law PATH --out publication.json` to export a book with Hereby. The bundled runtime and renderer come from Hereby revision `20dcd40`.

## Rule fragments

`register/structure.js` renders the trees returned by `law structure BOOK`. Supply operator words and a callback that registers each occurrence with its ordered arguments and surrounding bindings. The callback returns an integer key. The host can then attach local definition links, distinguish external calls and present its own inspection panel. This path needs no evaluator, evidence or case roster. Serve it as an ES module.

### Hebrew reading style

`register/hebrew.js` takes the parsed declarations and optional lexical data. It needs no source quotation, case facts or book ID. The host selects any vocabulary. Bind terms by relation identity and ordered sorts. The grammatical subject, inflected words and namespace conventions are presentation data. The tree determines polarity, grouping and whether a noun can introduce the other conjuncts.

`sharedFrame` factors out a repeated tuple only for one unguarded clause whose leaves use exactly the heading roles in the same order and with the same sorts. Repeated sorts, witnesses, constants, changed argument order, unknown calls and negated groups keep the explicit rendering. Returning null means the host should render the explicit tree. Keep the original nodes for inspection in both modes.

Run `node register/check.mjs` with Node 22. It checks a new vocabulary, alternatives in either order, lexical disjunction and conditions that must stay explicit.
