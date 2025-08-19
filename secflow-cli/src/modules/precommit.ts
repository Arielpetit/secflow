import { Config } from '../types/index.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs-extra';
import path from 'path';

const execAsync = promisify(exec);

export interface PrecommitResult {
  type: 'precommit';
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
}

export class PrecommitModule {
  private config: Config;

  constructor(config: Config) {
    this.config = config;
  }

  async run(): Promise<PrecommitResult> {
    const startTime = Date.now();
    const spinner = ora('🔍 Running pre-commit security scan...').start();
    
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

      // Run Semgrep for static analysis
      if (await this.isToolInstalled('semgrep')) {
        tools.push('semgrep');
        spinner.text = '🔍 Running Semgrep (static analysis)...';
        const semgrepFindings = await this.runSemgrep();
        findings.push(...semgrepFindings);
      }

      // Run Bandit for Python security
      if (await this.isToolInstalled('bandit')) {
        tools.push('bandit');
        spinner.text = '🔍 Running Bandit (Python security)...';
        const banditFindings = await this.runBandit();
        findings.push(...banditFindings);
      }

      // Run Safety for Python dependencies
      if (await this.isToolInstalled('safety')) {
        tools.push('safety');
        spinner.text = '🔍 Running Safety (Python dependencies)...';
        const safetyFindings = await this.runSafety();
        findings.push(...safetyFindings);
      }

      // Run npm audit for Node.js dependencies
      if (await this.isPackageManagerInstalled('npm')) {
        tools.push('npm audit');
        spinner.text = '🔍 Running npm audit (Node.js dependencies)...';
        const npmFindings = await this.runNpmAudit();
        findings.push(...npmFindings);
      }

      const duration = Date.now() - startTime;
      spinner.succeed(`✅ Pre-commit scan completed in ${duration}ms`);

      // Display summary
      this.displayFindingsSummary(findings);

      return {
        type: 'precommit',
        status: 'success',
        tools,
        findings,
        duration
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      spinner.fail('❌ Pre-commit scan failed');
      
      return {
        type: 'precommit',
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

  private async isPackageManagerInstalled(packageManager: string): Promise<boolean> {
    try {
      await execAsync(`${packageManager} --version`);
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
        tool: 'gitleaks'
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  Gitleaks scan failed or no secrets found'));
      return [];
    }
  }

  private async runSemgrep(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('semgrep scan --json --config auto');
      const results = JSON.parse(stdout);
      
      return results.results.map((finding: any) => ({
        id: `semgrep-${finding.check_id}`,
        title: finding.message,
        description: finding.message,
        severity: this.mapSemgrepSeverity(finding.extra.severity),
        file: finding.path,
        line: finding.start.line,
        column: finding.start.col,
        snippet: finding.extra.lines,
        remediation: finding.extra.fix || 'Review and fix the security issue',
        tool: 'semgrep'
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  Semgrep scan failed or no issues found'));
      return [];
    }
  }

  private async runBandit(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('bandit -r . -f json');
      const results = JSON.parse(stdout);
      
      return results.results.map((finding: any) => ({
        id: `bandit-${finding.test_id}`,
        title: finding.issue_text,
        description: finding.issue_text,
        severity: this.mapBanditSeverity(finding.issue_severity),
        file: finding.filename,
        line: finding.line_number,
        snippet: finding.code,
        remediation: 'Review and fix the Python security issue',
        tool: 'bandit'
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  Bandit scan failed or no Python files found'));
      return [];
    }
  }

  private async runSafety(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('safety check --json');
      const results = JSON.parse(stdout);
      
      return results.map((finding: any) => ({
        id: `safety-${finding.package}`,
        title: `Vulnerable package: ${finding.package}`,
        description: finding.description || `Vulnerability in ${finding.package}`,
        severity: this.mapSafetySeverity(finding.severity),
        remediation: `Update ${finding.package} to a secure version`,
        tool: 'safety'
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  Safety scan failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runNpmAudit(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('npm audit --json');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.vulnerabilities) {
        Object.values(results.vulnerabilities).forEach((vuln: any) => {
          findings.push({
            id: `npm-${vuln.name}`,
            title: `Vulnerable package: ${vuln.name}`,
            description: vuln.title || `Vulnerability in ${vuln.name}`,
            severity: this.mapNpmSeverity(vuln.severity),
            remediation: `Run 'npm audit fix' or update ${vuln.name}`,
            tool: 'npm audit'
          });
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  npm audit failed or no vulnerabilities found'));
      return [];
    }
  }

  private mapSemgrepSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'error': return 'critical';
      case 'warning': return 'high';
      case 'info': return 'medium';
      default: return 'low';
    }
  }

  private mapBanditSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'high': return 'critical';
      case 'medium': return 'high';
      case 'low': return 'medium';
      default: return 'low';
    }
  }

  private mapSafetySeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'high': return 'critical';
      case 'medium': return 'high';
      case 'low': return 'medium';
      default: return 'low';
    }
  }

  private mapNpmSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'critical': return 'critical';
      case 'high': return 'high';
      case 'moderate': return 'medium';
      case 'low': return 'low';
      default: return 'info';
    }
  }

  private displayFindingsSummary(findings: Finding[]): void {
    if (findings.length === 0) {
      console.log(chalk.green('🎉 No security issues found!'));
      return;
    }

    const critical = findings.filter(f => f.severity === 'critical').length;
    const high = findings.filter(f => f.severity === 'high').length;
    const medium = findings.filter(f => f.severity === 'medium').length;
    const low = findings.filter(f => f.severity === 'low').length;

    console.log(chalk.blue('\n📊 Pre-commit Scan Results:'));
    console.log(chalk.gray('='.repeat(40)));
    console.log(`Total findings: ${findings.length}`);
    console.log(`Critical: ${chalk.red(critical)}`);
    console.log(`High: ${chalk.yellow(high)}`);
    console.log(`Medium: ${chalk.blue(medium)}`);
    console.log(`Low: ${chalk.green(low)}`);
    console.log(chalk.gray('='.repeat(40)));

    if (critical > 0 || high > 0) {
      console.log(chalk.red('❌ Critical or high severity issues found. Please fix before committing.'));
    } else {
      console.log(chalk.green('✅ No critical issues found. Safe to commit.'));
    }
  }
} 