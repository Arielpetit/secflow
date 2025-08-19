import { CommandModule } from 'yargs';
import chalk from 'chalk';
import inquirer from 'inquirer';
import { ConfigLoader } from '../../utils/configLoader.js';
import { PrecommitModule } from '../../modules/precommit.js';
import { SastModule } from '../../modules/sast.js';
import { ScaModule } from '../../modules/sca.js';
import { SecretsModule } from '../../modules/secrets.js';
import { DastModule } from '../../modules/dast.js';
import { AiModule } from '../../modules/ai.js';
import { ReportGenerator } from '../../utils/reportGenerator.js';

export const scanCommand: CommandModule = {
  command: 'scan',
  describe: 'Run security scans across different stages',
  builder: (yargs) => {
    return yargs
      .option('local', {
        alias: 'l',
        type: 'boolean',
        description: 'Run pre-commit/local security scan'
      })
      .option('repo', {
        alias: 'r',
        type: 'boolean',
        description: 'Run repository/CI security scan'
      })
      .option('dast', {
        alias: 'd',
        type: 'boolean',
        description: 'Run dynamic application security testing'
      })
      .option('ai-prompts', {
        alias: 'a',
        type: 'boolean',
        description: 'Run AI security testing'
      })
      .option('all', {
        type: 'boolean',
        description: 'Run all available scans'
      })
      .option('repo-url', {
        type: 'string',
        description: 'Repository URL for repo scan (optional, defaults to current directory)'
      })
      .option('app-url', {
        type: 'string',
        description: 'Application URL for DAST scan'
      })
      .option('prompt-path', {
        type: 'string',
        description: 'Path to prompt file for AI security testing'
      });
  },
  handler: async (argv) => {
    try {
      const configLoader = new ConfigLoader();
      const config = await configLoader.loadConfig();

      if (!config) {
        console.log(chalk.red('❌ SecFlow not initialized. Run "secflow init" first.'));
        process.exit(1);
      }

      const results: any[] = [];
      const startTime = Date.now();

      // Determine which scans to run
      const scansToRun = [];
      if (argv.local || argv.all) scansToRun.push('local');
      if (argv.repo || argv.all) scansToRun.push('repo');
      if (argv.dast || argv.all) scansToRun.push('dast');
      if (argv['ai-prompts'] || argv.all) scansToRun.push('ai');

      if (scansToRun.length === 0) {
        // Interactive mode - ask user what to scan
        const { scanType } = await inquirer.prompt([
          {
            type: 'list',
            name: 'scanType',
            message: 'What type of security scan would you like to run?',
            choices: [
              { name: '🔍 Pre-commit/Local scan (quick checks)', value: 'local' },
              { name: '🏢 Repository/CI scan (comprehensive)', value: 'repo' },
              { name: '🌐 Dynamic Application Security Testing (DAST)', value: 'dast' },
              { name: '🤖 AI Security Testing (prompt injection)', value: 'ai' },
              { name: '🚀 All scans (complete security audit)', value: 'all' }
            ]
          }
        ]);

        if (scanType === 'all') {
          scansToRun.push('local', 'repo', 'dast', 'ai');
        } else {
          scansToRun.push(scanType);
        }
      }

      // Collect scan configuration interactively
      const scanConfig = await collectScanConfiguration(argv, scansToRun);

      console.log(chalk.blue(`🚀 Running ${scansToRun.length} security scan(s)...\n`));

      // Run selected scans
      for (const scanType of scansToRun) {
        console.log(chalk.cyan(`📋 Running ${scanType.toUpperCase()} scan...`));
        
        try {
          let result;
          
          switch (scanType) {
            case 'local':
              const precommitModule = new PrecommitModule(config);
              result = await precommitModule.run();
              break;
              
            case 'repo':
              const sastModule = new SastModule(config);
              const scaModule = new ScaModule(config);
              const secretsModule = new SecretsModule(config);
              
              const [sastResult, scaResult, secretsResult] = await Promise.all([
                sastModule.run(),
                scaModule.run(),
                secretsModule.run()
              ]);
              
              result = {
                type: 'repo',
                results: [sastResult, scaResult, secretsResult],
                repoUrl: scanConfig.repoUrl
              };
              break;
              
            case 'dast':
              if (!scanConfig.appUrl) {
                throw new Error('Application URL is required for DAST scan');
              }
              const dastModule = new DastModule(config, scanConfig.appUrl);
              result = await dastModule.run();
              break;
              
            case 'ai':
              const aiModule = new AiModule(config, scanConfig.promptPath);
              result = await aiModule.run();
              break;
          }
          
          results.push(result);
          console.log(chalk.green(`✅ ${scanType.toUpperCase()} scan completed`));
          
        } catch (error) {
          console.log(chalk.red(`❌ ${scanType.toUpperCase()} scan failed:`, error));
          results.push({
            type: scanType,
            error: error instanceof Error ? error.message : 'Unknown error',
            status: 'failed'
          });
        }
      }

      const duration = Date.now() - startTime;

      // Generate reports
      const reportGenerator = new ReportGenerator();
      await reportGenerator.generateReports(results, duration, config);

      console.log(chalk.green(`\n🎉 All scans completed in ${duration}ms`));
      console.log(chalk.cyan('📊 Reports saved to ./secflow-reports/'));

      // Display quick summary
      displayQuickSummary(results);

    } catch (error) {
      console.error(chalk.red('❌ Scan failed:'), error);
      process.exit(1);
    }
  }
};

async function collectScanConfiguration(argv: any, scansToRun: string[]): Promise<any> {
  const config: any = {};

  // Repository URL for repo scan
  if (scansToRun.includes('repo') && !argv['repo-url']) {
    const { repoUrl } = await inquirer.prompt([
      {
        type: 'input',
        name: 'repoUrl',
        message: 'Enter repository URL (or press Enter to scan current directory):',
        default: process.cwd(),
        validate: (input) => {
          if (input && !input.startsWith('http://') && !input.startsWith('https://') && !input.startsWith('/') && !input.startsWith('./')) {
            return 'Please enter a valid URL or path';
          }
          return true;
        }
      }
    ]);
    config.repoUrl = repoUrl;
  } else if (argv['repo-url']) {
    config.repoUrl = argv['repo-url'];
  }

  // Application URL for DAST scan
  if (scansToRun.includes('dast') && !argv['app-url']) {
    const { appUrl } = await inquirer.prompt([
      {
        type: 'input',
        name: 'appUrl',
        message: 'Enter application URL for DAST scanning:',
        validate: (input) => {
          if (!input) return 'Application URL is required for DAST scan';
          if (!input.startsWith('http://') && !input.startsWith('https://')) {
            return 'Please enter a valid URL starting with http:// or https://';
          }
          return true;
        }
      }
    ]);
    config.appUrl = appUrl;
  } else if (argv['app-url']) {
    config.appUrl = argv['app-url'];
  }

  // Prompt path for AI scan
  if (scansToRun.includes('ai') && !argv['prompt-path']) {
    const { usePromptFile } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'usePromptFile',
        message: 'Would you like to use a custom prompt file for AI testing?',
        default: false
      }
    ]);

    if (usePromptFile) {
      const { promptPath } = await inquirer.prompt([
        {
          type: 'input',
          name: 'promptPath',
          message: 'Enter path to prompt file:',
          validate: (input) => {
            if (!input) return 'Prompt file path is required';
            return true;
          }
        }
      ]);
      config.promptPath = promptPath;
    }
  } else if (argv['prompt-path']) {
    config.promptPath = argv['prompt-path'];
  }

  return config;
}

function displayQuickSummary(results: any[]): void {
  let totalFindings = 0;
  let criticalFindings = 0;
  let highFindings = 0;

  results.forEach(result => {
    if (result.findings) {
      result.findings.forEach((finding: any) => {
        totalFindings++;
        if (finding.severity === 'critical') criticalFindings++;
        if (finding.severity === 'high') highFindings++;
      });
    }
    
    // Handle nested results (like repo scan)
    if (result.results) {
      result.results.forEach((nestedResult: any) => {
        if (nestedResult.findings) {
          nestedResult.findings.forEach((finding: any) => {
            totalFindings++;
            if (finding.severity === 'critical') criticalFindings++;
            if (finding.severity === 'high') highFindings++;
          });
        }
      });
    }
  });

  if (totalFindings > 0) {
    console.log(chalk.blue('\n📊 Quick Summary:'));
    console.log(chalk.gray('='.repeat(30)));
    console.log(`Total findings: ${totalFindings}`);
    console.log(`Critical: ${chalk.red(criticalFindings)}`);
    console.log(`High: ${chalk.yellow(highFindings)}`);
    console.log(chalk.gray('='.repeat(30)));

    if (criticalFindings > 0) {
      console.log(chalk.red('🚨 Critical issues found! Please review immediately.'));
    } else if (highFindings > 0) {
      console.log(chalk.yellow('⚠️  High severity issues found. Review recommended.'));
    } else {
      console.log(chalk.green('✅ No critical or high severity issues found.'));
    }
  } else {
    console.log(chalk.green('\n🎉 No security issues found!'));
  }
}
