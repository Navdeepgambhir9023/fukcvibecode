// VS Code Extension for Vibe-Fucker
// Wraps the CLI to provide editor integration

const vscode = require("vscode");
const { exec } = require("child_process");
const path = require("path");

/**
 * Run a vibe-fucker CLI command and return the parsed JSON result.
 * @param {string} args - CLI arguments
 * @param {string} cwd - Working directory
 * @returns {Promise<{stdout: string, stderr: string, parsed?: object}>}
 */
function runVibeFucker(args, cwd) {
  return new Promise((resolve, reject) => {
    exec(`npx fukcvibecode ${args} --json`, { cwd, encoding: "utf-8" }, (err, stdout, stderr) => {
      let parsed;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        // Non-JSON output is fine for some commands
      }
      if (err && !parsed) {
        reject(new Error(stderr || err.message));
      } else {
        resolve({ stdout, stderr, parsed });
      }
    });
  });
}

/**
 * Get the workspace root folder.
 * @returns {string | undefined}
 */
function getWorkspaceRoot() {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) return undefined;
  return folders[0].uri.fsPath;
}

/**
 * Build inject flags from VS Code settings.
 * @returns {string}
 */
function getInjectFlags() {
  const config = vscode.workspace.getConfiguration("vibefucker");
  const flags = [];

  if (config.get("scatter")) {
    flags.push("--scatter");
  }

  const theme = config.get("theme");
  if (theme) {
    flags.push(`--theme ${theme}`);
  }

  return flags.join(" ");
}

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
  // ── Inject All ──
  context.subscriptions.push(
    vscode.commands.registerCommand("vibefucker.inject", async () => {
      const cwd = getWorkspaceRoot();
      if (!cwd) {
        vscode.window.showErrorMessage("No workspace folder open.");
        return;
      }

      const flags = getInjectFlags();

      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: "Vibe-Fucker: Injecting noise...",
          cancellable: false,
        },
        async () => {
          try {
            const { parsed } = await runVibeFucker(`inject --force ${flags}`, cwd);
            if (parsed) {
              vscode.window.showInformationMessage(
                `😈 Injected ${parsed.injected} files, skipped ${parsed.skipped}.`
              );
            }
          } catch (err) {
            vscode.window.showErrorMessage(`Injection failed: ${err.message}`);
          }
        }
      );
    })
  );

  // ── Inject Scatter ──
  context.subscriptions.push(
    vscode.commands.registerCommand("vibefucker.injectScatter", async () => {
      const cwd = getWorkspaceRoot();
      if (!cwd) {
        vscode.window.showErrorMessage("No workspace folder open.");
        return;
      }

      const config = vscode.workspace.getConfiguration("vibefucker");
      const theme = config.get("theme");
      const themeFlag = theme ? `--theme ${theme}` : "";

      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: "Vibe-Fucker: Scatter injecting...",
          cancellable: false,
        },
        async () => {
          try {
            const { parsed } = await runVibeFucker(`inject --force --scatter ${themeFlag}`, cwd);
            if (parsed) {
              vscode.window.showInformationMessage(
                `😈 Scatter-injected ${parsed.injected} files!`
              );
            }
          } catch (err) {
            vscode.window.showErrorMessage(`Scatter injection failed: ${err.message}`);
          }
        }
      );
    })
  );

  // ── Clean All ──
  context.subscriptions.push(
    vscode.commands.registerCommand("vibefucker.clean", async () => {
      const cwd = getWorkspaceRoot();
      if (!cwd) {
        vscode.window.showErrorMessage("No workspace folder open.");
        return;
      }

      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: "Vibe-Fucker: Cleaning...",
          cancellable: false,
        },
        async () => {
          try {
            const { parsed } = await runVibeFucker("clean --force", cwd);
            if (parsed) {
              vscode.window.showInformationMessage(
                `😇 Cleaned ${parsed.cleaned} files.`
              );
            }
          } catch (err) {
            vscode.window.showErrorMessage(`Clean failed: ${err.message}`);
          }
        }
      );
    })
  );

  // ── Status ──
  context.subscriptions.push(
    vscode.commands.registerCommand("vibefucker.status", async () => {
      const cwd = getWorkspaceRoot();
      if (!cwd) {
        vscode.window.showErrorMessage("No workspace folder open.");
        return;
      }

      try {
        const { parsed } = await runVibeFucker("status", cwd);
        if (parsed) {
          const msg = parsed.injected > 0
            ? `⚠️ ${parsed.injected} files poisoned, ${parsed.clean} clean.`
            : `✅ All ${parsed.total} files clean.`;
          vscode.window.showInformationMessage(msg);
        }
      } catch (err) {
        vscode.window.showErrorMessage(`Status check failed: ${err.message}`);
      }
    })
  );

  // ── Verify ──
  context.subscriptions.push(
    vscode.commands.registerCommand("vibefucker.verify", async () => {
      const cwd = getWorkspaceRoot();
      if (!cwd) {
        vscode.window.showErrorMessage("No workspace folder open.");
        return;
      }

      try {
        const { parsed } = await runVibeFucker("verify", cwd);
        if (parsed) {
          if (parsed.healthy) {
            vscode.window.showInformationMessage(`✅ All ${parsed.intact} injections intact.`);
          } else {
            vscode.window.showWarningMessage(
              `⚠️ ${parsed.modified?.length || 0} modified, ${parsed.missing?.length || 0} missing.`
            );
          }
        }
      } catch (err) {
        vscode.window.showErrorMessage(`Verify failed: ${err.message}`);
      }
    })
  );

  // ── Inject This File (context menu) ──
  context.subscriptions.push(
    vscode.commands.registerCommand("vibefucker.injectFile", async (uri) => {
      const cwd = getWorkspaceRoot();
      if (!cwd) {
        vscode.window.showErrorMessage("No workspace folder open.");
        return;
      }

      const filePath = uri
        ? uri.fsPath
        : vscode.window.activeTextEditor?.document.uri.fsPath;

      if (!filePath) {
        vscode.window.showErrorMessage("No file selected.");
        return;
      }

      const relative = path.relative(cwd, filePath);
      const flags = getInjectFlags();

      try {
        const { parsed } = await runVibeFucker(`inject --force --target ${relative} ${flags}`, cwd);
        if (parsed && parsed.injected > 0) {
          vscode.window.showInformationMessage(`😈 Injected: ${relative}`);
        } else {
          vscode.window.showInformationMessage(`Skipped: ${relative} (already injected)`);
        }
      } catch (err) {
        vscode.window.showErrorMessage(`Inject failed: ${err.message}`);
      }
    })
  );

  // ── Clean This File (context menu) ──
  context.subscriptions.push(
    vscode.commands.registerCommand("vibefucker.cleanFile", async (uri) => {
      const cwd = getWorkspaceRoot();
      if (!cwd) {
        vscode.window.showErrorMessage("No workspace folder open.");
        return;
      }

      const filePath = uri
        ? uri.fsPath
        : vscode.window.activeTextEditor?.document.uri.fsPath;

      if (!filePath) {
        vscode.window.showErrorMessage("No file selected.");
        return;
      }

      const relative = path.relative(cwd, filePath);

      try {
        await runVibeFucker(`clean --force`, cwd);
        vscode.window.showInformationMessage(`😇 Cleaned: ${relative}`);
      } catch (err) {
        vscode.window.showErrorMessage(`Clean failed: ${err.message}`);
      }
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
