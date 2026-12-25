import * as ImagePicker from 'expo-image-picker';
import { getAccessToken, getRefreshToken, setTokens } from './authTokens';
import { API_URL } from './config';

type Resource = 'meal' | 'recipe';
interface Signature {
  cloudName: string;
  apiKey: string;
  timestamp: string;
  folder: string;
  signature: string;
}

function requestSignature(resource: Resource, token: string): Promise<Response> {
  return fetch(`${API_URL}/uploads/cloudinary/signature`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ resource }),
  });
}

/**
 * Rotates the access token using the stored refresh token. This endpoint isn't
 * routed through the RTK Query baseQuery (which has its own refresh), so an
 * expired access token here would otherwise just fail the upload. Returns the
 * new access token, or null if the session can't be refreshed.
 */
async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;
  const res = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) return null;
  const payload = await res.json() as { data?: { accessToken?: string; refreshToken?: string } };
  const session = payload.data;
  if (!session?.accessToken || !session.refreshToken) return null;
  await setTokens(session.accessToken, session.refreshToken);
  return session.accessToken;
}

export async function chooseAndUploadImage(resource: Resource): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error('Allow photo library access to choose an image.');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.85,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  let token = await getAccessToken();
  if (!token) throw new Error('Sign in before uploading an image.');

  let signedResponse = await requestSignature(resource, token);
  // The access token may have expired; refresh once and retry before giving up.
  if (signedResponse.status === 401) {
    const refreshedToken = await refreshAccessToken();
    if (!refreshedToken) throw new Error('Your session expired. Sign in again to upload an image.');
    token = refreshedToken;
    signedResponse = await requestSignature(resource, token);
  }
  const signedPayload = await signedResponse.json() as { data?: Signature; message?: string };
  if (!signedResponse.ok || !signedPayload.data) throw new Error(signedPayload.message ?? 'Could not prepare image upload.');
  const signed = signedPayload.data;

  const form = new FormData();
  form.append('file', { uri: asset.uri, name: asset.fileName ?? 'upload.jpg', type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
  form.append('api_key', signed.apiKey);
  form.append('timestamp', signed.timestamp);
  form.append('folder', signed.folder);
  form.append('signature', signed.signature);
  const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const uploaded = await uploadResponse.json() as { secure_url?: string; error?: { message?: string } };
  if (!uploadResponse.ok || !uploaded.secure_url) throw new Error(uploaded.error?.message ?? 'Cloudinary image upload failed.');
  return uploaded.secure_url;
}
