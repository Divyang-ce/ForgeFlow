import { Suspense, lazy } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import MainLayout from '../layouts/MainLayout';

// Route-level code splitting keeps the initial JS bundle small and fast.
const Login = lazy(() => import('../pages/Login'));
const Register = lazy(() => import('../pages/Register'));
const ForgotPassword = lazy(() => import('../pages/ForgotPassword'));
const ResetPassword = lazy(() => import('../pages/ResetPassword'));
const Dashboard = lazy(() => import('../pages/Dashboard'));
const Production = lazy(() => import('../pages/Production'));
const Quality = lazy(() => import('../pages/Quality'));
const Rejections = lazy(() => import('../pages/Rejections'));
const Dispatch = lazy(() => import('../pages/Dispatch'));
const Inventory = lazy(() => import('../pages/Inventory'));
const Transactions = lazy(() => import('../pages/Transactions'));
const Traceability = lazy(() => import('../pages/Traceability'));
const Reports = lazy(() => import('../pages/Reports'));
const Products = lazy(() => import('../pages/Products'));
const Suppliers = lazy(() => import('../pages/Suppliers'));
const Customers = lazy(() => import('../pages/Customers'));
const Machines = lazy(() => import('../pages/Machines'));
const Users = lazy(() => import('../pages/Users'));
const Settings = lazy(() => import('../pages/Settings'));

// Show a loading screen while checking the saved session or loading a route chunk.
function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7F8]">
      <LoaderCircle
        size={32}
        className="animate-spin text-[#F5763C]"
      />
    </div>
  );
}

// Prevent access to ERP pages without authentication.
function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <AuthLoading />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

// Prevent authenticated users from reopening the login page.
function PublicRoute() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <AuthLoading />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

// Only the listed roles may open these pages; everyone else goes to the dashboard.
// (The backend enforces the same rule, this just avoids showing a broken page.)
function RoleRoute({ roles }) {
  const { user } = useAuth();

  if (!roles.includes(user?.role?.toUpperCase())) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

function AppRoutes() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <Routes>
        {/* Public routes */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/signup" element={<Navigate to="/register" replace />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
        </Route>

        {/* Protected ERP routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<MainLayout />}>
            <Route
              index
              element={<Navigate to="/dashboard" replace />}
            />

            <Route path="dashboard" element={<Dashboard />} />
            <Route path="production" element={<Production />} />
            <Route path="quality" element={<Quality />} />
            <Route path="rejections" element={<Rejections />} />
            <Route path="traceability" element={<Traceability />} />
            <Route path="master/products" element={<Products />} />
            <Route path="master/machines" element={<Machines />} />
            <Route path="settings" element={<Settings />} />

            {/* Manager-level business & inventory routes (blocked for OPERATOR) */}
            <Route
              element={
                <RoleRoute
                  roles={[
                    'ADMIN',
                    'PRODUCTION_MANAGER',
                    'STORE_MANAGER',
                    'QUALITY_MANAGER',
                  ]}
                />
              }
            >
              <Route path="dispatch" element={<Dispatch />} />
              <Route path="inventory/materials" element={<Inventory />} />
              <Route path="reports" element={<Reports />} />
              <Route path="master/suppliers" element={<Suppliers />} />
            </Route>

            <Route
              element={
                <RoleRoute
                  roles={['ADMIN', 'PRODUCTION_MANAGER', 'STORE_MANAGER']}
                />
              }
            >
              <Route path="inventory/transactions" element={<Transactions />} />
              <Route path="master/customers" element={<Customers />} />
            </Route>

            {/* Administrator-only pages */}
            <Route element={<RoleRoute roles={['ADMIN']} />}>
              <Route path="admin/users" element={<Users />} />
            </Route>
          </Route>
        </Route>

        {/* Redirect unknown URLs */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default AppRoutes;
