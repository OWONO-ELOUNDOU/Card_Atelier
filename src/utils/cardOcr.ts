import type {BusinessCardData} from '../types/card';
import {sanitizeText, sanitizeWebsiteUrl} from './sanitization';

export interface CardOcrResult {
  rawText: string;
  confidence: number;
  extracted: Partial<BusinessCardData>;
}

const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const URL_REGEX =
  /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s,;)]*)?/gi;
const PHONE_CANDIDATE_REGEX =
  /(?:\+?\d[\d\s().-]{6,}\d)/g;

const ROLE_KEYWORDS_REGEX =
  /\b(director|directeur|directrice|manager|responsable|chef|engineer|ingénieur|ingenieur|developer|développeur|developpeur|designer|graphiste|founder|fondateur|fondatrice|ceo|cto|cfo|coo|consultant|consultante|architect|architecte|specialist|spécialiste|specialiste|commercial|technico[- ]commercial|sales|marketing|product|lead|head of|president|président|présidente|gérant|gerant|associé|associe|expert|analyst|analyste|advisor|conseiller|conseillère|avocat|médecin|medecin|freelance|coach|agent|coordinator|coordinatrice|assistant|assistante|chargé|charge|officer|owner|partner)\b/i;

const LOCATION_KEYWORDS_REGEX =
  /\b(paris|lyon|marseille|toulouse|bordeaux|lille|nantes|strasbourg|nice|yaoundé|yaounde|douala|abidjan|dakar|casablanca|rabat|tunis|kinshasa|libreville|geneva|genève|lausanne|zurich|brussels|bruxelles|montreal|montréal|toronto|london|new york|san francisco|berlin|madrid|rome|france|cameroun|cameroon|canada|suisse|switzerland|belgique|belgium|usa|uk|rue|avenue|av\.|boulevard|blvd|bp|p\.o\.|box|cedex|street|st\.|road|rd\.|suite|floor|étage|etage)\b/i;

const COMPANY_SUFFIX_REGEX =
  /\b(sarl|sas|sasu|sa|eurl|inc\.?|llc|ltd\.?|corp\.?|gmbh|ag|bv|group|groupe|studio|atelier|agency|agence|systems|systèmes|systemes|labs?|labo|consulting|conseil|solutions|technologies|tech|digital|design|partners|associes|associés|media|média|network|réseau|services|entreprise|company|co\.|industries|capital|ventures|clinic|clinique|cabinet)\b/i;

function normalizeExtractedUrl(candidate: string): string {
  const trimmed = candidate.replace(/[.,;:|]+$/g, '').trim();
  if (!trimmed || trimmed.includes('@')) return '';
  // Avoid mistaking numeric patterns like 12.34 for URLs
  if (!/[a-zA-Z]{2,}\.[a-zA-Z]{2,}/.test(trimmed)) return '';
  const safe = sanitizeWebsiteUrl(trimmed);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    return `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname === '/' ? '' : parsed.pathname}`.slice(
      0,
      80,
    );
  } catch {
    return trimmed.slice(0, 80);
  }
}

function normalizePhone(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function isLikelyPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Deterministically maps raw OCR text from an English or French business card
 * into structured BusinessCardData fields. Pure function, safe to unit-test.
 */
export function parseBusinessCardText(rawText: string): Partial<BusinessCardData> {
  const cleanedRaw = rawText.replace(/\r/g, '\n');
  const lines = cleanedRaw
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').replace(/^[\s•·|—–-]+|[\s•·|—–-]+$/g, '').trim())
    .filter((line) => line.length >= 2);

  const extracted: Partial<BusinessCardData> = {};
  const consumedLineIndexes = new Set<number>();

  // 1. Extract email address
  const emailMatches = cleanedRaw.match(EMAIL_REGEX);
  if (emailMatches && emailMatches[0]) {
    extracted.email = sanitizeText(emailMatches[0].toLowerCase().trim(), 80);
  }

  // 2. Extract website from text with email addresses removed so email local parts
  // or domains are never mistaken for websites (while allowing a matching real URL).
  const textWithoutEmails = cleanedRaw.replace(EMAIL_REGEX, ' ');
  EMAIL_REGEX.lastIndex = 0;
  const urlMatches = textWithoutEmails.match(URL_REGEX) ?? [];
  for (const match of urlMatches) {
    const normalized = normalizeExtractedUrl(match);
    if (!normalized) continue;
    extracted.website = sanitizeText(normalized, 80);
    break;
  }

  // 3. Extract phone numbers (support up to 2 numbers joined by " / ")
  const phones: string[] = [];
  const phoneSeen = new Set<string>();
  const phoneMatches = cleanedRaw.match(PHONE_CANDIDATE_REGEX) ?? [];
  for (const match of phoneMatches) {
    if (!isLikelyPhone(match)) continue;
    const normalized = normalizePhone(match);
    const key = normalized.replace(/\D/g, '');
    if (phoneSeen.has(key)) continue;
    phoneSeen.add(key);
    phones.push(normalized);
    if (phones.length >= 2) break;
  }
  if (phones.length > 0) {
    extracted.phone = sanitizeText(phones.join(' / '), 50);
  }

  // Mark lines that are purely contact metadata
  lines.forEach((line, idx) => {
    const hasEmail = EMAIL_REGEX.test(line);
    EMAIL_REGEX.lastIndex = 0;
    const hasPhone = (line.match(PHONE_CANDIDATE_REGEX) ?? []).some(isLikelyPhone);
    const hasUrl =
      extracted.website &&
      line.toLowerCase().includes(extracted.website.toLowerCase().split('/')[0]);

    const stripped = line
      .replace(EMAIL_REGEX, '')
      .replace(PHONE_CANDIDATE_REGEX, '')
      .replace(/^(tel|tél|t|mob|mobile|cel|phone|fax|email|e-mail|mail|web|site|www)\s*[:.\-/]?\s*/gi, '')
      .trim();

    if ((hasEmail || hasPhone || hasUrl) && stripped.length < 10) {
      consumedLineIndexes.add(idx);
    }
  });

  // 4. Identify location line
  for (let i = 0; i < lines.length; i += 1) {
    if (consumedLineIndexes.has(i)) continue;
    const line = lines[i];
    if (
      LOCATION_KEYWORDS_REGEX.test(line) &&
      !ROLE_KEYWORDS_REGEX.test(line) &&
      !EMAIL_REGEX.test(line)
    ) {
      EMAIL_REGEX.lastIndex = 0;
      const cleanedLocation = line
        .replace(/^(adresse|address|loc|lieu|ville)\s*[:.-]?\s*/i, '')
        .trim();
      if (cleanedLocation.length >= 3) {
        extracted.location = sanitizeText(cleanedLocation, 60);
        consumedLineIndexes.add(i);
        break;
      }
    }
    EMAIL_REGEX.lastIndex = 0;
  }

  // 5. Identify roles (primary and optional secondary)
  const roleCandidates: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (consumedLineIndexes.has(i)) continue;
    const line = lines[i];
    if (ROLE_KEYWORDS_REGEX.test(line) && line.length <= 60) {
      roleCandidates.push(line);
      consumedLineIndexes.add(i);
      if (roleCandidates.length >= 2) break;
    }
  }
  if (roleCandidates[0]) {
    extracted.primaryRole = sanitizeText(roleCandidates[0], 60);
  }
  if (roleCandidates[1]) {
    extracted.secondaryRole = sanitizeText(roleCandidates[1], 60);
  }

  // 6. Identify company name using legal/industry keywords or uppercase styling
  for (let i = 0; i < lines.length; i += 1) {
    if (consumedLineIndexes.has(i)) continue;
    const line = lines[i];
    if (line.length <= 45 && COMPANY_SUFFIX_REGEX.test(line)) {
      extracted.companyName = sanitizeText(line, 50);
      consumedLineIndexes.add(i);
      break;
    }
  }

  // 7. Pick Full Name from remaining short lines with 2–4 alphabetic words
  const remaining = lines.filter((_, idx) => !consumedLineIndexes.has(idx));
  const nameLineIndex = remaining.findIndex((line) => {
    const words = line.split(/\s+/);
    if (words.length < 2 || words.length > 4) return false;
    if (/\d/.test(line)) return false;
    if (line.length > 48) return false;
    // Reject all-caps brand names when another mixed-case name exists
    const isAllCaps = line === line.toUpperCase() && line !== line.toLowerCase();
    return !isAllCaps && /^[A-Za-zÀ-ÖØ-öø-ÿ'’.-]+(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ'’.-]+)+$/.test(line);
  });

  if (nameLineIndex !== -1) {
    extracted.fullName = sanitizeText(remaining[nameLineIndex], 60);
    remaining.splice(nameLineIndex, 1);
  } else if (remaining.length > 0) {
    const fallbackNameIdx = remaining.findIndex(
      (line) =>
        line.split(/\s+/).length >= 2 &&
        line.split(/\s+/).length <= 4 &&
        !/\d/.test(line) &&
        line.length <= 48,
    );
    if (fallbackNameIdx !== -1) {
      extracted.fullName = sanitizeText(remaining[fallbackNameIdx], 60);
      remaining.splice(fallbackNameIdx, 1);
    }
  }

  // 8. Fill companyName / companyTagline from leftover text lines
  if (!extracted.companyName && remaining.length > 0) {
    const candidate = remaining.shift();
    if (candidate && candidate.length <= 50) {
      extracted.companyName = sanitizeText(candidate, 50);
    }
  }
  if (!extracted.companyTagline && remaining.length > 0) {
    const taglineCandidate = remaining.find((l) => l.length >= 6 && l.length <= 70);
    if (taglineCandidate) {
      extracted.companyTagline = sanitizeText(taglineCandidate, 70);
    }
  }

  return extracted;
}

/**
 * Runs client-side OCR (English + French) on an uploaded business card data URL
 * using Tesseract.js in a Web Worker. No image leaves the user's browser.
 */
export async function runBusinessCardOcr(
  imageDataUrl: string,
  onProgress?: (percent: number) => void,
): Promise<CardOcrResult> {
  if (
    !imageDataUrl ||
    !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(imageDataUrl)
  ) {
    throw new Error('Invalid image format for text capture.');
  }

  const {createWorker} = await import('tesseract.js');
  const worker = await createWorker('eng+fra', 1, {
    logger: (message) => {
      if (message.status === 'recognizing text' && typeof message.progress === 'number') {
        onProgress?.(Math.min(100, Math.round(message.progress * 100)));
      }
    },
  });

  try {
    const result = await worker.recognize(imageDataUrl);
    const rawText = sanitizeText(result.data.text ?? '', 2000).trim();
    const confidence = Math.max(
      0,
      Math.min(100, Math.round(result.data.confidence ?? 0)),
    );
    const extracted = parseBusinessCardText(rawText);
    return {
      rawText,
      confidence,
      extracted,
    };
  } finally {
    await worker.terminate();
  }
}
