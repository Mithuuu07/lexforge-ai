import crypto from 'crypto';
import { ThinkingLevel, Type } from '@google/genai';
import type {
  AgentExecutionStep,
  AgentId,
  AmendmentInjectionRequest,
  AmendmentSimulationResult,
  ComplianceAnalysisResult,
  ComplianceArchitectureOutput,
  ConflictMatrixEntry,
  LegalEvidenceItem,
  PolicyAndReportOutput,
  ProductFeatureInput,
  RegulatoryObligationItem,
  RequirementAnalysisOutput,
  StatutoryChunk,
} from '../../src/types/lexforge.ts';
import { GEMINI_MODEL, generateStructuredJson } from './geminiClient.ts';
import { retrieveRelevantChunks } from './legalRetrieval.ts';
import { runProgrammaticVerificationAudit } from './citationVerifier.ts';

export type AgentProgressCallback = (step: AgentExecutionStep) => void;

function makeStep(
  agentId: AgentId,
  agentName: string,
  roleTitle: string,
  status: AgentExecutionStep['status'],
  summary: string,
  extra?: Partial<AgentExecutionStep>
): AgentExecutionStep {
  return {
    agentId,
    agentName,
    roleTitle,
    status,
    summary,
    ...extra,
  };
}

// ============================================================================
// AGENT 1: REQUIREMENT ANALYSIS AGENT
// ============================================================================
async function runAgent1RequirementAnalysis(
  input: ProductFeatureInput
): Promise<RequirementAnalysisOutput> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      dataFlows: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            source: { type: Type.STRING },
            destination: { type: Type.STRING },
            dataCategories: { type: Type.ARRAY, items: { type: Type.STRING } },
            crossBorder: { type: Type.BOOLEAN },
            mechanism: { type: Type.STRING },
          },
          required: ['id', 'source', 'destination', 'dataCategories', 'crossBorder', 'mechanism'],
        },
      },
      processingActivities: { type: Type.ARRAY, items: { type: Type.STRING } },
      affectedUserGroups: { type: Type.ARRAY, items: { type: Type.STRING } },
      jurisdictionsInScope: { type: Type.ARRAY, items: { type: Type.STRING } },
      complianceTriggers: { type: Type.ARRAY, items: { type: Type.STRING } },
      assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: [
      'dataFlows',
      'processingActivities',
      'affectedUserGroups',
      'jurisdictionsInScope',
      'complianceTriggers',
      'assumptions',
    ],
  };

  return generateStructuredJson<RequirementAnalysisOutput>({
    thinkingLevel: ThinkingLevel.LOW,
    systemInstruction:
      'You are Agent 1 (Requirement Analysis Agent) in LexForge. Decompose the proposed product feature into concrete data flows, processing activities, affected user groups, jurisdictions, compliance triggers, and explicit assumptions. Never invent statutory citations.',
    prompt: `Analyze this proposed product feature specification:\n${JSON.stringify(input, null, 2)}`,
    responseSchema: schema,
  });
}

// ============================================================================
// AGENT 2: LEGAL RETRIEVAL AGENT (HYBRID SEARCH + STRICT GROUNDING)
// ============================================================================
async function runAgent2LegalRetrieval(params: {
  input: ProductFeatureInput;
  reqAnalysis: RequirementAnalysisOutput;
  corpusChunks: StatutoryChunk[];
}): Promise<{
  evidence: LegalEvidenceItem[];
  missingEvidenceRequests: string[];
}> {
  const queryText = [
    params.input.featureName,
    params.input.featureDescription,
    params.input.dataTypes.join(' '),
    params.input.regulatoryFrameworks.join(' '),
    params.reqAnalysis.complianceTriggers.join(' '),
    params.reqAnalysis.processingActivities.join(' '),
    'erasure deletion breach notification cross-border transfer retention consent security audit',
  ].join(' ');

  const ranked = retrieveRelevantChunks({
    query: queryText,
    jurisdictions: params.input.jurisdictions,
    frameworks: params.input.regulatoryFrameworks,
    corpusChunks: params.corpusChunks,
    topK: 16,
  });

  // Check for jurisdictions/frameworks requested by user that have ZERO matching documents in corpus
  const missingEvidenceRequests: string[] = [];
  for (const j of params.input.jurisdictions) {
    const hasDoc = params.corpusChunks.some(
      (c) =>
        c.jurisdiction.toLowerCase().includes(j.toLowerCase()) ||
        j.toLowerCase().includes(c.jurisdiction.toLowerCase()) ||
        (j.toLowerCase().includes('united states') && c.jurisdiction.toLowerCase().includes('united states'))
    );
    if (!hasDoc) {
      missingEvidenceRequests.push(
        `NOT VERIFIED – INSUFFICIENT SOURCE EVIDENCE: No statutory documents found in the active corpus for jurisdiction "${j}". Upload official statutory text (PDF/DOCX/TXT) for ${j}.`
      );
    }
  }
  for (const f of params.input.regulatoryFrameworks) {
    const hasFramework = params.corpusChunks.some(
      (c) =>
        c.framework.toLowerCase().includes(f.toLowerCase()) ||
        f.toLowerCase().includes(c.framework.toLowerCase()) ||
        c.statute.toLowerCase().includes(f.toLowerCase())
    );
    if (!hasFramework) {
      missingEvidenceRequests.push(
        `NOT VERIFIED – INSUFFICIENT SOURCE EVIDENCE: No corpus source document covers framework "${f}". Upload the primary legal text for "${f}".`
      );
    }
  }

  if (ranked.length === 0) {
    return {
      evidence: [],
      missingEvidenceRequests: [
        ...missingEvidenceRequests,
        'Active legal corpus returned zero statutory sections. Upload at least one regulatory corpus document.',
      ],
    };
  }

  const chunkSummaries = ranked.map((r, idx) => ({
    index: idx,
    chunkId: r.chunk.id,
    documentName: r.chunk.documentName,
    statute: r.chunk.statute,
    jurisdiction: r.chunk.jurisdiction,
    framework: r.chunk.framework,
    sectionNumber: r.chunk.sectionNumber,
    pageNumber: r.chunk.pageNumber,
    retrievalScore: r.score,
    content: r.chunk.content,
    isHypothetical: Boolean(r.chunk.isHypotheticalAmendment),
  }));

  const interpSchema = {
    type: Type.OBJECT,
    properties: {
      interpretations: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            chunkId: { type: Type.STRING },
            aiInterpretation: { type: Type.STRING },
            relevanceReason: { type: Type.STRING },
          },
          required: ['chunkId', 'aiInterpretation', 'relevanceReason'],
        },
      },
    },
    required: ['interpretations'],
  };

  const interpResult = await generateStructuredJson<{
    interpretations: Array<{ chunkId: string; aiInterpretation: string; relevanceReason: string }>;
  }>({
    thinkingLevel: ThinkingLevel.LOW,
    systemInstruction:
      'You are Agent 2 (Legal Retrieval Agent). For each retrieved statutory chunk, provide a concise, plain-language AI engineering interpretation and state why it is relevant to the product feature. Do NOT alter or paraphrase the statutory quote itself; clearly frame your output as AI interpretation.',
    prompt: `Product Feature: ${params.input.featureName}\nDescription: ${params.input.featureDescription}\n\nRetrieved Statutory Chunks:\n${JSON.stringify(chunkSummaries, null, 2)}`,
    responseSchema: interpSchema,
  });

  const interpMap = new Map(interpResult.interpretations.map((i) => [i.chunkId, i]));

  const evidence: LegalEvidenceItem[] = ranked.map((r, i) => {
    const interp = interpMap.get(r.chunk.id);
    return {
      evidenceId: `EV-${String(i + 1).padStart(2, '0')}`,
      chunkId: r.chunk.id,
      documentId: r.chunk.documentId,
      documentName: r.chunk.documentName,
      statute: r.chunk.statute,
      jurisdiction: r.chunk.jurisdiction,
      framework: r.chunk.framework,
      sectionNumber: r.chunk.sectionNumber,
      pageNumber: r.chunk.pageNumber,
      // Anchor verbatimQuote strictly to actual corpus chunk content (never LLM rewritten)
      verbatimQuote: r.chunk.content,
      aiInterpretation:
        interp?.aiInterpretation ??
        'Requires legal review to map statutory requirements to system controls.',
      relevanceReason:
        interp?.relevanceReason ??
        `Matched terms: ${r.matchedTerms.join(', ') || 'jurisdiction/framework scope'}`,
      retrievalScore: r.score,
      verificationStatus: 'VERIFIED',
      verificationNotes: 'Pending independent Agent 8 verification.',
      isHypothetical: r.chunk.isHypotheticalAmendment,
    };
  });

  return { evidence, missingEvidenceRequests };
}

// ============================================================================
// AGENT 3: REGULATORY MAPPING AGENT
// ============================================================================
async function runAgent3RegulatoryMapping(params: {
  input: ProductFeatureInput;
  reqAnalysis: RequirementAnalysisOutput;
  evidence: LegalEvidenceItem[];
}): Promise<RegulatoryObligationItem[]> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      obligations: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            obligationId: { type: Type.STRING },
            jurisdiction: { type: Type.STRING },
            framework: { type: Type.STRING },
            statuteAndSection: { type: Type.STRING },
            obligationType: {
              type: Type.STRING,
              enum: ['OBLIGATION', 'RESTRICTION', 'PERMISSION', 'MANDATORY_RIGHT'],
            },
            summary: { type: Type.STRING },
            affectedFeatureComponent: { type: Type.STRING },
            mandatoryNonNegotiable: { type: Type.BOOLEAN },
            supportingEvidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            aiInterpretationNote: { type: Type.STRING },
          },
          required: [
            'obligationId',
            'jurisdiction',
            'framework',
            'statuteAndSection',
            'obligationType',
            'summary',
            'affectedFeatureComponent',
            'mandatoryNonNegotiable',
            'supportingEvidenceIds',
            'aiInterpretationNote',
          ],
        },
      },
    },
    required: ['obligations'],
  };

  const evidenceContext = params.evidence.map((e) => ({
    evidenceId: e.evidenceId,
    jurisdiction: e.jurisdiction,
    framework: e.framework,
    statuteAndSection: `${e.statute} — ${e.sectionNumber}`,
    verbatimQuote: e.verbatimQuote,
    isHypothetical: Boolean(e.isHypothetical),
  }));

  const res = await generateStructuredJson<{
    obligations: Array<Omit<RegulatoryObligationItem, 'verificationStatus'>>;
  }>({
    thinkingLevel: ThinkingLevel.MEDIUM,
    systemInstruction:
      'You are Agent 3 (Regulatory Mapping Agent). Map the proposed feature against ONLY the provided verified evidence items. Every obligation MUST reference valid supportingEvidenceIds from the input (e.g. "EV-01"). Mark mandatory rights (erasure, breach notification deadlines, consent withdrawal, human oversight) with mandatoryNonNegotiable: true. Never invent statutes or section numbers not in the provided evidence.',
    prompt: `Feature: ${params.input.featureName}\nData Flows: ${JSON.stringify(params.reqAnalysis.dataFlows)}\n\nVerified Evidence Corpus:\n${JSON.stringify(evidenceContext, null, 2)}`,
    responseSchema: schema,
  });

  return res.obligations.map((o) => ({
    ...o,
    verificationStatus: 'VERIFIED',
  }));
}

// ============================================================================
// AGENT 4: CONFLICT DETECTION AGENT
// ============================================================================
async function runAgent4ConflictDetection(params: {
  input: ProductFeatureInput;
  reqAnalysis: RequirementAnalysisOutput;
  evidence: LegalEvidenceItem[];
  obligations: RegulatoryObligationItem[];
}): Promise<ConflictMatrixEntry[]> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      conflicts: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            conflictId: { type: Type.STRING },
            jurisdictionA: { type: Type.STRING },
            frameworkA: { type: Type.STRING },
            statuteAndSectionA: { type: Type.STRING },
            evidenceIdA: { type: Type.STRING },
            jurisdictionB: { type: Type.STRING },
            frameworkB: { type: Type.STRING },
            statuteAndSectionB: { type: Type.STRING },
            evidenceIdB: { type: Type.STRING },
            classification: {
              type: Type.STRING,
              enum: ['DIRECT CONFLICT', 'POTENTIAL CONFLICT', 'NO CONFLICT', 'INSUFFICIENT EVIDENCE'],
            },
            natureOfConflict: { type: Type.STRING },
            whyIncompatible: { type: Type.STRING },
            legalEvidenceSummary: { type: Type.STRING },
            confidenceScore: { type: Type.NUMBER },
            proposedTechnicalResolution: { type: Type.STRING },
            remainingLegalUncertainty: { type: Type.STRING },
          },
          required: [
            'conflictId',
            'jurisdictionA',
            'frameworkA',
            'statuteAndSectionA',
            'evidenceIdA',
            'jurisdictionB',
            'frameworkB',
            'statuteAndSectionB',
            'evidenceIdB',
            'classification',
            'natureOfConflict',
            'whyIncompatible',
            'legalEvidenceSummary',
            'confidenceScore',
            'proposedTechnicalResolution',
            'remainingLegalUncertainty',
          ],
        },
      },
    },
    required: ['conflicts'],
  };

  const evidenceContext = params.evidence.map((e) => ({
    evidenceId: e.evidenceId,
    jurisdiction: e.jurisdiction,
    framework: e.framework,
    statuteAndSection: `${e.statute} — ${e.sectionNumber}`,
    pageNumber: e.pageNumber,
    verbatimQuote: e.verbatimQuote,
    isHypothetical: Boolean(e.isHypothetical),
  }));

  const res = await generateStructuredJson<{
    conflicts: Array<Omit<ConflictMatrixEntry, 'verbatimQuoteA' | 'verbatimQuoteB' | 'verificationStatus'>>;
  }>({
    thinkingLevel: ThinkingLevel.HIGH,
    systemInstruction: `You are Agent 4 (Conflict Detection Agent). Compare retrieved statutory provisions across jurisdictions and frameworks.
CRITICAL ZERO-HALLUCINATION RULES:
1. Only cite evidenceIdA and evidenceIdB from the provided evidence list.
2. Do NOT manufacture a conflict if two provisions can simultaneously be satisfied (e.g., applying the stricter 72-hour breach deadline satisfies both a 72-hour and a 60-day obligation -> classify as NO CONFLICT or POTENTIAL CONFLICT if operational ambiguity exists, NOT DIRECT CONFLICT).
3. Identify genuine DIRECT CONFLICTS or POTENTIAL CONFLICTS when provisions create opposing mandates (e.g., mandatory long-term immutable audit/documentation retention vs. mandatory erasure without undue delay upon consent withdrawal; cross-border transfer prohibitions/localization vs. centralized analytics sync; bias testing retention of special category data vs. strict data minimization/consent withdrawal).
4. NEVER propose a technical resolution that bypasses, weakens, or delays mandatory statutory rights (erasure, breach notification deadlines, consent withdrawal). Always propose privacy-preserving engineering solutions (e.g., cryptographic erasure, decoupled pseudonymized audit ledgers, regional data pods).`,
    prompt: `Product Feature: ${params.input.featureName}\nDescription: ${params.input.featureDescription}\nExisting Architecture: ${params.input.existingArchitecture}\n\nObligations:\n${JSON.stringify(params.obligations, null, 2)}\n\nEvidence:\n${JSON.stringify(evidenceContext, null, 2)}`,
    responseSchema: schema,
  });

  const evidenceMap = new Map(params.evidence.map((e) => [e.evidenceId, e]));

  return res.conflicts.map((c, idx) => {
    const evA = evidenceMap.get(c.evidenceIdA);
    const evB = evidenceMap.get(c.evidenceIdB);
    return {
      ...c,
      conflictId: c.conflictId || `CONF-${String(idx + 1).padStart(2, '0')}`,
      jurisdictionA: evA?.jurisdiction ?? c.jurisdictionA,
      frameworkA: evA?.framework ?? c.frameworkA,
      statuteAndSectionA: evA ? `${evA.statute} — ${evA.sectionNumber} (p. ${evA.pageNumber})` : c.statuteAndSectionA,
      verbatimQuoteA: evA?.verbatimQuote ?? 'NOT VERIFIED – INSUFFICIENT SOURCE EVIDENCE',
      jurisdictionB: evB?.jurisdiction ?? c.jurisdictionB,
      frameworkB: evB?.framework ?? c.frameworkB,
      statuteAndSectionB: evB ? `${evB.statute} — ${evB.sectionNumber} (p. ${evB.pageNumber})` : c.statuteAndSectionB,
      verbatimQuoteB: evB?.verbatimQuote ?? 'NOT VERIFIED – INSUFFICIENT SOURCE EVIDENCE',
      confidenceScore: Math.max(0, Math.min(1, Number(c.confidenceScore ?? 0.75))),
      verificationStatus: evA && evB ? 'VERIFIED' : 'NOT_VERIFIED_INSUFFICIENT_EVIDENCE',
    };
  });
}

// ============================================================================
// AGENT 5: COMPLIANCE ARCHITECT AGENT
// ============================================================================
async function runAgent5ComplianceArchitect(params: {
  input: ProductFeatureInput;
  reqAnalysis: RequirementAnalysisOutput;
  evidence: LegalEvidenceItem[];
  conflicts: ConflictMatrixEntry[];
}): Promise<ComplianceArchitectureOutput> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      nodes: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            label: { type: Type.STRING },
            layer: {
              type: Type.STRING,
              enum: ['client', 'edge', 'compute', 'storage', 'governance', 'external'],
            },
            region: { type: Type.STRING },
            controls: { type: Type.ARRAY, items: { type: Type.STRING } },
            linkedEvidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['id', 'label', 'layer', 'region', 'controls', 'linkedEvidenceIds'],
        },
      },
      edges: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            from: { type: Type.STRING },
            to: { type: Type.STRING },
            protocol: { type: Type.STRING },
            dataCarried: { type: Type.STRING },
            transferControl: { type: Type.STRING },
          },
          required: ['id', 'from', 'to', 'protocol', 'dataCarried', 'transferControl'],
        },
      },
      controls: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            domain: {
              type: Type.STRING,
              enum: [
                'Data Storage & Localization',
                'Cross-Border Transfer Controls',
                'Role-Based Access Control',
                'Encryption & Key Management',
                'Audit Logging',
                'Data Retention & Deletion',
                'Breach Notification Workflow',
                'User Rights Management',
                'Compliance Monitoring',
              ],
            },
            recommendation: { type: Type.STRING },
            implementationDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
            linkedEvidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['domain', 'recommendation', 'implementationDetails', 'linkedEvidenceIds'],
        },
      },
    },
    required: ['nodes', 'edges', 'controls'],
  };

  const evidenceSummary = params.evidence.map((e) => ({
    evidenceId: e.evidenceId,
    jurisdiction: e.jurisdiction,
    framework: e.framework,
    sectionNumber: e.sectionNumber,
    summary: e.aiInterpretation,
  }));

  const raw = await generateStructuredJson<{
    nodes: ComplianceArchitectureOutput['nodes'];
    edges: ComplianceArchitectureOutput['edges'];
    controls: Array<Omit<ComplianceArchitectureOutput['controls'][number], 'verificationStatus'>>;
  }>({
    thinkingLevel: ThinkingLevel.MEDIUM,
    systemInstruction: `You are Agent 5 (Compliance Architect Agent). Design a technically defensible, privacy-preserving system architecture resolving all detected conflicts.
Include 6-9 system architecture nodes across layers (client, edge, compute, storage, governance, external), directed edges showing cross-border transfer controls, and ALL 9 mandatory control domains:
- Data Storage & Localization
- Cross-Border Transfer Controls
- Role-Based Access Control
- Encryption & Key Management
- Audit Logging
- Data Retention & Deletion
- Breach Notification Workflow
- User Rights Management
- Compliance Monitoring
CRITICAL: Every control and node MUST reference valid linkedEvidenceIds (e.g., "EV-01"). NEVER recommend disabling, delaying, or weakening erasure, consent withdrawal, or breach notification deadlines.`,
    prompt: `Feature: ${JSON.stringify(params.input)}\nConflicts: ${JSON.stringify(params.conflicts)}\nEvidence IDs:\n${JSON.stringify(evidenceSummary, null, 2)}`,
    responseSchema: schema,
  });

  return {
    nodes: raw.nodes,
    edges: raw.edges,
    controls: raw.controls.map((c) => ({
      ...c,
      verificationStatus: c.linkedEvidenceIds.length > 0 ? 'VERIFIED' : 'NOT_VERIFIED_INSUFFICIENT_EVIDENCE',
    })),
    mandatoryRightsChecks: [],
  };
}

// ============================================================================
// AGENT 6: POLICY GENERATION AGENT
// ============================================================================
async function runAgent6PolicyGeneration(params: {
  input: ProductFeatureInput;
  evidence: LegalEvidenceItem[];
  obligations: RegulatoryObligationItem[];
  conflicts: ConflictMatrixEntry[];
  architecture: ComplianceArchitectureOutput;
}): Promise<PolicyAndReportOutput> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      executiveSummary: { type: Type.STRING },
      riskAssessment: {
        type: Type.OBJECT,
        properties: {
          overallRiskLevel: { type: Type.STRING, enum: ['CRITICAL', 'HIGH', 'MODERATE', 'LOW'] },
          riskDrivers: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                driver: { type: Type.STRING },
                severity: { type: Type.STRING, enum: ['CRITICAL', 'HIGH', 'MODERATE', 'LOW'] },
                linkedConflictOrObligationId: { type: Type.STRING },
                mitigation: { type: Type.STRING },
              },
              required: ['driver', 'severity', 'linkedConflictOrObligationId', 'mitigation'],
            },
          },
        },
        required: ['overallRiskLevel', 'riskDrivers'],
      },
      policyClauses: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            policyId: { type: Type.STRING },
            title: { type: Type.STRING },
            clauseText: { type: Type.STRING },
            technicalControl: { type: Type.STRING },
            ownerRole: { type: Type.STRING },
            linkedEvidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['policyId', 'title', 'clauseText', 'technicalControl', 'ownerRole', 'linkedEvidenceIds'],
        },
      },
      implementationRoadmap: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            phase: { type: Type.STRING },
            timeframe: { type: Type.STRING },
            deliverable: { type: Type.STRING },
            dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
            linkedConflictIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['phase', 'timeframe', 'deliverable', 'dependencies', 'linkedConflictIds'],
        },
      },
      unresolvedLegalQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
      assumptionsDeclared: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: [
      'executiveSummary',
      'riskAssessment',
      'policyClauses',
      'implementationRoadmap',
      'unresolvedLegalQuestions',
      'assumptionsDeclared',
    ],
  };

  const raw = await generateStructuredJson<
    Omit<PolicyAndReportOutput, 'policyClauses'> & {
      policyClauses: Array<Omit<PolicyAndReportOutput['policyClauses'][number], 'verificationStatus'>>;
    }
  >({
    thinkingLevel: ThinkingLevel.LOW,
    systemInstruction:
      'You are Agent 6 (Policy Generation Agent). Draft an executive compliance summary, risk assessment, enforceable internal compliance policy clauses with technical controls, phased engineering roadmap, unresolved legal questions requiring qualified counsel review, and explicit assumptions. Every policy clause must cite linkedEvidenceIds.',
    prompt: `Feature: ${params.input.featureName} (${params.input.companyName})\nConflicts: ${JSON.stringify(params.conflicts.map((c) => ({ id: c.conflictId, classification: c.classification, nature: c.natureOfConflict, resolution: c.proposedTechnicalResolution })))}\nControls: ${JSON.stringify(params.architecture.controls.map((c) => ({ domain: c.domain, rec: c.recommendation, ev: c.linkedEvidenceIds })))}\nEvidence IDs: ${params.evidence.map((e) => `${e.evidenceId}: ${e.framework} ${e.sectionNumber}`).join('; ')}`,
    responseSchema: schema,
  });

  return {
    ...raw,
    policyClauses: raw.policyClauses.map((p) => ({
      ...p,
      verificationStatus: p.linkedEvidenceIds.length > 0 ? 'VERIFIED' : 'NOT_VERIFIED_INSUFFICIENT_EVIDENCE',
    })),
  };
}

// ============================================================================
// FULL 8-AGENT PIPELINE RUNNER
// ============================================================================
export async function executeMultiAgentPipeline(params: {
  projectId: string;
  input: ProductFeatureInput;
  corpusChunks: StatutoryChunk[];
  isHypotheticalSimulation?: boolean;
  onProgress?: AgentProgressCallback;
}): Promise<ComplianceAnalysisResult> {
  const steps: AgentExecutionStep[] = [
    makeStep('agent_1_requirement', 'Agent 1 — Requirement Analysis', 'Feature & Data Flow Decomposition', 'pending', 'Waiting to decompose feature intake.'),
    makeStep('agent_2_retrieval', 'Agent 2 — Legal Retrieval', 'Hybrid Keyword & Semantic Corpus Search', 'pending', 'Waiting for Agent 1 triggers.'),
    makeStep('agent_3_mapping', 'Agent 3 — Regulatory Mapping', 'Obligations, Restrictions & Rights Extraction', 'pending', 'Waiting for verified statutory excerpts.'),
    makeStep('agent_4_conflict', 'Agent 4 — Conflict Detection', 'Cross-Jurisdictional Incompatibility Matrix', 'pending', 'Waiting for mapped regulatory obligations.'),
    makeStep('agent_5_architect', 'Agent 5 — Compliance Architect', 'Defensible System & Privacy Engineering', 'pending', 'Waiting for conflict matrix.'),
    makeStep('agent_6_policy', 'Agent 6 — Policy Generation', 'Technical Policy & Phased Roadmap', 'pending', 'Waiting for architecture controls.'),
    makeStep('agent_8_verifier', 'Agent 8 — Independent Verifier', 'Zero-Hallucination & Mandatory Rights Gate', 'pending', 'Waiting to audit citations & compliance outputs.'),
  ];

  const updateStep = (
    agentId: AgentId,
    patch: Partial<AgentExecutionStep>
  ) => {
    const idx = steps.findIndex((s) => s.agentId === agentId);
    if (idx !== -1) {
      steps[idx] = { ...steps[idx], ...patch };
      params.onProgress?.(steps[idx]);
    }
  };

  // Agent 1
  const t1 = Date.now();
  updateStep('agent_1_requirement', { status: 'running', startedAt: new Date().toISOString(), summary: 'Extracting data flows, processing activities, and jurisdictions...' });
  const requirementAnalysis = await runAgent1RequirementAnalysis(params.input);
  updateStep('agent_1_requirement', {
    status: 'completed',
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t1,
    summary: `Identified ${requirementAnalysis.dataFlows.length} data flows across ${requirementAnalysis.jurisdictionsInScope.length} jurisdictions.`,
    metrics: {
      dataFlows: requirementAnalysis.dataFlows.length,
      triggers: requirementAnalysis.complianceTriggers.length,
    },
  });

  // Agent 2
  const t2 = Date.now();
  updateStep('agent_2_retrieval', { status: 'running', startedAt: new Date().toISOString(), summary: 'Running hybrid search across uploaded statutory corpus...' });
  const { evidence, missingEvidenceRequests } = await runAgent2LegalRetrieval({
    input: params.input,
    reqAnalysis: requirementAnalysis,
    corpusChunks: params.corpusChunks,
  });
  updateStep('agent_2_retrieval', {
    status: 'completed',
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t2,
    summary: `Retrieved ${evidence.length} statutory excerpts with exact document, section, and page traceability.`,
    metrics: {
      retrievedChunks: evidence.length,
      missingWarnings: missingEvidenceRequests.length,
    },
  });

  // Agent 3
  const t3 = Date.now();
  updateStep('agent_3_mapping', { status: 'running', startedAt: new Date().toISOString(), summary: 'Mapping obligations, restrictions, permissions, and mandatory rights...' });
  const obligations = await runAgent3RegulatoryMapping({
    input: params.input,
    reqAnalysis: requirementAnalysis,
    evidence,
  });
  updateStep('agent_3_mapping', {
    status: 'completed',
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t3,
    summary: `Mapped ${obligations.length} regulatory obligations & mandatory user rights.`,
    metrics: { obligations: obligations.length },
  });

  // Agent 4
  const t4 = Date.now();
  updateStep('agent_4_conflict', { status: 'running', startedAt: new Date().toISOString(), summary: 'Evaluating pairwise cross-jurisdictional legal compatibility...' });
  const conflicts = await runAgent4ConflictDetection({
    input: params.input,
    reqAnalysis: requirementAnalysis,
    evidence,
    obligations,
  });
  updateStep('agent_4_conflict', {
    status: 'completed',
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t4,
    summary: `Analyzed ${conflicts.length} regulatory pairs (${conflicts.filter((c) => c.classification === 'DIRECT CONFLICT').length} direct conflicts).`,
    metrics: {
      totalPairs: conflicts.length,
      directConflicts: conflicts.filter((c) => c.classification === 'DIRECT CONFLICT').length,
    },
  });

  // Agent 5
  const t5 = Date.now();
  updateStep('agent_5_architect', { status: 'running', startedAt: new Date().toISOString(), summary: 'Synthesizing compliant system architecture, KMS, localization & DSAR workflows...' });
  const architecture = await runAgent5ComplianceArchitect({
    input: params.input,
    reqAnalysis: requirementAnalysis,
    evidence,
    conflicts,
  });
  updateStep('agent_5_architect', {
    status: 'completed',
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t5,
    summary: `Designed ${architecture.nodes.length}-node architecture across ${architecture.controls.length} control domains.`,
    metrics: {
      nodes: architecture.nodes.length,
      controls: architecture.controls.length,
    },
  });

  // Agent 6
  const t6 = Date.now();
  updateStep('agent_6_policy', { status: 'running', startedAt: new Date().toISOString(), summary: 'Generating structured compliance policy clauses, roadmap & risk assessment...' });
  const policyAndReport = await runAgent6PolicyGeneration({
    input: params.input,
    evidence,
    obligations,
    conflicts,
    architecture,
  });
  updateStep('agent_6_policy', {
    status: 'completed',
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t6,
    summary: `Generated ${policyAndReport.policyClauses.length} policy clauses and ${policyAndReport.implementationRoadmap.length}-phase roadmap.`,
    metrics: {
      clauses: policyAndReport.policyClauses.length,
      roadmapPhases: policyAndReport.implementationRoadmap.length,
    },
  });

  // Agent 8 (Independent Verification Gate)
  const t8 = Date.now();
  updateStep('agent_8_verifier', { status: 'running', startedAt: new Date().toISOString(), summary: 'Verifying every quotation verbatim against corpus and checking mandatory rights protection...' });
  const verification = runProgrammaticVerificationAudit({
    evidence,
    obligations,
    conflicts,
    controlsText: architecture.controls.map((c) => `${c.recommendation} ${c.implementationDetails.join(' ')}`),
    policies: policyAndReport.policyClauses,
    corpusChunks: params.corpusChunks,
  });

  const evidenceSet = new Set(
    verification.verifiedEvidence
      .filter((e) => e.verificationStatus === 'VERIFIED' || e.verificationStatus === 'PARTIAL_REQUIRES_REVIEW')
      .map((e) => e.evidenceId)
  );

  const verifiedControls = architecture.controls.map((ctrl) => {
    const validIds = ctrl.linkedEvidenceIds.filter((id) => evidenceSet.has(id));
    return {
      ...ctrl,
      linkedEvidenceIds: validIds,
      verificationStatus:
        validIds.length > 0
          ? ('VERIFIED' as const)
          : ('NOT_VERIFIED_INSUFFICIENT_EVIDENCE' as const),
    };
  });

  updateStep('agent_8_verifier', {
    status: 'completed',
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t8,
    summary: `Verified ${verification.audit.verifiedCount}/${verification.audit.totalCitationsChecked} citations; rejected ${verification.audit.rejectedFabricatedCount} unsubstantiated claims.`,
    metrics: {
      verified: verification.audit.verifiedCount,
      rejected: verification.audit.rejectedFabricatedCount,
      rightsBlocked: verification.audit.mandatoryRightsViolationsBlocked,
    },
  });

  return {
    id: `anl_${crypto.randomUUID().slice(0, 10)}`,
    projectId: params.projectId,
    createdAt: new Date().toISOString(),
    modelUsed: GEMINI_MODEL,
    isHypotheticalSimulation: Boolean(params.isHypotheticalSimulation),
    agentSteps: steps,
    requirementAnalysis,
    legalEvidence: verification.verifiedEvidence,
    obligations: verification.verifiedObligations,
    conflictMatrix: verification.verifiedConflicts,
    architecture: {
      nodes: architecture.nodes,
      edges: architecture.edges,
      controls: verifiedControls,
      mandatoryRightsChecks: verification.mandatoryRightsChecks,
    },
    policyAndReport: {
      ...policyAndReport,
      policyClauses: verification.verifiedPolicies,
    },
    verificationAudit: verification.audit,
    missingEvidenceRequests,
  };
}

// ============================================================================
// AGENT 7: REGULATORY CHANGE MONITORING AGENT (SIMULATOR)
// ============================================================================
export async function executeAmendmentSimulation(params: {
  projectId: string;
  input: ProductFeatureInput;
  baselineAnalysis: ComplianceAnalysisResult;
  baseCorpusChunks: StatutoryChunk[];
  amendment: AmendmentInjectionRequest;
}): Promise<AmendmentSimulationResult> {
  const hypotheticalDocId = `doc_hyp_amend_${crypto.randomUUID().slice(0, 8)}`;
  const hypotheticalChunk: StatutoryChunk = {
    id: `chunk_hyp_${crypto.randomUUID().slice(0, 8)}`,
    documentId: hypotheticalDocId,
    documentName: `[HYPOTHETICAL AMENDMENT – NOT ENACTED LAW] ${params.amendment.amendmentTitle}`,
    statute: `${params.amendment.statute} (HYPOTHETICAL AMENDMENT)`,
    jurisdiction: params.amendment.jurisdiction,
    framework: params.amendment.framework,
    sectionNumber: `${params.amendment.sectionNumber} [PROPOSED/HYPOTHETICAL]`,
    title: `Hypothetical Amendment: ${params.amendment.amendmentTitle}`,
    pageNumber: 1,
    content: params.amendment.proposedAmendedText.trim(),
    isDemonstration: false,
    isHypotheticalAmendment: true,
    keywords: ['amendment', 'hypothetical', params.amendment.jurisdiction.toLowerCase(), params.amendment.sectionNumber.toLowerCase()],
  };

  // Replace matching section chunk if present, or append new hypothetical chunk
  const amendedCorpus = [
    ...params.baseCorpusChunks.filter(
      (c) =>
        !(
          c.jurisdiction.toLowerCase() === params.amendment.jurisdiction.toLowerCase() &&
          c.sectionNumber.toLowerCase().includes(params.amendment.sectionNumber.toLowerCase())
        )
    ),
    hypotheticalChunk,
  ];

  // Re-run full multi-agent pipeline on hypothetical corpus
  const updatedAnalysis = await executeMultiAgentPipeline({
    projectId: params.projectId,
    input: params.input,
    corpusChunks: amendedCorpus,
    isHypotheticalSimulation: true,
  });

  // Prepend Agent 7 step
  const agent7Step = makeStep(
    'agent_7_change',
    'Agent 7 — Regulatory Change Monitor',
    'Hypothetical Amendment Impact & Diff Analysis',
    'completed',
    `Injected hypothetical amendment to ${params.amendment.framework} ${params.amendment.sectionNumber} and re-ran downstream compliance agents.`,
    {
      startedAt: updatedAnalysis.createdAt,
      completedAt: new Date().toISOString(),
      metrics: {
        baselineConflicts: params.baselineAnalysis.conflictMatrix.length,
        simulatedConflicts: updatedAnalysis.conflictMatrix.length,
      },
    }
  );
  updatedAnalysis.agentSteps = [agent7Step, ...updatedAnalysis.agentSteps];

  // Compute structured BEFORE vs AFTER comparison via Gemini
  const diffSchema = {
    type: Type.OBJECT,
    properties: {
      affectedFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
      outdatedPolicies: { type: Type.ARRAY, items: { type: Type.STRING } },
      outdatedArchitectureControls: { type: Type.ARRAY, items: { type: Type.STRING } },
      beforeAfterComparison: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            dimension: { type: Type.STRING },
            beforeState: { type: Type.STRING },
            afterState: { type: Type.STRING },
            impactSeverity: { type: Type.STRING, enum: ['HIGH', 'MEDIUM', 'LOW'] },
          },
          required: ['dimension', 'beforeState', 'afterState', 'impactSeverity'],
        },
      },
    },
    required: [
      'affectedFeatures',
      'outdatedPolicies',
      'outdatedArchitectureControls',
      'beforeAfterComparison',
    ],
  };

  const diff = await generateStructuredJson<{
    affectedFeatures: string[];
    outdatedPolicies: string[];
    outdatedArchitectureControls: string[];
    beforeAfterComparison: AmendmentSimulationResult['beforeAfterComparison'];
  }>({
    thinkingLevel: ThinkingLevel.LOW,
    systemInstruction:
      'You are Agent 7 (Regulatory Change Monitoring Agent). Compare the BASELINE compliance analysis against the HYPOTHETICAL AMENDED analysis. Clearly identify affected product features, outdated policy clauses, outdated architecture controls, and structured BEFORE vs AFTER deltas. Always note that this is a hypothetical simulation.',
    prompt: `Hypothetical Amendment: ${JSON.stringify(params.amendment)}\n\nBEFORE Conflicts: ${JSON.stringify(params.baselineAnalysis.conflictMatrix.map((c) => ({ id: c.conflictId, class: c.classification, nature: c.natureOfConflict })))}\nBEFORE Controls: ${JSON.stringify(params.baselineAnalysis.architecture.controls.map((c) => ({ domain: c.domain, rec: c.recommendation })))}\n\nAFTER Conflicts: ${JSON.stringify(updatedAnalysis.conflictMatrix.map((c) => ({ id: c.conflictId, class: c.classification, nature: c.natureOfConflict })))}\nAFTER Controls: ${JSON.stringify(updatedAnalysis.architecture.controls.map((c) => ({ domain: c.domain, rec: c.recommendation })))}`,
    responseSchema: diffSchema,
  });

  return {
    id: `sim_${crypto.randomUUID().slice(0, 10)}`,
    projectId: params.projectId,
    baselineAnalysisId: params.baselineAnalysis.id,
    simulatedAnalysisId: updatedAnalysis.id,
    createdAt: new Date().toISOString(),
    disclaimerLabel: 'HYPOTHETICAL SIMULATION – NOT ENACTED LAW',
    amendment: params.amendment,
    affectedFeatures: diff.affectedFeatures,
    outdatedPolicies: diff.outdatedPolicies,
    outdatedArchitectureControls: diff.outdatedArchitectureControls,
    beforeAfterComparison: diff.beforeAfterComparison,
    updatedAnalysis,
  };
}
