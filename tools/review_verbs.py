"""Compare reviewed spellings with suggestions from a trusted local rootem checkout."""
import argparse
import json
from collections import defaultdict, Counter
from pathlib import Path
import subprocess
import sys


# rootem's templates use one plural past spelling for these forms.
COLUMNS = [
    ('עבר', 'זכר', 'יחיד'), ('עבר', 'נקבה', 'יחיד'), ('עבר', 'זכר', 'רבים'),
    ('הווה', 'זכר', 'יחיד'), ('הווה', 'נקבה', 'יחיד'),
    ('עתיד', 'זכר', 'יחיד'), ('עתיד', 'נקבה', 'יחיד'),
]


def reviewed():
    output = subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {paradigms} from './register/verbs.js'; console.log(JSON.stringify(paradigms))"
    ], cwd=Path(__file__).resolve().parents[1])
    return json.loads(output)


def suggestions(checkout):
    if not (checkout / 'concrete.py').is_file() or not (
            checkout / 'root_verb_tables' / 'generate_table_for_root.py').is_file():
        raise SystemExit('Expected a rootem checkout with its root_verb_tables submodule')
    sys.path.insert(0, str(checkout.resolve()))
    from concrete import generate_all_verbs, generate_table_for_root, normalize_sofiot

    roots = generate_table_for_root.load_roots_map('combined')

    def generate(raw, stem):
        root = normalize_sofiot(raw)
        words = defaultdict(set)
        if root in roots:
            for form, (binyan, tense, person, gender, number, *_) in generate_all_verbs(roots, [root]):
                if binyan == stem and person == 'שלישי':
                    words[tense, gender, number].add(form)
        return [words[key] for key in COLUMNS]

    return generate


def compare(expected, options):
    if not options:
        return 'missing'
    if len(options) > 1:
        return 'among several' if expected in options else 'other spellings'
    return 'match' if expected in options else 'conflict'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('checkout', type=Path, help='trusted rootem directory')
    parser.add_argument('--suggest', nargs=2, metavar=('ROOT', 'STEM'),
                        help='list third-person candidates for one root and binyan')
    args = parser.parse_args()
    generate = suggestions(args.checkout)
    if args.suggest:
        for column, options in zip(COLUMNS, generate(*args.suggest)):
            print(' '.join(column), ' / '.join(sorted(options)) or '—', sep='\t')
        return
    counts = Counter()
    print('Root\tBinyan\tForm\tReviewed\tSuggestions\tResult')
    for row in reviewed():
        root, stem = row['root'], row['stem']
        for features, word, options in zip(COLUMNS, row['forms'], generate(root, stem), strict=True):
            result = compare(word, options)
            counts[result] += 1
            if result != 'match':
                print(root, stem, ' '.join(features), word,
                      ' / '.join(sorted(options)) or '—', result, sep='\t')
    print(json.dumps({'total': sum(counts.values()), **counts}, sort_keys=True))


if __name__ == '__main__':
    main()
