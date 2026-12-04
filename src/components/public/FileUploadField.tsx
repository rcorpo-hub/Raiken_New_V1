'use client';

import React, {useState} from 'react';
import {AlertCircle, FileText, Trash2, Upload} from 'lucide-react';
import {
  ALLOWED_FILE_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  MAX_FILES_PER_SUBMISSION,
  validateClientFile,
} from '@/lib/fileValidation';

export type UploadedFileRecord = {
  fileId: string;
  fieldKey: string;
  originalName: string;
  size: number;
};

type FileUploadFieldProps = {
  id?: string;
  name?: string;
  files: File[];
  required?: boolean;
  maxFiles?: number;
  onChange: (files: File[]) => void;
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function uploadFormFiles(
  slug: string,
  entries: Array<{fieldKey: string; files: File[]}>,
): Promise<UploadedFileRecord[]> {
  const flat = entries.flatMap(entry =>
    entry.files.map(file => ({fieldKey: entry.fieldKey, file})),
  );
  if (!flat.length) return [];
  if (flat.length > MAX_FILES_PER_SUBMISSION) {
    throw new Error(`You can upload at most ${MAX_FILES_PER_SUBMISSION} files per submission.`);
  }

  const intentResponse = await fetch(`/api/forms/${slug}/upload-url`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      files: flat.map(item => ({
        fieldKey: item.fieldKey,
        filename: item.file.name,
        mime: item.file.type || 'application/octet-stream',
        size: item.file.size,
      })),
    }),
  });

  const intentData = await intentResponse.json();
  if (!intentResponse.ok || !Array.isArray(intentData.uploads)) {
    throw new Error(intentData.error || 'Could not prepare document upload.');
  }

  const uploaded: UploadedFileRecord[] = [];
  for (let i = 0; i < flat.length; i++) {
    const item = flat[i];
    const target = intentData.uploads[i];
    if (!target?.signedUrl || !target?.fileId) {
      throw new Error('Upload destination was incomplete. Please try again.');
    }
    const putResponse = await fetch(target.signedUrl, {
      method: 'PUT',
      headers: {'Content-Type': item.file.type || 'application/octet-stream'},
      body: item.file,
    });
    if (!putResponse.ok) {
      throw new Error(`Could not upload "${item.file.name}". Please try again.`);
    }
    uploaded.push({
      fileId: target.fileId,
      fieldKey: item.fieldKey,
      originalName: item.file.name,
      size: item.file.size,
    });
  }

  return uploaded;
}

export default function FileUploadField({
  id,
  name,
  files,
  required = false,
  maxFiles = MAX_FILES_PER_SUBMISSION,
  onChange,
}: FileUploadFieldProps) {
  const [error, setError] = useState('');

  async function handleSelect(event: React.ChangeEvent<HTMLInputElement>) {
    setError('');
    const picked = Array.from(event.target.files || []);
    if (!picked.length) return;

    const next = [...files];
    for (const file of picked) {
      if (next.length >= maxFiles) {
        setError(`You can attach up to ${maxFiles} files here.`);
        break;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError(`"${file.name}" exceeds the 10 MB maximum file size.`);
        continue;
      }
      const result = await validateClientFile(file);
      if (!result.valid) {
        setError(result.error || `File "${file.name}" is not allowed.`);
        continue;
      }
      next.push(file);
    }
    onChange(next);
  }

  function removeFile(index: number) {
    setError('');
    onChange(files.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2.5">
      <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700 mb-2">
          <Upload className="w-4 h-4 text-[#087caa]" />
          <span>Choose file(s) — max 10 MB per file</span>
        </div>
        <input
          id={id}
          name={name}
          type="file"
          multiple
          required={required && files.length === 0}
          accept={ALLOWED_FILE_EXTENSIONS.map(ext => `.${ext}`).join(',')}
          onChange={e => void handleSelect(e)}
          className="block w-full text-xs text-gray-700 file:mr-3 file:rounded-md file:border-0 file:bg-[#087caa] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#065b7d] cursor-pointer"
        />
        <p className="mt-2 text-xs text-gray-500">
          PDF, JPG, PNG, GIF, WEBP, TXT, CSV, DOC, DOCX, XLS, XLSX · up to 10 MB per file
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              className="flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <FileText className="w-4 h-4 shrink-0 text-[#087caa]" />
                <span className="truncate font-medium">{file.name}</span>
                <span className="text-gray-500">({formatFileSize(file.size)})</span>
              </span>
              <button
                type="button"
                onClick={() => removeFile(index)}
                aria-label={`Remove ${file.name}`}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-rose-700 hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
FileUploadField.isFormQuestion = true;
