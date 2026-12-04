import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  AmendmentSimulationResult,
  AuditLogEntry,
  ComplianceAnalysisResult,
  CorpusDocument,
  ProjectRecord,
  StatutoryChunk,
  UserProfile,
} from '../../src/types/lexforge.ts';
import { DEMO_CHUNKS, DEMO_DOCUMENTS, SAMPLE_PRODUCT_FEATURE } from './seedCorpus.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface DatabaseState {
  users: StoredUser[];
  projects: ProjectRecord[];
  documents: CorpusDocument[];
  chunks: StatutoryChunk[];
  analyses: ComplianceAnalysisResult[];
  simulations: AmendmentSimulationResult[];
  auditLogs: AuditLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'lexforge-store.json');

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function createInitialState(): DatabaseState {
  const demoUserId = 'user_demo_counsel';
  const demoProjectId = 'proj_aegismed_demo';

  return {
    users: [
      {
        id: demoUserId,
        email: 'counsel@lexforge.demo',
        name: 'Lead Compliance Architect (Demo)',
        role: 'admin',
        passwordHash: hashPassword('LexForgeDemo2026!'),
        createdAt: new Date().toISOString(),
      },
    ],
    projects: [
      {
        id: demoProjectId,
        ownerId: demoUserId,
        title: 'AegisMed Cross-Border AI Clinical Triage (Demo)',
        input: SAMPLE_PRODUCT_FEATURE,
        selectedDocumentIds: DEMO_DOCUMENTS.map((d) => d.id),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    documents: [...DEMO_DOCUMENTS],
    chunks: [...DEMO_CHUNKS],
    analyses: [],
    simulations: [],
    auditLogs: [
      {
        id: 'audit_init_001',
        userId: demoUserId,
        userEmail: 'counsel@lexforge.demo',
        action: 'SEED_DEMONSTRATION_CORPUS',
        resourceType: 'CORPUS',
        resourceId: 'demo-corpus-bundle',
        details: 'Initialized 5 demonstration statutory corpus documents (22 indexed sections) and sample project.',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

class LexForgeStore {
  private state: DatabaseState;

  constructor() {
    this.state = this.load();
  }

  private load(): DatabaseState {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialState();
      this.persist(initial);
      return initial;
    }
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (!parsed.documents || parsed.documents.length === 0) {
        parsed.documents = [...DEMO_DOCUMENTS];
        parsed.chunks = [...DEMO_CHUNKS];
      }
      return parsed;
    } catch {
      const initial = createInitialState();
      this.persist(initial);
      return initial;
    }
  }

  private persist(nextState: DatabaseState = this.state): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  // Users
  findUserByEmail(email: string): StoredUser | undefined {
    return this.state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  findUserById(id: string): StoredUser | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  createUser(email: string, name: string, passwordHash: string, role: UserProfile['role'] = 'counsel'): StoredUser {
    const user: StoredUser = {
      id: `user_${crypto.randomUUID().slice(0, 12)}`,
      email: email.trim().toLowerCase(),
      name: name.trim(),
      role,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    this.state.users.push(user);
    this.persist();
    return user;
  }

  // Projects
  listProjects(): ProjectRecord[] {
    return [...this.state.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getProject(id: string): ProjectRecord | undefined {
    return this.state.projects.find((p) => p.id === id);
  }

  createProject(project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>): ProjectRecord {
    const now = new Date().toISOString();
    const record: ProjectRecord = {
      ...project,
      id: `proj_${crypto.randomUUID().slice(0, 10)}`,
      createdAt: now,
      updatedAt: now,
    };
    this.state.projects.push(record);
    this.persist();
    return record;
  }

  updateProject(id: string, patch: Partial<ProjectRecord>): ProjectRecord | undefined {
    const idx = this.state.projects.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    const updated: ProjectRecord = {
      ...this.state.projects[idx],
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    };
    this.state.projects[idx] = updated;
    this.persist();
    return updated;
  }

  // Corpus Documents & Chunks
  listDocuments(projectId?: string): CorpusDocument[] {
    if (!projectId) {
      return [...this.state.documents];
    }
    return this.state.documents.filter((d) => d.projectId === null || d.projectId === projectId);
  }

  getDocument(id: string): CorpusDocument | undefined {
    return this.state.documents.find((d) => d.id === id);
  }

  addDocumentWithChunks(doc: CorpusDocument, chunks: StatutoryChunk[]): void {
    this.state.documents.push(doc);
    this.state.chunks.push(...chunks);
    this.persist();
  }

  deleteDocument(id: string): boolean {
    const target = this.state.documents.find((d) => d.id === id);
    if (!target || target.isDemonstration) return false;
    this.state.documents = this.state.documents.filter((d) => d.id !== id);
    this.state.chunks = this.state.chunks.filter((c) => c.documentId !== id);
    this.persist();
    return true;
  }

  getChunksByDocumentIds(documentIds: string[]): StatutoryChunk[] {
    if (!documentIds.length) return [];
    const allowed = new Set(documentIds);
    return this.state.chunks.filter((c) => allowed.has(c.documentId));
  }

  getAllChunks(): StatutoryChunk[] {
    return [...this.state.chunks];
  }

  // Analyses
  saveAnalysis(analysis: ComplianceAnalysisResult): void {
    this.state.analyses.push(analysis);
    const projIdx = this.state.projects.findIndex((p) => p.id === analysis.projectId);
    if (projIdx !== -1 && !analysis.isHypotheticalSimulation) {
      this.state.projects[projIdx] = {
        ...this.state.projects[projIdx],
        latestAnalysisId: analysis.id,
        updatedAt: new Date().toISOString(),
      };
    }
    this.persist();
  }

  getAnalysis(id: string): ComplianceAnalysisResult | undefined {
    return this.state.analyses.find((a) => a.id === id);
  }

  listAnalysesForProject(projectId: string): ComplianceAnalysisResult[] {
    return this.state.analyses
      .filter((a) => a.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // Amendment Simulations
  saveSimulation(sim: AmendmentSimulationResult): void {
    this.state.simulations.push(sim);
    this.persist();
  }

  listSimulationsForProject(projectId: string): AmendmentSimulationResult[] {
    return this.state.simulations
      .filter((s) => s.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // Audit Logs
  logAudit(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): AuditLogEntry {
    const record: AuditLogEntry = {
      ...entry,
      id: `audit_${crypto.randomUUID().slice(0, 10)}`,
      createdAt: new Date().toISOString(),
    };
    this.state.auditLogs.unshift(record);
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 500);
    }
    this.persist();
    return record;
  }

  listAuditLogs(limit = 100): AuditLogEntry[] {
    return this.state.auditLogs.slice(0, limit);
  }
}

export const store = new LexForgeStore();
