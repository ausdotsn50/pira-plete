// Runs on the files staged for a commit. Each file matches only one pattern,
// so two tasks never write to the same file at once. Tasks in a list run in order.
const config = {
  // Format, lint, then typecheck. The typecheck is a function so lint-staged
  // doesn't pass it the file names: tsc checks the whole project from tsconfig.json.
  "*.{ts,tsx,mts}": [
    "prettier --write",
    "eslint --fix",
    () => "pnpm typecheck",
  ],
  "*.{js,mjs}": ["prettier --write", "eslint --fix"],
  "*.{json,css,md,yml,yaml}": "prettier --write",
};

export default config;
