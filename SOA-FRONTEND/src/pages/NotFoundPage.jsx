import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');
  return (
    <MainLayout>
      <div className="mx-auto max-w-xl px-4 py-20">
        <Card padding="p-8" className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-electric-50 text-electric-600 mb-4">
            <Compass className="h-6 w-6" />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-electric-600">404</p>
          <h1 className="mt-1 text-2xl font-extrabold text-navy-900">Page not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            The MarketGrid page you requested does not exist or may have moved.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/">
              <Button variant="primary">
                <ArrowLeft className="h-4 w-4" />
                Back Home
              </Button>
            </Link>
            <Link to="/products">
              <Button variant="outline">Browse Marketplace</Button>
            </Link>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
