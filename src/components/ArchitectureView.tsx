import { useState } from 'react';
import { CheckCircle2, Lock, ShieldAlert } from 'lucide-react';
import type { ArchitectureNode, ComplianceAnalysisResult } from '../types/lexforge';

interface ArchitectureViewProps {
  analysis: ComplianceAnalysisResult | null;
}

const LAYER_ORDER: Array<ArchitectureNode['layer']> = [
  'client',
  'edge',
  'compute',
  'storage',
  'governance',
  'external',
];

const LAYER_LABEL: Record<ArchitectureNode['layer'], string> = {
  client: 'Client & Consent Ingress',
  edge: 'Regional Edge & Tokenization',
  compute: 'AI Inference & Processing',
  storage: 'Localized Storage & KMS',
  governance: 'Audit, DSAR & Breach Ops',
  external: 'Supervisory & External',
};

export function ArchitectureView({ analysis }: ArchitectureViewProps) {
  const [diagramTab, setDiagramTab] = useState<'system' | 'dataflow'>('system');
  const [selectedNode, setSelectedNode] = useState<ArchitectureNode | null>(null);

  if (!analysis) {
    return (
      <div className="border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-900">
          No compliant architecture synthesized yet.
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Run the multi-agent compliance analysis to generate system topology, data flow diagrams, and verified engineering controls.
        </p>
      </div>
    );
  }

  const { nodes, edges, controls, mandatoryRightsChecks } = analysis.architecture;

  // Position nodes cleanly into columns by layer for deterministic SVG layout
  const positioned = new Map<string, { x: number; y: number; node: ArchitectureNode }>();
  const colWidth = 175;
  LAYER_ORDER.forEach((layer, colIdx) => {
    const layerNodes = nodes.filter((n) => n.layer === layer);
    layerNodes.forEach((node, rowIdx) => {
      positioned.set(node.id, {
        x: 24 + colIdx * colWidth,
        y: 52 + rowIdx * 116,
        node,
      });
    });
  });

  const maxRows = Math.max(
    1,
    ...LAYER_ORDER.map((l) => nodes.filter((n) => n.layer === l).length)
  );
  const svgHeight = Math.max(360, 80 + maxRows * 116);
  const svgWidth = LAYER_ORDER.length * colWidth + 24;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Compliant Technical Architecture &amp; Rights Guardrails
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Every architectural node and control domain traces directly to verified statutory evidence.
          </p>
        </div>
        <div className="flex items-center gap-1 bg-slate-100 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setDiagramTab('system')}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              diagramTab === 'system'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            System Architecture Diagram
          </button>
          <button
            type="button"
            onClick={() => setDiagramTab('dataflow')}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              diagramTab === 'dataflow'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Data Flow Diagram
          </button>
        </div>
      </div>

      {/* Interactive Diagram Surface */}
      <div className="border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3">
          <h3 className="text-sm font-semibold text-slate-900">
            {diagramTab === 'system'
              ? 'Regional Compliance Topology (Click any node to inspect controls & evidence)'
              : 'Cross-Border Data Flow & Transfer Safeguards'}
          </h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {nodes.length} nodes · {edges.length} controlled flows
          </span>
        </div>

        {diagramTab === 'system' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-9 overflow-x-auto p-4 bg-slate-50">
              <svg
                width={svgWidth}
                height={svgHeight}
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="mx-auto"
              >
                <defs>
                  <marker
                    id="arrowHead"
                    markerWidth="8"
                    markerHeight="6"
                    refX="7"
                    refY="3"
                    orient="auto"
                  >
                    <polygon points="0 0, 8 3, 0 6" fill="#475569" />
                  </marker>
                </defs>

                {/* Layer Headers */}
                {LAYER_ORDER.map((layer, idx) => (
                  <text
                    key={layer}
                    x={24 + idx * colWidth}
                    y={26}
                    fontSize="10"
                    fontWeight="600"
                    fill="#475569"
                  >
                    {LAYER_LABEL[layer].slice(0, 22)}
                  </text>
                ))}

                {/* Directed Edges */}
                {edges.map((edge) => {
                  const src = positioned.get(edge.from);
                  const dst = positioned.get(edge.to);
                  if (!src || !dst) return null;
                  const x1 = src.x + 148;
                  const y1 = src.y + 42;
                  const x2 = dst.x;
                  const y2 = dst.y + 42;
                  return (
                    <g key={edge.id}>
                      <path
                        d={`M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke="#64748B"
                        strokeWidth="1.5"
                        markerEnd="url(#arrowHead)"
                      />
                    </g>
                  );
                })}

                {/* Nodes */}
                {Array.from(positioned.values()).map(({ x, y, node }) => {
                  const isSelected = selectedNode?.id === node.id;
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${x}, ${y})`}
                      onClick={() => setSelectedNode(node)}
                      className="cursor-pointer"
                    >
                      <rect
                        width="148"
                        height="86"
                        rx="2"
                        fill="#FFFFFF"
                        stroke={isSelected ? '#1E40AF' : '#CBD5E1'}
                        strokeWidth={isSelected ? '2' : '1'}
                      />
                      <text
                        x="10"
                        y="22"
                        fontSize="11"
                        fontWeight="600"
                        fill="#0F172A"
                      >
                        {node.label.slice(0, 20)}
                      </text>
                      <text x="10" y="39" fontSize="9.5" fill="#475569">
                        {node.region.slice(0, 24)}
                      </text>
                      <text x="10" y="68" fontSize="9" fontWeight="600" fill="#1E40AF">
                        {node.linkedEvidenceIds.slice(0, 3).join(', ') || 'No evidence'}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="lg:col-span-3 border-t border-slate-200 p-5 lg:border-t-0 lg:border-l">
              {selectedNode ? (
                <div className="space-y-3">
                  <p className="font-mono text-xs text-blue-800">{selectedNode.id}</p>
                  <h4 className="text-sm font-semibold text-slate-900">{selectedNode.label}</h4>
                  <p className="text-xs text-slate-600">
                    Layer: {LAYER_LABEL[selectedNode.layer]} · Region: {selectedNode.region}
                  </p>
                  <div>
                    <p className="text-xs font-semibold text-slate-700">Technical Controls</p>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-600 list-disc pl-4">
                      {selectedNode.controls.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-700">Supporting Evidence</p>
                    <p className="mt-1 font-mono text-xs text-blue-800">
                      {selectedNode.linkedEvidenceIds.join(', ') || 'INSUFFICIENT EVIDENCE'}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Select a node in the architecture diagram to view its regional controls and supporting statutory citations.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-4 py-3 font-semibold">Edge ID</th>
                  <th className="px-4 py-3 font-semibold">Source Node</th>
                  <th className="px-4 py-3 font-semibold">Destination Node</th>
                  <th className="px-4 py-3 font-semibold">Protocol</th>
                  <th className="px-4 py-3 font-semibold">Data Carried</th>
                  <th className="px-4 py-3 font-semibold">Cross-Border &amp; Privacy Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {edges.map((edge) => (
                  <tr key={edge.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-medium text-slate-900">{edge.id}</td>
                    <td className="px-4 py-3 text-slate-800">
                      {nodes.find((n) => n.id === edge.from)?.label ?? edge.from}
                    </td>
                    <td className="px-4 py-3 text-slate-800">
                      {nodes.find((n) => n.id === edge.to)?.label ?? edge.to}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">{edge.protocol}</td>
                    <td className="px-4 py-3 text-slate-700">{edge.dataCarried}</td>
                    <td className="px-4 py-3 text-slate-700">{edge.transferControl}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Non-Negotiable Mandatory Statutory Rights Guardrails */}
      <div className="border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-blue-800" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">
            Non-Negotiable Statutory Rights Protection Audit
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {mandatoryRightsChecks.map((chk, idx) => (
            <div key={idx} className="border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">{chk.rightName}</span>
                {chk.status === 'PROTECTED' ? (
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>PROTECTED</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-red-800">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>REJECTED</span>
                  </span>
                )}
              </div>
              <p className="font-mono text-xs text-slate-500">
                {chk.jurisdiction} · {chk.statuteAndSection}
              </p>
              <p className="text-xs leading-relaxed text-slate-700">{chk.explanation}</p>
            </div>
          ))}
        </div>
      </div>

      {/* All 9 Compliance Control Domains */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {controls.map((ctrl) => (
          <div key={ctrl.domain} className="border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
              <h3 className="text-sm font-semibold text-slate-900">{ctrl.domain}</h3>
              <span className="font-mono text-xs text-blue-800 shrink-0">
                {ctrl.linkedEvidenceIds.join(', ') || 'UNVERIFIED'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700">{ctrl.recommendation}</p>
            <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
              {ctrl.implementationDetails.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
