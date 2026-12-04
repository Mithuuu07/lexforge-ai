import { ArrowRight, CheckCircle2, CircleDashed, Loader2, XCircle } from 'lucide-react';
import type {
  AgentExecutionStep,
  ComplianceAnalysisResult,
} from '../types/lexforge';

interface AgentPipelineViewProps {
  steps: AgentExecutionStep[];
  analysis: ComplianceAnalysisResult | null;
  isRunning: boolean;
  error: string | null;
  onJumpToConflicts: () => void;
}

export function AgentPipelineView({
  steps,
  analysis,
  isRunning,
  error,
  onJumpToConflicts,
}: AgentPipelineViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Multi-Agent Orchestration &amp; Requirement Analysis
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Real-time execution handoffs across requirement decomposition, hybrid legal retrieval, conflict detection, architecture synthesis, and verification.
          </p>
        </div>
        {analysis && (
          <button
            type="button"
            onClick={onJumpToConflicts}
            className="inline-flex items-center gap-2 bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 whitespace-nowrap shrink-0"
          >
            <span>Inspect Conflict Matrix</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {/* Agent Steps Matrix */}
      <div className="border border-slate-200 bg-white divide-y divide-slate-200">
        {steps.map((step, index) => (
          <div
            key={step.agentId}
            className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 shrink-0">
                {step.status === 'completed' && (
                  <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-label="Completed" />
                )}
                {step.status === 'running' && (
                  <Loader2 className="h-5 w-5 animate-spin text-blue-800" aria-label="Running" />
                )}
                {step.status === 'pending' && (
                  <CircleDashed className="h-5 w-5 text-slate-400" aria-label="Pending" />
                )}
                {step.status === 'failed' && (
                  <XCircle className="h-5 w-5 text-red-700" aria-label="Failed" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900">{step.agentName}</h3>
                  <span className="text-xs text-slate-500">· {step.roleTitle}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{step.summary}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 shrink-0 tabular-nums">
              {step.metrics &&
                Object.entries(step.metrics).map(([k, v]) => (
                  <div key={k} className="text-right">
                    <span className="text-slate-400">{k}: </span>
                    <span className="font-mono font-semibold text-slate-900">{v}</span>
                  </div>
                ))}
              {typeof step.durationMs === 'number' && (
                <span className="font-mono text-slate-500">
                  {(step.durationMs / 1000).toFixed(2)}s
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Empty State before first run */}
      {!analysis && !isRunning && (
        <div className="border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-900">
            No completed multi-agent run yet for this session.
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Configure your feature and corpus in the Feature Intake tab and click &ldquo;Run 8-Agent Compliance Analysis&rdquo;.
          </p>
        </div>
      )}

      {/* Agent 1 & Agent 8 Summary once completed */}
      {analysis && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Extracted Data Flows (Agent 1) */}
          <div className="lg:col-span-8 border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Agent 1 Output — Extracted Cross-Border Data Flows
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Flow ID</th>
                    <th className="px-4 py-2.5 font-semibold">Source</th>
                    <th className="px-4 py-2.5 font-semibold">Destination</th>
                    <th className="px-4 py-2.5 font-semibold">Data Categories</th>
                    <th className="px-4 py-2.5 font-semibold">Cross-Border</th>
                    <th className="px-4 py-2.5 font-semibold">Mechanism</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {analysis.requirementAnalysis.dataFlows.map((flow) => (
                    <tr key={flow.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                        {flow.id}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{flow.source}</td>
                      <td className="px-4 py-2.5 text-slate-700">{flow.destination}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {flow.dataCategories.join(', ')}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {flow.crossBorder ? 'Yes' : 'No'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{flow.mechanism}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Agent 8 Verification Audit Summary */}
          <div className="lg:col-span-4 border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Agent 8 — Independent Citation Gate
            </h3>
            <dl className="space-y-3 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Total Citations Audited</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {analysis.verificationAudit.totalCitationsChecked}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Verbatim Verified</dt>
                <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {analysis.verificationAudit.verifiedCount}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Partial / Metadata Adjusted</dt>
                <dd className="font-mono font-semibold text-amber-700 tabular-nums">
                  {analysis.verificationAudit.partialCount}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Insufficient Source Evidence</dt>
                <dd className="font-mono font-semibold text-amber-700 tabular-nums">
                  {analysis.verificationAudit.insufficientEvidenceCount}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Fabricated Citations Rejected</dt>
                <dd className="font-mono font-semibold text-red-700 tabular-nums">
                  {analysis.verificationAudit.rejectedFabricatedCount}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Rights-Weakening Workarounds Blocked</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {analysis.verificationAudit.mandatoryRightsViolationsBlocked}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
