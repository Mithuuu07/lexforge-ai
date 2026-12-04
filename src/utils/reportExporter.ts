import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AmendmentSimulationResult,
  ComplianceAnalysisResult,
  ProjectRecord,
} from '../types/lexforge';

export const LEGAL_DISCLAIMER =
  'This platform provides compliance-engineering drafts and technical analysis, not formal legal advice or legal counsel. All legal interpretations and implementation decisions require review by qualified legal professionals.';

export function exportReportAsJson(
  project: ProjectRecord,
  analysis: ComplianceAnalysisResult,
  simulation?: AmendmentSimulationResult | null
): void {
  const payload = {
    platform: 'LexForge – Cross-Jurisdictional Regulatory Intelligence Platform',
    disclaimer: LEGAL_DISCLAIMER,
    generatedAt: new Date().toISOString(),
    project: {
      id: project.id,
      title: project.title,
      input: project.input,
    },
    sections: {
      A_ExecutiveSummary: analysis.policyAndReport.executiveSummary,
      B_ProductFeatureAnalysis: analysis.requirementAnalysis,
      C_ApplicableRegulatoryFrameworks: project.input.regulatoryFrameworks,
      D_VerifiedLegalEvidence: analysis.legalEvidence,
      E_RegulatoryObligationMapping: analysis.obligations,
      F_FormalConflictMatrix: analysis.conflictMatrix,
      G_RiskAssessment: analysis.policyAndReport.riskAssessment,
      H_RecommendedTechnicalArchitecture: analysis.architecture,
      I_CompliancePolicySpecification: analysis.policyAndReport.policyClauses,
      J_ImplementationRoadmap: analysis.policyAndReport.implementationRoadmap,
      K_RegulatoryAmendmentImpactReport: simulation ?? null,
      L_UnresolvedLegalQuestions: [
        ...analysis.policyAndReport.unresolvedLegalQuestions,
        ...analysis.missingEvidenceRequests,
      ],
      M_CompleteSourceReferences: Array.from(
        new Map(
          analysis.legalEvidence.map((e) => [
            e.documentId,
            {
              documentId: e.documentId,
              documentName: e.documentName,
              statute: e.statute,
              jurisdiction: e.jurisdiction,
              framework: e.framework,
              isHypothetical: Boolean(e.isHypothetical),
            },
          ])
        ).values()
      ),
    },
    verificationAudit: analysis.verificationAudit,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `LexForge_Report_${project.input.companyName.replace(/\W+/g, '_')}_${analysis.id}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportReportAsPdf(
  project: ProjectRecord,
  analysis: ComplianceAnalysisResult,
  simulation?: AmendmentSimulationResult | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const margin = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 44;

  const addSectionTitle = (title: string) => {
    if (y > 740) {
      doc.addPage();
      y = 44;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 16;
  };

  const addBodyText = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2) as string[];
    for (const line of lines) {
      if (y > 770) {
        doc.addPage();
        y = 44;
      }
      doc.text(line, margin, y);
      y += 13;
    }
    y += 6;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('LexForge — Cross-Jurisdictional Compliance Engineering Report', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Project: ${project.input.companyName} — ${project.input.featureName} | Analysis ID: ${analysis.id} | Generated: ${new Date(analysis.createdAt).toLocaleString()}`,
    margin,
    y
  );
  y += 16;

  if (analysis.isHypotheticalSimulation || simulation) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(180, 83, 9);
    doc.text(
      'NOTICE: INCLUDES HYPOTHETICAL REGULATORY AMENDMENT SIMULATION — NOT ENACTED LAW',
      margin,
      y
    );
    y += 16;
  }

  // Disclaimer Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, pageWidth - margin * 2, 36, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  const discLines = doc.splitTextToSize(`DISCLAIMER: ${LEGAL_DISCLAIMER}`, pageWidth - margin * 2 - 16) as string[];
  doc.text(discLines, margin + 8, y + 13);
  y += 50;

  // A. Executive Summary
  addSectionTitle('A. Executive Summary');
  addBodyText(analysis.policyAndReport.executiveSummary);

  // B. Product Feature Analysis
  addSectionTitle('B. Product Feature Analysis');
  addBodyText(
    `Jurisdictions in Scope: ${analysis.requirementAnalysis.jurisdictionsInScope.join(', ')}. Processing Activities: ${analysis.requirementAnalysis.processingActivities.join('; ')}.`
  );

  // C. Applicable Regulatory Frameworks
  addSectionTitle('C. Applicable Regulatory Frameworks');
  addBodyText(project.input.regulatoryFrameworks.join(', '));

  // D. Verified Legal Evidence
  addSectionTitle('D. Verified Legal Evidence');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['ID', 'Framework & Section', 'Page', 'Verification', 'Verbatim Quotation']],
    body: analysis.legalEvidence.map((e) => [
      e.evidenceId,
      `${e.framework}\n${e.sectionNumber}`,
      String(e.pageNumber),
      e.verificationStatus,
      `"${e.verbatimQuote.slice(0, 180)}${e.verbatimQuote.length > 180 ? '...' : ''}"`,
    ]),
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 23, 42] },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // E. Regulatory Obligation Mapping
  addSectionTitle('E. Regulatory Obligation Mapping');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['ID', 'Jurisdiction', 'Type', 'Summary', 'Evidence']],
    body: analysis.obligations.map((o) => [
      o.obligationId,
      o.jurisdiction,
      o.obligationType,
      o.summary,
      o.supportingEvidenceIds.join(', '),
    ]),
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 23, 42] },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // F. Formal Conflict Matrix
  addSectionTitle('F. Formal Regulatory Conflict Matrix');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Conflict ID', 'Provision A', 'Provision B', 'Classification', 'Technical Resolution']],
    body: analysis.conflictMatrix.map((c) => [
      c.conflictId,
      `${c.jurisdictionA}: ${c.statuteAndSectionA}`,
      `${c.jurisdictionB}: ${c.statuteAndSectionB}`,
      `${c.classification} (${c.verificationStatus})`,
      c.proposedTechnicalResolution,
    ]),
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [30, 64, 175] },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // G. Risk Assessment
  addSectionTitle(
    `G. Risk Assessment (Overall: ${analysis.policyAndReport.riskAssessment.overallRiskLevel})`
  );
  for (const r of analysis.policyAndReport.riskAssessment.riskDrivers) {
    addBodyText(`[${r.severity}] ${r.driver} (${r.linkedConflictOrObligationId}) — Mitigation: ${r.mitigation}`);
  }

  // H. Recommended Technical Architecture
  addSectionTitle('H. Recommended Technical Compliance Architecture');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Control Domain', 'Recommendation', 'Linked Evidence']],
    body: analysis.architecture.controls.map((ctrl) => [
      ctrl.domain,
      ctrl.recommendation,
      ctrl.linkedEvidenceIds.join(', ') || 'INSUFFICIENT EVIDENCE',
    ]),
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 23, 42] },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // I. Compliance Policy Specification
  addSectionTitle('I. Compliance Policy Specification');
  for (const pol of analysis.policyAndReport.policyClauses) {
    addBodyText(
      `${pol.policyId} — ${pol.title} [${pol.verificationStatus}] (Owner: ${pol.ownerRole} | Evidence: ${pol.linkedEvidenceIds.join(', ')}): ${pol.clauseText} Technical Control: ${pol.technicalControl}`
    );
  }

  // J. Implementation Roadmap
  addSectionTitle('J. Implementation Roadmap');
  for (const m of analysis.policyAndReport.implementationRoadmap) {
    addBodyText(`${m.phase} (${m.timeframe}): ${m.deliverable}`);
  }

  // K. Regulatory Amendment Impact Report
  addSectionTitle('K. Regulatory Amendment Impact Report');
  if (simulation) {
    addBodyText(
      `HYPOTHETICAL SIMULATION — NOT ENACTED LAW: ${simulation.amendment.amendmentTitle} (${simulation.amendment.jurisdiction} / ${simulation.amendment.sectionNumber}). Affected Features: ${simulation.affectedFeatures.join('; ')}.`
    );
  } else {
    addBodyText('No hypothetical regulatory amendment simulation attached to this baseline report.');
  }

  // L. Unresolved Legal Questions
  addSectionTitle('L. Unresolved Legal Questions & Missing Source Requests');
  const unresolved = [
    ...analysis.policyAndReport.unresolvedLegalQuestions,
    ...analysis.missingEvidenceRequests,
  ];
  if (unresolved.length === 0) {
    addBodyText('None flagged beyond standard qualified legal counsel sign-off.');
  } else {
    for (const q of unresolved) addBodyText(`• ${q}`);
  }

  // M. Complete Source References
  addSectionTitle('M. Complete Source References');
  const uniqueDocs = Array.from(
    new Map(analysis.legalEvidence.map((e) => [e.documentId, e])).values()
  );
  for (const d of uniqueDocs) {
    addBodyText(`${d.documentName} — ${d.statute} (${d.jurisdiction} / ${d.framework})`);
  }

  doc.save(`LexForge_Report_${project.input.companyName.replace(/\W+/g, '_')}_${analysis.id}.pdf`);
}
