import { google } from 'googleapis';
import { DeleteResult } from './types';
import { getAuthClient } from './auth';

export async function deleteDriveFile(fileId: string): Promise<DeleteResult> {
  const auth = getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  try {
    await drive.files.delete({
      fileId,
    });

    return {
      success: true,
    };
  } catch (error) {
    return {
      success: false,
      message: (error as Error).message,
    };
  }
}
