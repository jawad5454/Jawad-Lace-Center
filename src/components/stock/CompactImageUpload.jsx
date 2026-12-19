import { useState, useRef } from "react";
import { X, Camera, Loader2 } from "lucide-react";
import { uploadFile } from "@/lib/fileUpload";
import { useToast } from "@/components/ui/use-toast";

export default function CompactImageUpload({ imageUrl, onImageChange }) {
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();
  const inputRef = useRef(null);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await uploadFile(file);
      onImageChange(file_url);
    } catch (err) {
      toast({ title: "تصویر اپ لوڈ نہیں ہوئی", variant: "destructive" });
    }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="relative shrink-0">
      {imageUrl ? (
        <>
          <img src={imageUrl} alt="آئٹم" className="w-9 h-9 rounded-lg object-cover border border-slate-200" />
          <button onClick={() => onImageChange("")} className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full p-0.5 shadow-sm hover:bg-red-600 transition-colors">
            <X size={10} />
          </button>
        </>
      ) : (
        <label className="w-9 h-9 rounded-lg border-2 border-dashed border-slate-200 flex items-center justify-center hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer">
          {uploading ? <Loader2 size={14} className="animate-spin text-slate-400" /> : <Camera size={14} className="text-slate-400" />}
          <input ref={inputRef} type="file" accept="image/*" onChange={handleUpload} className="absolute opacity-0 pointer-events-none w-0 h-0" disabled={uploading} />
        </label>
      )}
    </div>
  );
}