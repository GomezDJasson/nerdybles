/**
 * Aplica transformaciones de entrega de Cloudinary sin alterar otros proveedores.
 * Las imágenes originales y sus registros en Google Sheets permanecen intactos.
 */
export function getOptimizedCloudinaryUrl(
  source: string,
  width: number,
): string {
  try {
    const url = new URL(source);

    if (
      url.hostname !== "res.cloudinary.com" ||
      !url.pathname.includes("/image/upload/")
    ) {
      return source;
    }

    const uploadMarker = "/image/upload/";
    const uploadIndex = url.pathname.indexOf(uploadMarker);
    const insertAt = uploadIndex + uploadMarker.length;
    const safeWidth = Math.max(1, Math.round(width));
    const transformation = `f_auto,q_auto,c_limit,w_${safeWidth}`;

    url.pathname = `${url.pathname.slice(0, insertAt)}${transformation}/${url.pathname.slice(insertAt)}`;
    return url.toString();
  } catch {
    return source;
  }
}
