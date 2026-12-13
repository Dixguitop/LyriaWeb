export const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const MAX_INPUT_BYTES = 12 * 1024 * 1024;   // antes de comprimir
export const MAX_SEND_BYTES = 4 * 1024 * 1024;     // límite del servidor tras comprimir
export const MAX_IMAGES = 4;
export const MAX_SIDE = 1568;

// Validación previa (pura).
export function validateImageFile(file, currentCount = 0) {
  if (!file) return "No se seleccionó ningún archivo.";
  if (currentCount >= MAX_IMAGES) return `Máximo ${MAX_IMAGES} imágenes por mensaje.`;
  if (!ALLOWED_TYPES.includes(file.type)) return "Formato no admitido. Usa PNG, JPG, WebP o GIF.";
  if (file.size > MAX_INPUT_BYTES) return "La imagen es demasiado grande (máximo 12 MB).";
  return null;
}

// Reduce y recodifica a JPEG (sin enviar el original). La imagen NO se guarda: solo vive en memoria hasta enviarse.
export async function prepareImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);   // el JPEG no tiene transparencia
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  let q = 0.86, dataUrl = canvas.toDataURL("image/jpeg", q);
  while (dataUrl.length * 0.75 > MAX_SEND_BYTES && q > 0.4) { q -= 0.12; dataUrl = canvas.toDataURL("image/jpeg", q); }
  if (dataUrl.length * 0.75 > MAX_SEND_BYTES) throw new Error("La imagen sigue siendo demasiado grande.");
  return { mime: "image/jpeg", data: dataUrl.split(",")[1], preview: dataUrl, name: file.name };
}
