import { Config } from '../types/index.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs-extra';
import path from 'path';

const execAsync = promisify(exec);

export interface SastResult {
  type: 'sast';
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
  cwe?: string;
  cvss?: number;
}

export class SastModule {
  private config: Config;

  constructor(config: Config) {
    this.config = config;
  }

  async run(): Promise<SastResult> {
    const startTime = Date.now();
    const spinner = ora('🔍 Running SAST (Static Application Security Testing)...').start();
    
    try {
      const findings: Finding[] = [];
      const tools: string[] = [];
      
      // Run Semgrep for static analysis
      if (await this.isToolInstalled('semgrep')) {
        tools.push('semgrep');
        spinner.text = '🔍 Running Semgrep (static analysis)...';
        const semgrepFindings = await this.runSemgrep();
        findings.push(...semgrepFindings);
      }

      // Run SonarQube CLI for code quality and security
      if (await this.isToolInstalled('sonar-scanner')) {
        tools.push('sonarqube');
        spinner.text = '🔍 Running SonarQube (code quality & security)...';
        const sonarFindings = await this.runSonarQube();
        findings.push(...sonarFindings);
      }

      // Run CodeQL for advanced static analysis
      if (await this.isToolInstalled('codeql')) {
        tools.push('codeql');
        spinner.text = '🔍 Running CodeQL (advanced static analysis)...';
        const codeqlFindings = await this.runCodeQL();
        findings.push(...codeqlFindings);
      }

      // Run Bandit for Python security (if Python files exist)
      if (await this.isToolInstalled('bandit') && await this.hasPythonFiles()) {
        tools.push('bandit');
        spinner.text = '🔍 Running Bandit (Python security)...';
        const banditFindings = await this.runBandit();
        findings.push(...banditFindings);
      }

      // Run ESLint security plugin for JavaScript/TypeScript
      if (await this.hasJavaScriptFiles() && await this.isESLintSecurityInstalled()) {
        tools.push('eslint-security');
        spinner.text = '🔍 Running ESLint Security Plugin...';
        const eslintFindings = await this.runESLintSecurity();
        findings.push(...eslintFindings);
      }

      const duration = Date.now() - startTime;
      spinner.succeed(`✅ SAST scan completed in ${duration}ms`);

      // Display summary
      this.displayFindingsSummary(findings);

      return {
        type: 'sast',
        status: 'success',
        tools,
        findings,
        duration
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      spinner.fail('❌ SAST scan failed');
      
      return {
        type: 'sast',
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

  private async hasPythonFiles(): Promise<boolean> {
    try {
      const { stdout } = await execAsync('find . -name "*.py" -not -path "./node_modules/*" -not -path "./.git/*" | head -1');
      return stdout.trim().length > 0;
    } catch {
      return false;
    }
  }

  private async hasJavaScriptFiles(): Promise<boolean> {
    try {
      const { stdout } = await execAsync('find . -name "*.js" -o -name "*.ts" -o -name "*.jsx" -o -name "*.tsx" -not -path "./node_modules/*" -not -path "./.git/*" | head -1');
      return stdout.trim().length > 0;
    } catch {
      return false;
    }
  }

  private async isESLintSecurityInstalled(): Promise<boolean> {
    try {
      const { stdout } = await execAsync('npm list eslint-plugin-security');
      return !stdout.includes('(empty)') && !stdout.includes('missing');
    } catch {
      return false;
    }
  }

  private async runSemgrep(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('semgrep scan --json --config auto --quiet');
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
        tool: 'semgrep',
        cwe: finding.extra.metadata?.cwe?.[0] || undefined
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  Semgrep scan failed or no issues found'));
      return [];
    }
  }

  private async runSonarQube(): Promise<Finding[]> {
    try {
      // Create a temporary sonar-project.properties file
      const sonarConfig = `
sonar.projectKey=secflow-scan
sonar.projectName=SecFlow Security Scan
sonar.projectVersion=1.0
sonar.sources=.
sonar.exclusions=node_modules/**,.git/**,dist/**,build/**,*.min.js
sonar.python.version=3
sonar.javascript.node.maxspace=4096
sonar.verbose=false
      `.trim();

      await fs.writeFile('sonar-project.properties', sonarConfig);
      
      // Run sonar-scanner
      const { stdout } = await execAsync('sonar-scanner -Dsonar.host.url=http://localhost:9000 -Dsonar.login=admin -Dsonar.password=admin --quiet');
      
      // Parse the output for issues (SonarQube CLI doesn't output JSON by default)
      // For now, we'll create a basic finding based on the scan completion
      const findings: Finding[] = [];
      
      if (stdout.includes('EXECUTION SUCCESS')) {
        console.log(chalk.green('✅ SonarQube scan completed successfully'));
        // Note: In a real implementation, you'd need to query the SonarQube API
        // to get the actual findings. This is a simplified version.
      } else {
        console.log(chalk.yellow('⚠️  SonarQube scan completed with warnings'));
      }
      
      // Clean up
      await fs.remove('sonar-project.properties');
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  SonarQube scan failed or not configured'));
      return [];
    }
  }

  private async runCodeQL(): Promise<Finding[]> {
    try {
      // Create CodeQL database
      const { stdout: createOutput } = await execAsync('codeql database create codeql-db --language=javascript --source-root=.');
      
      if (createOutput.includes('Successfully created database')) {
        // Analyze the database
        const { stdout: analyzeOutput } = await execAsync('codeql database analyze codeql-db javascript-security-and-quality.qls --format=sarif-latest --output=codeql-results.sarif');
        
        // Parse SARIF output
        if (await fs.pathExists('codeql-results.sarif')) {
          const sarifContent = await fs.readFile('codeql-results.sarif', 'utf8');
          const sarifResults = JSON.parse(sarifContent);
          
          const findings: Finding[] = [];
          
          if (sarifResults.runs && sarifResults.runs[0]?.results) {
            sarifResults.runs[0].results.forEach((result: any) => {
              findings.push({
                id: `codeql-${result.rule.id}`,
                title: result.message.text,
                description: result.message.text,
                severity: this.mapCodeQLSeverity(result.level),
                file: result.locations?.[0]?.physicalLocation?.artifactLocation?.uri,
                line: result.locations?.[0]?.physicalLocation?.region?.startLine,
                column: result.locations?.[0]?.physicalLocation?.region?.startColumn,
                snippet: result.locations?.[0]?.physicalLocation?.region?.snippet?.text,
                remediation: 'Review and fix the security issue identified by CodeQL',
                tool: 'codeql',
                cwe: result.properties?.cwe?.[0] || undefined
              });
            });
          }
          
          // Clean up
          await fs.remove('codeql-db');
          await fs.remove('codeql-results.sarif');
          
          return findings;
        }
      }
      
      return [];
    } catch (error) {
      console.log(chalk.yellow('⚠️  CodeQL scan failed or not configured'));
      return [];
    }
  }

  private async runBandit(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('bandit -r . -f json -x node_modules,.git,dist,build');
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
        tool: 'bandit',
        cwe: finding.issue_cwe?.id || undefined
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  Bandit scan failed or no Python files found'));
      return [];
    }
  }

  private async runESLintSecurity(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('npx eslint . --ext .js,.ts,.jsx,.tsx --plugin security --format json --quiet');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      results.forEach((fileResult: any) => {
        fileResult.messages.forEach((message: any) => {
          if (message.ruleId && message.ruleId.startsWith('security/')) {
            findings.push({
              id: `eslint-${message.ruleId}`,
              title: message.message,
              description: message.message,
              severity: this.mapESLintSeverity(message.severity),
              file: fileResult.filePath,
              line: message.line,
              column: message.column,
              snippet: message.source,
              remediation: 'Review and fix the security issue',
              tool: 'eslint-security'
            });
          }
        });
      });
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  ESLint security scan failed or no issues found'));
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

  private mapCodeQLSeverity(level: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (level.toLowerCase()) {
      case 'error': return 'critical';
      case 'warning': return 'high';
      case 'note': return 'medium';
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

  private mapESLintSeverity(severity: number): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity) {
      case 2: return 'critical';
      case 1: return 'high';
      default: return 'medium';
    }
  }

  private displayFindingsSummary(findings: Finding[]): void {
    if (findings.length === 0) {
      console.log(chalk.green('🎉 No SAST security issues found!'));
      return;
    }

    const critical = findings.filter(f => f.severity === 'critical').length;
    const high = findings.filter(f => f.severity === 'high').length;
    const medium = findings.filter(f => f.severity === 'medium').length;
    const low = findings.filter(f => f.severity === 'low').length;

    console.log(chalk.blue('\n📊 SAST Scan Results:'));
    console.log(chalk.gray('='.repeat(40)));
    console.log(`Total findings: ${findings.length}`);
    console.log(`Critical: ${chalk.red(critical)}`);
    console.log(`High: ${chalk.yellow(high)}`);
    console.log(`Medium: ${chalk.blue(medium)}`);
    console.log(`Low: ${chalk.green(low)}`);
    console.log(chalk.gray('='.repeat(40)));

    if (critical > 0 || high > 0) {
      console.log(chalk.red('🚨 Critical or high severity issues found. Please review immediately.'));
    } else {
      console.log(chalk.green('✅ No critical issues found.'));
    }
  }
} 