const VECTOR_DIMENSIONS = 1024;

export type TextChunk = {
  ordinal: number;
  content: string;
};

/**
 * Splits clinical guideline text into overlapping chunks along paragraph
 * and sentence boundaries so medical rules stay intact.
 */
export function chunkClinicalText(
  rawText: string,
  maxChars = 850,
  overlapChars = 150
): TextChunk[] {
  const cleaned = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!cleaned) return [];

  if (cleaned.length <= maxChars) {
    return [{ ordinal: 0, content: cleaned }];
  }

  const chunks: TextChunk[] = [];
  let cursor = 0;
  let ordinal = 0;

  while (cursor < cleaned.length) {
    let end = Math.min(cursor + maxChars, cleaned.length);

    if (end < cleaned.length) {
      const windowSlice = cleaned.slice(cursor, end);
      const lastParagraph = windowSlice.lastIndexOf("\n\n");
      const lastSentence = Math.max(
        windowSlice.lastIndexOf(". "),
        windowSlice.lastIndexOf(".\n"),
        windowSlice.lastIndexOf("; ")
      );

      if (lastParagraph > maxChars * 0.45) {
        end = cursor + lastParagraph + 2;
      } else if (lastSentence > maxChars * 0.45) {
        end = cursor + lastSentence + 1;
      }
    }

    const piece = cleaned.slice(cursor, end).trim();
    if (piece.length > 0) {
      chunks.push({ ordinal, content: piece });
      ordinal++;
    }

    if (end >= cleaned.length) break;
    cursor = Math.max(cursor + 1, end - overlapChars);
  }

  return chunks;
}

function fnv1aHash(token: string, seed: number): number {
  let hash = 2166136261 ^ seed;
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Generates a deterministic, L2-normalized 1024-dimensional embedding vector
 * compatible with PostgreSQL `vector(1024)` cosine similarity (`<=>`).
 */
export function buildNormalizedEmbedding1024(text: string): number[] {
  const vec = new Float64Array(VECTOR_DIMENSIONS);
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) {
    return Array.from(vec);
  }

  const words = normalized.split(" ").filter((w) => w.length >= 2);

  for (const word of words) {
    const idxA = fnv1aHash(word, 17) % VECTOR_DIMENSIONS;
    const idxB = fnv1aHash(word, 97) % VECTOR_DIMENSIONS;
    const sign = (fnv1aHash(word, 211) & 1) === 0 ? 1 : -1;

    vec[idxA] += 1.0 * sign;
    vec[idxB] += 0.5 * sign;

    // Add character trigrams for morphological matching (e.g., "melanoma" ~ "melanocytic")
    if (word.length >= 4) {
      for (let i = 0; i <= word.length - 3; i++) {
        const trigram = word.slice(i, i + 3);
        const triIdx = fnv1aHash(trigram, 53) % VECTOR_DIMENSIONS;
        vec[triIdx] += 0.35;
      }
    }
  }

  let normSq = 0;
  for (let i = 0; i < VECTOR_DIMENSIONS; i++) {
    normSq += vec[i] * vec[i];
  }

  const magnitude = Math.sqrt(normSq);
  if (magnitude === 0) {
    return Array.from(vec);
  }

  const result = new Array<number>(VECTOR_DIMENSIONS);
  for (let i = 0; i < VECTOR_DIMENSIONS; i++) {
    result[i] = Number((vec[i] / magnitude).toFixed(6));
  }

  return result;
}

/**
 * Formats a numeric vector array into a PostgreSQL `pgvector` literal string: '[0.12,-0.04,...]'
 */
export function toPgVectorLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`;
}