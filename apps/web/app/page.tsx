'use client';

import { useEffect, useState } from 'react';
import {
  endpointService,
  type AssertionInput,
  type BulkRunBatch,
  type EndpointInput,
  type EndpointRecord,
  type ExecutionResult,
  type HttpMethod,
  type RunHistoryPage,
  type SecurityReport,
} from '../lib/endpoints';

const emptyForm: EndpointInput = {
  name: '',
  method: 'GET',
  url: '',
  headers: {},
  timeout_ms: 10000,
  response_size_limit_bytes: 1048576,
};

type Tab = 'request' | 'assertions' | 'history' | 'security';

function StatusBadge({ status, code }: { status: ExecutionResult['statusLabel']; code: number | null }) {
  const tone =
    code !== null && code >= 200 && code < 300
      ? 'status-success'
      : code !== null && code >= 300 && code < 500
        ? 'status-warning'
        : 'status-error';
  return (
    <span className={`status-badge ${tone}`}>
      <span className="status-dot" />
      {status}{code !== null ? ` ${code}` : ''}
    </span>
  );
}

export default function HomePage() {
  const [endpoints, setEndpoints] = useState<EndpointRecord[]>([]);
  const [form, setForm] = useState<EndpointInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [headersText, setHeadersText] = useState('{}');
  const [bodyText, setBodyText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<ExecutionResult | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('request');
  const [assertions, setAssertions] = useState<AssertionInput>({});
  const [assertionJsonSchema, setAssertionJsonSchema] = useState('');
  const [assertionFieldExpected, setAssertionFieldExpected] = useState('');
  const [history, setHistory] = useState<RunHistoryPage | null>(null);
  const [historyStatus, setHistoryStatus] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');
  const [bulkRun, setBulkRun] = useState<BulkRunBatch | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [securityReport, setSecurityReport] = useState<SecurityReport | null>(null);

  useEffect(() => {
    let active = true;
    endpointService.list()
      .then((items) => {
        if (active) {
          setEndpoints(items);
          setLoading(false);
        }
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'Could not load endpoints');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  async function loadEndpoints(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      setEndpoints(await endpointService.list());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load endpoints');
    } finally {
      setLoading(false);
    }
  }

  function resetForm(): void {
    setEditingId(null);
    setForm(emptyForm);
    setHeadersText('{}');
    setBodyText('');
    setActiveTab('request');
    setRunResult(null);
    setSecurityReport(null);
  }

  function editEndpoint(endpoint: EndpointRecord): void {
    setEditingId(endpoint.id);
    setForm({
      name: endpoint.name,
      method: endpoint.method,
      url: endpoint.url,
      headers: endpoint.headers,
      body: endpoint.body ?? undefined,
      timeout_ms: endpoint.timeout_ms,
      response_size_limit_bytes: endpoint.response_size_limit_bytes,
    });
    setHeadersText(JSON.stringify(endpoint.headers, null, 2));
    setBodyText(endpoint.body ? JSON.stringify(endpoint.body, null, 2) : '');
    setActiveTab('request');
    setRunResult(null);
    setSecurityReport(null);
    void endpointService.getAssertions(endpoint.id).then((saved) => {
      setAssertions(saved ?? {});
      setAssertionJsonSchema(saved?.json_schema ? JSON.stringify(saved.json_schema, null, 2) : '');
      setAssertionFieldExpected(saved?.response_field_expected !== undefined
        ? JSON.stringify(saved.response_field_expected)
        : '');
    }).catch((caught) => {
      setError(caught instanceof Error ? caught.message : 'Could not load assertions');
    });
  }

  async function submitEndpoint(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    let headers: Record<string, string>;
    let body: Record<string, unknown> | undefined;
    try {
      const parsedHeaders: unknown = JSON.parse(headersText);
      if (typeof parsedHeaders !== 'object' || parsedHeaders === null || Array.isArray(parsedHeaders)) {
        throw new Error('Headers must be a JSON object');
      }
      headers = parsedHeaders as Record<string, string>;
      if (Object.values(headers).some((value) => typeof value !== 'string')) {
        throw new Error('Header values must be strings');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Invalid headers JSON');
      return;
    }
    if (bodyText.trim()) {
      try {
        const parsedBody: unknown = JSON.parse(bodyText);
        if (typeof parsedBody !== 'object' || parsedBody === null || Array.isArray(parsedBody)) {
          throw new Error('Body must be a JSON object');
        }
        body = parsedBody as Record<string, unknown>;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Invalid body JSON');
        return;
      }
    }
    try {
      if (editingId) {
        await endpointService.update(editingId, { ...form, headers, body });
      } else {
        await endpointService.create({ ...form, headers, body });
      }
      resetForm();
      await loadEndpoints();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save endpoint');
    }
  }

  async function deleteEndpoint(id: string): Promise<void> {
    setError(null);
    try {
      await endpointService.remove(id);
      if (editingId === id) resetForm();
      await loadEndpoints();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete endpoint');
    }
  }

  async function runEndpoint(id: string): Promise<void> {
    setRunningId(id);
    setError(null);
    setRunResult(null);
    try {
      setRunResult(await endpointService.run(id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not run endpoint');
    } finally {
      setRunningId(null);
    }
  }

  async function saveAssertions(): Promise<void> {
    if (!editingId) {
      setError('Select an endpoint before configuring assertions');
      return;
    }
    setError(null);
    try {
      let jsonSchema: Record<string, unknown> | undefined;
      let fieldExpected: unknown;
      if (assertionJsonSchema.trim()) {
        const parsed: unknown = JSON.parse(assertionJsonSchema);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          throw new Error('JSON schema must be a JSON object');
        }
        jsonSchema = parsed as Record<string, unknown>;
      }
      if (assertionFieldExpected.trim()) fieldExpected = JSON.parse(assertionFieldExpected);
      await endpointService.saveAssertions(editingId, {
        ...assertions,
        json_schema: jsonSchema,
        response_field_expected: fieldExpected,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save assertions');
    }
  }

  async function loadHistory(page = 1): Promise<void> {
    if (!editingId) return;
    setError(null);
    try {
      setHistory(await endpointService.history(
        editingId,
        page,
        10,
        historyStatus || undefined,
        historyFrom ? `${historyFrom}T00:00:00.000Z` : undefined,
        historyTo ? `${historyTo}T23:59:59.999Z` : undefined,
      ));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load history');
    }
  }

  async function loadSecurityCheck(): Promise<void> {
    if (!editingId) return;
    setError(null);
    try {
      const result = await endpointService.securityCheck(editingId);
      setSecurityReport(result.report);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not run security check');
    }
  }

  async function runEveryEndpoint(): Promise<void> {
    setBulkRunning(true);
    setError(null);
    try {
      const started = await endpointService.startBulkRun();
      setBulkRun(started);
      let current = started;
      while (current.status !== 'completed') {
        await new Promise((resolve) => setTimeout(resolve, 300));
        current = await endpointService.getBulkRun(started.id);
        setBulkRun(current);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not start bulk run');
    } finally {
      setBulkRunning(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <button className="brand" type="button" onClick={resetForm} aria-label="Pingwise home">
          <span className="brand-mark">P</span>
          <span>Pingwise</span>
        </button>
        <nav className="primary-nav" aria-label="Main navigation">
          <button className="nav-item active" type="button">
            <span className="nav-icon">↗</span>
            <span>Endpoints</span>
            <span className="nav-count">{endpoints.length}</span>
          </button>
          <button className="nav-item" type="button" disabled>
            <span className="nav-icon">◫</span>
            <span>Environments</span>
          </button>
        </nav>
        <div className="sidebar-footer">
          <button className="theme-button" type="button" onClick={() => setDarkMode((value) => !value)}>
            <span>{darkMode ? '☀' : '◐'}</span>
            {darkMode ? 'Light theme' : 'Dark theme'}
          </button>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Workspace</p>
            <h1>Endpoints</h1>
          </div>
          <div className="topbar-actions">
            <button className="button-secondary" type="button" disabled={bulkRunning || loading || endpoints.length === 0} onClick={() => void runEveryEndpoint()}>
              <span aria-hidden="true">▶</span>
              {bulkRunning ? 'Running all' : 'Run all'}
            </button>
            <button className="button-primary" type="button" onClick={resetForm}>
              <span aria-hidden="true">＋</span>
              New endpoint
            </button>
          </div>
        </header>

        {error && <div className="alert-error" role="alert">{error}</div>}

        {bulkRun && (
          <section className="bulk-panel" aria-live="polite">
            <div className="bulk-heading">
              <div>
                <span className="section-kicker">Bulk run</span>
                <strong>{bulkRun.completed} of {bulkRun.total} complete</strong>
              </div>
              <div className="bulk-totals">
                <span className="pass-text">{bulkRun.passed} passed</span>
                <span className="fail-text">{bulkRun.failed} failed</span>
                <span>{bulkRun.progress}%</span>
              </div>
            </div>
            <div className="progress-track"><div className="progress-fill" style={{ width: `${bulkRun.progress}%` }} /></div>
          </section>
        )}

        <div className="content-grid">
          <div className="endpoint-column">
            {loading ? (
              <div className="loading-grid">
                {[1, 2, 3].map((item) => <div className="skeleton-card" key={item} />)}
              </div>
            ) : endpoints.length === 0 ? (
              <section className="empty-state">
                <span className="empty-icon">↗</span>
                <h2>No endpoints yet</h2>
                <p>Create your first endpoint to start testing API responses.</p>
                <button className="button-primary" type="button" onClick={resetForm}>Create endpoint</button>
              </section>
            ) : (
              <div className="endpoint-grid">
                {endpoints.map((endpoint) => (
                  <article className={`endpoint-card ${editingId === endpoint.id ? 'selected' : ''}`} key={endpoint.id}>
                    <button className="endpoint-main" type="button" onClick={() => editEndpoint(endpoint)}>
                      <span className={`method method-${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>
                      <span className="endpoint-copy">
                        <strong>{endpoint.name}</strong>
                        <span>{endpoint.url}</span>
                      </span>
                    </button>
                    <div className="endpoint-actions">
                      <button type="button" disabled={runningId === endpoint.id} onClick={() => void runEndpoint(endpoint.id)}>
                        {runningId === endpoint.id ? 'Running...' : 'Run'}
                      </button>
                      <button type="button" onClick={() => editEndpoint(endpoint)}>Edit</button>
                      <button className="danger-action" type="button" onClick={() => void deleteEndpoint(endpoint.id)}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {runResult && (
              <section className="run-result" aria-live="polite">
                <div className="result-heading">
                  <StatusBadge status={runResult.statusLabel} code={runResult.statusCode} />
                  <strong>{runResult.responseTimeMs} ms</strong>
                </div>
                {runResult.error && <p className="result-error">{runResult.error}</p>}
                {runResult.assertionResults?.length > 0 && (
                  <div className="assertion-list">
                    {runResult.assertionResults.map((result) => (
                      <div className={`assertion-row ${result.passed ? 'assertion-pass' : 'assertion-fail'}`} key={result.name}>
                        <strong>{result.passed ? 'PASS' : 'FAIL'} · {result.name}</strong>
                        <span>{result.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
                {runResult.securityReport && (
                  <div className="run-security-summary">
                    <strong>Security score</strong>
                    <span>{runResult.securityReport.score}/100</span>
                    <span>{runResult.securityReport.passed ? 'No blocked checks' : 'Blocked checks found'}</span>
                  </div>
                )}
                <pre className="response-body">{runResult.formattedBody || '(empty response body)'}</pre>
              </section>
            )}
          </div>

          <aside className="editor-panel">
            <div className="editor-heading">
              <div>
                <span className="section-kicker">{editingId ? 'Selected endpoint' : 'Create endpoint'}</span>
                <h2>{editingId ? form.name || 'Untitled endpoint' : 'New endpoint'}</h2>
              </div>
              {editingId && <button className="icon-button" type="button" onClick={resetForm} aria-label="Close editor">×</button>}
            </div>

            {editingId && (
              <div className="tabs" role="tablist">
                {(['request', 'assertions', 'history', 'security'] as Tab[]).map((tab) => (
                  <button
                    key={tab}
                    className={activeTab === tab ? 'tab-active' : ''}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab}
                    onClick={() => {
                      setActiveTab(tab);
                      if (tab === 'history') void loadHistory();
                      if (tab === 'security') void loadSecurityCheck();
                    }}
                  >
                    {tab[0].toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'request' && (
              <form className="editor-form" onSubmit={(event) => void submitEndpoint(event)}>
                <label>
                  <span>Name</span>
                  <input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Production health check" />
                </label>
                <div className="method-url-row">
                  <label>
                    <span>Method</span>
                    <select value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value as HttpMethod })}>
                      <option>GET</option><option>POST</option><option>PUT</option><option>DELETE</option>
                    </select>
                  </label>
                  <label>
                    <span>URL</span>
                    <input required type="url" maxLength={2048} value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="https://api.example.com/health" />
                  </label>
                </div>
                <label>
                  <span>Headers <em>JSON</em></span>
                  <textarea className="code-input" value={headersText} onChange={(event) => setHeadersText(event.target.value)} />
                </label>
                <label>
                  <span>Body <em>optional JSON</em></span>
                  <textarea className="code-input" value={bodyText} onChange={(event) => setBodyText(event.target.value)} />
                </label>
                <div className="limits-row">
                  <label><span>Timeout</span><div className="input-suffix"><input required min={1} type="number" value={form.timeout_ms} onChange={(event) => setForm({ ...form, timeout_ms: Number(event.target.value) })} /><b>ms</b></div></label>
                  <label><span>Size limit</span><div className="input-suffix"><input required min={1} type="number" value={form.response_size_limit_bytes} onChange={(event) => setForm({ ...form, response_size_limit_bytes: Number(event.target.value) })} /><b>bytes</b></div></label>
                </div>
                <button className="button-primary save-button" type="submit">{editingId ? 'Save changes' : 'Create endpoint'}</button>
              </form>
            )}

            {activeTab === 'assertions' && editingId && (
              <div className="editor-form">
                <label><span>Expected status</span><input min={100} max={599} type="number" value={assertions.expected_status ?? ''} onChange={(event) => setAssertions({ ...assertions, expected_status: event.target.value ? Number(event.target.value) : undefined })} /></label>
                <label><span>Response field <em>JSONPath</em></span><input placeholder="$.token" value={assertions.response_field_jsonpath ?? ''} onChange={(event) => setAssertions({ ...assertions, response_field_jsonpath: event.target.value || undefined })} /></label>
                <label><span>Expected field value <em>JSON</em></span><textarea className="code-input" value={assertionFieldExpected} onChange={(event) => setAssertionFieldExpected(event.target.value)} /></label>
                <label><span>Response-time budget</span><div className="input-suffix"><input min={1} type="number" value={assertions.response_time_budget_ms ?? ''} onChange={(event) => setAssertions({ ...assertions, response_time_budget_ms: event.target.value ? Number(event.target.value) : undefined })} /><b>ms</b></div></label>
                <label><span>JSON schema</span><textarea className="code-input tall" value={assertionJsonSchema} onChange={(event) => setAssertionJsonSchema(event.target.value)} /></label>
                <button className="button-primary save-button" type="button" onClick={() => void saveAssertions()}>Save assertions</button>
              </div>
            )}

            {activeTab === 'history' && editingId && (
              <div className="history-panel">
                <div className="history-filters">
                  <label><span>Status</span><select value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)}><option value="">All results</option><option value="pass">Pass</option><option value="fail">Fail</option><option value="2xx">2xx</option><option value="3xx">3xx</option><option value="4xx">4xx</option><option value="5xx">5xx</option><option value="failed">Failed</option></select></label>
                  <label><span>From</span><input type="date" value={historyFrom} onChange={(event) => setHistoryFrom(event.target.value)} /></label>
                  <label><span>To</span><input type="date" value={historyTo} onChange={(event) => setHistoryTo(event.target.value)} /></label>
                  <button className="button-secondary" type="button" onClick={() => void loadHistory(1)}>Apply</button>
                </div>
                {history && (
                  <>
                    {history.items.length === 0 ? <div className="history-empty">No runs match these filters.</div> : (
                      <div className="history-list">
                        {history.items.map((run) => (
                          <article className="history-row" key={run.id}>
                            <span className={run.passed ? 'history-pass' : 'history-fail'}>{run.passed ? 'PASS' : 'FAIL'}{run.status_code !== null ? ` ${run.status_code}` : ''}</span>
                            <div><strong>{run.response_time_ms ?? 0} ms</strong><span>{new Date(run.created_at).toLocaleString()} · {run.trigger_type}</span></div>
                            {run.response_body && <details><summary>View body</summary><pre>{run.response_body}</pre></details>}
                          </article>
                        ))}
                      </div>
                    )}

                    <div className="pagination">
                      <button type="button" disabled={history.page <= 1} onClick={() => void loadHistory(history.page - 1)}>Previous</button>
                      <span>Page {history.page} of {Math.max(history.totalPages, 1)}</span>
                      <button type="button" disabled={history.page >= history.totalPages} onClick={() => void loadHistory(history.page + 1)}>Next</button>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'security' && editingId && (
              <div className="security-panel">
                <div className="security-heading">
                  <div>
                    <span className="section-kicker">Security review</span>
                    <strong>{securityReport ? `${securityReport.score}/100` : 'Not checked'}</strong>
                  </div>
                  <button className="button-secondary" type="button" onClick={() => void loadSecurityCheck()}>
                    Run check
                  </button>
                </div>
                {securityReport ? (
                  <div className="security-findings">
                    {securityReport.findings.map((finding) => (
                      <article className={`security-finding security-${finding.severity}`} key={finding.code}>
                        <strong>{finding.severity === 'pass' ? 'PASS' : finding.severity === 'blocked' ? 'BLOCKED' : finding.severity === 'warning' ? 'WARNING' : 'INFO'} · {finding.title}</strong>
                        <span>{finding.detail}</span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="history-empty">Run a security check to review this endpoint.</div>
                )}
              </div>
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}
