import path from 'path';
import crypto from 'crypto';
import mammoth from 'mammoth';
import type { CorpusDocument, StatutoryChunk } from '../../src/types/lexforge.ts';

interface ExtractedPage {
  pageNumber: number;
  text: string;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'shall', 'have', 'are',
  'not', 'such', 'any', 'may', 'been', 'will', 'which', 'their', 'other',
  'than', 'into', 'under', 'only', 'also', 'where', 'when', 'each', 'more',
]);

export function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOP_WORDS.has(w));
  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([w]) => w);
}

async function extractPdfPages(buffer: Buffer): Promise<ExtractedPage[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const uint8 = new Uint8Array(buffer);
  const loadingTask = pdfjs.getDocument({
    data: uint8,
    useSystemFonts: true,
    verbosity: 0,
  });
  const doc = await loadingTask.promise;
  const pages: ExtractedPage[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    const joined = strings.join(' ').replace(/\s+/g, ' ').trim();
    if (joined) {
      pages.push({ pageNumber: p, text: joined });
    }
  }
  return pages;
}

async function extractDocxPages(buffer: Buffer): Promise<ExtractedPage[]> {
  const result = await mammoth.extractRawText({ buffer });
  const rawText = result.value.trim();
  if (!rawText) return [];
  // Split into ~2200-char logical pages if no explicit form-feed markers exist
  const formFeeds = rawText.split(/\f+/);
  if (formFeeds.length > 1) {
    return formFeeds
      .map((text, idx) => ({ pageNumber: idx + 1, text: text.trim() }))
      .filter((p) => p.text.length > 0);
  }
  const paragraphs = rawText.split(/\n{2,}/);
  const pages: ExtractedPage[] = [];
  let current = '';
  let pageNum = 1;
  for (const para of paragraphs) {
    if (current.length + para.length > 2200 && current.length > 0) {
      pages.push({ pageNumber: pageNum++, text: current.trim() });
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current.trim()) {
    pages.push({ pageNumber: pageNum, text: current.trim() });
  }
  return pages;
}

function extractTextPages(buffer: Buffer, fileType: 'txt' | 'md' | 'json'): ExtractedPage[] {
  let raw = buffer.toString('utf-8').trim();
  if (fileType === 'json') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item, idx) => ({
          pageNumber: typeof item?.pageNumber === 'number' ? item.pageNumber : idx + 1,
          text: typeof item === 'string' ? item : JSON.stringify(item, null, 2),
        }));
      }
      raw = JSON.stringify(parsed, null, 2);
    } catch {
      // Fall back to plain text handling if JSON is malformed
    }
  }
  const explicitPages = raw.split(/\f+|---\s*PAGE\s+\d+\s*---/i);
  if (explicitPages.length > 1) {
    return explicitPages
      .map((t, i) => ({ pageNumber: i + 1, text: t.trim() }))
      .filter((p) => p.text.length > 0);
  }
  const lines = raw.split(/\r?\n/);
  const pages: ExtractedPage[] = [];
  let current = '';
  let pageNumber = 1;
  for (const line of lines) {
    if (current.length + line.length > 2200 && current.length > 0) {
      pages.push({ pageNumber: pageNumber++, text: current.trim() });
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  }
  if (current.trim()) {
    pages.push({ pageNumber, text: current.trim() });
  }
  return pages;
}

const SECTION_HEADING_REGEX =
  /(?:^|\n|\s)((?:Article|Art\.|Section|Sec\.|§|Clause|Rule|Reg\.)\s*\d+(?:\.\d+)*(?:\([a-z0-9]+\))*)/gi;

function segmentPageIntoChunks(
  page: ExtractedPage,
  meta: {
    documentId: string;
    documentName: string;
    statute: string;
    jurisdiction: string;
    framework: string;
    isHypotheticalAmendment?: boolean;
  }
): StatutoryChunk[] {
  const matches = Array.from(page.text.matchAll(SECTION_HEADING_REGEX));
  const chunks: StatutoryChunk[] = [];

  if (matches.length === 0) {
    // Fallback: split long page into clean ~900-char overlapping paragraphs
    const sentences = page.text.split(/(?<=[.!?])\s+/);
    let buffer = '';
    let part = 1;
    for (const s of sentences) {
      if (buffer.length + s.length > 900 && buffer.length > 120) {
        chunks.push({
          id: `chunk_${crypto.randomUUID().slice(0, 10)}`,
          documentId: meta.documentId,
          documentName: meta.documentName,
          statute: meta.statute,
          jurisdiction: meta.jurisdiction,
          framework: meta.framework,
          sectionNumber: `Page ${page.pageNumber}, Excerpt ${part++}`,
          title: `${meta.statute} (Page ${page.pageNumber})`,
          pageNumber: page.pageNumber,
          content: buffer.trim(),
          isDemonstration: false,
          isHypotheticalAmendment: meta.isHypotheticalAmendment,
          keywords: extractKeywords(buffer),
        });
        buffer = s;
      } else {
        buffer = buffer ? `${buffer} ${s}` : s;
      }
    }
    if (buffer.trim()) {
      chunks.push({
        id: `chunk_${crypto.randomUUID().slice(0, 10)}`,
        documentId: meta.documentId,
        documentName: meta.documentName,
        statute: meta.statute,
        jurisdiction: meta.jurisdiction,
        framework: meta.framework,
        sectionNumber: `Page ${page.pageNumber}, Excerpt ${part}`,
        title: `${meta.statute} (Page ${page.pageNumber})`,
        pageNumber: page.pageNumber,
        content: buffer.trim(),
        isDemonstration: false,
        isHypotheticalAmendment: meta.isHypotheticalAmendment,
        keywords: extractKeywords(buffer),
      });
    }
    return chunks;
  }

  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index ?? 0;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? page.text.length) : page.text.length;
    const sectionHeader = matches[i][1].trim();
    const slice = page.text.slice(start, end).trim();
    if (slice.length < 30) continue;

    chunks.push({
      id: `chunk_${crypto.randomUUID().slice(0, 10)}`,
      documentId: meta.documentId,
      documentName: meta.documentName,
      statute: meta.statute,
      jurisdiction: meta.jurisdiction,
      framework: meta.framework,
      sectionNumber: sectionHeader,
      title: `${sectionHeader} — ${meta.statute}`,
      pageNumber: page.pageNumber,
      content: slice,
      isDemonstration: false,
      isHypotheticalAmendment: meta.isHypotheticalAmendment,
      keywords: extractKeywords(slice),
    });
  }

  return chunks;
}

export async function parseLegalCorpusUpload(params: {
  originalFilename: string;
  buffer: Buffer;
  projectId: string | null;
  statute: string;
  jurisdiction: string;
  framework: string;
  uploadedBy: string;
  isHypotheticalAmendment?: boolean;
}): Promise<{ document: CorpusDocument; chunks: StatutoryChunk[] }> {
  const safeName = path.basename(params.originalFilename).replace(/[^\w.\-()\s[\]]/g, '_');
  const ext = path.extname(safeName).toLowerCase().replace('.', '');

  if (!['pdf', 'docx', 'txt', 'md', 'json'].includes(ext)) {
    throw new Error(
      `Unsupported file format ".${ext}". Supported legal corpus formats: PDF, DOCX, TXT, MD, JSON.`
    );
  }

  const fileType = ext as CorpusDocument['fileType'];
  let pages: ExtractedPage[] = [];

  if (fileType === 'pdf') {
    pages = await extractPdfPages(params.buffer);
  } else if (fileType === 'docx') {
    pages = await extractDocxPages(params.buffer);
  } else {
    pages = extractTextPages(params.buffer, fileType);
  }

  if (pages.length === 0) {
    throw new Error(
      `No extractable text found in "${safeName}". If this is a scanned image-only PDF, provide an OCR-processed PDF or text/DOCX file.`
    );
  }

  const documentId = `doc_${crypto.randomUUID().slice(0, 10)}`;
  const chunks: StatutoryChunk[] = [];

  for (const page of pages) {
    const pageChunks = segmentPageIntoChunks(page, {
      documentId,
      documentName: safeName,
      statute: params.statute.trim() || safeName,
      jurisdiction: params.jurisdiction.trim() || 'Unspecified Jurisdiction',
      framework: params.framework.trim() || 'Custom Uploaded Statute',
      isHypotheticalAmendment: params.isHypotheticalAmendment,
    });
    chunks.push(...pageChunks);
  }

  if (chunks.length === 0) {
    throw new Error(`Could not segment "${safeName}" into statutory sections.`);
  }

  const document: CorpusDocument = {
    id: documentId,
    projectId: params.projectId,
    documentName: safeName,
    statute: params.statute.trim() || safeName,
    jurisdiction: params.jurisdiction.trim() || 'Unspecified Jurisdiction',
    framework: params.framework.trim() || 'Custom Uploaded Statute',
    fileType,
    fileSizeBytes: params.buffer.length,
    pageCount: pages.length,
    chunkCount: chunks.length,
    uploadedBy: params.uploadedBy,
    uploadedAt: new Date().toISOString(),
    isDemonstration: false,
    isHypotheticalAmendment: params.isHypotheticalAmendment,
  };

  return { document, chunks };
}
