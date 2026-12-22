import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PresentationDeck, PresentationSlide } from '../types/worship';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Renders a PDF presentation (e.g. exported from PowerPoint/Canva/Keynote)
 * into crisp session-only slide images without storing them permanently in IndexedDB.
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
    // Target crisp 1080p-ready width (~1600px) while keeping memory light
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

    const imageUrl = canvas.toDataURL('image/jpeg', 0.86);
    slides.push({
      id: `pdf-s-${pageNum}-${Date.now()}`,
      index: pageNum - 1,
      label: `Pág. ${pageNum}`,
      imageUrl,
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
 * Loads multiple sequential images into a temporary session-only presentation deck,
 * sorted naturally by filename (e.g. slide1, slide2, slide10).
 */
export async function loadImageSequencePresentation(
  files: FileList | File[]
): Promise<PresentationDeck> {
  const list = Array.from(files)
    .filter((f) => f.type.startsWith('image/'))
    .sort((a, b) =>
      a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' })
    );

  const slides: PresentationSlide[] = [];
  for (let idx = 0; idx < list.length; idx++) {
    const file = list[idx];
    const imageUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    slides.push({
      id: `img-s-${idx + 1}-${Date.now()}`,
      index: idx,
      label: `Img. ${idx + 1}`,
      imageUrl,
    });
  }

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
