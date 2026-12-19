import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronUp, Package } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { getColorsForCategory } from "@/lib/colors";

const standardCategories = [
  { key: "LACE", labelKey: "nav.lace" },
  { key: "DAHGA", labelKey: "nav.dahga" },
  { key: "PEARL", labelKey: "nav.pearl" },
];

export default function CategoryDetailSummary({ items, customCats }) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState({});

  const toggle = (key) => setExpanded((p) => ({ ...p, [key]: !p[key] }));

  const allCategories = [
    ...standardCategories,
    ...(customCats || []).map((c) => ({ key: c.name, custom: c })),
  ];

  return (
    <div>
      <h3 className="text-sm font-bold text-slate-500 mb-3">تفصیلی خلاصہ</h3>
      <div className="flex flex-col gap-3">
        {allCategories.map((cat) => {
          const catItems = items.filter((i) => i.category === cat.key);
          const totalQty = catItems.reduce((s, i) => s + (i.total_quantity || 0), 0);
          const totalAmount = catItems.reduce((s, i) => s + (i.total_amount || 0), 0);
          const isOpen = expanded[cat.key];
          const label = cat.custom ? (cat.custom.name_urdu || cat.custom.name) : t(cat.labelKey);

          return (
            <div key={cat.key} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <button onClick={() => toggle(cat.key)} className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-2">
                  <Package size={16} className="text-slate-400" />
                  <span className="font-bold text-slate-900 text-sm">{label}</span>
                  <span className="text-xs text-slate-400">{catItems.length} {t("dashboard.items")}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400 leading-tight">مقدار</p>
                    <p className="text-sm font-bold tabular-nums">{totalQty}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400 leading-tight">{t("dashboard.totalAmount")}</p>
                    <p className="text-sm font-bold text-emerald-700 tabular-nums">{totalAmount.toLocaleString()}</p>
                  </div>
                  {isOpen ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </div>
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 divide-y divide-slate-100">
                  {catItems.length === 0 ? (
                    <p className="text-center text-slate-400 text-sm py-6">{t("category.noItems")}</p>
                  ) : (
                    [...catItems].sort((a, b) => (b.total_amount || 0) - (a.total_amount || 0)).map((item) => {
                      const colors = getColorsForCategory(cat.key);
                      const customColors = item.custom_colors || [];
                      const colorEntries = [...colors, ...customColors]
                        .map((c) => ({ color: c, qty: Number(item.color_quantities?.[c]) || 0 }))
                        .filter((e) => e.qty > 0);

                      return (
                        <Link key={item.id} to={`/item/${item.id}`} className="p-3 flex items-start justify-between gap-2 hover:bg-slate-50 transition-colors">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-900 truncate">{item.name}</p>
                            {colorEntries.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {colorEntries.map((e) => (
                                  <span key={e.color} className="text-[10px] bg-slate-100 rounded px-1.5 py-0.5 text-slate-600">{e.color}: {e.qty}</span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[11px] text-slate-400 leading-tight">مقدار: <span className="font-bold text-slate-700 tabular-nums">{item.total_quantity || 0}</span></p>
                            <p className="text-[11px] text-slate-400 leading-tight">قیمت: <span className="font-medium text-slate-600 tabular-nums">{item.price?.toLocaleString()}</span></p>
                            <p className="text-sm font-bold text-emerald-700 tabular-nums">Rs {(item.total_amount || 0).toLocaleString()}</p>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}