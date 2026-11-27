#!/usr/bin/env tsx
/** @file Script generate new version number. */

import { type ExecSyncOptions, execSync, spawn } from "node:child_process"
import fs from "node:fs/promises"
import readline from "node:readline"
import chalk from "chalk"

const { blue, green, magenta, red } = chalk

// --- Types ---

/** Package.json file represented as an object. */
interface PackageJson {
  [key: string]: unknown
  repository?: { url?: string }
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
    const stderr = error.stderr?.toString() ?? error.message ?? "Unknown error"
    // Print error to console
    console.error(red(stderr))
    // Exit app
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
 * Runs `dotnet build` and `npm run lint:frontend` in parallel; exits if either fails.
 */
const buildAndLint = async (): Promise<void> => {
  print("Running dotnet build and lint:frontend…")
  const results = await Promise.all([
    runPrefixed("dotnet build", "dotnet build", blue),
    runPrefixed("lint:frontend", "npm run lint:frontend", magenta),
  ])

  if (results.some((code) => code !== 0)) {
    console.error(red("\nBuild or lint failed; aborting release."))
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
  // Read current version from package.json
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
 * @returns - Generated version.
 */
const generateVersion = (current: string): string => {
  const now = new Date()
  const newYear = now.getFullYear()
  const newMonth = now.getMonth() + 1 // Months are zero-based
  const rev = getRev(current, newYear, newMonth)
  // Return new version string
  return `${String(newYear)}.${String(newMonth)}.${String(rev)}`
}

/**
 * Updates package.json with new version using `npm version`.
 *
 * @param newVersion New release version.
 */
const updateVersion = (newVersion: string): void => {
  print(`Updating version to ${newVersion}…`)
  run(`npm version ${newVersion} --no-git-tag-version`)
}

// --- Main Code ---

// Make sure nothing unrelated gets swept into the release commit by `git add .`
ensureCleanWorkingTree()

// Make sure the backend builds and the frontend passes lint before releasing
await buildAndLint()

// Stop if `dotnet build` updates the OpenAPI doc
ensureCleanWorkingTree()

// Parse top-level package.json file into object
const rootPkg = JSON.parse(await fs.readFile("./package.json", "utf8")) as PackageJson

// Print new version number in YYYY.MM.rev format to console
const newVersion = generateVersion(rootPkg.version ?? "0.0.0")

// Git tag for new version
const newTag = `v${newVersion}`

// Update version in package.json files
updateVersion(newVersion)

// Add updated package.json files and create commit
print('Adding package.json files and creating "chore(release):" commit…')
run(`git add . && git commit -m "chore(release): ${newTag}"`)

// Update CHANGELOG.md and format with oxfmt
print("Updating CHANGELOG.md and adding to previous commit…")
run("auto-changelog -p --unreleased && oxfmt CHANGELOG.md")

// Add CHANGELOG.md to previous commit
print("Adding CHANGELOG.md to previous commit…")
run("git add CHANGELOG.md && git commit --amend --no-edit")

// Generate release notes
print("Generating CHANGELOG.tmp for release notes…")
run(
  "auto-changelog -p --unreleased-only --template=./scripts/changelog-templates/release.hbs --output CHANGELOG.tmp"
)

// Push commits to remote
print("Pushing commits to remote…")
run(`git push`)

// Add version tag
print(`Adding local ${newTag} tag…`)
run(`git tag ${newTag}`)

// Push tags to remote
print("Pushing tags to remote…")
run(`git push origin --tags`)

print("Done!", green)
