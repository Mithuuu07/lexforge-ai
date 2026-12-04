import { useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import type { AuditLogEntry, TestCaseResult } from '../types/lexforge';
import { api } from '../services/api';

interface TestSuiteAndAuditViewProps {
  auditLogs: AuditLogEntry[];
  onRefreshAuditLogs: () => void;
}

export function TestSuiteAndAuditView({
  auditLogs,
  onRefreshAuditLogs,
}: TestSuiteAndAuditViewProps) {
  const [running, setRunning] = useState(false);
  const [suiteResult, setSuiteResult] = useState<{
    total: number;
    passed: number;
    failed: number;
    results: TestCaseResult[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRunTests = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await api.runTestSuite();
      setSuiteResult(res);
      onRefreshAuditLogs();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Test suite execution failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Zero-Hallucination Verification Suite &amp; Audit Logs
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Execute automated validation cases against the live citation verifier, conflict detector, rights guardrails, and amendment engine.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunTests}
          disabled={running}
          className="inline-flex items-center gap-2 bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Play className="h-3.5 w-3.5" />
          <span>{running ? 'Running 10 Verification Cases...' : 'Run Verification Test Suite'}</span>
        </button>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {/* Test Results */}
      {suiteResult && (
        <div className="border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Validation Run Results
            </h3>
            <span className="font-mono text-xs font-semibold text-emerald-800 tabular-nums">
              {suiteResult.passed}/{suiteResult.total} Passed · {suiteResult.failed} Failed
            </span>
          </div>
          <div className="divide-y divide-slate-200">
            {suiteResult.results.map((tc) => (
              <div
                key={tc.id}
                className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  {tc.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      <span className="font-mono">{tc.id}</span> · {tc.name}{' '}
                      <span className="font-normal text-slate-500">({tc.category})</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{tc.assertionDetails}</p>
                  </div>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  {tc.durationMs}ms
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Server-Side Security Audit Trail */}
      <div className="border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Server-Side Compliance &amp; Security Audit Log
          </h3>
          <button
            type="button"
            onClick={onRefreshAuditLogs}
            className="text-xs font-medium text-blue-800 hover:underline"
          >
            Refresh Logs
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                <th className="px-4 py-2.5 font-semibold">Actor</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
                <th className="px-4 py-2.5 font-semibold">Resource</th>
                <th className="px-4 py-2.5 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-slate-800 whitespace-nowrap">
                    {log.userEmail}
                  </td>
                  <td className="px-4 py-2.5 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                    {log.resourceType} · {log.resourceId}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
