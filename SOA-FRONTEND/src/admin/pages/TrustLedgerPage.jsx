import { useCallback, useEffect, useState } from 'react';
import { Blocks, Clock, Database, Hash, Link2, RefreshCw, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { ledgerApi } from '../api/ledgerApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { HealthMetricCard } from '../components/HealthMetricCard';
import { ChainVerificationPanel } from '../components/ChainVerificationPanel';
import { LedgerEventTable } from '../components/LedgerEventTable';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function TrustLedgerPage() {
  useDocumentTitle('Trust Ledger — SHA-256 Audit Chain');
  const [data, setData] = useState(null);
  const [verification, setVerification] = useState(null);
  const [filters, setFilters] = useState({ search: '', eventType: 'ALL', from: '', to: '' });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        size: 15,
      };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.eventType && filters.eventType !== 'ALL') params.eventType = filters.eventType;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;

      const res = await ledgerApi.getEvents(params);
      setData(res);
    } catch (err) {
      setError(extractAdminError(err, 'Failed to fetch Trust Ledger events.'));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await ledgerApi.verifyChain();
      setVerification(res);
      if (res.status === 'VERIFIED') {
        toast.success(`Cryptographic chain VERIFIED (${res.blocksSequenced} blocks · 100%).`);
      } else {
        toast.error(`TAMPER DETECTED in ${(res.tamperedBlocks || []).length} block(s)!`);
      }
      await fetchEvents();
    } catch (err) {
      toast.error(extractAdminError(err, 'Chain verification failed.'));
    } finally {
      setVerifying(false);
    }
  };

  const overview = data?.overview || {};
  const integrity = verification?.chainIntegrityPercent ?? overview.chainIntegrityPercent ?? 100;
  const verStatus = verification?.status || overview.verificationStatus || 'VERIFIED';

  return (
    <AdminLayout
      title="Trust Ledger"
      subtitle="Cryptographically chained SHA-256 tamper-evident audit ledger for governance, resilience, and chaos operations."
      breadcrumbSection="MarketGrid 3.0 Suite"
      actions={
        <button
          type="button"
          onClick={fetchEvents}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] px-3 py-2 text-xs font-semibold text-[var(--acp-text-primary)] hover:border-[#22B8F0]/50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Ledger</span>
        </button>
      }
    >
      {error ? (
        <ErrorState title="Trust Ledger unavailable" message={error} onRetry={fetchEvents} />
      ) : (
        <div className="space-y-6">
          {/* 6 Overview Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
            <HealthMetricCard
              loading={loading && !data}
              label="Chain Integrity"
              value={`${integrity}%`}
              sublabel="Canonical digest validation"
              icon={ShieldCheck}
              tone={integrity === 100 ? 'green' : 'red'}
            />
            <HealthMetricCard
              loading={loading && !data}
              label="Blocks Sequenced"
              value={overview.blocksSequenced ?? 0}
              sublabel="Ordered append-only blocks"
              icon={Blocks}
              tone="cyan"
            />
            <HealthMetricCard
              loading={loading && !data}
              label="Hash Algorithm"
              value="SHA-256"
              sublabel={overview.hashAlgorithm || 'SHA-256 Chained'}
              icon={Hash}
              tone="blue"
            />
            <HealthMetricCard
              loading={loading && !data}
              label="Chain Status"
              value={verStatus}
              sublabel="Backend chain verification"
              icon={Link2}
              tone={verStatus === 'VERIFIED' ? 'green' : 'red'}
            />
            <HealthMetricCard
              loading={loading && !data}
              label="Last Verified"
              value={overview.lastVerifiedAt ? formatDateTime(overview.lastVerifiedAt) : 'Just now'}
              sublabel="Deterministic hash pass"
              icon={Clock}
              tone="cyan"
            />
            <HealthMetricCard
              loading={loading && !data}
              label="Total Events"
              value={overview.totalEvents ?? 0}
              sublabel="Stored in PostgreSQL"
              icon={Database}
              tone="blue"
            />
          </div>

          <ChainVerificationPanel
            verification={verification}
            overview={overview}
            verifying={verifying}
            onVerify={handleVerifyChain}
          />

          <LedgerEventTable
            events={data?.events || []}
            availableEventTypes={data?.availableEventTypes || []}
            filters={filters}
            onChangeFilters={(next) => {
              setPage(0);
              setFilters(next);
            }}
            page={page}
            pageSize={data?.size ?? 15}
            totalFiltered={data?.totalFiltered ?? 0}
            onPageChange={setPage}
            loading={loading}
          />
        </div>
      )}
    </AdminLayout>
  );
}
