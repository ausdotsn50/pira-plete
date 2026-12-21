// Lets a script import lib/ as the app does. lib/ writes its imports without
// a file extension ("./dataset"), which Next and Vitest resolve but Node
// does not, so a relative import that fails gets ".ts" and is tried again.
// Run the script with --experimental-transform-types: lib/ uses parameter
// properties, which type stripping alone can't run.
import type { ResolveHook } from "node:module";

// lib/ is ES modules, but package.json names no module type, so the format
// is set here; that keeps Node from parsing each file twice.
export const resolve: ResolveHook = async (specifier, context, next) => {
  let resolved;
  try {
    resolved = await next(specifier, context);
  } catch (error) {
    if (!specifier.startsWith(".") || /\.[cm]?[jt]sx?$/.test(specifier)) {
      throw error;
    }
    resolved = await next(`${specifier}.ts`, context);
  }
  return resolved.url.endsWith(".ts")
    ? { ...resolved, format: "module-typescript" }
    : resolved;
};
