import { BibleBook, BibleChapter, BibleVersion } from '../types/worship';

export interface AvailableSpanishBible {
  slug: string;
  name: string;
  shortLabel: string;
  description: string;
}

export const SPANISH_BIBLE_CATALOG: AvailableSpanishBible[] = [
  {
    slug: 'RV1960',
    name: 'Reina-Valera 1960',
    shortLabel: 'RVR1960',
    description: 'Traducción clásica de mayor uso en iglesias hispanas',
  },
  {
    slug: 'NTV',
    name: 'Nueva Traducción Viviente, 2009',
    shortLabel: 'NTV',
    description: 'Lenguaje claro y contemporáneo',
  },
  {
    slug: 'LBLA',
    name: 'La Biblia de las Américas, 1997',
    shortLabel: 'LBLA',
    description: 'Traducción fiel y precisa de los textos originales',
  },
  {
    slug: 'PDT',
    name: 'Palabra de Dios para Todos',
    shortLabel: 'PDT',
    description: 'Lectura sencilla ideal para toda la congregación',
  },
  {
    slug: 'RV2004',
    name: 'Reina Valera Gómez 2004',
    shortLabel: 'RVG2004',
    description: 'Revisión tradicional basada en el Textus Receptus',
  },
  {
    slug: 'BTX3',
    name: 'La Biblia Textual 3ra Edición',
    shortLabel: 'BTX3',
    description: 'Enfoque literal y de estudio bíblico',
  },
  {
    slug: 'NTBT',
    name: 'Nueva Traducción BibliaTodo',
    shortLabel: 'NTBT',
    description: 'Distribución abierta para lectura y proyección',
  },
];

interface BollsBookMeta {
  bookid: number;
  name: string;
  chapters: number;
}

interface BollsVerseRow {
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

function cleanVerseText(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Downloads a complete Spanish Bible translation from the free, keyless, CORS-enabled
 * Bolls Life public API and transforms it into a compact IndexedDB-ready BibleVersion.
 */
export async function downloadSpanishBible(
  meta: AvailableSpanishBible,
  onStatus?: (status: string) => void
): Promise<BibleVersion> {
  onStatus?.(`Conectando con ${meta.shortLabel}...`);

  const [booksRes, versesRes] = await Promise.all([
    fetch(`https://bolls.life/get-books/${meta.slug}/`),
    fetch(`https://bolls.life/static/translations/${meta.slug}.json`),
  ]);

  if (!booksRes.ok || !versesRes.ok) {
    throw new Error(
      `No se pudo descargar ${meta.name}. Verifica tu conexión e inténtalo de nuevo.`
    );
  }

  onStatus?.(`Procesando ${meta.shortLabel}...`);

  const booksMeta = (await booksRes.json()) as BollsBookMeta[];
  const rawVerses = (await versesRes.json()) as BollsVerseRow[];

  const bookNameMap = new Map<number, string>();
  for (const b of booksMeta) {
    bookNameMap.set(b.bookid, b.name);
  }

  const grouped = new Map<number, Map<number, Record<string, string>>>();
  let totalVerses = 0;

  for (const row of rawVerses) {
    if (!row || typeof row.text !== 'string') continue;
    const text = cleanVerseText(row.text);
    if (!text) continue;

    let chaptersMap = grouped.get(row.book);
    if (!chaptersMap) {
      chaptersMap = new Map<number, Record<string, string>>();
      grouped.set(row.book, chaptersMap);
    }

    let versesObj = chaptersMap.get(row.chapter);
    if (!versesObj) {
      versesObj = {};
      chaptersMap.set(row.chapter, versesObj);
    }

    versesObj[String(row.verse)] = text;
    totalVerses += 1;
  }

  const books: BibleBook[] = Array.from(grouped.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([bookId, chMap]) => {
      const chapters: BibleChapter[] = Array.from(chMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([number, verses]) => ({ number, verses }));

      return {
        name: bookNameMap.get(bookId) ?? `Libro ${bookId}`,
        chapters,
      };
    });

  if (books.length === 0 || totalVerses === 0) {
    throw new Error(`La descarga de ${meta.name} no devolvió versículos válidos.`);
  }

  return {
    id: `api-${meta.slug.toLowerCase()}`,
    name: meta.name,
    abbrev: meta.shortLabel,
    language: 'es',
    importedAt: Date.now(),
    totalVerses,
    books,
  };
}
