#!/usr/bin/env node

import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import chalk from 'chalk';
import figlet from 'figlet';
import inquirer from 'inquirer';
import boxen from 'boxen';
import { initCommand } from './commands/init.js';
import { scanCommand } from './commands/scan.js';
import { reportCommand } from './commands/report.js';
import { usageCommand } from './commands/usage.js';
import { runInteractiveSession } from './interactive.js';

// Display SecFlow banner
console.log(
  chalk.blue(
    figlet.textSync('SecFlow', { horizontalLayout: 'full' })
  )
);
console.log(chalk.gray('Multi-layered Security CLI Orchestration Tool\n'));

// If no command is provided, launch interactive session
const argv = hideBin(process.argv);
const hasCommand = argv.length > 2; // node, script, command...

if (!hasCommand) {
  console.log(
    boxen(
      chalk.cyan('Launching Futuristic Interactive Mode...') + '\n' +
      chalk.gray('Tip: You can still run commands directly, e.g. "secflow scan --local"'),
      { padding: 1, borderStyle: 'round', borderColor: 'cyan' }
    )
  );

  // Start interactive session
  runInteractiveSession();
} else {
  // CLI setup (direct commands)
  yargs(argv)
    .scriptName('secflow')
    .usage('$0 <command> [options]')
    .command(initCommand)
    .command(scanCommand)
    .command(reportCommand)
    .command(usageCommand)
    .demandCommand(1, 'You need to specify a command.')
    .help('h')
    .alias('h', 'help')
    .version()
    .alias('v', 'version')
    .epilog('For more information, visit: https://github.com/Arielpetit/secflow')
    .argv;
}
