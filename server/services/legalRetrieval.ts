import type { StatutoryChunk } from '../../src/types/lexforge.ts';

export interface RankedChunk {
  chunk: StatutoryChunk;
  score: number;
  keywordScore: number;
  semanticScore: number;
  matchedTerms: string[];
}

// Concept synonym clusters to support semantic overlap alongside exact keyword matching
const CONCEPT_EXPANSIONS: Record<string, string[]> = {
  erasure: ['delete', 'deletion', 'forgotten', 'remove', 'purge', 'erase', 'withdrawal'],
  deletion: ['erasure', 'erase', 'forgotten', 'delete', 'purge'],
  breach: ['incident', 'notification', 'notify', 'intimation', '72 hours', '60 calendar days', '3 calendar days', 'supervisory'],
  transfer: ['cross-border', 'third country', 'outside', 'localization', 'adequacy', 'scc', 'clauses'],
  health: ['ephi', 'biometric', 'medical', 'clinical', 'genetic', 'special category', 'sensitive'],
  ai: ['high-risk', 'automated', 'bias', 'human oversight', 'training', 'logging', 'traceability'],
  consent: ['affirmative', 'withdraw', 'opt-out', 'limit use', 'explicit'],
  retention: ['storage limitation', 'six years', 'lifetime', 'logs', 'record-keeping', 'archive'],
  security: ['encryption', 'pseudonymisation', 'access control', 'safeguards', 'confidentiality', 'integrity'],
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

function expandTerms(tokens: string[]): Set<string> {
  const expanded = new Set<string>(tokens);
  for (const token of tokens) {
    for (const [concept, synonyms] of Object.entries(CONCEPT_EXPANSIONS)) {
      if (token === concept || synonyms.includes(token)) {
        expanded.add(concept);
        for (const syn of synonyms) expanded.add(syn);
      }
    }
  }
  return expanded;
}

/**
 * Hybrid Keyword (BM25-style IDF weighting + section match) + Semantic Concept Overlap retrieval.
 * Every returned chunk preserves full document, statute, section, and page traceability.
 */
export function retrieveRelevantChunks(params: {
  query: string;
  jurisdictions?: string[];
  frameworks?: string[];
  corpusChunks: StatutoryChunk[];
  topK?: number;
}): RankedChunk[] {
  const { query, jurisdictions = [], frameworks = [], corpusChunks, topK = 18 } = params;
  if (corpusChunks.length === 0) return [];

  const queryTokens = tokenize(query);
  const expandedQuery = expandTerms(queryTokens);

  // Compute document frequency (DF) for BM25-style weighting
  const docFreq = new Map<string, number>();
  const chunkTokenSets = corpusChunks.map((chunk) => {
    const tokens = new Set(
      tokenize(`${chunk.title} ${chunk.sectionNumber} ${chunk.statute} ${chunk.content} ${chunk.keywords.join(' ')}`)
    );
    for (const t of tokens) {
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
    return tokens;
  });

  const N = corpusChunks.length;
  const normalizedJurisdictions = jurisdictions.map((j) => j.toLowerCase());
  const normalizedFrameworks = frameworks.map((f) => f.toLowerCase());

  const ranked: RankedChunk[] = corpusChunks.map((chunk, idx) => {
    const tokenSet = chunkTokenSets[idx];
    const lowerContent = `${chunk.title} ${chunk.sectionNumber} ${chunk.content}`.toLowerCase();

    let keywordScore = 0;
    const matchedTerms: string[] = [];

    for (const term of queryTokens) {
      if (tokenSet.has(term) || lowerContent.includes(term)) {
        const df = docFreq.get(term) ?? 1;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        keywordScore += idf;
        matchedTerms.push(term);
      }
    }

    let semanticHits = 0;
    for (const concept of expandedQuery) {
      if (lowerContent.includes(concept)) {
        semanticHits += 1;
      }
    }
    const semanticScore = expandedQuery.size > 0 ? semanticHits / Math.sqrt(expandedQuery.size) : 0;

    // Jurisdiction & framework relevance boost
    let scopeBoost = 0;
    const jLower = chunk.jurisdiction.toLowerCase();
    const fLower = chunk.framework.toLowerCase();
    if (
      normalizedJurisdictions.some(
        (j) => jLower.includes(j) || j.includes(jLower) || (j.includes('united states') && jLower.includes('united states'))
      )
    ) {
      scopeBoost += 2.5;
    }
    if (normalizedFrameworks.some((f) => fLower.includes(f) || f.includes(fLower))) {
      scopeBoost += 2.5;
    }
    if (chunk.isHypotheticalAmendment) {
      scopeBoost += 3.0;
    }

    const totalScore = Number((keywordScore * 0.55 + semanticScore * 2.2 + scopeBoost).toFixed(3));
    return {
      chunk,
      score: totalScore,
      keywordScore: Number(keywordScore.toFixed(3)),
      semanticScore: Number(semanticScore.toFixed(3)),
      matchedTerms: Array.from(new Set(matchedTerms)).slice(0, 8),
    };
  });

  return ranked
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
