import fs from 'fs-extra';
import yaml from 'js-yaml';
import path from 'path';
import { SecFlowConfig } from '../types/index.js';

export class ConfigLoader {
  private configPath = '.secflow.yaml';

  async configExists(): Promise<boolean> {
    try {
      await fs.access(this.configPath);
      return true;
    } catch {
      return false;
    }
  }

  async loadConfig(): Promise<SecFlowConfig | null> {
    try {
      if (!(await this.configExists())) {
        return null;
      }

      const configContent = await fs.readFile(this.configPath, 'utf8');
      const config = yaml.load(configContent) as SecFlowConfig;
      
      // Validate config structure
      if (!this.validateConfig(config)) {
        throw new Error('Invalid configuration format');
      }

      return config;
    } catch (error) {
      console.error('Error loading configuration:', error);
      return null;
    }
  }

  async saveConfig(config: SecFlowConfig): Promise<void> {
    try {
      const configContent = yaml.dump(config, {
        indent: 2,
        lineWidth: 120,
        noRefs: true
      });

      await fs.writeFile(this.configPath, configContent, 'utf8');
    } catch (error) {
      throw new Error(`Failed to save configuration: ${error}`);
    }
  }

  private validateConfig(config: any): config is SecFlowConfig {
    return (
      config &&
      typeof config === 'object' &&
      config.tokens &&
      config.precommit &&
      config.repo &&
      config.dast &&
      config.ai
    );
  }

  async updateConfig(updates: Partial<SecFlowConfig>): Promise<void> {
    const currentConfig = await this.loadConfig();
    if (!currentConfig) {
      throw new Error('No configuration found. Run "secflow init" first.');
    }

    const updatedConfig = { ...currentConfig, ...updates };
    await this.saveConfig(updatedConfig);
  }
}
