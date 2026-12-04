import { useState } from 'react';
import { ArrowRight, BookOpenCheck, GitCompareArrows, Network, ShieldCheck } from 'lucide-react';
import { DisclaimerBanner } from './DisclaimerBanner';

interface LandingPageProps {
  onOpenWorkspace: () => void;
  onEnterDemoDirectly: () => void;
}

const AGENT_OVERVIEW = [
  {
    num: '01',
    name: 'Requirement Analysis Agent',
    detail: 'Extracts cross-border data flows, processing activities, affected cohorts, and statutory triggers from feature specs.',
  },
  {
    num: '02',
    name: 'Legal Retrieval Agent',
    detail: 'Runs hybrid keyword and semantic concept search across uploaded PDF, DOCX, and TXT statutes with exact page traceability.',
  },
  {
    num: '03',
    name: 'Regulatory Mapping Agent',
    detail: 'Maps every product component against obligations, restrictions, permissions, and non-negotiable statutory user rights.',
  },
  {
    num: '04',
    name: 'Conflict Detection Agent',
    detail: 'Evaluates pairwise statutory provisions as Direct Conflict, Potential Conflict, No Conflict, or Insufficient Evidence.',
  },
  {
    num: '05',
    name: 'Compliance Architect Agent',
    detail: 'Synthesizes localization pods, BYOK encryption, RBAC, immutable audit ledgers, and DSAR orchestration.',
  },
  {
    num: '06',
    name: 'Policy Generation Agent',
    detail: 'Drafts internal compliance policies, risk registers, and phased engineering roadmaps linked to verified evidence.',
  },
  {
    num: '07',
    name: 'Regulatory Change Monitor',
    detail: 'Injects hypothetical amendments and executes before-and-after impact analysis without altering enacted corpus.',
  },
  {
    num: '08',
    name: 'Independent Verification Agent',
    detail: 'Audits every quotation verbatim against source chunks, rejects fabricated citations, and blocks rights-weakening workarounds.',
  },
];

export function LandingPage({ onOpenWorkspace, onEnterDemoDirectly }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            LexForge
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#capabilities"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#methodology"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Methodology
            </a>
            <a
              href="#architecture"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#validation"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Validation
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center gap-2 bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-900 whitespace-nowrap shrink-0"
            >
              <span>Open Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <div className="flex flex-col justify-between lg:col-span-6">
                <div>
                  <p className="text-xs font-medium tracking-wide text-blue-800">
                    Cross-Jurisdictional Regulatory Intelligence Platform
                  </p>
                  <h1
                    className="mt-4 font-bold tracking-tight text-slate-900"
                    style={{
                      fontSize: 'clamp(2.25rem, 3.8vw, 3.35rem)',
                      lineHeight: 1.12,
                      textWrap: 'balance',
                    }}
                  >
                    Engineer compliant software across conflicting global laws.
                  </h1>
                  <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                    LexForge analyzes proposed product features against uploaded statutory texts using eight collaborating AI agents, detects cross-jurisdictional legal conflicts, verifies every quotation verbatim against source pages, and designs technically defensible system architectures.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={onEnterDemoDirectly}
                      className="inline-flex items-center gap-2 bg-blue-800 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-900 whitespace-nowrap shrink-0"
                    >
                      <span>Launch Sample Clinical AI Analysis</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={onOpenWorkspace}
                      className="border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      Sign In or Upload Corpus
                    </button>
                  </div>
                </div>

                <div className="mt-10 pt-6 border-t border-slate-200 text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>EU GDPR &amp; AI Act</span>
                  <span aria-hidden="true">·</span>
                  <span>India DPDP Act 2023</span>
                  <span aria-hidden="true">·</span>
                  <span>US CCPA/CPRA &amp; HIPAA</span>
                  <span aria-hidden="true">·</span>
                  <span>Singapore PDPA</span>
                  <span aria-hidden="true">·</span>
                  <span>Custom PDF/DOCX Corpus</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[320px] overflow-hidden border border-slate-200 bg-slate-100">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/lexforge_hero_library_1796368585773.jpg"
                      alt="Minimalist international legal engineering library and compliance architecture studio"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-slate-100 p-8 text-center">
                      <BookOpenCheck className="h-10 w-10 text-slate-500" />
                      <p className="mt-3 text-sm font-medium text-slate-800">
                        Multi-Jurisdictional Statutory Corpus &amp; Architecture Studio
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 4-Column Structural Strip Below Hero */}
            <div
              id="capabilities"
              className="mt-14 grid grid-cols-1 gap-6 border-t border-slate-200 pt-10 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-blue-800" aria-hidden="true" />
                  <span>Zero-Hallucination Gate</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Every legal claim is checked verbatim against indexed corpus pages; unsubstantiated citations are rejected automatically.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <GitCompareArrows className="h-4 w-4 text-blue-800" aria-hidden="true" />
                  <span>Formal Conflict Matrix</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Separates true incompatibilities from coexisting duties across 15 structured comparison fields with remaining uncertainty notes.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Network className="h-4 w-4 text-blue-800" aria-hidden="true" />
                  <span>Defensible Architecture</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Maps regional data pods, crypto-shredding, RBAC, and breach workflows directly to supporting statutory clauses.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <BookOpenCheck className="h-4 w-4 text-blue-800" aria-hidden="true" />
                  <span>Amendment Simulator</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Tests hypothetical statutory revisions with isolated before-and-after diffs without contaminating enacted law.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Methodology: 8-Agent Orchestration */}
        <section id="methodology" className="border-b border-slate-200 bg-slate-50 py-16">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                Controlled Eight-Agent Legal Engineering Pipeline
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Rather than relying on a single unverified prompt, LexForge separates requirement extraction, hybrid statutory retrieval, conflict detection, architecture synthesis, and independent citation verification into discrete auditable stages.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-px bg-slate-200 border border-slate-200 md:grid-cols-2 lg:grid-cols-4">
              {AGENT_OVERVIEW.map((agent) => (
                <div key={agent.num} className="bg-white p-6">
                  <p className="font-mono text-xs font-medium text-blue-800 tabular-nums">
                    {agent.num}
                  </p>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{agent.name}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{agent.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Architecture & Non-Negotiable Rights */}
        <section id="architecture" className="border-b border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-7xl px-6">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                  Statutory Rights Protection Built Into System Design
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  LexForge rejects engineering shortcuts that compromise mandatory user rights. When retention mandates collide with erasure rights, the Compliance Architect synthesizes cryptographic shredding and decoupled pseudonymous audit ledgers instead of waiving deletion duties.
                </p>
                <dl className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 border-t border-slate-200 pt-6">
                  <div>
                    <dt className="text-sm font-semibold text-slate-900">
                      Right to Erasure Guardrail
                    </dt>
                    <dd className="mt-1 text-xs leading-relaxed text-slate-600">
                      Enforces GDPR Art. 17, India DPDP Sec. 12 &amp; 8(7), and CCPA § 1798.105 deletion triggers across primary stores and processors.
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-semibold text-slate-900">
                      Strictest-Deadline Breach Orchestration
                    </dt>
                    <dd className="mt-1 text-xs leading-relaxed text-slate-600">
                      Harmonizes 72-hour EU GDPR Art. 33, 3-calendar-day Singapore PDPA Sec. 26D, and HIPAA 60-day timelines without deferral.
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-5">
                <div className="border border-slate-200 bg-slate-50 p-6">
                  <div className="flex items-center gap-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden border border-slate-200 bg-slate-200">
                      {!portraitFailed ? (
                        <img
                          src="/src/assets/images/lexforge_counsel_portrait_1796368586367.jpg"
                          alt="Senior legal engineering counsel"
                          referrerPolicy="no-referrer"
                          onError={() => setPortraitFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-slate-600">
                          LC
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Counsel-in-the-Loop Verification
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Direct statutory text · AI interpretation · Remaining legal uncertainty
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-xs leading-relaxed text-slate-600">
                    Every LexForge output separates verbatim statutory quotations inside quotation marks from AI engineering interpretation, explicitly surfacing unresolved questions and missing source documents for qualified legal review.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Validation & Disclaimer */}
        <section id="validation" className="bg-slate-50 py-14">
          <div className="mx-auto max-w-7xl px-6 space-y-6">
            <div className="flex flex-col justify-between gap-4 border border-slate-200 bg-white p-6 md:flex-row md:items-center">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Built-In Zero-Hallucination Verification Test Suite
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Execute all 10 validation checks inside the workspace: citation retrieval, missing evidence flagging, fabricated quote rejection, false-positive prevention, rights protection, and amendment diffs.
                </p>
              </div>
              <button
                type="button"
                onClick={onEnterDemoDirectly}
                className="bg-slate-900 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-blue-900 whitespace-nowrap shrink-0"
              >
                Open Demo Workspace
              </button>
            </div>

            <DisclaimerBanner />
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>LexForge — Cross-Jurisdictional Regulatory Intelligence Platform</p>
          <p>Compliance-engineering drafts only · Not formal legal counsel</p>
        </div>
      </footer>
    </div>
  );
}
