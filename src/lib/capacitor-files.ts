import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

export function isCapacitorNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Downloads a file on Web (standard anchor download) or on Capacitor Native
 * (writes to Documents/KravyPOS + Cache and opens native Share/Open sheet).
 */
export async function downloadFile(
  data: Blob | Uint8Array | string,
  filename: string,
  mimeType = 'application/octet-stream'
): Promise<void> {
  if (!isCapacitorNative()) {
    let url: string;
    let shouldRevoke = false;

    if (typeof data === 'string' && (data.startsWith('data:') || data.startsWith('blob:') || data.startsWith('http'))) {
      url = data;
    } else {
      const blob = data instanceof Blob ? data : new Blob([data as BlobPart], { type: mimeType });
      url = URL.createObjectURL(blob);
      shouldRevoke = true;
    }

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (shouldRevoke) {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return;
  }

  // Native Capacitor flow
  try {
    await Filesystem.requestPermissions().catch(() => {});

    let base64Data: string;
    if (typeof data === 'string') {
      if (data.startsWith('data:')) {
        base64Data = data.split(',')[1] || '';
      } else if (data.startsWith('http') || data.startsWith('blob:')) {
        const res = await fetch(data);
        const blob = await res.blob();
        base64Data = await blobToBase64(blob);
      } else {
        base64Data = btoa(unescape(encodeURIComponent(data)));
      }
    } else if (data instanceof Blob) {
      base64Data = await blobToBase64(data);
    } else {
      base64Data = uint8ArrayToBase64(data);
    }

    // Save persistently in Documents/KravyPOS
    try {
      await Filesystem.writeFile({
        path: `KravyPOS/${filename}`,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true,
      });
    } catch {
      // Fallback if Documents write is restricted on some Android versions
    }

    // Write to Cache for immediate Share / Open in default viewer
    const cached = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });

    await Share.share({
      title: filename,
      url: cached.uri,
      dialogTitle: `Open or Save ${filename}`,
    });
  } catch (err) {
    console.error('[Capacitor] File download failed:', err);
    throw err;
  }
}

/**
 * Picks an image from Camera or Gallery using @capacitor/camera and returns a File.
 */
export async function pickImageAsFile(
  source: 'camera' | 'photos' | 'prompt' = 'prompt'
): Promise<File | null> {
  try {
    const camSource =
      source === 'camera'
        ? CameraSource.Camera
        : source === 'photos'
        ? CameraSource.Photos
        : CameraSource.Prompt;

    const photo = await Camera.getPhoto({
      quality: 85,
      allowEditing: false,
      resultType: CameraResultType.Base64,
      source: camSource,
    });

    if (!photo.base64String) return null;

    const byteChars = atob(photo.base64String);
    const byteNumbers = new Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
      byteNumbers[i] = byteChars.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const ext = photo.format || 'jpeg';
    const blob = new Blob([byteArray], { type: `image/${ext}` });
    return new File([blob], `photo_${Date.now()}.${ext}`, { type: `image/${ext}` });
  } catch (err) {
    console.error('[Capacitor] Camera/Gallery pick cancelled or failed:', err);
    return null;
  }
}

/**
 * Shares a file (PDF, Excel, Image) or text/URL using Android's native Share Sheet
 * (WhatsApp, Instagram, Gmail, etc.) on Capacitor, or Web Share API on browser.
 */
export async function shareFileOrContent(options: {
  title: string;
  text?: string;
  url?: string;
  file?: { data: Blob | Uint8Array | string; filename: string; mimeType?: string };
}): Promise<void> {
  if (isCapacitorNative()) {
    if (options.file) {
      await downloadFile(options.file.data, options.file.filename, options.file.mimeType);
      return;
    }
    await Share.share({
      title: options.title,
      text: options.text,
      url: options.url,
      dialogTitle: options.title,
    });
    return;
  }

  if (options.file && navigator.share && navigator.canShare) {
    const blob =
      options.file.data instanceof Blob
        ? options.file.data
        : new Blob([options.file.data as BlobPart], { type: options.file.mimeType || 'application/octet-stream' });
    const f = new File([blob], options.file.filename, { type: blob.type });
    if (navigator.canShare({ files: [f] })) {
      await navigator.share({ title: options.title, text: options.text, files: [f] });
      return;
    }
  }

  if (options.file) {
    await downloadFile(options.file.data, options.file.filename, options.file.mimeType);
  } else if (navigator.share) {
    await navigator.share({ title: options.title, text: options.text, url: options.url });
  }
}
