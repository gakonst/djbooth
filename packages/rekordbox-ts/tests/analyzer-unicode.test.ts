import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";

import { analyzeTrackAsync, getAnalyzerBinary } from "../src/analyzer/index.js";
import { AnlzFile } from "../src/anlz/index.js";

test("validate PPTH when the native filesystem spelling differs from the requested spelling", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "djbooth-unicode-"));
  try {
    const name = "café.wav";
    const file = join(dir, name);
    const rate = 44100;
    const length = rate * 16;
    const wav = Buffer.alloc(44 + 2 * length);
    wav.write("RIFF", 0);
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24);
    wav.writeUInt32LE(rate * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(length * 2, 40);
    for (let i = 0; i < length; i++) {
      const time = i / rate;
      wav.writeInt16LE(
        Math.round(18000 * Math.exp(-10 * (time % 0.5)) * Math.sin(2 * Math.PI * 440 * time)),
        44 + 2 * i,
      );
    }
    writeFileSync(join(dir, name.normalize("NFD")), wav);
    if (!existsSync(file) || basename(realpathSync.native(file)) === basename(realpathSync(file))) {
      t.skip("Requires a filesystem with different native and JS Unicode spellings");
      return;
    }
    const analyzerBinary = getAnalyzerBinary();
    if (!existsSync(analyzerBinary)) {
      t.skip("Build the clean analyzer to run this integration test");
      return;
    }
    const outputDirectory = join(dir, "analysis");
    await analyzeTrackAsync(file, { outputDirectory, analyzerBinary, threads: 1 });
    for (const suffix of ["DAT", "EXT", "2EX"]) {
      const anlz = AnlzFile.parseFile(join(outputDirectory, "ANLZ0000." + suffix));
      assert.equal(anlz.get("PPTH"), "?/" + basename(realpathSync.native(file)));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
