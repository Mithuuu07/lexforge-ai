import type {
  AgentExecutionStep,
  AmendmentInjectionRequest,
  AmendmentSimulationResult,
  AuditLogEntry,
  ComplianceAnalysisResult,
  CorpusDocument,
  ProductFeatureInput,
  ProjectRecord,
  StatutoryChunk,
  TestCaseResult,
  UserProfile,
} from '../types/lexforge';
import type { RankedChunk } from '../../server/services/legalRetrieval';

// Session token is held strictly in JS memory (never localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let parsed: unknown = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { error: text || `HTTP ${res.status}` };
  }

  if (!res.ok) {
    const errMsg =
      typeof parsed === 'object' && parsed !== null && 'error' in parsed
        ? String((parsed as { error: unknown }).error)
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }
  return parsed as T;
}

export const api = {
  // Auth
  demoLogin: () =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
    }),
  login: (email: string, password: string) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, name: string, password: string) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, name, password }),
    }),
  me: () => apiRequest<{ user: UserProfile }>('/api/auth/me'),

  // Projects
  listProjects: () => apiRequest<{ projects: ProjectRecord[] }>('/api/projects'),
  createProject: (payload: {
    title: string;
    input: ProductFeatureInput;
    selectedDocumentIds: string[];
  }) =>
    apiRequest<{ project: ProjectRecord }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProject: (
    id: string,
    payload: {
      title?: string;
      input?: ProductFeatureInput;
      selectedDocumentIds?: string[];
    }
  ) =>
    apiRequest<{ project: ProjectRecord }>(`/api/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Corpus
  listCorpus: (projectId?: string) =>
    apiRequest<{ documents: CorpusDocument[] }>(
      projectId ? `/api/corpus?projectId=${encodeURIComponent(projectId)}` : '/api/corpus'
    ),
  getDocumentChunks: (documentId: string) =>
    apiRequest<{ document: CorpusDocument; chunks: StatutoryChunk[] }>(
      `/api/corpus/${documentId}/chunks`
    ),
  uploadCorpus: (formData: FormData) =>
    apiRequest<{ document: CorpusDocument; chunkCount: number }>('/api/corpus/upload', {
      method: 'POST',
      body: formData,
    }),
  deleteCorpus: (documentId: string) =>
    apiRequest<{ deleted: boolean }>(`/api/corpus/${documentId}`, {
      method: 'DELETE',
    }),
  searchCorpus: (payload: {
    query: string;
    documentIds?: string[];
    jurisdictions?: string[];
    frameworks?: string[];
  }) =>
    apiRequest<{ hits: RankedChunk[] }>('/api/corpus/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Analyses & SSE Streaming
  listAnalyses: (projectId: string) =>
    apiRequest<{ analyses: ComplianceAnalysisResult[] }>(`/api/projects/${projectId}/analyses`),

  async runAnalysisStream(
    projectId: string,
    payload: { input: ProductFeatureInput; selectedDocumentIds: string[] },
    handlers: {
      onStep: (step: AgentExecutionStep) => void;
      onComplete: (result: ComplianceAnalysisResult) => void;
      onError: (message: string) => void;
    }
  ): Promise<void> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (inMemoryToken) {
      headers.Authorization = `Bearer ${inMemoryToken}`;
    }

    const response = await fetch(`/api/projects/${projectId}/analyze`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok || !response.body) {
      const text = await response.text();
      throw new Error(text || `Failed to start analysis (${response.status})`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() ?? '';

      for (const rawEvent of chunks) {
        const lines = rawEvent.split('\n');
        let eventName = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLine += line.slice(5).trim();
          }
        }
        if (!dataLine) continue;
        const parsed = JSON.parse(dataLine);
        if (eventName === 'agent_progress') {
          handlers.onStep(parsed as AgentExecutionStep);
        } else if (eventName === 'analysis_complete') {
          handlers.onComplete(parsed as ComplianceAnalysisResult);
        } else if (eventName === 'analysis_error') {
          handlers.onError(parsed?.error || 'Analysis failed.');
        }
      }
    }
  },

  // Amendment Simulator
  simulateAmendment: (projectId: string, payload: AmendmentInjectionRequest) =>
    apiRequest<{ simulation: AmendmentSimulationResult }>(
      `/api/projects/${projectId}/simulate-amendment`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  listSimulations: (projectId: string) =>
    apiRequest<{ simulations: AmendmentSimulationResult[] }>(
      `/api/projects/${projectId}/simulations`
    ),

  // Audit & Tests
  listAuditLogs: () => apiRequest<{ logs: AuditLogEntry[] }>('/api/audit-logs'),
  logExport: (format: 'PDF' | 'JSON', analysisId: string) =>
    apiRequest<{ logged: boolean }>('/api/audit/export', {
      method: 'POST',
      body: JSON.stringify({ format, analysisId }),
    }),
  runTestSuite: () =>
    apiRequest<{
      total: number;
      passed: number;
      failed: number;
      results: TestCaseResult[];
    }>('/api/tests/run', { method: 'POST' }),
};
