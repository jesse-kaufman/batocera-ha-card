// oxlint-disable complexity
/** @file Script to update dependencies and commit to git repo. */

// Usage:
//   npx tsx bump.ts <package>          -> npm up <package>, or latest NuGet version
//   npx tsx bump.ts <package>@latest   -> npm install <package>@latest, or latest NuGet version
//   npx tsx bump.ts all                -> every outdated npm and NuGet package

import { execFileSync, execSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"

interface PackageJson {
  name: string
  version: string
  description?: string
  main?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
}

interface NpmLsDependency {
  version?: string
  resolved?: string
  overridden?: boolean
  missing?: boolean
  extraneous?: boolean
  problems?: string[]
}

interface NpmLsOutput {
  name?: string
  version?: string
  dependencies?: Record<string, NpmLsDependency>
  problems?: string[]
}

interface DotnetPkg {
  project: string
  id: string
  resolved: string
  latest: string
}

interface DotnetPackage {
  id: string
  requestedVersion?: string // top-level packages only
  resolvedVersion: string
  latestVersion?: string // only with --outdated
}

interface DotnetFramework {
  framework: string
  topLevelPackages?: DotnetPackage[]
  transitivePackages?: DotnetPackage[] // only with --include-transitive
}

interface DotnetProject {
  path: string
  frameworks?: DotnetFramework[]
}

interface DotnetListOutput {
  version: number
  parameters: string
  sources?: string[]
  problems?: { level: string; text: string; project?: string }[]
  projects?: DotnetProject[]
}

interface NpmOutdatedEntry {
  current?: string // missing if not installed
  wanted: string // highest version allowed by your semver range
  latest: string // newest version on the registry
  dependent: string // package that depends on it
  location: string // path in node_modules
  type?: "dependencies" | "devDependencies" | "peerDependencies" | "optionalDependencies"
  homepage?: string
}

type NpmOutdated = Record<string, NpmOutdatedEntry>

const arg = process.argv[2]
const useLatest = arg?.endsWith("@latest") ?? false
const target = useLatest ? arg?.slice(0, -"@latest".length) : arg

const NAME_RE = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/
const DOTNET_FILE_RE = /\.(csproj|fsproj|vbproj|props)$|(^|\/)packages\.lock\.json$/
const DOTNET_PROJECT_RE = /\.(sln|slnx|csproj|fsproj|vbproj)$/

/**
 * Runs a command.
 *
 * @param cmd Command to run.
 * @param allowFail True to allow failure instead of throwing.
 * @returns Result of `execSync()`.
 */
const run = (cmd: string, allowFail = false): string => {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] })
  } catch (err: unknown) {
    const errObj = err as Error & { stdout?: string; stderr?: string; status?: number }
    // npm outdated exits with code 1 when updates exist, but still prints the JSON
    if (allowFail) return errObj.stdout?.toString() ?? ""
    throw err
  }
}

/**
 * Runs command.
 *
 * @param file Command to run.
 * @param args Arguments to command.
 * @returns Result of `execFileSync()`.
 */
const exec = (file: string, args: string[]): string =>
  execFileSync(file, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] })

/**
 * Checks if git has staged changes found and refuses to run.
 */
const assertCleanIndex = (): void => {
  const staged = run("git diff --cached --name-only").trim()
  if (staged) throw new Error(`Refusing to run: staged files found:\n${staged}`)
}

/**
 * Checks if git has staged changes.
 *
 * @returns True if there are staged changes.
 */
const hasStagedChanges = (): boolean => {
  try {
    execSync("git diff --cached --quiet")
    return false
    // oxlint-disable-next-line preserve-caught-error
  } catch {
    return true
  }
}

/**
 * Commits change to git.
 *
 * @param pkg Package to commit.
 * @param version Version of package being committed.
 */
const commit = (pkg: string, version: string): void => {
  run(`git commit -m "chore(deps): bump ${pkg} to ${version}"`)
  console.log(`${pkg}: committed ${version}`)
}

// ---------- npm ----------

/**
 * Checks if NPM package is installed.
 *
 * @param pkg Package to check.
 * @returns True if NPM package is installed.
 */
const hasNpmPackage = (pkg: string): boolean => {
  if (!existsSync("package.json")) return false
  const json = JSON.parse(readFileSync("package.json", "utf8")) as PackageJson
  return [json.dependencies, json.devDependencies, json.optionalDependencies].some(
    (deps) => deps && pkg in deps
  )
}

/**
 * Gets version of installed NPM package.
 *
 * @param pkg Package to check.
 * @returns Version of package.
 */
const getNpmInstalledVersion = (pkg: string): string => {
  const out = JSON.parse(run(`npm ls ${pkg} --depth=0 --json`, true) || "{}") as NpmLsOutput
  const version = out.dependencies?.[pkg]?.version
  if (!version) throw new Error(`Could not find installed version of ${pkg}`)
  return version
}

/**
 * Updates NPM package and commits.
 *
 * @param pkg Package name to update.
 * @param isUsingLatest True to update to `@latest`.
 */
const bumpNpm = (pkg: string, isUsingLatest: boolean): void => {
  if (!NAME_RE.test(pkg)) throw new Error(`Invalid package name: ${pkg}`)

  run(isUsingLatest ? `npm install ${pkg}@latest` : `npm up ${pkg}`)
  run("git add package*.json")

  if (!hasStagedChanges()) {
    console.log(`${pkg}: already up to date, skipping`)
    return
  }
  commit(pkg, getNpmInstalledVersion(pkg))
}

// ---------- dotnet ----------

/**
 * Checks if project is a .NET project.
 *
 * @returns True if .NET project found.
 */
const hasDotnet = (): boolean => readdirSync(".").some((f) => DOTNET_PROJECT_RE.test(f))

/**
 * Lists .NET packages.
 *
 * @param useOutdated True to list only outdated packages.
 * @param isUsingLatest True if requesting latest version.
 * @returns List of packages.
 */
const listDotnet = (useOutdated: boolean, isUsingLatest = false): DotnetPkg[] => {
  const args = [
    "list",
    "package",
    ...(useOutdated ? ["--outdated", ...(isUsingLatest ? [] : ["--highest-minor"])] : []),
    "--format",
    "json",
  ]
  const data = JSON.parse(exec("dotnet", args)) as DotnetListOutput
  const seen = new Map<string, DotnetPkg>()
  for (const p of data.projects ?? []) {
    for (const f of p.frameworks ?? []) {
      for (const t of f.topLevelPackages ?? []) {
        seen.set(`${p.path}|${t.id}`, {
          project: p.path,
          id: t.id,
          resolved: t.resolvedVersion,
          latest: t.latestVersion ?? "",
        })
      }
    }
  }
  return [...seen.values()]
}

/**
 * Updates .NET package and commits change.
 *
 * @param id ID of package to update.
 * @param isUsingLatest True if requesting latest version.
 */
const bumpDotnet = (id: string, isUsingLatest = false): void => {
  const key = id.toLowerCase()
  const entries = listDotnet(true, isUsingLatest).filter((p) => p.id.toLowerCase() === key)
  if (entries.length === 0) {
    console.log(`${id}: already up to date, skipping`)
    return
  }

  if (entries[0] == null) return

  const { id: realId, latest } = entries[0]
  for (const project of new Set(entries.map((entry) => entry.project))) {
    exec("dotnet", ["add", project, "package", realId, "--version", latest])
  }

  const changed = exec("git", ["ls-files", "-m", "-z"])
    .split("\0")
    .filter((f) => DOTNET_FILE_RE.test(f))
  if (changed.length > 0) exec("git", ["add", "--", ...changed])

  if (!hasStagedChanges()) {
    console.log(`${realId}: no file changes, skipping`)
    return
  }
  commit(realId, latest)
}

// ---------- main ----------

/**
 * Orchestrator that decides whether to run bumpNpm() or bumpDotnet().
 *
 * @param pkg Package name.
 * @param isUsingLatest Package name in command includes "@latest".
 * @returns Void.
 */
const bumpNamed = (pkg: string, isUsingLatest: boolean): void => {
  if (hasNpmPackage(pkg)) return bumpNpm(pkg, isUsingLatest)
  if (hasDotnet() && listDotnet(false).some((p) => p.id.toLowerCase() === pkg.toLowerCase())) {
    return bumpDotnet(pkg, isUsingLatest)
  }
  throw new Error(`${pkg}: not found in package.json or any .NET project`)
}

/**
 * Main program entrypoint.
 */
// oxlint-disable-next-line max-statements complexity
const main = (): void => {
  assertCleanIndex()

  if (!target) throw new Error("Usage: tsx bump.ts <package|all>[@latest]")

  if (target === "all") {
    if (useLatest) throw new Error('"all@latest" is not supported')

    const jobs: { name: string; fn(): void }[] = []

    if (existsSync("package.json")) {
      const outdated = JSON.parse(run("npm outdated --json", true) || "{}") as NpmOutdated
      for (const name of Object.keys(outdated)) {
        if (outdated[name]?.wanted && outdated[name].wanted !== outdated[name].current) {
          jobs.push({ name, fn: () => bumpNpm(name, false) })
        }
      }
    }

    if (hasDotnet()) {
      for (const id of new Set(listDotnet(true).map((p) => p.id))) {
        jobs.push({ name: id, fn: () => bumpDotnet(id) })
      }
    }

    if (jobs.length === 0) {
      console.log("Nothing to update")
      return
    }

    for (const job of jobs) {
      try {
        job.fn()
      } catch (err: unknown) {
        console.error(`${job.name}: failed - ${(err as Error).message}`)
      }
    }
    return
  }

  bumpNamed(target, useLatest)
}

main()
