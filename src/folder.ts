import { google } from 'googleapis';
import { CreateFolderOptions, CreateFolderResult } from './types';
import { getAuthClient } from './auth';

export async function createFolder(options: CreateFolderOptions): Promise<CreateFolderResult> {
  const auth = getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  const fileMetadata = {
    name: options.name,
    mimeType: 'application/vnd.google-apps.folder',
    ...(options.parentId && { parents: [options.parentId] }),
  };

  try {
    const response = await drive.files.create({
      requestBody: fileMetadata,
      fields: 'id,name,webViewLink',
    });

    const folder = response.data;

    return {
      id: folder.id!,
      name: folder.name!,
      webViewLink: folder.webViewLink!,
    };
  } catch (error) {
    throw new Error('Failed to create folder: ' + (error as Error).message);
  }
}

export function generateFolderName(template?: string, userId?: string): string {
  const now = new Date();
  const timestamp = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const time = now.toTimeString().split(' ')[0].replace(/:/g, '-'); // HH-MM-SS

  if (template) {
    return template
      .replace('{timestamp}', timestamp)
      .replace('{time}', time)
      .replace('{userId}', userId || 'anonymous')
      .replace('{date}', timestamp)
      .replace('{datetime}', `${timestamp}_${time}`);
  }

  // Default template: "Uploads_{userId}_{timestamp}"
  const userPart = userId ? `_${userId}` : '';
  return `Uploads${userPart}_${timestamp}`;
}

export async function ensureFolderExists(
  folderName: string,
  parentId?: string
): Promise<string> {
  const auth = getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  try {
    // Check if folder already exists
    const searchResponse = await drive.files.list({
      q: `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parentId ? ` and '${parentId}' in parents` : ''}`,
      fields: 'files(id,name)',
    });

    if (searchResponse.data.files && searchResponse.data.files.length > 0) {
      return searchResponse.data.files[0].id!;
    }

    // Create new folder
    const createResult = await createFolder({
      name: folderName,
      parentId,
    });

    return createResult.id;
  } catch (error) {
    throw new Error('Failed to ensure folder exists: ' + (error as Error).message);
  }
}
