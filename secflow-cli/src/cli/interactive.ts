import chalk from 'chalk';
import boxen from 'boxen';
import inquirer from 'inquirer';
import ora from 'ora';
import figlet from 'figlet';
import { ConfigLoader } from '../utils/configLoader.js';
import { TokenManager } from '../utils/tokenManager.js';
import { ToolInstaller } from '../utils/toolInstaller.js';
import { ReportGenerator } from '../utils/reportGenerator.js';
import { PrecommitModule } from '../modules/precommit.js';
import { SastModule } from '../modules/sast.js';
import { ScaModule } from '../modules/sca.js';
import { SecretsModule } from '../modules/secrets.js';
import { DastModule } from '../modules/dast.js';
import { AiModule } from '../modules/ai.js';

export async function runInteractiveSession(): Promise<void> {
  console.clear();
  renderBanner();

  const configLoader = new ConfigLoader();
  const tokenManager = new TokenManager();
  const toolInstaller = new ToolInstaller();

  while (true) {
    const configExists = await configLoader.configExists();

    const choices: Array<{ name: string; value: string; disabled?: boolean }> = [
      { name: '✨ Initialize SecFlow', value: 'init', disabled: configExists ? 'Already initialized' : false as any },
      { name: '🔍 Run Local Scan (Pre-commit)', value: 'scan-local' },
      { name: '🏢 Run Repository Scan (SAST, SCA, Secrets)', value: 'scan-repo' },
      { name: '🌐 Run DAST Scan (URL required)', value: 'scan-dast' },
      { name: '🤖 Run AI Security Test', value: 'scan-ai' },
      { name: '📊 View Latest Report', value: 'report-latest' },
      { name: '🧰 Tools: Install/Verify', value: 'tools-install' },
      { name: '🔗 Setup Pre-commit Hook', value: 'setup-hook' },
      { name: '🚀 Generate GitHub Actions Workflow', value: 'setup-ci' },
      { name: '🔐 Tokens & Settings', value: 'settings' },
      { name: '❌ Exit', value: 'exit' }
    ].filter(Boolean) as any;

    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: chalk.cyan('What would you like to do?'),
        choices
      }
    ]);

    try {
      switch (action) {
        case 'init':
          await handleInit(configLoader, tokenManager, toolInstaller);
          break;

        case 'scan-local':
          await handleScanLocal(configLoader);
          break;

        case 'scan-repo':
          await handleScanRepo(configLoader);
          break;

        case 'scan-dast':
          await handleScanDast(configLoader);
          break;

        case 'scan-ai':
          await handleScanAi(configLoader);
          break;

        case 'report-latest':
          await handleReportLatest(configLoader);
          break;

        case 'tools-install':
          await toolInstaller.installRequiredTools();
          break;

        case 'setup-hook':
          await toolInstaller.setupPreCommitHook();
          break;

        case 'setup-ci':
          await toolInstaller.generateGitHubActionsWorkflow();
          break;

        case 'settings':
          await handleSettings(configLoader, tokenManager);
          break;

        case 'exit':
          console.log(chalk.green('\n👋 Goodbye! Stay secure with SecFlow.'));
          return;
      }
    } catch (error) {
      console.log(chalk.red('❌ Operation failed:'), error);
    }

    await inquirer.prompt([{ type: 'input', name: 'cont', message: chalk.gray('Press Enter to return to the main menu...') }]);
    console.clear();
    renderBanner();
  }
}

function renderBanner() {
  console.log(chalk.magenta(figlet.textSync('SecFlow', { horizontalLayout: 'full' })));
  console.log(
    boxen(
      chalk.cyan('Multi-layered Security CLI Orchestration Tool') + '\n' +
      chalk.gray('Futuristic Interactive Mode') + '\n' +
      chalk.yellow('Tip: Use arrow keys to navigate, Enter to select'),
      { padding: 1, borderStyle: 'round', borderColor: 'magenta' }
    )
  );
}

async function ensureInitialized(configLoader: ConfigLoader): Promise<any> {
  const config = await configLoader.loadConfig();
  if (!config) {
    console.log(chalk.yellow('⚠️  SecFlow not initialized. Please initialize first.'));
    return null;
  }
  return config;
}

async function handleInit(configLoader: ConfigLoader, tokenManager: TokenManager, toolInstaller: ToolInstaller): Promise<void> {
  console.log(chalk.blue('\n🚀 Initialization Wizard'));

  const answers = await inquirer.prompt([
    { type: 'password', name: 'snyk', message: 'Enter Snyk token (optional):', mask: '*' },
    { type: 'password', name: 'invicti', message: 'Enter Invicti token (optional):', mask: '*' },
    { type: 'confirm', name: 'installTools', message: 'Install required security tools now?', default: true },
    { type: 'confirm', name: 'setupHook', message: 'Setup pre-commit hook?', default: true },
    { type: 'confirm', name: 'setupCI', message: 'Generate GitHub Actions workflow?', default: true }
  ]);

  const defaultConfig = {
    tokens: { snyk: answers.snyk || undefined, invicti: answers.invicti || undefined },
    precommit: { enabled: true, secrets: true, sast_light: true },
    repo: { enabled: true, sast: ['semgrep', 'snyk', 'sonarqube'], sca: ['snyk', 'osv', 'trivy'], secrets: ['gitleaks', 'trufflehog'] },
    dast: { enabled: true },
    ai: { enabled: false }
  };

  await configLoader.saveConfig(defaultConfig as any);
  if (answers.snyk) await tokenManager.storeToken('snyk', answers.snyk);
  if (answers.invicti) await tokenManager.storeToken('invicti', answers.invicti);
  console.log(chalk.green('✅ Configuration saved to .secflow.yaml'));

  if (answers.installTools) await toolInstaller.installRequiredTools();
  if (answers.setupHook) await toolInstaller.setupPreCommitHook();
  if (answers.setupCI) await toolInstaller.generateGitHubActionsWorkflow();
}

async function handleScanLocal(configLoader: ConfigLoader): Promise<void> {
  const config = await ensureInitialized(configLoader);
  if (!config) return;

  const precommit = new PrecommitModule(config);
  const start = Date.now();
  const result = await precommit.run();

  const reportGenerator = new ReportGenerator();
  await reportGenerator.generateReports([result], Date.now() - start, config);
}

async function handleScanRepo(configLoader: ConfigLoader): Promise<void> {
  const config = await ensureInitialized(configLoader);
  if (!config) return;

  const sastModule = new SastModule(config);
  const scaModule = new ScaModule(config);
  const secretsModule = new SecretsModule(config);

  const start = Date.now();
  const [sastResult, scaResult, secretsResult] = await Promise.all([
    sastModule.run(), scaModule.run(), secretsModule.run()
  ]);

  const output = { type: 'repo', results: [sastResult, scaResult, secretsResult] } as any;

  const reportGenerator = new ReportGenerator();
  await reportGenerator.generateReports([output], Date.now() - start, config);
}

async function handleScanDast(configLoader: ConfigLoader): Promise<void> {
  const config = await ensureInitialized(configLoader);
  if (!config) return;

  const { appUrl } = await inquirer.prompt([
    { type: 'input', name: 'appUrl', message: 'Enter target application URL (https://...):', validate: (i: string) => (!!i && (i.startsWith('http://') || i.startsWith('https://'))) || 'Enter a valid URL' }
  ]);

  const dast = new DastModule(config, appUrl);
  const start = Date.now();
  const result = await dast.run();

  const reportGenerator = new ReportGenerator();
  await reportGenerator.generateReports([result], Date.now() - start, config);
}

async function handleScanAi(configLoader: ConfigLoader): Promise<void> {
  const config = await ensureInitialized(configLoader);
  if (!config) return;

  const { usePromptFile } = await inquirer.prompt([{ type: 'confirm', name: 'usePromptFile', message: 'Use a custom prompt file?', default: false }]);
  let promptPath: string | undefined;
  if (usePromptFile) {
    const a = await inquirer.prompt([{ type: 'input', name: 'promptPath', message: 'Enter prompt file path:' }]);
    promptPath = a.promptPath;
  }

  const ai = new AiModule(config, promptPath);
  const start = Date.now();
  const result = await ai.run();

  const reportGenerator = new ReportGenerator();
  await reportGenerator.generateReports([result], Date.now() - start, config);
}

async function handleReportLatest(configLoader: ConfigLoader): Promise<void> {
  const config = await ensureInitialized(configLoader);
  if (!config) return;

  const reportDir = 'secflow-reports';
  const spinner = ora('🔎 Searching for latest report...').start();
  try {
    const fs = await import('fs-extra');
    const path = await import('path');

    const files: string[] = [];
    const search = async (dir: string) => {
      const items = await fs.readdir(dir);
      for (const item of items) {
        const p = path.join(dir, item);
        const stat = await fs.stat(p);
        if (stat.isDirectory()) await search(p); else if (item.endsWith('.json')) files.push(p);
      }
    };
    await search(reportDir);
    if (files.length === 0) {
      spinner.fail('No reports found. Run a scan first.');
      return;
    }
    files.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    spinner.succeed('Found latest report');

    const data = await fs.readJson(files[0]);
    console.log(chalk.blue('\n🔒 Security Scan Report'));
    console.log(chalk.gray('='.repeat(60)));
    console.log(chalk.cyan(`📅 ${data.timestamp}`), chalk.cyan(` ⏱️  ${data.duration}ms`));
    if (data.summary) {
      console.log(chalk.cyan('\n📊 Summary:'));
      console.log(`  Total: ${data.summary.total}`);
      console.log(`  Critical: ${chalk.red(data.summary.critical)}`);
      console.log(`  High: ${chalk.yellow(data.summary.high)}`);
      console.log(`  Medium: ${chalk.blue(data.summary.medium)}`);
      console.log(`  Low: ${chalk.green(data.summary.low)}`);
    }
    console.log(chalk.gray('='.repeat(60)));
  } catch (e) {
    spinner.fail('Failed to read reports');
  }
}

async function handleSettings(configLoader: ConfigLoader, tokenManager: TokenManager): Promise<void> {
  const config = await configLoader.loadConfig();

  const { section } = await inquirer.prompt([
    { type: 'list', name: 'section', message: 'Settings:', choices: [
      { name: '🔐 Tokens', value: 'tokens' },
      { name: '⚙️  Config file (.secflow.yaml)', value: 'config' },
      { name: '⬅️  Back', value: 'back' }
    ] }
  ]);

  if (section === 'tokens') {
    const { action } = await inquirer.prompt([
      { type: 'list', name: 'action', message: 'Token actions:', choices: [
        { name: 'Add/Update Snyk token', value: 'snyk' },
        { name: 'Add/Update Invicti token', value: 'invicti' },
        { name: 'Back', value: 'back' }
      ] }
    ]);

    if (action === 'back') return;

    const { token } = await inquirer.prompt([
      { type: 'password', name: 'token', message: `Enter ${action} token:`, mask: '*' }
    ]);
    await tokenManager.storeToken(action, token);
    console.log(chalk.green(`✅ ${action} token saved`));
  } else if (section === 'config') {
    console.log(chalk.cyan('\nOpen .secflow.yaml in your editor to modify settings.'));
  }
} 