import type { PdfItem } from "./hatcher";

// pdf.js is ~2 MB, so it loads only when the user picks a file. The
// legacy build covers older iOS Safari.
export async function readPdfItems(file: File): Promise<PdfItem[][]> {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.min.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  try {
    const doc = await task.promise;
    const pages: PdfItem[][] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const { items } = await (await doc.getPage(i)).getTextContent();
      pages.push(
        items.flatMap((it) =>
          "str" in it ? [{ x: it.transform[4], y: it.transform[5], str: it.str }] : [],
        ),
      );
    }
    return pages;
  } finally {
    void task.destroy();
  }
}
