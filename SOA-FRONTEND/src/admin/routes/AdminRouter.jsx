import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminAuthProvider } from '../context/AdminAuthContext';
import { AdminProtectedRoute } from './AdminProtectedRoute';
import { AdminLoginPage } from '../pages/AdminLoginPage';
import { AdminSignupPage } from '../pages/AdminSignupPage';
import { AdminDashboard } from '../pages/AdminDashboard';
import { UsersManagementPage } from '../pages/UsersManagementPage';
import { UserDetailsPage } from '../pages/UserDetailsPage';
import { VendorsManagementPage } from '../pages/VendorsManagementPage';
import { VendorDetailsPage } from '../pages/VendorDetailsPage';
import { VendorApprovalPage } from '../pages/VendorApprovalPage';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { ReportsPage } from '../pages/ReportsPage';
import { MonitoringPage } from '../pages/MonitoringPage';
import { AuditLogsPage } from '../pages/AuditLogsPage';
import { SystemManagementPage } from '../pages/SystemManagementPage';
import { DigitalTwinPage } from '../pages/DigitalTwinPage';
import { ResilienceAutopilotPage } from '../pages/ResilienceAutopilotPage';
import { TrustLedgerPage } from '../pages/TrustLedgerPage';
import { ChaosLabPage } from '../pages/ChaosLabPage';

export function AdminRouter() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route path="signup" element={<AdminSignupPage />} />

        <Route
          path="dashboard"
          element={
            <AdminProtectedRoute>
              <AdminDashboard />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="users"
          element={
            <AdminProtectedRoute>
              <UsersManagementPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="users/:id"
          element={
            <AdminProtectedRoute>
              <UserDetailsPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="vendors"
          element={
            <AdminProtectedRoute>
              <VendorsManagementPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="vendors/:id"
          element={
            <AdminProtectedRoute>
              <VendorDetailsPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="vendor-approvals"
          element={
            <AdminProtectedRoute>
              <VendorApprovalPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="analytics"
          element={
            <AdminProtectedRoute>
              <AnalyticsPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="reports"
          element={
            <AdminProtectedRoute>
              <ReportsPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="monitoring"
          element={
            <AdminProtectedRoute>
              <MonitoringPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="audit-logs"
          element={
            <AdminProtectedRoute>
              <AuditLogsPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="system"
          element={
            <AdminProtectedRoute>
              <SystemManagementPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="digital-twin"
          element={
            <AdminProtectedRoute>
              <DigitalTwinPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="resilience-autopilot"
          element={
            <AdminProtectedRoute>
              <ResilienceAutopilotPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="trust-ledger"
          element={
            <AdminProtectedRoute>
              <TrustLedgerPage />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="chaos-lab"
          element={
            <AdminProtectedRoute>
              <ChaosLabPage />
            </AdminProtectedRoute>
          }
        />

        <Route path="" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
    </AdminAuthProvider>
  );
}
