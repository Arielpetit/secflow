import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import { ReportData, ScanResult, SecFlowConfig } from '../types/index.js';

export class ReportGenerator {
  private reportsDir = './secflow-reports';

  async generateReports(results: any[], duration: number, config: SecFlowConfig): Promise<void> {
    const timestamp = new Date().toISOString();
    
    const reportData: ReportData = {
      timestamp,
      duration,
      summary: this.calculateSummary(results),
      results,
      config
    };

    // Generate JSON report
    await this.generateJsonReport(reportData);
    
    // Generate HTML report
    await this.generateHtmlReport(reportData);
    
    // Generate PDF report
    await this.generatePdfReport(reportData);
  }

  async aggregateReports(stage: string = 'all'): Promise<ReportData> {
    const aggregatedResults: ScanResult[] = [];
    let totalDuration = 0;

    const stages = stage === 'all' ? ['local', 'ci', 'dast', 'ai'] : [stage];

    for (const stageDir of stages) {
      const stagePath = path.join(this.reportsDir, stageDir);
      
      if (await fs.pathExists(stagePath)) {
        const files = await fs.readdir(stagePath);
        const jsonFiles = files.filter(file => file.endsWith('.json'));

        for (const file of jsonFiles) {
          try {
            const content = await fs.readFile(path.join(stagePath, file), 'utf8');
            const report = JSON.parse(content);
            aggregatedResults.push(...report.results || []);
            totalDuration += report.duration || 0;
          } catch (error) {
            console.warn(`Warning: Could not read report ${file}`);
          }
        }
      }
    }

    return {
      timestamp: new Date().toISOString(),
      duration: totalDuration,
      summary: this.calculateSummary(aggregatedResults),
      results: aggregatedResults,
      config: {} as SecFlowConfig // Will be loaded from config
    };
  }

  async generateJsonReport(reportData: ReportData): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `secflow-report-${timestamp}.json`;
    const filepath = path.join(this.reportsDir, 'ci', filename);

    await fs.ensureDir(path.dirname(filepath));
    await fs.writeJson(filepath, reportData, { spaces: 2 });
    
    console.log(chalk.green(`✅ JSON report saved: ${filepath}`));
  }

  async generateHtmlReport(reportData: ReportData): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `secflow-report-${timestamp}.html`;
    const filepath = path.join(this.reportsDir, 'ci', filename);

    const htmlContent = this.generateHtmlContent(reportData);
    
    await fs.ensureDir(path.dirname(filepath));
    await fs.writeFile(filepath, htmlContent, 'utf8');
    
    console.log(chalk.green(`✅ HTML report saved: ${filepath}`));
  }

  async generatePdfReport(reportData: ReportData): Promise<void> {
    try {
      const puppeteer = require('puppeteer');
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `secflow-report-${timestamp}.pdf`;
      const filepath = path.join(this.reportsDir, 'ci', filename);

      const htmlContent = this.generateHtmlContent(reportData);
      
      const browser = await puppeteer.launch();
      const page = await browser.newPage();
      await page.setContent(htmlContent);
      await page.pdf({ 
        path: filepath, 
        format: 'A4',
        margin: { top: '1cm', right: '1cm', bottom: '1cm', left: '1cm' }
      });
      await browser.close();

      console.log(chalk.green(`✅ PDF report saved: ${filepath}`));
    } catch (error) {
      console.warn(chalk.yellow('⚠️  PDF generation failed, HTML report available'));
    }
  }

  private calculateSummary(results: any[]): ReportData['summary'] {
    const summary = {
      total: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0
    };

    for (const result of results) {
      if (result.findings) {
        for (const finding of result.findings) {
          summary.total++;
          const severity = finding.severity as keyof typeof summary;
          if (severity && severity in summary) {
            summary[severity]++;
          }
        }
      }
    }

    return summary;
  }

  private generateHtmlContent(reportData: ReportData): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SecFlow Security Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #2c3e50; color: white; padding: 20px; border-radius: 5px; }
        .summary { background: #ecf0f1; padding: 15px; margin: 20px 0; border-radius: 5px; }
        .critical { color: #e74c3c; font-weight: bold; }
        .high { color: #e67e22; font-weight: bold; }
        .medium { color: #f39c12; font-weight: bold; }
        .low { color: #27ae60; }
        .info { color: #3498db; }
        .finding { border: 1px solid #bdc3c7; margin: 10px 0; padding: 10px; border-radius: 3px; }
        .tool-section { margin: 20px 0; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🔒 SecFlow Security Report</h1>
        <p>Generated on: ${new Date(reportData.timestamp).toLocaleString()}</p>
        <p>Duration: ${reportData.duration}ms</p>
    </div>

    <div class="summary">
        <h2>📊 Summary</h2>
        <p><span class="critical">Critical: ${reportData.summary.critical}</span></p>
        <p><span class="high">High: ${reportData.summary.high}</span></p>
        <p><span class="medium">Medium: ${reportData.summary.medium}</span></p>
        <p><span class="low">Low: ${reportData.summary.low}</span></p>
        <p><span class="info">Info: ${reportData.summary.info}</span></p>
        <p><strong>Total: ${reportData.summary.total}</strong></p>
    </div>

    <div class="results">
        <h2>🔍 Detailed Findings</h2>
        ${this.generateFindingsHtml(reportData.results)}
    </div>
</body>
</html>
    `;
  }

  private generateFindingsHtml(results: any[]): string {
    let html = '';
    
    for (const result of results) {
      if (result.findings && result.findings.length > 0) {
        html += `<div class="tool-section">`;
        html += `<h3>${result.tool}</h3>`;
        
        for (const finding of result.findings) {
          html += `
            <div class="finding">
              <h4 class="${finding.severity}">${finding.title}</h4>
              <p><strong>Severity:</strong> <span class="${finding.severity}">${finding.severity}</span></p>
              <p><strong>Description:</strong> ${finding.description}</p>
              ${finding.file ? `<p><strong>File:</strong> ${finding.file}:${finding.line || 'N/A'}</p>` : ''}
              ${finding.remediation ? `<p><strong>Remediation:</strong> ${finding.remediation}</p>` : ''}
            </div>
          `;
        }
        
        html += `</div>`;
      }
    }
    
    return html;
  }
}
