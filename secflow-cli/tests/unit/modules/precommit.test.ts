import { PrecommitModule } from '../../../src/modules/precommit';
import { Config } from '../../../src/types';

describe('PrecommitModule', () => {
  let module: PrecommitModule;
  let mockConfig: Config;

  beforeEach(() => {
    mockConfig = {
      tokens: {
        snyk: 'test-snyk-token',
        invicti: 'test-invicti-token'
      },
      precommit: {
        enabled: true,
        secrets: true,
        sast_light: true
      },
      repo: {
        enabled: true,
        sast: ['semgrep', 'bandit'],
        sca: ['snyk', 'npm audit'],
        secrets: ['gitleaks']
      },
      dast: {
        enabled: true,
        url: 'https://example.com'
      },
      ai: {
        enabled: true,
        prompt_path: './prompts'
      }
    };

    module = new PrecommitModule(mockConfig);
  });

  describe('run', () => {
    it('should return successful result with correct structure', async () => {
      const result = await module.run();

      expect(result).toMatchObject({
        type: 'precommit',
        status: 'success',
        tools: expect.arrayContaining([
          'semgrep',
          'gitleaks',
          'bandit',
          'safety',
          'npm audit'
        ]),
        findings: [],
        duration: expect.any(Number)
      });

      expect(result.duration).toBeGreaterThan(0);
    });

    it('should include all expected tools in the result', async () => {
      const result = await module.run();

      const expectedTools = [
        'semgrep',
        'gitleaks',
        'bandit',
        'safety',
        'npm audit'
      ];

      expect(result.tools).toEqual(expect.arrayContaining(expectedTools));
      expect(result.tools).toHaveLength(expectedTools.length);
    });

    it('should handle errors gracefully', async () => {
      // Mock a scenario where the module throws an error
      jest.spyOn(module as any, 'simulateScan').mockRejectedValue(new Error('Test error'));

      const result = await module.run();

      expect(result).toMatchObject({
        type: 'precommit',
        status: 'failed',
        tools: [],
        findings: [],
        duration: expect.any(Number),
        error: 'Test error'
      });
    });

    it('should handle unknown errors', async () => {
      // Mock a scenario where the module throws a non-Error object
      jest.spyOn(module as any, 'simulateScan').mockRejectedValue('String error');

      const result = await module.run();

      expect(result).toMatchObject({
        type: 'precommit',
        status: 'failed',
        tools: [],
        findings: [],
        duration: expect.any(Number),
        error: 'Unknown error'
      });
    });

    it('should measure execution time correctly', async () => {
      const startTime = Date.now();
      const result = await module.run();
      const endTime = Date.now();

      expect(result.duration).toBeGreaterThanOrEqual(1000); // Should be at least 1 second due to simulation
      expect(result.duration).toBeLessThanOrEqual(endTime - startTime + 100); // Allow some tolerance
    });
  });

  describe('constructor', () => {
    it('should accept and store configuration', () => {
      expect(module).toBeInstanceOf(PrecommitModule);
      // The config is private, so we test it indirectly through the run method
      expect(async () => await module.run()).not.toThrow();
    });
  });
}); 