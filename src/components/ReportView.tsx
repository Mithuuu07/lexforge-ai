import { Download, FileJson } from 'lucide-react';
import type {
  AmendmentSimulationResult,
  ComplianceAnalysisResult,
  ProjectRecord,
} from '../types/lexforge';
import { api } from '../services/api';
import { exportReportAsJson, exportReportAsPdf } from '../utils/reportExporter';
import { DisclaimerBanner } from './DisclaimerBanner';

interface ReportViewProps {
  project: ProjectRecord;
  analysis: ComplianceAnalysisResult | null;
  simulation?: AmendmentSimulationResult | null;
}

export function ReportView({ project, analysis, simulation }: ReportViewProps) {
  if (!analysis) {
    return (
      <div className="border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-900">
          Compliance engineering report not generated yet.
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Execute the multi-agent compliance analysis to generate sections A through M for PDF and JSON export.
        </p>
      </div>
    );
  }

  const handleExportPdf = () => {
    exportReportAsPdf(project, analysis, simulation);
    void api.logExport('PDF', analysis.id);
  };

  const handleExportJson = () => {
    exportReportAsJson(project, analysis, simulation);
    void api.logExport('JSON', analysis.id);
  };

  const uniqueSources = Array.from(
    new Map(analysis.legalEvidence.map((e) => [e.documentId, e])).values()
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Compliance Engineering Report (Sections A–M)
          </h2>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Analysis ID: {analysis.id} · Model: {analysis.modelUsed} · Generated:{' '}
            {new Date(analysis.createdAt).toLocaleString()}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PDF Report</span>
          </button>
        </div>
      </div>

      {analysis.isHypotheticalSimulation && (
        <div className="border border-amber-300 bg-amber-50 px-5 py-3 text-xs font-semibold text-amber-900">
          HYPOTHETICAL SIMULATION REPORT — NOT ENACTED LAW. Generated from simulated regulatory amendment inputs.
        </div>
      )}

      <DisclaimerBanner />

      {/* Sections A - M */}
      <div className="space-y-6">
        <section className="border border-slate-200 bg-white p-6 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">A. Executive Summary</h3>
          <p className="text-sm leading-relaxed text-slate-700">
            {analysis.policyAndReport.executiveSummary}
          </p>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">B. Product Feature Analysis</h3>
          <p className="text-xs text-slate-600">
            <strong className="text-slate-900">Feature:</strong> {project.input.featureName} ({project.input.companyName})
          </p>
          <p className="text-xs text-slate-600">
            <strong className="text-slate-900">Processing Activities:</strong>{' '}
            {analysis.requirementAnalysis.processingActivities.join(' · ')}
          </p>
          <p className="text-xs text-slate-600">
            <strong className="text-slate-900">Affected Cohorts:</strong>{' '}
            {analysis.requirementAnalysis.affectedUserGroups.join(' · ')}
          </p>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">
            C. Applicable Regulatory Frameworks
          </h3>
          <p className="text-sm text-slate-700">
            {project.input.regulatoryFrameworks.join(' · ')}
          </p>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            D. Verified Legal Evidence ({analysis.legalEvidence.length} Excerpts)
          </h3>
          <div className="divide-y divide-slate-200">
            {analysis.legalEvidence.map((e) => (
              <div key={e.evidenceId} className="py-3 text-xs space-y-1">
                <div className="font-mono font-semibold text-slate-900">
                  {e.evidenceId} · {e.framework} · {e.sectionNumber} (p. {e.pageNumber}) [{e.verificationStatus}]
                </div>
                <p className="text-slate-800">&ldquo;{e.verbatimQuote}&rdquo;</p>
                <p className="text-slate-500">AI Interpretation: {e.aiInterpretation}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            E. Regulatory Obligation Mapping ({analysis.obligations.length} Items)
          </h3>
          <div className="divide-y divide-slate-200 text-xs">
            {analysis.obligations.map((ob) => (
              <div key={ob.obligationId} className="py-2.5 flex flex-col gap-1">
                <div className="font-mono text-slate-900 font-semibold">
                  {ob.obligationId} · {ob.jurisdiction} · {ob.obligationType} · Evidence:{' '}
                  {ob.supportingEvidenceIds.join(', ')} [{ob.verificationStatus}]
                </div>
                <p className="text-slate-700">{ob.summary}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            F. Formal Conflict Matrix ({analysis.conflictMatrix.length} Evaluated Pairs)
          </h3>
          <div className="divide-y divide-slate-200 text-xs">
            {analysis.conflictMatrix.map((c) => (
              <div key={c.conflictId} className="py-3 space-y-1">
                <div className="font-mono font-semibold text-slate-900">
                  {c.conflictId} · {c.classification} · {c.jurisdictionA} vs {c.jurisdictionB} [{c.verificationStatus}]
                </div>
                <p className="text-slate-800">{c.natureOfConflict}</p>
                <p className="text-slate-600">Resolution: {c.proposedTechnicalResolution}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            G. Risk Assessment (Overall: {analysis.policyAndReport.riskAssessment.overallRiskLevel})
          </h3>
          <div className="divide-y divide-slate-200 text-xs">
            {analysis.policyAndReport.riskAssessment.riskDrivers.map((r, i) => (
              <div key={i} className="py-2.5">
                <span className="font-mono font-semibold text-slate-900">
                  [{r.severity}] {r.linkedConflictOrObligationId}:
                </span>{' '}
                <span className="text-slate-800">{r.driver}</span>
                <p className="mt-0.5 text-slate-600">Mitigation: {r.mitigation}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            H. Recommended Technical Architecture ({analysis.architecture.controls.length} Domains)
          </h3>
          <div className="divide-y divide-slate-200 text-xs">
            {analysis.architecture.controls.map((ctrl) => (
              <div key={ctrl.domain} className="py-2.5">
                <div className="font-semibold text-slate-900">
                  {ctrl.domain}{' '}
                  <span className="font-mono text-blue-800">
                    ({ctrl.linkedEvidenceIds.join(', ') || 'INSUFFICIENT EVIDENCE'})
                  </span>
                </div>
                <p className="mt-0.5 text-slate-700">{ctrl.recommendation}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            I. Compliance Policy Specification
          </h3>
          <div className="divide-y divide-slate-200 text-xs">
            {analysis.policyAndReport.policyClauses.map((pol) => (
              <div key={pol.policyId} className="py-3 space-y-1">
                <div className="font-semibold text-slate-900">
                  {pol.policyId} — {pol.title} (Owner: {pol.ownerRole} · Evidence:{' '}
                  {pol.linkedEvidenceIds.join(', ')}) [{pol.verificationStatus}]
                </div>
                <p className="text-slate-700">{pol.clauseText}</p>
                <p className="text-slate-600">Technical Control: {pol.technicalControl}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">J. Implementation Roadmap</h3>
          <div className="divide-y divide-slate-200 text-xs">
            {analysis.policyAndReport.implementationRoadmap.map((m, idx) => (
              <div key={idx} className="py-2.5">
                <span className="font-semibold text-slate-900">
                  {m.phase} ({m.timeframe}):
                </span>{' '}
                <span className="text-slate-700">{m.deliverable}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">
            K. Regulatory Amendment Impact Report
          </h3>
          {simulation ? (
            <div className="text-xs text-slate-700 space-y-1">
              <p className="font-mono font-semibold text-amber-800">
                {simulation.disclaimerLabel}: {simulation.amendment.amendmentTitle}
              </p>
              <p>Affected Features: {simulation.affectedFeatures.join('; ')}</p>
              <p>Outdated Controls: {simulation.outdatedArchitectureControls.join('; ')}</p>
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              No hypothetical amendment simulation attached. Use the Amendment Simulator tab to generate a before-and-after impact annex.
            </p>
          )}
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            L. Unresolved Legal Questions &amp; Declared Assumptions
          </h3>
          <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
            {analysis.policyAndReport.unresolvedLegalQuestions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
            {analysis.missingEvidenceRequests.map((m, i) => (
              <li key={`miss-${i}`} className="text-amber-800 font-medium">
                {m}
              </li>
            ))}
          </ul>
          <p className="pt-2 text-xs text-slate-500">
            Assumptions Declared: {analysis.policyAndReport.assumptionsDeclared.join(' · ')}
          </p>
        </section>

        <section className="border border-slate-200 bg-white p-6 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">M. Complete Source References</h3>
          <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
            {uniqueSources.map((s) => (
              <li key={s.documentId}>
                <span className="font-mono">{s.documentName}</span> — {s.statute} ({s.jurisdiction} / {s.framework})
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
