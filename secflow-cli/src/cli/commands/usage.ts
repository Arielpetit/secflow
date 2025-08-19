import { CommandModule } from 'yargs';
import chalk from 'chalk';

export const usageCommand: CommandModule = {
  command: 'usage',
  describe: 'Display comprehensive usage instructions',
  handler: async () => {
    console.log(chalk.blue('🔒 SecFlow - Security Scanning CLI Tool'));
    console.log(chalk.gray('='.repeat(60)));
    console.log();
    
    console.log(chalk.cyan('📋 Available Commands:'));
    console.log();
    
    // Init command
    console.log(chalk.yellow('1. Initialize SecFlow:'));
    console.log('   secflow init');
    console.log('   secflow init --interactive');
    console.log('   secflow init --snyk-token <token> --invicti-token <token>');
    console.log();
    
    // Scan command
    console.log(chalk.yellow('2. Run Security Scans:'));
    console.log('   secflow scan                    # Interactive mode');
    console.log('   secflow scan --local            # Pre-commit/local scan');
    console.log('   secflow scan --repo             # Repository/CI scan');
    console.log('   secflow scan --dast             # Dynamic application security testing');
    console.log('   secflow scan --ai-prompts       # AI security testing');
    console.log('   secflow scan --all              # Run all scans');
    console.log();
    
    // Report command
    console.log(chalk.yellow('3. Generate Reports:'));
    console.log('   secflow report                  # Show available reports');
    console.log('   secflow report --latest         # Show latest report');
    console.log('   secflow report --format json    # JSON format');
    console.log('   secflow report --format html    # HTML format (future)');
    console.log('   secflow report --output report.json  # Save to file');
    console.log();
    
    // Usage command
    console.log(chalk.yellow('4. Get Help:'));
    console.log('   secflow usage                   # This help');
    console.log('   secflow --help                  # General help');
    console.log('   secflow <command> --help        # Command-specific help');
    console.log();
    
    console.log(chalk.cyan('🚀 Quick Start Guide:'));
    console.log();
    console.log('1. Initialize SecFlow:');
    console.log('   secflow init');
    console.log();
    console.log('2. Run your first scan:');
    console.log('   secflow scan --local');
    console.log();
    console.log('3. View results:');
    console.log('   secflow report --latest');
    console.log();
    
    console.log(chalk.cyan('🔧 Scan Types:'));
    console.log();
    console.log(chalk.yellow('• Pre-commit/Local Scan (--local):'));
    console.log('  - semgrep (static analysis)');
    console.log('  - gitleaks (secrets detection)');
    console.log('  - bandit (Python security)');
    console.log('  - safety (Python dependencies)');
    console.log('  - npm audit (Node.js dependencies)');
    console.log();
    
    console.log(chalk.yellow('• Repository/CI Scan (--repo):'));
    console.log('  - SAST (Static Application Security Testing)');
    console.log('  - SCA (Software Composition Analysis)');
    console.log('  - Secrets detection');
    console.log();
    
    console.log(chalk.yellow('• DAST (--dast):'));
    console.log('  - Invicti (web application scanning)');
    console.log('  - OWASP ZAP (vulnerability scanning)');
    console.log('  - Burp Suite (web security testing)');
    console.log('  - Nikto (web server scanner)');
    console.log();
    
    console.log(chalk.yellow('• AI Security Testing (--ai-prompts):'));
    console.log('  - Prompt injection testing');
    console.log('  - Adversarial examples');
    console.log('  - Model poisoning detection');
    console.log('  - Data poisoning detection');
    console.log();
    
    console.log(chalk.cyan('📁 Output:'));
    console.log();
    console.log('• Reports are saved to ./secflow-reports/');
    console.log('• JSON format for programmatic access');
    console.log('• Console output for immediate feedback');
    console.log('• HTML/PDF reports (coming soon)');
    console.log();
    
    console.log(chalk.cyan('⚙️  Configuration:'));
    console.log();
    console.log('• Configuration file: .secflow.yaml');
    console.log('• API tokens stored securely');
    console.log('• Customizable scan settings');
    console.log('• Tool-specific configurations');
    console.log();
    
    console.log(chalk.cyan('🔗 Integration:'));
    console.log();
    console.log('• CI/CD pipeline integration');
    console.log('• Pre-commit hooks');
    console.log('• IDE plugins (coming soon)');
    console.log('• API endpoints (coming soon)');
    console.log();
    
    console.log(chalk.gray('='.repeat(60)));
    console.log(chalk.cyan('💡 For more information, visit: https://github.com/your-org/secflow'));
    console.log(chalk.cyan('🐛 Report issues: https://github.com/your-org/secflow/issues'));
  }
}; 