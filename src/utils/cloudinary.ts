import type { PostImage } from '../types';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    CLOUD_NAME &&
      UPLOAD_PRESET &&
      CLOUD_NAME !== 'your_cloudinary_cloud_name' &&
      UPLOAD_PRESET !== 'bahrain_malayali_unsigned'
  ) || Boolean(CLOUD_NAME && UPLOAD_PRESET && !CLOUD_NAME.startsWith('your_'));
}

export async function uploadImageToCloudinary(
  file: File,
  folder = 'bahrain_malayali/posts'
): Promise<PostImage> {
  if (!CLOUD_NAME || !UPLOAD_PRESET || CLOUD_NAME.startsWith('your_')) {
    throw new Error('CLOUDINARY_NOT_CONFIGURED');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('folder', folder);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/image/upload`;
  const response = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Cloudinary upload failed: ${errText}`);
  }

  const data = (await response.json()) as { secure_url?: string; public_id?: string };
  if (!data.secure_url || !data.public_id) {
    throw new Error('Invalid Cloudinary response');
  }

  return {
    secure_url: data.secure_url,
    public_id: data.public_id,
  };
}
