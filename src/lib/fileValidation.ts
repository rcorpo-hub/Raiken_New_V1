/**
 * Client-Side Binary Magic Byte & File Inspection Utility
 * Protects forms from spoofed MIME types, oversized attachments (10 MB max), and disallowed binaries.
 */

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  detectedMime?: string;
}

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB limit per file
export const MAX_FILES_PER_SUBMISSION = 20;

export const ALLOWED_FILE_EXTENSIONS = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'txt',
  'csv',
  'doc',
  'docx',
  'xls',
  'xlsx',
] as const;

const BINARY_SIGNATURES: Array<{exts: string[]; mime: string; bytes: number[]; offset?: number}> = [
  {exts: ['pdf'], mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d]}, // %PDF-
  {exts: ['jpg', 'jpeg'], mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff]},
  {exts: ['png'], mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]},
  {exts: ['gif'], mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38]}, // GIF8
  {exts: ['webp'], mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46]}, // RIFF
  {exts: ['doc', 'xls'], mime: 'application/x-ole-storage', bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]},
  {exts: ['docx', 'xlsx'], mime: 'application/zip', bytes: [0x50, 0x4b, 0x03, 0x04]},
];

export async function validateClientFile(file: File): Promise<FileValidationResult> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File "${file.name}" exceeds the 10 MB maximum upload size.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: `File "${file.name}" is empty (0 bytes).`,
    };
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!(ALLOWED_FILE_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      valid: false,
      error: `File "${file.name}" type is not allowed. Accepted: PDF, JPG, PNG, GIF, WEBP, TXT, CSV, DOC, DOCX, XLS, XLSX.`,
    };
  }

  if (ext === 'txt' || ext === 'csv') {
    return {
      valid: true,
      detectedMime: ext === 'csv' ? 'text/csv' : 'text/plain',
    };
  }

  try {
    const buffer = await file.slice(0, 16).arrayBuffer();
    const bytes = new Uint8Array(buffer);

    for (const sig of BINARY_SIGNATURES) {
      if (!sig.exts.includes(ext)) continue;
      const start = sig.offset || 0;
      const matches = sig.bytes.every((byte, index) => bytes[start + index] === byte);
      if (matches) {
        if (ext === 'webp') {
          const webpTag = String.fromCharCode(bytes[8] || 0, bytes[9] || 0, bytes[10] || 0, bytes[11] || 0);
          if (webpTag !== 'WEBP') break;
        }
        return {
          valid: true,
          detectedMime: sig.mime,
        };
      }
    }

    return {
      valid: false,
      error: `File "${file.name}" contents do not match an allowed ${ext.toUpperCase()} document.`,
    };
  } catch {
    return {
      valid: false,
      error: `Failed to inspect file binary header for "${file.name}".`,
    };
  }
}
