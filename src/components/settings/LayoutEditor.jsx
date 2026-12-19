import { useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { GripVertical, Eye, EyeOff, RotateCcw, Palette, Layout, BarChart3, Table, Type, Menu as MenuIcon } from "lucide-react";
import {
  LAYOUT_ELEMENTS, getLayoutConfig, saveLayoutConfig, resetLayoutConfig, DEFAULT_LAYOUT,
  CONTROL_ELEMENTS, EDITABLE_LABELS, getControlLayout, saveControlLayout, resetControlLayout, DEFAULT_CONTROL_LAYOUT,
  DASHBOARD_ELEMENTS, getDashboardLayout, saveDashboardLayout, resetDashboardLayout, DEFAULT_DASHBOARD_LAYOUT,
  CATEGORY_COLUMNS, getCategoryColumns, saveCategoryColumns, resetCategoryColumns, DEFAULT_CATEGORY_COLUMN_LAYOUT,
  MENU_ELEMENTS, getMenuLayout, saveMenuLayout, resetMenuLayout, DEFAULT_MENU_LAYOUT,
  resetAllLayouts,
} from "@/lib/layoutConfig";
import { useLanguage } from "@/lib/i18n";
import { useToast } from "@/components/ui/use-toast";

const TABS = [
  { id: "dashboard", label: "ڈیش بورڈ", icon: BarChart3 },
  { id: "stickyBar", label: "آئٹم بار", icon: Layout },
  { id: "controlRow", label: "کنٹرول بار", icon: MenuIcon },
  { id: "categoryCols", label: "کیٹگری کالم", icon: Table },
  { id: "menuItems", label: "مینو آئٹمز", icon: MenuIcon },
  { id: "labels", label: "لیبلز", icon: Type },
];

export default function LayoutEditor() {
  const { lang } = useLanguage();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [itemConfig, setItemConfig] = useState(getLayoutConfig());
  const [controlConfig, setControlConfig] = useState(getControlLayout());
  const [dashboardConfig, setDashboardConfig] = useState(getDashboardLayout());
  const [categoryColConfig, setCategoryColConfig] = useState(getCategoryColumns());
  const [menuConfig, setMenuConfig] = useState(getMenuLayout());
  const isEn = lang === "en" || lang === "english";

  const configs = {
    dashboard: { state: dashboardConfig, setState: setDashboardConfig, save: saveDashboardLayout, defaults: DEFAULT_DASHBOARD_LAYOUT, elements: DASHBOARD_ELEMENTS },
    stickyBar: { state: itemConfig, setState: setItemConfig, save: saveLayoutConfig, defaults: DEFAULT_LAYOUT, elements: LAYOUT_ELEMENTS },
    controlRow: { state: controlConfig, setState: setControlConfig, save: saveControlLayout, defaults: DEFAULT_CONTROL_LAYOUT, elements: CONTROL_ELEMENTS },
    categoryCols: { state: categoryColConfig, setState: setCategoryColConfig, save: saveCategoryColumns, defaults: DEFAULT_CATEGORY_COLUMN_LAYOUT, elements: CATEGORY_COLUMNS },
    menuItems: { state: menuConfig, setState: setMenuConfig, save: saveMenuLayout, defaults: DEFAULT_MENU_LAYOUT, elements: MENU_ELEMENTS },
  };

  const getLabel = (elements, id) => {
    const el = elements.find((e) => e.id === id);
    return el ? (isEn ? el.labelEn : el.label) : id;
  };

  const onDragEnd = (tabId, result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const cfg = configs[tabId];
    const newOrder = [...cfg.state.order];
    const [moved] = newOrder.splice(result.source.index, 1);
    newOrder.splice(result.destination.index, 0, moved);
    const newConfig = { ...cfg.state, order: newOrder };
    cfg.setState(newConfig);
    cfg.save(newConfig);
  };

  const toggleHidden = (tabId, elementId) => {
    const cfg = configs[tabId];
    const newHidden = cfg.state.hidden.includes(elementId) ? cfg.state.hidden.filter((h) => h !== elementId) : [...cfg.state.hidden, elementId];
    const newConfig = { ...cfg.state, hidden: newHidden };
    cfg.setState(newConfig);
    cfg.save(newConfig);
  };

  const updateLabel = (key, value) => {
    if (["prev", "next", "back"].includes(key)) {
      const newConfig = { ...itemConfig, labels: { ...(itemConfig.labels || {}), [key]: value } };
      setItemConfig(newConfig);
      saveLayoutConfig(newConfig);
    } else {
      const newConfig = { ...controlConfig, labels: { ...controlConfig.labels, [key]: value } };
      setControlConfig(newConfig);
      saveControlLayout(newConfig);
    }
  };

  const handleReset = () => {
    resetAllLayouts();
    setItemConfig({ ...DEFAULT_LAYOUT, labels: { ...DEFAULT_LAYOUT.labels } });
    setControlConfig({ ...DEFAULT_CONTROL_LAYOUT, labels: { ...DEFAULT_CONTROL_LAYOUT.labels } });
    setDashboardConfig({ ...DEFAULT_DASHBOARD_LAYOUT });
    setCategoryColConfig({ ...DEFAULT_CATEGORY_COLUMN_LAYOUT });
    setMenuConfig({ ...DEFAULT_MENU_LAYOUT });
    toast({ title: "تمام ڈیزائن بحال", duration: 1500 });
  };

  const renderDraggable = (tabId, id, index, label) => {
    const cfg = configs[tabId];
    const isHidden = cfg.state.hidden.includes(id);
    return (
      <Draggable key={`${tabId}-${id}`} draggableId={`${tabId}-${id}`} index={index}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.draggableProps}
            {...provided.dragHandleProps}
            className={`flex items-center gap-2 rounded-lg border p-2.5 transition-all ${isHidden ? "border-slate-100 bg-slate-50 opacity-50" : snapshot.isDragging ? "border-slate-400 bg-slate-50 shadow-md" : "border-slate-200 bg-white"}`}
          >
            <GripVertical size={16} className="text-slate-300 shrink-0" />
            <span className="text-sm font-medium text-slate-700 flex-1">{label}</span>
            <button onClick={() => toggleHidden(tabId, id)} className={`p-1.5 rounded-md transition-colors shrink-0 ${isHidden ? "text-slate-300 hover:text-slate-500" : "text-slate-500 hover:text-slate-700"}`}>
              {isHidden ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        )}
      </Draggable>
    );
  };

  const renderTab = () => {
    if (activeTab === "labels") {
      return (
        <div className="grid grid-cols-2 gap-2">
          {EDITABLE_LABELS.map((item) => {
            const value = ["prev", "next", "back"].includes(item.key) ? (itemConfig.labels?.[item.key] || "") : (controlConfig.labels?.[item.key] || "");
            return (
              <div key={item.key} className="flex flex-col gap-0.5">
                <span className="text-[10px] text-slate-400">{item.label}</span>
                <input type="text" value={value} onChange={(e) => updateLabel(item.key, e.target.value)} className="h-8 px-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-slate-900" />
              </div>
            );
          })}
        </div>
      );
    }
    const cfg = configs[activeTab];
    return (
      <DragDropContext onDragEnd={(result) => onDragEnd(activeTab, result)}>
        <Droppable droppableId={`droppable-${activeTab}`}>
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="flex flex-col gap-2">
              {cfg.state.order.map((id, index) => renderDraggable(activeTab, id, index, getLabel(cfg.elements, id)))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Palette size={18} className="text-slate-400" />
          <h3 className="font-medium text-slate-900 text-sm">ڈیزائن</h3>
        </div>
        <button onClick={handleReset} className="flex items-center gap-1 text-xs bg-slate-50 hover:bg-slate-100 rounded-lg px-2.5 py-1.5 transition-colors text-slate-500">
          <RotateCcw size={12} /> ڈیفالٹ
        </button>
      </div>

      <div className="flex gap-1 mb-4 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${activeTab === tab.id ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-500 hover:bg-slate-100"}`}>
              <Icon size={12} />{tab.label}
            </button>
          );
        })}
      </div>

      {renderTab()}
    </div>
  );
}