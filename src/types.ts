export interface AuthOptions {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface UploadOptions {
  folderId?: string;
  onProgress?: (progress: number) => void;
  mimeType?: string;
  autoCreateFolder?: boolean;
  folderNameTemplate?: string;
  userId?: string;
}

export interface UploadResult {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  webViewLink: string;
  folderId?: string;
  folderName?: string;
}

export interface DriveFile {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  modifiedTime: string;
  webViewLink: string;
}

export interface ListOptions {
  folderId?: string;
  pageSize?: number;
  orderBy?: string;
}

export interface ListResult {
  files: DriveFile[];
  nextPageToken?: string;
}

export interface DeleteResult {
  success: boolean;
  message?: string;
}

export interface CreateFolderOptions {
  name: string;
  parentId?: string;
}

export interface CreateFolderResult {
  id: string;
  name: string;
  webViewLink: string;
}
