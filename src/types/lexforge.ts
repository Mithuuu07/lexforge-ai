export type VerificationStatus =
  | 'VERIFIED'
  | 'PARTIAL_REQUIRES_REVIEW'
  | 'NOT_VERIFIED_INSUFFICIENT_EVIDENCE'
  | 'REJECTED_FABRICATED';

export type ConflictClassification =
  | 'DIRECT CONFLICT'
  | 'POTENTIAL CONFLICT'
  | 'NO CONFLICT'
  | 'INSUFFICIENT EVIDENCE';

export type AgentId =
  | 'agent_1_requirement'
  | 'agent_2_retrieval'
  | 'agent_3_mapping'
  | 'agent_4_conflict'
  | 'agent_5_architect'
  | 'agent_6_policy'
  | 'agent_7_change'
  | 'agent_8_verifier';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'counsel' | 'engineer';
  createdAt: string;
}

export interface StatutoryChunk {
  id: string;
  documentId: string;
  documentName: string;
  statute: string;
  jurisdiction: string;
  framework: string;
  sectionNumber: string;
  title: string;
  pageNumber: number;
  content: string;
  isDemonstration: boolean;
  isHypotheticalAmendment?: boolean;
  keywords: string[];
}

export interface CorpusDocument {
  id: string;
  projectId: string | null; // null = shared/demonstration corpus
  documentName: string;
  statute: string;
  jurisdiction: string;
  framework: string;
  fileType: 'pdf' | 'docx' | 'txt' | 'md' | 'json';
  fileSizeBytes: number;
  pageCount: number;
  chunkCount: number;
  uploadedBy: string;
  uploadedAt: string;
  isDemonstration: boolean;
  isHypotheticalAmendment?: boolean;
}

export interface ProductFeatureInput {
  companyName: string;
  featureName: string;
  featureDescription: string;
  jurisdictions: string[];
  industrySector: string;
  dataTypes: string[];
  storageLocations: string[];
  transferLocations: string[];
  regulatoryFrameworks: string[];
  existingArchitecture: string;
}

export interface ProjectRecord {
  id: string;
  ownerId: string;
  title: string;
  input: ProductFeatureInput;
  selectedDocumentIds: string[];
  createdAt: string;
  updatedAt: string;
  latestAnalysisId?: string;
}

export interface AgentExecutionStep {
  agentId: AgentId;
  agentName: string;
  roleTitle: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
  summary: string;
  metrics?: Record<string, string | number>;
}

export interface RequirementAnalysisOutput {
  dataFlows: Array<{
    id: string;
    source: string;
    destination: string;
    dataCategories: string[];
    crossBorder: boolean;
    mechanism: string;
  }>;
  processingActivities: string[];
  affectedUserGroups: string[];
  jurisdictionsInScope: string[];
  complianceTriggers: string[];
  assumptions: string[];
}

export interface LegalEvidenceItem {
  evidenceId: string;
  chunkId: string;
  documentId: string;
  documentName: string;
  statute: string;
  jurisdiction: string;
  framework: string;
  sectionNumber: string;
  pageNumber: number;
  verbatimQuote: string;
  aiInterpretation: string;
  relevanceReason: string;
  retrievalScore: number;
  verificationStatus: VerificationStatus;
  verificationNotes: string;
  isHypothetical?: boolean;
}

export interface RegulatoryObligationItem {
  obligationId: string;
  jurisdiction: string;
  framework: string;
  statuteAndSection: string;
  obligationType: 'OBLIGATION' | 'RESTRICTION' | 'PERMISSION' | 'MANDATORY_RIGHT';
  summary: string;
  affectedFeatureComponent: string;
  mandatoryNonNegotiable: boolean;
  supportingEvidenceIds: string[];
  verificationStatus: VerificationStatus;
  aiInterpretationNote: string;
}

export interface ConflictMatrixEntry {
  conflictId: string;
  jurisdictionA: string;
  frameworkA: string;
  statuteAndSectionA: string;
  verbatimQuoteA: string;
  evidenceIdA: string;
  jurisdictionB: string;
  frameworkB: string;
  statuteAndSectionB: string;
  verbatimQuoteB: string;
  evidenceIdB: string;
  classification: ConflictClassification;
  natureOfConflict: string;
  whyIncompatible: string;
  legalEvidenceSummary: string;
  confidenceScore: number;
  verificationStatus: VerificationStatus;
  proposedTechnicalResolution: string;
  remainingLegalUncertainty: string;
}

export interface ArchitectureNode {
  id: string;
  label: string;
  layer: 'client' | 'edge' | 'compute' | 'storage' | 'governance' | 'external';
  region: string;
  controls: string[];
  linkedEvidenceIds: string[];
}

export interface ArchitectureEdge {
  id: string;
  from: string;
  to: string;
  protocol: string;
  dataCarried: string;
  transferControl: string;
}

export interface ComplianceControlSpec {
  domain:
    | 'Data Storage & Localization'
    | 'Cross-Border Transfer Controls'
    | 'Role-Based Access Control'
    | 'Encryption & Key Management'
    | 'Audit Logging'
    | 'Data Retention & Deletion'
    | 'Breach Notification Workflow'
    | 'User Rights Management'
    | 'Compliance Monitoring';
  recommendation: string;
  implementationDetails: string[];
  linkedEvidenceIds: string[];
  verificationStatus: VerificationStatus;
}

export interface MandatoryRightsCheck {
  rightName: string;
  jurisdiction: string;
  statuteAndSection: string;
  status: 'PROTECTED' | 'WORKAROUND_REJECTED';
  explanation: string;
  evidenceId: string;
}

export interface ComplianceArchitectureOutput {
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  controls: ComplianceControlSpec[];
  mandatoryRightsChecks: MandatoryRightsCheck[];
}

export interface PolicyClause {
  policyId: string;
  title: string;
  clauseText: string;
  technicalControl: string;
  ownerRole: string;
  linkedEvidenceIds: string[];
  verificationStatus: VerificationStatus;
}

export interface RoadmapMilestone {
  phase: string;
  timeframe: string;
  deliverable: string;
  dependencies: string[];
  linkedConflictIds: string[];
}

export interface PolicyAndReportOutput {
  executiveSummary: string;
  riskAssessment: {
    overallRiskLevel: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
    riskDrivers: Array<{
      driver: string;
      severity: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
      linkedConflictOrObligationId: string;
      mitigation: string;
    }>;
  };
  policyClauses: PolicyClause[];
  implementationRoadmap: RoadmapMilestone[];
  unresolvedLegalQuestions: string[];
  assumptionsDeclared: string[];
}

export interface VerificationAuditOutput {
  totalCitationsChecked: number;
  verifiedCount: number;
  partialCount: number;
  insufficientEvidenceCount: number;
  rejectedFabricatedCount: number;
  mandatoryRightsViolationsBlocked: number;
  findings: Array<{
    targetId: string;
    targetType: 'EVIDENCE' | 'OBLIGATION' | 'CONFLICT' | 'CONTROL' | 'POLICY';
    status: VerificationStatus;
    reason: string;
  }>;
}

export interface ComplianceAnalysisResult {
  id: string;
  projectId: string;
  createdAt: string;
  modelUsed: string;
  isHypotheticalSimulation: boolean;
  agentSteps: AgentExecutionStep[];
  requirementAnalysis: RequirementAnalysisOutput;
  legalEvidence: LegalEvidenceItem[];
  obligations: RegulatoryObligationItem[];
  conflictMatrix: ConflictMatrixEntry[];
  architecture: ComplianceArchitectureOutput;
  policyAndReport: PolicyAndReportOutput;
  verificationAudit: VerificationAuditOutput;
  missingEvidenceRequests: string[];
}

export interface AmendmentInjectionRequest {
  projectId: string;
  baselineAnalysisId: string;
  jurisdiction: string;
  framework: string;
  statute: string;
  sectionNumber: string;
  amendmentTitle: string;
  previousTextSummary: string;
  proposedAmendedText: string;
}

export interface AmendmentSimulationResult {
  id: string;
  projectId: string;
  baselineAnalysisId: string;
  simulatedAnalysisId: string;
  createdAt: string;
  disclaimerLabel: 'HYPOTHETICAL SIMULATION – NOT ENACTED LAW';
  amendment: AmendmentInjectionRequest;
  affectedFeatures: string[];
  outdatedPolicies: string[];
  outdatedArchitectureControls: string[];
  beforeAfterComparison: Array<{
    dimension: string;
    beforeState: string;
    afterState: string;
    impactSeverity: 'HIGH' | 'MEDIUM' | 'LOW';
  }>;
  updatedAnalysis: ComplianceAnalysisResult;
}

export interface AuditLogEntry {
  id: string;
  userId: string;
  userEmail: string;
  action: string;
  resourceType: 'PROJECT' | 'CORPUS' | 'ANALYSIS' | 'SIMULATION' | 'AUTH' | 'EXPORT' | 'TESTS';
  resourceId: string;
  details: string;
  createdAt: string;
}

export interface TestCaseResult {
  id: string;
  name: string;
  category: string;
  passed: boolean;
  durationMs: number;
  assertionDetails: string;
}
