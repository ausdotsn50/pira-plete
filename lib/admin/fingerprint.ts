// A record's fingerprint: a short hash of it as stored. A form keeps the
// fingerprint of what it was opened with, so a save can tell whether
// someone else changed the record since (fare guides and lines have no
// version number, as routes do).
import { createHash } from "node:crypto";

/** 16 hex characters; the same record always gives the same fingerprint. */
export function fingerprint(record: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(record) ?? "")
    .digest("hex")
    .slice(0, 16);
}
