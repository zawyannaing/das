import { useRef, useState } from 'react';
import { Camera, CheckCircle2, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import type { LedgerEntry } from '../../types/ops';
import { formatDateCellB2, formatMmk } from '../../utils/calculations';
import { uploadReceiptPhoto } from '../../utils/receiptUpload';

interface ReceiptPhotoModalProps {
  entry: LedgerEntry | null;
  onClose: () => void;
  onAttachReceipt: (entryId: string, receiptUrl: string, caption: string) => void;
}

export function ReceiptPhotoModal({
  entry,
  onClose,
  onAttachReceipt,
}: ReceiptPhotoModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [caption, setCaption] = useState(entry?.receiptCaption ?? entry?.note ?? '');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!entry) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await uploadReceiptPhoto(file);
      onAttachReceipt(entry.id, url, caption.trim() || `${entry.voucher} receipt photo`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload receipt photo.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Receipt &amp; Maintenance Proof ({entry.voucher})
              </h3>
              <p className="text-[11px] text-slate-500">
                {formatDateCellB2(entry.date)} · {entry.node} · {formatMmk(entry.amount)} MMK
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-800 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="font-semibold text-slate-900">{entry.description}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Category: {entry.category}
              {entry.note ? ` · Note: ${entry.note}` : ''}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
              {error}
            </div>
          )}

          {entry.receiptUrl ? (
            <div className="space-y-2">
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
                <img
                  src={entry.receiptUrl}
                  alt={entry.receiptCaption || `Receipt for ${entry.voucher}`}
                  className="w-full max-h-[360px] object-contain bg-slate-950/5"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {entry.receiptCaption || 'Verified bill photo attached'}
                </span>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="text-slate-800 font-semibold underline cursor-pointer"
                >
                  Replace Photo
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 text-center space-y-3">
              <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
              <div>
                <p className="font-semibold text-slate-800">No receipt photo attached yet</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Upload a bill, workshop repair invoice, or fuel pump photo (JPEG, PNG, WebP)
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="text-slate-600 block mb-1 font-medium">
              Photo Caption / Bill Ref (Optional)
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. Workshop nozzle repair voucher #42"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>{uploading ? 'Uploading...' : entry.receiptUrl ? 'Upload New Photo' : 'Attach Receipt Photo'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
