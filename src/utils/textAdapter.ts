import {
  ChordToken,
  LineAdaptSettings,
  Slide,
  SlideLine,
} from '../types/worship';

const SECTION_REGEX =
  /^\s*(?:\[\s*([^\]]+)\s*\]|((?:Verso|Estrofa|Coro|Pre[-\s]?Coro|Puente|Final|Intro|Outro|Verse|Chorus|Bridge)\s*\d*)\s*[:.-]?)\s*$/i;

const INLINE_SECTION_REGEX =
  /(?:^|\s)(?:\[\s*((?:Verso|Estrofa|Coro|Pre[-\s]?Coro|Puente|Final|Intro|Outro|Verse|Chorus|Bridge)\s*\d*)\s*\]|((?:Verso|Estrofa|Coro|Pre[-\s]?Coro|Puente|Final|Intro|Outro|Verse|Chorus|Bridge)\s*\d*)\s*:)/gi;

const SPLIT_CONNECTORS = new Set([
  'y',
  'e',
  'o',
  'u',
  'ni',
  'que',
  'pero',
  'mas',
  'sino',
  'porque',
  'pues',
  'cuando',
  'donde',
  'para',
  'como',
  'si',
  'aunque',
  'mientras',
  'hasta',
  'desde',
  'con',
  'sin',
  'en',
  'por',
  'sobre',
  'entre',
  'hacia',
  'ante',
  'bajo',
  'tras',
  'según',
  'segun',
  'and',
  'but',
  'or',
  'for',
  'that',
  'when',
  'where',
  'because',
  'with',
  'from',
  'into',
  'to',
  'in',
  'on',
  'by',
]);

export function parseChordsFromLine(raw: string): SlideLine {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return { raw: '', plain: '', segments: [] };
  }

  const chordPattern = /\[([A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G][#b]?)?)\]/g;
  const segments: ChordToken[] = [];
  let lastIndex = 0;
  let currentChord = '';
  let match: RegExpExecArray | null;

  while ((match = chordPattern.exec(cleaned)) !== null) {
    const textBefore = cleaned.slice(lastIndex, match.index);
    if (textBefore.length > 0 || currentChord) {
      segments.push({ chord: currentChord, text: textBefore });
    }
    currentChord = match[1];
    lastIndex = match.index + match[0].length;
  }

  const trailing = cleaned.slice(lastIndex);
  if (trailing.length > 0 || currentChord) {
    segments.push({ chord: currentChord, text: trailing });
  }

  const plain = segments.map((s) => s.text).join('').replace(/\s+/g, ' ').trim();

  if (segments.length === 0) {
    return {
      raw: cleaned,
      plain: cleaned,
      segments: [{ chord: '', text: cleaned }],
    };
  }

  return { raw: cleaned, plain, segments };
}

export function stripChords(text: string): string {
  return text.replace(
    /\[([A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G][#b]?)?)\]/g,
    ''
  );
}

function abbreviateSectionLabel(label: string, fallbackIndex: number): string {
  const lower = label.toLowerCase().trim();
  const numMatch = lower.match(/\d+/);
  const num = numMatch ? numMatch[0] : '';

  if (lower.startsWith('coro') || lower.startsWith('chorus')) return num ? `C${num}` : 'C';
  if (lower.startsWith('pre')) return num ? `PC${num}` : 'PC';
  if (lower.startsWith('puente') || lower.startsWith('bridge')) return num ? `P${num}` : 'P';
  if (lower.startsWith('final') || lower.startsWith('outro')) return 'F';
  if (lower.startsWith('intro')) return 'I';
  if (lower.startsWith('verso') || lower.startsWith('estrofa') || lower.startsWith('verse')) {
    return num ? `V${num}` : `V${fallbackIndex}`;
  }
  return label.slice(0, 4).toUpperCase() || `S${fallbackIndex}`;
}

/**
 * Splits a single line of text (even a very long unbroken paragraph or song pasted
 * on one single line) into visually balanced lines respecting punctuation and
 * natural Spanish/English phrase boundaries while preventing orphan words.
 */
export function wrapBalancedLines(rawText: string, maxChars: number): string[] {
  const trimmed = rawText.replace(/\s+/g, ' ').trim();
  if (!trimmed) return [];

  const plainLen = stripChords(trimmed).length;
  if (plainLen <= maxChars) {
    return [trimmed];
  }

  // Keep chord tags attached to their following word token so chords stay anchored
  const tokens = trimmed.match(/(?:\[[^\]]+\])*[^\s]+/g) ?? [];
  if (tokens.length <= 1) return [trimmed];

  const plainTokens = tokens.map((t) => stripChords(t));
  const targetChars = Math.max(18, Math.min(64, maxChars));

  // Estimate number of lines needed
  const estimatedLines = Math.max(2, Math.ceil(plainLen / (targetChars * 0.9)));
  const idealWidth = Math.min(targetChars, Math.ceil(plainLen / estimatedLines));

  const n = tokens.length;
  const dp = new Array<number>(n + 1).fill(Infinity);
  const nextBreak = new Array<number>(n + 1).fill(n);
  dp[n] = 0;

  const linePlainLength = (start: number, end: number): number => {
    let len = 0;
    for (let k = start; k < end; k++) {
      len += plainTokens[k].length;
      if (k < end - 1) len += 1;
    }
    return len;
  };

  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j <= n; j++) {
      const len = linePlainLength(i, j);
      // Always allow a single long word on its own line
      if (j > i + 1 && len > targetChars * 1.18) {
        break;
      }

      const lastWord = plainTokens[j - 1];
      const nextWord = j < n ? plainTokens[j].toLowerCase().replace(/^[^a-záéíóúñü]+/i, '') : '';
      const isLastLine = j === n;

      // Quadratic raggedness penalty against idealWidth
      const diff = idealWidth - len;
      let cost = isLastLine && len <= targetChars
        ? Math.pow(Math.max(0, idealWidth * 0.65 - len), 2) * 0.6
        : diff * diff;

      // Overflow soft penalty when slightly above maxChars
      if (len > targetChars) {
        cost += (len - targetChars) * (len - targetChars) * 6;
      }

      // Strongly avoid single-word orphan lines
      if (j - i === 1 && n > 2) {
        cost += 2200;
      }

      // Reward natural punctuation breaks
      if (!isLastLine) {
        if (/[.!?;:]$/.test(lastWord)) {
          cost -= 420;
        } else if (/[,»”")]$/.test(lastWord)) {
          cost -= 240;
        } else if (SPLIT_CONNECTORS.has(nextWord)) {
          cost -= 95;
        }
        // Discourage ending a line right after a short connector/article
        const lastClean = lastWord.toLowerCase().replace(/[^a-záéíóúñü]/gi, '');
        if (
          ['el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'al', 'a', 'y', 'o', 'en', 'mi', 'tu', 'su', 'que', 'por', 'con', 'para', 'sin'].includes(
            lastClean
          )
        ) {
          cost += 260;
        }
      }

      const total = cost + dp[j];
      if (total < dp[i]) {
        dp[i] = total;
        nextBreak[i] = j;
      }
    }
  }

  const lines: string[] = [];
  let idx = 0;
  while (idx < n) {
    const end = nextBreak[idx];
    lines.push(tokens.slice(idx, end).join(' '));
    idx = end;
  }

  return lines;
}

interface RawSection {
  label: string;
  body: string;
}

function splitIntoSections(rawText: string, ignoreOriginalBreaks: boolean): RawSection[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  // Normalize inline section headers like "...en paz. Coro: Porque él vive..." into dedicated lines
  const withSectionNewlines = normalized.replace(
    INLINE_SECTION_REGEX,
    (fullMatch, bracketed, coloned) => {
      const label = (bracketed || coloned || '').trim();
      if (!label) return fullMatch;
      return `\n[${label}]\n`;
    }
  );

  // If ignoring original breaks, keep only explicit section headers and `---` manual breaks
  if (ignoreOriginalBreaks) {
    const rawBlocks = withSectionNewlines.split(/\n+/);
    const sections: RawSection[] = [];
    let currentLabel = '';
    let buffer: string[] = [];
    let autoCount = 1;

    const flush = () => {
      const text = buffer.join(' ').replace(/\s+/g, ' ').trim();
      if (text) {
        sections.push({
          label: currentLabel ? abbreviateSectionLabel(currentLabel, autoCount) : `V${autoCount}`,
          body: text,
        });
        autoCount += 1;
      }
      buffer = [];
    };

    for (const line of rawBlocks) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/^-{3,}$/.test(trimmed)) {
        flush();
        continue;
      }
      const match = trimmed.match(SECTION_REGEX);
      if (match) {
        flush();
        currentLabel = (match[1] || match[2] || '').trim();
      } else {
        buffer.push(trimmed);
      }
    }
    flush();
    return sections;
  }

  // Respect blank lines and `---` manual slide dividers as explicit slide/section breaks
  const lines = withSectionNewlines.split('\n');
  const sections: RawSection[] = [];
  let currentLabel = '';
  let buffer: string[] = [];
  let autoCount = 1;

  const flush = () => {
    const clean = buffer.map((l) => l.trim()).filter(Boolean);
    if (clean.length > 0) {
      sections.push({
        label: currentLabel ? abbreviateSectionLabel(currentLabel, autoCount) : `V${autoCount}`,
        body: clean.join('\n'),
      });
      autoCount += 1;
    }
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (/^-{3,}$/.test(trimmed)) {
      flush();
      continue;
    }
    const match = trimmed.match(SECTION_REGEX);
    if (match) {
      flush();
      currentLabel = (match[1] || match[2] || '').trim();
    } else {
      buffer.push(trimmed);
    }
  }
  flush();

  return sections;
}

function splitLongSentencesForSingleBlock(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  // Break at major sentence delimiters while keeping punctuation attached
  const parts = cleaned.match(/[^.!?;:]+[.!?;:]*\s*/g) ?? [cleaned];
  return parts.map((p) => p.trim()).filter(Boolean);
}

function splitIntoVerseBlocks(rawText: string): { label: string; text: string }[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  // Prefer line-based numbered verses ("1 En el principio...", "16 Porque de tal manera...")
  const rawLines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/^-{3,}$/.test(l));

  const numberedLineCount = rawLines.filter((l) => /^\d{1,3}(?:[:.\s-]+)\S/.test(l)).length;
  if (numberedLineCount >= 1) {
    const blocks: { label: string; text: string }[] = [];
    for (const line of rawLines) {
      // Check if a single line contains multiple inline numbered verses
      const inlineParts = line.split(/(?=(?:^|\s)\d{1,3}\s+[A-ZÁÉÍÓÚÑ¡¿"«])/g).map((p) => p.trim()).filter(Boolean);
      const partsToUse = inlineParts.length > 1 ? inlineParts : [line];

      for (const part of partsToUse) {
        const match = part.match(/^(\d{1,3})(?:[:.\s-]+)(.+)$/);
        if (match) {
          blocks.push({ label: `v.${match[1]}`, text: `${match[1]} ${match[2].trim()}` });
        } else if (blocks.length > 0) {
          blocks[blocks.length - 1].text += ` ${part}`;
        } else {
          blocks.push({ label: `v.${blocks.length + 1}`, text: part });
        }
      }
    }
    return blocks;
  }

  // Fallback for unnumbered text: split on blank lines, ---, or sentence boundaries
  const byBlank = normalized
    .split(/(?:\n\s*\n+|^\s*-{3,}\s*$)/m)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (byBlank.length > 1) {
    return byBlank.map((text, idx) => ({ label: `v.${idx + 1}`, text }));
  }

  const sentences = splitLongSentencesForSingleBlock(normalized);
  return sentences.map((text, idx) => ({ label: `v.${idx + 1}`, text }));
}

function splitIntoSpaceBlocks(rawText: string): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  // Split by blank lines (\n\n), manual dividers (---), or 2+ consecutive spaces/tabs
  const chunks = normalized
    .split(/(?:\n[ \t]*\n+|\n\s*-{3,}\s*\n|[ \t]{2,})/)
    .map((block) =>
      block
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !/^-{3,}$/.test(l))
        .join('\n')
        .trim()
    )
    .filter(Boolean);

  return chunks;
}

/**
 * Main adaptation engine: transforms raw text (multi-line, messy copy-paste, or
 * one single unbroken line) into ready-to-project slides by line count, verse,
 * blank-line/double-space separation, or manual breaks.
 */
export function adaptTextToSlides(
  rawText: string,
  settings: LineAdaptSettings,
  itemPrefix = 'item'
): Slide[] {
  const maxChars = Math.max(20, Math.min(64, settings.maxCharsPerLine || 38));

  if (settings.mode === 'by-verse') {
    const verseBlocks = splitIntoVerseBlocks(rawText);
    return verseBlocks.map((block, idx) => {
      const wrapped = wrapBalancedLines(block.text, maxChars);
      return {
        id: `${itemPrefix}-v-${idx + 1}`,
        label: block.label,
        lines: wrapped.map((l) => parseChordsFromLine(l)),
      };
    });
  }

  if (settings.mode === 'by-space') {
    const spaceBlocks = splitIntoSpaceBlocks(rawText);
    return spaceBlocks.map((block, idx) => {
      const rawLines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      const outLines: string[] = [];
      for (const line of rawLines) {
        if (stripChords(line).length > maxChars) {
          outLines.push(...wrapBalancedLines(line, maxChars));
        } else {
          outLines.push(line);
        }
      }
      return {
        id: `${itemPrefix}-sp-${idx + 1}`,
        label: `B${idx + 1}`,
        lines: outLines.map((l) => parseChordsFromLine(l)),
      };
    });
  }

  const sections = splitIntoSections(rawText, settings.ignoreOriginalBreaks);
  if (sections.length === 0) return [];

  if (settings.mode === 'manual') {
    return sections.map((section, idx) => {
      const lines = section.body
        .split('\n')
        .map((l) => parseChordsFromLine(l))
        .filter((l) => l.plain.length > 0 || l.segments.some((s) => s.chord));
      return {
        id: `${itemPrefix}-m-${idx + 1}`,
        label: section.label,
        lines,
      };
    });
  }

  const linesPerSlide =
    settings.mode === '2-lines' ? 2 : settings.mode === '3-lines' ? 3 : 4;

  const slides: Slide[] = [];
  let slideCounter = 1;

  for (const section of sections) {
    const rawLines = section.body.split('\n').map((l) => l.trim()).filter(Boolean);
    const balancedLines: string[] = [];

    for (const line of rawLines) {
      const plainLength = stripChords(line).length;
      if (plainLength > maxChars * 1.9) {
        // Long single-line block: split into sentence phrases first, then balance cleanly
        const sentences = splitLongSentencesForSingleBlock(line);
        if (sentences.length > 1) {
          for (const sentence of sentences) {
            balancedLines.push(...wrapBalancedLines(sentence, maxChars));
          }
        } else {
          balancedLines.push(...wrapBalancedLines(line, maxChars));
        }
      } else if (plainLength > maxChars) {
        balancedLines.push(...wrapBalancedLines(line, maxChars));
      } else {
        balancedLines.push(line);
      }
    }

    // Group into slides of `linesPerSlide`, avoiding lonely 1-line trailing slide when merging keeps balance
    let i = 0;
    const sectionChunks: string[][] = [];
    while (i < balancedLines.length) {
      sectionChunks.push(balancedLines.slice(i, i + linesPerSlide));
      i += linesPerSlide;
    }

    // Rebalance if last chunk has only 1 line and previous chunk has >= linesPerSlide
    if (sectionChunks.length >= 2) {
      const last = sectionChunks[sectionChunks.length - 1];
      const prev = sectionChunks[sectionChunks.length - 2];
      if (last.length === 1 && prev.length === linesPerSlide && linesPerSlide === 2) {
        // Keep 3 lines cleanly OR borrow? If user explicitly chose 2 lines, leave 2+1 so it never exceeds 2
        // Wait: for 3 lines, 3+1 -> 2+2 is WAY cleaner!
      } else if (last.length === 1 && prev.length === 3 && linesPerSlide >= 3) {
        const moved = prev.pop()!;
        last.unshift(moved);
      } else if (last.length === 1 && prev.length === 4 && linesPerSlide === 4) {
        const moved = prev.pop()!;
        last.unshift(moved);
      }
    }

    sectionChunks.forEach((chunk, chunkIdx) => {
      const labelSuffix =
        sectionChunks.length > 1 ? `${section.label}.${chunkIdx + 1}` : section.label;
      slides.push({
        id: `${itemPrefix}-s-${slideCounter}`,
        label: labelSuffix,
        lines: chunk.map((l) => parseChordsFromLine(l)),
      });
      slideCounter += 1;
    });
  }

  return slides;
}

/**
 * Serializes an array of slides back into editable raw text with `---` manual breaks.
 */
export function slidesToManualRawText(slides: Slide[]): string {
  return slides
    .map((slide) => {
      const body = slide.lines.map((l) => l.raw || l.plain).join('\n');
      return body;
    })
    .filter(Boolean)
    .join('\n\n---\n\n');
}

export function splitSlideAtLine(
  slides: Slide[],
  slideId: string,
  lineIndex: number
): Slide[] {
  const result: Slide[] = [];
  for (const slide of slides) {
    if (slide.id !== slideId || lineIndex <= 0 || lineIndex >= slide.lines.length) {
      result.push(slide);
      continue;
    }
    const firstPart = slide.lines.slice(0, lineIndex);
    const secondPart = slide.lines.slice(lineIndex);
    result.push({
      ...slide,
      id: `${slide.id}-a`,
      label: `${slide.label.replace(/\.\d+$/, '')}.1`,
      lines: firstPart,
    });
    result.push({
      ...slide,
      id: `${slide.id}-b-${Date.now().toString(36).slice(-3)}`,
      label: `${slide.label.replace(/\.\d+$/, '')}.2`,
      lines: secondPart,
    });
  }
  return result;
}

export function mergeSlideWithNext(slides: Slide[], slideId: string): Slide[] {
  const idx = slides.findIndex((s) => s.id === slideId);
  if (idx < 0 || idx >= slides.length - 1) return slides;

  const current = slides[idx];
  const next = slides[idx + 1];
  const merged: Slide = {
    ...current,
    lines: [...current.lines, ...next.lines],
  };

  return [...slides.slice(0, idx), merged, ...slides.slice(idx + 2)];
}

export function isLikelySingleLineJammed(rawText: string): boolean {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.some((l) => stripChords(l).length > 90);
}
