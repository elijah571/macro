import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from './config';

type Resource = 'meal' | 'recipe';
interface Signature {
  cloudName: string;
  apiKey: string;
  timestamp: string;
  folder: string;
  signature: string;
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
  const token = await AsyncStorage.getItem('@macromate/access-token');
  if (!token) throw new Error('Sign in before uploading an image.');

  const signedResponse = await fetch(`${API_URL}/uploads/cloudinary/signature`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ resource }),
  });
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
