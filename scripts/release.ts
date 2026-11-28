#!/usr/bin/env tsx
/** @file Bumps the version, updates CHANGELOG.md, and pushes a tag for GitHub Actions to release. */

import { type ExecSyncOptions, execSync, spawn } from "node:child_process"
import fs from "node:fs/promises"
import readline from "node:readline"
import chalk from "chalk"

const { blue, green, magenta, red } = chalk

// --- Types ---

/** Package.json file represented as an object. */
interface PackageJson {
  [key: string]: unknown
  version?: string
}

// --- Helpers ---

/**
 * Prints a message to console.
 *
 * @param msg Message to print.
 * @param color Optional color function from chalk.
 */
const print = (msg: string, color = blue): void => {
  console.info(color(`\n${msg}`))
}

/**
 * Runs a command using execSync().
 *
 * @param cmd Command to run.
 * @param opts Options to pass to execSync().
 */
const run = (cmd: string, opts?: ExecSyncOptions): void => {
  try {
    execSync(cmd, opts ?? { stdio: "inherit" })
  } catch (err) {
    const error = err as { stderr?: Buffer; message?: string }
    console.error(red(error.stderr?.toString() ?? error.message ?? "Unknown error"))
    process.exit(1)
  }
}

/**
 * Runs a command asynchronously, prefixing each line of its output with a colored label.
 *
 * @param label Label to prefix output lines with.
 * @param cmd Command to run.
 * @param color Color function from chalk for the label.
 * @returns Exit code of the command.
 */
const runPrefixed = async (label: string, cmd: string, color: typeof blue): Promise<number> =>
  await new Promise((resolve) => {
    const prefix = color(`[${label}]`)
    const child = spawn(cmd, {
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
      // Keep colored output from tools even though stdout/stderr are piped
      env: {
        ...process.env,
        FORCE_COLOR: "1",
        DOTNET_SYSTEM_CONSOLE_ALLOW_ANSI_COLOR_REDIRECTION: "1",
      },
    })

    readline.createInterface({ input: child.stdout }).on("line", (line) => {
      console.info(`${prefix} ${line}`)
    })
    readline.createInterface({ input: child.stderr }).on("line", (line) => {
      console.error(`${prefix} ${line}`)
    })

    child.on("error", (err) => {
      console.error(`${prefix} ${red(err.message)}`)
      resolve(1)
    })
    child.on("close", (code) => {
      resolve(code ?? 1)
    })
  })

/**
 * Runs lint and a production build; exits if either fails.
 */
const lintAndBuild = async (): Promise<void> => {
  print("Running lint and build…")
  if ((await runPrefixed("build", "npm run build", magenta)) !== 0) {
    console.error(red("\nLint or build failed; aborting release."))
    process.exit(1)
  }
}

/**
 * Exits if the git working tree has uncommitted changes or untracked files.
 */
const ensureCleanWorkingTree = (): void => {
  let status = ""
  try {
    status = execSync("git status --porcelain", { encoding: "utf8" }).trim()
  } catch (err) {
    console.error(red((err as Error).message))
    process.exit(1)
  }

  if (status) {
    console.error(red("\nRefusing to release: working tree has uncommitted changes.\n"))
    console.error(status)
    console.error(red("\nCommit or stash them and try again."))
    process.exit(1)
  }
}

/**
 * Gets new revision number based on current version / date.
 *
 * @param current Current version in YYYY.MM.rev format.
 * @param newYear New year for version.
 * @param newMonth New month for version.
 * @returns New revision number.
 */
const getRev = (current: string, newYear: number, newMonth: number): number => {
  // oxlint-disable-next-line no-magic-numbers
  const [curYear, curMonth, curRev] = current.split(".", 3)

  // If same year and month, increment revision, else reset to 0
  return `${curYear}.${curMonth}` === `${String(newYear)}.${String(newMonth)}`
    ? Number.parseInt(curRev ?? "0") + 1
    : 0
}

/**
 * Generates new version in YYYY.MM.rev format.
 *
 * @param current Current version in YYYY.MM.rev format.
 * @returns Generated version.
 */
const generateVersion = (current: string): string => {
  const now = new Date()
  const newYear = now.getFullYear()
  const newMonth = now.getMonth() + 1 // Months are zero-based
  const rev = getRev(current, newYear, newMonth)
  return `${String(newYear)}.${String(newMonth)}.${String(rev)}`
}

// --- Main Code ---

// Make sure nothing unrelated gets swept into the release commit
ensureCleanWorkingTree()

await lintAndBuild()

// Stop if the build step modified tracked files
ensureCleanWorkingTree()

const rootPkg = JSON.parse(await fs.readFile("./package.json", "utf8")) as PackageJson
const newVersion = generateVersion(rootPkg.version ?? "0.0.0")
const newTag = `v${newVersion}`

print(`Updating version to ${newVersion}…`)
run(`npm version ${newVersion} --no-git-tag-version`)

print("Updating CHANGELOG.md…")
run("npx auto-changelog -p --unreleased && npx oxfmt CHANGELOG.md")

print(`Creating "chore(release): ${newTag}" commit…`)
run(
  `git add package.json package-lock.json CHANGELOG.md && git commit -m "chore(release): ${newTag}"`
)

print(`Adding ${newTag} tag…`)
run(`git tag ${newTag}`)

// Push commit and tag together; the tag triggers the GitHub release workflow
print("Pushing commit and tag to remote…")
run(`git push --atomic origin HEAD ${newTag}`)

print(`Done! GitHub Actions will publish ${newTag}.`, green)
