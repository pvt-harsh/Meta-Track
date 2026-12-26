import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// After a build, writes the list of built files into sw.js so they can all be saved for offline use.
export default function swFiles() {
  let dir;
  return {
    name: "sw-files",
    apply: "build",
    configResolved(c) { dir = join(c.root, c.build.outDir); },
    closeBundle() {
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== "sw.js")
        .map((f) => join(f.parentPath, f.name).slice(dir.length).replaceAll("\\", "/"));
      const sw = readFileSync(join(dir, "sw.js"), "utf8");
      const version = createHash("sha256").update(sw + files.join() + readFileSync(join(dir, "index.html"), "utf8")).digest("hex").slice(0, 10);
      writeFileSync(join(dir, "sw.js"), `self.__FILES__=${JSON.stringify(files)};self.__VERSION__="${version}";\n${sw}`);
    },
  };
}
