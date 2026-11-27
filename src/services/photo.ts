import { MAX_PHOTO_BYTES, MAX_PHOTO_EDGE } from "../core/homecheck";

/** Downscales to a small JPEG in memory. The original and the result are never written to storage. */
export async function downscalePhoto(file: Blob): Promise<{ mimeType: "image/jpeg"; base64: string; bytes: number }> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_PHOTO_EDGE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  for (const q of [0.8, 0.65, 0.5, 0.4]) {
    const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", q));
    if (blob.size <= MAX_PHOTO_BYTES || q === 0.4) {
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      c.width = c.height = 0; // release pixels
      return { mimeType: "image/jpeg", base64: btoa(bin), bytes: buf.length };
    }
  }
  throw new Error("encode");
}
