import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Injectable } from '@nestjs/common';
import type {
  SecurityFinding,
  SecurityReport,
} from '../execution/execution.types';
import type { SecurityCheckRequest } from './security.types';

@Injectable()
export class SecurityService {
  async inspect(input: SecurityCheckRequest): Promise<SecurityReport> {
    const findings: SecurityFinding[] = [];
    let url: URL;

    try {
      url = new URL(input.url);
    } catch {
      findings.push({
        code: 'invalid-url',
        severity: 'blocked',
        title: 'Invalid target URL',
        detail: 'The endpoint URL could not be parsed.',
      });
      return this.finish(findings);
    }

    if (url.protocol === 'https:') {
      findings.push({
        code: 'transport-encrypted',
        severity: 'pass',
        title: 'Encrypted transport',
        detail: 'The target uses HTTPS.',
      });
    } else if (url.protocol === 'http:') {
      findings.push({
        code: 'transport-cleartext',
        severity: 'warning',
        title: 'Cleartext transport',
        detail: 'The target uses HTTP; credentials and response data may be exposed.',
      });
    } else {
      findings.push({
        code: 'unsupported-scheme',
        severity: 'blocked',
        title: 'Unsupported protocol',
        detail: 'Only HTTP and HTTPS targets are allowed.',
      });
    }

    if (url.username || url.password) {
      findings.push({
        code: 'url-credentials',
        severity: 'blocked',
        title: 'Credentials in URL',
        detail: 'Remove usernames or passwords from the URL and use headers or environment variables.',
      });
    }

    const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
    if (this.isMetadataHostname(hostname)) {
      findings.push({
        code: 'cloud-metadata',
        severity: 'blocked',
        title: 'Cloud metadata target',
        detail: 'Cloud metadata endpoints are always blocked.',
      });
    }

    if (isIP(hostname)) {
      if (this.isBlockedAddress(hostname)) {
        findings.push({
          code: 'private-address',
          severity: input.allowPrivateTargets ? 'warning' : 'blocked',
          title: input.allowPrivateTargets ? 'Private target allowed' : 'Private target blocked',
          detail: input.allowPrivateTargets
            ? 'Private-network targets are explicitly enabled.'
            : 'Private and link-local addresses are blocked unless private targets are enabled.',
        });
      }
    } else {
      try {
        const addresses = await lookup(hostname, { all: true });
        if (addresses.some((address) => this.isBlockedAddress(address.address))) {
          findings.push({
            code: 'resolved-private-address',
            severity: input.allowPrivateTargets ? 'warning' : 'blocked',
            title: input.allowPrivateTargets ? 'Resolved private address' : 'Resolved private address blocked',
            detail: input.allowPrivateTargets
              ? 'The hostname resolves to a private address; private targets are enabled.'
              : 'The hostname resolves to a private address and will be blocked.',
          });
        } else {
          findings.push({
            code: 'public-host',
            severity: 'pass',
            title: 'Public address',
            detail: 'The target resolved without a blocked private address.',
          });
        }
      } catch {
        findings.push({
          code: 'dns-resolution',
          severity: 'warning',
          title: 'Host could not be resolved',
          detail: 'DNS resolution failed before the request could be made.',
        });
      }
    }

    const sensitiveHeaderNames = ['authorization', 'proxy-authorization', 'cookie', 'x-api-key'];
    const foundSensitiveHeaders = Object.keys(input.headers).filter((name) =>
      sensitiveHeaderNames.includes(name.toLowerCase()),
    );
    if (foundSensitiveHeaders.length > 0) {
      findings.push({
        code: 'sensitive-header',
        severity: 'info',
        title: 'Sensitive header configured',
        detail: 'Sensitive header names are configured. Header values are never displayed or exported.',
      });
    }

    if (input.responseSizeLimitBytes > 10 * 1024 * 1024) {
      findings.push({
        code: 'large-response-limit',
        severity: 'warning',
        title: 'Large response limit',
        detail: 'Responses above 10 MB may increase memory use.',
      });
    } else {
      findings.push({
        code: 'response-limit',
        severity: 'pass',
        title: 'Response size bounded',
        detail: 'The response size limit protects local resources.',
      });
    }

    if (input.timeoutMs <= 0) {
      findings.push({
        code: 'invalid-timeout',
        severity: 'blocked',
        title: 'Invalid timeout',
        detail: 'A positive timeout is required.',
      });
    } else if (input.timeoutMs > 30000) {
      findings.push({
        code: 'long-timeout',
        severity: 'warning',
        title: 'Long timeout',
        detail: 'A timeout above 30 seconds may keep runs active for a long time.',
      });
    } else {
      findings.push({
        code: 'timeout-bounded',
        severity: 'pass',
        title: 'Timeout configured',
        detail: 'The request has a bounded timeout.',
      });
    }

    return this.finish(findings);
  }

  addRedirectFinding(report: SecurityReport, redirectUrl: string | null): SecurityReport {
    if (!redirectUrl) return report;
    let protocol = '';
    try {
      protocol = new URL(redirectUrl).protocol;
    } catch {
      protocol = '';
    }
    const finding: SecurityFinding = protocol === 'https:'
      ? {
          code: 'redirect-https',
          severity: 'pass',
          title: 'Redirect uses HTTPS',
          detail: 'The observed redirect target uses HTTPS.',
        }
      : {
          code: 'redirect-untrusted',
          severity: 'warning',
          title: 'Redirect target observed',
          detail: 'Review the redirect destination; blocked private and metadata targets are rejected.',
        };
    return this.finish([...report.findings, finding]);
  }

  private finish(findings: SecurityFinding[]): SecurityReport {
    const blocked = findings.some((finding) => finding.severity === 'blocked');
    const warnings = findings.filter((finding) =>
      finding.severity === 'warning' || finding.severity === 'info',
    ).length;
    const passes = findings.filter((finding) => finding.severity === 'pass').length;
    const score = Math.max(0, Math.min(100, 100 - (blocked ? 60 : 0) - warnings * 8 - (findings.length - passes - warnings) * 3));
    return {
      passed: !blocked,
      score,
      findings,
    };
  }

  private isMetadataHostname(hostname: string): boolean {
    return (
      hostname === '169.254.169.254' ||
      hostname === 'metadata.google.internal' ||
      hostname === 'metadata.azure.internal' ||
      hostname === '100.100.100.200'
    );
  }

  private isBlockedAddress(address: string): boolean {
    const version = isIP(address);
    if (version === 4) {
      const [a, b] = address.split('.').map((part) => Number(part));
      return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254)
        || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
        || (a === 100 && b >= 64 && b <= 127) || a >= 224;
    }
    if (version === 6) {
      const normalized = address.toLowerCase();
      return normalized === '::' || normalized === '::1'
        || normalized.startsWith('fc') || normalized.startsWith('fd')
        || normalized.startsWith('fe8') || normalized.startsWith('fe9')
        || normalized.startsWith('fea') || normalized.startsWith('feb');
    }
    return true;
  }
}
