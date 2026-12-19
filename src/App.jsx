import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation, useNavigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import { LanguageProvider } from '@/lib/i18n';
import { BranchProvider } from '@/lib/branchContext';
import { AppModeProvider } from '@/lib/appMode';
import { ViewModeProvider } from '@/lib/viewMode';
import ProtectedRoute from '@/components/ProtectedRoute';
import SplashAd from '@/components/ads/SplashAd';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Layout from '@/components/Layout';
import GlobalKeyMapper from '@/components/GlobalKeyMapper';
import { AnimatePresence, motion } from "framer-motion";
import { TabHistoryProvider } from "@/lib/tabHistory";

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const CategoryPage = lazy(() => import('@/pages/CategoryPage'));
const ItemDetail = lazy(() => import('@/pages/ItemDetail'));
const CountTour = lazy(() => import('@/pages/CountTour'));
const ShoppingList = lazy(() => import('@/pages/ShoppingList'));
const BillGenerator = lazy(() => import('@/pages/BillGenerator'));
const Distribution = lazy(() => import('@/pages/Distribution'));
const Settings = lazy(() => import('@/pages/Settings'));
const Hisab = lazy(() => import('@/pages/Hisab'));
const Khata = lazy(() => import('@/pages/Khata'));
const KhataPartyDetail = lazy(() => import('@/pages/KhataPartyDetail'));
const Orders = lazy(() => import('@/pages/Orders'));
const CreateOrder = lazy(() => import('@/pages/CreateOrder'));
const OrderDetail = lazy(() => import('@/pages/OrderDetail'));
const OnlineOrder = lazy(() => import('@/pages/OnlineOrder'));
const Darkhwast = lazy(() => import('@/pages/Darkhwast'));
const DarkhwastNew = lazy(() => import('@/pages/DarkhwastNew'));
const DarkhwastDetail = lazy(() => import('@/pages/DarkhwastDetail'));
const BoardPrint = lazy(() => import('@/pages/BoardPrint'));
const History = lazy(() => import('@/pages/History'));
const Partnership = lazy(() => import('@/pages/Partnership'));
const PartnershipSetup = lazy(() => import('@/pages/PartnershipSetup'));
const PartnershipImport = lazy(() => import('@/pages/PartnershipImport'));
const PartnershipBusinessDetail = lazy(() => import('@/pages/PartnershipBusinessDetail'));
const PartnershipTxLedger = lazy(() => import('@/pages/PartnershipTxLedger'));
const PartnershipProfitCompare = lazy(() => import('@/pages/PartnershipProfitCompare'));
const PartnershipTermsPage = lazy(() => import('@/pages/PartnershipTermsPage'));
const PartnershipAccess = lazy(() => import('@/pages/PartnershipAccess'));
const About = lazy(() => import('@/pages/About'));
const Contact = lazy(() => import('@/pages/Contact'));
const Unsubscribe = lazy(() => import('@/pages/Unsubscribe'));
const ShareLink = lazy(() => import('@/pages/ShareLink'));
const AdvertisementManager = lazy(() => import('@/pages/AdvertisementManager'));

const PageLoader = () => (
  <div className="flex items-center justify-center h-[60vh]">
    <div className="w-8 h-8 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" />
  </div>
);

const AuthenticatedApp = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isPublicOrderPage = location.pathname === '/order-online';
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Android hardware back / back gesture (Backspace, "Back") → router pop.
  // Inputs par focus ho to mat pakro; Radix dialogs Escape se khud band hote hain.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Backspace" && e.key !== "Back") return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) return;
      // Radix sheets/dialogs khud Escape se band hote hain, lekin hardware Back/Backspace
      // par pehle kholi hui sheet/dialog band karein, phir router back.
      const openDialog = document.querySelector('[role="dialog"][data-state="open"]');
      if (openDialog) {
        e.preventDefault();
        openDialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        return;
      }
      const idx = window.history.state && typeof window.history.state.idx === "number" ? window.history.state.idx : 0;
      if (idx > 0) { e.preventDefault(); navigate(-1); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError && !isPublicOrderPage) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  const authPaths = ["/login", "/register", "/forgot-password", "/reset-password"];
  const section = isPublicOrderPage ? "order" : authPaths.includes(location.pathname) ? "auth" : "app";

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={section} className="min-h-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
        <Suspense fallback={<PageLoader />}>
          <Routes location={location}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/order-online" element={<OnlineOrder />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/unsubscribe" element={<Unsubscribe />} />
        <Route path="/share/:token" element={<ShareLink />} />
        <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/count" element={<CountTour />} />
            <Route path="/shopping" element={<ShoppingList />} />
            <Route path="/bill" element={<BillGenerator />} />
            <Route path="/distribution" element={<Distribution />} />
            <Route path="/item/:id" element={<ItemDetail />} />
            <Route path="/lace" element={<CategoryPage />} />
            <Route path="/dahga" element={<CategoryPage />} />
            <Route path="/pearl" element={<CategoryPage />} />
            <Route path="/category/:catName" element={<CategoryPage />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/hisab" element={<Hisab />} />
            <Route path="/khata" element={<Khata />} />
            <Route path="/khata/:id" element={<KhataPartyDetail />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/new" element={<CreateOrder />} />
            <Route path="/orders/:id" element={<OrderDetail />} />
            <Route path="/darkhwast" element={<Darkhwast />} />
            <Route path="/darkhwast/new" element={<DarkhwastNew />} />
            <Route path="/darkhwast/:id" element={<DarkhwastDetail />} />
            <Route path="/board" element={<BoardPrint />} />
            <Route path="/history" element={<History />} />
            <Route path="/partnership" element={<Partnership />} />
            <Route path="/partnership/new" element={<PartnershipSetup />} />
            <Route path="/partnership/import" element={<PartnershipImport />} />
            <Route path="/partnership/:id" element={<PartnershipBusinessDetail />} />
            <Route path="/partnership/:id/tx" element={<PartnershipTxLedger />} />
            <Route path="/partnership/:id/profit" element={<PartnershipProfitCompare />} />
            <Route path="/partnership/:id/terms" element={<PartnershipTermsPage />} />
            <Route path="/partnership/:id/access" element={<PartnershipAccess />} />
            <Route path="/ads" element={<AdvertisementManager />} />
          </Route>
        </Route>
        <Route path="*" element={<PageNotFound />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
};

function App() {
  // Dark mode ko system theme ke sath automatically sync karein.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", mq.matches);
    apply();
    const onChange = () => apply();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return (
    <LanguageProvider>
    <BranchProvider>
    <AppModeProvider>
    <ViewModeProvider>
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <SplashAd />
          <GlobalKeyMapper />
          <TabHistoryProvider>
            <AuthenticatedApp />
          </TabHistoryProvider>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
    </ViewModeProvider>
    </AppModeProvider>
    </BranchProvider>
    </LanguageProvider>
  )
}

export default App