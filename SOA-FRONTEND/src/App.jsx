import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import { useTheme } from './hooks/useTheme';
import { AppRouter } from './routes/AppRouter';

function AppToaster() {
  const { isDark } = useTheme();

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 3800,
        style: isDark
          ? {
              background: '#21262D',
              color: '#E6EDF3',
              border: '1px solid #30363D',
              borderRadius: '12px',
              fontSize: '13px',
              fontWeight: 500,
            }
          : {
              background: '#0F172A',
              color: '#F8FAFC',
              borderRadius: '12px',
              fontSize: '13px',
              fontWeight: 500,
            },
        success: {
          iconTheme: {
            primary: isDark ? '#3FB950' : '#10B981',
            secondary: isDark ? '#0D1117' : '#FFFFFF',
          },
        },
        error: {
          iconTheme: {
            primary: isDark ? '#F85149' : '#EF4444',
            secondary: isDark ? '#0D1117' : '#FFFFFF',
          },
        },
      }}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <AppRouter />
          <AppToaster />
        </CartProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
