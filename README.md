# 🐣 TeachBack: learn it by teaching it

**Live demo: https://reet24-del.github.io/teachback/** · No sign-up, no API key, runs in your browser.

Students can score well by pattern-matching answers without understanding them. Explaining an idea to someone else (the *protégé effect*, or the Feynman technique) is one of the best ways to find the gaps, but it needs a listener who knows what a complete explanation contains and which wrong ideas to listen for. A teacher can't be that listener for forty students at once.

TeachBack gives every student that listener. You explain a concept to **Pip**, a curious younger student. Pip:

* listens with a small AI model that runs **on your device** (all-MiniLM-L6-v2 via Transformers.js), so nothing you type leaves the browser;
* checks your explanation against the concept's **key ideas** and the **misconceptions** education research has documented (for example "summer is when Earth is closer to the Sun");
* asks the follow-up a teacher would: it **pushes back on a misconception first** ("then why is it winter in Australia when it's summer here?"), then asks about the most important idea you skipped, then a half-explained one, then a transfer question;
* notices when you **change your mind**: if Pip challenges a misconception and your answer drops it, the report shows it as corrected;
* keeps the key ideas **hidden until you explain them**, so the map tests recall instead of giving the answer away;
* lets you **overrule** any flag ("That's not what I meant"): the model can misread, and you get the last word.

At the end you get an **understanding map**: what you explained (with the sentence that earned each tick), what to review next, misconceptions with a short correction, and the conversation, as Markdown you can copy or download.

## Accessibility and low-bandwidth use

* **🔊 Pip speaks**: Pip reads each question aloud (on-device browser voices), and every Pip message has a replay button. With 🎤 Speak, a student can do a whole session without reading or typing.
* **Aa Easy reading**: bigger text, wider letter and line spacing, softer background, for dyslexic and low-vision readers.
* **Works offline and installs like an app** after the first visit (service worker plus the browser-cached model): useful where data is expensive or patchy. `scripts/offline-check.mjs` reloads the app with the network cut and teaches Pip again.
* Keyboard focus rings, a labelled live conversation log, labelled controls and progress semantics for screen readers.

| Teach Pip (phone, Easy reading, offline) |
|---|
| <img src="screenshots/mobile-easy-reading-offline.png" width="300" alt="TeachBack on a phone with Easy reading on"> |

## For teachers

* **Class insights**: paste a class's written explanations (separated by `---`) and get, in seconds, a heat map of which ideas each student explained, how many students hold each misconception, the two ideas to re-teach first, and the question to ask the class to challenge each misconception. Everything is processed on the teacher's device; no student data is uploaded.
* **Build a concept**: write a new concept in plain text (key ideas with a few ways students say them; misconceptions with Pip's challenge question and a correction). No code.

## Built-in concepts

| Concept | Subject | Misconceptions Pip listens for |
|---|---|---|
| Why do we have seasons? | Earth science | Distance from the Sun; "the tilted side is closer" |
| Where does a tree's mass come from? | Biology | Mass from soil; plants don't respire; sunlight is food |
| Do heavy things fall faster? | Physics | Heavy falls faster; constant speed; gravity needs air |
| What happens in a simple circuit? | Physics | Current is used up; one wire is enough; batteries store charge |
| How does recursion work? | Computer science | It's just a loop; no base case needed; calls share variables |

## How well it works

On 35 hand-labelled synthetic explanations, with thresholds chosen on three concepts and two concepts held out:

| Held-out concepts | Precision | Recall |
|---|---|---|
| Key ideas | 72% | 76% |
| Misconceptions | 86% | 100% |

The trick that makes a 23-million-parameter model usable here is **competition**: every clause is compared with every key idea *and* every misconception, and only supports the ones it matches best. Without it, key-idea precision drops to 34%. Method, ablations, failure cases and a plan for a classroom study: [docs/EVAL.md](docs/EVAL.md).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (vitest)
npm run eval       # accuracy on the labelled set (downloads the model once)
npm run build      # static site in dist/
```

Stack: React 19 + TypeScript + Vite, Transformers.js (ONNX Runtime Web, WebAssembly), Web Speech API for optional voice input. Deployed to GitHub Pages by `.github/workflows/pages.yml`.

## Project layout

* `src/lib/packs.ts`: concepts, key ideas, misconceptions, Pip's questions, sources
* `src/lib/analyze.ts`: clause splitting, negation check, competition matcher, scoring, next-question policy
* `src/lib/parse.ts`: teacher concept format and class paste format
* `src/lib/evalset.ts`, `scripts/eval.ts`: labelled evaluation set and runner
* `src/App.tsx`: the app (Teach Pip, Class insights, Build a concept, How it works)

## Limitations

The model is small and reads meaning, not logic: vague on-topic sentences can earn credit, and a sentence that names the right idea's opposite can trigger a misconception flag. The evaluation data is synthetic and small. TeachBack is for practice and triage, not grading.

## AI use

Built with help from an AI coding assistant. The concept packs, evaluation labels and thresholds were reviewed by hand. The in-app model is all-MiniLM-L6-v2 (Apache-2.0), run locally.

MIT licence. © 2026 Reet Singh.
