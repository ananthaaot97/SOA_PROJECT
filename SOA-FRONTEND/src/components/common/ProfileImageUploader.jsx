import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Image as ImageIcon, Loader2, Trash2, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from './Button';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

function getInitials(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return 'MG';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

async function hasValidImageSignature(file) {
  const buffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12) return false;

  // JPEG: FF D8 FF
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  // WebP: RIFF....WEBP
  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  return isJpeg || isPng || isWebp;
}

function verifyImageDecodes(objectUrl) {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
    img.onerror = () => resolve(false);
    img.src = objectUrl;
  });
}

export function ProfileImageUploader({
  imageUrl,
  displayName,
  entityLabel = 'Profile Picture',
  onUpload,
  onRemove,
  uploading = false,
  uploadProgress = 0,
  removing = false,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [validationError, setValidationError] = useState('');
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  useEffect(() => {
    setImageLoadFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const clearSelection = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl('');
    setSelectedFile(null);
    setValidationError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    setValidationError('');

    if (!file) return;

    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase()))) {
      const msg = 'Invalid file type. Only JPG, JPEG, PNG, and WebP images are supported.';
      setValidationError(msg);
      toast.error(msg);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      const msg = 'Image must be non-empty and 5 MB or smaller.';
      setValidationError(msg);
      toast.error(msg);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const validSignature = await hasValidImageSignature(file);
    if (!validSignature) {
      const msg = 'File content does not match a valid JPG, PNG, or WebP image.';
      setValidationError(msg);
      toast.error(msg);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const decodedOk = await verifyImageDecodes(objectUrl);
    if (!decodedOk) {
      URL.revokeObjectURL(objectUrl);
      const msg = 'Selected file could not be decoded as a valid image.';
      setValidationError(msg);
      toast.error(msg);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
  };

  const handleUploadConfirm = async () => {
    if (!selectedFile || !onUpload) return;
    setValidationError('');
    const success = await onUpload(selectedFile);
    if (success) {
      clearSelection();
    }
  };

  const handleRemoveClick = async () => {
    if (!onRemove) return;
    setValidationError('');
    await onRemove();
  };

  const activeImageSrc = previewUrl || (!imageLoadFailed && imageUrl ? imageUrl : '');
  const initials = getInitials(displayName);
  const busy = uploading || removing;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-5">
      <div className="relative shrink-0">
        <div className="h-24 w-24 rounded-2xl border border-slate-200 bg-slate-100 dark:border-[#30363D] dark:bg-[#21262D] overflow-hidden flex items-center justify-center shadow-soft">
          {activeImageSrc ? (
            <img
              src={activeImageSrc}
              alt={`${displayName || entityLabel} avatar`}
              onError={() => {
                if (!previewUrl) setImageLoadFailed(true);
              }}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-navy-700 dark:text-[#E6EDF3]">
              <span className="text-xl font-extrabold tracking-tight">{initials}</span>
              <span className="text-[10px] font-medium text-slate-500 dark:text-[#8B949E] mt-0.5">
                No Image
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          aria-label={`Select ${entityLabel.toLowerCase()}`}
          title={`Select ${entityLabel.toLowerCase()}`}
          className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-[#30363D] dark:bg-[#21262D] dark:text-[#E6EDF3]"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-w-0 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-navy-900">{entityLabel}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Accepted formats: JPG, JPEG, PNG, or WebP up to 5 MB.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          disabled={busy}
          className="sr-only"
          aria-label={`Upload ${entityLabel}`}
        />

        {previewUrl && selectedFile ? (
          <div className="rounded-xl border border-electric-200 bg-electric-50/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-navy-800 truncate">
                <ImageIcon className="h-3.5 w-3.5 text-electric-600 shrink-0" />
                <span className="truncate">{selectedFile.name}</span>
              </span>
              <span className="text-slate-500 shrink-0 tabular-nums">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </span>
            </div>

            {uploading && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-electric-700">
                  <span>Uploading...</span>
                  <span className="tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-electric-600 transition-all duration-150"
                    style={{ width: `${Math.max(uploadProgress, 8)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleUploadConfirm}
                loading={uploading}
                disabled={busy}
              >
                <Check className="h-3.5 w-3.5" />
                {imageUrl ? 'Save New Image' : 'Upload Image'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearSelection}
                disabled={busy}
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              <Upload className="h-3.5 w-3.5" />
              {imageUrl ? `Change ${entityLabel}` : `Upload ${entityLabel}`}
            </Button>

            {imageUrl && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleRemoveClick}
                loading={removing}
                disabled={busy}
              >
                {!removing && <Trash2 className="h-3.5 w-3.5" />}
                Remove
              </Button>
            )}
          </div>
        )}

        {validationError && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {validationError}
          </p>
        )}

        {removing && (
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Removing image...
          </p>
        )}
      </div>
    </div>
  );
}
