# Domain docs

This file tells the engineering skills where the domain docs of this repo are and how to use them.

## Layout

The repo has one context: the commuter screens, the admin and the data scripts share one domain. So it has one glossary and one ADR folder.

```
/
├── GLOSSARY.md
└── docs/adr/
    └── 0017-<slug>.md
```

ADR numbers start at 0017. Lower numbers belong to earlier decisions that are not in the repo.

## Before you explore, read these

- `GLOSSARY.md` at the repo root.
- The ADRs in `docs/adr/` that touch the area of your work.

If a file or the folder does not exist yet, continue without a remark. Do not suggest that someone makes it first. After a term or a decision gets settled, the `/domain-modeling` skill makes them. `/grill-with-docs` and `/improve-codebase-architecture` start that skill.

## Use the words of the glossary

Your output can name a domain concept in an issue title, a refactor proposal, a hypothesis or a test name. Use the term that `GLOSSARY.md` defines, not a synonym that it rejects.

A missing concept is a signal. Either the project does not use that word, or the glossary has a real gap. In the second case, note it for `/domain-modeling`.

## Report ADR conflicts

If your output goes against an ADR, say so in the output. Do not override the ADR without a word:

> _Contradicts ADR-0017 (…), but worth reopening because…_
