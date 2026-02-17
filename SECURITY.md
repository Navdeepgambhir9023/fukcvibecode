# Security Policy

## Scope

This tool intentionally injects misleading comments into source code. By design, it modifies files. This is expected behavior, not a vulnerability.

## What IS a security concern

- Injection of content beyond comments (executable code injection)
- Data exfiltration via the tool
- Supply chain attacks via dependencies
- Escalation beyond the user's file system permissions
- Corruption that cannot be reversed by the `clean` command

## What is NOT a security concern

- The tool modifying files (that's its purpose)
- AI assistants being confused by injected comments (that's the goal)
- Injected comments being committed to git (user responsibility, mitigated by git safety warnings)

## Reporting

If you find a security vulnerability, please open an issue or contact the maintainers directly. Do not exploit vulnerabilities in production environments.

## Responsible Use

This tool is designed for:
- Testing AI coding assistant robustness
- Personal/team development environments
- Research into AI code comprehension

It should NOT be used to:
- Sabotage shared codebases without team consent
- Inject malicious content
- Circumvent code review processes
