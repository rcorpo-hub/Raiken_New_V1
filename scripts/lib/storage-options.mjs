// Matches the existing form upload validators; buckets remain private.
export const formStorageOptions={
 public:false,
 fileSizeLimit:10*1024*1024,
 allowedMimeTypes:[
  'application/pdf','image/jpeg','image/png','image/gif','image/webp',
  'text/plain','text/csv','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
 ],
};
