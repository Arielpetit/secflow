import keytar from 'keytar';
import { ConfigLoader } from './configLoader.js';

export class TokenManager {
  private serviceName = 'secflow';
  private configLoader = new ConfigLoader();

  async storeToken(service: string, token: string): Promise<void> {
    try {
      // Try to store in system keyring first
      await keytar.setPassword(this.serviceName, service, token);
    } catch (error) {
      // Fallback to environment variable
      process.env[`SECFLOW_${service.toUpperCase()}_TOKEN`] = token;
      console.warn(`Warning: Could not store token in keyring, using environment variable SECFLOW_${service.toUpperCase()}_TOKEN`);
    }
  }

  async getToken(service: string): Promise<string | null> {
    try {
      // Try to get from system keyring first
      const token = await keytar.getPassword(this.serviceName, service);
      if (token) {
        return token;
      }

      // Fallback to environment variable
      const envToken = process.env[`SECFLOW_${service.toUpperCase()}_TOKEN`];
      if (envToken) {
        return envToken;
      }

      // Fallback to config file
      const config = await this.configLoader.loadConfig();
      if (config?.tokens?.[service as keyof typeof config.tokens]) {
        const configToken = config.tokens[service as keyof typeof config.tokens];
        return configToken || null;
      }

      return null;
    } catch (error) {
      console.error(`Error retrieving token for ${service}:`, error);
      return null;
    }
  }

  async deleteToken(service: string): Promise<void> {
    try {
      await keytar.deletePassword(this.serviceName, service);
    } catch (error) {
      console.warn(`Warning: Could not delete token from keyring for ${service}`);
    }
  }

  async listStoredTokens(): Promise<string[]> {
    try {
      const credentials = await keytar.findCredentials(this.serviceName);
      return credentials.map(cred => cred.account);
    } catch (error) {
      console.warn('Warning: Could not list stored tokens');
      return [];
    }
  }
}
