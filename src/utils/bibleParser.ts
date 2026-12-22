import { BibleBook, BibleChapter, BibleVersion } from '../types/worship';

export const SAMPLE_BIBLE: BibleVersion = {
  id: 'sample-rvr1909',
  name: 'Reina-Valera 1909 (Selección)',
  abbrev: 'RVR09',
  language: 'es',
  importedAt: 1734000000000,
  totalVerses: 12,
  isSample: true,
  books: [
    {
      name: 'Josué',
      abbrev: 'Jos',
      chapters: [
        {
          number: 1,
          verses: {
            '9': 'Mira que te mando que te esfuerces y seas valiente: no temas ni desmayes, porque Jehová tu Dios será contigo en donde quiera que estuvieres.',
          },
        },
      ],
    },
    {
      name: 'Salmos',
      abbrev: 'Sal',
      chapters: [
        {
          number: 23,
          verses: {
            '1': 'Jehová es mi pastor; nada me faltará.',
            '2': 'En lugares de delicados pastos me hará yacer: junto a aguas de reposo me pastoreará.',
            '3': 'Confortará mi alma; guiaráme por sendas de justicia por amor de su nombre.',
            '4': 'Aunque ande en valle de sombra de muerte, no temeré mal alguno; porque tú estarás conmigo: tu vara y tu cayado me infundirán aliento.',
            '5': 'Aderezarás mesa delante de mí, en presencia de mis angustiadores: ungiste mi cabeza con aceite: mi copa está rebosando.',
            '6': 'Ciertamente el bien y la misericordia me seguirán todos los días de mi vida: y en la casa de Jehová moraré por largos días.',
          },
        },
      ],
    },
    {
      name: 'Isaías',
      abbrev: 'Isa',
      chapters: [
        {
          number: 41,
          verses: {
            '10': 'No temas, que yo soy contigo; no desmayes, que yo soy tu Dios que te esfuerzo: siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.',
          },
        },
      ],
    },
    {
      name: 'Jeremías',
      abbrev: 'Jer',
      chapters: [
        {
          number: 29,
          verses: {
            '11': 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.',
          },
        },
      ],
    },
    {
      name: 'Juan',
      abbrev: 'Jua',
      chapters: [
        {
          number: 3,
          verses: {
            '16': 'Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.',
          },
        },
      ],
    },
    {
      name: 'Romanos',
      abbrev: 'Rom',
      chapters: [
        {
          number: 8,
          verses: {
            '28': 'Y sabemos que a los que a Dios aman, todas las cosas les ayudan a bien, es a saber, a los que conforme al propósito son llamados.',
          },
        },
      ],
    },
    {
      name: 'Filipenses',
      abbrev: 'Fil',
      chapters: [
        {
          number: 4,
          verses: {
            '13': 'Todo lo puedo en Cristo que me fortalece.',
          },
        },
      ],
    },
  ],
};

function countVerses(books: BibleBook[]): number {
  let total = 0;
  for (const book of books) {
    for (const ch of book.chapters) {
      total += Object.keys(ch.verses).length;
    }
  }
  return total;
}

function makeAbbrev(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/);
  if (words.length >= 2) {
    return words
      .map((w) => (/\d/.test(w) ? w : w[0]))
      .join('')
      .toUpperCase()
      .slice(0, 6);
  }
  return name.slice(0, 5).toUpperCase() || 'BIB';
}

function cleanFileName(filename: string): string {
  return filename.replace(/\.(json|xml)$/i, '').replace(/[_-]+/g, ' ').trim();
}

export function parseBibleJson(raw: string, filename: string): BibleVersion {
  // Strip UTF-8 BOM if present
  const clean = raw.replace(/^\uFEFF/, '').trim();
  const data = JSON.parse(clean) as unknown;
  const fallbackName = cleanFileName(filename) || 'Biblia Importada';
  let name = fallbackName;
  const books: BibleBook[] = [];

  // Format 1: Top-level array of books [{ name/abbrev, chapters: string[][] | obj[] }]
  if (Array.isArray(data)) {
    for (const rawBook of data) {
      if (!rawBook || typeof rawBook !== 'object') continue;
      const b = rawBook as Record<string, unknown>;
      const bookName = String(b.name ?? b.book ?? b.abbrev ?? '').trim();
      const rawChapters = b.chapters;
      if (!bookName || !Array.isArray(rawChapters)) continue;

      const chapters: BibleChapter[] = [];
      rawChapters.forEach((rawCh, idx) => {
        const verses: Record<string, string> = {};
        if (Array.isArray(rawCh)) {
          rawCh.forEach((v, vIdx) => {
            if (typeof v === 'string' && v.trim()) {
              verses[String(vIdx + 1)] = v.trim();
            } else if (v && typeof v === 'object') {
              const vo = v as Record<string, unknown>;
              const num = String(vo.verse ?? vo.number ?? vIdx + 1);
              const text = String(vo.text ?? '').trim();
              if (text) verses[num] = text;
            }
          });
          chapters.push({ number: idx + 1, verses });
        } else if (rawCh && typeof rawCh === 'object') {
          const co = rawCh as Record<string, unknown>;
          const chNum = Number(co.chapter ?? co.number ?? idx + 1);
          if (Array.isArray(co.verses)) {
            co.verses.forEach((v, vIdx) => {
              if (typeof v === 'string' && v.trim()) {
                verses[String(vIdx + 1)] = v.trim();
              } else if (v && typeof v === 'object') {
                const vo = v as Record<string, unknown>;
                const num = String(vo.verse ?? vo.number ?? vIdx + 1);
                const text = String(vo.text ?? '').trim();
                if (text) verses[num] = text;
              }
            });
          } else if (co.verses && typeof co.verses === 'object') {
            for (const [k, v] of Object.entries(co.verses as Record<string, unknown>)) {
              const text = String(v ?? '').trim();
              if (text) verses[k] = text;
            }
          }
          if (Object.keys(verses).length > 0) {
            chapters.push({ number: Number.isNaN(chNum) ? idx + 1 : chNum, verses });
          }
        }
      });

      if (chapters.length > 0) {
        books.push({
          name: bookName,
          abbrev: typeof b.abbrev === 'string' ? b.abbrev : undefined,
          chapters,
        });
      }
    }
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (typeof obj.name === 'string' && obj.name.trim()) name = obj.name.trim();
    else if (typeof obj.version === 'string' && obj.version.trim()) name = obj.version.trim();
    else if (typeof obj.translation === 'string' && obj.translation.trim()) name = obj.translation.trim();

    // Format 2: { books: [...] }
    if (Array.isArray(obj.books)) {
      const nested = parseBibleJson(JSON.stringify(obj.books), name);
      books.push(...nested.books);
    }
    // Format 3: { verses: [{ book/book_name, chapter, verse, text }] }
    else if (Array.isArray(obj.verses)) {
      const bookMap = new Map<string, Map<number, Record<string, string>>>();
      for (const item of obj.verses) {
        if (!item || typeof item !== 'object') continue;
        const v = item as Record<string, unknown>;
        const bookName = String(v.book_name ?? v.book ?? '').trim();
        const chNum = Number(v.chapter);
        const vNum = String(v.verse ?? '').trim();
        const text = String(v.text ?? '').trim();
        if (!bookName || Number.isNaN(chNum) || !vNum || !text) continue;

        if (!bookMap.has(bookName)) bookMap.set(bookName, new Map());
        const chMap = bookMap.get(bookName)!;
        if (!chMap.has(chNum)) chMap.set(chNum, {});
        chMap.get(chNum)![vNum] = text;
      }

      for (const [bookName, chMap] of bookMap.entries()) {
        const chapters: BibleChapter[] = Array.from(chMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([number, verses]) => ({ number, verses }));
        books.push({ name: bookName, chapters });
      }
    }
    // Format 4: Object map { "Génesis": { "1": { "1": "En el principio..." } } }
    else {
      for (const [bookName, chObj] of Object.entries(obj)) {
        if (!chObj || typeof chObj !== 'object' || Array.isArray(chObj)) continue;
        const chapters: BibleChapter[] = [];
        for (const [chKey, vObj] of Object.entries(chObj as Record<string, unknown>)) {
          const chNum = Number(chKey);
          if (Number.isNaN(chNum) || !vObj || typeof vObj !== 'object') continue;
          const verses: Record<string, string> = {};
          if (Array.isArray(vObj)) {
            vObj.forEach((t, idx) => {
              const text = String(t ?? '').trim();
              if (text) verses[String(idx + 1)] = text;
            });
          } else {
            for (const [vKey, t] of Object.entries(vObj as Record<string, unknown>)) {
              const text = String(t ?? '').trim();
              if (text) verses[vKey] = text;
            }
          }
          if (Object.keys(verses).length > 0) {
            chapters.push({ number: chNum, verses });
          }
        }
        if (chapters.length > 0) {
          chapters.sort((a, b) => a.number - b.number);
          books.push({ name: bookName, chapters });
        }
      }
    }
  }

  const totalVerses = countVerses(books);
  if (books.length === 0 || totalVerses === 0) {
    throw new Error(
      'No se reconocieron libros o versículos en el JSON. Asegúrate de usar un formato de Biblia compatible.'
    );
  }

  return {
    id: `bible-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    abbrev: makeAbbrev(name),
    language: 'es',
    importedAt: Date.now(),
    totalVerses,
    books,
  };
}

export function parseBibleXml(raw: string, filename: string): BibleVersion {
  const parser = new DOMParser();
  const doc = parser.parseFromString(raw.replace(/^\uFEFF/, ''), 'text/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('El archivo XML no tiene una estructura válida.');
  }

  const root = doc.documentElement;
  const fallbackName = cleanFileName(filename) || 'Biblia XML';
  const name =
    root.getAttribute('biblename') ||
    root.getAttribute('name') ||
    root.getAttribute('translation') ||
    root.getAttribute('version') ||
    fallbackName;

  // Support Zefania (<BIBLEBOOK>/<CHAPTER>/<VERS>), generic (<book>/<chapter>/<verse>), and short (<b>/<c>/<v>)
  const bookNodes = Array.from(doc.querySelectorAll('BIBLEBOOK, biblebook, book, b'));
  const books: BibleBook[] = [];

  for (const bNode of bookNodes) {
    const bookName =
      bNode.getAttribute('bname') ||
      bNode.getAttribute('name') ||
      bNode.getAttribute('n') ||
      bNode.getAttribute('bnumber') ||
      '';
    if (!bookName.trim()) continue;

    const chapterNodes = Array.from(bNode.querySelectorAll(':scope > CHAPTER, :scope > chapter, :scope > c'));
    const chapters: BibleChapter[] = [];

    for (const cNode of chapterNodes) {
      const chNumRaw =
        cNode.getAttribute('cnumber') ||
        cNode.getAttribute('num') ||
        cNode.getAttribute('number') ||
        cNode.getAttribute('n') ||
        '';
      const chNum = Number(chNumRaw);
      if (Number.isNaN(chNum)) continue;

      const verseNodes = Array.from(cNode.querySelectorAll(':scope > VERS, :scope > vers, :scope > verse, :scope > v'));
      const verses: Record<string, string> = {};

      for (const vNode of verseNodes) {
        const vNum =
          vNode.getAttribute('vnumber') ||
          vNode.getAttribute('num') ||
          vNode.getAttribute('number') ||
          vNode.getAttribute('n') ||
          '';
        const text = (vNode.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (vNum && text) {
          verses[vNum] = text;
        }
      }

      if (Object.keys(verses).length > 0) {
        chapters.push({ number: chNum, verses });
      }
    }

    if (chapters.length > 0) {
      chapters.sort((a, b) => a.number - b.number);
      books.push({ name: bookName.trim(), chapters });
    }
  }

  const totalVerses = countVerses(books);
  if (books.length === 0 || totalVerses === 0) {
    throw new Error(
      'No se encontraron versículos en el XML. Formatos compatibles: Zefania XML, <bible><book><chapter><verse> o <b><c><v>.'
    );
  }

  return {
    id: `bible-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    abbrev: makeAbbrev(name),
    language: 'es',
    importedAt: Date.now(),
    totalVerses,
    books,
  };
}

export async function parseBibleFile(file: File): Promise<BibleVersion> {
  const content = await file.text();
  if (file.name.toLowerCase().endsWith('.xml') || content.trim().startsWith('<')) {
    return parseBibleXml(content, file.name);
  }
  return parseBibleJson(content, file.name);
}
