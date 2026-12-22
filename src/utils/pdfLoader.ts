import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PresentationDeck, PresentationSlide } from '../types/worship';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Renders a PDF presentation (e.g. exported from PowerPoint/Canva/Keynote)
 * directly into temporary browser memory using URL.createObjectURL (zero Firebase Storage).
 */
export async function loadPdfPresentation(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<PresentationDeck> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const slides: PresentationSlide[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetScale = Math.min(2.2, Math.max(1.0, 1600 / baseViewport.width));
    const viewport = page.getViewport({ scale: targetScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.86)
    );
    if (!blob) continue;

    const objectUrl = URL.createObjectURL(blob);
    slides.push({
      id: `pdf-s-${pageNum}-${Date.now()}`,
      index: pageNum - 1,
      label: `Pág. ${pageNum}`,
      imageUrl: objectUrl,
    });
  }

  return {
    id: `deck-pdf-${Date.now()}`,
    name: file.name.replace(/\.pdf$/i, ''),
    sourceType: 'pdf',
    slides,
    createdAt: Date.now(),
  };
}

/**
 * Loads multiple sequential images into a temporary session-only presentation deck
 * using URL.createObjectURL (instant, zero base64 overhead, zero Firebase Storage).
 */
export async function loadImageSequencePresentation(
  files: FileList | File[]
): Promise<PresentationDeck> {
  const list = Array.from(files)
    .filter((f) => f.type.startsWith('image/'))
    .sort((a, b) =>
      a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' })
    );

  const slides: PresentationSlide[] = list.map((file, idx) => ({
    id: `img-s-${idx + 1}-${Date.now()}`,
    index: idx,
    label: `Img. ${idx + 1}`,
    imageUrl: URL.createObjectURL(file),
  }));

  const baseName =
    list.length === 1
      ? list[0].name.replace(/\.[^.]+$/, '')
      : `Imágenes (${list.length})`;

  return {
    id: `deck-img-${Date.now()}`,
    name: baseName,
    sourceType: 'images',
    slides,
    createdAt: Date.now(),
  };
}

/**
 * Revokes temporary Object URLs when a presentation deck is removed or closed.
 */
export function revokeDeckUrls(deck: PresentationDeck): void {
  for (const slide of deck.slides) {
    if (slide.imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(slide.imageUrl);
    }
  }
}
