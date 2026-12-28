# What must the reader know to share a date?

An occurrence is a particular place in a rule. A binding is the
variable that place refers to. An “on” date and a “by” date use the
same binding in the [resignation example](https://github.com/formal-law/formal-law.github.io/blob/bc7cb94/READING-DESIGN.md).
One Hebrew time phrase cannot safely stand for both.

The [Hereby design](https://github.com/formal-law/hereby/blob/main/docs/reading-design.md)
suggests a second book for wording policies. Here is a use for it
during development. Leave the descriptions of occurrences open and
ask the engine for records on which two policies disagree. No legal
facts are involved.

## A small experiment

Save this as `broad.law`. The planner is responsible for identifying
adjacent positive conjuncts in a single sequence. Two occurrences can
share a date if there is a common binding and use.

```text
type Mention = Earlier, Later
type Binding = D, E
type Reading = OnDay, ByDay
input date_role(site:Mention, variable:Binding, sense:Reading) open
input adjacent_positive_conjuncts(left:Mention,right:Mention) open
define ambiguous(site:Mention)
  under "Two readings" if some d:Binding (some r:Reading (some s:Reading (date_role(site,d,r) and date_role(site,d,s) and not (r = s))))
define second_target(site:Mention)
  under "Two targets" if some d:Binding (some e:Binding (not (d = e) and some r:Reading (date_role(site,d,r)) and some s:Reading (date_role(site,e,s))))
define same_use(left:Mention,right:Mention)
  under "Same binding and use" if some d:Binding (some r:Reading (date_role(left,d,r) and date_role(right,d,r)))
define share(left:Mention,right:Mention)
  under "Joint phrase" if same_use(left,right) and adjacent_positive_conjuncts(left,right)
```

In `senses.law`, append ` and not ambiguous(left) and not ambiguous(right)`
to the last line. In `unique.law`, start from that version and append
` and not second_target(left) and not second_target(right)` too.

```sh
law distinguish broad.law senses.law 'share(Earlier,Later)'
law distinguish senses.law unique.law 'share(Earlier,Later)'
```

Hereby at `41b7ee3` found the following witnesses. Both have adjacency.
Only the true date facts are shown.

| Comparison | Earlier | Later | Why the second policy declines |
| --- | --- | --- | --- |
| Broad against senses | E on | E on, E by | One position has two temporal uses. |
| Senses against unique | E on | E on, D on | One position has two possible targets. |

Now append the following line to both `broad.law` and `unique.law`.

```text
assume every m:Mention (count d:Binding (some r:Reading (date_role(m,d,r))) <= 1 and count s:Reading (some b:Binding (date_role(m,b,s))) <= 1)
```

`law distinguish broad.law unique.law 'share(Earlier,Later)'` now
reports agreement. A missing use cannot justify a shared date under
either policy. This result covers this finite domain and query.
It relies on the stated restriction. The reader has to establish that
restriction before using it, and still has to decide what sounds clear
in Hebrew. Decline a shortening if scope, identity or use is uncertain.

## What carries over to publication?

Use the occurrence index to resolve each field and scope. Where the
reader already has at most one verified binding and temporal use per
position, the direct comparison is enough for this test. Hereby earns
its keep by finding cases to challenge that assumption. The trial does
not run in the browser or the publisher.

A separate trial addressed amendments. We compiled provisional words
for the published resignation rule in `lawbook-israel` at `f65345ff6`
and reused the resulting vocabulary lock on the draft in `israel` at
`47c3c68c1`. The two declarations have the same name and ordered
fields. The draft changes the body and adds a category. The experimental
planner raised a review note with the saved lock, and none when the
same words were compiled afresh. The note still allowed printing.
Keep the reviewed version available for comparison and show unresolved
entries explicitly when the wording depends on the changed test.
