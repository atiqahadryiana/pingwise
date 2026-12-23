'use client';

import { useEffect, useState } from 'react';
import {
  endpointService,
  type EndpointInput,
  type EndpointRecord,
  type ExecutionResult,
  type HttpMethod,
  type AssertionInput,
  type RunHistoryPage,
  type BulkRunBatch,
} from '../lib/endpoints';

const emptyForm: EndpointInput = {
  name: '',
  method: 'GET',
  url: '',
  headers: {},
  timeout_ms: 10000,
  response_size_limit_bytes: 1048576,
};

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
  const [activeTab, setActiveTab] = useState<'request' | 'assertions' | 'history'>('request');
  const [assertions, setAssertions] = useState<AssertionInput>({});
  const [assertionJsonSchema, setAssertionJsonSchema] = useState('');
  const [assertionFieldExpected, setAssertionFieldExpected] = useState('');
  const [history, setHistory] = useState<RunHistoryPage | null>(null);
  const [bulkRun, setBulkRun] = useState<BulkRunBatch | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [historyStatus, setHistoryStatus] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');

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

  useEffect(() => {
    let active = true;
    endpointService
      .list()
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

  function resetForm(): void {
    setEditingId(null);
    setForm(emptyForm);
    setHeadersText('{}');
    setBodyText('');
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
      if (assertionFieldExpected.trim()) {
        fieldExpected = JSON.parse(assertionFieldExpected);
      }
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

    const input: EndpointInput = { ...form, headers, body };
    try {
      if (editingId) {
        await endpointService.update(editingId, input);
      } else {
        await endpointService.create(input);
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
      if (editingId === id) {
        resetForm();
      }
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
    <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto grid min-h-screen max-w-7xl grid-cols-1 md:grid-cols-[220px_1fr]">
        <aside className="border-b border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 md:border-b-0 md:border-r">
          <h1 className="text-xl font-bold">Pingwise</h1>
          <nav className="mt-6 flex gap-2 md:grid" aria-label="Main navigation">
            <button className="rounded-lg bg-slate-900 px-3 py-2 text-left text-sm text-white dark:bg-slate-100 dark:text-slate-900" type="button">
              Endpoints
            </button>
            <button className="rounded-lg px-3 py-2 text-left text-sm text-slate-500" type="button" disabled>
              Environments
            </button>
          </nav>
        </aside>

        <section className="p-5 md:p-8">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Endpoints</h2>
            <div className="flex gap-2">
              <button className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-700 disabled:opacity-40" type="button" disabled={bulkRunning || loading || endpoints.length === 0} onClick={() => void runEveryEndpoint()}>
                {bulkRunning ? 'Running all...' : 'Run All'}
              </button>
              <button className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white" type="button" onClick={resetForm}>
                New endpoint
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
              {error}
            </div>
          )}
          {bulkRun && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900" aria-live="polite">
              <div className="flex items-center justify-between text-sm">
                <strong>Bulk run</strong>
                <span>{bulkRun.completed}/{bulkRun.total} complete • {bulkRun.passed} passed • {bulkRun.failed} failed</span>
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${bulkRun.progress}%` }} />
              </div>
              <div className="mt-2 text-right text-xs font-semibold">{bulkRun.progress}%</div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {bulkRun.items.map((item) => (
                  <div className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs" key={item.endpointId}>
                    <span>{item.name}</span>
                    <span className={
                      item.status === 'passed' ? 'text-green-700'
                        : item.status === 'failed' ? 'text-red-700'
                          : 'text-slate-500'
                    }>
                      {item.status === 'pending' ? 'Pending' : item.status === 'running' ? 'Running' : item.status === 'passed' ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div>
              {loading && <p className="text-sm text-slate-500">Loading endpoints...</p>}
              {!loading && endpoints.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
                  No endpoints yet. Create one to get started.
                </div>
              )}
              <div className="grid gap-3">
                {endpoints.map((endpoint) => (
                  <article className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900" key={endpoint.id}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {endpoint.method}
                          </span>
                          <h3 className="font-semibold">{endpoint.name}</h3>
                        </div>
                        <p className="mt-2 truncate text-sm text-slate-500">{endpoint.url}</p>
                      </div>
                      <div className="flex gap-2">
                        <button className="rounded border border-emerald-300 px-3 py-1 text-xs text-emerald-700" type="button" disabled={runningId === endpoint.id} onClick={() => void runEndpoint(endpoint.id)}>
                          {runningId === endpoint.id ? 'Running...' : 'Run Test'}
                        </button>
                        <button className="rounded border border-slate-300 px-3 py-1 text-xs" type="button" onClick={() => editEndpoint(endpoint)}>Edit</button>
                        <button className="rounded border border-red-300 px-3 py-1 text-xs text-red-700" type="button" onClick={() => void deleteEndpoint(endpoint.id)}>Delete</button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {runResult && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900" aria-live="polite">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`rounded px-2 py-1 text-xs font-bold ${
                      runResult.statusCode !== null && runResult.statusCode >= 200 && runResult.statusCode < 300
                        ? 'bg-green-100 text-green-800'
                        : runResult.statusCode !== null && runResult.statusCode >= 300 && runResult.statusCode < 500
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-red-100 text-red-800'
                    }`}>
                      {runResult.statusLabel}
                      {runResult.statusCode !== null ? ` ${runResult.statusCode}` : ''}
                    </span>
                    <span className="text-sm text-slate-600 dark:text-slate-300">{runResult.responseTimeMs} ms</span>
                    {runResult.error && <span className="text-sm text-red-700">{runResult.error}</span>}
                  </div>
                  {runResult.redirectUrl && (
                    <p className="mt-3 text-sm text-slate-500">Redirect: {runResult.redirectUrl}</p>
                  )}
                  {runResult.assertionResults?.length > 0 && (
                    <div className="mt-3 grid gap-2">
                      {runResult.assertionResults.map((result) => (
                        <div className={`rounded-lg border px-3 py-2 text-sm ${result.passed ? 'border-green-300 bg-green-50 text-green-800' : 'border-red-300 bg-red-50 text-red-800'}`} key={result.name}>
                          <strong>{result.passed ? 'PASS' : 'FAIL'} — {result.name}</strong>
                          <div>{result.reason}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">
                    {runResult.formattedBody || '(empty response body)'}
                  </pre>
                </div>
              )}
            </div>

            <form className="h-fit rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900" onSubmit={(event) => void submitEndpoint(event)}>
              <h3 className="font-semibold">{editingId ? 'Edit endpoint' : 'Add endpoint'}</h3>
              {editingId && (
                <div className="mt-3 flex gap-2 border-b border-slate-200 pb-3">
                  <button type="button" className={`rounded px-3 py-1 text-xs ${activeTab === 'request' ? 'bg-slate-900 text-white' : 'border border-slate-300'}`} onClick={() => setActiveTab('request')}>Request</button>
                  <button type="button" className={`rounded px-3 py-1 text-xs ${activeTab === 'assertions' ? 'bg-slate-900 text-white' : 'border border-slate-300'}`} onClick={() => setActiveTab('assertions')}>Assertions</button>
                  <button type="button" className={`rounded px-3 py-1 text-xs ${activeTab === 'history' ? 'bg-slate-900 text-white' : 'border border-slate-300'}`} onClick={() => { setActiveTab('history'); void loadHistory(); }}>History</button>
                </div>
              )}
              {activeTab === 'request' && (
              <>
              <label className="mt-4 block text-sm">
                Name
                <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </label>
              <div className="mt-4 grid grid-cols-[110px_1fr] gap-3">
                <label className="text-sm">
                  Method
                  <select className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value as HttpMethod })}>
                    <option>GET</option>
                    <option>POST</option>
                    <option>PUT</option>
                    <option>DELETE</option>
                  </select>
                </label>
                <label className="text-sm">
                  URL
                  <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" required type="url" maxLength={2048} value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} />
                </label>
              </div>
              <label className="mt-4 block text-sm">
                Headers JSON
                <textarea className="mt-1 min-h-24 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" value={headersText} onChange={(event) => setHeadersText(event.target.value)} />
              </label>
              <label className="mt-4 block text-sm">
                Optional body JSON
                <textarea className="mt-1 min-h-24 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" value={bodyText} onChange={(event) => setBodyText(event.target.value)} />
              </label>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="text-sm">
                  Timeout (ms)
                  <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" required min={1} type="number" value={form.timeout_ms} onChange={(event) => setForm({ ...form, timeout_ms: Number(event.target.value) })} />
                </label>
                <label className="text-sm">
                  Size limit (bytes)
                  <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" required min={1} type="number" value={form.response_size_limit_bytes} onChange={(event) => setForm({ ...form, response_size_limit_bytes: Number(event.target.value) })} />
                </label>
              </div>
              <button className="mt-5 w-full rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white" type="submit">
                {editingId ? 'Save changes' : 'Create endpoint'}
              </button>
              </>
              )}
              {activeTab === 'assertions' && (
                <div className="mt-4 grid gap-4">
                  <label className="text-sm">Expected status
                    <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" min={100} max={599} type="number" value={assertions.expected_status ?? ''} onChange={(event) => setAssertions({ ...assertions, expected_status: event.target.value ? Number(event.target.value) : undefined })} />
                  </label>
                  <label className="text-sm">Response field JSONPath
                    <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="$.token" value={assertions.response_field_jsonpath ?? ''} onChange={(event) => setAssertions({ ...assertions, response_field_jsonpath: event.target.value || undefined })} />
                  </label>
                  <label className="text-sm">Expected field value (JSON)
                    <textarea className="mt-1 min-h-16 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" value={assertionFieldExpected} onChange={(event) => setAssertionFieldExpected(event.target.value)} />
                  </label>
                  <label className="text-sm">Response-time budget (ms)
                    <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" min={1} type="number" value={assertions.response_time_budget_ms ?? ''} onChange={(event) => setAssertions({ ...assertions, response_time_budget_ms: event.target.value ? Number(event.target.value) : undefined })} />
                  </label>
                  <label className="text-sm">JSON schema
                    <textarea className="mt-1 min-h-28 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" value={assertionJsonSchema} onChange={(event) => setAssertionJsonSchema(event.target.value)} />
                  </label>
                  <button className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white" type="button" onClick={() => void saveAssertions()}>Save assertions</button>
                </div>
              )}
              {activeTab === 'history' && (
                <div className="mt-4">
                  <div className="grid gap-3">
                    <label className="text-sm">Status
                      <select className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)}>
                        <option value="">All results</option>
                        <option value="pass">Pass</option>
                        <option value="fail">Fail</option>
                        <option value="2xx">2xx</option>
                        <option value="3xx">3xx</option>
                        <option value="4xx">4xx</option>
                        <option value="5xx">5xx</option>
                        <option value="failed">Failed</option>
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="text-sm">From
                        <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" type="date" value={historyFrom} onChange={(event) => setHistoryFrom(event.target.value)} />
                      </label>
                      <label className="text-sm">To
                        <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" type="date" value={historyTo} onChange={(event) => setHistoryTo(event.target.value)} />
                      </label>
                    </div>
                    <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => void loadHistory(1)}>Apply filters</button>
                  </div>
                  {history && (
                    <div className="mt-4 grid gap-3">
                      {history.items.length === 0 && (
                        <p className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">No runs match these filters.</p>
                      )}
                      {history.items.map((run) => (
                        <article className="rounded-lg border border-slate-200 p-3" key={run.id}>
                          <div className="flex items-center justify-between gap-2">
                            <strong className={run.passed ? 'text-green-700' : 'text-red-700'}>
                              {run.passed ? 'PASS' : 'FAIL'}{run.status_code !== null ? ` ${run.status_code}` : ' Failed'}
                            </strong>
                            <span className="text-xs text-slate-500">{run.response_time_ms ?? 0} ms</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">{new Date(run.created_at).toLocaleString()} • {run.trigger_type}</p>
                          {run.error_message && <p className="mt-2 text-xs text-red-700">{run.error_message}</p>}
                          {run.response_body && (
                            <details className="mt-2">
                              <summary className="cursor-pointer text-xs">Response body</summary>
                              <pre className="mt-2 max-h-40 overflow-auto rounded bg-slate-950 p-3 text-xs text-slate-100">{run.response_body}</pre>
                            </details>
                          )}
                        </article>
                      ))}
                      <div className="flex items-center justify-between text-sm">
                        <button className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40" type="button" disabled={history.page <= 1} onClick={() => void loadHistory(history.page - 1)}>Previous</button>
                        <span>Page {history.page} of {Math.max(history.totalPages, 1)}</span>
                        <button className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40" type="button" disabled={history.page >= history.totalPages} onClick={() => void loadHistory(history.page + 1)}>Next</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
