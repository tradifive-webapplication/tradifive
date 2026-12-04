export type ProfileImageKind = 'avatar' | 'banner';

export interface ProfileImagePolicy {
  kind: ProfileImageKind;
  label: string;
  maxInputBytes: number;
  maxInputLabel: string;
  maxWidth: number;
  maxHeight: number;
  quality: number;
  maxStoredBytes: number;
}

export const MAX_AVATAR_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_COVER_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const PROFILE_IMAGE_POLICIES: Record<ProfileImageKind, ProfileImagePolicy> = {
  avatar: {
    kind: 'avatar',
    label: 'Profile photo',
    maxInputBytes: MAX_AVATAR_FILE_BYTES,
    maxInputLabel: '2 MB',
    maxWidth: 512,
    maxHeight: 512,
    quality: 0.85,
    maxStoredBytes: 400 * 1024, // <= 400 KB after compression
  },
  banner: {
    kind: 'banner',
    label: 'Cover photo',
    maxInputBytes: MAX_COVER_FILE_BYTES,
    maxInputLabel: '5 MB',
    maxWidth: 1600,
    maxHeight: 900,
    quality: 0.82,
    maxStoredBytes: 900 * 1024, // <= 900 KB after compression
  },
};

export function formatFileSizeMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getProfileStorageObjectPath(userId: string, kind: ProfileImageKind): string {
  const safeUserId = String(userId || '').trim();
  return `${safeUserId}/${kind}.jpg`;
}

export function withCacheBuster(publicUrl: string, timestamp: number = Date.now()): string {
  if (!publicUrl) return '';
  const separator = publicUrl.includes('?') ? '&' : '?';
  return `${publicUrl}${separator}t=${timestamp}`;
}

export type ProfileImageValidationResult =
  | { ok: true; policy: ProfileImagePolicy }
  | { ok: false; error: string };

export function validateProfileImageFile(
  file: { type?: string; size: number; name?: string } | null | undefined,
  kind: ProfileImageKind
): ProfileImageValidationResult {
  const policy = PROFILE_IMAGE_POLICIES[kind];

  if (!file) {
    return { ok: false, error: `Please choose a ${policy.label.toLowerCase()} image.` };
  }

  const mime = String(file.type || '').toLowerCase();
  if (mime === 'image/svg+xml') {
    return {
      ok: false,
      error: `${policy.label} must be a JPG, PNG, or WebP image (SVG is not allowed).`,
    };
  }

  const hasImageExtension = /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(String(file.name || ''));
  if ((!mime || !mime.startsWith('image/')) && !hasImageExtension) {
    return {
      ok: false,
      error: `${policy.label} must be a valid image file (JPG, PNG, or WebP).`,
    };
  }

  if (file.size <= 0) {
    return { ok: false, error: `Selected ${policy.label.toLowerCase()} file is empty.` };
  }

  if (file.size > policy.maxInputBytes) {
    return {
      ok: false,
      error: `${policy.label} must be ${policy.maxInputLabel} or smaller (selected ${formatFileSizeMb(file.size)}).`,
    };
  }

  return { ok: true, policy };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image data.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unsupported or corrupted image file. Please try JPG or PNG.'));
    img.src = src;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode image to JPEG.'));
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Validates, resizes, and compresses a DP/Cover image to JPEG so storage usage
 * stays bounded per user even at scale.
 */
export async function compressProfileImageToJpeg(
  file: File,
  kind: ProfileImageKind
): Promise<{ blob: Blob; dataUrl: string }> {
  const validation = validateProfileImageFile(file, kind);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  const { policy } = validation;

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const scale = Math.min(1, policy.maxWidth / Math.max(1, img.width), policy.maxHeight / Math.max(1, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing canvas is unavailable in this browser.');
  }

  // Paint white base before JPEG conversion so transparent PNGs never turn black
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const qualitySteps = [policy.quality, 0.72, 0.6];
  let bestBlob: Blob | null = null;
  let bestQuality = policy.quality;

  for (const q of qualitySteps) {
    const candidate = await canvasToJpegBlob(canvas, q);
    bestBlob = candidate;
    bestQuality = q;
    if (candidate.size <= policy.maxStoredBytes) {
      break;
    }
  }

  if (!bestBlob || bestBlob.size > policy.maxStoredBytes) {
    throw new Error(
      `Compressed ${policy.label.toLowerCase()} is still too large. Please choose a simpler or smaller image.`
    );
  }

  return {
    blob: bestBlob,
    dataUrl: canvas.toDataURL('image/jpeg', bestQuality),
  };
}
