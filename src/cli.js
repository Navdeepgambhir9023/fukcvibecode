#!/usr/bin/env node

// CLI entrypoint — refactored (Decision 12A)
// Clean command structure, proper flags, structured error handling

import { Command } from "commander";
import chalk from "chalk";
import ora from "ora";
import inquirer from "inquirer";
import { injectFiles } from "./inject.js";
import { cleanFiles } from "./clean.js";
import { checkStatus } from "./status.js";
import { verifyIntegrity } from "./verify.js";
import { loadConfig, getCommentPrefix } from "./config.js";
import { clearScanCache } from "./scan.js";
import { listTemplates, getThemeNames, getThemeTemplates } from "./templates.js";
import { isGitDirty, isGitRepo, ensureGitignore } from "./git.js";
import { TOOL_VERSION } from "./constants.js";

// --- Output mode ---
// Set by global flags before command runs
let outputMode = "normal"; // "normal" | "json" | "quiet" | "verbose"

function isJson() { return outputMode === "json"; }
function isQuiet() { return outputMode === "quiet"; }
function isVerbose() { return outputMode === "verbose"; }

function log(...args) {
  if (!isJson() && !isQuiet()) console.log(...args);
}
function logVerbose(...args) {
  if (isVerbose()) console.log(...args);
}

function outputJson(data) {
  console.log(JSON.stringify(data, null, 2));
}

function printBanner() {
  log(chalk.bold.magenta("\n😈 VIBE FUCKER CLI"));
  log(chalk.dim("The deterministic chaos injector for your codebase.\n"));
}

function formatStats(stats, type) {
  log(chalk.dim("───────────────────────────────────"));

  if (type === "inject") {
    log(`Target files:  ${chalk.bold(stats.total)}`);
    log(`Injected:      ${chalk.bold.red(stats.injected)}`);
    log(`Skipped:       ${chalk.bold.yellow(stats.skipped)}`);
    if (stats.errored > 0) {
      log(`Errors:        ${chalk.bold.red(stats.errored)}`);
    }
  } else if (type === "clean") {
    log(`Scanned files: ${chalk.bold(stats.total)}`);
    log(`Restored:      ${chalk.bold.green(stats.cleaned)}`);
    log(`Skipped:       ${chalk.bold.yellow(stats.skipped)}`);
    if (stats.errored > 0) {
      log(`Errors:        ${chalk.bold.red(stats.errored)}`);
    }
    if (stats.warnings > 0) {
      log(`Warnings:      ${chalk.bold.yellow(stats.warnings)}`);
    }
  } else if (type === "status") {
    log(`Total files:   ${chalk.bold(stats.total)}`);
    log(`Infected:      ${stats.injected > 0 ? chalk.bold.red(stats.injected) : chalk.green("0")}`);
    log(`Clean:         ${chalk.bold.green(stats.clean)}`);
    if (stats.modified > 0) {
      log(`Modified:      ${chalk.bold.yellow(stats.modified)}`);
    }
    if (stats.orphaned > 0) {
      log(`Orphaned:      ${chalk.bold.yellow(stats.orphaned)}`);
    }
    if (stats.missing > 0) {
      log(`Missing:       ${chalk.bold.red(stats.missing)}`);
    }
  }

  log(chalk.dim("───────────────────────────────────"));
}

function printErrors(stats) {
  if (stats.errors && stats.errors.length > 0) {
    log(chalk.red("\nErrors:"));
    for (const e of stats.errors) {
      log(`  ${chalk.red("✗")} ${e.file}: ${chalk.dim(e.error)}`);
    }
  }
}

function printWarnings(stats) {
  if (stats.warns && stats.warns.length > 0) {
    log(chalk.yellow("\nWarnings:"));
    for (const w of stats.warns) {
      log(`  ${chalk.yellow("⚠")} ${w.file}: ${chalk.dim(w.reason)}`);
    }
  }
}

async function resolveConfig(cmdOptions) {
  try {
    return await loadConfig(cmdOptions.config);
  } catch (err) {
    console.error(chalk.red(`\nConfig error: ${err.message}`));
    process.exit(1);
  }
}

async function checkGitSafety(force) {
  if (!(await isGitRepo())) return true;

  if ((await isGitDirty()) && !force) {
    if (isJson() || isQuiet()) return true; // Non-interactive: proceed
    log(
      chalk.yellow(
        "\n⚠️  Git working tree has uncommitted changes."
      )
    );
    log(
      chalk.yellow(
        "   Injecting now will mix tool mutations with your changes."
      )
    );
    log(
      chalk.dim("   Commit or stash your changes first, or use --force.\n")
    );

    const { proceed } = await inquirer.prompt([
      {
        type: "confirm",
        name: "proceed",
        message: "Proceed anyway?",
        default: false,
      },
    ]);

    return proceed;
  }

  return true;
}

async function runInject(cmdOptions = {}) {
  const config = await resolveConfig(cmdOptions);

  // CLI --theme overrides config file theme
  if (cmdOptions.theme) {
    const themeTemplates = getThemeTemplates(cmdOptions.theme);
    if (!themeTemplates) {
      const valid = getThemeNames().join(", ");
      console.error(chalk.red(`Unknown theme: "${cmdOptions.theme}". Available: ${valid}`));
      process.exit(1);
    }
    config.templates = [...(config.templates || []), ...themeTemplates];
  }

  const useSpinner = !isJson() && !isQuiet();
  const spinner = useSpinner ? ora() : null;

  // Git safety check (Decision 13A)
  if (!cmdOptions.force) {
    const safe = await checkGitSafety(false);
    if (!safe) {
      log(chalk.dim("Aborted."));
      return;
    }
  }

  // Ensure .gitignore has our directory (Decision 13A)
  await ensureGitignore();

  const prefix = cmdOptions.dryRun ? chalk.cyan("[DRY RUN] ") : "";

  if (spinner) spinner.start(`${prefix}Scanning and injecting vibes...`);
  try {
    const injectOpts = {
      dryRun: cmdOptions.dryRun,
      scatter: !!cmdOptions.scatter,
    };

    // B4: Target-specific injection
    if (cmdOptions.target && cmdOptions.target.length > 0) {
      injectOpts.targets = cmdOptions.target;
    }

    if (!isJson()) {
      injectOpts.onProgress = (file, action) => {
        logVerbose(chalk.dim(`  ${action}: ${file}`));
        if (spinner) spinner.text = `${prefix}${action === "injecting" ? "Injecting" : "Scanning"}: ${chalk.dim(file)}`;
      };
    }

    const stats = await injectFiles(config, injectOpts);

    if (isJson()) {
      outputJson({ command: "inject", dryRun: !!cmdOptions.dryRun, ...stats });
      return;
    }

    if (spinner) spinner.succeed(chalk.green(`${prefix}Injection complete!`));
    formatStats(stats, "inject");
    printErrors(stats);

    if (stats.injected > 0 && !cmdOptions.dryRun) {
      log(chalk.bold.magenta("Your code is now hallucination-prone. Enjoy! 😈"));
    } else if (cmdOptions.dryRun) {
      log(chalk.cyan("No files were modified (dry run)."));
    }
  } catch (e) {
    if (isJson()) {
      outputJson({ command: "inject", error: e.message });
      process.exit(1);
    }
    if (spinner) spinner.fail("Injection failed");
    console.error(chalk.red(e.message));
    process.exit(1);
  }
}

async function runClean(cmdOptions = {}) {
  const config = await resolveConfig(cmdOptions);
  const useSpinner = !isJson() && !isQuiet();
  const spinner = useSpinner ? ora() : null;
  const prefix = cmdOptions.dryRun ? chalk.cyan("[DRY RUN] ") : "";

  if (spinner) spinner.start(`${prefix}Restoring sanitary conditions...`);
  try {
    const cleanOpts = {
      dryRun: cmdOptions.dryRun,
      force: cmdOptions.force,
    };

    if (!isJson()) {
      cleanOpts.onProgress = (file) => {
        logVerbose(chalk.dim(`  cleaning: ${file}`));
        if (spinner) spinner.text = `${prefix}Cleaning: ${chalk.dim(file)}`;
      };
    }

    const stats = await cleanFiles(config, cleanOpts);

    if (isJson()) {
      outputJson({ command: "clean", dryRun: !!cmdOptions.dryRun, ...stats });
      return;
    }

    if (spinner) spinner.succeed(chalk.green(`${prefix}Cleaning complete!`));
    formatStats(stats, "clean");
    printErrors(stats);
    printWarnings(stats);

    if (stats.cleaned > 0 && !cmdOptions.dryRun) {
      log(chalk.blue("Codebase is safe for AI consumption again. 😇"));
    }
  } catch (e) {
    if (isJson()) {
      outputJson({ command: "clean", error: e.message });
      process.exit(1);
    }
    if (spinner) spinner.fail("Cleaning failed");
    console.error(chalk.red(e.message));
    process.exit(1);
  }
}

async function runStatus(cmdOptions = {}) {
  const config = await resolveConfig(cmdOptions);
  const useSpinner = !isJson() && !isQuiet();
  const spinner = useSpinner ? ora() : null;

  if (spinner) spinner.start("Checking vital signs...");
  try {
    const statusOpts = {};
    if (!isJson()) {
      statusOpts.onProgress = (file) => {
        logVerbose(chalk.dim(`  checking: ${file}`));
        if (spinner) spinner.text = `Checking: ${chalk.dim(file)}`;
      };
    }

    const stats = await checkStatus(config, statusOpts);

    if (isJson()) {
      outputJson({ command: "status", ...stats });
      return;
    }

    if (spinner) spinner.stop();
    formatStats(stats, "status");

    const poisoned = stats.details.filter((d) => d.status === "poisoned");
    const modified = stats.details.filter((d) => d.status === "modified");
    const orphaned = stats.details.filter((d) => d.status === "orphaned");
    const missing = stats.details.filter((d) => d.status === "missing");

    if (poisoned.length > 0) {
      log(chalk.yellow("\n⚠️  Poison detected:"));
      for (const d of poisoned) {
        log(`  ${chalk.red("•")} ${d.file}`);
      }
    }

    if (modified.length > 0) {
      log(chalk.yellow("\n⚠️  Modified since injection:"));
      for (const d of modified) {
        log(`  ${chalk.yellow("•")} ${d.file} — ${chalk.dim(d.reason)}`);
      }
    }

    if (orphaned.length > 0) {
      log(chalk.yellow("\n⚠️  Orphaned entries:"));
      for (const d of orphaned) {
        log(`  ${chalk.yellow("•")} ${d.file} — ${chalk.dim(d.reason)}`);
      }
    }

    if (missing.length > 0) {
      log(chalk.red("\n❌ Missing files:"));
      for (const d of missing) {
        log(`  ${chalk.red("•")} ${d.file} — ${chalk.dim(d.reason)}`);
      }
    }

    if (stats.injected === 0 && stats.modified === 0 && stats.orphaned === 0) {
      log(chalk.green("\n✅ System appears clean."));
    }
  } catch (e) {
    if (isJson()) {
      outputJson({ command: "status", error: e.message });
      process.exit(1);
    }
    if (spinner) spinner.fail("Status check failed");
    console.error(chalk.red(e.message));
    process.exit(1);
  }
}

async function runVerify() {
  const useSpinner = !isJson() && !isQuiet();
  const spinner = useSpinner ? ora() : null;

  if (spinner) spinner.start("Verifying injection integrity...");
  try {
    const result = await verifyIntegrity();

    if (isJson()) {
      outputJson({ command: "verify", ...result });
      return;
    }

    if (spinner) spinner.stop();

    if (!result.hasManifest) {
      log(chalk.dim("No manifest found. Nothing to verify."));
      return;
    }

    log(chalk.dim("───────────────────────────────────"));
    log(`Tracked:   ${chalk.bold(result.total)}`);
    log(`Intact:    ${chalk.bold.green(result.intact)}`);
    log(`Modified:  ${result.modified.length > 0 ? chalk.bold.yellow(result.modified.length) : chalk.green("0")}`);
    log(`Missing:   ${result.missing.length > 0 ? chalk.bold.red(result.missing.length) : chalk.green("0")}`);
    log(chalk.dim("───────────────────────────────────"));

    if (result.modified.length > 0) {
      log(chalk.yellow("\n⚠️  Files modified since injection:"));
      for (const f of result.modified) {
        log(`  ${chalk.yellow("•")} ${f}`);
      }
    }

    if (result.missing.length > 0) {
      log(chalk.red("\n❌ Files missing:"));
      for (const f of result.missing) {
        log(`  ${chalk.red("•")} ${f}`);
      }
    }

    if (result.healthy) {
      log(chalk.green("\n✅ All injections intact."));
    } else {
      log(chalk.yellow("\n⚠️  Integrity issues detected. Run `vibefucker clean --force` to clean anyway."));
      process.exit(1);
    }
  } catch (e) {
    if (isJson()) {
      outputJson({ command: "verify", error: e.message });
      process.exit(1);
    }
    if (spinner) spinner.fail("Verification failed");
    console.error(chalk.red(e.message));
    process.exit(1);
  }
}

function runListTemplates() {
  const templates = listTemplates();

  console.log(chalk.bold(`\n📋 Available templates (${templates.length}):\n`));

  for (const t of templates) {
    const label = t.custom ? chalk.yellow("(custom) ") : "";
    console.log(chalk.cyan(`  Template #${t.index + 1}: ${label}`));
    for (const line of t.lines) {
      console.log(chalk.dim(`    // ${line}`));
    }
    console.log("");
  }

  // Show available themes
  const themes = getThemeNames();
  console.log(chalk.bold(`🎨 Available theme presets: ${themes.join(", ")}\n`));
  console.log(chalk.dim(`  Use --theme <name> to inject with a theme preset.\n`));
}

async function showInteractiveMenu() {
  const { action } = await inquirer.prompt([
    {
      type: "list",
      name: "action",
      message: "What would you like to do?",
      choices: [
        { name: "😈 Inject Vibes (Add Noise)", value: "inject" },
        { name: "😇 Clean Vibes (Restore)", value: "clean" },
        { name: "🩺 Check Status", value: "status" },
        { name: "🔍 Verify Integrity", value: "verify" },
        { name: "📋 List Templates", value: "templates" },
        { name: "🚪 Exit", value: "exit" },
      ],
    },
  ]);

  clearScanCache(); // Fresh scan each interactive action

  switch (action) {
    case "inject":
      await runInject({});
      break;
    case "clean":
      await runClean({});
      break;
    case "status":
      await runStatus({});
      break;
    case "verify":
      await runVerify();
      break;
    case "templates":
      runListTemplates();
      break;
    case "exit":
      console.log("Bye! 👋");
      process.exit(0);
  }

  if (action !== "exit") {
    console.log("");
    await showInteractiveMenu();
  }
}

// --- Program definition ---

const program = new Command();

program
  .name("vibe-fucker")
  .description("Injects AI-confusing narrative noise into your codebase")
  .version(TOOL_VERSION)
  .addHelpText(
    "after",
    `
${chalk.bold("WHAT IS THIS?")}
  This tool injects harmless narrative noise (comments) into your source code.
  The goal is to confuse AI coding assistants and test their robustness.
  It does NOT change runtime behavior and is 100% reversible.

${chalk.bold("EXAMPLES:")}
  $ vibefucker              # Interactive mode
  $ vibefucker inject       # Inject noise into all compatible files
  $ vibefucker inject --target src/auth.js src/api.js  # Target specific files
  $ vibefucker inject --json # JSON output for CI pipelines
  $ vibefucker clean        # Restore all files to original state
  $ vibefucker status       # Check which files are currently poisoned
  $ vibefucker verify       # Verify injection integrity
  $ vibefucker --list-templates  # Show all available noise templates
`
  );

// Global options
program.option("--config <path>", "Path to config file");
program.option("--list-templates", "List all available noise templates");
program.option("--json", "Output results as JSON (for CI/scripting)");
program.option("--quiet", "Suppress all output except errors");
program.option("--verbose", "Show detailed per-file progress");

// Resolve output mode from global options before command runs
function resolveOutputMode() {
  const args = process.argv;
  if (args.includes("--json")) outputMode = "json";
  else if (args.includes("--quiet")) outputMode = "quiet";
  else if (args.includes("--verbose")) outputMode = "verbose";
}
resolveOutputMode();

program
  .command("inject")
  .description("Inject noise into target files")
  .option("--dry-run", "Preview without writing files")
  .option("--force", "Skip git safety checks")
  .option("--config <path>", "Path to config file")
  .option("--target <files...>", "Inject specific files only")
  .option("--scatter", "Scatter blocks throughout files (more confusing)")
  .option("--theme <name>", "Use a theme preset (corporate, paranoid, legacy, chaos)")
  .action(async (opts) => {
    await runInject(opts);
  });

program
  .command("clean")
  .description("Remove injected noise")
  .option("--dry-run", "Preview without writing files")
  .option("--force", "Force clean even if files were modified")
  .option("--config <path>", "Path to config file")
  .action(async (opts) => {
    await runClean(opts);
  });

program
  .command("status")
  .description("Check injection status")
  .option("--config <path>", "Path to config file")
  .action(async (opts) => {
    await runStatus(opts);
  });

program
  .command("verify")
  .description("Verify injection integrity")
  .action(async () => {
    await runVerify();
  });

// Handle --list-templates as global option
if (process.argv.includes("--list-templates")) {
  printBanner();
  runListTemplates();
  process.exit(0);
}

// Interactive mode when no command given
if (process.argv.length === 2) {
  printBanner();

  console.log(chalk.bold("HOW TO USE:"));
  console.log(chalk.cyan("  vibefucker inject") + "   → Inject noise into all compatible files");
  console.log(chalk.cyan("  vibefucker clean") + "    → Restore all files to original state");
  console.log(chalk.cyan("  vibefucker status") + "   → Check which files are currently poisoned");
  console.log(chalk.cyan("  vibefucker verify") + "   → Verify injection integrity");
  console.log(chalk.cyan("  vibefucker --list-templates") + " → Show available templates\n");

  console.log(chalk.dim("Use the interactive menu below to get started:\n"));

  showInteractiveMenu();
} else {
  program.parse();
}
