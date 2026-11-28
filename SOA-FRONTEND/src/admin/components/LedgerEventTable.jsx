import { useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { AdminTable } from './common/AdminTable';
import { AdminPagination } from './common/AdminPagination';
import { AdminModal } from './common/AdminModal';
import { formatDateTime } from '../utils/adminFormatters';

export function LedgerEventTable({
  events = [],
  availableEventTypes = [],
  filters,
  onChangeFilters,
  page,
  pageSize = 15,
  totalFiltered,
  onPageChange,
  loading = false,
}) {
  const [selectedEvent, setSelectedEvent] = useState(null);

  const columns = [
    {
      key: 'sequenceNumber',
      label: 'Seq',
      headerClass: '!px-3.5',
      cellClass: '!px-3.5',
      render: (r) => <span className="font-mono text-xs font-bold text-[var(--acp-cyan)]">#{r.sequenceNumber}</span>,
    },
    {
      key: 'eventId',
      label: 'Event ID',
      headerClass: '!px-3.5',
      cellClass: '!px-3.5',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-text-primary)] whitespace-nowrap">{r.eventId}</span>,
    },
    {
      key: 'timestampIso',
      label: 'Timestamp (UTC)',
      headerClass: '!px-3.5',
      cellClass: '!px-3.5',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-text-secondary)] whitespace-nowrap">{formatDateTime(r.timestampIso)}</span>,
    },
    {
      key: 'eventType',
      label: 'Event Type',
      headerClass: '!px-3.5',
      cellClass: '!px-3.5',
      render: (r) => (
        <span className="rounded-md border border-[#3B82F6]/35 bg-[#3B82F6]/10 px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--acp-cyan)] whitespace-nowrap">
          {r.eventType}
        </span>
      ),
    },
    {
      key: 'actor',
      label: 'Actor / Target',
      headerClass: '!px-3.5',
      cellClass: '!px-3.5',
      render: (r) => (
        <div className="min-w-0">
          <p className="text-xs text-[var(--acp-text-primary)] truncate max-w-[160px]">{r.actor}</p>
          <p className="font-mono text-[10px] text-[var(--acp-green)] truncate max-w-[160px]">
            {r.targetSystem} · {r.correlationId}
          </p>
        </div>
      ),
    },
    {
      key: 'currentHash',
      label: 'SHA-256 Hash',
      headerClass: '!px-3.5',
      cellClass: '!px-3.5',
      render: (r) => (
        <span className="font-mono text-xs text-[var(--acp-text-secondary)]" title={r.currentHash}>
          {r.currentHash ? `${r.currentHash.slice(0, 12)}…` : '—'}
        </span>
      ),
    },
    {
      key: 'inspect',
      label: 'Inspect',
      headerClass: '!px-3.5',
      cellClass: '!px-3.5',
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelectedEvent(r)}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--acp-cyan)] hover:border-[#22B8F0]/50 whitespace-nowrap"
        >
          <Eye className="h-3 w-3" /> Details
        </button>
      ),
    },
  ];

  return (
    <>
      <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] overflow-hidden">
        {/* Search & Filter Controls */}
        <div className="p-4 border-b border-[var(--acp-border)] grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-[var(--acp-text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
              placeholder="Search Event ID, actor, target, correlation, hash..."
              aria-label="Search trust ledger events"
              className="w-full h-9 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] pl-9 pr-3 text-xs text-[var(--acp-text-primary)]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by event type"
              value={filters.eventType}
              onChange={(e) => onChangeFilters({ ...filters, eventType: e.target.value })}
              className="w-full h-9 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-2.5 text-xs text-[var(--acp-text-primary)]"
            >
              <option value="ALL">All Event Types</option>
              {availableEventTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="Filter from date"
              value={filters.from}
              onChange={(e) => onChangeFilters({ ...filters, from: e.target.value })}
              className="w-full h-9 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-2.5 text-xs text-[var(--acp-text-primary)]"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="Filter to date"
              value={filters.to}
              onChange={(e) => onChangeFilters({ ...filters, to: e.target.value })}
              className="w-full h-9 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-2.5 text-xs text-[var(--acp-text-primary)]"
            />
          </div>
        </div>

        <AdminTable
          columns={columns}
          rows={events}
          rowKey={(r) => r.eventId}
          loading={loading}
          emptyMessage="No Trust Ledger blocks match the current filters."
        />

        <AdminPagination
          page={page + 1}
          pageSize={pageSize}
          totalItems={totalFiltered}
          onPageChange={(nextOneBased) => onPageChange(nextOneBased - 1)}
        />
      </div>

      <AdminModal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={`Block #${selectedEvent?.sequenceNumber} — ${selectedEvent?.eventId}`}
        subtitle={`Cryptographically chained ${selectedEvent?.eventType}`}
        maxWidth="max-w-2xl"
      >
        {selectedEvent && (
          <div className="space-y-3 text-xs">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5">
                <dt className="text-[var(--acp-text-secondary)]">Timestamp (Canonical UTC)</dt>
                <dd className="font-mono font-bold text-[var(--acp-text-primary)] mt-0.5">{selectedEvent.timestampIso}</dd>
              </div>
              <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5">
                <dt className="text-[var(--acp-text-secondary)]">Correlation ID</dt>
                <dd className="font-mono font-bold text-[var(--acp-cyan)] mt-0.5">{selectedEvent.correlationId}</dd>
              </div>
              <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5">
                <dt className="text-[var(--acp-text-secondary)]">Actor</dt>
                <dd className="font-bold text-[var(--acp-text-primary)] mt-0.5">{selectedEvent.actor}</dd>
              </div>
              <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5">
                <dt className="text-[var(--acp-text-secondary)]">Target System</dt>
                <dd className="font-mono font-bold text-[var(--acp-green)] mt-0.5">{selectedEvent.targetSystem}</dd>
              </div>
            </dl>

            <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-3">
              <p className="text-[var(--acp-text-secondary)] font-semibold mb-1">Event Details</p>
              <p className="text-[var(--acp-text-primary)] break-words">{selectedEvent.eventDetails}</p>
            </div>

            <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-3 font-mono text-[11px] space-y-1.5 break-all">
              <p>
                <span className="text-[var(--acp-text-secondary)]">Previous Hash: </span>
                <span className="text-[var(--acp-text-primary)]">{selectedEvent.previousHash}</span>
              </p>
              <p>
                <span className="text-[var(--acp-text-secondary)]">Current SHA-256: </span>
                <span className="text-[var(--acp-cyan)]">{selectedEvent.currentHash}</span>
              </p>
            </div>
          </div>
        )}
      </AdminModal>
    </>
  );
}
