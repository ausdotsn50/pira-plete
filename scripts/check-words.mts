// Stops a commit whose staged files use a word kept out of the repo, such
// as a person's name. lint-staged passes the staged files.
//
//   node scripts/check-words.mts <file>...
//
// The words are in exclude/banned-words.txt, one per line, which stays local
// (the list itself would name them). Without that file, nothing is checked.
// data/ is skipped: OpenStreetMap place names are what the map says.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const LIST = "exclude/banned-words.txt";
if (!existsSync(LIST)) process.exit(0);

const words = readFileSync(LIST, "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));
if (words.length === 0) process.exit(0);

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const banned = new RegExp(`\\b(${words.map(escape).join("|")})\\b`);

const hits: string[] = [];
for (const file of process.argv.slice(2)) {
  const relative = path.relative(process.cwd(), file);
  if (relative.startsWith(`data${path.sep}`) || !existsSync(file)) continue;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (banned.test(line)) hits.push(`${relative}:${i + 1}: ${line.trim()}`);
    });
}

if (hits.length > 0) {
  console.error(`A word from ${LIST} is in the staged files:`);
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}
