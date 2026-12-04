import {createHash} from 'node:crypto';
import {z} from 'zod';
import {createPrivilegedClient} from '@/lib/supabase/privileged';
import {checkOrigin, errorResponse, HttpError, readBoundedJson} from '@/lib/workspace/http';
import {isRemovedForm} from '@/lib/workspace/form-availability';
import {createFormUploadUrl, MAX_UPLOAD_BYTES, MAX_UPLOAD_FILES} from '@/lib/workspace/uploads';

const requestSchema = z.object({
  files: z.array(z.object({
    fieldKey: z.string().regex(/^[a-zA-Z0-9_-]{1,200}$/),
    filename: z.string().trim().min(1).max(240),
    mime: z.string().trim().max(160).default('application/octet-stream'),
    size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  })).min(1).max(MAX_UPLOAD_FILES),
});

export async function POST(request: Request, {params}: {params: Promise<{slug: string}>}) {
  try {
    checkOrigin(request);
    const {slug} = await params;
    if (!/^[a-z0-9-]{1,100}$/.test(slug)) throw new HttpError(404, 'Form not found.');
    if (isRemovedForm(slug)) throw new HttpError(404, 'This form is no longer available.');
    if (slug === 'conveyancing-intake') throw new HttpError(404, 'Use the conveyancing form at /nc.');

    const raw = await readBoundedJson(request, 32768);
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new HttpError(400, 'Each uploaded file must be non-empty and at most 10 MB.');
    }

    const db = createPrivilegedClient();
    const ip = process.env.VERCEL === '1'
      ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0] || 'unknown'
      : 'local';
    const {data: allowed, error: limitError} = await db.rpc('workspace_throttle', {
      bucket: createHash('sha256').update(`upload:${slug}:${ip}`).digest('hex'),
      ceiling: 40,
    });
    if (limitError) throw new HttpError(503, 'Uploads are temporarily unavailable.');
    if (!allowed) throw new HttpError(429, 'Too many upload requests. Please wait a minute.');

    const {data: form} = await db
      .from('forms')
      .select('id')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();
    if (!form?.id) throw new HttpError(404, 'Form not found.');

    const uploads = [];
    for (const file of parsed.data.files) {
      uploads.push(await createFormUploadUrl(db, {
        slug,
        fieldKey: file.fieldKey,
        filename: file.filename,
        mime: file.mime,
        size: file.size,
      }));
    }

    return Response.json({uploads}, {headers: {'Cache-Control': 'no-store'}});
  } catch (error) {
    return errorResponse(error);
  }
}
