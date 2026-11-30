import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import AppLayout from './components/layout/AppLayout';
import LoadingSpinner from './components/feedback/LoadingSpinner';

// Pages
import LoginPage from './features/auth/LoginPage';
import DashboardPage from './features/dashboard/DashboardPage';
import CategoriesPage from './features/categories/CategoriesPage';
import PurchasesPage from './features/purchases/PurchasesPage';
import SalesPage from './features/sales/SalesPage';
import CustomersPage from './features/customers/CustomersPage';
import CustomerDuesPage from './features/customers/CustomerDuesPage';
import CustomerProfilePage from './features/customers/CustomerProfilePage';
import InventoryPage from './features/inventory/InventoryPage';
import ReportsPage from './features/reports/ReportsPage';
import UsersPage from './features/users/UsersPage';
import AuditLogsPage from './features/audit/AuditLogsPage';

// Fishery Module Pages
import FisheryDashboardPage from './features/fishery/FisheryDashboardPage';
import FisheryEmployeesPage from './features/fishery/FisheryEmployeesPage';
import FisheryAttendancePage from './features/fishery/FisheryAttendancePage';
import FisherySalaryPage from './features/fishery/FisherySalaryPage';
import FisheryPaymentsPage from './features/fishery/FisheryPaymentsPage';
import FisheryReportsPage from './features/fishery/FisheryReportsPage';
import FisheryEmployeePortalPage from './features/fishery/FisheryEmployeePortalPage';

// Rice Trading & Multi-Business Pages
import RiceDashboardPage from './features/rice/RiceDashboardPage';
import FarmersPage from './features/rice/FarmersPage';
import FarmerProfilePage from './features/rice/FarmerProfilePage';
import FarmerAdvancesPage from './features/rice/FarmerAdvancesPage';
import ProcurementsPage from './features/rice/ProcurementsPage';
import PaddyInventoryPage from './features/rice/PaddyInventoryPage';
import BuyersPage from './features/rice/BuyersPage';
import BuyerProfilePage from './features/rice/BuyerProfilePage';
import PaddySalesPage from './features/rice/PaddySalesPage';
import PaddyTransportPage from './features/rice/PaddyTransportPage';

// Jewellery Works Module Pages
import JewelleryDashboardPage from './features/jewellery/JewelleryDashboardPage';
import JewelleryBillingPage from './features/jewellery/JewelleryBillingPage';
import JewelleryInvoicesPage from './features/jewellery/JewelleryInvoicesPage';

// Protected Route Guard
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Admin Only Route Guard
const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  if (!user || user.role !== 'ADMIN') {
    if (user?.role === 'FISHERY_EMPLOYEE') {
      return <Navigate to="/fishery/my/dashboard" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Business Module Route Guard (Blocks Fishery Employees from business data)
const BusinessRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  if (user?.role === 'FISHERY_EMPLOYEE') {
    return <Navigate to="/fishery/my/dashboard" replace />;
  }

  return children;
};

// Rice Trading Route Guard
const RiceRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  if (user?.role === 'FISHERY_EMPLOYEE') {
    return <Navigate to="/fishery/my/dashboard" replace />;
  }

  if (user?.role === 'MEMBER' && !user.allowedModules?.includes('RICE_TRADING')) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Jewellery Works Route Guard
const JewelleryRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  if (user?.role === 'FISHERY_EMPLOYEE') {
    return <Navigate to="/fishery/my/dashboard" replace />;
  }

  if (user?.role === 'MEMBER' && !user.allowedModules?.includes('JEWELLERY')) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Intelligent Index Route based on active module & role
const IndexRedirect = () => {
  const { user, activeModule } = useAuth();
  if (user?.role === 'FISHERY_EMPLOYEE') {
    return <Navigate to="/fishery/my/dashboard" replace />;
  }
  if (activeModule === 'FISHERY') {
    return <Navigate to="/fishery/dashboard" replace />;
  }
  if (activeModule === 'RICE_TRADING') {
    return <Navigate to="/rice/dashboard" replace />;
  }
  if (activeModule === 'JEWELLERY') {
    return <Navigate to="/jewellery/billing" replace />;
  }
  return <Navigate to="/dashboard" replace />;
};

function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<LoginPage />} />

      {/* Protected ERP Shell Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<IndexRedirect />} />
        <Route
          path="dashboard"
          element={
            <BusinessRoute>
              <DashboardPage />
            </BusinessRoute>
          }
        />
        
        {/* Category-Direct Management */}
        <Route
          path="categories"
          element={
            <BusinessRoute>
              <CategoriesPage />
            </BusinessRoute>
          }
        />
        <Route path="products" element={<Navigate to="/categories" replace />} />

        {/* Transactions */}
        <Route
          path="purchases"
          element={
            <BusinessRoute>
              <PurchasesPage />
            </BusinessRoute>
          }
        />
        <Route
          path="sales"
          element={
            <BusinessRoute>
              <SalesPage />
            </BusinessRoute>
          }
        />

        {/* Customer Khata & 360° Management */}
        <Route
          path="customers"
          element={
            <BusinessRoute>
              <CustomersPage />
            </BusinessRoute>
          }
        />
        <Route
          path="customers/:customerId"
          element={
            <BusinessRoute>
              <CustomerProfilePage />
            </BusinessRoute>
          }
        />
        <Route
          path="customer-dues"
          element={
            <BusinessRoute>
              <CustomerDuesPage />
            </BusinessRoute>
          }
        />

        {/* Stock & Reporting */}
        <Route
          path="inventory"
          element={
            <BusinessRoute>
              <InventoryPage />
            </BusinessRoute>
          }
        />
        <Route
          path="reports"
          element={
            <BusinessRoute>
              <ReportsPage />
            </BusinessRoute>
          }
        />

        {/* Fishery Admin Routes */}
        <Route path="fishery" element={<IndexRedirect />} />
        <Route
          path="fishery/dashboard"
          element={
            <AdminRoute>
              <FisheryDashboardPage />
            </AdminRoute>
          }
        />
        <Route
          path="fishery/employees"
          element={
            <AdminRoute>
              <FisheryEmployeesPage />
            </AdminRoute>
          }
        />
        <Route
          path="fishery/attendance"
          element={
            <AdminRoute>
              <FisheryAttendancePage />
            </AdminRoute>
          }
        />
        <Route
          path="fishery/salary"
          element={
            <AdminRoute>
              <FisherySalaryPage />
            </AdminRoute>
          }
        />
        <Route
          path="fishery/payments"
          element={
            <AdminRoute>
              <FisheryPaymentsPage />
            </AdminRoute>
          }
        />
        <Route
          path="fishery/reports/attendance"
          element={
            <AdminRoute>
              <FisheryReportsPage />
            </AdminRoute>
          }
        />
        <Route
          path="fishery/reports/salary"
          element={
            <AdminRoute>
              <FisheryReportsPage />
            </AdminRoute>
          }
        />

        {/* Fishery Employee Self-Service Routes */}
        <Route path="fishery/my" element={<Navigate to="/fishery/my/dashboard" replace />} />
        <Route path="fishery/my/dashboard" element={<FisheryEmployeePortalPage />} />
        <Route path="fishery/my/attendance" element={<FisheryEmployeePortalPage />} />
        <Route path="fishery/my/salary" element={<FisheryEmployeePortalPage />} />
        <Route path="fishery/my/payments" element={<FisheryEmployeePortalPage />} />
        <Route path="fishery/my/profile" element={<FisheryEmployeePortalPage />} />

        {/* Rice Trading Routes */}
        <Route path="rice" element={<Navigate to="/rice/dashboard" replace />} />
        <Route
          path="rice/dashboard"
          element={
            <RiceRoute>
              <RiceDashboardPage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/farmers"
          element={
            <RiceRoute>
              <FarmersPage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/farmers/:id"
          element={
            <RiceRoute>
              <FarmerProfilePage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/advances"
          element={
            <RiceRoute>
              <FarmerAdvancesPage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/procurement"
          element={
            <RiceRoute>
              <ProcurementsPage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/stock"
          element={
            <RiceRoute>
              <PaddyInventoryPage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/buyers"
          element={
            <RiceRoute>
              <BuyersPage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/buyers/:id"
          element={
            <RiceRoute>
              <BuyerProfilePage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/sales"
          element={
            <RiceRoute>
              <PaddySalesPage />
            </RiceRoute>
          }
        />
        <Route
          path="rice/transport"
          element={
            <RiceRoute>
              <PaddyTransportPage />
            </RiceRoute>
          }
        />
        <Route path="rice/reports" element={<RiceRoute><RiceDashboardPage /></RiceRoute>} />

        {/* Maa Bishalaxmi Jewellery Works Module Routes */}
        <Route
          path="jewellery/dashboard"
          element={
            <JewelleryRoute>
              <JewelleryDashboardPage />
            </JewelleryRoute>
          }
        />
        <Route
          path="jewellery/billing"
          element={
            <JewelleryRoute>
              <JewelleryBillingPage />
            </JewelleryRoute>
          }
        />
        <Route
          path="jewellery/invoices"
          element={
            <JewelleryRoute>
              <JewelleryInvoicesPage />
            </JewelleryRoute>
          }
        />

        {/* Redirects for removed Consolidated & Settlements */}
        <Route path="settlements" element={<Navigate to="/dashboard" replace />} />
        <Route path="consolidated" element={<Navigate to="/dashboard" replace />} />

        {/* Admin Only System Routes */}
        <Route
          path="users"
          element={
            <AdminRoute>
              <UsersPage />
            </AdminRoute>
          }
        />
        <Route
          path="audit-logs"
          element={
            <AdminRoute>
              <AuditLogsPage />
            </AdminRoute>
          }
        />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<IndexRedirect />} />
    </Routes>
  );
}

export default App;
