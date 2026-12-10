# How well does Pip listen?

TeachBack has to decide, for every student explanation, which **key ideas** it contains and which **misconceptions** it states. A wrong "you explained it" is worse than a missed one (a student who skipped an idea gets no prompt to fix it), so precision on key ideas matters most, and recall matters most for misconceptions.

## Data

`src/lib/evalset.ts`: 35 short explanations written by hand to sound like real students: typos ("doesnt", "Its"), informal phrasing, partly-right answers, negations ("heavier objects don't fall faster"), off-topic answers and answers with no key idea at all. Each is labelled with the key ideas a teacher would credit and the misconceptions a teacher would flag. No real student data is used.

* **Tuning set**: seasons, photosynthesis, falling objects (21 explanations, 35 labelled ideas, 10 misconceptions).
* **Held-out set**: circuits, recursion (14 explanations, 17 labelled ideas, 6 misconceptions). These were labelled before any threshold was chosen and were never used to choose one.

Run it yourself: `npm run eval` (add `V=1` to print every miss).

## Method

1. Split the explanation into sentences, and sentences into clauses joined by "and / so / because + subject". Keep both levels.
2. Embed clauses and every pack statement with all-MiniLM-L6-v2 (Transformers.js, the same code the browser runs).
3. For each clause, score every key idea and misconception (best of its statements; minus 0.2 when exactly one of the two is negated).
4. **Competition**: a clause only supports the claims within 0.04 of its best match.
5. Covered ≥ 0.55, partly ≥ 0.45, misconception ≥ 0.75. These four numbers were picked by grid search on the tuning set only.

## Results

"Found" = covered or partly covered.

| | Key ideas precision | Key ideas recall | Misconception precision | Misconception recall |
|---|---|---|---|---|
| Tuning set | 85% | 83% | 75% | 90% |
| **Held-out set** | **72%** | **76%** | **86%** | **100%** |

### What each part adds (held-out set)

| Variant | Key ideas P / R | Misconceptions P / R |
|---|---|---|
| Plain similarity threshold, no competition | 34% / 88% | 75% / 100% |
| Competition, no negation check | 72% / 76% | 86% / 100% |
| Competition + negation check (shipped) | 72% / 76% | 86% / 100% |

Competition is what makes the matcher usable: without it, a small embedding model credits almost every on-topic sentence with almost every idea (34% precision). The negation check doesn't change the held-out numbers but raises misconception precision on the tuning set from 69% to 75%, by stopping "heavier objects don't fall faster" from being read as the misconception.

### Things I tried that didn't help

* **An NLI cross-encoder** (DeBERTa-v3-xsmall and -small trained on MNLI) to verify each match. On the tuning set the best thresholds simply switched it off; on the held-out set it lowered key-idea recall. It would also have added an 87–172 MB download, so it was dropped.
* **Other embedding models** (gte-small, bge-small-en-v1.5) with the same competition rule: no better on the held-out set than MiniLM, which is also the smallest.

## Known failure cases

* **Sentences that state one idea and its opposite**: "most of the mass actually comes from the air" is close to the misconception "most of a tree's mass comes from the soil" (same words, different source). The student can overrule a flag with "That's not what I meant", and Pip's follow-up question gives them a chance to say it differently.
* **Vague on-topic sentences**: "Recursion is when a function is very efficient and fast" was credited with "calls itself". The model hears the topic, not the claim.
* **Several ideas packed into one long clause**: only the best one or two get credit (recall cost of the competition rule).
* The evaluation set is small and synthetic. The numbers are a sanity check, not a claim about real classrooms.

## Plan for a real evaluation

1. **Agreement with teachers**: collect 200 anonymised explanations per concept from two classes (with consent), have two teachers label them independently, and report Cohen's κ between teachers and between TeachBack and each teacher. Target: TeachBack-teacher κ within 0.1 of teacher-teacher κ.
2. **Learning gain**: a two-week, two-class crossover. Both classes take the same concept inventory (for example the Force Concept Inventory items on falling objects) before and after. One class explains to Pip, the other re-reads notes for the same time, then they swap concepts. Measure normalised gain and, for flagged misconceptions, whether they disappear on the post-test.
3. **Conceptual change**: TeachBack already logs when a student drops a misconception after Pip's challenge; compare that with the post-test.
4. Retune thresholds on the teacher-labelled data, keeping a held-out concept every time.
