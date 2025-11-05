# Google Drive Upload Library

A TypeScript library for easy file and image uploads to Google Drive with OAuth2 authentication. Supports both Node.js and browser environments with progress tracking, retry logic, and batch operations.

## Features

- OAuth2 authentication with Google Drive
- Upload files and images to specified folders
- List files in folders
- Delete files
- Progress callbacks for uploads with speed and ETA
- Resumable uploads for large files
- Retry logic with exponential backoff
- Batch operations for multiple files
- File validation helpers
- TypeScript support
- ESM and CommonJS builds

## Installation

```bash
npm install gdrive-upload-library
```

## Setup

1. Create a Google Cloud Console project and enable the Google Drive API.
2. Create OAuth2 credentials (Client ID and Client Secret).
3. Set up the redirect URI for your application.

## Usage

### Backend (Node.js)

#### Basic Setup

```typescript
import {
  initGoogleAuth,
  setCredentials,
  uploadToDrive,
  listDriveFiles,
  deleteDriveFile,
  uploadBatchToDrive,
  validateFile
} from 'gdrive-upload-library';

// Initialize authentication
initGoogleAuth({
  clientId: process.env.GOOGLE_CLIENT_ID!,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
  redirectUri: 'urn:ietf:wg:oauth:2.0:oob', // For desktop apps
});

// Set credentials (after obtaining tokens via OAuth flow)
setCredentials({
  access_token: 'your-access-token',
  refresh_token: 'your-refresh-token',
  // ... other token properties
});
```

#### Single File Upload

```typescript
import { readFileSync } from 'fs';

// Read file from disk
const fileBuffer = readFileSync('path/to/document.pdf');

// Validate file before upload
const validation = validateFile(fileBuffer, {
  maxSize: 10 * 1024 * 1024, // 10MB
  allowedTypes: ['application/pdf'],
});

if (!validation.isValid) {
  console.error('File validation failed:', validation.errors);
  return;
}

// Upload with progress and retry
const result = await uploadToDrive(fileBuffer, {
  folderId: 'your-folder-id',
  mimeType: 'application/pdf',
  retryAttempts: 3,
  retryDelay: 1000,
  onProgress: (progress) => {
    console.log(`Upload: ${progress.percentage}% (${progress.speed} B/s, ETA: ${progress.eta}s)`);
  },
});

console.log('Uploaded file:', result.webViewLink);
```

#### Batch Upload Multiple Files

```typescript
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const files = readdirSync('uploads/').map(filename => ({
  file: readFileSync(join('uploads/', filename)),
  options: {
    folderId: 'your-folder-id',
    mimeType: 'image/jpeg',
  }
}));

const batchResult = await uploadBatchToDrive({
  files,
  concurrency: 3, // Upload 3 files simultaneously
  onProgress: (progress) => {
    console.log(`Batch: ${progress.completed}/${progress.total} files (${progress.percentage}%)`);
    if (progress.currentFile) {
      console.log(`Uploading: ${progress.currentFile}`);
    }
  },
});

console.log(`Batch complete: ${batchResult.results.length} success, ${batchResult.errors.length} errors`);
```

#### List and Delete Files

```typescript
// List files in a folder
const files = await listDriveFiles({
  folderId: 'your-folder-id',
  pageSize: 50,
  orderBy: 'modifiedTime desc',
});

console.log('Files:', files.files.map(f => f.name));

// Delete a specific file
const deleteResult = await deleteDriveFile('file-id-here');
console.log('Delete result:', deleteResult);
```

### Frontend (Browser)

#### Setup with Popup Authentication

```typescript
import {
  initGoogleAuth,
  getAuthUrl,
  setCredentials,
  uploadToDrive,
  uploadBatchToDrive
} from 'gdrive-upload-library';

// Initialize authentication
initGoogleAuth({
  clientId: 'your-client-id.apps.googleusercontent.com',
  clientSecret: '', // Not needed for browser
  redirectUri: window.location.origin + '/oauth-callback',
});

// Handle OAuth flow
async function authenticate() {
  const scopes = ['https://www.googleapis.com/auth/drive.file'];
  const authUrl = getAuthUrl(scopes);

  // Open popup for authentication
  const popup = window.open(authUrl, 'google-auth', 'width=500,height=600');

  return new Promise((resolve) => {
    window.addEventListener('message', async (event) => {
      if (event.origin === window.location.origin && event.data.type === 'oauth-callback') {
        popup?.close();
        const tokens = await getTokens(event.data.code);
        setCredentials(tokens);
        resolve(tokens);
      }
    });
  });
}
```

#### File Upload from Input

```typescript
// HTML: <input type="file" id="fileInput" multiple accept="image/*">

const fileInput = document.getElementById('fileInput') as HTMLInputElement;
const progressBar = document.getElementById('progressBar') as HTMLProgressElement;

fileInput.addEventListener('change', async (event) => {
  const files = Array.from((event.target as HTMLInputElement).files || []);

  if (files.length === 1) {
    // Single file upload
    const file = files[0];

    try {
      const result = await uploadToDrive(file, {
        folderId: 'your-folder-id',
        onProgress: (progress) => {
          progressBar.value = progress.percentage;
          console.log(`Uploading: ${progress.percentage}%`);
        },
      });

      console.log('Upload successful:', result.webViewLink);
    } catch (error) {
      console.error('Upload failed:', error.message);
    }
  } else if (files.length > 1) {
    // Batch upload
    const uploadFiles = files.map(file => ({ file }));

    const batchResult = await uploadBatchToDrive({
      files: uploadFiles,
      concurrency: 2,
      onProgress: (progress) => {
        progressBar.value = progress.percentage;
        console.log(`Batch: ${progress.completed}/${progress.total}`);
      },
    });

    console.log(`Batch complete: ${batchResult.results.length} uploaded`);
    if (batchResult.errors.length > 0) {
      console.warn('Some uploads failed:', batchResult.errors);
    }
  }
});
```

#### Drag and Drop Upload

```typescript
const dropZone = document.getElementById('dropZone');

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');

  const files = Array.from(e.dataTransfer.files);

  // Validate files
  const validFiles = [];
  for (const file of files) {
    const validation = validateFile(file, {
      maxSize: 50 * 1024 * 1024, // 50MB
      allowedTypes: ['image/jpeg', 'image/png', 'application/pdf'],
    });

    if (validation.isValid) {
      validFiles.push(file);
    } else {
      console.warn(`File ${file.name} invalid:`, validation.errors);
    }
  }

  // Upload valid files
  if (validFiles.length > 0) {
    const batchResult = await uploadBatchToDrive({
      files: validFiles.map(file => ({ file })),
      onProgress: (progress) => {
        console.log(`Upload progress: ${progress.percentage}%`);
      },
    });

    console.log('Upload complete!');
  }
});
```

## Advanced Features

### Error Handling

```typescript
import { GoogleDriveError, AuthError, UploadError, NetworkError } from 'gdrive-upload-library';

try {
  await uploadToDrive(file, options);
} catch (error) {
  if (error instanceof AuthError) {
    // Handle authentication errors - redirect to login
    console.error('Authentication failed:', error.message);
  } else if (error instanceof UploadError) {
    // Handle upload-specific errors
    console.error(`Upload failed for ${error.fileName}:`, error.message);
  } else if (error instanceof NetworkError) {
    // Handle network issues - might retry
    if (error.retryable) {
      console.log('Network error, will retry...');
    }
  } else if (error instanceof GoogleDriveError) {
    // Handle other Google Drive API errors
    console.error(`Google Drive error (${error.statusCode}):`, error.message);
  }
}
```

### File Validation

```typescript
import { validateFile, formatFileSize } from 'gdrive-upload-library';

const file = getFileFromInput();
const validation = validateFile(file, {
  maxSize: 100 * 1024 * 1024, // 100MB
  allowedTypes: ['image/jpeg', 'image/png', 'application/pdf'],
  allowedExtensions: ['jpg', 'jpeg', 'png', 'pdf'],
});

if (!validation.isValid) {
  alert(`File validation failed:\n${validation.errors.join('\n')}`);
} else {
  console.log(`File is valid. Size: ${formatFileSize(file.size)}`);
}
```

## API Reference

### Authentication
- `initGoogleAuth(options: AuthOptions)`: Initialize Google OAuth2 client
- `setCredentials(tokens: any)`: Set authentication tokens
- `getAuthUrl(scopes: string[])`: Get authorization URL
- `getTokens(code: string)`: Exchange authorization code for tokens
- `refreshAccessToken()`: Refresh expired access token

### File Operations
- `uploadToDrive(file: File | Buffer | ReadableStream, options?: UploadOptions)`: Upload a file
- `uploadBatchToDrive(options: BatchUploadOptions)`: Upload multiple files
- `listDriveFiles(options?: ListOptions)`: List files in a folder
- `deleteDriveFile(fileId: string)`: Delete a file
- `deleteBatchFromDrive(fileIds: string[])`: Delete multiple files

### Utilities
- `validateFile(file, options)`: Validate file properties
- `formatFileSize(bytes)`: Format bytes to human-readable size
- `generateUniqueFileName(name)`: Generate unique filename

## TypeScript Types

```typescript
interface AuthOptions {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

interface UploadOptions {
  folderId?: string;
  onProgress?: (progress: UploadProgress) => void;
  mimeType?: string;
  retryAttempts?: number;
  retryDelay?: number;
}

interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
  speed?: number;
  eta?: number;
}

interface BatchUploadOptions {
  files: Array<{ file: File | Buffer | ReadableStream; options?: UploadOptions }>;
  concurrency?: number;
  onProgress?: (progress: BatchProgress) => void;
}

interface UploadResult {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  webViewLink: string;
}

// Error classes
class GoogleDriveError extends Error { ... }
class AuthError extends GoogleDriveError { ... }
class UploadError extends GoogleDriveError { ... }
class NetworkError extends GoogleDriveError { ... }
class ValidationError extends GoogleDriveError { ... }
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT
