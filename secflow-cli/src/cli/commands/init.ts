import { CommandModule } from 'yargs';
import inquirer from 'inquirer';
import chalk from 'chalk';
import boxen from 'boxen';
import { ConfigLoader } from '../../utils/configLoader.js';
import { TokenManager } from '../../utils/tokenManager.js';
import { ToolInstaller } from '../../utils/toolInstaller.js';
import { SecFlowConfig } from '../../types/index.js';

export const initCommand: CommandModule = {
  command: 'init',
  describe: 'Initialize SecFlow configuration and install required tools',
  builder: (yargs) => {
    return yargs
      .option('force', {
        alias: 'f',
        type: 'boolean',
        description: 'Force re-initialization even if config exists'
      })
      .option('snyk-token', {
        type: 'string',
        description: 'Snyk API token for SAST and SCA scanning'
      })
      .option('invicti-token', {
        type: 'string',
        description: 'Invicti API key for DAST scanning'
      })
      .option('skip-tools', {
        type: 'boolean',
        description: 'Skip tool installation'
      })
      .option('skip-hooks', {
        type: 'boolean',
        description: 'Skip pre-commit hook setup'
      })
      .option('skip-ci', {
        type: 'boolean',
        description: 'Skip CI/CD workflow generation'
      });
  },
  handler: async (argv) => {
    try {
      // Display futuristic welcome message
      console.log(boxen(
        chalk.blue.bold('🚀 Welcome to SecFlow!') + '\n' +
        chalk.gray('Multi-layered Security CLI Orchestration Tool') + '\n\n' +
        chalk.cyan('Let\'s set up your security scanning environment...'),
        {
          padding: 1,
          margin: 1,
          borderStyle: 'round',
          borderColor: 'blue'
        }
      ));

      const configLoader = new ConfigLoader();
      const tokenManager = new TokenManager();
      const toolInstaller = new ToolInstaller();

      // Check if config already exists
      if (await configLoader.configExists() && !argv.force) {
        console.log(chalk.yellow('⚠️  SecFlow is already initialized. Use --force to re-initialize.'));
        return;
      }

      // Interactive token collection
      console.log(chalk.blue('\n🔐 Setting up authentication tokens...\n'));
      
      const answers = await inquirer.prompt([
        {
          type: 'password',
          name: 'snykToken',
          message: 'Enter your Snyk API token (for SAST and SCA scanning):',
          default: argv['snyk-token'] || '',
          validate: (input) => {
            if (!input && !argv['snyk-token']) {
              return 'Snyk token is required for comprehensive scanning';
            }
            return true;
          }
        },
        {
          type: 'password',
          name: 'invictiToken',
          message: 'Enter your Invicti API key (for DAST scanning):',
          default: argv['invicti-token'] || '',
          validate: (input) => {
            if (!input && !argv['invicti-token']) {
              return 'Invicti token is required for dynamic application testing';
            }
            return true;
          }
        },
        {
          type: 'confirm',
          name: 'installTools',
          message: 'Would you like to install required security tools automatically?',
          default: !argv['skip-tools']
        },
        {
          type: 'confirm',
          name: 'setupPreCommit',
          message: 'Would you like to set up pre-commit hooks for automatic security checks?',
          default: !argv['skip-hooks']
        },
        {
          type: 'confirm',
          name: 'setupCI',
          message: 'Would you like to generate GitHub Actions workflow for CI/CD integration?',
          default: !argv['skip-ci']
        }
      ]);

      // Create default configuration
      const config: SecFlowConfig = {
        tokens: {
          snyk: answers.snykToken || argv['snyk-token'],
          invicti: answers.invictiToken || argv['invicti-token']
        },
        precommit: {
          enabled: true,
          secrets: true,
          sast_light: true
        },
        repo: {
          enabled: true,
          sast: ['semgrep', 'snyk', 'sonarqube'],
          sca: ['snyk', 'osv', 'trivy'],
          secrets: ['gitleaks', 'trufflehog']
        },
        dast: {
          enabled: true
        },
        ai: {
          enabled: false
        }
      };

      // Save configuration
      await configLoader.saveConfig(config);
      console.log(chalk.green('✅ Configuration saved to .secflow.yaml'));

      // Store tokens securely
      if (answers.snykToken || argv['snyk-token']) {
        await tokenManager.storeToken('snyk', answers.snykToken || argv['snyk-token']!);
      }
      if (answers.invictiToken || argv['invicti-token']) {
        await tokenManager.storeToken('invicti', answers.invictiToken || argv['invicti-token']!);
      }
      console.log(chalk.green('✅ Tokens stored securely'));

      // Install required tools
      if (answers.installTools) {
        console.log(chalk.blue('\n🔧 Installing required security tools...\n'));
        await toolInstaller.installRequiredTools();
      }

      // Setup pre-commit hook
      if (answers.setupPreCommit) {
        console.log(chalk.blue('\n🔗 Setting up pre-commit hooks...\n'));
        await toolInstaller.setupPreCommitHook();
      }

      // Generate CI/CD workflow
      if (answers.setupCI) {
        console.log(chalk.blue('\n🚀 Setting up CI/CD integration...\n'));
        await toolInstaller.generateGitHubActionsWorkflow();
      }

      // Create reports directory structure
      const fs = require('fs-extra');
      await fs.ensureDir('./secflow-reports/local');
      await fs.ensureDir('./secflow-reports/ci');
      await fs.ensureDir('./secflow-reports/dast');
      await fs.ensureDir('./secflow-reports/ai');

      console.log(chalk.green('✅ Reports directory structure created'));

      // Success message with next steps
      console.log(boxen(
        chalk.green.bold('🎉 SecFlow initialization complete!') + '\n\n' +
        chalk.cyan('Next steps:') + '\n' +
        chalk.white('1. Run a local scan: ') + chalk.yellow('secflow scan --local') + '\n' +
        chalk.white('2. Run repository scan: ') + chalk.yellow('secflow scan --repo') + '\n' +
        chalk.white('3. View reports: ') + chalk.yellow('secflow report --latest') + '\n' +
        chalk.white('4. Get help: ') + chalk.yellow('secflow usage'),
        {
          padding: 1,
          margin: 1,
          borderStyle: 'round',
          borderColor: 'green'
        }
      ));

      // Display configuration summary
      console.log(chalk.blue('\n📋 Configuration Summary:'));
      console.log(chalk.gray('='.repeat(50)));
      console.log(chalk.white('• Snyk Token: ') + (config.tokens.snyk ? chalk.green('✓ Configured') : chalk.red('✗ Missing')));
      console.log(chalk.white('• Invicti Token: ') + (config.tokens.invicti ? chalk.green('✓ Configured') : chalk.red('✗ Missing')));
      console.log(chalk.white('• Pre-commit Hooks: ') + (answers.setupPreCommit ? chalk.green('✓ Installed') : chalk.yellow('✗ Skipped')));
      console.log(chalk.white('• CI/CD Workflow: ') + (answers.setupCI ? chalk.green('✓ Generated') : chalk.yellow('✗ Skipped')));
      console.log(chalk.white('• Security Tools: ') + (answers.installTools ? chalk.green('✓ Installed') : chalk.yellow('✗ Skipped')));
      console.log(chalk.gray('='.repeat(50)));

    } catch (error) {
      console.error(chalk.red('❌ Initialization failed:'), error);
      process.exit(1);
    }
  }
};
