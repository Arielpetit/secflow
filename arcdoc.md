Perfect! I’ll consolidate everything we’ve discussed into a **full, detailed arc42-style architecture document** for **SecFlow**, including **system overview, modules, CLI workflows, token handling, user guidance, commands, and reporting**. This will serve both as a **technical design blueprint** and a **user guide**.

---

# **SecFlow – Architecture & User Guide (arc42-style)**

## 1. **Overview / Purpose**

`SecFlow` is a **CLI-based security orchestration tool** designed to automate **multi-layered security scanning** across all stages of software development, making it simple for developers and DevOps teams to implement robust security practices.

**Goals:**

* Streamline security scanning at all stages: local, repo/CI, runtime, AI.
* Provide **unified, readable reports** for quick action.
* Minimize manual setup of multiple security tools.
* Offer step-by-step guidance to users via CLI prompts, `--help`, and `--usage`.

**Target Users:** Developers, DevOps engineers, QA, and security teams.

---

## 2. **System Scope**

| Stage              | Tools / Modules                                                                       | Description                                                          |
| ------------------ | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Local / Pre-commit | Gitleaks, Semgrep (light), optional AI linting                                        | Quick detection of secrets and risky patterns before committing code |
| Repo / CI          | Semgrep, Snyk Code, SonarQube CLI, Snyk Open Source, OSV, Trivy, Gitleaks, TruffleHog | Comprehensive code, dependency, and secrets scan on repository or PR |
| Runtime / DAST     | OWASP ZAP, Invicti                                                                    | Scan live or staging applications for vulnerabilities                |
| Advanced / AI      | IBM ART, TextAttack / custom fuzzers                                                  | Test AI models for prompt injections and adversarial attacks         |
| Reporting          | Internal report generator                                                             | Aggregates all results into unified JSON/HTML/PDF reports            |

---

## 3. **System Context**

```
       +-------------------+
       |       User        |
       | (Developer / CI)  |
       +---------+---------+
                 |
                 | CLI Commands / Inputs (repo URL, app URL, tokens)
                 v
       +-------------------+
       |     SecFlow CLI    |
       |   Loads .secflow.yaml |
       +----+--------+-----+
            |        |
   +--------+        +--------------------+
   |                                 |
   v                                 v
+-------------------+           +---------------------+
| Pre-commit / Local|           | CI/CD Integration   |
|  Hook Module      |           | (SAST / SCA /Secrets)|
|  - Gitleaks       |           |  - Semgrep / Snyk / SonarQube |
|  - Semgrep (light)|           |  - Snyk / OSV / Trivy |
|  - Prompt linting |           |  - Gitleaks / TruffleHog |
+--------+----------+           +---------------------+
         |
         v
 Developer blocked if critical issues found

         v
+-------------------+
|   SAST Module     |
| - Semgrep / Snyk / SonarQube |
| - Repo / local    |
| - Reports JSON/HTML|
+-------------------+

         v
+-------------------+
|   SCA Module      |
| - Snyk / OSV / Trivy |
| - Scan dependencies / containers |
| - Reports with fix suggestions |
+-------------------+

         v
+-------------------+
| Secrets Detection |
| - Gitleaks / TruffleHog |
| - Pre-commit or CI |
+-------------------+

         v
+-------------------+
|   DAST Module     |
| - OWASP ZAP / Invicti |
| - Requires app URL   |
| - Runs post-deploy   |
| - Reports vulnerabilities |
+-------------------+

         v
+-------------------+
| Advanced/AI Module|
| - IBM ART / TextAttack |
| - Fuzzing / mutation testing |
| - Adversarial prompt attacks |
+-------------------+

         v
+-------------------+
| Reporting Module  |
| - Unified JSON/HTML/PDF |
| - Optional dashboard (future) |
+-------------------+
```

---

## 4. **Modules & Tools**

| Module             | Tools / Options                                               | Stage / Usage              | Purpose                                                    |
| ------------------ | ------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------- |
| Pre-commit / Local | Gitleaks, Semgrep (light), optional AI linting                | Local / Developer          | Quick secret detection + basic SAST patterns before commit |
| SAST               | Semgrep, Snyk Code, SonarQube CLI                             | Local / CI / PR            | Full code analysis for insecure patterns                   |
| SCA                | Snyk Open Source, OSV-Scanner, Trivy                          | CI / Repo / Optional local | Detect known vulnerabilities in libraries or containers    |
| Secrets Detection  | Gitleaks, TruffleHog                                          | Local pre-commit / CI      | Detect hardcoded API keys, passwords, tokens               |
| DAST               | OWASP ZAP, Invicti                                            | Post-deploy / Runtime      | Scan live or staging app for vulnerabilities               |
| Advanced / AI      | IBM ART, TextAttack / custom fuzzers                          | Optional / AI projects     | Test AI models for prompt injections, adversarial attacks  |
| Reporting          | Built-in report generator (JSON/HTML/PDF), optional dashboard | All stages                 | Aggregate all results into unified reports                 |

**Total Tools:** 14–15 (depending on optional AI linting)
**Tokens Required:** Only for Snyk (SAST + SCA) and Invicti (DAST), all others run without authentication.

---

## 5. **CLI Commands & User Workflow**

### **5.1 Initialize Project**

```bash
secflow init
```

**Steps:**

1. CLI checks for existing `.secflow.yaml`.
2. Prompts user for **required tokens**:

```
Enter Snyk API token: ******
Enter Invicti API key: ******
```

3. Generates `.secflow.yaml` with default module configuration.
4. Installs **pre-commit hook template** (optional).
5. Prints confirmation:

```
✅ Initialization complete! Tokens stored and pre-commit hook installed.
```

---

### **5.2 Local / Pre-commit Scan**

```bash
secflow scan --local
```

* **Tools run:** Gitleaks, Semgrep (light), optional AI prompt linting
* **Output example:**

```
[PRE-COMMIT] Secrets check...
[!] AWS_SECRET found in auth.js line 12 → commit blocked
[SAST] No risky patterns
Report saved: ./secflow-reports/local/scan_2025-08-18.html
```

* **Guidance:** Fix critical issues before committing.

---

### **5.3 Repository / CI Scan**

```bash
secflow scan --repo
```

* CLI prompts for **repo URL**:

```
Enter repository URL: https://github.com/acme/acme-web.git
```

* **Modules executed:**

  * SAST: Semgrep, Snyk Code, SonarQube CLI
  * SCA: Snyk Open Source, OSV, Trivy
  * Secrets: Gitleaks, TruffleHog
* Reports saved in `./secflow-reports/ci/`.

---

### **5.4 Dynamic / Runtime Scan (DAST)**

```bash
secflow scan --dast
```

* CLI prompts for **app URL**:

```
Enter deployed application URL: https://staging.acme-web.com
```

* Tools executed: OWASP ZAP, Invicti
* Reports saved in `./secflow-reports/dast/`.
* **Guidance:** Use staging or production URLs carefully.

---

### **5.5 Advanced / AI Scan**

```bash
secflow scan --ai-prompts
```

* CLI prompts for **prompt/model path**:

```
Enter AI prompt/model file path: ./prompts
```

* Tools executed: IBM ART, TextAttack / custom fuzzers
* Reports saved in `./secflow-reports/ai/`.

---

### **5.6 Reporting**

```bash
secflow report --view
```

* Aggregates all reports from all stages.
* Formats: JSON / HTML / PDF.
* **Guidance:** Quick unified view for security issues.

---

### **5.7 Help & Usage**

* **Quick help:**

```bash
secflow --help
```

* **Full usage guide:**

```bash
secflow --usage
```

* **Example output for --usage:**

```
1. Initialize project → secflow init
2. Local scan → secflow scan --local
3. Repo/CI scan → secflow scan --repo
4. DAST scan → secflow scan --dast
5. AI scan → secflow scan --ai-prompts
6. View reports → secflow report --view
```

---

## 6. **Configuration File (`.secflow.yaml`)**

```yaml
tokens:
  snyk: "USER_ENTERED_TOKEN"
  invicti: "USER_ENTERED_TOKEN"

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
  url: "https://staging.acme-web.com"

ai:
  enabled: false
  prompt_path: "./prompts"
```

* Tokens are **only requested for authenticated tools**.
* Modules can be enabled/disabled easily.

---

## 7. **Reports Folder Structure**

```
./secflow-reports/
   local/
   ci/
   dast/
   ai/
```

* Each stage has JSON, HTML, and PDF reports.
* **User Guidance:** Always review critical findings before commits or deployments.

---

## 8. **Token Handling**

* Only **required tokens** prompted: Snyk & Invicti
* Stored in `.secflow.yaml` or environment variables
* CLI never generates tokens

---

## 9. **Advantages of SecFlow**

* Unified CLI orchestrates **14–15 tools** across stages
* Works **locally, in CI/CD, runtime, and AI testing**
* Configurable via `.secflow.yaml`
* Minimal token setup for users
* Step-by-step guidance using CLI prompts, `--help`, and `--usage`
* Unified reports for faster remediation

## 10. **SecFlow Architecture Flow**

```mermaid
flowchart TD
    A[User / Developer / CI] -->|Installs CLI & provides tokens| B[SecFlow CLI Core]
    B --> C[Load .secflow.yaml configuration]

    %% Pre-commit / Local
    C --> D[Pre-commit / Local Scan]
    D -->|Gitleaks, Semgrep light, AI Linting| E[Developer blocked if critical issues found]

    %% SAST
    C --> F[SAST Module]
    F -->|Semgrep, Snyk Code, SonarQube CLI| G[Generate reports JSON/HTML/PDF]

    %% SCA
    C --> H[SCA Module]
    H -->|Snyk Open Source, OSV-Scanner, Trivy| I[Generate reports with fix suggestions]

    %% Secrets Detection
    C --> J[Secrets Detection]
    J -->|Gitleaks, TruffleHog| K[Generate secrets reports]

    %% DAST
    C --> L[DAST Module]
    L -->|OWASP ZAP, Invicti| M[Scan live/staging app using provided URL]

    %% AI / Advanced
    C --> N[Advanced / AI Module]
    N -->|IBM ART, TextAttack, custom fuzzers| O[Test AI models for prompt injection & adversarial attacks]

    %% Reporting
    E --> P[Reporting Module]
    G --> P
    I --> P
    K --> P
    M --> P
    O --> P
    P -->|Unified JSON/HTML/PDF reports| Q[User / Developer reviews & remediates]

    %% CLI Commands
    subgraph CLI_Commands
        B
    end
```
