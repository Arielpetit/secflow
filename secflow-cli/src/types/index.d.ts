export interface SecFlowConfig {
  tokens: {
    snyk?: string;
    invicti?: string;
  };
  precommit: {
    enabled: boolean;
    secrets: boolean;
    sast_light: boolean;
  };
  repo: {
    enabled: boolean;
    sast: string[];
    sca: string[];
    secrets: string[];
  };
  dast: {
    enabled: boolean;
    url?: string;
  };
  ai: {
    enabled: boolean;
    prompt_path?: string;
  };
}

// Alias for backward compatibility
export type Config = SecFlowConfig;

export interface ScanResult {
  tool: string;
  status: 'success' | 'failure' | 'warning';
  findings: Finding[];
  duration: number;
  error?: string;
}

export interface Finding {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  file?: string;
  line?: number;
  column?: number;
  snippet?: string;
  remediation?: string;
  cwe?: string;
  cvss?: number;
}

export interface ReportData {
  timestamp: string;
  duration: number;
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  results: ScanResult[];
  config: SecFlowConfig;
}

export interface ToolInfo {
  name: string;
  command: string;
  installCommand: string;
  packageManager: 'npm' | 'pip' | 'brew' | 'apt' | 'snap' | 'go' | 'curl';
  versionCommand: string;
  required: boolean;
}
