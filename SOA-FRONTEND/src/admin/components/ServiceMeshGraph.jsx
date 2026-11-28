import { ArrowDown, ArrowRightLeft, Database, GitBranch, Globe } from 'lucide-react';
import { ServiceNode } from './ServiceNode';

export function ServiceMeshGraph({
  services = [],
  databases = [],
  edges = [],
  selectedNodeId,
  onSelectNode,
}) {
  const byName = Object.fromEntries(services.map((s) => [s.serviceName, s]));
  const gateway = byName['marketgrid-gateway'];
  const eureka = byName['marketgrid-eureka'];

  const domainServices = [
    byName['marketgrid-user'],
    byName['marketgrid-vendor'],
    byName['marketgrid-product'],
    byName['marketgrid-order'],
    byName['marketgrid-admin'],
  ].filter(Boolean);

  const cbEdge = edges.find(
    (e) => e.from === 'marketgrid-order' && e.to === 'marketgrid-product'
  );

  return (
    <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] admin-grid-canvas p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-[#22B8F0] shadow-[0_0_8px_#22B8F0]" />
          <h2 className="text-xs font-extrabold uppercase tracking-widest text-[var(--acp-text-primary)]">
            Interactive Service Mesh Topology
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[var(--acp-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#2DD4A7]" /> Healthy
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Degraded / Chaos Sim
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#EF4444]" /> Unavailable
          </span>
        </div>
      </div>

      {/* Tier 1: Client Edge -> API Gateway & Eureka Service Discovery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-3 rounded-xl border border-dashed border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-3.5 text-center">
          <Globe className="h-5 w-5 text-[var(--acp-cyan)] mx-auto mb-1.5" aria-hidden="true" />
          <p className="text-xs font-bold text-[var(--acp-text-primary)]">Client Edge Ingress</p>
          <p className="text-[10px] font-mono text-[var(--acp-text-secondary)] mt-0.5">
            Buyer · Vendor · Admin SPA (:5173)
          </p>
        </div>

        <div className="hidden lg:flex lg:col-span-1 justify-center">
          <svg className="w-12 h-4" viewBox="0 0 48 16" aria-hidden="true">
            <line
              x1="0"
              y1="8"
              x2="44"
              y2="8"
              stroke="#22B8F0"
              strokeWidth="2"
              className="mesh-edge-animated"
            />
            <polygon points="40,3 48,8 40,13" fill="#22B8F0" />
          </svg>
        </div>

        <div className="lg:col-span-4">
          {gateway && (
            <ServiceNode
              node={gateway}
              selected={selectedNodeId === gateway.serviceName}
              onSelect={onSelectNode}
            />
          )}
        </div>

        <div className="hidden lg:flex lg:col-span-1 justify-center">
          <svg className="w-12 h-4" viewBox="0 0 48 16" aria-hidden="true">
            <line
              x1="2"
              y1="8"
              x2="46"
              y2="8"
              stroke={eureka?.status === 'UP' ? '#2DD4A7' : '#EF4444'}
              strokeWidth="2"
              className="mesh-edge-animated"
            />
          </svg>
        </div>

        <div className="lg:col-span-3">
          {eureka && (
            <ServiceNode
              node={eureka}
              selected={selectedNodeId === eureka.serviceName}
              onSelect={onSelectNode}
            />
          )}
        </div>
      </div>

      {/* Animated Mesh Bus Connector */}
      <div className="flex flex-col items-center">
        <div className="flex items-center gap-2 rounded-full border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-3 py-1 text-[10px] font-mono text-[var(--acp-cyan)]">
          <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
          <span>lb:// Spring Cloud Gateway Reactive Routing &amp; JWT Auth</span>
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <div className="w-full h-5 hidden md:block">
          <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 1000 20" aria-hidden="true">
            <line x1="500" y1="0" x2="500" y2="10" stroke="#22B8F0" strokeWidth="2" />
            <line
              x1="100"
              y1="10"
              x2="900"
              y2="10"
              stroke="#22B8F0"
              strokeWidth="1.5"
              className="mesh-edge-animated"
            />
            {[100, 300, 500, 700, 900].map((x) => (
              <line key={x} x1={x} y1="10" x2={x} y2="20" stroke="#22B8F0" strokeWidth="1.5" />
            ))}
          </svg>
        </div>
      </div>

      {/* Tier 2: Domain Microservices */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {domainServices.map((node) => (
          <ServiceNode
            key={node.serviceName}
            node={node}
            selected={selectedNodeId === node.serviceName}
            onSelect={onSelectNode}
          />
        ))}
      </div>

      {/* Inter-service Resilience4j Link Banner */}
      {cbEdge && (
        <div className="flex items-center justify-center max-w-full">
          <div
            className={`inline-flex flex-wrap items-center justify-center gap-2 max-w-full rounded-xl border px-3 py-1.5 text-[11px] font-mono text-center break-words ${
              cbEdge.state === 'SIMULATED_STRESS'
                ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[var(--acp-amber)]'
                : cbEdge.state === 'HEALTHY'
                  ? 'border-[#2DD4A7]/30 bg-[#2DD4A7]/10 text-[var(--acp-green)]'
                  : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[var(--acp-red)]'
            }`}
          >
            <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="break-all sm:break-normal">
              marketgrid-order (:8084) → marketgrid-product (:8083) · Resilience4j [productService] · {cbEdge.state}
            </span>
          </div>
        </div>
      )}

      {/* Tier 3: PostgreSQL Database-per-Service Nodes */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--acp-text-secondary)] mb-2.5">
          Database-per-Service Layer (PostgreSQL 17 · Port 5432)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {databases.map((db) => {
            const isSelected = selectedNodeId === db.id;
            const isUp = db.status === 'UP';
            const isDegraded = db.status === 'DEGRADED';
            return (
              <button
                key={db.id}
                type="button"
                onClick={() =>
                  onSelectNode({
                    ...db,
                    serviceName: db.id,
                    displayName: db.dbName,
                    nodeType: 'POSTGRESQL_DB',
                    telemetrySource: db.probeType,
                  })
                }
                aria-pressed={isSelected}
                className={`w-full text-left rounded-xl border bg-[var(--acp-bg-card)] p-3 transition-all ${
                  isSelected
                    ? 'ring-2 ring-[#22B8F0] border-[#22B8F0]'
                    : 'border-[var(--acp-border)] hover:border-[#3B82F6]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Database className="h-4 w-4 text-[var(--acp-blue)] shrink-0" aria-hidden="true" />
                    <span className="text-xs font-bold font-mono text-[var(--acp-text-primary)] truncate">
                      {db.dbName}
                    </span>
                  </div>
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      isUp ? 'bg-[#2DD4A7]' : isDegraded ? 'bg-[#F59E0B]' : 'bg-[#EF4444]'
                    }`}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-[var(--acp-text-secondary)]">
                  <span>{db.probeType === 'DIRECT_JDBC' ? 'DIRECT JDBC' : 'INFERRED'}</span>
                  <span className={isUp ? 'text-[var(--acp-green)]' : 'text-[var(--acp-amber)]'}>
                    {db.latencyMs != null ? `${db.latencyMs}ms` : db.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
