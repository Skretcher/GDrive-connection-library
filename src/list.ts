import { google } from 'googleapis';
import { ListOptions, ListResult, DriveFile } from './types';
import { getAuthClient } from './auth';

export async function listDriveFiles(options: ListOptions = {}): Promise<ListResult> {
  const auth = getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  const { folderId, pageSize = 100, orderBy = 'modifiedTime desc' } = options;

  const query = folderId ? `'${folderId}' in parents` : '';

  try {
    const response = await drive.files.list({
      q: query,
      pageSize,
      orderBy,
      fields: 'files(id,name,size,mimeType,modifiedTime,webViewLink),nextPageToken',
    });

    const files: DriveFile[] = response.data.files?.map(file => ({
      id: file.id!,
      name: file.name!,
      size: parseInt(file.size || '0'),
      mimeType: file.mimeType!,
      modifiedTime: file.modifiedTime!,
      webViewLink: file.webViewLink!,
    })) || [];

    return {
      files,
      nextPageToken: response.data.nextPageToken || undefined,
    };
  } catch (error) {
    throw new Error('Failed to list files: ' + (error as Error).message);
  }
}
