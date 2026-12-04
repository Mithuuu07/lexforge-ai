import { useState, type FormEvent } from 'react';
import { AlertTriangle, FlaskConical, Play } from 'lucide-react';
import type {
  AmendmentInjectionRequest,
  AmendmentSimulationResult,
  ComplianceAnalysisResult,
  ProjectRecord,
} from '../types/lexforge';
import { api } from '../services/api';

interface AmendmentSimulatorViewProps {
  project: ProjectRecord;
  baselineAnalysis: ComplianceAnalysisResult | null;
  simulations: AmendmentSimulationResult[];
  onSimulationCreated: (sim: AmendmentSimulationResult) => void;
  onInspectSimulatedReport: (sim: AmendmentSimulationResult) => void;
}

const PRESET_AMENDMENTS: Array<Omit<AmendmentInjectionRequest, 'projectId' | 'baselineAnalysisId'>> = [
  {
    jurisdiction: 'India',
    framework: 'India DPDP Act 2023',
    statute: 'The Digital Personal Data Protection Act, 2023 (India)',
    sectionNumber: 'Section 16(1)',
    amendmentTitle: 'Strict In-Country Localization Mandate for Health & Biometric Data',
    previousTextSummary:
      'Central Government may restrict transfers only to negatively notified countries.',
    proposedAmendedText:
      'No Data Fiduciary shall transfer sensitive health personal data, electronic health records, or continuous biometric telemetry outside the territory of India for storage, AI model training, or centralized analytics. A mirror or primary copy of all clinical triage logs must reside exclusively within data centers physically located in India.',
  },
  {
    jurisdiction: 'European Union',
    framework: 'EU GDPR',
    statute: 'Regulation (EU) 2016/679 (General Data Protection Regulation)',
    sectionNumber: 'Article 33(1)',
    amendmentTitle: 'Accelerated 24-Hour Critical Healthcare Breach Notification',
    previousTextSummary: 'Notify supervisory authority without undue delay and not later than 72 hours.',
    proposedAmendedText:
      'In the case of a personal data breach involving health data or automated clinical triage systems, the controller shall without undue delay and not later than 24 hours after having become aware of it, notify the competent supervisory authority and provide preliminary impact telemetry.',
  },
];

export function AmendmentSimulatorView({
  project,
  baselineAnalysis,
  simulations,
  onSimulationCreated,
  onInspectSimulatedReport,
}: AmendmentSimulatorViewProps) {
  const [form, setForm] = useState<Omit<AmendmentInjectionRequest, 'projectId' | 'baselineAnalysisId'>>(
    PRESET_AMENDMENTS[0]
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSim, setActiveSim] = useState<AmendmentSimulationResult | null>(
    simulations[0] ?? null
  );

  if (!baselineAnalysis) {
    return (
      <div className="border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-900">
          Run a baseline compliance analysis first.
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Agent 7 requires an existing baseline analysis to compute a BEFORE vs AFTER regulatory amendment impact diff.
        </p>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRunning(true);
    setError(null);
    try {
      const res = await api.simulateAmendment(project.id, {
        ...form,
        projectId: project.id,
        baselineAnalysisId: baselineAnalysis.id,
      });
      setActiveSim(res.simulation);
      onSimulationCreated(res.simulation);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Regulatory Amendment Simulator (Agent 7)
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Inject hypothetical statutory amendments, trigger automatic re-analysis, and inspect BEFORE vs AFTER impact across conflicts, architecture, and policies.
        </p>
      </div>

      {/* Mandatory Hypothetical Warning */}
      <div className="border border-amber-300 bg-amber-50 px-5 py-3.5 text-xs text-amber-950 flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
        <div>
          <span className="font-mono font-semibold">
            HYPOTHETICAL SIMULATION – NOT ENACTED LAW:
          </span>{' '}
          Simulated amendments run inside an isolated sandbox and are permanently labelled as hypothetical scenarios. They never alter the enacted statutory corpus.
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        {/* Left: Injection Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Inject Simulated Statutory Amendment
            </h3>
            <FlaskConical className="h-4 w-4 text-blue-800" aria-hidden="true" />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-700">Load Scenario Template</p>
            <div className="mt-1.5 flex flex-col gap-1.5">
              {PRESET_AMENDMENTS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setForm(preset)}
                  className="border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs text-slate-800 hover:border-blue-800"
                >
                  <span className="font-semibold">{preset.jurisdiction}</span> ·{' '}
                  {preset.sectionNumber} — {preset.amendmentTitle}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800">
                Affected Jurisdiction
              </label>
              <input
                type="text"
                required
                value={form.jurisdiction}
                onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}
                className="mt-1 w-full border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800">Framework</label>
              <input
                type="text"
                required
                value={form.framework}
                onChange={(e) => setForm({ ...form, framework: e.target.value })}
                className="mt-1 w-full border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800">Statute</label>
              <input
                type="text"
                required
                value={form.statute}
                onChange={(e) => setForm({ ...form, statute: e.target.value })}
                className="mt-1 w-full border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800">
                Changed Section Number
              </label>
              <input
                type="text"
                required
                value={form.sectionNumber}
                onChange={(e) => setForm({ ...form, sectionNumber: e.target.value })}
                className="mt-1 w-full border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800">
              Hypothetical Amendment Title
            </label>
            <input
              type="text"
              required
              value={form.amendmentTitle}
              onChange={(e) => setForm({ ...form, amendmentTitle: e.target.value })}
              className="mt-1 w-full border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800">
              Proposed Hypothetical Statutory Text
            </label>
            <textarea
              rows={5}
              required
              value={form.proposedAmendedText}
              onChange={(e) => setForm({ ...form, proposedAmendedText: e.target.value })}
              className="mt-1 w-full border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={running}
            className="inline-flex w-full items-center justify-center gap-2 bg-blue-800 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-900 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>
              {running
                ? 'Re-Running Agents 7, 3, 4, 5, 6 & 8...'
                : 'Simulate Amendment & Compute Diff'}
            </span>
          </button>
        </form>

        {/* Right: BEFORE vs AFTER Impact Report */}
        <div className="xl:col-span-7 space-y-6">
          {activeSim ? (
            <div className="border border-slate-200 bg-white p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <span className="font-mono text-xs font-semibold text-amber-800">
                    {activeSim.disclaimerLabel}
                  </span>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">
                    {activeSim.amendment.amendmentTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {activeSim.amendment.jurisdiction} · {activeSim.amendment.framework} ·{' '}
                    {activeSim.amendment.sectionNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectSimulatedReport(activeSim)}
                  className="border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-900 whitespace-nowrap shrink-0"
                >
                  Open Updated Report
                </button>
              </div>

              {/* BEFORE vs AFTER Table */}
              <div>
                <h4 className="text-xs font-semibold text-slate-800">
                  BEFORE vs AFTER Regulatory Impact Comparison
                </h4>
                <div className="mt-2 overflow-x-auto border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">Dimension</th>
                        <th className="px-3 py-2.5 font-semibold">Before (Enacted Baseline)</th>
                        <th className="px-3 py-2.5 font-semibold">After (Hypothetical)</th>
                        <th className="px-3 py-2.5 font-semibold">Impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeSim.beforeAfterComparison.map((row, i) => (
                        <tr key={i} className="align-top">
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {row.dimension}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">{row.beforeState}</td>
                          <td className="px-3 py-2.5 text-slate-900">{row.afterState}</td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-amber-800">
                            {row.impactSeverity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
                <div className="border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-900">Affected Product Features</p>
                  <ul className="mt-2 space-y-1 text-slate-700 list-disc pl-4">
                    {activeSim.affectedFeatures.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div className="border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-900">Outdated Policies Highlighted</p>
                  <ul className="mt-2 space-y-1 text-slate-700 list-disc pl-4">
                    {activeSim.outdatedPolicies.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div className="border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-900">Outdated Architecture Controls</p>
                  <ul className="mt-2 space-y-1 text-slate-700 list-disc pl-4">
                    {activeSim.outdatedArchitectureControls.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-900">
                No hypothetical simulation executed yet.
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Select a template or draft a custom statutory revision on the left to inspect its impact.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
