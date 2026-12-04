import 'server-only';
import {createHash, randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {HttpError} from './http';
import type {UploadedEmailFile} from './mail';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_UPLOAD_FILES = 20;

export const ALLOWED_EXTENSIONS = new Set([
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
]);

const EXTENSION_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export function sanitizeOriginalFilename(name: string): string {
  const cleaned = name.replace(/[^\w.\- ()]/g, '_').replace(/\s+/g, ' ').trim();
  return (cleaned || 'document').slice(0, 180);
}

export function extensionOf(name: string): string {
  return name.split('.').pop()?.toLowerCase().trim() || '';
}

export function verifyBufferSignature(buffer: Buffer, ext: string): {valid: boolean; mime?: string} {
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) return {valid: false};
  if (ext === 'pdf') {
    const head = buffer.subarray(0, 1024).toString('latin1');
    return head.includes('%PDF-') ? {valid: true, mime: 'application/pdf'} : {valid: false};
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
      ? {valid: true, mime: 'image/jpeg'}
      : {valid: false};
  }
  if (ext === 'png') {
    return buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
      ? {valid: true, mime: 'image/png'}
      : {valid: false};
  }
  if (ext === 'gif') {
    const head = buffer.subarray(0, 6).toString('ascii');
    return head === 'GIF87a' || head === 'GIF89a' ? {valid: true, mime: 'image/gif'} : {valid: false};
  }
  if (ext === 'webp') {
    return buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      ? {valid: true, mime: 'image/webp'}
      : {valid: false};
  }
  if (ext === 'doc' || ext === 'xls') {
    const ole = Buffer.from('d0cf11e0a1b11ae1', 'hex');
    return buffer.subarray(0, 8).equals(ole) ? {valid: true, mime: EXTENSION_MIME[ext]} : {valid: false};
  }
  if (ext === 'docx' || ext === 'xlsx') {
    const pk = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    if (!buffer.subarray(0, 4).equals(pk)) return {valid: false};
    // Reject macro-enabled Office packages if vbaProject.bin is present.
    if (buffer.includes(Buffer.from('vbaProject.bin', 'ascii'))) return {valid: false};
    return {valid: true, mime: EXTENSION_MIME[ext]};
  }
  if (ext === 'txt' || ext === 'csv') {
    if (buffer.includes(0)) return {valid: false};
    return {valid: true, mime: EXTENSION_MIME[ext]};
  }
  return {valid: false};
}

export async function createFormUploadUrl(
  db: SupabaseClient,
  params: {slug: string; fieldKey: string; filename: string; mime: string; size: number},
) {
  const ext = extensionOf(params.filename);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new HttpError(400, `File type ".${ext || 'unknown'}" is not allowed.`);
  }
  if (!Number.isFinite(params.size) || params.size <= 0 || params.size > MAX_UPLOAD_BYTES) {
    throw new HttpError(400, 'Each file must be non-empty and at most 10 MB.');
  }

  const quarantineBucket = process.env.STORAGE_QUARANTINE_BUCKET || 'quarantine-uploads';
  const originalName = sanitizeOriginalFilename(params.filename);
  const objectKey = `forms/${params.slug}/${randomUUID()}.${ext}`;

  const {data: signed, error: signError} = await db.storage
    .from(quarantineBucket)
    .createSignedUploadUrl(objectKey);
  if (signError || !signed) {
    throw new HttpError(503, 'Could not prepare document upload. Please try again.');
  }

  const {data: fileRow, error: insertError} = await db
    .from('file_objects')
    .insert({
      bucket: quarantineBucket,
      object_key: objectKey,
      original_name: originalName,
      declared_mime: params.mime || EXTENSION_MIME[ext] || 'application/octet-stream',
      bytes: params.size,
      scan_status: 'pending',
    })
    .select('id')
    .single();

  if (insertError || !fileRow?.id) {
    throw new HttpError(503, 'Could not register document upload.');
  }

  return {
    fileId: fileRow.id as string,
    fieldKey: params.fieldKey,
    originalName,
    signedUrl: signed.signedUrl,
    token: signed.token,
    path: signed.path,
  };
}

export async function finalizeSubmissionUploads(
  db: SupabaseClient,
  submissionId: string,
  fileItems: Array<{fileId: string; fieldKey: string}>,
): Promise<UploadedEmailFile[]> {
  if (!fileItems.length) return [];
  if (fileItems.length > MAX_UPLOAD_FILES) {
    throw new HttpError(400, `You can upload at most ${MAX_UPLOAD_FILES} files per submission.`);
  }

  const verifiedBucket = process.env.STORAGE_DOCUMENTS_BUCKET || 'verified-documents';
  const ids = [...new Set(fileItems.map(item => item.fileId))];
  const {data: files, error: fetchError} = await db
    .from('file_objects')
    .select('id,bucket,object_key,original_name,bytes,scan_status')
    .in('id', ids);

  if (fetchError || !files || files.length !== ids.length) {
    throw new HttpError(400, 'One or more uploaded documents could not be found.');
  }

  const byId = new Map(files.map(f => [f.id as string, f]));
  const result: UploadedEmailFile[] = [];

  for (const item of fileItems) {
    const file = byId.get(item.fileId);
    if (!file || file.scan_status !== 'pending') {
      throw new HttpError(400, 'An uploaded document is invalid or already linked.');
    }
    const ext = extensionOf(file.original_name);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new HttpError(400, 'An uploaded document has a disallowed file type.');
    }
    const {data: blob, error: downloadError} = await db.storage
      .from(file.bucket)
      .download(file.object_key);
    if (downloadError || !blob) {
      throw new HttpError(400, `Document "${file.original_name}" did not finish uploading. Please re-attach it.`);
    }
    const buffer = Buffer.from(await blob.arrayBuffer());
    const check = verifyBufferSignature(buffer, ext);
    if (!check.valid || !check.mime) {
      await db.from('file_objects').update({scan_status: 'rejected'}).eq('id', file.id);
      await db.storage.from(file.bucket).remove([file.object_key]);
      throw new HttpError(400, `Document "${file.original_name}" failed content or 10 MB size verification.`);
    }

    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const verifiedKey = `submissions/${submissionId}/${randomUUID()}.${ext}`;
    const {error: uploadError} = await db.storage
      .from(verifiedBucket)
      .upload(verifiedKey, buffer, {contentType: check.mime, upsert: false});
    if (uploadError) {
      throw new HttpError(503, 'Could not store verified document. Please try again.');
    }

    await db.storage.from(file.bucket).remove([file.object_key]);
    const {error: updateError} = await db
      .from('file_objects')
      .update({
        bucket: verifiedBucket,
        object_key: verifiedKey,
        bytes: buffer.length,
        sha256,
        verified_mime: check.mime,
        scan_status: 'clean',
        scan_engine: 'server-magic-bytes-v1',
        scanned_at: new Date().toISOString(),
      })
      .eq('id', file.id);

    if (updateError) {
      throw new HttpError(503, 'Could not finalize document metadata.');
    }

    const {error: linkError} = await db.from('submission_files').insert({
      submission_id: submissionId,
      file_id: file.id,
      field_key: item.fieldKey,
      purpose: 'attachment',
    });
    if (linkError) {
      throw new HttpError(503, 'Could not link document to submission.');
    }

    result.push({
      id: file.id,
      originalName: file.original_name,
      bytes: buffer.length,
      verifiedMime: check.mime,
    });
  }

  return result;
}
