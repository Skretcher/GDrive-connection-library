import { BatchUploadOptions, BatchUploadResult, BatchProgress, UploadResult, UploadOptions } from './types';
import { uploadToDrive } from './upload';

export async function uploadBatchToDrive(options: BatchUploadOptions): Promise<BatchUploadResult> {
  const { files, concurrency = 3, onProgress } = options;

  const results: UploadResult[] = [];
  const errors: Array<{ file: string; error: string }> = [];
  let completed = 0;

  // Process files in batches to control concurrency
  for (let i = 0; i < files.length; i += concurrency) {
    const batch = files.slice(i, i + concurrency);
    const batchPromises = batch.map(async (item, index) => {
      const globalIndex = i + index;
      try {
        const result = await uploadToDrive(item.file, item.options || {});

        results.push(result);
        completed++;

        // Report progress
        if (onProgress) {
          const progress: BatchProgress = {
            completed,
            total: files.length,
            percentage: Math.round((completed / files.length) * 100),
            currentFile: (item.file as any).name || `file-${globalIndex + 1}`,
            results: [...results],
            errors: [...errors],
          };
          onProgress(progress);
        }

      } catch (error) {
        const fileName = (item.file as any).name || `file-${globalIndex + 1}`;
        errors.push({
          file: fileName,
          error: (error as Error).message,
        });

        completed++;

        // Report progress even on error
        if (onProgress) {
          const progress: BatchProgress = {
            completed,
            total: files.length,
            percentage: Math.round((completed / files.length) * 100),
            currentFile: fileName,
            results: [...results],
            errors: [...errors],
          };
          onProgress(progress);
        }
      }
    });

    await Promise.all(batchPromises);
  }

  return { results, errors };
}

export async function deleteBatchFromDrive(fileIds: string[]): Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }> {
  const { deleteDriveFile } = await import('./delete');

  const success: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  // Delete files concurrently but with lower concurrency to avoid rate limits
  const concurrency = 5;
  for (let i = 0; i < fileIds.length; i += concurrency) {
    const batch = fileIds.slice(i, i + concurrency);
    const batchPromises = batch.map(async (fileId) => {
      try {
        await deleteDriveFile(fileId);
        success.push(fileId);
      } catch (error) {
        failed.push({
          id: fileId,
          error: (error as Error).message,
        });
      }
    });

    await Promise.all(batchPromises);
  }

  return { success, failed };
}
