import { google } from 'googleapis';
import { UploadOptions, UploadResult } from './types';
import { getAuthClient } from './auth';
import { generateFolderName, ensureFolderExists } from './folder';
import { Readable } from 'stream';

export async function uploadToDrive(
  file: File | Buffer | ReadableStream,
  options: UploadOptions = {}
): Promise<UploadResult> {
  const auth = getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  const {
    folderId,
    onProgress,
    mimeType,
    autoCreateFolder = false,
    folderNameTemplate,
    userId
  } = options;

  // Determine file metadata
  let fileName: string;
  let fileSize: number;
  let fileStream: ReadableStream | Buffer | Readable;

  if (typeof File !== 'undefined' && file instanceof File) {
    fileName = file.name;
    fileSize = file.size;
    fileStream = file.stream() as ReadableStream;
  } else if (typeof Buffer !== 'undefined' && file instanceof Buffer) {
    fileName = 'uploaded-file'; // Default name, can be overridden
    fileSize = file.length;
    fileStream = Readable.from(file);
  } else {
    // Assume ReadableStream
    fileName = 'uploaded-file';
    fileSize = 0; // Unknown for streams
    fileStream = file as ReadableStream;
  }

  // Handle folder creation if requested
  let targetFolderId = folderId;
  let folderName: string | undefined;

  if (autoCreateFolder) {
    folderName = generateFolderName(folderNameTemplate, userId);
    targetFolderId = await ensureFolderExists(folderName, folderId);
  }

  const fileMetadata: any = {
    name: fileName,
  };

  if (targetFolderId) {
    fileMetadata.parents = [targetFolderId];
  }

  const media = {
    mimeType: mimeType || (typeof File !== 'undefined' && file instanceof File ? file.type : 'application/octet-stream'),
    body: fileStream,
  };

  try {
    const response = await drive.files.create({
      requestBody: fileMetadata,
      media: media,
      fields: 'id,name,size,mimeType,webViewLink',
    });

    const uploadedFile = response.data;

    return {
      id: uploadedFile.id!,
      name: uploadedFile.name!,
      size: parseInt(uploadedFile.size || '0'),
      mimeType: uploadedFile.mimeType!,
      webViewLink: uploadedFile.webViewLink!,
      folderId: targetFolderId,
      folderName,
    };
  } catch (error) {
    throw new Error('Failed to upload file: ' + (error as Error).message);
  }
}
