"use client";

const MAX_EDGE = 2048;
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Redraws a photo as a JPEG of sensible size. Redrawing also drops the
 * camera metadata, which can hold the exact place the photo was taken.
 */
export async function preparePhoto(file: File): Promise<Blob | null> {
  if (!TYPES.includes(file.type) || file.size > MAX_INPUT_BYTES) return null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  } catch (error) {
    console.error("preparePhoto failed:", error);
    return null;
  }
}
