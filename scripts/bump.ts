// bump.ts
// Usage:
//   npx tsx bump.ts <package>          -> npm up <package>, or latest NuGet version
//   npx tsx bump.ts <package>@latest   -> npm install <package>@latest, or latest NuGet version
//   npx tsx bump.ts all                -> every outdated npm and NuGet package

import { execFileSync, execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const arg = process.argv[2];
const useLatest = arg?.endsWith("@latest") ?? false;
const target = useLatest ? arg.slice(0, -"@latest".length) : arg;

const NAME_RE = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const DOTNET_FILE_RE = /\.(csproj|fsproj|vbproj|props)$|(^|\/)packages\.lock\.json$/;
const DOTNET_PROJECT_RE = /\.(sln|slnx|csproj|fsproj|vbproj)$/;

function run(cmd: string, allowFail = false): string {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  } catch (err: any) {
    // npm outdated exits with code 1 when updates exist, but still prints the JSON
    if (allowFail) return err.stdout?.toString() ?? "";
    throw err;
  }
}

function exec(file: string, args: string[]): string {
  return execFileSync(file, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

function assertCleanIndex(): void {
  const staged = run("git diff --cached --name-only").trim();
  if (staged) {
    console.error("Refusing to run: staged files found:\n" + staged);
    process.exit(1);
  }
}

function hasStagedChanges(): boolean {
  try {
    execSync("git diff --cached --quiet");
    return false;
  } catch {
    return true;
  }
}

function commit(pkg: string, version: string): void {
  run(`git commit -m "chore(deps): bump ${pkg} to ${version}"`);
  console.log(`${pkg}: committed ${version}`);
}

// ---------- npm ----------

function hasNpmPackage(pkg: string): boolean {
  if (!existsSync("package.json")) return false;
  const json = JSON.parse(readFileSync("package.json", "utf8"));
  return [json.dependencies, json.devDependencies, json.optionalDependencies].some(
    (deps) => deps && pkg in deps
  );
}

function npmInstalledVersion(pkg: string): string {
  const out = JSON.parse(run(`npm ls ${pkg} --depth=0 --json`, true) || "{}");
  const version = out.dependencies?.[pkg]?.version;
  if (!version) throw new Error(`Could not find installed version of ${pkg}`);
  return version;
}

function bumpNpm(pkg: string, latest: boolean): void {
  if (!NAME_RE.test(pkg)) throw new Error(`Invalid package name: ${pkg}`);

  run(latest ? `npm install ${pkg}@latest` : `npm up ${pkg}`);
  run("git add package*.json");

  if (!hasStagedChanges()) {
    console.log(`${pkg}: already up to date, skipping`);
    return;
  }
  commit(pkg, npmInstalledVersion(pkg));
}

// ---------- dotnet ----------

type DotnetPkg = { project: string; id: string; resolved: string; latest: string };

function hasDotnet(): boolean {
  return readdirSync(".").some((f) => DOTNET_PROJECT_RE.test(f));
}

function listDotnet(outdated: boolean): DotnetPkg[] {
  const args = ["list", "package", ...(outdated ? ["--outdated"] : []), "--format", "json"];
  const data = JSON.parse(exec("dotnet", args));
  const seen = new Map<string, DotnetPkg>();
  for (const p of data.projects ?? []) {
    for (const f of p.frameworks ?? []) {
      for (const t of f.topLevelPackages ?? []) {
        seen.set(`${p.path}|${t.id}`, {
          project: p.path,
          id: t.id,
          resolved: t.resolvedVersion,
          latest: t.latestVersion,
        });
      }
    }
  }
  return [...seen.values()];
}

function bumpDotnet(id: string): void {
  const key = id.toLowerCase();
  const entries = listDotnet(true).filter((p) => p.id.toLowerCase() === key);
  if (entries.length === 0) {
    console.log(`${id}: already up to date, skipping`);
    return;
  }

  const { id: realId, latest } = entries[0];
  for (const project of new Set(entries.map((e) => e.project))) {
    exec("dotnet", ["add", project, "package", realId, "--version", latest]);
  }

  const changed = exec("git", ["ls-files", "-m", "-z"])
    .split("\0")
    .filter((f) => DOTNET_FILE_RE.test(f));
  if (changed.length > 0) exec("git", ["add", "--", ...changed]);

  if (!hasStagedChanges()) {
    console.log(`${realId}: no file changes, skipping`);
    return;
  }
  commit(realId, latest);
}

// ---------- main ----------

function bumpNamed(pkg: string, latest: boolean): void {
  if (hasNpmPackage(pkg)) return bumpNpm(pkg, latest);
  if (hasDotnet() && listDotnet(false).some((p) => p.id.toLowerCase() === pkg.toLowerCase())) {
    return bumpDotnet(pkg);
  }
  throw new Error(`${pkg}: not found in package.json or any .NET project`);
}

function main(): void {
  assertCleanIndex();

  if (!target) {
    console.error("Usage: tsx bump.ts <package|all>[@latest]");
    process.exit(1);
  }

  if (target === "all") {
    if (useLatest) {
      console.error('"all@latest" is not supported');
      process.exit(1);
    }

    const jobs: { name: string; fn: () => void }[] = [];

    if (existsSync("package.json")) {
      const outdated = JSON.parse(run("npm outdated --json", true) || "{}");
      for (const name of Object.keys(outdated)) {
        if (outdated[name].wanted && outdated[name].wanted !== outdated[name].current) {
          jobs.push({ name, fn: () => bumpNpm(name, false) });
        }
      }
    }

    if (hasDotnet()) {
      for (const id of new Set(listDotnet(true).map((p) => p.id))) {
        jobs.push({ name: id, fn: () => bumpDotnet(id) });
      }
    }

    if (jobs.length === 0) {
      console.log("Nothing to update");
      return;
    }
    for (const job of jobs) {
      try {
        job.fn();
      } catch (e: any) {
        console.error(`${job.name}: failed - ${e.message}`);
      }
    }
    return;
  }

  bumpNamed(target, useLatest);
}

main();
