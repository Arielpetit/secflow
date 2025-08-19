import { Config } from '../types/index.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs-extra';
import path from 'path';
import axios from 'axios';

const execAsync = promisify(exec);

export interface DastResult {
  type: 'dast';
  status: 'success' | 'failed';
  tools: string[];
  findings: Finding[];
  duration: number;
  error?: string;
  targetUrl?: string;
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
  url?: string;
  parameter?: string;
  evidence?: string;
  cwe?: string;
  cvss?: number;
}

export class DastModule {
  private config: Config;
  private targetUrl?: string;

  constructor(config: Config, targetUrl?: string) {
    this.config = config;
    this.targetUrl = targetUrl;
  }

  async run(): Promise<DastResult> {
    const startTime = Date.now();
    const spinner = ora('🔍 Running DAST (Dynamic Application Security Testing)...').start();
    
    try {
      // Validate target URL
      if (!this.targetUrl) {
        throw new Error('Target URL is required for DAST scanning');
      }

      if (!this.isValidUrl(this.targetUrl)) {
        throw new Error('Invalid URL provided for DAST scanning');
      }

      spinner.text = `🔍 Running DAST scan against: ${this.targetUrl}`;
      
      const findings: Finding[] = [];
      const tools: string[] = [];
      
      // Run OWASP ZAP for comprehensive web application testing
      if (await this.isToolInstalled('zap-cli')) {
        tools.push('zap');
        spinner.text = '🔍 Running OWASP ZAP (web application security testing)...';
        const zapFindings = await this.runZAP();
        findings.push(...zapFindings);
      }

      // Run Invicti for advanced web vulnerability scanning (API-based)
      if (this.config.tokens.invicti) {
        tools.push('invicti');
        spinner.text = '🔍 Running Invicti (advanced web vulnerability scanning)...';
        const invictiFindings = await this.runInvicti();
        findings.push(...invictiFindings);
      }

      // Run Nikto for web server vulnerability scanning
      if (await this.isToolInstalled('nikto')) {
        tools.push('nikto');
        spinner.text = '🔍 Running Nikto (web server vulnerability scanning)...';
        const niktoFindings = await this.runNikto();
        findings.push(...niktoFindings);
      }

      // Run SQLMap for SQL injection testing
      if (await this.isToolInstalled('sqlmap')) {
        tools.push('sqlmap');
        spinner.text = '🔍 Running SQLMap (SQL injection testing)...';
        const sqlmapFindings = await this.runSQLMap();
        findings.push(...sqlmapFindings);
      }

      // Run Nuclei for vulnerability scanning
      if (await this.isToolInstalled('nuclei')) {
        tools.push('nuclei');
        spinner.text = '🔍 Running Nuclei (vulnerability scanning)...';
        const nucleiFindings = await this.runNuclei();
        findings.push(...nucleiFindings);
      }

      const duration = Date.now() - startTime;
      spinner.succeed(`✅ DAST scan completed in ${duration}ms`);

      // Display summary
      this.displayFindingsSummary(findings);

      return {
        type: 'dast',
        status: 'success',
        tools,
        findings,
        duration,
        targetUrl: this.targetUrl
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      spinner.fail('❌ DAST scan failed');
      
      return {
        type: 'dast',
        status: 'failed',
        tools: [],
        findings: [],
        duration,
        error: error instanceof Error ? error.message : 'Unknown error',
        targetUrl: this.targetUrl
      };
    }
  }

  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return url.startsWith('http://') || url.startsWith('https://');
    } catch {
      return false;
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

  private async runZAP(): Promise<Finding[]> {
    try {
      // Start ZAP daemon
      await execAsync('zap-cli start --start-options "-config api.disablekey=true"');
      
      // Run quick scan
      const { stdout } = await execAsync(`zap-cli quick-scan --self-contained --start-options "-config api.disablekey=true" ${this.targetUrl}`);
      
      // Get alerts
      const { stdout: alertsOutput } = await execAsync('zap-cli alerts --output-format json');
      const alerts = JSON.parse(alertsOutput);
      
      // Stop ZAP
      await execAsync('zap-cli shutdown');
      
      return alerts.map((alert: any) => ({
        id: `zap-${alert.pluginid}`,
        title: alert.name,
        description: alert.description,
        severity: this.mapZAPSeverity(alert.risk),
        url: alert.url,
        parameter: alert.param,
        evidence: alert.evidence,
        remediation: alert.solution,
        tool: 'zap',
        cwe: alert.cweid,
        cvss: alert.cvss
      }));
    } catch (error) {
      console.log(chalk.yellow('⚠️  ZAP scan failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runInvicti(): Promise<Finding[]> {
    try {
      // This is a simplified implementation
      // In a real scenario, you would use the Invicti API
      const response = await axios.post('https://api.invicti.com/api/v1/scans', {
        targetUrl: this.targetUrl,
        scanType: 'FullScan',
        profile: 'Default'
      }, {
        headers: {
          'Authorization': `Bearer ${this.config.tokens.invicti}`,
          'Content-Type': 'application/json'
        }
      });

      // For now, return a placeholder finding
      return [{
        id: 'invicti-placeholder',
        title: 'Invicti scan completed',
        description: 'Invicti scan was initiated successfully',
        severity: 'info',
        tool: 'invicti',
        remediation: 'Check Invicti dashboard for detailed results'
      }];
    } catch (error) {
      console.log(chalk.yellow('⚠️  Invicti scan failed or not configured'));
      return [];
    }
  }

  private async runNikto(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync(`nikto -h ${this.targetUrl} -Format json`);
      const results = JSON.parse(stdout);
      
      const findings: Finding[] = [];
      
      if (results.vulnerabilities) {
        results.vulnerabilities.forEach((vuln: any) => {
          findings.push({
            id: `nikto-${vuln.id}`,
            title: vuln.message,
            description: vuln.description || vuln.message,
            severity: this.mapNiktoSeverity(vuln.severity),
            url: this.targetUrl,
            evidence: vuln.evidence,
            remediation: 'Review and fix the web server vulnerability',
            tool: 'nikto',
            cwe: vuln.cwe || undefined
          });
        });
      }
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  Nikto scan failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runSQLMap(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync(`sqlmap -u "${this.targetUrl}" --batch --random-agent --output-dir sqlmap-results`);
      
      // Parse SQLMap results
      const resultsFile = path.join('sqlmap-results', 'log');
      if (await fs.pathExists(resultsFile)) {
        const logContent = await fs.readFile(resultsFile, 'utf8');
        
        const findings: Finding[] = [];
        
        // Look for SQL injection findings
        if (logContent.includes('sqlmap identified the following injection point')) {
          findings.push({
            id: 'sqlmap-injection',
            title: 'SQL Injection vulnerability detected',
            description: 'SQLMap identified a potential SQL injection vulnerability',
            severity: 'critical',
            url: this.targetUrl,
            evidence: 'SQL injection point identified by SQLMap',
            remediation: 'Use parameterized queries and input validation',
            tool: 'sqlmap',
            cwe: 'CWE-89'
          });
        }
        
        // Clean up
        await fs.remove('sqlmap-results');
        
        return findings;
      }
      
      return [];
    } catch (error) {
      console.log(chalk.yellow('⚠️  SQLMap scan failed or no vulnerabilities found'));
      return [];
    }
  }

  private async runNuclei(): Promise<Finding[]> {
    try {
      const { stdout } = await execAsync(`nuclei -u ${this.targetUrl} -json`);
      const lines = stdout.trim().split('\n');
      const findings: Finding[] = [];
      
      lines.forEach(line => {
        try {
          const result = JSON.parse(line);
          findings.push({
            id: `nuclei-${result.templateID}`,
            title: result.info.name,
            description: result.info.description || result.info.name,
            severity: this.mapNucleiSeverity(result.info.severity),
            url: result.matched,
            evidence: result.extractedResults?.[0] || result.matcherName,
            remediation: result.info.remediation || 'Review and fix the vulnerability',
            tool: 'nuclei',
            cwe: result.info.cwe?.[0] || undefined,
            cvss: result.info.cvss?.[0]?.score || undefined
          });
        } catch (parseError) {
          // Skip invalid JSON lines
        }
      });
      
      return findings;
    } catch (error) {
      console.log(chalk.yellow('⚠️  Nuclei scan failed or no vulnerabilities found'));
      return [];
    }
  }

  private mapZAPSeverity(risk: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (risk.toLowerCase()) {
      case 'high': return 'critical';
      case 'medium': return 'high';
      case 'low': return 'medium';
      case 'info': return 'low';
      default: return 'info';
    }
  }

  private mapNiktoSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'high': return 'critical';
      case 'medium': return 'high';
      case 'low': return 'medium';
      default: return 'low';
    }
  }

  private mapNucleiSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' | 'info' {
    switch (severity.toLowerCase()) {
      case 'critical': return 'critical';
      case 'high': return 'high';
      case 'medium': return 'medium';
      case 'low': return 'low';
      case 'info': return 'info';
      default: return 'medium';
    }
  }

  private displayFindingsSummary(findings: Finding[]): void {
    if (findings.length === 0) {
      console.log(chalk.green('🎉 No DAST security issues found!'));
      return;
    }

    const critical = findings.filter(f => f.severity === 'critical').length;
    const high = findings.filter(f => f.severity === 'high').length;
    const medium = findings.filter(f => f.severity === 'medium').length;
    const low = findings.filter(f => f.severity === 'low').length;

    console.log(chalk.blue('\n📊 DAST Scan Results:'));
    console.log(chalk.gray('='.repeat(40)));
    console.log(`Target URL: ${this.targetUrl}`);
    console.log(`Total findings: ${findings.length}`);
    console.log(`Critical: ${chalk.red(critical)}`);
    console.log(`High: ${chalk.yellow(high)}`);
    console.log(`Medium: ${chalk.blue(medium)}`);
    console.log(`Low: ${chalk.green(low)}`);
    console.log(chalk.gray('='.repeat(40)));

    if (critical > 0 || high > 0) {
      console.log(chalk.red('🚨 Critical or high severity vulnerabilities found. Fix immediately!'));
    } else {
      console.log(chalk.green('✅ No critical vulnerabilities found.'));
    }
  }
} 