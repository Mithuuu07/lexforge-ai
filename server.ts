import express from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import dotenv from 'dotenv';
import { store } from './server/db/store.ts';
import {
  hashPassword,
  issueSessionToken,
  requireAuth,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/services/auth.ts';
import { parseLegalCorpusUpload } from './server/services/documentParser.ts';
import { retrieveRelevantChunks } from './server/services/legalRetrieval.ts';
import {
  executeAmendmentSimulation,
  executeMultiAgentPipeline,
} from './server/services/multiAgentOrchestrator.ts';
import { executeVerificationTestSuite } from './server/services/testSuite.ts';
import type {
  AmendmentInjectionRequest,
  ProductFeatureInput,
} from './src/types/lexforge.ts';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '4mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
});

// ----------------------------------------------------------------------------
// AUTHENTICATION ENDPOINTS
// ----------------------------------------------------------------------------
app.post('/api/auth/demo', (_req, res) => {
  const user = store.findUserByEmail('counsel@lexforge.demo');
  if (!user) {
    res.status(404).json({ error: 'Demonstration account unavailable.' });
    return;
  }
  const profile = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
  const token = issueSessionToken(profile);
  store.logAudit({
    userId: user.id,
    userEmail: user.email,
    action: 'DEMO_WORKSPACE_LOGIN',
    resourceType: 'AUTH',
    resourceId: user.id,
    details: 'Signed into demonstration counsel workspace.',
  });
  res.json({ token, user: profile });
});

app.post('/api/auth/register', (req, res) => {
  const { email, name, password } = req.body ?? {};
  if (
    typeof email !== 'string' ||
    !email.includes('@') ||
    typeof name !== 'string' ||
    name.trim().length < 2 ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    res.status(400).json({
      error: 'Provide a valid email, full name (2+ chars), and password (8+ chars).',
    });
    return;
  }

  if (store.findUserByEmail(email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const created = store.createUser(email, name, hashPassword(password), 'counsel');
  const profile = {
    id: created.id,
    email: created.email,
    name: created.name,
    role: created.role,
    createdAt: created.createdAt,
  };
  const token = issueSessionToken(profile);
  store.logAudit({
    userId: created.id,
    userEmail: created.email,
    action: 'USER_REGISTERED',
    resourceType: 'AUTH',
    resourceId: created.id,
    details: `Registered counsel account ${created.email}.`,
  });
  res.status(201).json({ token, user: profile });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = store.findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const profile = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
  const token = issueSessionToken(profile);
  store.logAudit({
    userId: user.id,
    userEmail: user.email,
    action: 'USER_LOGIN',
    resourceType: 'AUTH',
    resourceId: user.id,
    details: `Authenticated ${user.email}.`,
  });
  res.json({ token, user: profile });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

// ----------------------------------------------------------------------------
// PROJECTS ENDPOINTS
// ----------------------------------------------------------------------------
app.get('/api/projects', requireAuth, (_req: AuthenticatedRequest, res) => {
  res.json({ projects: store.listProjects() });
});

app.post('/api/projects', requireAuth, (req: AuthenticatedRequest, res) => {
  const { title, input, selectedDocumentIds } = req.body as {
    title?: string;
    input?: ProductFeatureInput;
    selectedDocumentIds?: string[];
  };

  if (!input || !input.featureName?.trim() || !input.featureDescription?.trim()) {
    res.status(400).json({ error: 'Feature name and feature description are required.' });
    return;
  }

  const project = store.createProject({
    ownerId: req.user!.id,
    title: title?.trim() || `${input.companyName || 'Untitled'} — ${input.featureName}`,
    input,
    selectedDocumentIds:
      Array.isArray(selectedDocumentIds) && selectedDocumentIds.length > 0
        ? selectedDocumentIds
        : store.listDocuments().map((d) => d.id),
  });

  store.logAudit({
    userId: req.user!.id,
    userEmail: req.user!.email,
    action: 'CREATE_PROJECT',
    resourceType: 'PROJECT',
    resourceId: project.id,
    details: `Created regulatory project "${project.title}".`,
  });

  res.status(201).json({ project });
});

app.put('/api/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const existing = store.getProject(id);
  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  const { title, input, selectedDocumentIds } = req.body as {
    title?: string;
    input?: ProductFeatureInput;
    selectedDocumentIds?: string[];
  };
  const updated = store.updateProject(id, {
    ...(title ? { title: title.trim() } : {}),
    ...(input ? { input } : {}),
    ...(Array.isArray(selectedDocumentIds) ? { selectedDocumentIds } : {}),
  });
  store.logAudit({
    userId: req.user!.id,
    userEmail: req.user!.email,
    action: 'UPDATE_PROJECT',
    resourceType: 'PROJECT',
    resourceId: id,
    details: `Updated feature specification and corpus scope for "${updated?.title}".`,
  });
  res.json({ project: updated });
});

// ----------------------------------------------------------------------------
// LEGAL CORPUS MANAGEMENT & HYBRID RETRIEVAL
// ----------------------------------------------------------------------------
app.get('/api/corpus', requireAuth, (req: AuthenticatedRequest, res) => {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
  res.json({ documents: store.listDocuments(projectId) });
});

app.get('/api/corpus/:documentId/chunks', requireAuth, (req: AuthenticatedRequest, res) => {
  const documentId = String(req.params.documentId);
  const doc = store.getDocument(documentId);
  if (!doc) {
    res.status(404).json({ error: 'Corpus document not found.' });
    return;
  }
  const chunks = store.getChunksByDocumentIds([documentId]);
  res.json({ document: doc, chunks });
});

app.post(
  '/api/corpus/upload',
  requireAuth,
  upload.single('file'),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file attached. Upload PDF, DOCX, TXT, MD, or JSON.' });
        return;
      }
      const statute = typeof req.body.statute === 'string' ? req.body.statute : req.file.originalname;
      const jurisdiction =
        typeof req.body.jurisdiction === 'string' ? req.body.jurisdiction : 'Custom Jurisdiction';
      const framework =
        typeof req.body.framework === 'string' ? req.body.framework : 'Uploaded Statute';
      const projectId =
        typeof req.body.projectId === 'string' && req.body.projectId.trim()
          ? req.body.projectId.trim()
          : null;

      const { document, chunks } = await parseLegalCorpusUpload({
        originalFilename: req.file.originalname,
        buffer: req.file.buffer,
        projectId,
        statute,
        jurisdiction,
        framework,
        uploadedBy: req.user!.email,
      });

      store.addDocumentWithChunks(document, chunks);
      store.logAudit({
        userId: req.user!.id,
        userEmail: req.user!.email,
        action: 'UPLOAD_LEGAL_CORPUS',
        resourceType: 'CORPUS',
        resourceId: document.id,
        details: `Ingested "${document.documentName}" (${document.pageCount} pages, ${document.chunkCount} statutory sections) for ${document.jurisdiction}.`,
      });

      res.status(201).json({ document, chunkCount: chunks.length });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse uploaded legal document.';
      res.status(400).json({ error: msg });
    }
  }
);

app.delete('/api/corpus/:documentId', requireAuth, (req: AuthenticatedRequest, res) => {
  const documentId = String(req.params.documentId);
  const doc = store.getDocument(documentId);
  if (!doc) {
    res.status(404).json({ error: 'Corpus document not found.' });
    return;
  }
  if (doc.isDemonstration) {
    res.status(400).json({ error: 'Demonstration corpus files are read-only reference fixtures.' });
    return;
  }
  store.deleteDocument(documentId);
  store.logAudit({
    userId: req.user!.id,
    userEmail: req.user!.email,
    action: 'DELETE_LEGAL_CORPUS',
    resourceType: 'CORPUS',
    resourceId: documentId,
    details: `Removed corpus document "${doc.documentName}".`,
  });
  res.json({ deleted: true });
});

app.post('/api/corpus/search', requireAuth, (req: AuthenticatedRequest, res) => {
  const { query, documentIds, jurisdictions, frameworks, topK } = req.body ?? {};
  if (typeof query !== 'string' || !query.trim()) {
    res.status(400).json({ error: 'Search query is required.' });
    return;
  }
  const chunks =
    Array.isArray(documentIds) && documentIds.length > 0
      ? store.getChunksByDocumentIds(documentIds)
      : store.getAllChunks();
  const hits = retrieveRelevantChunks({
    query,
    jurisdictions: Array.isArray(jurisdictions) ? jurisdictions : [],
    frameworks: Array.isArray(frameworks) ? frameworks : [],
    corpusChunks: chunks,
    topK: typeof topK === 'number' ? Math.min(30, topK) : 12,
  });
  res.json({ hits });
});

// ----------------------------------------------------------------------------
// MULTI-AGENT ANALYSIS (SSE LIVE STREAM)
// ----------------------------------------------------------------------------
app.post('/api/projects/:id/analyze', requireAuth, async (req: AuthenticatedRequest, res) => {
  const projectId = String(req.params.id);
  const project = store.getProject(projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const body = req.body as {
    input?: ProductFeatureInput;
    selectedDocumentIds?: string[];
  };
  const effectiveInput = body.input ?? project.input;
  const docIds =
    Array.isArray(body.selectedDocumentIds) && body.selectedDocumentIds.length > 0
      ? body.selectedDocumentIds
      : project.selectedDocumentIds;

  if (body.input || body.selectedDocumentIds) {
    store.updateProject(projectId, {
      input: effectiveInput,
      selectedDocumentIds: docIds,
    });
  }

  const corpusChunks = store.getChunksByDocumentIds(docIds);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await executeMultiAgentPipeline({
      projectId,
      input: effectiveInput,
      corpusChunks,
      onProgress: (step) => sendEvent('agent_progress', step),
    });

    store.saveAnalysis(result);
    store.logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      action: 'RUN_MULTI_AGENT_ANALYSIS',
      resourceType: 'ANALYSIS',
      resourceId: result.id,
      details: `Completed 8-agent analysis (${result.verificationAudit.verifiedCount}/${result.verificationAudit.totalCitationsChecked} verified citations, ${result.conflictMatrix.length} conflict evaluations).`,
    });

    sendEvent('analysis_complete', result);
    res.end();
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Multi-agent compliance analysis failed.';
    sendEvent('analysis_error', { error: message });
    res.end();
  }
});

app.get('/api/projects/:id/analyses', requireAuth, (req: AuthenticatedRequest, res) => {
  const projectId = String(req.params.id);
  res.json({ analyses: store.listAnalysesForProject(projectId) });
});

// ----------------------------------------------------------------------------
// REGULATORY AMENDMENT SIMULATOR (AGENT 7)
// ----------------------------------------------------------------------------
app.post(
  '/api/projects/:id/simulate-amendment',
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    try {
      const projectId = String(req.params.id);
      const project = store.getProject(projectId);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const payload = req.body as AmendmentInjectionRequest;
      if (
        !payload.jurisdiction ||
        !payload.statute ||
        !payload.sectionNumber ||
        !payload.proposedAmendedText?.trim()
      ) {
        res.status(400).json({
          error:
            'Jurisdiction, statute, section number, and proposed amended statutory text are required.',
        });
        return;
      }

      const baseline =
        (payload.baselineAnalysisId
          ? store.getAnalysis(payload.baselineAnalysisId)
          : undefined) ?? store.listAnalysesForProject(projectId).find((a) => !a.isHypotheticalSimulation);

      if (!baseline) {
        res.status(400).json({
          error: 'Run a baseline multi-agent compliance analysis before simulating an amendment.',
        });
        return;
      }

      const baseChunks = store.getChunksByDocumentIds(project.selectedDocumentIds);
      const simResult = await executeAmendmentSimulation({
        projectId,
        input: project.input,
        baselineAnalysis: baseline,
        baseCorpusChunks: baseChunks,
        amendment: {
          ...payload,
          projectId,
          baselineAnalysisId: baseline.id,
        },
      });

      store.saveAnalysis(simResult.updatedAnalysis);
      store.saveSimulation(simResult);
      store.logAudit({
        userId: req.user!.id,
        userEmail: req.user!.email,
        action: 'SIMULATE_HYPOTHETICAL_AMENDMENT',
        resourceType: 'SIMULATION',
        resourceId: simResult.id,
        details: `Simulated hypothetical amendment to ${payload.framework} ${payload.sectionNumber} (${payload.jurisdiction}).`,
      });

      res.status(201).json({ simulation: simResult });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Amendment simulation failed.';
      res.status(500).json({ error: msg });
    }
  }
);

app.get('/api/projects/:id/simulations', requireAuth, (req: AuthenticatedRequest, res) => {
  const projectId = String(req.params.id);
  res.json({ simulations: store.listSimulationsForProject(projectId) });
});

// ----------------------------------------------------------------------------
// AUDIT LOGS, REPORT EXPORT AUDIT, AND TEST SUITE
// ----------------------------------------------------------------------------
app.get('/api/audit-logs', requireAuth, (_req: AuthenticatedRequest, res) => {
  res.json({ logs: store.listAuditLogs(150) });
});

app.post('/api/audit/export', requireAuth, (req: AuthenticatedRequest, res) => {
  const { format, analysisId } = req.body ?? {};
  store.logAudit({
    userId: req.user!.id,
    userEmail: req.user!.email,
    action: `EXPORT_REPORT_${String(format || 'JSON').toUpperCase()}`,
    resourceType: 'EXPORT',
    resourceId: String(analysisId || 'unknown'),
    details: `Exported compliance engineering report (${String(format || 'JSON')}).`,
  });
  res.json({ logged: true });
});

app.post('/api/tests/run', requireAuth, (req: AuthenticatedRequest, res) => {
  const summary = executeVerificationTestSuite(store.getAllChunks());
  store.logAudit({
    userId: req.user!.id,
    userEmail: req.user!.email,
    action: 'RUN_VERIFICATION_SUITE',
    resourceType: 'TESTS',
    resourceId: `suite_${Date.now()}`,
    details: `Executed automated verification suite: ${summary.passed}/${summary.total} tests passed.`,
  });
  res.json(summary);
});

// ----------------------------------------------------------------------------
// VITE MIDDLEWARE (DEV) OR STATIC ASSETS (PROD)
// ----------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LexForge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
