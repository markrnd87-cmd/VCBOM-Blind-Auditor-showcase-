import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  ComputeRegistryLockfile,
  HostEffectEvent,
  ProvenanceVerdict,
  sha256Hex,
} from '../lib/vcbomEngine';

interface ComputeRegistryViewProps {
  registryLockfile: ComputeRegistryLockfile;
  auditEvents: HostEffectEvent[];
  onApprovePinUpdate: (params: {
    componentId: string;
    newArtifactUor: string;
    newConfigUor: string;
    approver: string;
  }) => void;
}

export const ComputeRegistryView: React.FC<ComputeRegistryViewProps> = ({
  registryLockfile,
  auditEvents,
  onApprovePinUpdate,
}) => {
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | ProvenanceVerdict>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredSegment, setHoveredSegment] = useState<ProvenanceVerdict | null>(null);

  const componentIds = Object.keys(registryLockfile.pins);
  const [selectedComponentId, setSelectedComponentId] = useState<string>(componentIds[0] ?? '');
  const [approverInput, setApproverInput] = useState('actuarial-board@meridian-insure.example');
  const [releaseLabel, setReleaseLabel] = useState('2026-Q4 audited weights & excess schedule');
  const [pinTargetType, setPinTargetType] = useState<'artifact' | 'config'>('artifact');
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  const sliCounts = useMemo(() => {
    const counts = { VERIFIED: 0, BLOCKED_DRIFT: 0, BLOCKED_TAMPER: 0 };
    for (const ev of auditEvents) {
      counts[ev.verdict] += 1;
    }
    return counts;
  }, [auditEvents]);

  const totalEvents = auditEvents.length;
  const p95LatencyUs = useMemo(() => {
    if (auditEvents.length === 0) return 0;
    const sorted = [...auditEvents].map((e) => e.latencyUs).sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    return sorted[idx];
  }, [auditEvents]);

  const filteredEvents = useMemo(() => {
    return auditEvents.filter((ev) => {
      if (verdictFilter !== 'ALL' && ev.verdict !== verdictFilter) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        ev.transactionId.toLowerCase().includes(q) ||
        ev.componentId.toLowerCase().includes(q) ||
        ev.reasonCode.toLowerCase().includes(q) ||
        ev.uorRef.toLowerCase().includes(q) ||
        ev.constructor.toLowerCase().includes(q)
      );
    });
  }, [auditEvents, verdictFilter, searchTerm]);

  const handleApproveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!approverInput.trim() || !approverInput.includes('@')) {
      setPinError('Mandatory approver email identity required (NR-11).');
      setPinMessage(null);
      return;
    }
    if (!releaseLabel.trim()) {
      setPinError('Provide a release or actuarial filing identifier.');
      setPinMessage(null);
      return;
    }
    const current = registryLockfile.pins[selectedComponentId];
    if (!current) return;

    setPinError(null);
    const derivedDigest = `sha256:${sha256Hex(`${selectedComponentId}:${releaseLabel}:${Date.now()}`)}`;

    onApprovePinUpdate({
      componentId: selectedComponentId,
      newArtifactUor: pinTargetType === 'artifact' ? derivedDigest : current.approvedArtifactUor,
      newConfigUor: pinTargetType === 'config' ? derivedDigest : current.approvedConfigUor,
      approver: approverInput.trim(),
    });
    setPinMessage(
      `Updated ${pinTargetType} UOR pin for ${selectedComponentId} (approved by ${approverInput.trim()}).`
    );
  };

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const segments: Array<{
    key: ProvenanceVerdict;
    label: string;
    count: number;
    stroke: string;
  }> = [
    { key: 'VERIFIED', label: 'Verified', count: sliCounts.VERIFIED, stroke: '#15803d' },
    { key: 'BLOCKED_DRIFT', label: 'Blocked Drift', count: sliCounts.BLOCKED_DRIFT, stroke: '#b45309' },
    { key: 'BLOCKED_TAMPER', label: 'Blocked Tamper', count: sliCounts.BLOCKED_TAMPER, stroke: '#b91c1c' },
  ];

  let cumulativeFraction = 0;

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 mb-1.5">
          <span>Approved Compute Registry (.vcbom-pins.json)</span>
          <span aria-hidden="true">·</span>
          <span>Actuarial &amp; Model Governance</span>
          <span aria-hidden="true">·</span>
          <span>Redacted := Withheld (OB-01)</span>
        </div>
        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
          Compute Registry &amp; Blind Provenance Telemetry
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Every actuarial rulebook, ML estimator, weather oracle, and settlement kernel participating
          in an insurance transaction must match a signed 71-byte UOR Hash in the carrier&apos;s
          registry lockfile.
        </p>
      </div>

      {/* Top Row: SLI Distribution + Pin Approval Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Verdict Distribution Chart */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Provenance Verdict Distribution (OB-08)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Breakdown across verified derivations, unpinned compute drift, and Stage-0 refusals
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">p95 Gate Latency</div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {p95LatencyUs} µs
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-8">
            <div className="relative w-40 h-40 shrink-0">
              <svg
                viewBox="0 0 160 160"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label="Provenance verdict distribution chart"
              >
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="18"
                />
                {totalEvents > 0 &&
                  segments.map((seg) => {
                    const fraction = seg.count / totalEvents;
                    const dashArray = `${fraction * circumference} ${circumference}`;
                    const dashOffset = -cumulativeFraction * circumference;
                    cumulativeFraction += fraction;
                    if (seg.count === 0) return null;
                    return (
                      <circle
                        key={seg.key}
                        cx="80"
                        cy="80"
                        r={radius}
                        fill="none"
                        stroke={seg.stroke}
                        strokeWidth={hoveredSegment === seg.key ? '22' : '18'}
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setHoveredSegment(seg.key)}
                        onMouseLeave={() => setHoveredSegment(null)}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {hoveredSegment ? sliCounts[hoveredSegment] : totalEvents}
                </span>
                <span className="text-xs text-slate-500">
                  {hoveredSegment ? hoveredSegment.replace('BLOCKED_', '') : 'Audit Events'}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              {segments.map((seg) => {
                const pct = totalEvents > 0 ? Math.round((seg.count / totalEvents) * 100) : 0;
                return (
                  <div
                    key={seg.key}
                    onMouseEnter={() => setHoveredSegment(seg.key)}
                    onMouseLeave={() => setHoveredSegment(null)}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 hover:border-slate-200 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      {seg.key === 'VERIFIED' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      )}
                      {seg.key === 'BLOCKED_DRIFT' && (
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      )}
                      {seg.key === 'BLOCKED_TAMPER' && (
                        <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
                      )}
                      <span className="text-xs font-medium text-slate-700">{seg.label}</span>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-900">
                      <span className="font-semibold">{seg.count}</span>{' '}
                      <span className="text-slate-500">({pct}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pin Rotation / Governance Approval */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Approve Compute Artifact or Config Pin (NR-11)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every compute update requires explicit actuarial or model-risk sign-off
              </p>
            </div>
            <KeyRound className="w-5 h-5 text-slate-400" />
          </div>

          <form onSubmit={handleApproveSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="registry-component-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Target Compute Component
                </label>
                <select
                  id="registry-component-select"
                  value={selectedComponentId}
                  onChange={(e) => setSelectedComponentId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {componentIds.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="registry-pin-type"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Pin Layer
                </label>
                <select
                  id="registry-pin-type"
                  value={pinTargetType}
                  onChange={(e) => setPinTargetType(e.target.value as 'artifact' | 'config')}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="artifact">Artifact UOR</option>
                  <option value="config">Policy Config UOR</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="registry-approver"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Approver Identity
                </label>
                <input
                  id="registry-approver"
                  type="email"
                  value={approverInput}
                  onChange={(e) => setApproverInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="registry-release-note"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Release / Filing Reference
                </label>
                <input
                  id="registry-release-note"
                  type="text"
                  value={releaseLabel}
                  onChange={(e) => setReleaseLabel(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            {pinError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {pinError}
              </div>
            )}
            {pinMessage && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {pinMessage}
              </div>
            )}

            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Sign &amp; Rotate Registry Pin
            </button>
          </form>
        </section>
      </div>

      {/* Registry Lockfile Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Active .vcbom-pins.json Approved Compute Registry
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {componentIds.length} compute components pinned
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Component &amp; Supplier</th>
                <th className="py-3 px-4">Runtime Profile</th>
                <th className="py-3 px-4">Approved Artifact UOR</th>
                <th className="py-3 px-4">Approved Config UOR</th>
                <th className="py-3 px-6 text-right">Approver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {Object.values(registryLockfile.pins).map((pin) => (
                <tr key={pin.componentId} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-6">
                    <div className="font-semibold text-slate-900">{pin.componentName}</div>
                    <div className="text-slate-500 font-mono text-[11px] mt-0.5">
                      {pin.componentId} · {pin.supplier}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                    {pin.runtimeProfile}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-800 tabular-nums max-w-[180px] truncate">
                    {pin.approvedArtifactUor}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-700 tabular-nums max-w-[180px] truncate">
                    {pin.approvedConfigUor}
                  </td>
                  <td className="py-3.5 px-6 text-right text-slate-600 whitespace-nowrap">
                    {pin.approver}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Blind Provenance Audit Telemetry Stream */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Blind Provenance Audit Stream (EF-01..EF-07)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Zero policyholder names, claim narratives, or medical codes enter provenance logs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Filter provenance audit events"
                placeholder="Search TXN, component, UOR..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', 'VERIFIED', 'BLOCKED_DRIFT', 'BLOCKED_TAMPER'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setVerdictFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    verdictFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab.replace('BLOCKED_', '')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredEvents.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                No provenance audit events match your filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setVerdictFilter('ALL');
                  setSearchTerm('');
                }}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Transaction</th>
                  <th className="py-3 px-4">Constructor</th>
                  <th className="py-3 px-4">Verdict</th>
                  <th className="py-3 px-4">Reason Code</th>
                  <th className="py-3 px-4">Payload Redaction</th>
                  <th className="py-3 px-4">UOR Commitment</th>
                  <th className="py-3 px-6 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {ev.transactionId}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {ev.constructor}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          ev.verdict === 'VERIFIED'
                            ? 'text-emerald-700'
                            : ev.verdict === 'BLOCKED_DRIFT'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {ev.verdict}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{ev.reasonCode}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                        <Lock className="w-3 h-3 text-slate-400" />
                        {ev.payloadRedaction}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 tabular-nums max-w-[180px] truncate">
                      {ev.uorRef}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {ev.latencyUs} µs
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
