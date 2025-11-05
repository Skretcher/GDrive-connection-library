import { FileValidationOptions, ValidationResult, UploadProgress } from './types';

// File validation helpers
export function validateFile(
  file: File | Buffer | ReadableStream,
  options: FileValidationOptions = {}
): ValidationResult {
  const errors: string[] = [];

  // Get file properties
  let fileName: string;
  let fileSize: number;
  let mimeType: string;

  if (typeof File !== 'undefined' && file instanceof File) {
    fileName = file.name;
    fileSize = file.size;
    mimeType = file.type;
  } else if (typeof Buffer !== 'undefined' && file instanceof Buffer) {
    fileName = 'buffer-file';
    fileSize = file.length;
    mimeType = 'application/octet-stream';
  } else {
    // ReadableStream - limited validation possible
    return { isValid: true, errors: [] };
  }

  // Size validation
  if (options.maxSize && fileSize > options.maxSize) {
    errors.push(`File size ${fileSize} bytes exceeds maximum allowed size of ${options.maxSize} bytes`);
  }

  // MIME type validation
  if (options.allowedTypes && options.allowedTypes.length > 0) {
    if (!options.allowedTypes.includes(mimeType)) {
      errors.push(`File type ${mimeType} is not allowed. Allowed types: ${options.allowedTypes.join(', ')}`);
    }
  }

  // Extension validation
  if (options.allowedExtensions && options.allowedExtensions.length > 0) {
    const extension = fileName.split('.').pop()?.toLowerCase();
    if (!extension || !options.allowedExtensions.includes(extension)) {
      errors.push(`File extension .${extension} is not allowed. Allowed extensions: ${options.allowedExtensions.join(', ')}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

// Retry logic with exponential backoff
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxAttempts: number = 3,
  baseDelay: number = 1000,
  backoffFactor: number = 2
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;

      if (attempt === maxAttempts) {
        break;
      }

      // Check if error is retryable
      const isRetryable = isRetryableError(error);
      if (!isRetryable) {
        throw error;
      }

      // Calculate delay with exponential backoff
      const delay = baseDelay * Math.pow(backoffFactor, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}

// Check if an error is retryable
export function isRetryableError(error: any): boolean {
  // Network errors
  if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
    return true;
  }

  // HTTP status codes that are retryable
  if (error.statusCode) {
    const retryableStatuses = [408, 429, 500, 502, 503, 504]; // Request Timeout, Too Many Requests, Server errors
    return retryableStatuses.includes(error.statusCode);
  }

  // Google API specific errors
  if (error.message && (
    error.message.includes('quota') ||
    error.message.includes('rate limit') ||
    error.message.includes('temporary')
  )) {
    return true;
  }

  return false;
}

// Progress calculation utilities
export function calculateProgress(loaded: number, total: number, startTime?: number): UploadProgress {
  const percentage = total > 0 ? Math.round((loaded / total) * 100) : 0;

  let speed: number | undefined;
  let eta: number | undefined;

  if (startTime && loaded > 0) {
    const elapsed = Date.now() - startTime;
    speed = (loaded / elapsed) * 1000; // bytes per second

    if (speed > 0 && total > loaded) {
      eta = Math.round((total - loaded) / speed);
    }
  }

  return {
    loaded,
    total,
    percentage,
    speed,
    eta
  };
}

// Format file size for display
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

// Generate unique file name to avoid conflicts
export function generateUniqueFileName(originalName: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  const extension = originalName.split('.').pop();
  const baseName = originalName.replace(/\.[^/.]+$/, '');

  return `${baseName}_${timestamp}_${random}.${extension}`;
}
