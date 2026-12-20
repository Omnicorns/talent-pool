/**
 * Foto dokumen (ijazah, sertifikat, dll.) dari HP sering 3–8 MB. Supaya tetap muat di batas 2 MB
 * tanpa kandidat harus mengecilkan sendiri, foto JPG/PNG yang terlalu besar diperkecil di browser
 * (sisi terpanjang maks. 2400 px, JPEG kualitas menurun bertahap) sebelum diunggah.
 * File PDF dan foto yang sudah cukup kecil dikembalikan apa adanya.
 */
export async function shrinkImageToLimit(file: File, maxBytes: number): Promise<File> {
  if (file.size <= maxBytes || !/^image\/(jpeg|png)$/i.test(file.type || '') && !/\.(jpe?g|png)$/i.test(file.name)) return file;
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { return file; }
  let scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  let quality = 0.86;
  let blob: Blob | null = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.fillStyle = '#ffffff';                 // PNG transparan -> latar putih
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= maxBytes) break;
    if (quality > 0.6) quality -= 0.1; else scale *= 0.8;
  }
  bitmap.close?.();
  if (!blob || blob.size > maxBytes) return file;   // gagal diperkecil: biarkan validasi ukuran yang menolak
  const name = file.name.replace(/\.(jpe?g|png)$/i, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
}
