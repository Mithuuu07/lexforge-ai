/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  FileCheck2,
  FlaskConical,
  GitCompareArrows,
  Layers,
  LogOut,
  Network,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type {
  AgentExecutionStep,
  AmendmentSimulationResult,
  AuditLogEntry,
  ComplianceAnalysisResult,
  CorpusDocument,
  ProductFeatureInput,
  ProjectRecord,
  UserProfile,
} from './types/lexforge';
import { api, setAuthToken } from './services/api';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { IntakeAndCorpusView } from './components/IntakeAndCorpusView';
import { AgentPipelineView } from './components/AgentPipelineView';
import { EvidenceExplorerView } from './components/EvidenceExplorerView';
import { ConflictMatrixView } from './components/ConflictMatrixView';
import { ArchitectureView } from './components/ArchitectureView';
import { AmendmentSimulatorView } from './components/AmendmentSimulatorView';
import { ReportView } from './components/ReportView';
import { TestSuiteAndAuditView } from './components/TestSuiteAndAuditView';

type WorkspaceTab =
  | 'intake'
  | 'pipeline'
  | 'evidence'
  | 'conflicts'
  | 'architecture'
  | 'simulator'
  | 'report'
  | 'validation';

const INITIAL_AGENT_STEPS: AgentExecutionStep[] = [
  {
    agentId: 'agent_1_requirement',
    agentName: 'Agent 1 — Requirement Analysis',
    roleTitle: 'Feature & Data Flow Decomposition',
    status: 'pending',
    summary: 'Waiting to decompose feature intake.',
  },
  {
    agentId: 'agent_2_retrieval',
    agentName: 'Agent 2 — Legal Retrieval',
    roleTitle: 'Hybrid Keyword & Semantic Corpus Search',
    status: 'pending',
    summary: 'Waiting for Agent 1 triggers.',
  },
  {
    agentId: 'agent_3_mapping',
    agentName: 'Agent 3 — Regulatory Mapping',
    roleTitle: 'Obligations, Restrictions & Rights Extraction',
    status: 'pending',
    summary: 'Waiting for verified statutory excerpts.',
  },
  {
    agentId: 'agent_4_conflict',
    agentName: 'Agent 4 — Conflict Detection',
    roleTitle: 'Cross-Jurisdictional Incompatibility Matrix',
    status: 'pending',
    summary: 'Waiting for mapped regulatory obligations.',
  },
  {
    agentId: 'agent_5_architect',
    agentName: 'Agent 5 — Compliance Architect',
    roleTitle: 'Defensible System & Privacy Engineering',
    status: 'pending',
    summary: 'Waiting for conflict matrix.',
  },
  {
    agentId: 'agent_6_policy',
    agentName: 'Agent 6 — Policy Generation',
    roleTitle: 'Technical Policy & Phased Roadmap',
    status: 'pending',
    summary: 'Waiting for architecture controls.',
  },
  {
    agentId: 'agent_8_verifier',
    agentName: 'Agent 8 — Independent Verifier',
    roleTitle: 'Zero-Hallucination & Mandatory Rights Gate',
    status: 'pending',
    summary: 'Waiting to audit citations & compliance outputs.',
  },
];

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'intake', label: 'Intake & Legal Corpus', icon: Layers },
  { id: 'pipeline', label: 'Multi-Agent Pipeline', icon: Activity },
  { id: 'evidence', label: 'Legal Evidence Explorer', icon: BookOpen },
  { id: 'conflicts', label: 'Conflict Matrix', icon: GitCompareArrows },
  { id: 'architecture', label: 'Compliance Architecture', icon: Network },
  { id: 'simulator', label: 'Amendment Simulator', icon: FlaskConical },
  { id: 'report', label: 'Report (A–M) & Export', icon: FileCheck2 },
  { id: 'validation', label: 'Tests & Audit Logs', icon: ShieldCheck },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeProject, setActiveProject] = useState<ProjectRecord | null>(null);
  const [documents, setDocuments] = useState<CorpusDocument[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<ComplianceAnalysisResult | null>(null);
  const [simulations, setSimulations] = useState<AmendmentSimulationResult[]>([]);
  const [activeSimulation, setActiveSimulation] = useState<AmendmentSimulationResult | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('intake');
  const [agentSteps, setAgentSteps] = useState<AgentExecutionStep[]>(INITIAL_AGENT_STEPS);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [creatingProject, setCreatingProject] = useState(false);

  const loadProjectWorkspaceData = useCallback(async (project: ProjectRecord) => {
    const [corpusRes, analysesRes, simsRes, auditRes] = await Promise.all([
      api.listCorpus(project.id),
      api.listAnalyses(project.id),
      api.listSimulations(project.id),
      api.listAuditLogs(),
    ]);
    setDocuments(corpusRes.documents);
    setSimulations(simsRes.simulations);
    setActiveSimulation(simsRes.simulations[0] ?? null);
    setAuditLogs(auditRes.logs);

    const latestBaseline =
      analysesRes.analyses.find((a) => !a.isHypotheticalSimulation) ??
      analysesRes.analyses[0] ??
      null;
    setActiveAnalysis(latestBaseline);
    if (latestBaseline) {
      setAgentSteps(latestBaseline.agentSteps);
    } else {
      setAgentSteps(INITIAL_AGENT_STEPS);
    }
  }, []);

  const bootstrapWorkspace = useCallback(async () => {
    const projRes = await api.listProjects();
    setProjects(projRes.projects);
    const first = projRes.projects[0] ?? null;
    setActiveProject(first);
    if (first) {
      await loadProjectWorkspaceData(first);
    }
  }, [loadProjectWorkspaceData]);

  useEffect(() => {
    if (user) {
      void bootstrapWorkspace();
    }
  }, [user, bootstrapWorkspace]);

  const handleEnterDemoDirectly = async () => {
    try {
      const res = await api.demoLogin();
      setAuthToken(res.token);
      setUser(res.user);
    } catch {
      setAuthModalOpen(true);
    }
  };

  const handleCreateNewProject = async () => {
    if (!activeProject) return;
    setCreatingProject(true);
    try {
      const defaultInput: ProductFeatureInput = {
        companyName: 'New Organization',
        featureName: 'Cross-Border Product Feature',
        featureDescription:
          'Describe how your feature collects, processes, stores, and transfers personal or sensitive user data across jurisdictions.',
        jurisdictions: ['European Union', 'United States (California / Federal)'],
        industrySector: 'Enterprise SaaS',
        dataTypes: ['User Identifiers', 'Behavioral Telemetry'],
        storageLocations: ['EU-Central (Frankfurt)'],
        transferLocations: ['EU -> US-East'],
        regulatoryFrameworks: ['EU GDPR', 'US CCPA/CPRA & HIPAA'],
        existingArchitecture: 'Cloud microservices with centralized relational database.',
      };
      const res = await api.createProject({
        title: `Regulatory Assessment — ${new Date().toLocaleDateString()}`,
        input: defaultInput,
        selectedDocumentIds: documents.map((d) => d.id),
      });
      setProjects((prev) => [res.project, ...prev]);
      setActiveProject(res.project);
      setActiveAnalysis(null);
      setActiveSimulation(null);
      setAgentSteps(INITIAL_AGENT_STEPS);
      setActiveTab('intake');
    } finally {
      setCreatingProject(false);
    }
  };

  const handleRunAnalysis = async (
    input: ProductFeatureInput,
    selectedDocumentIds: string[]
  ) => {
    if (!activeProject) return;
    setIsAnalyzing(true);
    setAnalysisError(null);
    setActiveSimulation(null);
    setAgentSteps(INITIAL_AGENT_STEPS);
    setActiveTab('pipeline');

    try {
      await api.runAnalysisStream(
        activeProject.id,
        { input, selectedDocumentIds },
        {
          onStep: (step) => {
            setAgentSteps((prev) =>
              prev.map((s) => (s.agentId === step.agentId ? step : s))
            );
          },
          onComplete: async (result) => {
            setActiveAnalysis(result);
            setAgentSteps(result.agentSteps);
            const logsRes = await api.listAuditLogs();
            setAuditLogs(logsRes.logs);
          },
          onError: (msg) => {
            setAnalysisError(msg);
          },
        }
      );
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Failed to execute multi-agent pipeline.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setActiveProject(null);
    setActiveAnalysis(null);
    setProjects([]);
  };

  if (!user) {
    return (
      <>
        <LandingPage
          onOpenWorkspace={() => setAuthModalOpen(true)}
          onEnterDemoDirectly={handleEnterDemoDirectly}
        />
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(u) => setUser(u)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar Navigation (256px) */}
      <aside className="w-full border-b border-slate-200 bg-white lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r flex flex-col justify-between">
        <div>
          <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
            <button
              type="button"
              onClick={handleLogout}
              className="text-left text-base font-bold tracking-tight text-slate-900 hover:text-blue-800"
            >
              LexForge
            </button>
            <span className="font-mono text-xs text-slate-500">Workspace</span>
          </div>

          {/* Project Switcher */}
          <div className="border-b border-slate-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="project-selector"
                className="text-xs font-semibold text-slate-600"
              >
                Active Project
              </label>
              <button
                type="button"
                onClick={handleCreateNewProject}
                disabled={creatingProject}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:underline"
              >
                <Plus className="h-3 w-3" />
                <span>New</span>
              </button>
            </div>
            <select
              id="project-selector"
              value={activeProject?.id ?? ''}
              onChange={(e) => {
                const chosen = projects.find((p) => p.id === e.target.value);
                if (chosen) {
                  setActiveProject(chosen);
                  void loadProjectWorkspaceData(chosen);
                }
              }}
              className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <nav aria-label="Workspace sections" className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Footer */}
        <div className="border-t border-slate-200 p-4 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-slate-500">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Workspace Top Breadcrumb Header */}
        <header className="border-b border-slate-200 bg-white px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-500 flex items-center gap-2 min-w-0">
            <span>Projects</span>
            <span aria-hidden="true">/</span>
            <span className="truncate font-medium text-slate-900">
              {activeProject?.title ?? 'Workspace'}
            </span>
            <span aria-hidden="true">/</span>
            <span className="text-blue-800 font-medium whitespace-nowrap">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          {activeAnalysis && (
            <div className="text-xs text-slate-600 font-mono tabular-nums flex items-center gap-3 shrink-0">
              <span>
                Evidence: {activeAnalysis.verificationAudit.verifiedCount}/
                {activeAnalysis.verificationAudit.totalCitationsChecked} verified
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Conflicts:{' '}
                {
                  activeAnalysis.conflictMatrix.filter(
                    (c) => c.classification === 'DIRECT CONFLICT'
                  ).length
                }{' '}
                direct
              </span>
            </div>
          )}
        </header>

        <div className="px-6 pt-5">
          <DisclaimerBanner compact />
        </div>

        <main className="flex-1 p-6">
          {activeTab === 'intake' && activeProject && (
            <IntakeAndCorpusView
              key={activeProject.id}
              project={activeProject}
              documents={documents}
              isAnalyzing={isAnalyzing}
              onProjectSaved={(updated) => {
                setActiveProject(updated);
                setProjects((prev) =>
                  prev.map((p) => (p.id === updated.id ? updated : p))
                );
              }}
              onCorpusChanged={async () => {
                const res = await api.listCorpus(activeProject.id);
                setDocuments(res.documents);
              }}
              onRunAnalysis={handleRunAnalysis}
            />
          )}

          {activeTab === 'pipeline' && (
            <AgentPipelineView
              steps={agentSteps}
              analysis={activeAnalysis}
              isRunning={isAnalyzing}
              error={analysisError}
              onJumpToConflicts={() => setActiveTab('conflicts')}
            />
          )}

          {activeTab === 'evidence' && (
            <EvidenceExplorerView
              analysis={activeAnalysis}
              documents={documents}
              selectedDocumentIds={activeProject?.selectedDocumentIds ?? []}
            />
          )}

          {activeTab === 'conflicts' && <ConflictMatrixView analysis={activeAnalysis} />}

          {activeTab === 'architecture' && <ArchitectureView analysis={activeAnalysis} />}

          {activeTab === 'simulator' && activeProject && (
            <AmendmentSimulatorView
              project={activeProject}
              baselineAnalysis={activeAnalysis}
              simulations={simulations}
              onSimulationCreated={(sim) => {
                setSimulations((prev) => [sim, ...prev]);
                setActiveSimulation(sim);
              }}
              onInspectSimulatedReport={(sim) => {
                setActiveSimulation(sim);
                setActiveTab('report');
              }}
            />
          )}

          {activeTab === 'report' && activeProject && (
            <ReportView
              project={activeProject}
              analysis={activeSimulation ? activeSimulation.updatedAnalysis : activeAnalysis}
              simulation={activeSimulation}
            />
          )}

          {activeTab === 'validation' && (
            <TestSuiteAndAuditView
              auditLogs={auditLogs}
              onRefreshAuditLogs={async () => {
                const res = await api.listAuditLogs();
                setAuditLogs(res.logs);
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
