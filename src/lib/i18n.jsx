import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { loadSettings, saveSettings } from "@/lib/settings";

const translations = {
  ur: {
    "nav.dashboard": "ڈیش بورڈ", "nav.lace": "لیس", "nav.dahga": "دھاگہ", "nav.pearl": "پرل",
    "nav.weekly": "ہفتہ وار", "nav.missingColors": "مسنگ رنگ", "nav.settings": "سیٹنگز", "nav.logout": "لاگ آؤٹ",
    "header.appName": "البراق لیس سینٹر", "header.branch": "برانچ نمبر 1",
    "dashboard.title": "ڈیش بورڈ", "dashboard.totalAmount": "کل رقم", "dashboard.items": "آئٹمز", "dashboard.viewDetails": "تفصیلات دیکھیں ←",
    "category.newItem": "نیا آئٹم", "category.items": "آئٹمز", "category.totalQty": "کل تعداد", "category.totalAmount": "کل رقم",
    "category.name": "نام", "category.price": "قیمت", "category.quantity": "تعداد", "category.total": "کل",
    "category.all": "تمام", "category.withStock": "اسٹاک کے ساتھ", "category.withoutStock": "بغیر اسٹاک",
    "category.minPrice": "کم از کم", "category.maxPrice": "زیادہ سے زیادہ", "category.searchName": "نام تلاش کریں",
    "category.filter": "فلٹر", "category.stock": "اسٹاک", "category.priceRange": "قیمت کی حد", "category.amountRange": "رقم کی حد",
    "category.noItems": "کوئی آئٹم نہیں ملا",
    "item.price": "قیمت", "item.quantity": "تعداد", "item.totalAmount": "کل رقم", "item.scan": "اسکین", "item.print": "پرنٹ",
    "item.colors": "رنگوں کی مقدار", "item.addColor": "شامل", "item.newColorPlaceholder": "نیا رنگ شامل کریں...",
    "item.enterQty": "تعداد درج کریں", "item.notFound": "آئٹم نہیں ملا", "item.limit": "حد",
    "item.prevItem": "پچھلا آئٹم", "item.nextItem": "اگلا آئٹم", "item.autoSortHint": "+/− تیزی سے · لمبا دباؤ = اگلا · حجم بٹن",
    "settings.title": "سیٹنگز", "settings.subtitle": "اپنی ترجیحات مرتب کریں", "settings.default": "ڈیفالٹ",
    "settings.language": "زبان", "settings.urdu": "اردو", "settings.english": "English",
    "settings.volumeControl": "حجم کنٹرول (+/−)", "settings.stepSize": "قدم کا حجم", "settings.stepSizeDesc": "ایک کلک میں کتنا اضافہ/کمی",
    "settings.longPressAction": "لمبا دبانے کی کارروائی", "settings.longPressActionDesc": "+/− کو دبائے رکھنے پر کیا ہو",
    "settings.navigate": "اگلا رنگ / آئٹم", "settings.bigIncrement": "زیادہ اضافہ",
    "settings.longPressStep": "لمبا دباؤ کا قدم", "settings.longPressStepDesc": "لمبا دبانے پر کتنا اضافہ",
    "settings.autoAdvance": "آٹو شفٹ تاخیر", "settings.autoAdvanceDesc": "جواب ملنے کے بعد اگلے رنگ پر جانے میں کتنی دیر",
    "settings.voiceWaiting": "آواز انتظار تاخیر", "settings.voiceWaitingDesc": "اگر اتنے وقت میں جواب نہ ملے تو وہی رنگ دہرائے",
    "settings.fast": "تیز", "settings.slow": "آہستہ",
    "settings.perColorSteps": "رنگ کے مطابق قدم", "settings.perColorStepsDesc": "ہر رنگ کے لیے الگ قدم کا حجم مقرر کریں",
    "settings.selectColor": "رنگ منتخب کریں", "settings.stepValue": "قدم کی قیمت", "settings.addStep": "قدم شامل کریں",
    "settings.configuredSteps": "مقرر کردہ قدم", "settings.noSteps": "کوئی الگ قدم مقرر نہیں",
    "settings.usage": "استعمال",
    "settings.usageText": "رنگ کے خانے میں +/− بٹن استعمال کریں۔ ایک کلک سے قدم کے مطابق اضافہ/کمی ہوتی ہے۔ لمبا دبانے سے اگلے رنگ یا آئٹم پر چلے جائیں گے۔ موبائل کے حجم بٹن (Volume Keys) سے بھی +/- کنٹرول ہوتا ہے۔",
    "settings.saved": "محفوظ ہو گیا", "settings.defaultRestored": "ڈیفالٹ سیٹنگز بحال",
    "scan.title": "رنگ اسکین کریں", "scan.upload": "تصویر لیں یا اپ لوڈ کریں", "scan.uploadDesc": "کیمرا سے اسکین کر کے رنگ خودکار پہچانےں",
    "scan.identify": "رنگ پہچانےں", "scan.identifying": "رنگ پہچانے جا رہے ہیں...", "scan.identified": "پہچانے گئے رنگ",
    "scan.noColors": "کوئی رنگ نہیں پہچانا گیا", "scan.rescan": "دوبارہ اسکین", "scan.apply": "مقدار درج کریں", "scan.cancel": "منسوخ",
    "scan.manualEntry": "خود درج کریں", "scan.colorName": "رنگ کا نام", "scan.yourEstimate": "آپ کا اندازہ",
    "scan.detected": "پہچانی گئی مقدار", "scan.remaining": "باقی (حد منفی)", "scan.final": "حتمی مقدار", "scan.addManual": "شامل کریں",
    "scan.limit": "حد", "scan.noLimit": "—", "scan.limitSubHint": "حد سے پہچانی گئی مقدار منفی کر کے باقی درج کی جائے گی",
    "scan.setup": "اسکین سیٹ اپ", "scan.setupDesc": "اسکین سے پہلے آئٹم کی معلومات دیں تا کہ درست شناخت ہو سکے",
    "scan.itemShape": "آئٹم کی شکل", "scan.unitsPerScan": "ہر اسکین میں تعداد", "scan.unitType": "یونٹ کی قسم",
    "scan.shapeRoll": "رول", "scan.shapeSheet": "شیٹ", "scan.shapeBundle": "بنڈل", "scan.shapePieces": "الگ ٹکڑے",
    "scan.continueToUpload": "آگے بڑھیں", "scan.camera": "کیمرا", "scan.gallery": "گیلری",
    "scan.crop": "کراپ", "scan.applyCrop": "کراپ لگائیں", "scan.skipCrop": "بغیر کراپ", "scan.cropHint": "غیر ضروری حصہ کاٹنے کے لیے drag کریں",
    "scan.changeImage": "تصویر تبدیل کریں", "scan.back": "واپس", "scan.cropSelect": "حصہ منتخب کریں",
    "missing.title": "مسنگ رنگ", "missing.subtitle": "وہ رنگ جو دکان پر نہیں ملے", "missing.new": "نیا",
    "missing.all": "تمام", "missing.missingStatus": "مسنگ", "missing.found": "مل گیا", "missing.purchased": "خرید لیا",
    "missing.colorName": "رنگ کا نام", "missing.category": "کیٹگری", "missing.quantity": "تعداد", "missing.shopName": "دکان کا نام",
    "missing.notes": "نوٹس", "missing.shopPlaceholder": "کہاں نہیں ملا", "missing.notesPlaceholder": "اضافی معلومات",
    "missing.addMissing": "نیا مسنگ رنگ", "missing.noItems": "کوئی مسنگ رنگ نہیں", "missing.colorPlaceholder": "رنگ منتخب یا لکھیں",
    "missing.add": "شامل کریں", "missing.cancel": "منسوخ", "missing.added": "مسنگ رنگ شامل ہو گیا", "missing.colorRequired": "رنگ کا نام ضروری ہے",
    "weekly.title": "ہفتہ وار ریکارڈ", "weekly.subtitle": "خریداری کا مکمل سفر", "weekly.newWeek": "نیا ہفتہ",
    "weekly.stages.notes": "نوٹس بنانا", "weekly.stages.buying": "خریداری", "weekly.stages.brought": "سامان لانا", "weekly.stages.organizing": "سنبھالنا",
    "weekly.stages.bills_check": "بل چیک", "weekly.stages.bill_calc": "بل حساب", "weekly.stages.errors_noted": "غلطیاں", "weekly.stages.supplier_informed": "سپلائر مطلع",
    "weekly.stages.notes.desc": "کیا خریدنا ہے", "weekly.stages.buying.desc": "پشاور میں خریداری", "weekly.stages.brought.desc": "دکان پر لانا",
    "weekly.stages.organizing.desc": "سامان سنبھالنا", "weekly.stages.bills_check.desc": "تمام بل چیک کریں", "weekly.stages.bill_calc.desc": "بلوں کا حساب",
    "weekly.stages.errors_noted.desc": "قیمت/تعداد کی غلطیاں", "weekly.stages.supplier_informed.desc": "واٹس ایپ پر مطلع کریں",
    "weekly.currentStage": "موجودہ مرحلہ", "weekly.nextStage": "اگلا مرحلہ", "weekly.totalSpent": "کل خرچ",
    "weekly.notes": "نوٹس", "weekly.notesPlaceholder": "نوٹس یہاں لکھیں...", "weekly.complete": "مکمل ✓",
    "weekly.allStagesComplete": "تمام مراحل مکمل!", "weekly.stageStarted": "شروع", "weekly.newWeekTitle": "نیا ہفتہ شروع کریں",
    "weekly.titleLabel": "عنوان", "weekly.titlePlaceholder": "مثلاً: ہفتہ 27", "weekly.date": "تاریخ", "weekly.start": "شروع کریں",
    "weekly.weekStarted": "نیا ہفتہ شروع ہوا", "weekly.titleRequired": "عنوان ضروری ہے", "weekly.notesSaved": "نوٹس محفوظ ہوئے",
    "weekly.previousWeek": "پچھلا ہفتہ", "weekly.noRecords": "کوئی ہفتہ وار ریکارڈ نہیں", "weekly.stage": "مرحلہ",
    "common.saving": "محفوظ ہو رہا ہے...", "common.saved": "✓ محفوظ", "common.editing": "✎ ترمیم...",
    "common.cancel": "منسوخ", "common.add": "شامل کریں", "common.delete": "حذف", "common.loading": "لوڈ ہو رہا ہے...", "common.confirm": "تصدیق",
    "item.edit": "ترمیم", "item.editItem": "آئٹم میں ترمیم", "item.name": "نام",
    "item.clearQuantities": "مقداریں خالی کریں", "item.priority": "ترجیح", "item.priorityHint": "زیادہ ترجیح = پہلے دکھائی دے گا",
    "item.clearConfirm": "کیا آپ اس آئٹم کی تمام رنگوں کی مقداریں خالی کرنا چاہتے ہیں؟", "item.quantitiesCleared": "مقداریں خالی ہو گئیں", "item.editSaved": "آئٹم محفوظ ہو گیا",
    "category.clearQuantities": "مقداریں خالی", "category.clearConfirm": "کیا آپ اس کٹیگری کی تمام آئٹمز کی مقداریں خالی کرنا چاہتے ہیں؟",
    "category.quantitiesCleared": "کٹیگری کی مقداریں خالی ہو گئیں", "category.printAll": "تمام پرنٹ", "category.printWithColors": "رنگوں کے ساتھ", "category.printWithoutColors": "بغیر رنگوں کے",
    "category.priority": "ترجیح",
    "dashboard.clearAll": "تمام مقداریں خالی کریں", "dashboard.clearAllConfirm": "کیا آپ واقعی تمام آئٹمز کی تمام رنگوں کی مقداریں خالی کرنا چاہتے ہیں؟", "dashboard.allCleared": "تمام مقداریں خالی ہو گئیں",
    "dashboard.newCategory": "نئی کٹیگری", "dashboard.newBranch": "نیا برانچ", "dashboard.branchAdded": "برانچ شامل ہو گیا",
    "dashboard.categoryName": "نام (انگریزی)", "dashboard.categoryNameUrdu": "نام (اردو)", "dashboard.color": "رنگ",
    "dashboard.branchName": "برانچ کا نام", "dashboard.branchAddress": "پتہ", "dashboard.branchPhone": "فون نمبر", "dashboard.branches": "برانچز",
    "scan.totalItems": "کل آئٹمز", "scan.scanTotal": "آئٹم شمار کریں", "scan.scanColors": "رنگ شمار کریں", "scan.totalCounted": "کل شمار ہوئے",
    "item.copyColors": "رنگ کاپی", "item.pasteColors": "رنگ پیسٹ", "item.colorsCopied": "رنگ کاپی ہو گئے", "item.colorsPasted": "رنگ پیسٹ ہو گئے", "item.noClipboard": "کاپی شدہ رنگ نہیں",
    "item.copyFrom": "سے رنگ کاپی کریں", "item.none": "کوئی نہیں", "item.sortAuto": "آٹو", "item.sortManual": "اصل",
    "item.copyToOthers": "تمام آئٹمز میں شامل کریں", "item.renameColor": "نام تبدیل کریں", "item.step": "اسٹیپ", "item.colorAddedToAll": "رنگ تمام آئٹمز میں شامل ہو گیا",
    "item.byPriority": "ترجیح سے", "item.bySort": "ترتیب سے",
    "nav.allBranches": "تمام برانچز", "nav.hisab": "حساب", "nav.khata": "کھاتہ", "nav.orders": "آرڈر", "common.more": "مزید", "common.actions": "اقدامات",
    "settings.manageData": "ڈیٹا مینجمنٹ", "settings.clearAllData": "تمام مقداریں خالی کریں",
    "dashboard.branchHint": "نئی برانچ بنانے پر تمام موجودہ آئٹمز کاپی ہو جائیں گے (خالی مقدار کے ساتھ)",
    "common.undo": "واپس", "common.redo": "دوبارہ",
    "settings.deleteBranch": "برانچ حذف کریں", "settings.deleteCategory": "کٹیگری حذف کریں",
    "settings.deleteWarning": "یہ عمل واپس نہیں ہو سکتا۔ تصدیق کے لیے یہ نام ٹائپ کریں:",
    "settings.branchDeleted": "برانچ حذف ہو گیا", "settings.categoryDeleted": "کٹیگری حذف ہو گیا",
    "settings.deleteBranchItems": "اس برانچ کے تمام آئٹمز بھی حذف ہو جائیں گے۔", "settings.deleteCategoryItems": "اس کٹیگری کے تمام آئٹمز بھی حذف ہو جائیں گے۔",
    "settings.noBranches": "کوئی برانچ نہیں",
    "category.showPriority": "ترجیح کالم دکھائیں", "category.hidePriority": "ترجیح کالم چھپائیں",
    "category.undoClear": "خالی کرنے کو واپس لیں",
    "nav.branchNo1": "برانچ نمبر 1", "nav.allBranch": "آل برانچ",
    "branch.switchTitle": "برانچ تبدیل کریں", "branch.switchConfirm": "کیا آپ '{name}' پر منتقل ہونا چاہتے ہیں؟ اپ ڈیٹا غلط برانچ میں نہ چلا جائے اس کی تصدیق کریں۔", "branch.confirmSwitch": "ہاں، تبدیل کریں",
    "voice.offlineMode": "آف لائن موڈ — نمبر ٹائپ کر کے Enter دبائیں", "voice.manualHint": "ہر رنگ کا نمبر لکھیں اور Enter دبائیں",
    "scan.verifying": "آئٹم کی تصدیق ہو رہی ہے...", "scan.itemMatch": "آئٹم میچ ہو گیا ✓", "scan.itemMismatch": "آئٹم میچ نہیں ہو گیا ⚠ — تصدیق کریں",
    "scan.qtyCheck": "مقدار کی تصدیق", "scan.colorSum": "رنگوں کا کل", "scan.qtyMismatch": "مقدار میں فرق ہے — تصدیق کریں ⚠",
    "image.uploadFailed": "تصویر اپ لوڈ نہیں ہوئی",
    "settings.swipeThreshold": "سوائپ حساسیت", "settings.swipeThresholdDesc": "کم = زیادہ حساس، زیادہ = کم حساس",
    "settings.volumeButtonAction": "ولیوم بٹن", "settings.volumeButtonActionDesc": "ولیوم بٹن سے کیا ہو",
    "settings.volumeNavigate": "آئٹم بدلیں", "settings.volumeQuantity": "مقدار بدلیں",
    "mode.shop": "دکان", "mode.peshawar": "پشاور", "mode.peshawarHint": "ٹیپ سے رنگ مارک کریں",
    "item.lastItem": "یہ آخری آئٹم ہے", "item.firstItem": "یہ پہلا آئٹم ہے",
    "nav.selectBranch": "برانچ منتخب کریں", "nav.addBranch": "نیا برانچ شامل کریں",
  },
  en: {
    "nav.dashboard": "Dashboard", "nav.lace": "Lace", "nav.dahga": "Thread", "nav.pearl": "Pearl",
    "nav.weekly": "Weekly", "nav.missingColors": "Missing Colors", "nav.settings": "Settings", "nav.logout": "Logout",
    "header.appName": "Jawad Lace Center", "header.branch": "Branch No. 1",
    "dashboard.title": "Dashboard", "dashboard.totalAmount": "Total Amount", "dashboard.items": "Items", "dashboard.viewDetails": "View Details ←",
    "category.newItem": "New Item", "category.items": "Items", "category.totalQty": "Total Qty", "category.totalAmount": "Total Amount",
    "category.name": "Name", "category.price": "Price", "category.quantity": "Qty", "category.total": "Total",
    "category.all": "All", "category.withStock": "With Stock", "category.withoutStock": "No Stock",
    "category.minPrice": "Min", "category.maxPrice": "Max", "category.searchName": "Search name",
    "category.filter": "Filter", "category.stock": "Stock", "category.priceRange": "Price Range", "category.amountRange": "Amount Range",
    "category.noItems": "No items found",
    "item.price": "Price", "item.quantity": "Qty", "item.totalAmount": "Total", "item.scan": "Scan", "item.print": "Print",
    "item.colors": "Color Quantities", "item.addColor": "Add", "item.newColorPlaceholder": "Add new color...",
    "item.enterQty": "Enter Quantity", "item.notFound": "Item not found", "item.limit": "Limit",
    "item.prevItem": "Previous Item", "item.nextItem": "Next Item", "item.autoSortHint": "+/− fast · Long press = next · Volume keys",
    "settings.title": "Settings", "settings.subtitle": "Customize your preferences", "settings.default": "Default",
    "settings.language": "Language", "settings.urdu": "اردو", "settings.english": "English",
    "settings.volumeControl": "Volume Control (+/−)", "settings.stepSize": "Step Size", "settings.stepSizeDesc": "How much per click",
    "settings.longPressAction": "Long Press Action", "settings.longPressActionDesc": "What happens on long press",
    "settings.navigate": "Next Color / Item", "settings.bigIncrement": "Big Increment",
    "settings.longPressStep": "Long Press Step", "settings.longPressStepDesc": "How much on long press",
    "settings.autoAdvance": "Auto-Advance Delay", "settings.autoAdvanceDesc": "Delay after answer before next color",
    "settings.voiceWaiting": "Voice Waiting Delay", "settings.voiceWaitingDesc": "If no answer in this time, repeat the same color",
    "settings.fast": "Fast", "settings.slow": "Slow",
    "settings.perColorSteps": "Per-Color Steps", "settings.perColorStepsDesc": "Set custom step for each color",
    "settings.selectColor": "Select color", "settings.stepValue": "Step value", "settings.addStep": "Add Step",
    "settings.configuredSteps": "Configured Steps", "settings.noSteps": "No custom steps configured",
    "settings.usage": "Usage",
    "settings.usageText": "Use +/− buttons on color cells. One click changes by step size. Long press moves to next color/item. Mobile volume keys also control +/−.",
    "settings.saved": "Saved", "settings.defaultRestored": "Default settings restored",
    "scan.title": "Scan Colors", "scan.upload": "Take or upload photo", "scan.uploadDesc": "Scan with camera to auto-detect colors",
    "scan.identify": "Identify Colors", "scan.identifying": "Identifying colors...", "scan.identified": "Identified Colors",
    "scan.noColors": "No colors identified", "scan.rescan": "Rescan", "scan.apply": "Apply Quantities", "scan.cancel": "Cancel",
    "scan.manualEntry": "Manual Entry", "scan.colorName": "Color Name", "scan.yourEstimate": "Your Estimate",
    "scan.detected": "Detected Qty", "scan.remaining": "Remaining (limit −)", "scan.final": "Final Qty", "scan.addManual": "Add",
    "scan.limit": "Limit", "scan.noLimit": "—", "scan.limitSubHint": "Detected qty will be subtracted from limit to get remaining needed",
    "scan.setup": "Scan Setup", "scan.setupDesc": "Provide item info before scanning for accurate detection",
    "scan.itemShape": "Item Shape", "scan.unitsPerScan": "Units per Scan", "scan.unitType": "Unit Type",
    "scan.shapeRoll": "Roll", "scan.shapeSheet": "Sheet", "scan.shapeBundle": "Bundle", "scan.shapePieces": "Loose Pieces",
    "scan.continueToUpload": "Continue", "scan.camera": "Camera", "scan.gallery": "Gallery",
    "scan.crop": "Crop", "scan.applyCrop": "Apply Crop", "scan.skipCrop": "Skip Crop", "scan.cropHint": "Drag to select area to keep",
    "scan.changeImage": "Change Image", "scan.back": "Back", "scan.cropSelect": "Select area",
    "missing.title": "Missing Colors", "missing.subtitle": "Colors not found at shops", "missing.new": "New",
    "missing.all": "All", "missing.missingStatus": "Missing", "missing.found": "Found", "missing.purchased": "Purchased",
    "missing.colorName": "Color Name", "missing.category": "Category", "missing.quantity": "Quantity", "missing.shopName": "Shop Name",
    "missing.notes": "Notes", "missing.shopPlaceholder": "Where not found", "missing.notesPlaceholder": "Additional info",
    "missing.addMissing": "New Missing Color", "missing.noItems": "No missing colors", "missing.colorPlaceholder": "Select or type color",
    "missing.add": "Add", "missing.cancel": "Cancel", "missing.added": "Missing color added", "missing.colorRequired": "Color name is required",
    "weekly.title": "Weekly Records", "weekly.subtitle": "Complete buying journey", "weekly.newWeek": "New Week",
    "weekly.stages.notes": "Make Notes", "weekly.stages.buying": "Buying", "weekly.stages.brought": "Bring Items", "weekly.stages.organizing": "Organize",
    "weekly.stages.bills_check": "Check Bills", "weekly.stages.bill_calc": "Bill Calculation", "weekly.stages.errors_noted": "Note Errors", "weekly.stages.supplier_informed": "Inform Supplier",
    "weekly.stages.notes.desc": "What to buy", "weekly.stages.buying.desc": "Buy in Peshawar", "weekly.stages.brought.desc": "Bring to shop",
    "weekly.stages.organizing.desc": "Organize items", "weekly.stages.bills_check.desc": "Check all bills", "weekly.stages.bill_calc.desc": "Calculate bills",
    "weekly.stages.errors_noted.desc": "Price/qty errors", "weekly.stages.supplier_informed.desc": "Inform via WhatsApp",
    "weekly.currentStage": "Current Stage", "weekly.nextStage": "Next Stage", "weekly.totalSpent": "Total Spent",
    "weekly.notes": "Notes", "weekly.notesPlaceholder": "Write notes here...", "weekly.complete": "Complete ✓",
    "weekly.allStagesComplete": "All stages complete!", "weekly.stageStarted": "started", "weekly.newWeekTitle": "Start New Week",
    "weekly.titleLabel": "Title", "weekly.titlePlaceholder": "e.g. Week 27", "weekly.date": "Date", "weekly.start": "Start",
    "weekly.weekStarted": "New week started", "weekly.titleRequired": "Title is required", "weekly.notesSaved": "Notes saved",
    "weekly.previousWeek": "Previous week", "weekly.noRecords": "No weekly records", "weekly.stage": "Stage",
    "common.saving": "Saving...", "common.saved": "✓ Saved", "common.editing": "✎ Editing...",
    "common.cancel": "Cancel", "common.add": "Add", "common.delete": "Delete", "common.loading": "Loading...", "common.confirm": "Confirm",
    "item.edit": "Edit", "item.editItem": "Edit Item", "item.name": "Name",
    "item.clearQuantities": "Clear Quantities", "item.priority": "Priority", "item.priorityHint": "Higher priority = shown first",
    "item.clearConfirm": "Clear all color quantities for this item?", "item.quantitiesCleared": "Quantities cleared", "item.editSaved": "Item saved",
    "category.clearQuantities": "Clear Quantities", "category.clearConfirm": "Clear all quantities for all items in this category?",
    "category.quantitiesCleared": "Category quantities cleared", "category.printAll": "Print All", "category.printWithColors": "With Colors", "category.printWithoutColors": "Without Colors",
    "category.priority": "Priority",
    "dashboard.clearAll": "Clear All Quantities", "dashboard.clearAllConfirm": "Are you sure you want to clear all quantities from all items?", "dashboard.allCleared": "All quantities cleared",
    "dashboard.newCategory": "New Category", "dashboard.newBranch": "New Branch", "dashboard.branchAdded": "Branch added",
    "dashboard.categoryName": "Name (English)", "dashboard.categoryNameUrdu": "Name (Urdu)", "dashboard.color": "Color",
    "dashboard.branchName": "Branch Name", "dashboard.branchAddress": "Address", "dashboard.branchPhone": "Phone", "dashboard.branches": "Branches",
    "scan.totalItems": "Total Items", "scan.scanTotal": "Count Items", "scan.scanColors": "Count Colors", "scan.totalCounted": "Total Counted",
    "item.copyColors": "Copy Colors", "item.pasteColors": "Paste Colors", "item.colorsCopied": "Colors copied", "item.colorsPasted": "Colors pasted", "item.noClipboard": "No copied colors",
    "item.copyFrom": "Copy colors from", "item.none": "None", "item.sortAuto": "Auto", "item.sortManual": "Original",
    "item.copyToOthers": "Add to all items", "item.renameColor": "Rename", "item.step": "Step", "item.colorAddedToAll": "Color added to all items",
    "item.byPriority": "By Priority", "item.bySort": "By Sort Order",
    "nav.allBranches": "All Branches", "nav.hisab": "Hisab", "nav.khata": "Khata", "nav.orders": "Orders", "common.more": "More", "common.actions": "Actions",
    "settings.manageData": "Data Management", "settings.clearAllData": "Clear All Quantities",
    "dashboard.branchHint": "Creating a new branch will copy all existing items (with empty quantities) so you can manage separate stock.",
    "common.undo": "Undo", "common.redo": "Redo",
    "settings.deleteBranch": "Delete Branch", "settings.deleteCategory": "Delete Category",
    "settings.deleteWarning": "This cannot be undone. Type this name to confirm:",
    "settings.branchDeleted": "Branch deleted", "settings.categoryDeleted": "Category deleted",
    "settings.deleteBranchItems": "All items in this branch will also be deleted.", "settings.deleteCategoryItems": "All items in this category will also be deleted.",
    "settings.noBranches": "No branches",
    "category.showPriority": "Show Priority Column", "category.hidePriority": "Hide Priority Column",
    "category.undoClear": "Undo Clear",
    "nav.branchNo1": "Branch No.1", "nav.allBranch": "All Branch",
    "branch.switchTitle": "Switch Branch", "branch.switchConfirm": "Do you want to switch to '{name}'? Confirm to avoid writing data to the wrong branch.", "branch.confirmSwitch": "Yes, Switch",
    "voice.offlineMode": "Offline mode — type number and press Enter", "voice.manualHint": "Type each color's number and press Enter",
    "scan.verifying": "Verifying item...", "scan.itemMatch": "Item matched ✓", "scan.itemMismatch": "Item does not match ⚠ — please verify",
    "scan.qtyCheck": "Quantity Check", "scan.colorSum": "Color Total", "scan.qtyMismatch": "Quantity mismatch — please verify ⚠",
    "image.uploadFailed": "Image upload failed",
    "settings.swipeThreshold": "Swipe Sensitivity", "settings.swipeThresholdDesc": "Lower = more sensitive, Higher = less sensitive",
    "settings.volumeButtonAction": "Volume Button", "settings.volumeButtonActionDesc": "What volume buttons do",
    "settings.volumeNavigate": "Navigate Items", "settings.volumeQuantity": "Change Quantity",
    "mode.shop": "Shop", "mode.peshawar": "Peshawar", "mode.peshawarHint": "Tap to mark colors",
    "item.lastItem": "This is the last item", "item.firstItem": "This is the first item",
    "nav.selectBranch": "Select Branch", "nav.addBranch": "Add New Branch",
  }
};

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState("en");

  useEffect(() => {
    loadSettings().then(() => setLangState("en"));
  }, []);

  useEffect(() => {
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
    document.documentElement.lang = lang === "ur" ? "ur" : "en";
  }, [lang]);

  const setLang = useCallback(async (newLang) => {
    const normalized = newLang === "urdu" ? "ur" : newLang === "english" ? "en" : newLang;
    setLangState(normalized);
    const s = await loadSettings();
    await saveSettings({ ...s, language: normalized });
  }, []);

  const t = useCallback((key, params) => {
    const langKey = lang === "urdu" || lang === "ur" ? "ur" : "en";
    const dict = translations[langKey] || translations.ur;
    let str = dict[key] || translations.ur[key] || key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(`{${k}}`, v);
      }
    }
    return str;
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}