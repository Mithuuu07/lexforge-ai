# LexForge – Cross-Jurisdictional Regulatory Intelligence Platform

> **Disclaimer:** This platform provides compliance-engineering drafts and technical analysis, not formal legal advice or legal counsel. All legal interpretations and implementation decisions require review by qualified legal professionals.

## Overview
LexForge is a full-stack multi-agent legal engineering platform that evaluates proposed product features against uploaded statutory legal corpora, verifies every legal citation verbatim against source documents, detects cross-jurisdictional regulatory conflicts, protects non-negotiable statutory user rights, and synthesizes technically defensible compliance architectures.

## Key Capabilities
1. **Product Feature Intake & Legal Corpus Ingestion** (`PDF`, `DOCX`, `TXT`, `MD`, `JSON`) with page-level and section-level chunk traceability.
2. **Eight-Agent Multi-Agent System** orchestrated server-side with live SSE progress streaming:
   - **Agent 1 — Requirement Analysis Agent**: Extracts data flows, processing activities, affected user groups, and compliance triggers.
   - **Agent 2 — Legal Retrieval Agent**: Hybrid keyword (BM25-style IDF) + semantic concept overlap search with exact document, statute, section, and page traceability.
   - **Agent 3 — Regulatory Mapping Agent**: Maps obligations, restrictions, permissions, and mandatory user rights strictly to retrieved evidence.
   - **Agent 4 — Conflict Detection Agent**: Pairwise cross-jurisdictional conflict classification (`DIRECT CONFLICT`, `POTENTIAL CONFLICT`, `NO CONFLICT`, `INSUFFICIENT EVIDENCE`).
   - **Agent 5 — Compliance Architect Agent**: Synthesizes interactive system topology, data flows, localization, KMS/encryption, RBAC, audit logging, retention/deletion, breach workflows, and DSAR management.
   - **Agent 6 — Policy Generation Agent**: Generates policy clauses, risk assessment, phased roadmap, and unresolved legal questions.
   - **Agent 7 — Regulatory Change Monitoring Agent**: Simulates hypothetical statutory amendments in an isolated sandbox and outputs BEFORE vs AFTER impact comparisons.
   - **Agent 8 — Independent Verification Agent**: Programmatic zero-hallucination verifier checking verbatim quotations against indexed chunks and blocking rights-weakening workarounds.
3. **Comprehensive Report Generation (Sections A–M)** with **PDF** and **JSON** export.
4. **Verification Test Suite & Server Audit Logs** covering all 10 core compliance & anti-hallucination assertions.

## Demonstration Data Notice
The pre-loaded 5-jurisdiction corpus (EU GDPR, EU AI Act, India DPDP Act 2023, US CCPA/CPRA & HIPAA, Singapore PDPA) and the *AegisMed Health Systems* sample clinical AI feature are clearly labelled as **DEMONSTRATION DATA** for platform evaluation.

## Architecture & Setup
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, jsPDF + AutoTable.
- **Backend**: Express + TypeScript (`server.ts`) running on port 3000 with Vite middleware, `multer` file ingestion, `pdfjs-dist` page extraction, `mammoth` DOCX extraction, and `@google/genai` (`gemini-4-hydrogen`).
- **Persistence**: Atomic JSON-backed relational store (`data/lexforge-store.json`) with PostgreSQL reference schema provided in `server/db/schema.sql`.

### Environment Variables
Configure `GEMINI_API_KEY` in the AI Studio Secrets panel (or `.env` locally; see `.env.example`).

### Commands
```bash
npm install
npm run dev      # Start full-stack Express + Vite server on port 3000
npm run lint     # TypeScript type check
npm run build    # Build production frontend bundle
npm start        # Run production server
```
