Absolutely! I’ll create **two detailed Markdown files** for your repo:

1. **`USER_WORKFLOW.md`** – describes step-by-step how the user interacts with SecFlow at every level
2. **`CLI_USAGE.md`** – detailed CLI commands, options, and examples

---

## **`USER_WORKFLOW.md`**

````markdown
# SecFlow User Workflow

This document describes in detail how a user can use **SecFlow** to perform security scans at every stage: Local / Pre-commit, Repository / CI, DAST, and Advanced / AI testing.

---

## **1. Installation & Initialization**

### **Step 1 – Clone & Install**
```bash
git clone https://github.com/<your-username>/secflow.git
cd secflow
npm install
````

### **Step 2 – Initialize SecFlow**

```bash
secflow init
```

* CLI prompts the user to provide **API tokens** for authenticated tools:

  * Snyk (for SAST and SCA)
  * Invicti (for DAST)
* CLI generates a `.secflow.yaml` configuration file:

  ```yaml
  tokens:
    snyk: "<USER_ENTERED_TOKEN>"
    invicti: "<USER_ENTERED_TOKEN>"
  precommit:
    enabled: true
  repo:
    enabled: true
  dast:
    enabled: true
  ai:
    enabled: false
  ```
* Installs a **pre-commit hook template** for local scanning.

---

## **2. Local / Pre-commit Scanning**

### **Step 1 – Pre-commit Scan**

```bash
secflow scan --local
```

* Runs **quick security checks** on staged files before commit:

  * Secrets detection: **Gitleaks**
  * Light SAST: **Semgrep**
  * Optional AI prompt linting
* **Outcome:**

  * Critical issues **block commit**
  * Non-critical issues **warn the user**
* Reports saved in `./secflow-reports/local/` as JSON/HTML/PDF.

---

## **3. Repository / CI Scanning**

### **Step 1 – Repository Scan**

```bash
secflow scan --repo
```

* CLI prompts for **repository URL**:

```
Enter repository URL: https://github.com/acme/acme-web.git
```

* Runs:

  * **SAST:** Semgrep, Snyk Code, SonarQube CLI
  * **SCA:** Snyk Open Source, OSV-Scanner, Trivy
  * **Secrets detection:** Gitleaks, TruffleHog
* Generates detailed reports in `./secflow-reports/ci/`
* Can be integrated into **CI/CD pipelines**.

---

## **4. Dynamic / Runtime Scanning (DAST)**

### **Step 1 – Provide Application URL**

```bash
secflow scan --dast
```

* CLI prompts for **deployed application URL**:

```
Enter application URL: https://staging.acme-web.com
```

* Runs:

  * OWASP ZAP
  * Invicti
* Reports vulnerabilities detected in live/staging apps
* Outputs saved in `./secflow-reports/dast/`.

---

## **5. Advanced / AI Security Scanning**

### **Step 1 – AI Scan**

```bash
secflow scan --ai-prompts
```

* CLI prompts for **AI prompt/model path**:

```
Enter AI prompt/model path: ./prompts
```

* Runs:

  * IBM ART
  * TextAttack / custom fuzzers
* Detects adversarial prompt issues and vulnerabilities in AI-generated code
* Outputs saved in `./secflow-reports/ai/`.

---

## **6. Viewing Reports**

```bash
secflow report --view
```

* Aggregates all stage reports into unified JSON/HTML/PDF
* Includes:

  * Severity levels
  * Affected files or endpoints
  * Suggested remediation steps
* Enables users to **quickly review and remediate security issues**.

---

## **7. Configuration File**

* `.secflow.yaml` contains tokens, enabled modules, and options for each stage
* Can be **edited manually** or updated via CLI commands
* Example:

```yaml
tokens:
  snyk: "YOUR_SNYK_TOKEN"
  invicti: "YOUR_INVICTI_TOKEN"

precommit:
  enabled: true
  secrets: true
  sast_light: true

repo:
  enabled: true
  sast: [semgrep, snyk, sonarqube]
  sca: [snyk, osv, trivy]
  secrets: [gitleaks, trufflehog]

dast:
  enabled: true
  url: "https://staging.example.com"

ai:
  enabled: false
  prompt_path: "./prompts"
```

---

## **8. Notes & Best Practices**

* Always **initialize** before using scans
* Pre-commit scans ensure **security at commit time**
* Repository/CI scans are for **full codebase checks**
* DAST should run **on deployed/staging applications**
* AI scans are optional but critical for AI-generated code
* **Unified reporting** helps prioritize remediation

````

---

## **`CLI_USAGE.md`**

```markdown
# SecFlow CLI Usage

This document explains **all CLI commands, options, and examples** for SecFlow.

---

## **1. Quick Help**
```bash
secflow --help
````

* Lists all commands and their purpose

---

## **2. Full Usage Guide**

```bash
secflow --usage
```

* Prints detailed instructions for every module and workflow

---

## **3. Initialize SecFlow**

```bash
secflow init
```

* Creates `.secflow.yaml` configuration file
* Prompts for:

  * Snyk token
  * Invicti token
* Installs **pre-commit hook template**
* Confirms setup

---

## **4. Local / Pre-commit Scan**

```bash
secflow scan --local
```

* Runs quick security checks on **staged files**
* Tools:

  * Gitleaks (Secrets)
  * Semgrep (Light SAST)
  * AI prompt linting (optional)
* **Blocks commits if critical issues found**

---

## **5. Repository / CI Scan**

```bash
secflow scan --repo
```

* CLI prompts for **repository URL**
* Tools:

  * SAST: Semgrep, Snyk Code, SonarQube CLI
  * SCA: Snyk Open Source, OSV-Scanner, Trivy
  * Secrets: Gitleaks, TruffleHog
* Outputs reports in `./secflow-reports/ci/`
* Can be integrated into CI/CD pipelines

---

## **6. Dynamic / Runtime Scan (DAST)**

```bash
secflow scan --dast
```

* CLI prompts for **application URL**
* Tools: OWASP ZAP, Invicti
* Scans live or staging applications
* Saves reports in `./secflow-reports/dast/`

---

## **7. Advanced / AI Scans**

```bash
secflow scan --ai-prompts
```

* CLI prompts for **AI prompt/model path**
* Tools: IBM ART, TextAttack, custom fuzzers
* Saves reports in `./secflow-reports/ai/`

---

## **8. Viewing Reports**

```bash
secflow report --view
```

* Aggregates results from all stages
* Formats: JSON / HTML / PDF
* Provides actionable insights and remediation guidance

---

## **9. Configuration Management**

* Edit `.secflow.yaml` manually or through CLI options
* Example options:

```yaml
precommit:
  enabled: true
repo:
  sast: [semgrep, snyk, sonarqube]
dast:
  enabled: true
```

---

## **10. Notes**

* Always **initialize SecFlow first**
* Run **pre-commit scans** for early detection
* Repository scans are for **full codebase checks**
* DAST requires **live/staging URL**
* AI scans are optional but recommended for **AI-generated code**

```

