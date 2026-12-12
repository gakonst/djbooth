import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { MasterDatabase } from "../src/masterdb/index.js";

test("library health counts the zero key sentinel alongside blank and null keys", () => {
  const dir = mkdtempSync(join(tmpdir(), "djbooth-health-"));
  try {
    const db = MasterDatabase.createManaged(join(dir, "master.db"));
    try {
      for (const [i, key] of [null, "", "0", "10"].entries()) {
        const path = join(dir, i + ".mp3");
        writeFileSync(path, "");
        db.addContent(path, { KeyID: key });
      }
      db.commit();
      const health = db.getLibraryHealth();
      assert.equal(health.tracks, 4);
      assert.equal(health.missingKey, 3);
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
