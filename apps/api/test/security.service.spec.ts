import { SecurityService } from '../src/security/security.service';

describe('SecurityService', () => {
  const service = new SecurityService();

  it('reports HTTPS and bounded request settings as passing', async () => {
    const report = await service.inspect({
      method: 'GET',
      url: 'https://example.com/health',
      headers: {},
      timeoutMs: 5000,
      responseSizeLimitBytes: 1048576,
      allowPrivateTargets: false,
    });
    expect(report.findings.some((finding) => finding.code === 'transport-encrypted')).toBe(true);
    expect(report.findings.some((finding) => finding.code === 'timeout-bounded')).toBe(true);
  });

  it('blocks credentials embedded in URLs', async () => {
    const report = await service.inspect({
      method: 'GET',
      url: 'https://user:password@example.com',
      headers: {},
      timeoutMs: 5000,
      responseSizeLimitBytes: 1048576,
      allowPrivateTargets: false,
    });
    expect(report.passed).toBe(false);
    expect(report.findings).toContainEqual(expect.objectContaining({
      code: 'url-credentials',
      severity: 'blocked',
    }));
  });

  it('always blocks cloud metadata targets', async () => {
    const report = await service.inspect({
      method: 'GET',
      url: 'http://169.254.169.254/latest/meta-data/',
      headers: {},
      timeoutMs: 5000,
      responseSizeLimitBytes: 1048576,
      allowPrivateTargets: true,
    });
    expect(report.passed).toBe(false);
    expect(report.findings).toContainEqual(expect.objectContaining({
      code: 'cloud-metadata',
      severity: 'blocked',
    }));
  });

  it('blocks private targets when private access is disabled', async () => {
    const report = await service.inspect({
      method: 'GET',
      url: 'http://127.0.0.1:4010/ok',
      headers: {},
      timeoutMs: 5000,
      responseSizeLimitBytes: 1048576,
      allowPrivateTargets: false,
    });
    expect(report.passed).toBe(false);
    expect(report.findings).toContainEqual(expect.objectContaining({
      code: 'private-address',
      severity: 'blocked',
    }));
  });

  it('reports sensitive headers without exposing values', async () => {
    const report = await service.inspect({
      method: 'GET',
      url: 'https://example.com',
      headers: { Authorization: 'Bearer super-secret-value', 'X-API-Key': 'another-secret' },
      timeoutMs: 5000,
      responseSizeLimitBytes: 1048576,
      allowPrivateTargets: false,
    });
    const finding = report.findings.find((item) => item.code === 'sensitive-header');
    expect(finding).toBeDefined();
    expect(JSON.stringify(report)).not.toContain('super-secret-value');
    expect(JSON.stringify(report)).not.toContain('another-secret');
  });

  it('adds redirect security details', () => {
    const initial = {
      passed: true,
      score: 100,
      findings: [],
    };
    const report = service.addRedirectFinding(initial, 'https://example.com/final');
    expect(report.findings).toContainEqual(expect.objectContaining({
      code: 'redirect-https',
      severity: 'pass',
    }));
  });
});
