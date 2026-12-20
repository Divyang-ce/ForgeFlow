import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import MainLayout from '../layouts/MainLayout';

import Login from '../pages/Login';
import Register from '../pages/Register';
import Dashboard from '../pages/Dashboard';
import Production from '../pages/Production';
import Quality from '../pages/Quality';
import Rejections from '../pages/Rejections';
import Dispatch from '../pages/Dispatch';
import Inventory from '../pages/Inventory';
import Transactions from '../pages/Transactions';
import Traceability from '../pages/Traceability';
import Reports from '../pages/Reports';
import Products from '../pages/Products';
import Suppliers from '../pages/Suppliers';
import Customers from '../pages/Customers';
import Machines from '../pages/Machines';
import Users from '../pages/Users';
import Settings from '../pages/Settings';

// Show a loading screen while checking the saved session.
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

  if (!roles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/signup" element={<Navigate to="/register" replace />} />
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
          <Route path="dispatch" element={<Dispatch />} />

          <Route
            path="inventory/materials"
            element={<Inventory />}
          />

          <Route
            path="inventory/transactions"
            element={<Transactions />}
          />

          <Route path="traceability" element={<Traceability />} />
          <Route path="reports" element={<Reports />} />

          <Route
            path="master/products"
            element={<Products />}
          />

          <Route
            path="master/suppliers"
            element={<Suppliers />}
          />

          <Route
            path="master/customers"
            element={<Customers />}
          />

          <Route
            path="master/machines"
            element={<Machines />}
          />

          <Route path="settings" element={<Settings />} />

          {/* Administrator-only pages */}
          <Route element={<RoleRoute roles={['ADMIN']} />}>
            <Route path="admin/users" element={<Users />} />
          </Route>
        </Route>
      </Route>

      {/* Redirect unknown URLs */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppRoutes;