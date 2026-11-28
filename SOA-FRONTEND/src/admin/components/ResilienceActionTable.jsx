import { AdminTable } from './common/AdminTable';
import { formatDateTime } from '../utils/adminFormatters';

export function ResilienceActionTable({ actions = [], loading = false }) {
  const columns = [
    {
      key: 'actionId',
      label: 'Action ID',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs text-[var(--acp-cyan)]">{r.actionId}</span>
          {r.simulated && (
            <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-1 py-0.2 text-[9px] font-mono font-bold text-[var(--acp-amber)]">
              SIM
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actionProtocol',
      label: 'Action Protocol',
      render: (r) => <span className="font-mono text-xs font-bold text-[var(--acp-text-primary)]">{r.actionProtocol}</span>,
    },
    {
      key: 'targetService',
      label: 'Target Service',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-text-primary)]">{r.targetService}</span>,
    },
    {
      key: 'executionMode',
      label: 'Mode',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-text-secondary)]">{r.executionMode}</span>,
    },
    {
      key: 'executor',
      label: 'Executor',
      render: (r) => <span className="text-xs text-[var(--acp-text-secondary)]">{r.executor}</span>,
    },
    {
      key: 'success',
      label: 'Status',
      render: (r) => (
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-mono font-bold ${
            r.success
              ? 'border-[#2DD4A7]/35 bg-[#2DD4A7]/10 text-[var(--acp-green)]'
              : 'border-[#EF4444]/35 bg-[#EF4444]/10 text-[var(--acp-red)]'
          }`}
        >
          {r.success ? 'SUCCESS' : 'FAILED'}
        </span>
      ),
    },
    {
      key: 'durationMs',
      label: 'Duration',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-text-secondary)]">{r.durationMs} ms</span>,
    },
    {
      key: 'timestamp',
      label: 'Timestamp',
      render: (r) => <span className="text-xs text-[var(--acp-text-secondary)]">{formatDateTime(r.timestamp)}</span>,
    },
    {
      key: 'result',
      label: 'Result',
      render: (r) => (
        <span className="text-xs text-[var(--acp-text-primary)] max-w-xs block truncate" title={r.result}>
          {r.result}
        </span>
      ),
    },
  ];

  return (
    <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--acp-border)] flex items-center justify-between">
        <div>
          <h2 className="text-sm font-extrabold text-[var(--acp-text-primary)]">Automated Recovery Audit</h2>
          <p className="text-xs text-[var(--acp-text-secondary)]">
            Persistent log of every mode switch, fallback toggle, breaker reset, and ingress action
          </p>
        </div>
        <span className="text-xs font-mono text-[var(--acp-text-secondary)]">{actions.length} record(s)</span>
      </div>
      <AdminTable
        columns={columns}
        rows={actions}
        rowKey={(r) => r.actionId}
        loading={loading}
        emptyMessage="No resilience actions executed yet."
      />
    </div>
  );
}
