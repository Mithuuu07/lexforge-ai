import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckSquare,
  Eye,
  FileText,
  Play,
  Plus,
  Save,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CorpusDocument,
  ProductFeatureInput,
  ProjectRecord,
  StatutoryChunk,
} from '../types/lexforge';
import { api } from '../services/api';

interface IntakeAndCorpusViewProps {
  project: ProjectRecord;
  documents: CorpusDocument[];
  isAnalyzing: boolean;
  onProjectSaved: (updated: ProjectRecord) => void;
  onCorpusChanged: () => void;
  onRunAnalysis: (input: ProductFeatureInput, selectedDocIds: string[]) => void;
}

const PRESET_JURISDICTIONS = [
  'European Union',
  'India',
  'United States (California / Federal)',
  'Singapore',
  'United Kingdom',
  'Brazil',
];

const PRESET_FRAMEWORKS = [
  'EU GDPR',
  'EU AI Act',
  'India DPDP Act 2023',
  'US CCPA/CPRA & HIPAA',
  'Singapore PDPA',
];

function CsvTagEditor({
  label,
  values,
  onChange,
  placeholder,
  suggestions,
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  suggestions?: string[];
}) {
  const [draft, setDraft] = useState('');

  const addItem = (item: string) => {
    const clean = item.trim();
    if (!clean) return;
    if (!values.includes(clean)) {
      onChange([...values, clean]);
    }
    setDraft('');
  };

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-800">{label}</label>
      <div className="mt-1.5 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addItem(draft);
            }
          }}
          placeholder={placeholder}
          className="flex-1 border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => addItem(draft)}
          className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add</span>
        </button>
      </div>

      {suggestions && suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((s) => {
            const active = values.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() =>
                  onChange(active ? values.filter((v) => v !== s) : [...values, s])
                }
                className={`border px-2.5 py-1 text-xs transition-colors ${
                  active
                    ? 'border-blue-800 bg-blue-50 font-medium text-blue-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
                }`}
              >
                {active ? `✓ ${s}` : `+ ${s}`}
              </button>
            );
          })}
        </div>
      )}

      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-700">
          {values.map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1.5 border border-slate-200 bg-slate-50 px-2 py-0.5"
            >
              <span>{v}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((x) => x !== v))}
                className="text-slate-400 hover:text-red-700"
                aria-label={`Remove ${v}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function IntakeAndCorpusView({
  project,
  documents,
  isAnalyzing,
  onProjectSaved,
  onCorpusChanged,
  onRunAnalysis,
}: IntakeAndCorpusViewProps) {
  const [input, setInput] = useState<ProductFeatureInput>(project.input);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>(
    project.selectedDocumentIds.length > 0
      ? project.selectedDocumentIds
      : documents.map((d) => d.id)
  );
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Upload state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadStatute, setUploadStatute] = useState('');
  const [uploadJurisdiction, setUploadJurisdiction] = useState('');
  const [uploadFramework, setUploadFramework] = useState('');
  const [uploading, setUploading] = useState(false);

  // Chunk Inspector modal
  const [inspectingDoc, setInspectingDoc] = useState<{
    doc: CorpusDocument;
    chunks: StatutoryChunk[];
  } | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const res = await api.updateProject(project.id, {
        input,
        selectedDocumentIds: selectedDocIds,
      });
      onProjectSaved(res.project);
      setSaveMessage('Feature specification and corpus selection saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save specification.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('projectId', project.id);
      fd.append('statute', uploadStatute || uploadFile.name);
      fd.append('jurisdiction', uploadJurisdiction || 'Custom Jurisdiction');
      fd.append('framework', uploadFramework || 'Uploaded Framework');

      const res = await api.uploadCorpus(fd);
      setSelectedDocIds((prev) => Array.from(new Set([...prev, res.document.id])));
      setUploadFile(null);
      setUploadStatute('');
      setUploadJurisdiction('');
      setUploadFramework('');
      onCorpusChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleInspectChunks = async (doc: CorpusDocument) => {
    try {
      const res = await api.getDocumentChunks(doc.id);
      setInspectingDoc({ doc: res.document, chunks: res.chunks });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load document sections.');
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await api.deleteCorpus(docId);
      setSelectedDocIds((prev) => prev.filter((id) => id !== docId));
      onCorpusChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete document.');
    }
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  return (
    <div className="space-y-8">
      {/* Top Action Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Product Feature Intake &amp; Legal Corpus
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Define the proposed product feature, cross-border data flows, and statutory corpus scope before executing the 8-agent analysis.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || isAnalyzing}
            className="inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Specification'}</span>
          </button>
          <button
            type="button"
            onClick={() => onRunAnalysis(input, selectedDocIds)}
            disabled={isAnalyzing || selectedDocIds.length === 0}
            className="inline-flex items-center gap-2 bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{isAnalyzing ? 'Agents Running...' : 'Run 8-Agent Compliance Analysis'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}
      {saveMessage && (
        <div className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {saveMessage}
        </div>
      )}

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        {/* Left: Product Feature Specification Form */}
        <div className="xl:col-span-7 space-y-5 border border-slate-200 bg-white p-6">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              1. Proposed Product Feature Specification
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Fields feed directly into Agent 1 (Requirement Analysis) and Agent 2 (Legal Retrieval).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-800">
                Company / Product Organization
              </label>
              <input
                type="text"
                value={input.companyName}
                onChange={(e) => setInput({ ...input, companyName: e.target.value })}
                className="mt-1.5 w-full border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800">
                Industry / Business Sector
              </label>
              <input
                type="text"
                value={input.industrySector}
                onChange={(e) => setInput({ ...input, industrySector: e.target.value })}
                className="mt-1.5 w-full border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800">
              Proposed Product Feature Name
            </label>
            <input
              type="text"
              value={input.featureName}
              onChange={(e) => setInput({ ...input, featureName: e.target.value })}
              className="mt-1.5 w-full border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800">
              Detailed Operational Description (How the Feature Works)
            </label>
            <textarea
              rows={4}
              value={input.featureDescription}
              onChange={(e) => setInput({ ...input, featureDescription: e.target.value })}
              className="mt-1.5 w-full border border-slate-300 px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <CsvTagEditor
            label="Countries & Jurisdictions Involved"
            values={input.jurisdictions}
            onChange={(jurisdictions) => setInput({ ...input, jurisdictions })}
            placeholder="Add country or jurisdiction..."
            suggestions={PRESET_JURISDICTIONS}
          />

          <CsvTagEditor
            label="Relevant Regulatory Frameworks"
            values={input.regulatoryFrameworks}
            onChange={(regulatoryFrameworks) => setInput({ ...input, regulatoryFrameworks })}
            placeholder="Add statute or framework..."
            suggestions={PRESET_FRAMEWORKS}
          />

          <CsvTagEditor
            label="Personal & Sensitive Data Categories Processed"
            values={input.dataTypes}
            onChange={(dataTypes) => setInput({ ...input, dataTypes })}
            placeholder="e.g., Biometric telemetry, Payment tokens, Genetic data"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CsvTagEditor
              label="Data Storage Locations"
              values={input.storageLocations}
              onChange={(storageLocations) => setInput({ ...input, storageLocations })}
              placeholder="e.g., EU-Central (Frankfurt)"
            />
            <CsvTagEditor
              label="Cross-Border Transfer Routes"
              values={input.transferLocations}
              onChange={(transferLocations) => setInput({ ...input, transferLocations })}
              placeholder="e.g., India -> US-East"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800">
              Existing Technical Architecture
            </label>
            <textarea
              rows={3}
              value={input.existingArchitecture}
              onChange={(e) => setInput({ ...input, existingArchitecture: e.target.value })}
              className="mt-1.5 w-full border border-slate-300 px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Legal Corpus Upload & Selector */}
        <div className="xl:col-span-5 space-y-6">
          {/* Upload Form */}
          <form onSubmit={handleUpload} className="border border-slate-200 bg-white p-6 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                2. Upload Statutory Legal Corpus
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Supports PDF (with page numbers), DOCX, TXT, MD, and JSON. All citations are verified strictly against this corpus.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800">
                Legal Document File
              </label>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.json"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0] ?? null;
                  setUploadFile(file);
                  if (file && !uploadStatute) {
                    setUploadStatute(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
                  }
                }}
                className="mt-1.5 block w-full border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 file:mr-3 file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Jurisdiction</label>
                <input
                  type="text"
                  value={uploadJurisdiction}
                  onChange={(e) => setUploadJurisdiction(e.target.value)}
                  placeholder="e.g., European Union"
                  className="mt-1 w-full border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Framework</label>
                <input
                  type="text"
                  value={uploadFramework}
                  onChange={(e) => setUploadFramework(e.target.value)}
                  placeholder="e.g., EU GDPR"
                  className="mt-1 w-full border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Statute / Act Title
              </label>
              <input
                type="text"
                value={uploadStatute}
                onChange={(e) => setUploadStatute(e.target.value)}
                placeholder="e.g., Regulation (EU) 2016/679"
                className="mt-1 w-full border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!uploadFile || uploading}
              className="inline-flex w-full items-center justify-center gap-2 bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Extracting & Indexing Sections...' : 'Ingest Legal Document'}</span>
            </button>
          </form>

          {/* Active Corpus Registry */}
          <div className="border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  3. Active Legal Corpus Registry
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedDocIds.length} of {documents.length} documents included in analysis scope
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSelectedDocIds(
                    selectedDocIds.length === documents.length
                      ? []
                      : documents.map((d) => d.id)
                  )
                }
                className="text-xs font-medium text-blue-800 hover:underline"
              >
                {selectedDocIds.length === documents.length ? 'Clear All' : 'Select All'}
              </button>
            </div>

            <div className="mt-3 divide-y divide-slate-200">
              {documents.map((doc) => {
                const selected = selectedDocIds.includes(doc.id);
                return (
                  <div key={doc.id} className="py-3 flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleDocSelection(doc.id)}
                      className="flex items-start gap-2.5 text-left"
                    >
                      {selected ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-slate-900 break-all">
                          {doc.documentName}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {doc.jurisdiction} · {doc.framework} · {doc.pageCount} pages · {doc.chunkCount} sections
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleInspectChunks(doc)}
                        title="Inspect extracted statutory sections"
                        className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {!doc.isDemonstration && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          title="Delete uploaded corpus document"
                          className="p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Section Inspector Modal */}
      {inspectingDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-blue-800" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {inspectingDoc.doc.documentName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {inspectingDoc.doc.statute} · {inspectingDoc.chunks.length} indexed statutory sections
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectingDoc(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-200 p-6">
              {inspectingDoc.chunks.map((c) => (
                <div key={c.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">
                      {c.sectionNumber}
                    </span>
                    <span className="font-mono tabular-nums">Page {c.pageNumber}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    &ldquo;{c.content}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
