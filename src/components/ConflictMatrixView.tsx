import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, ShieldAlert, X } from 'lucide-react';
import type {
  ComplianceAnalysisResult,
  ConflictClassification,
  ConflictMatrixEntry,
} from '../types/lexforge';

interface ConflictMatrixViewProps {
  analysis: ComplianceAnalysisResult | null;
}

const FILTERS: Array<'ALL' | ConflictClassification> = [
  'ALL',
  'DIRECT CONFLICT',
  'POTENTIAL CONFLICT',
  'NO CONFLICT',
  'INSUFFICIENT EVIDENCE',
];

function ClassificationBadge({ classification }: { classification: ConflictClassification }) {
  if (classification === 'DIRECT CONFLICT') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-red-800">
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
        <span>DIRECT CONFLICT</span>
      </span>
    );
  }
  if (classification === 'POTENTIAL CONFLICT') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>POTENTIAL CONFLICT</span>
      </span>
    );
  }
  if (classification === 'NO CONFLICT') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>NO CONFLICT</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-700">
      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      <span>INSUFFICIENT EVIDENCE</span>
    </span>
  );
}

export function ConflictMatrixView({ analysis }: ConflictMatrixViewProps) {
  const [filter, setFilter] = useState<'ALL' | ConflictClassification>('ALL');
  const [search, setSearch] = useState('');
  const [selectedConflict, setSelectedConflict] = useState<ConflictMatrixEntry | null>(null);

  const conflicts = analysis?.conflictMatrix ?? [];

  const filtered = useMemo(() => {
    return conflicts.filter((c) => {
      if (filter !== 'ALL' && c.classification !== filter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.conflictId.toLowerCase().includes(q) ||
          c.jurisdictionA.toLowerCase().includes(q) ||
          c.jurisdictionB.toLowerCase().includes(q) ||
          c.statuteAndSectionA.toLowerCase().includes(q) ||
          c.statuteAndSectionB.toLowerCase().includes(q) ||
          c.natureOfConflict.toLowerCase().includes(q) ||
          c.proposedTechnicalResolution.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [conflicts, filter, search]);

  if (!analysis) {
    return (
      <div className="border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-900">
          No conflict matrix generated yet.
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Run the 8-agent analysis to compare retrieved statutory obligations pairwise across jurisdictions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Formal Regulatory Conflict Matrix
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            15-field cross-jurisdictional comparison distinguishing genuine incompatibilities from coexisting duties. Click any row for full side-by-side statutory text.
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs text-slate-600 tabular-nums shrink-0">
          <span>
            Direct:{' '}
            <strong className="font-mono text-red-800">
              {conflicts.filter((c) => c.classification === 'DIRECT CONFLICT').length}
            </strong>
          </span>
          <span>
            Potential:{' '}
            <strong className="font-mono text-amber-800">
              {conflicts.filter((c) => c.classification === 'POTENTIAL CONFLICT').length}
            </strong>
          </span>
          <span>
            Coexisting:{' '}
            <strong className="font-mono text-emerald-800">
              {conflicts.filter((c) => c.classification === 'NO CONFLICT').length}
            </strong>
          </span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === f
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conflicts, sections, resolutions..."
            className="w-full border border-slate-300 pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
          />
        </div>
      </div>

      {/* High-Density 15-Field Horizontal-Scroll Table */}
      <div className="border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full min-w-[1400px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
            <tr>
              <th className="px-3 py-3 font-semibold">Conflict ID</th>
              <th className="px-3 py-3 font-semibold">Classification</th>
              <th className="px-3 py-3 font-semibold">Jurisdiction &amp; Framework A</th>
              <th className="px-3 py-3 font-semibold">Statute &amp; Section A</th>
              <th className="px-3 py-3 font-semibold">Verbatim Quotation A</th>
              <th className="px-3 py-3 font-semibold">Jurisdiction &amp; Framework B</th>
              <th className="px-3 py-3 font-semibold">Statute &amp; Section B</th>
              <th className="px-3 py-3 font-semibold">Verbatim Quotation B</th>
              <th className="px-3 py-3 font-semibold">Nature &amp; Why Incompatible</th>
              <th className="px-3 py-3 font-semibold">Evidence &amp; Confidence</th>
              <th className="px-3 py-3 font-semibold">Proposed Technical Resolution</th>
              <th className="px-3 py-3 font-semibold">Remaining Legal Uncertainty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.map((row) => (
              <tr
                key={row.conflictId}
                onClick={() => setSelectedConflict(row)}
                className="cursor-pointer align-top hover:bg-slate-50 transition-colors"
              >
                <td className="px-3 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                  {row.conflictId}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <ClassificationBadge classification={row.classification} />
                </td>
                <td className="px-3 py-3 text-slate-800">
                  <div className="font-medium">{row.jurisdictionA}</div>
                  <div className="text-slate-500">{row.frameworkA}</div>
                </td>
                <td className="px-3 py-3 font-mono text-slate-800 max-w-[180px]">
                  {row.statuteAndSectionA}
                </td>
                <td className="px-3 py-3 text-slate-600 max-w-[220px]">
                  &ldquo;{row.verbatimQuoteA.slice(0, 120)}
                  {row.verbatimQuoteA.length > 120 ? '...' : ''}&rdquo;
                </td>
                <td className="px-3 py-3 text-slate-800">
                  <div className="font-medium">{row.jurisdictionB}</div>
                  <div className="text-slate-500">{row.frameworkB}</div>
                </td>
                <td className="px-3 py-3 font-mono text-slate-800 max-w-[180px]">
                  {row.statuteAndSectionB}
                </td>
                <td className="px-3 py-3 text-slate-600 max-w-[220px]">
                  &ldquo;{row.verbatimQuoteB.slice(0, 120)}
                  {row.verbatimQuoteB.length > 120 ? '...' : ''}&rdquo;
                </td>
                <td className="px-3 py-3 text-slate-700 max-w-[240px]">
                  <p className="font-medium text-slate-900">{row.natureOfConflict}</p>
                  <p className="mt-1 text-slate-600">{row.whyIncompatible}</p>
                </td>
                <td className="px-3 py-3 font-mono text-slate-700 whitespace-nowrap tabular-nums">
                  <div>{row.evidenceIdA} vs {row.evidenceIdB}</div>
                  <div className="mt-0.5 text-slate-500">
                    Conf: {Math.round(row.confidenceScore * 100)}% · {row.verificationStatus}
                  </div>
                </td>
                <td className="px-3 py-3 text-slate-700 max-w-[240px]">
                  {row.proposedTechnicalResolution}
                </td>
                <td className="px-3 py-3 text-slate-600 max-w-[220px]">
                  {row.remainingLegalUncertainty}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detailed Side-by-Side Drawer */}
      {selectedConflict && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto border border-slate-200 bg-white p-6 shadow-xl space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {selectedConflict.conflictId}
                  </span>
                  <ClassificationBadge classification={selectedConflict.classification} />
                </div>
                <h3 className="mt-1 text-base font-semibold text-slate-900">
                  {selectedConflict.natureOfConflict}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedConflict(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="border border-slate-200 bg-slate-50 p-4 space-y-2">
                <p className="text-xs font-semibold text-slate-900">
                  Provision A · {selectedConflict.jurisdictionA} · {selectedConflict.frameworkA}
                </p>
                <p className="font-mono text-xs text-blue-800">
                  {selectedConflict.statuteAndSectionA} ({selectedConflict.evidenceIdA})
                </p>
                <blockquote className="text-xs leading-relaxed text-slate-800">
                  &ldquo;{selectedConflict.verbatimQuoteA}&rdquo;
                </blockquote>
              </div>
              <div className="border border-slate-200 bg-slate-50 p-4 space-y-2">
                <p className="text-xs font-semibold text-slate-900">
                  Provision B · {selectedConflict.jurisdictionB} · {selectedConflict.frameworkB}
                </p>
                <p className="font-mono text-xs text-blue-800">
                  {selectedConflict.statuteAndSectionB} ({selectedConflict.evidenceIdB})
                </p>
                <blockquote className="text-xs leading-relaxed text-slate-800">
                  &ldquo;{selectedConflict.verbatimQuoteB}&rdquo;
                </blockquote>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <h4 className="text-xs font-semibold text-slate-500">
                  Why Both Obligations Cannot Simultaneously Be Satisfied
                </h4>
                <p className="mt-1 text-slate-800 leading-relaxed">
                  {selectedConflict.whyIncompatible}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-500">
                  Proposed Technically Defensible Resolution
                </h4>
                <p className="mt-1 text-slate-800 leading-relaxed">
                  {selectedConflict.proposedTechnicalResolution}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-500">
                  Remaining Legal Uncertainty (Requires Qualified Counsel Sign-Off)
                </h4>
                <p className="mt-1 text-slate-700 leading-relaxed">
                  {selectedConflict.remainingLegalUncertainty}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
