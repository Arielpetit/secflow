# SecFlow CLI

A comprehensive security scanning CLI tool that orchestrates multiple security tools across different stages of the development lifecycle.

## 🚀 Features

- **Multi-layered Security Scanning**: SAST, SCA, DAST, secrets detection, and AI security testing
- **Pre-commit Integration**: Local security checks before committing code
- **CI/CD Ready**: Repository-level scanning for continuous integration
- **Comprehensive Reporting**: Multiple output formats with detailed findings
- **Easy Configuration**: Simple YAML-based configuration
- **Extensible Architecture**: Modular design for easy tool integration

## 📋 Supported Security Tools

### Pre-commit/Local Scanning
- **Semgrep**: Static analysis for multiple languages
- **Gitleaks**: Secrets detection in Git repositories
- **Bandit**: Python security linter
- **Safety**: Python dependency vulnerability scanner
- **npm audit**: Node.js dependency vulnerability scanner

### Repository/CI Scanning
- **SAST (Static Application Security Testing)**
  - Semgrep
  - SonarQube
  - CodeQL
  - Bandit
  - ESLint Security Plugin

- **SCA (Software Composition Analysis)**
  - Snyk
  - npm audit
  - yarn audit
  - pip-audit
  - Safety
  - Bundler audit

- **Secrets Detection**
  - Gitleaks
  - TruffleHog
  - Git-secrets
  - Detect-secrets
  - Repo-supervisor

### DAST (Dynamic Application Security Testing)
- **Invicti**: Web application vulnerability scanner
- **OWASP ZAP**: Open-source web application security scanner
- **Burp Suite**: Web application security testing platform
- **Nikto**: Web server scanner
- **SQLMap**: SQL injection testing
- **Nuclei**: Fast vulnerability scanner

### AI Security Testing
- **Prompt Injection Testing**: Test AI model vulnerabilities
- **Adversarial Examples**: Generate and test adversarial inputs
- **Model Poisoning Detection**: Identify model manipulation attempts
- **Data Poisoning Detection**: Detect malicious training data
- **AI Model Security Analysis**: Comprehensive AI security assessment

## 🛠️ Installation

### Prerequisites
- Node.js >= 18.0.0
- npm or yarn

### Install SecFlow CLI

```bash
# Clone the repository
git clone https://github.com/Arielpetit/secflow.git
cd secflow/secflow-cli

# Install dependencies
npm install

# Build the project
npm run build

# Install globally (optional)
npm link
```

### Development Setup

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Run tests
npm test

# Run linting
npm run lint

# Format code
npm run format
```

## 🚀 Quick Start

### 1. Initialize SecFlow

```bash
# Interactive initialization
secflow init

# Or with tokens directly
secflow init --snyk-token <your-snyk-token> --invicti-token <your-invicti-token>
```

This creates a `.secflow.yaml` configuration file in your project root.

### 2. Run Your First Scan

```bash
# Run pre-commit/local scan
secflow scan --local

# Run repository/CI scan
secflow scan --repo

# Run all scans
secflow scan --all
```

### 3. View Results

```bash
# View latest report
secflow report --latest

# Export to JSON
secflow report --format json --output security-report.json
```

## 📖 Usage

### Commands

#### `secflow init`
Initialize SecFlow in your project.

**Options:**
- `--interactive`: Interactive mode for token input
- `--snyk-token <token>`: Snyk API token
- `--invicti-token <token>`: Invicti API token

#### `secflow scan`
Run security scans across different stages.

**Options:**
- `--local, -l`: Run pre-commit/local security scan
- `--repo, -r`: Run repository/CI security scan
- `--dast, -d`: Run dynamic application security testing
- `--ai-prompts, -a`: Run AI security testing
- `--all`: Run all available scans

#### `secflow report`
Generate and display security scan reports.

**Options:**
- `--format, -f`: Output format (json, html, pdf, console)
- `--output, -o`: Output file path
- `--latest, -l`: Show only the latest scan results

#### `secflow usage`
Display comprehensive usage instructions.

### Configuration

The `.secflow.yaml` file contains your SecFlow configuration:

```yaml
tokens:
  snyk: "your-snyk-token"
  invicti: "your-invicti-token"

precommit:
  enabled: true
  secrets: true
  sast_light: true

repo:
  enabled: true
  sast: ["semgrep", "bandit"]
  sca: ["snyk", "npm audit"]
  secrets: ["gitleaks"]

dast:
  enabled: true
  url: "https://your-app.com"

ai:
  enabled: true
  prompt_path: "./prompts"
```

## 🧪 Testing

### Running Tests

```bash
# Run all tests
npm test

# Run unit tests only
npm run test:unit

# Run integration tests only
npm run test:integration

# Run tests with coverage
npm run test:coverage
```

### Test Structure

```
tests/
├── unit/
│   ├── modules/
│   │   ├── precommit.test.ts
│   │   ├── sast.test.ts
│   │   └── ...
│   └── utils/
├── integration/
└── fixtures/
```

## 📁 Project Structure

```
secflow-cli/
├── src/
│   ├── cli/
│   │   ├── index.ts              # Main CLI entrypoint
│   │   └── commands/
│   │       ├── init.ts           # Initialize command
│   │       ├── scan.ts           # Scan command
│   │       ├── report.ts         # Report command
│   │       └── usage.ts          # Usage command
│   ├── modules/
│   │   ├── precommit.ts          # Pre-commit scanning
│   │   ├── sast.ts              # Static analysis
│   │   ├── sca.ts               # Software composition analysis
│   │   ├── secrets.ts           # Secrets detection
│   │   ├── dast.ts              # Dynamic testing
│   │   └── ai.ts                # AI security testing
│   ├── utils/
│   │   ├── configLoader.ts      # Configuration management
│   │   ├── tokenManager.ts      # Token management
│   │   ├── reportGenerator.ts   # Report generation
│   │   └── toolInstaller.ts     # Tool installation
│   └── types/
│       └── index.d.ts           # TypeScript definitions
├── templates/
│   ├── hooks/                   # Git hooks templates
│   └── reports/                 # Report templates
├── tests/
│   ├── unit/                    # Unit tests
│   ├── integration/             # Integration tests
│   └── fixtures/                # Test fixtures
├── package.json
├── tsconfig.json
└── README.md
```

## 🔧 Development

### Adding New Security Tools

1. **Create a new module** in `src/modules/`
2. **Implement the module interface** with `run()` method
3. **Add unit tests** in `tests/unit/modules/`
4. **Update the scan command** to include the new module
5. **Update documentation**

### Module Interface

```typescript
export interface ModuleResult {
  type: string;
  status: 'success' | 'failed';
  tools: string[];
  findings: any[];
  duration: number;
  error?: string;
}

export class YourModule {
  constructor(config: Config) {
    this.config = config;
  }

  async run(): Promise<ModuleResult> {
    // Implementation
  }
}
```

### Code Style

- Use TypeScript for all new code
- Follow ESLint configuration
- Write unit tests for all modules
- Use async/await for asynchronous operations
- Document public APIs with JSDoc comments

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Write tests for new features
- Update documentation
- Follow the existing code style
- Ensure all tests pass
- Add appropriate error handling

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: [GitHub Wiki](https://github.com/Arielpetit/secflow/wiki)
- **Issues**: [GitHub Issues](https://github.com/Arielpetit/secflow/issues)
- **Discussions**: [GitHub Discussions](https://github.com/Arielpetit/secflow/discussions)

## 🙏 Acknowledgments

- [OWASP](https://owasp.org/) for security guidelines
- [Semgrep](https://semgrep.dev/) for static analysis
- [Snyk](https://snyk.io/) for vulnerability scanning
- [Invicti](https://www.invicti.com/) for web application security

---

**SecFlow** - Making security scanning accessible and comprehensive for developers and DevOps teams. 