import { useState } from "react";
import { X, ImageIcon, Camera, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { uploadFile } from "@/lib/fileUpload";
export default function ImageUpload({ imageUrl, onImageChange }) {
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await uploadFile(file);
      onImageChange(file_url);
      toast({ title: "تصویر اپ لوڈ ہو گئی ✓" });
    } catch (err) {
      toast({ title: "تصویر اپ لوڈ نہیں ہوئی", description: "براہ کرم دوبارہ کوشش کریں", variant: "destructive" });
    }
    setUploading(false);
  };

  const handleRemove = () => {
    onImageChange("");
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4">
      <p className="text-sm font-medium text-slate-700 mb-3">آئٹم کی تصویر</p>
      {imageUrl ? (
        <div className="relative">
          <img
            src={imageUrl}
            alt="آئٹم"
            className="w-full h-40 object-cover rounded-lg"
          />
          <button
            onClick={handleRemove}
            className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1 hover:bg-black/70 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:border-slate-300 hover:bg-slate-50 transition-colors">
            {uploading ? (
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            ) : (
              <>
                <Camera size={24} className="text-slate-300 mb-2" />
                <span className="text-xs text-slate-500 font-medium">کیمرا</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
          <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:border-slate-300 hover:bg-slate-50 transition-colors">
            {uploading ? (
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            ) : (
              <>
                <ImageIcon size={24} className="text-slate-300 mb-2" />
                <span className="text-xs text-slate-500 font-medium">گیلری</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>
      )}
    </div>
  );
}