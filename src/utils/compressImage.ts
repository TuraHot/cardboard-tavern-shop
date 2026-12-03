/**
 * Compress an image file using browser HTML5 Canvas before uploading
 * @param file Original image file from user input
 * @param maxWidth Max width constraint (defaults to 1200px)
 * @param maxHeight Max height constraint (defaults to 1200px)
 * @param quality JPEG compression quality from 0.0 to 1.0 (defaults to 0.82)
 */
const MAX_SOURCE_FILE_BYTES = 15 * 1024 * 1024;

export const compressImage = (
  file: File,
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.82
): Promise<{ blob: Blob; size: number; width: number; height: number }> => {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_SOURCE_FILE_BYTES) {
      reject(new Error('ขนาดไฟล์รูปภาพใหญ่เกินไป (สูงสุด 15MB)'));
      return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Resize proportionally if dimensions exceed max
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context is not available'));
          return;
        }

        // Smooth high quality rendering + dark background fill for transparent PNG/WebP
        ctx.fillStyle = '#0d121f';
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve({
                blob,
                size: blob.size,
                width,
                height,
              });
            } else {
              reject(new Error('Failed to create compressed image blob'));
            }
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};
