import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { SignupPage } from '../pages/SignupPage';
import { ProductsPage } from '../pages/ProductsPage';
import { ProductDetailsPage } from '../pages/ProductDetailsPage';
import { CartPage } from '../pages/CartPage';
import { UserDashboard } from '../pages/user/UserDashboard';
import { UserProfilePage } from '../pages/user/UserProfilePage';
import { OrdersPage } from '../pages/user/OrdersPage';
import { OrderDetailsPage } from '../pages/user/OrderDetailsPage';
import { VendorDashboard } from '../pages/vendor/VendorDashboard';
import { VendorProfilePage } from '../pages/vendor/VendorProfilePage';
import { VendorOnboardingPage } from '../pages/vendor/VendorOnboardingPage';
import { VendorProductsPage } from '../pages/vendor/VendorProductsPage';
import { AddProductPage } from '../pages/vendor/AddProductPage';
import { EditProductPage } from '../pages/vendor/EditProductPage';
import { AdminRouter } from '../admin/routes/AdminRouter';
import { NotFoundPage } from '../pages/NotFoundPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<ProductDetailsPage />} />
        <Route path="/cart" element={<CartPage />} />

        {/* Buyer (USER) Protected Routes */}
        <Route
          path="/user/dashboard"
          element={
            <ProtectedRoute allowedRoles={['USER']}>
              <UserDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/orders"
          element={
            <ProtectedRoute allowedRoles={['USER']}>
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/orders/:id"
          element={
            <ProtectedRoute allowedRoles={['USER']}>
              <OrderDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/profile"
          element={
            <ProtectedRoute allowedRoles={['USER']}>
              <UserProfilePage />
            </ProtectedRoute>
          }
        />

        {/* Vendor (VENDOR) Protected Routes */}
        <Route
          path="/vendor/onboarding"
          element={
            <ProtectedRoute allowedRoles={['VENDOR']}>
              <VendorOnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/dashboard"
          element={
            <ProtectedRoute allowedRoles={['VENDOR']}>
              <VendorDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/products"
          element={
            <ProtectedRoute allowedRoles={['VENDOR']}>
              <VendorProductsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/products/new"
          element={
            <ProtectedRoute allowedRoles={['VENDOR']}>
              <AddProductPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/products/:id/edit"
          element={
            <ProtectedRoute allowedRoles={['VENDOR']}>
              <EditProductPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/profile"
          element={
            <ProtectedRoute allowedRoles={['VENDOR']}>
              <VendorProfilePage />
            </ProtectedRoute>
          }
        />

        {/* Dedicated Admin Portal Module */}
        <Route path="/admin/*" element={<AdminRouter />} />

        {/* Legacy / convenience redirects */}
        <Route path="/orders" element={<Navigate to="/user/orders" replace />} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
