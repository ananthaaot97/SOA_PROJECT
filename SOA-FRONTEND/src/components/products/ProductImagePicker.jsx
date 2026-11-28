import { useRef, useState } from 'react';
import { Image as ImageIcon, Link2, Trash2, Upload } from 'lucide-react';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { ProductVisual } from '../common/ProductVisual';

const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload limit
const MAX_DIMENSION = 800;

function resizeImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawDataUrl = reader.result;
      if (file.type === 'image/gif' && file.size <= 1024 * 1024) {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('The selected file is not a valid image.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const compressed = canvas.toDataURL(outputMime, 0.84);
        resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ProductImagePicker({ value, onChange, productName, productId, error }) {
  const initialMode = value && value.startsWith('data:image/') ? 'upload' : 'url';
  const [mode, setMode] = useState(initialMode);
  const [localError, setLocalError] = useState('');
  const [processing, setProcessing] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalError('');

    if (!file.type.startsWith('image/')) {
      setLocalError('Please choose an image file (PNG, JPG, WEBP, or GIF).');
      return;
    }
    if (file.size > MAX_RAW_FILE_BYTES) {
      setLocalError('Image file must be 5 MB or smaller.');
      return;
    }

    setProcessing(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setLocalError(err.message || 'Failed to process image.');
    } finally {
      setProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const displayError = localError || error;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-sm font-semibold text-navy-700">
          Product Picture <span className="text-xs font-normal text-slate-400">(optional)</span>
        </span>
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setLocalError('');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove Picture
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setMode('url')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
            mode === 'url'
              ? 'bg-white text-navy-900 shadow-sm'
              : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          Online Image URL
        </button>
        <button
          type="button"
          onClick={() => setMode('upload')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
            mode === 'upload'
              ? 'bg-white text-navy-900 shadow-sm'
              : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          <Upload className="h-3.5 w-3.5" />
          Upload from PC
        </button>
      </div>

      {mode === 'url' ? (
        <Input
          type="url"
          icon={Link2}
          placeholder="https://example.com/product-photo.jpg"
          value={value && !value.startsWith('data:image/') ? value : ''}
          onChange={(e) => {
            setLocalError('');
            onChange(e.target.value);
          }}
          error={displayError}
          helperText="Paste any direct online image URL (JPG, PNG, WEBP)."
        />
      ) : (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 hover:border-electric-400 px-4 py-6 text-center transition-colors"
          >
            <ImageIcon className="h-7 w-7 text-electric-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-navy-800">
              {processing ? 'Optimizing image...' : 'Click to choose a picture from your PC'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              PNG, JPG, WEBP, or GIF up to 5 MB (auto-resized for fast loading)
            </p>
          </button>
          {displayError && (
            <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
              {displayError}
            </p>
          )}
        </div>
      )}

      {/* Live Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Marketplace Card Preview
          </span>
          {mode === 'upload' && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => fileInputRef.current?.click()}
              className="!h-7 !px-2 !text-xs"
            >
              Change File
            </Button>
          )}
        </div>
        <div className="max-w-xs">
          <ProductVisual
            name={productName || 'Product Preview'}
            productId={productId}
            imageUrl={value}
            size="md"
          />
        </div>
      </div>
    </div>
  );
}
