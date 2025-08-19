import { Config } from '../types/index.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs-extra';
import path from 'path';

const execAsync = promisify(exec);

export interface ScaResult {
  type: 'sca';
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
  package?: string;
  version?: string;
  fixedVersion?: string;
}

export class ScaModule {
  private config: Config;

  constructor(config: Config) {
    this.config = config;
  }

  async run(): Promise<ScaResult> {
    const startTime = Date.now();
    const spinner = ora('🔍 Running SCA (Software Composition Analysis)...').start();
    
    try {
      const findings: Finding[] = [];
      const tools: string[] = [];
      
      // Run Snyk for vulnerability scanning
      if (await this.isToolInstalled('snyk')) {
        tools.push('snyk');
        spinner.text = '🔍 Running Snyk (vulnerability scanning)...';
        const snykFindings = await this.runSnyk();
        findings.push(...snykFindings);
      }

      // Run Trivy for comprehensive vulnerability scanning
      if (await this.isToolInstalled('trivy')) {
        tools.push('trivy');
        spinner.text = '🔍 Running Trivy (comprehensive vulnerability scanning)...';
        const trivyFindings = await this.runTrivy();
        findings.push(...trivyFindings);
      }

      // Run OSV Scanner for open source vulnerabilities
      if (await this.isToolInstalled('osv-scanner')) {
        tools.push('osv-scanner');
        spinner.text = '🔍 Running OSV Scanner (open source vulnerabilities)...';
        const osvFindings = await this.runOSVScanner();
        findings.push(...osvFindings);
      }

      // Run npm audit for Node.js dependencies
      if (await this.hasPackageJson() && await this.isPackageManagerInstalled('npm')) {
        tools.push('npm audit');
        spinner.text = '🔍 Running npm audit (Node.js dependencies)...';
        const npmFindings = await this.runNpmAudit();
        findings.push(...npmFindings);
      }

      // Run yarn audit for Yarn dependencies
      if (await this.hasYarnLock() && await this.isPackageManagerInstalled('yarn')) {
        tools.push('yarn audit');
        spinner.text = '🔍 Running yarn audit (Yarn dependencies)...';
        const yarnFindings = await this.runYarnAudit();
        findings.push(...yarnFindings);
      }

      // Run pip-audit for Python dependencies
      if (await this.hasRequirementsTxt() && await this.isToolInstalled('pip-audit')) {
        tools.push('pip-audit');
        spinner.text = '🔍 Running pip-audit (Python dependencies)...';
        const pipFindings = await this.runPipAudit();
        findings.push(...pipFindings);
      }

      // Run Safety for Python dependencies (alternative)
      if (await this.hasRequirementsTxt() && await this.isToolInstalled('safety')) {
        tools.push('safety');
        spinner.text = '🔍 Running Safety (Python dependencies)...';
        const safetyFindings = await this.runSafety();
        findings.push(...safetyFindings);
      }

      // Run Bundler Audit for Ruby dependencies
      if (await this.hasGemfile() && await this.isToolInstalled('bundler-audit')) {
        tools.push('bundler-audit');
        spinner.text = '🔍 Running Bundler Audit (Ruby dependencies)...';
        const bundlerFindings = await this.runBundlerAudit();
        findings.push(...bundlerFindings);
      }

      const duration = Date.now() - startTime;
      spinner.succeed(`✅ SCA scan completed in ${duration}ms`);

      // Display summary
      this.displayFindingsSummary(findings);

      return {
        type: 'sca',
        status: 'success',
        tools,
        findings,
        duration
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      spinner.fail('❌ SCA scan failed');
      
      return {
        type: 'sca',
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

  private async hasPackageJson(): Promise<boolean> {
    return await fs.pathExists('package.json');
  }

  private async hasYarnLock(): Promise<boolean> {
    return await fs.pathExists('yarn.lock');
  }

  private async hasRequirementsTxt(): Promise<boolean> {
    return await fs.pathExists('requirements.txt');
  }

  private async hasGemfile(): Promise<boolean> {
    return await fs.pathExists('Gemfile');
  }

  private async runSnyk(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('snyk test --json --all-projects');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.vulnerabilities) {
        results.vulnerabilities.forEach((vuln: any) => {
          findings.push({
            id: `snyk-${vuln.id}`,
            title: vuln.title,
            description: vuln.description,
            severity: this.mapSnykSeverity(vuln.severity),
            file: vuln.from?.[0] || vuln.packageName,
            snippet: vuln.packageName,
            remediation: vuln.remediation?.advice || `Update ${vuln.packageName} to a secure version`,
            tool: 'snyk',
            cwe: vuln.identifiers?.CWE?.[0] || undefined,
            cvss: vuln.cvssScore,
            package: vuln.packageName,
            version: vuln.version,
            fixedVersion: vuln.fixedIn?.[0] || undefined
          });
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  Snyk scan failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runTrivy(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('trivy fs --format json --security-checks vuln .');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.Results) {
        results.Results.forEach((result: any) => {
          if (result.Vulnerabilities) {
            result.Vulnerabilities.forEach((vuln: any) => {
              findings.push({
                id: `trivy-${vuln.VulnerabilityID}`,
                title: vuln.Title || vuln.VulnerabilityID,
                description: vuln.Description,
                severity: this.mapTrivySeverity(vuln.Severity),
                file: result.Target,
                snippet: `${vuln.PkgName}@${vuln.InstalledVersion}`,
                remediation: vuln.FixedVersion ? `Update to version ${vuln.FixedVersion}` : 'No fix available',
                tool: 'trivy',
                cwe: vuln.CweIDs?.[0] || undefined,
                cvss: vuln.CVSS?.nvd?.V3Score || vuln.CVSS?.nvd?.V2Score,
                package: vuln.PkgName,
                version: vuln.InstalledVersion,
                fixedVersion: vuln.FixedVersion
              });
            });
          }
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  Trivy scan failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runOSVScanner(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('osv-scanner --json .');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.results) {
        results.results.forEach((result: any) => {
          if (result.vulnerabilities) {
            result.vulnerabilities.forEach((vuln: any) => {
              findings.push({
                id: `osv-${vuln.id}`,
                title: vuln.summary || vuln.id,
                description: vuln.details || vuln.summary,
                severity: this.mapOSVSeverity(vuln.severity),
                file: result.source.path,
                snippet: `${vuln.package.name}@${vuln.package.version}`,
                remediation: vuln.affected?.[0]?.fixed || 'Check for updates',
                tool: 'osv-scanner',
                cwe: vuln.database_specific?.cwe_ids?.[0] || undefined,
                package: vuln.package.name,
                version: vuln.package.version,
                fixedVersion: vuln.affected?.[0]?.fixed
              });
            });
          }
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  OSV Scanner failed or no vulnerabilities found'));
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
            title: vuln.title || `Vulnerability in ${vuln.name}`,
            description: vuln.description || `Security vulnerability in ${vuln.name}`,
            severity: this.mapNpmSeverity(vuln.severity),
            snippet: `${vuln.name}@${vuln.version}`,
            remediation: `Run 'npm audit fix' or update ${vuln.name}`,
            tool: 'npm audit',
            cwe: vuln.cwe?.[0] || undefined,
            package: vuln.name,
            version: vuln.version,
            fixedVersion: vuln.fixAvailable?.version || undefined
          });
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  npm audit failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runYarnAudit(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('yarn audit --json');
      const lines = stdout.trim().split('\n');
      const findings: Finding[] = [];
      
      lines.forEach(line => {
        try {
          const result = JSON.parse(line);
          if (result.type === 'auditAdvisory') {
            const vuln = result.data.advisory;
            findings.push({
              id: `yarn-${vuln.id}`,
              title: vuln.title,
              description: vuln.description,
              severity: this.mapYarnSeverity(vuln.severity),
              snippet: `${vuln.module_name}@${vuln.vulnerable_versions}`,
              remediation: `Update ${vuln.module_name} to a secure version`,
              tool: 'yarn audit',
              cwe: vuln.cwe || undefined,
              package: vuln.module_name,
              version: vuln.vulnerable_versions,
              fixedVersion: vuln.patched_versions
            });
          }
        } catch (parseError) {
          // Skip invalid JSON lines
        }
      });
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  yarn audit failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runPipAudit(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('pip-audit --format json');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.vulnerabilities) {
        results.vulnerabilities.forEach((vuln: any) => {
          findings.push({
            id: `pip-audit-${vuln.package}`,
            title: `Vulnerability in ${vuln.package}`,
            description: vuln.description || `Security vulnerability in ${vuln.package}`,
            severity: this.mapPipAuditSeverity(vuln.severity),
            snippet: `${vuln.package}@${vuln.installed_version}`,
            remediation: `Update ${vuln.package} to a secure version`,
            tool: 'pip-audit',
            cwe: vuln.cwe || undefined,
            package: vuln.package,
            version: vuln.installed_version,
            fixedVersion: vuln.fixed_version
          });
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  pip-audit failed or no vulnerabilities found'));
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
        snippet: `${finding.package}@${finding.installed_version}`,
        remediation: `Update ${finding.package} to a secure version`,
        tool: 'safety',
        cwe: finding.cve || undefined,
        package: finding.package,
        version: finding.installed_version,
        fixedVersion: finding.patched_versions
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  Safety scan failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runBundlerAudit(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync('bundler-audit check --format json');
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.vulnerabilities) {
        results.vulnerabilities.forEach((vuln: any) => {
          findings.push({
            id: `bundler-${vuln.cve}`,
            title: vuln.title || `Vulnerability in ${vuln.gem}`,
            description: vuln.description,
            severity: this.mapBundlerSeverity(vuln.cvss),
            snippet: `${vuln.gem}@${vuln.version}`,
            remediation: `Update ${vuln.gem} to a secure version`,
            tool: 'bundler-audit',
            cwe: vuln.cwe || undefined,
            cvss: vuln.cvss,
            package: vuln.gem,
            version: vuln.version,
            fixedVersion: vuln.patched_versions
          });
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  Bundler audit failed or no vulnerabilities found'));
      return [];
    }
  }

  private mapSnykSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'critical': return 'critical';
      case 'high': return 'high';
      case 'medium': return 'medium';
      case 'low': return 'low';
      default: return 'info';
    }
  }

  private mapTrivySeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'critical': return 'critical';
      case 'high': return 'high';
      case 'medium': return 'medium';
      case 'low': return 'low';
      default: return 'info';
    }
  }

  private mapOSVSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'critical': return 'critical';
      case 'high': return 'high';
      case 'medium': return 'medium';
      case 'low': return 'low';
      default: return 'info';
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

  private mapYarnSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'critical': return 'critical';
      case 'high': return 'high';
      case 'moderate': return 'medium';
      case 'low': return 'low';
      default: return 'info';
    }
  }

  private mapPipAuditSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'critical': return 'critical';
      case 'high': return 'high';
      case 'medium': return 'medium';
      case 'low': return 'low';
      default: return 'info';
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

  private mapBundlerSeverity(cvss: number): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    if (cvss >= 9.0) return 'critical';
    if (cvss >= 7.0) return 'high';
    if (cvss >= 4.0) return 'medium';
    if (cvss >= 0.1) return 'low';
    return 'info';
  }

  private displayFindingsSummary(findings: Finding[]): void {
    if (findings.length === 0) {
      console.log(chalk.green('🎉 No SCA security issues found!'));
      return;
    }

    const critical = findings.filter(f => f.severity === 'critical').length;
    const high = findings.filter(f => f.severity === 'high').length;
    const medium = findings.filter(f => f.severity === 'medium').length;
    const low = findings.filter(f => f.severity === 'low').length;

    console.log(chalk.blue('\n📊 SCA Scan Results:'));
    console.log(chalk.gray('='.repeat(40)));
    console.log(`Total findings: ${findings.length}`);
    console.log(`Critical: ${chalk.red(critical)}`);
    console.log(`High: ${chalk.yellow(high)}`);
    console.log(`Medium: ${chalk.blue(medium)}`);
    console.log(`Low: ${chalk.green(low)}`);
    console.log(chalk.gray('='.repeat(40)));

    if (critical > 0 || high > 0) {
      console.log(chalk.red('🚨 Critical or high severity vulnerabilities found. Please update dependencies immediately.'));
    } else {
      console.log(chalk.green('✅ No critical vulnerabilities found.'));
    }
  }
} 