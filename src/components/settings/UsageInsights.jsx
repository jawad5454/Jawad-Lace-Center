import { useState } from "react";
import { Sparkles, RefreshCw, Trash2, Brain } from "lucide-react";
import { getUsageSummary, clearAnalytics } from "@/lib/analytics";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

const FEATURE_LABELS = {
  item_next: "آئٹم نیکسٹ", item_prev: "آئٹم پریویس", voice_entry: "وائس انٹری",
  scan_applied: "سکین", copy_colors: "کلر کاپی", paste_colors: "کلر پیسٹ",
  view_mode: "ویو موڈ", add_color: "نیا رنگ", clear_quantities: "مقدار صاف",
  add_item: "نیا آئٹم", print_all: "بلک پرنٹ", clear_category: "کیٹگری صاف",
  page_view_dashboard: "ڈیش بورڈ", page_view_category: "کیٹگری پیج",
  page_view_item: "آئٹم پیج", page_view_settings: "سیٹنگز",
};

export default function UsageInsights() {
  const { toast } = useToast();
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const summary = getUsageSummary();

  const analyze = async () => {
    if (!summary) { toast({ title: "کوئی ڈیٹا نہیں", variant: "destructive" }); return; }
    setLoading(true);
    try {
      const topFeatures = summary.featureCounts.slice(0, 6).map(([k, v]) => `${FEATURE_LABELS[k] || k} (${v})`).join(", ");
      const pages = summary.pageViews.map(([k, v]) => `${FEATURE_LABELS[k] || k} (${v})`).join(", ");
      const prompt = `آپ ایک UX ماہر ہیں۔ ایک انوینٹری ایپ کا استعمال ڈیٹا دیا گیا ہے۔ تجزیہ کر کے ایپ کو آسان بنانے کے پانچ مختصر مشورے دیں (اردو میں، ہر مشورہ ایک لائن):

کل ایونٹس: ${summary.totalEvents}
زیادہ استعمال فیچرز: ${topFeatures}
پیج ویوز: ${pages}

ایپ فیچرز: آئٹم نیویگیشن، کلر انٹری (وائس/کی بورڈ/سکین)، پرنٹ، کلر کاپی/پیسٹ، سلائیڈشو/کارڈ/لسٹ ویوز، ڈیزائن کسٹومائزیشن، بلک ڈیلیٹ، برانچ مینجمنٹ۔`;

      const res = await base44.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            suggestions: { type: "array", items: { type: "string" } },
            summary: { type: "string" },
          },
        },
      });
      setInsights(res);
    } catch (e) { toast({ title: "تجزیہ ناکام", variant: "destructive" }); }
    setLoading(false);
  };

  const handleClear = () => { clearAnalytics(); setInsights(null); toast({ title: "ڈیٹا صاف", duration: 1500 }); };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2"><Brain size={18} className="text-slate-400" /><h3 className="font-medium text-slate-900 text-sm">AI استعمال تجزیہ</h3></div>
        {summary && <button onClick={handleClear} className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 transition-colors"><Trash2 size={14} /></button>}
      </div>

      {summary ? (
        <>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="bg-slate-50 rounded-lg p-2 text-center"><p className="text-[10px] text-slate-400">کل</p><p className="text-sm font-bold tabular-nums">{summary.totalEvents}</p></div>
            <div className="bg-slate-50 rounded-lg p-2 text-center"><p className="text-[10px] text-slate-400">فیچرز</p><p className="text-sm font-bold tabular-nums">{summary.featureCounts.length}</p></div>
            <div className="bg-slate-50 rounded-lg p-2 text-center"><p className="text-[10px] text-slate-400">پیجز</p><p className="text-sm font-bold tabular-nums">{summary.pageViews.length}</p></div>
          </div>
          {summary.featureCounts.length > 0 && (
            <div className="mb-3">
              <p className="text-[10px] font-semibold text-slate-500 mb-1.5">سب سے زیادہ استعمال</p>
              <div className="flex flex-wrap gap-1">
                {summary.featureCounts.slice(0, 6).map(([name, count]) => (
                  <span key={name} className="text-[10px] bg-slate-100 rounded px-1.5 py-0.5 text-slate-600">{FEATURE_LABELS[name] || name}: {count}</span>
                ))}
              </div>
            </div>
          )}
          <button onClick={analyze} disabled={loading} className="flex items-center justify-center gap-1.5 w-full bg-slate-900 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors">
            {loading ? <><RefreshCw size={14} className="animate-spin" /> تجزیہ ہو رہا ہے...</> : <><Sparkles size={14} /> AI مشورے حاصل کریں</>}
          </button>
          {insights && (
            <div className="mt-3 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-600 mb-2">{insights.summary}</p>
              <div className="flex flex-col gap-1.5">
                {insights.suggestions?.map((s, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-xs text-slate-600"><span className="text-slate-400 shrink-0">{i + 1}.</span><span>{s}</span></div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="text-xs text-slate-400 text-center py-4">ابھی کوئی ڈیٹا نہیں۔ ایپ استعمال کریں تاکہ AI تجزیہ کر سکے۔</p>
      )}
    </div>
  );
}