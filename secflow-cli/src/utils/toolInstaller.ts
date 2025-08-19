import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs-extra';
import path from 'path';
import { ToolInfo } from '../types/index.js';

const execAsync = promisify(exec);

export class ToolInstaller {
  private tools: ToolInfo[] = [
    {
      name: 'gitleaks',
      command: 'gitleaks',
      installCommand: 'go install github.com/zricethezav/gitleaks/v8/cmd/gitleaks@latest',
      packageManager: 'go',
      versionCommand: 'gitleaks version',
      required: true
    },
    {
      name: 'semgrep',
      command: 'semgrep',
      installCommand: 'pip install semgrep',
      packageManager: 'pip',
      versionCommand: 'semgrep --version',
      required: true
    },
    {
      name: 'snyk',
      command: 'snyk',
      installCommand: 'npm install -g snyk',
      packageManager: 'npm',
      versionCommand: 'snyk --version',
      required: true
    },
    {
      name: 'trivy',
      command: 'trivy',
      installCommand: 'curl -sfL https://raw.githubusercontent.com/aquasecurity/trivy/main/contrib/install.sh | sh -s -- -b /usr/local/bin',
      packageManager: 'curl',
      versionCommand: 'trivy --version',
      required: true
    },
    {
      name: 'trufflehog',
      command: 'trufflehog',
      installCommand: 'go install github.com/trufflesecurity/trufflehog/v3/cmd/trufflehog@latest',
      packageManager: 'go',
      versionCommand: 'trufflehog --version',
      required: true
    },
    {
      name: 'zap-cli',
      command: 'zap-cli',
      installCommand: 'pip install zapcli',
      packageManager: 'pip',
      versionCommand: 'zap-cli --version',
      required: false
    },
    {
      name: 'bandit',
      command: 'bandit',
      installCommand: 'pip install bandit',
      packageManager: 'pip',
      versionCommand: 'bandit --version',
      required: false
    },
    {
      name: 'safety',
      command: 'safety',
      installCommand: 'pip install safety',
      packageManager: 'pip',
      versionCommand: 'safety --version',
      required: false
    }
  ];

  async installRequiredTools(): Promise<void> {
    const spinner = ora('🔧 Checking and installing required security tools...').start();

    try {
      const results = [];
      
      for (const tool of this.tools) {
        spinner.text = `🔍 Checking ${tool.name}...`;
        
        if (await this.isToolInstalled(tool)) {
          const version = await this.getToolVersion(tool);
          results.push({ tool: tool.name, status: 'installed', version });
          spinner.text = `✅ ${tool.name} ${version} is already installed`;
        } else {
          spinner.text = `📦 Installing ${tool.name}...`;
          const result = await this.installTool(tool);
          results.push(result);
        }
      }

      spinner.succeed('🎉 All security tools are ready!');
      
      // Display installation summary
      this.displayInstallationSummary(results);
      
    } catch (error) {
      spinner.fail('❌ Failed to install some tools');
      console.error(chalk.red('Error installing tools:'), error);
      throw error;
    }
  }

  async setupPreCommitHook(): Promise<void> {
    const spinner = ora('🔗 Setting up pre-commit hook...').start();
    
    try {
      const hookContent = this.generatePreCommitHook();
      const hookPath = path.join(process.cwd(), '.git', 'hooks', 'pre-commit');
      
      // Ensure .git/hooks directory exists
      await fs.ensureDir(path.dirname(hookPath));
      
      // Write pre-commit hook
      await fs.writeFile(hookPath, hookContent, { mode: 0o755 });
      
      spinner.succeed('✅ Pre-commit hook installed successfully');
      console.log(chalk.cyan('💡 The hook will run security scans before each commit'));
      
    } catch (error) {
      spinner.fail('❌ Failed to install pre-commit hook');
      console.error(chalk.red('Error:'), error);
      console.log(chalk.yellow('💡 You can manually install the pre-commit hook later'));
    }
  }

  async generateGitHubActionsWorkflow(): Promise<void> {
    const spinner = ora('🚀 Generating GitHub Actions workflow...').start();
    
    try {
      const workflowContent = this.generateGitHubActionsWorkflowContent();
      const workflowPath = path.join(process.cwd(), '.github', 'workflows', 'secflow.yml');
      
      // Ensure .github/workflows directory exists
      await fs.ensureDir(path.dirname(workflowPath));
      
      // Write workflow file
      await fs.writeFile(workflowPath, workflowContent);
      
      spinner.succeed('✅ GitHub Actions workflow created');
      console.log(chalk.cyan('📁 Workflow saved to: .github/workflows/secflow.yml'));
      console.log(chalk.yellow('💡 Add your tokens as GitHub Secrets: SNYK_TOKEN, INVICTI_TOKEN'));
      
    } catch (error) {
      spinner.fail('❌ Failed to create GitHub Actions workflow');
      console.error(chalk.red('Error:'), error);
    }
  }

  private async isToolInstalled(tool: ToolInfo): Promise<boolean> {
    try {
      await execAsync(tool.versionCommand);
      return true;
    } catch {
      return false;
    }
  }

  private async getToolVersion(tool: ToolInfo): Promise<string> {
    try {
      const { stdout } = await execAsync(tool.versionCommand);
      return stdout.trim().split('\n')[0];
    } catch {
      return 'unknown';
    }
  }

  private async installTool(tool: ToolInfo): Promise<{ tool: string; status: string; version?: string; error?: string }> {
    try {
      console.log(chalk.cyan(`\n📦 Installing ${tool.name}...`));
      
      // Check if package manager is available
      if (!await this.isPackageManagerAvailable(tool.packageManager)) {
        const error = `Package manager ${tool.packageManager} not available`;
        console.log(chalk.yellow(`⚠️  ${error}`));
        return { tool: tool.name, status: 'failed', error };
      }

      await execAsync(tool.installCommand);
      
      // Verify installation
      if (await this.isToolInstalled(tool)) {
        const version = await this.getToolVersion(tool);
        console.log(chalk.green(`✅ ${tool.name} ${version} installed successfully`));
        return { tool: tool.name, status: 'installed', version };
      } else {
        const error = 'Installation completed but tool not found';
        console.log(chalk.yellow(`⚠️  ${error}`));
        return { tool: tool.name, status: 'failed', error };
      }
      
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.log(chalk.yellow(`⚠️  Failed to install ${tool.name}: ${errorMsg}`));
      console.log(chalk.cyan(`💡 Please install ${tool.name} manually: ${tool.installCommand}`));
      return { tool: tool.name, status: 'failed', error: errorMsg };
    }
  }

  private async isPackageManagerAvailable(packageManager: string): Promise<boolean> {
    try {
      switch (packageManager) {
        case 'npm':
          await execAsync('npm --version');
          break;
        case 'pip':
          await execAsync('pip --version');
          break;
        case 'go':
          await execAsync('go version');
          break;
        case 'curl':
          await execAsync('curl --version');
          break;
        default:
          return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  private displayInstallationSummary(results: any[]): void {
    console.log(chalk.blue('\n📊 Installation Summary:'));
    console.log(chalk.gray('='.repeat(50)));
    
    const installed = results.filter(r => r.status === 'installed');
    const failed = results.filter(r => r.status === 'failed');
    
    console.log(chalk.green(`✅ Installed: ${installed.length}`));
    installed.forEach(result => {
      console.log(`   • ${result.tool} ${result.version}`);
    });
    
    if (failed.length > 0) {
      console.log(chalk.yellow(`⚠️  Failed: ${failed.length}`));
      failed.forEach(result => {
        console.log(`   • ${result.tool}: ${result.error}`);
      });
      console.log(chalk.cyan('\n💡 You can install failed tools manually or run secflow init again'));
    }
    
    console.log(chalk.gray('='.repeat(50)));
  }

  private generatePreCommitHook(): string {
    return `#!/bin/sh
# SecFlow Pre-commit Hook
# This hook runs security scans before each commit

echo "🔒 Running SecFlow security checks..."

# Run SecFlow pre-commit scan
if ! secflow scan --local; then
    echo "❌ Security scan failed. Please fix the issues before committing."
    echo "💡 Run 'secflow report --latest' to view details."
    exit 1
fi

echo "✅ Security checks passed!"
exit 0
`;
  }

  private generateGitHubActionsWorkflowContent(): string {
    return `name: SecFlow Security Scan

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main, develop ]
  schedule:
    - cron: '0 2 * * *'  # Daily at 2 AM

jobs:
  security-scan:
    runs-on: ubuntu-latest
    
    steps:
    - name: Checkout code
      uses: actions/checkout@v4
      with:
        fetch-depth: 0  # Required for gitleaks

    - name: Setup Node.js
      uses: actions/setup-node@v4
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install SecFlow
      run: |
        npm install -g secflow
        secflow init --snyk-token \${{ secrets.SNYK_TOKEN }} --invicti-token \${{ secrets.INVICTI_TOKEN }}

    - name: Run Security Scans
      run: |
        secflow scan --repo
        secflow scan --dast

    - name: Upload Security Reports
      uses: actions/upload-artifact@v4
      with:
        name: security-reports
        path: secflow-reports/
        retention-days: 30

    - name: Comment PR with Results
      if: github.event_name == 'pull_request'
      uses: actions/github-script@v7
      with:
        script: |
          const fs = require('fs');
          const path = require('path');
          
          try {
            const reportPath = path.join('secflow-reports', 'ci');
            const files = fs.readdirSync(reportPath);
            const jsonFile = files.find(f => f.endsWith('.json'));
            
            if (jsonFile) {
              const report = JSON.parse(fs.readFileSync(path.join(reportPath, jsonFile), 'utf8'));
              const summary = report.summary;
              
              const comment = \`## 🔒 Security Scan Results
              
              **Summary:**
              - Total findings: \${summary.total}
              - Critical: \${summary.critical}
              - High: \${summary.high}
              - Medium: \${summary.medium}
              - Low: \${summary.low}
              
              [View full report](\${process.env.GITHUB_SERVER_URL}/\${process.env.GITHUB_REPOSITORY}/actions/runs/\${process.env.GITHUB_RUN_ID})
              \`;
              
              github.rest.issues.createComment({
                issue_number: context.issue.number,
                owner: context.repo.owner,
                repo: context.repo.repo,
                body: comment
              });
            }
          } catch (error) {
            console.log('Could not generate security report comment:', error);
          }
`;
  }
}
