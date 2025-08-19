import { CommandModule } from 'yargs';
import chalk from 'chalk';
import fs from 'fs-extra';
import path from 'path';

export const reportCommand: CommandModule = {
  command: 'report',
  describe: 'Generate and display security scan reports',
  builder: (yargs) => {
    return yargs
      .option('format', {
        alias: 'f',
        type: 'string',
        choices: ['json', 'html', 'pdf', 'console'],
        default: 'console',
        description: 'Output format for the report'
      })
      .option('output', {
        alias: 'o',
        type: 'string',
        description: 'Output file path'
      })
      .option('latest', {
        alias: 'l',
        type: 'boolean',
        description: 'Show only the latest scan results'
      });
  },
  handler: async (argv) => {
    try {
      const reportsDir = path.join(process.cwd(), 'secflow-reports');
      
      if (!await fs.pathExists(reportsDir)) {
        console.log(chalk.yellow('⚠️  No reports directory found. Run a scan first.'));
        return;
      }

      // Search recursively for JSON files in all subdirectories
      const jsonFiles: string[] = [];
      const searchForJsonFiles = async (dir: string) => {
        const items = await fs.readdir(dir);
        for (const item of items) {
          const itemPath = path.join(dir, item);
          const stats = await fs.stat(itemPath);
          if (stats.isDirectory()) {
            await searchForJsonFiles(itemPath);
          } else if (item.endsWith('.json')) {
            jsonFiles.push(itemPath);
          }
        }
      };

      await searchForJsonFiles(reportsDir);

      if (jsonFiles.length === 0) {
        console.log(chalk.yellow('⚠️  No scan reports found. Run a scan first.'));
        return;
      }

      // Sort files by modification time (newest first)
      const sortedFiles = await Promise.all(
        jsonFiles.map(async (filePath) => {
          const stats = await fs.stat(filePath);
          const relativePath = path.relative(reportsDir, filePath);
          return { file: relativePath, filePath, mtime: stats.mtime };
        })
      );

      sortedFiles.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

      if (argv.latest && sortedFiles.length > 0) {
        await displayReport(sortedFiles[0].filePath, argv.format as string, argv.output as string);
      } else {
        console.log(chalk.blue('📊 Available reports:'));
        sortedFiles.forEach((file, index) => {
          const date = file.mtime.toLocaleString();
          console.log(`  ${index + 1}. ${file.file} (${date})`);
        });
        
        if (sortedFiles.length > 0) {
          console.log(chalk.cyan('\n💡 Use --latest to view the most recent report'));
        }
      }

    } catch (error) {
      console.error(chalk.red('❌ Report generation failed:'), error);
      process.exit(1);
    }
  }
};

async function displayReport(filePath: string, format: string, output?: string): Promise<void> {
  try {
    const reportData = await fs.readJson(filePath);
    
    switch (format) {
      case 'json':
        if (output) {
          await fs.writeJson(output, reportData, { spaces: 2 });
          console.log(chalk.green(`✅ Report saved to ${output}`));
        } else {
          console.log(JSON.stringify(reportData, null, 2));
        }
        break;
        
      case 'console':
        displayConsoleReport(reportData);
        break;
        
      case 'html':
      case 'pdf':
        console.log(chalk.yellow(`⚠️  ${format.toUpperCase()} format not yet implemented`));
        console.log(chalk.cyan('💡 Use --format console or --format json for now'));
        break;
        
      default:
        displayConsoleReport(reportData);
    }
    
  } catch (error) {
    console.error(chalk.red('❌ Failed to read report:'), error);
  }
}

function displayConsoleReport(reportData: any): void {
  console.log(chalk.blue('\n🔒 Security Scan Report'));
  console.log(chalk.gray('='.repeat(50)));
  
  console.log(chalk.cyan(`📅 Timestamp: ${reportData.timestamp}`));
  console.log(chalk.cyan(`⏱️  Duration: ${reportData.duration}ms`));
  
  if (reportData.summary) {
    console.log(chalk.cyan('\n📊 Summary:'));
    console.log(`  Total findings: ${reportData.summary.total}`);
    console.log(`  Critical: ${chalk.red(reportData.summary.critical)}`);
    console.log(`  High: ${chalk.yellow(reportData.summary.high)}`);
    console.log(`  Medium: ${chalk.blue(reportData.summary.medium)}`);
    console.log(`  Low: ${chalk.green(reportData.summary.low)}`);
    console.log(`  Info: ${chalk.gray(reportData.summary.info)}`);
  }
  
  if (reportData.results && Array.isArray(reportData.results)) {
    console.log(chalk.cyan('\n🔍 Scan Results:'));
    reportData.results.forEach((result: any, index: number) => {
      const status = result.status === 'success' ? chalk.green('✅') : chalk.red('❌');
      console.log(`  ${index + 1}. ${status} ${result.tool || result.type}`);
      if (result.findings && result.findings.length > 0) {
        console.log(`     Findings: ${result.findings.length}`);
      }
      if (result.error) {
        console.log(`     Error: ${chalk.red(result.error)}`);
      }
    });
  }
  
  console.log(chalk.gray('\n' + '='.repeat(50)));
} 