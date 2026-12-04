import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import type {
  ComplianceAnalysisResult,
  CorpusDocument,
  VerificationStatus,
} from '../types/lexforge';
import type { RankedChunk } from '../../server/services/legalRetrieval';
import { api } from '../services/api';

interface EvidenceExplorerViewProps {
  analysis: ComplianceAnalysisResult | null;
  documents: CorpusDocument[];
  selectedDocumentIds: string[];
}

function VerificationLabel({ status }: { status: VerificationStatus }) {
  if (status === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>VERIFIED</span>
      </span>
    );
  }
  if (status === 'PARTIAL_REQUIRES_REVIEW') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>PARTIAL – REQUIRES REVIEW</span>
      </span>
    );
  }
  if (status === 'NOT_VERIFIED_INSUFFICIENT_EVIDENCE') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>NOT VERIFIED – INSUFFICIENT SOURCE EVIDENCE</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-red-800">
      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
      <span>REJECTED – FABRICATED CITATION</span>
    </span>
  );
}

export function EvidenceExplorerView({
  analysis,
  documents,
  selectedDocumentIds,
}: EvidenceExplorerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Direct Hybrid Corpus Search state
  const [hybridQuery, setHybridQuery] = useState('');
  const [hybridHits, setHybridHits] = useState<RankedChunk[] | null>(null);
  const [searchingHybrid, setSearchingHybrid] = useState(false);

  const jurisdictions = useMemo(() => {
    const items = analysis?.legalEvidence ?? [];
    return ['ALL', ...Array.from(new Set(items.map((e) => e.jurisdiction)))];
  }, [analysis]);

  const filteredEvidence = useMemo(() => {
    const items = analysis?.legalEvidence ?? [];
    return items.filter((item) => {
      if (jurisdictionFilter !== 'ALL' && item.jurisdiction !== jurisdictionFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && item.verificationStatus !== statusFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.documentName.toLowerCase().includes(q) ||
          item.sectionNumber.toLowerCase().includes(q) ||
          item.verbatimQuote.toLowerCase().includes(q) ||
          item.aiInterpretation.toLowerCase().includes(q) ||
          item.framework.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [analysis, jurisdictionFilter, statusFilter, searchQuery]);

  const runHybridSearch = async () => {
    if (!hybridQuery.trim()) return;
    setSearchingHybrid(true);
    try {
      const res = await api.searchCorpus({
        query: hybridQuery,
        documentIds:
          selectedDocumentIds.length > 0
            ? selectedDocumentIds
            : documents.map((d) => d.id),
      });
      setHybridHits(res.hits);
    } finally {
      setSearchingHybrid(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Zero-Hallucination Legal Evidence Explorer
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Direct statutory quotations are preserved verbatim in quotation marks and strictly separated from AI engineering interpretation.
        </p>
      </div>

      {/* Missing Evidence Warnings */}
      {analysis && analysis.missingEvidenceRequests.length > 0 && (
        <div className="border border-amber-300 bg-amber-50 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <span>Missing Statutory Evidence Requests</span>
          </div>
          <ul className="space-y-1 text-xs text-amber-900">
            {analysis.missingEvidenceRequests.map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Hybrid Search Probe */}
      <div className="border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Direct Hybrid Corpus Retrieval Probe (Keyword + Semantic Overlap)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Query the uploaded statutory corpus directly to inspect raw ranked sections and page numbers.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={hybridQuery}
              onChange={(e) => setHybridQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runHybridSearch()}
              placeholder="Search statutes (e.g., 72 hours breach notification, cross-border transfer, erasure)..."
              className="w-full border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={runHybridSearch}
            disabled={searchingHybrid || !hybridQuery.trim()}
            className="bg-slate-900 px-5 py-2 text-xs font-medium text-white hover:bg-blue-900 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {searchingHybrid ? 'Searching...' : 'Search Corpus'}
          </button>
        </div>

        {hybridHits && (
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Returned {hybridHits.length} ranked statutory sections</span>
              <button
                type="button"
                onClick={() => setHybridHits(null)}
                className="text-blue-800 hover:underline"
              >
                Close Search Results
              </button>
            </div>
            <div className="divide-y divide-slate-200 border border-slate-200">
              {hybridHits.slice(0, 6).map((hit) => (
                <div key={hit.chunk.id} className="p-4 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {hit.chunk.framework} · {hit.chunk.sectionNumber}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      Score {hit.score} · Page {hit.chunk.pageNumber} · {hit.chunk.documentName}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">&ldquo;{hit.chunk.content}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Analysis Evidence List */}
      {!analysis ? (
        <div className="border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-900">
            Run a multi-agent compliance analysis to populate verified statutory evidence.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 border border-slate-200 bg-white p-4 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter verified evidence by keyword, section, or document..."
                className="w-full border border-slate-300 pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={jurisdictionFilter}
                onChange={(e) => setJurisdictionFilter(e.target.value)}
                className="border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-800 focus:outline-none"
              >
                {jurisdictions.map((j) => (
                  <option key={j} value={j}>
                    {j === 'ALL' ? 'All Jurisdictions' : j}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-800 focus:outline-none"
              >
                <option value="ALL">All Verification States</option>
                <option value="VERIFIED">Verified Only</option>
                <option value="PARTIAL_REQUIRES_REVIEW">Partial / Review</option>
                <option value="NOT_VERIFIED_INSUFFICIENT_EVIDENCE">Insufficient Evidence</option>
                <option value="REJECTED_FABRICATED">Rejected</option>
              </select>
            </div>
          </div>

          <div className="space-y-4">
            {filteredEvidence.map((item) => (
              <article key={item.evidenceId} className="border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-slate-900">
                      {item.evidenceId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-900">{item.jurisdiction}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.framework}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-900">{item.sectionNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Page {item.pageNumber}</span>
                    {item.isHypothetical && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-amber-800">
                          HYPOTHETICAL AMENDMENT
                        </span>
                      </>
                    )}
                  </div>
                  <VerificationLabel status={item.verificationStatus} />
                </div>

                <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <p className="text-xs font-semibold text-slate-500">
                      Direct Statutory Text ({item.documentName})
                    </p>
                    <blockquote className="mt-1.5 border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900">
                      &ldquo;{item.verbatimQuote}&rdquo;
                    </blockquote>
                  </div>
                  <div className="lg:col-span-5 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        AI Engineering Interpretation
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700">
                        {item.aiInterpretation}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        Relevance &amp; Verification Trace
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {item.verificationNotes}
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
