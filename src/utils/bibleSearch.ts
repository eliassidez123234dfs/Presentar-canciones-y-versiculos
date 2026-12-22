import { BibleBook, BibleChapter, BibleVersion } from '../types/worship';

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedBibleQuery {
  bookPrefix: string;
  chapter?: number;
  verseStart?: number;
  verseEnd?: number;
}

/**
 * Parses quick queries like:
 * - "sal" -> { bookPrefix: "sal" }
 * - "jua 3" -> { bookPrefix: "jua", chapter: 3 }
 * - "jua 3:16" -> { bookPrefix: "jua", chapter: 3, verseStart: 16 }
 * - "sal 23:1-4" -> { bookPrefix: "sal", chapter: 23, verseStart: 1, verseEnd: 4 }
 * - "1co 13:4" -> { bookPrefix: "1co", chapter: 13, verseStart: 4 }
 */
export function parseBibleQuery(input: string): ParsedBibleQuery | null {
  const cleaned = normalizeText(input);
  if (cleaned.length < 2) return null;

  const match = cleaned.match(
    /^([1-3]?\s*[a-z]+)\s*(?:(\d+)(?:\s*[:., ]\s*(\d+)(?:\s*-\s*(\d+))?)?)?$/i
  );
  if (!match) return null;

  const bookPrefix = match[1].replace(/\s+/g, '');
  const chapter = match[2] ? Number(match[2]) : undefined;
  const verseStart = match[3] ? Number(match[3]) : undefined;
  const verseEnd = match[4] ? Number(match[4]) : undefined;

  return {
    bookPrefix,
    chapter: chapter && !Number.isNaN(chapter) ? chapter : undefined,
    verseStart: verseStart && !Number.isNaN(verseStart) ? verseStart : undefined,
    verseEnd: verseEnd && !Number.isNaN(verseEnd) ? verseEnd : undefined,
  };
}

export interface BookSuggestion {
  bibleId: string;
  bibleName: string;
  bibleAbbrev: string;
  book: BibleBook;
  chapter?: BibleChapter;
  verseStart?: number;
  verseEnd?: number;
  label: string;
  previewText: string;
}

function matchesBookPrefix(book: BibleBook, prefix: string): boolean {
  const normName = normalizeText(book.name).replace(/\s+/g, '');
  const normWords = normalizeText(book.name).split(' ');
  const normAbbrev = book.abbrev ? normalizeText(book.abbrev).replace(/\s+/g, '') : '';

  if (normName.startsWith(prefix)) return true;
  if (normAbbrev && normAbbrev.startsWith(prefix)) return true;

  // Handle typing "jua" matching "1 Juan", "2 Juan", "3 Juan" or "cor" matching "1 Corintios"
  if (/^[a-z]/.test(prefix) && normWords.length >= 2 && /^[1-3]$/.test(normWords[0])) {
    const rest = normWords.slice(1).join('');
    if (rest.startsWith(prefix)) return true;
  }

  return false;
}

/**
 * Finds all matching books / chapters / verses across installed Bibles so that
 * when several books share the same 3-4 starting letters (e.g., "fil" -> Filipenses / Filemón,
 * "jua" -> Juan / 1 Juan / 2 Juan / 3 Juan), the operator sees every match immediately.
 */
export function findBibleSuggestions(
  bibles: BibleVersion[],
  activeBibleId: string,
  rawQuery: string,
  maxResults = 16
): BookSuggestion[] {
  const parsed = parseBibleQuery(rawQuery);
  if (!parsed || parsed.bookPrefix.length < 2) return [];

  // Prefer active Bible first, then show matches from other installed Bibles
  const orderedBibles = [...bibles].sort((a, b) => {
    if (a.id === activeBibleId) return -1;
    if (b.id === activeBibleId) return 1;
    return 0;
  });

  const results: BookSuggestion[] = [];
  const seenKey = new Set<string>();

  for (const bible of orderedBibles) {
    for (const book of bible.books) {
      if (!matchesBookPrefix(book, parsed.bookPrefix)) continue;

      const targetChapter = parsed.chapter
        ? book.chapters.find((c) => c.number === parsed.chapter)
        : book.chapters[0];

      if (!targetChapter) continue;

      const startV = parsed.verseStart;
      const endV = parsed.verseEnd ?? startV;

      let label = book.name;
      let previewText = '';

      if (parsed.chapter) {
        label = `${book.name} ${targetChapter.number}`;
        if (startV) {
          label += endV && endV > startV ? `:${startV}-${endV}` : `:${startV}`;
          const pieces: string[] = [];
          for (let v = startV; v <= (endV ?? startV); v++) {
            const txt = targetChapter.verses[String(v)];
            if (txt) pieces.push(txt);
          }
          previewText = pieces.join(' ');
        } else {
          const firstKeys = Object.keys(targetChapter.verses)
            .sort((a, b) => Number(a) - Number(b))
            .slice(0, 2);
          previewText = firstKeys.map((k) => `${k}. ${targetChapter.verses[k]}`).join(' ');
        }
      } else {
        const firstVerse =
          targetChapter.verses['1'] ?? Object.values(targetChapter.verses)[0] ?? '';
        previewText = `${book.chapters.length} ${
          book.chapters.length === 1 ? 'capítulo' : 'capítulos'
        } · ${firstVerse}`;
      }

      const uniqueKey = `${bible.id}:${label}`;
      if (seenKey.has(uniqueKey)) continue;
      seenKey.add(uniqueKey);

      results.push({
        bibleId: bible.id,
        bibleName: bible.name,
        bibleAbbrev: bible.abbrev,
        book,
        chapter: parsed.chapter ? targetChapter : undefined,
        verseStart: parsed.verseStart,
        verseEnd: parsed.verseEnd,
        label,
        previewText,
      });

      if (results.length >= maxResults) return results;
    }
  }

  return results;
}

export function formatChapterAsRawText(
  chapter: BibleChapter,
  verseStart?: number,
  verseEnd?: number,
  separator = '\n'
): string {
  const keys = Object.keys(chapter.verses).sort((a, b) => Number(a) - Number(b));
  const filtered = keys.filter((k) => {
    const n = Number(k);
    if (verseStart && n < verseStart) return false;
    if (verseEnd && n > verseEnd) return false;
    return true;
  });
  const useKeys = filtered.length > 0 ? filtered : keys;
  return useKeys.map((k) => `${k} ${chapter.verses[k]}`).join(separator);
}
