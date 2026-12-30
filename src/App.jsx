import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { PageLoader } from './components/ui.jsx';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import NotFound from './pages/NotFound.jsx';
import DashboardLayout from './pages/dashboard/DashboardLayout.jsx';
import Overview from './pages/dashboard/Overview.jsx';
import Products from './pages/dashboard/Products.jsx';
import Orders from './pages/dashboard/Orders.jsx';
import ShopSettings from './pages/dashboard/ShopSettings.jsx';
import Payments from './pages/dashboard/Payments.jsx';
import Storefront from './pages/Storefront.jsx';
import OrderStatus from './pages/OrderStatus.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Protected({ children }) {
  const { loading, user } = useAuth();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <PageLoader />
      </div>
    );
  }
  if (!user) return <Navigate to="/connexion" replace />;
  return children;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/connexion" element={<Auth mode="login" />} />
        <Route path="/inscription" element={<Auth mode="register" />} />
        <Route
          path="/tableau-de-bord"
          element={
            <Protected>
              <DashboardLayout />
            </Protected>
          }
        >
          <Route index element={<Overview />} />
          <Route path="produits" element={<Products />} />
          <Route path="commandes" element={<Orders />} />
          <Route path="boutique" element={<ShopSettings />} />
          <Route path="paiements" element={<Payments />} />
        </Route>
        <Route path="/boutique/:slug" element={<Storefront />} />
        <Route path="/commande/:reference" element={<OrderStatus />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
