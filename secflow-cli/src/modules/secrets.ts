import { Config } from '../types/index.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs-extra';
import path from 'path';

const execAsync = promisify(exec);

export interface SecretsResult {
  type: 'secrets';
  status: 'success' | 'failed';
  tools: string[];
  findings: Finding[];
  duration: number;
  error?: string;
}

export interface Finding {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  file?: string;
  line?: number;
  column?: number;
  snippet?: string;
  remediation?: string;
  tool: string;
  secret?: string;
  rule?: string;
}

export class SecretsModule {
  private config: Config;

  constructor(config: Config) {
    this.config = config;
  }

  async run(): Promise<SecretsResult> {
    const startTime = Date.now();
    const spinner = ora('🔍 Running secrets detection scan...').start();
    
    try {
      const findings: Finding[] = [];
      const tools: string[] = [];
      
      // Run Gitleaks for secrets detection
      if (await this.isToolInstalled('gitleaks')) {
        tools.push('gitleaks');
        spinner.text = '🔍 Running Gitleaks (secrets detection)...';
        const gitleaksFindings = await this.runGitleaks();
        findings.push(...gitleaksFindings);
      }

      // Run TruffleHog for secrets detection
      if (await this.isToolInstalled('trufflehog')) {
        tools.push('trufflehog');
        spinner.text = '🔍 Running TruffleHog (secrets detection)...';
        const trufflehogFindings = await this.runTruffleHog();
        findings.push(...trufflehogFindings);
      }

      // Run Git-secrets for AWS secrets detection
      if (await this.isToolInstalled('git-secrets')) {
        tools.push('git-secrets');
        spinner.text = '🔍 Running Git-secrets (AWS secrets detection)...';
        const gitSecretsFindings = await this.runGitSecrets();
        findings.push(...gitSecretsFindings);
      }

      // Run Detect-secrets for secrets detection
      if (await this.isToolInstalled('detect-secrets')) {
        tools.push('detect-secrets');
        spinner.text = '🔍 Running Detect-secrets (secrets detection)...';
        const detectSecretsFindings = await this.runDetectSecrets();
        findings.push(...detectSecretsFindings);
      }

      // Run Repo-supervisor for repository secrets scanning
      if (await this.isToolInstalled('repo-supervisor')) {
        tools.push('repo-supervisor');
        spinner.text = '🔍 Running Repo-supervisor (repository secrets scanning)...';
        const repoSupervisorFindings = await this.runRepoSupervisor();
        findings.push(...repoSupervisorFindings);
      }

      const duration = Date.now() - startTime;
      spinner.succeed(`✅ Secrets detection scan completed in ${duration}ms`);

      // Display summary
      this.displayFindingsSummary(findings);

      return {
        type: 'secrets',
        status: 'success',
        tools,
        findings,
        duration
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      spinner.fail('❌ Secrets detection scan failed');
      
      return {
        type: 'secrets',
        status: 'failed',
        tools: [],
        findings: [],
        duration,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async isToolInstalled(tool: string): Promise<boolean> {
    try {
      await execAsync(`${tool} --version`);
      return true;
    } catch {
      return false;
    }
  }

  private async runGitleaks(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('gitleaks detect --source . --json --no-git');
      const results = JSON.parse(stdout);
      
      return results.map((finding: any) => ({
        id: `gitleaks-${finding.ruleID}`,
        title: `Secret detected: ${finding.ruleID}`,
        description: `A secret was detected in the code: ${finding.description || finding.ruleID}`,
        severity: 'critical',
        file: finding.file,
        line: finding.startLine,
        column: finding.startColumn,
        snippet: finding.secret,
        remediation: 'Remove the secret from the code and use environment variables or secure storage',
        tool: 'gitleaks',
        secret: finding.secret,
        rule: finding.ruleID
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  Gitleaks scan failed or no secrets found'));
      return [];
    }
  }

  private async runTruffleHog(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('trufflehog filesystem . --json');
      const lines = stdout.trim().split('\n');
      const findings: Finding[] = [];
      
      lines.forEach(line => {
        try {
          const result = JSON.parse(line);
          if (result.raw) {
            findings.push({
              id: `trufflehog-${result.detectorName}`,
              title: `Secret detected: ${result.detectorName}`,
              description: `A secret was detected by TruffleHog: ${result.detectorName}`,
              severity: 'critical',
              file: result.sourceMetadata?.data?.Filesystem?.file,
              line: result.sourceMetadata?.data?.Filesystem?.line,
              snippet: result.raw,
              remediation: 'Remove the secret from the code and use environment variables or secure storage',
              tool: 'trufflehog',
              secret: result.raw,
              rule: result.detectorName
            });
          }
        } catch (parseError) {
          // Skip invalid JSON lines
        }
      });
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  TruffleHog scan failed or no secrets found'));
      return [];
    }
  }

  private async runGitSecrets(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('git secrets --scan');
      const findings: Finding[] = [];
      
      // Parse git-secrets output (it doesn't output JSON)
      const lines = stdout.split('\n');
      lines.forEach(line => {
        if (line.includes('WARNING:')) {
          const match = line.match(/WARNING: (.+) found in (.+):(\d+)/);
          if (match) {
            findings.push({
              id: `git-secrets-${Date.now()}`,
              title: 'AWS secret detected',
              description: 'An AWS secret was detected in the repository',
              severity: 'critical',
              file: match[2],
              line: parseInt(match[3]),
              snippet: match[1],
              remediation: 'Remove the AWS secret from the code and use AWS IAM roles or environment variables',
              tool: 'git-secrets',
              secret: match[1],
              rule: 'aws-secret'
            });
          }
        }
      });
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  Git-secrets scan failed or no secrets found'));
      return [];
    }
  }

  private async runDetectSecrets(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('detect-secrets scan --json');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.results) {
        Object.entries(results.results).forEach(([filename, fileResults]: [string, any]) => {
          fileResults.forEach((result: any) => {
            findings.push({
              id: `detect-secrets-${result.type}`,
              title: `Secret detected: ${result.type}`,
              description: `A secret was detected by Detect-secrets: ${result.type}`,
              severity: 'critical',
              file: filename,
              line: result.line_number,
              snippet: result.matched_string,
              remediation: 'Remove the secret from the code and use environment variables or secure storage',
              tool: 'detect-secrets',
              secret: result.matched_string,
              rule: result.type
            });
          });
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  Detect-secrets scan failed or no secrets found'));
      return [];
    }
  }

  private async runRepoSupervisor(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('repo-supervisor scan --json');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.findings) {
        results.findings.forEach((finding: any) => {
          findings.push({
            id: `repo-supervisor-${finding.type}`,
            title: `Secret detected: ${finding.type}`,
            description: finding.description || `A secret was detected by Repo-supervisor: ${finding.type}`,
            severity: 'critical',
            file: finding.file,
            line: finding.line,
            snippet: finding.secret,
            remediation: 'Remove the secret from the code and use environment variables or secure storage',
            tool: 'repo-supervisor',
            secret: finding.secret,
            rule: finding.type
          });
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  Repo-supervisor scan failed or no secrets found'));
      return [];
    }
  }

  private displayFindingsSummary(findings: Finding[]): void {
    if (findings.length === 0) {
      console.log(chalk.green('🎉 No secrets detected!'));
      return;
    }

    const critical = findings.filter(f => f.severity === 'critical').length;
    const high = findings.filter(f => f.severity === 'high').length;
    const medium = findings.filter(f => f.severity === 'medium').length;
    const low = findings.filter(f => f.severity === 'low').length;

    console.log(chalk.blue('\n📊 Secrets Detection Results:'));
    console.log(chalk.gray('='.repeat(40)));
    console.log(`Total findings: ${findings.length}`);
    console.log(`Critical: ${chalk.red(critical)}`);
    console.log(`High: ${chalk.yellow(high)}`);
    console.log(`Medium: ${chalk.blue(medium)}`);
    console.log(`Low: ${chalk.green(low)}`);
    console.log(chalk.gray('='.repeat(40)));

    if (critical > 0 || high > 0) {
      console.log(chalk.red('🚨 CRITICAL: Secrets detected in code! Remove them immediately and rotate any exposed credentials.'));
      console.log(chalk.yellow('💡 Use environment variables, secret management systems, or secure storage instead.'));
    } else {
      console.log(chalk.green('✅ No critical secrets found.'));
    }
  }
} 