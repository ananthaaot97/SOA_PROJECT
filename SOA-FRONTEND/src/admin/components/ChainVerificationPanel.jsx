import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '../utils/adminFormatters';

export function ChainVerificationPanel({
  verification,
  overview,
  verifying = false,
  onVerify,
}) {
  const status = verification?.status || overview?.verificationStatus || 'VERIFIED';
  const isVerified = status === 'VERIFIED';
  const tampered = verification?.tamperedBlocks || [];

  return (
    <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              isVerified
                ? 'border-[#2DD4A7]/40 bg-[#2DD4A7]/10 text-[var(--acp-green)]'
                : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[var(--acp-red)]'
            }`}
          >
            {isVerified ? <ShieldCheck className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-[var(--acp-text-primary)]">
                Cryptographic Integrity Engine
              </h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-mono font-extrabold ${
                  isVerified
                    ? 'border-[#2DD4A7]/40 bg-[#2DD4A7]/10 text-[var(--acp-green)]'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[var(--acp-red)]'
                }`}
              >
                {isVerified ? 'VERIFIED' : 'TAMPER DETECTED'}
              </span>
            </div>
            <p className="text-xs text-[var(--acp-text-secondary)] mt-0.5">
              Tamper-evident PostgreSQL event ledger using deterministic canonical SHA-256 hash chaining (not an external blockchain; historical edits/deletes disabled via Admin APIs).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onVerify}
          disabled={verifying}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:opacity-95 disabled:opacity-60"
        >
          <Lock className="h-3.5 w-3.5" />
          {verifying ? 'Verifying Chain...' : 'VERIFY CRYPTOGRAPHIC CHAIN'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] font-mono">
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-3 truncate">
          <span className="text-[var(--acp-text-secondary)]">Genesis Root: </span>
          <span className="text-[var(--acp-text-primary)]">{overview?.genesisHash || '0'.repeat(64)}</span>
        </div>
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-3 truncate">
          <span className="text-[var(--acp-text-secondary)]">Latest Tip Hash: </span>
          <span className="text-[var(--acp-cyan)]">{verification?.latestHash || overview?.latestHash || '—'}</span>
        </div>
      </div>

      {verification?.lastVerifiedAt && (
        <p className="text-[11px] font-mono text-[var(--acp-green)] flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Last cryptographic verification: {formatDateTime(verification.lastVerifiedAt)}
        </p>
      )}

      {tampered.length > 0 && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 space-y-2 text-xs">
          <p className="font-bold text-[var(--acp-red)]">
            Detected {tampered.length} corrupted/tampered ledger block(s):
          </p>
          {tampered.map((blk, i) => (
            <div key={i} className="font-mono text-[11px] text-[var(--acp-text-primary)]">
              Seq #{blk.sequenceNumber} ({blk.eventId}): {blk.reason}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
