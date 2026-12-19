import { useState } from "react";
import { HelpCircle, ChevronDown } from "lucide-react";

export default function HelpSection() {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-blue-50 rounded-xl border border-blue-200 mb-4">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full p-3"
      >
        <div className="flex items-center gap-2">
          <HelpCircle size={16} className="text-blue-500" />
          <span className="text-sm font-medium text-blue-700">مدد / ہدایات</span>
        </div>
        <ChevronDown
          size={16}
          className={`text-blue-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="px-3 pb-3 text-xs text-blue-600 space-y-1.5">
          <p>• <strong>مقدار:</strong> ہر رنگ کے سامنے تعداد درج کریں</p>
          <p>• <strong>حد:</strong> ہر رنگ کی مخصوص حد مقرر کریں — سبز = مکمل، پیلا = باقی</p>
          <p>• <strong>پسِ منظر:</strong> رنگ کے خانے کے بائیں طرف کلر بٹن سے بیک گراؤنڈ رنگ منتخب کریں</p>
          <p>• <strong>آٹو سارٹ:</strong> رنگ خودکار طور پر مقدار کے حساب سے ترتیب پذیر ہوتے ہیں (زیادہ اوپر، کم نیچے)</p>
          <p>• <strong>نیا رنگ:</strong> نیچے "+ شامل" سے اپنا مرضی کا رنگ شامل کریں</p>
          <p>• <strong>تصویر:</strong> آئٹم کی تصویر اپ لوڈ کریں تاکہ پہچاننا آسان ہو</p>
          <p>• <strong>پرنٹ/واٹس ایپ:</strong> تفصیلات پرنٹ کریں یا دوکاندار کو واٹس ایپ پر بھیجیں</p>
        </div>
      )}
    </div>
  );
}