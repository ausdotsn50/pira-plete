// One look for every row under the search fields (decision 0005): a 24px
// slot for a 20px icon, a 16px gap, then the text over a divider that starts
// where the text does.
export const ROW = "flex w-full cursor-pointer items-stretch gap-4 text-left";
export const ROW_ICON = "flex w-6 shrink-0 items-center justify-center";
export const ROW_TEXT =
  "flex min-w-0 flex-1 flex-col justify-center border-b border-divider";
/** A row that does something rather than naming a place ("Pick on map"). */
export const ACTION_ROW = `${ROW} min-h-control-lg text-action disabled:cursor-default`;
export const ACTION_TEXT = `${ROW_TEXT} action py-2`;
/** Lines up text that isn't a row (messages, links) with the rows' text. */
export const ROW_INDENT = "pl-10";
