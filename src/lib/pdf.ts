import { pdfToPng } from "pdf-to-png-converter";

export async function pdfToImages(buf: Buffer): Promise<
  Array<{ data: string; mimeType: string }>
> {
  const pages = await pdfToPng(buf, { outputFolder: undefined as never });
  return pages
    .filter((p): p is typeof p & { content: Buffer } => Boolean(p.content))
    .map((p) => ({
      data: p.content.toString("base64"),
      mimeType: "image/png",
    }));
}
