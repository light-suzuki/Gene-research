import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export function sameFile(parentDir, repoDir, file) {
  const a = readFileSync(path.join(parentDir, file));
  const b = readFileSync(path.join(repoDir, file));
  if (a.equals(b)) return true;
  // Windows checkouts and newly written files may have different EOLs.
  // Only allow that difference when Git would stage identical content.
  const lf = (data) => data.toString("latin1").replaceAll("\r\n", "\n");
  if (lf(a) !== lf(b)) return false;
  if (![parentDir, repoDir].every((dir) => existsSync(path.join(dir, ".git")))) return false;
  const blob = (cwd) => execFileSync("git", ["hash-object", "--", file], {
    cwd, encoding: "utf8", timeout: 180_000,
  }).trim();
  return blob(parentDir) === blob(repoDir);
}
