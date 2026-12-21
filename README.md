# Hereby reader

Run `python3 -B pack_reader.py reader.pyz` to package the offline renderer, then `python3 -B reader.pyz publication.json --out index.html`. Run `python3 -B publish_book.py BOOK --law PATH --out publication.json` to export a book with Hereby. The bundled runtime and renderer come from Hereby revision `20dcd40`.

## Rule fragments

`register/structure.js` renders the trees returned by `law structure BOOK`. Supply operator words and a callback that registers each occurrence with its ordered arguments and surrounding bindings. The callback returns an integer key. The host can then attach local definition links, distinguish external calls and present its own inspection panel. This path needs no evaluator, evidence or case roster. Serve it as an ES module.
