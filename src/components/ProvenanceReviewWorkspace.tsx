import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  Download,
  GitBranch,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  BOM_LAYER_LABELS,
  ComputeRegistryLockfile,
  InsuranceTransactionInput,
  ProvenanceVerdict,
  VcbomComponentNode,
  VcbomDerivationBundle,
  deriveTransactionProvenance,
  sha256Hex,
  verifyTransactionProvenanceOffline,
} from '../lib/vcbomEngine';

interface ProvenanceReviewWorkspaceProps {
  transactions: InsuranceTransactionInput[];
  registryLockfile: ComputeRegistryLockfile;
  onUpdateTransaction: (tx: InsuranceTransactionInput) => void;
  onResetWorkspace: () => void;
  onNavigateToRegistry: () => void;
}

export const ProvenanceReviewWorkspace: React.FC<ProvenanceReviewWorkspaceProps> = ({
  transactions,
  registryLockfile,
  onUpdateTransaction,
  onResetWorkspace,
  onNavigateToRegistry,
}) => {
  const [selectedTxId, setSelectedTxId] = useState<string>(
    transactions[0]?.transactionId ?? ''
  );
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | ProvenanceVerdict>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');

  // Offline 5-step reviewer drills
  const [permuteBomDrill, setPermuteBomDrill] = useState(false);
  const [tamperMerkleDrill, setTamperMerkleDrill] = useState(false);
  const [tamperStatementDrill, setTamperStatementDrill] = useState(false);

  // Derive provenance deterministically for every transaction in the queue
  const derivedQueue = useMemo(() => {
    return transactions.map((tx) => ({
      transaction: tx,
      bundle: deriveTransactionProvenance({
        transaction: tx,
        registryLockfile,
      }),
    }));
  }, [transactions, registryLockfile]);

  const queueStats = useMemo(() => {
    let verified = 0;
    let flagged = 0;
    for (const item of derivedQueue) {
      if (item.bundle.verdict === 'VERIFIED') verified += 1;
      else flagged += 1;
    }
    return { total: derivedQueue.length, verified, flagged };
  }, [derivedQueue]);

  const filteredQueue = useMemo(() => {
    return derivedQueue.filter(({ transaction, bundle }) => {
      if (verdictFilter !== 'ALL' && bundle.verdict !== verdictFilter) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        transaction.transactionId.toLowerCase().includes(q) ||
        transaction.lineOfBusiness.toLowerCase().includes(q) ||
        transaction.policyReference.toLowerCase().includes(q) ||
        transaction.transactionType.toLowerCase().includes(q) ||
        (bundle.derivedRootUor ?? '').toLowerCase().includes(q) ||
        transaction.claimedRootUor.toLowerCase().includes(q)
      );
    });
  }, [derivedQueue, verdictFilter, searchTerm]);

  const activeEntry = useMemo(() => {
    return (
      derivedQueue.find((d) => d.transaction.transactionId === selectedTxId) ??
      filteredQueue[0] ??
      derivedQueue[0]
    );
  }, [derivedQueue, filteredQueue, selectedTxId]);

  const activeBundle: VcbomDerivationBundle | undefined = activeEntry?.bundle;
  const activeTx: InsuranceTransactionInput | undefined = activeEntry?.transaction;

  const activeNode = useMemo(() => {
    if (!activeBundle) return undefined;
    return (
      activeBundle.nodeProvenance.find((n) => n.nodeId === selectedNodeId) ??
      activeBundle.nodeProvenance.find((n) => n.nodeStatus !== 'VERIFIED') ??
      activeBundle.nodeProvenance[0]
    );
  }, [activeBundle, selectedNodeId]);

  const offlineVerification = useMemo(() => {
    if (!activeBundle) return null;
    return verifyTransactionProvenanceOffline(activeBundle, registryLockfile, {
      permuteBomOrder: permuteBomDrill,
      tamperMerkleRoot: tamperMerkleDrill,
      tamperStatementBytes: tamperStatementDrill,
    });
  }, [
    activeBundle,
    registryLockfile,
    permuteBomDrill,
    tamperMerkleDrill,
    tamperStatementDrill,
  ]);

  const handleSelectTransaction = (txId: string) => {
    setSelectedTxId(txId);
    setSelectedNodeId('');
    setPermuteBomDrill(false);
    setTamperMerkleDrill(false);
    setTamperStatementDrill(false);
  };

  const handleMutateNode = (
    nodeId: string,
    mutationType: 'artifact' | 'config' | 'stage0_bidi'
  ) => {
    if (!activeTx) return;
    const updatedNodes: VcbomComponentNode[] = activeTx.bomNodes.map((n) => {
      if (n.nodeId !== nodeId) return n;
      if (mutationType === 'artifact') {
        return {
          ...n,
          version: `${n.version}-mutated`,
          artifactUor: `sha256:${sha256Hex(`tampered-artifact:${n.nodeId}:${Date.now()}`)}`,
        };
      }
      if (mutationType === 'config') {
        return {
          ...n,
          configUor: `sha256:${sha256Hex(`tampered-config:${n.nodeId}:${Date.now()}`)}`,
        };
      }
      return {
        ...n,
        metadata: {
          ...n.metadata,
          spoofed_override: 'Excess \u202e005$ USD',
        },
      };
    });

    onUpdateTransaction({
      ...activeTx,
      bomNodes: updatedNodes,
    });
    setPermuteBomDrill(false);
    setTamperMerkleDrill(false);
    setTamperStatementDrill(false);
  };

  const handleExportVcbomBundle = () => {
    if (!activeBundle) return;
    const payload = {
      bundle_id: activeBundle.bundleId,
      transaction_id: activeBundle.transaction.transactionId,
      verdict: activeBundle.verdict,
      claimed_root_uor: activeBundle.claimedRootUor,
      derived_root_uor: activeBundle.derivedRootUor,
      vcbom_nodes: activeBundle.nodeProvenance.map((n) => ({
        node_id: n.nodeId,
        component_id: n.componentId,
        version: n.version,
        supplier: n.supplier,
        status: n.nodeStatus,
        derived_node_uor: n.derivedNodeUor,
        artifact_uor: n.artifactUor,
        config_uor: n.configUor,
        parent_ids: n.parentIdsSorted,
      })),
      in_toto_statement: activeBundle.statement,
      dsse_pae_preview: activeBundle.paePreview,
      dsse_signature_hex: activeBundle.dsseSignatureHex,
      c2sp_merkle_root: activeBundle.merkleRootHex,
      holo_header: activeBundle.holoHeaderHex,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBundle.bundleId.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Page Header & Workspace Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 mb-1.5">
            <span>Meridian Insurance Audit Desk</span>
            <span aria-hidden="true">·</span>
            <span>Verified Compute Bill of Materials (VCBOM)</span>
            <span aria-hidden="true">·</span>
            <span>UOR-ADDR Deterministic Provenance</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
            Insurance Transaction Provenance Review
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Derive end-to-end transaction provenance bottom-up from each transaction&apos;s compute
            Bill of Materials using 71-byte UOR Hashes, Stage-0 admission gates, and approved
            registry pins.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onNavigateToRegistry}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Inspect Compute Registry
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Queue
          </button>
        </div>
      </div>

      {/* 4-Column Operational KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Review queue metrics">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Transactions in Queue</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {queueStats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {queueStats.verified} verified provenance
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Flagged for Review</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {queueStats.flagged}
          </p>
          <p className="mt-1 text-xs text-slate-500">Drift, Stage-0, or root mismatch</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pinned Compute Artifacts</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {Object.keys(registryLockfile.pins).length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Locked in .vcbom-pins.json</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">PII Exposed in VCBOM</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            0 Bytes
          </p>
          <p className="mt-1 text-xs text-slate-500">Redacted := Withheld (OB-01)</p>
        </div>
      </section>

      {/* Master-Detail Provenance Review Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Transaction Review Queue */}
        <section
          aria-label="Transaction Review Queue"
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="p-4 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Transaction Review Queue</h2>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {filteredQueue.length} shown
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search transactions"
                placeholder="Search ID, policy, LOB, or UOR..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'VERIFIED', label: 'Verified' },
                  { id: 'BLOCKED_DRIFT', label: 'Drift' },
                  { id: 'BLOCKED_TAMPER', label: 'Tamper' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVerdictFilter(tab.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    verdictFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredQueue.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-xs font-medium text-slate-700">
                  No transactions match the active filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setVerdictFilter('ALL');
                    setSearchTerm('');
                  }}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              filteredQueue.map(({ transaction, bundle }) => {
                const isSelected = transaction.transactionId === activeTx?.transactionId;
                return (
                  <button
                    key={transaction.transactionId}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectTransaction(transaction.transactionId)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                        {transaction.transactionId}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
                          bundle.verdict === 'VERIFIED'
                            ? 'text-emerald-700'
                            : bundle.verdict === 'BLOCKED_DRIFT'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {bundle.verdict === 'VERIFIED' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {bundle.verdict === 'BLOCKED_DRIFT' && (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {bundle.verdict === 'BLOCKED_TAMPER' && (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        )}
                        {bundle.verdict}
                      </span>
                    </div>

                    <div className="mt-1 text-xs font-medium text-slate-800">
                      {transaction.lineOfBusiness} · {transaction.transactionType}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono tabular-nums text-slate-700 font-semibold">
                        ${transaction.amountUsd.toLocaleString()} USD
                      </span>
                      <span className="font-mono text-[11px] truncate max-w-[140px] tabular-nums">
                        {bundle.derivedRootUor ?? transaction.claimedRootUor}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Selected Transaction VCBOM Derivation & Verifier */}
        {activeBundle && activeTx && (
          <div className="lg:col-span-8 space-y-6">
            {/* Root UOR & Verdict Summary Card */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-start gap-3">
                  {activeBundle.verdict === 'VERIFIED' && (
                    <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                  )}
                  {activeBundle.verdict === 'BLOCKED_DRIFT' && (
                    <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  {activeBundle.verdict === 'BLOCKED_TAMPER' && (
                    <ShieldAlert className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
                      <span className="font-mono text-slate-700 font-semibold">
                        {activeTx.transactionId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeTx.policyReference}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeTx.reviewPriority}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        ${activeTx.amountUsd.toLocaleString()} USD
                      </span>
                    </div>
                    <h2
                      data-testid="tx-verdict-heading"
                      className={`text-lg font-bold mt-1 ${
                        activeBundle.verdict === 'VERIFIED'
                          ? 'text-emerald-800'
                          : activeBundle.verdict === 'BLOCKED_DRIFT'
                            ? 'text-amber-800'
                            : 'text-red-800'
                      }`}
                    >
                      {activeBundle.verdict === 'VERIFIED' &&
                        'VERIFIED — Full VCBOM Compute Provenance Confirmed'}
                      {activeBundle.verdict === 'BLOCKED_DRIFT' &&
                        'BLOCKED_DRIFT — Unpinned Model or Policy Config Detected'}
                      {activeBundle.verdict === 'BLOCKED_TAMPER' &&
                        'BLOCKED_TAMPER — Stage-0 Gate or Root UOR Mismatch'}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">{activeTx.reviewerNote}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExportVcbomBundle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export VCBOM JSON
                </button>
              </div>

              {activeBundle.blockedReason && (
                <div
                  role="alert"
                  className={`p-4 rounded-lg border text-xs ${
                    activeBundle.verdict === 'BLOCKED_DRIFT'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <div className="font-semibold">Fail-Closed Review Finding</div>
                  <div className="mt-1 font-mono break-all">{activeBundle.blockedReason}</div>
                </div>
              )}

              {/* Root UOR Hash Comparison */}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
                <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-medium text-slate-600 shrink-0">
                    Ledger Claimed Root UOR
                  </span>
                  <span className="font-mono text-[11px] text-slate-900 break-all tabular-nums">
                    {activeBundle.claimedRootUor}
                  </span>
                </div>
                <div
                  className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    activeBundle.rootHashMatchesClaimed ? 'bg-emerald-50/40' : 'bg-red-50/70'
                  }`}
                >
                  <span className="font-medium text-slate-600 shrink-0">
                    Derived VCBOM Root UOR
                  </span>
                  <span className="font-mono text-[11px] text-slate-900 break-all tabular-nums">
                    {activeBundle.derivedRootUor ??
                      'Refused at Stage-0 before root UOR hash derivation'}
                  </span>
                </div>
                <div className="p-3 flex items-center justify-between gap-2 bg-slate-50">
                  <span className="font-medium text-slate-600">
                    Derivation Latency & Blindness
                  </span>
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] text-slate-700 tabular-nums">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    {activeBundle.derivationDurationUs} µs · Payload: Withheld (OB-01)
                  </span>
                </div>
              </div>
            </section>

            {/* Interactive VCBOM Compute Provenance DAG */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <GitBranch className="w-4 h-4 text-blue-700" />
                    VCBOM Causal DAG & Node UOR Derivation
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select any compute layer below to inspect its UOR inputs, registry pin, or
                    simulate tampering
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {activeBundle.nodeProvenance.length} compute nodes
                </span>
              </div>

              <div className="space-y-2.5">
                {activeBundle.nodeProvenance.map((node, idx) => {
                  const isNodeSelected = activeNode?.nodeId === node.nodeId;
                  const isNodeClean = node.nodeStatus === 'VERIFIED';
                  return (
                    <React.Fragment key={node.nodeId}>
                      <button
                        type="button"
                        aria-pressed={isNodeSelected}
                        onClick={() => setSelectedNodeId(node.nodeId)}
                        className={`w-full text-left p-4 rounded-xl border transition-colors ${
                          isNodeSelected
                            ? 'bg-blue-50/70 border-blue-600'
                            : isNodeClean
                              ? 'bg-white border-slate-200 hover:border-slate-300'
                              : 'bg-red-50/40 border-red-200 hover:border-red-300'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="text-xs font-medium text-slate-500">
                            {BOM_LAYER_LABELS[node.layer]} ·{' '}
                            <span className="font-mono text-slate-700">{node.runtimeEnv}</span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              isNodeClean
                                ? 'text-emerald-700'
                                : node.nodeStatus === 'STAGE0_REFUSED'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {isNodeClean ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : node.nodeStatus === 'STAGE0_REFUSED' ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                            {node.nodeStatus}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                          <div className="text-sm font-semibold text-slate-900">
                            {node.componentName}{' '}
                            <span className="font-mono text-xs font-normal text-slate-500">
                              v{node.version}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">{node.supplier}</div>
                        </div>

                        <div className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-slate-600">
                          <span className="truncate tabular-nums">
                            Node UOR:{' '}
                            {node.derivedNodeUor ?? 'REFUSED_AT_STAGE0'}
                          </span>
                          <span className="shrink-0 text-slate-500">
                            {node.parentIdsSorted.length > 0
                              ? `Parents: ${node.parentIdsSorted.join(', ')}`
                              : 'Root Axiom Layer'}
                          </span>
                        </div>
                      </button>

                      {idx < activeBundle.nodeProvenance.length - 1 && (
                        <div className="flex justify-center text-slate-300" aria-hidden="true">
                          <ArrowDown className="w-4 h-4" />
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Selected BOM Node Cryptographic Inspector & Live Tamper Drills */}
              {activeNode && (
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">
                        Selected Component Inspector: {activeNode.componentName}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">{activeNode.detail}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleMutateNode(activeNode.nodeId, 'artifact')}
                        className="px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap"
                      >
                        Simulate Artifact Swap
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMutateNode(activeNode.nodeId, 'config')}
                        className="px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap"
                      >
                        Simulate Config Drift
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMutateNode(activeNode.nodeId, 'stage0_bidi')}
                        className="px-2.5 py-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap"
                      >
                        Inject Bidi RLO Tamper
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
                    <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="font-medium text-slate-600 shrink-0">Artifact UOR</span>
                      <span className="font-mono text-[11px] text-slate-900 break-all tabular-nums">
                        {activeNode.artifactUor}{' '}
                        <span
                          className={
                            activeNode.artifactPinMatch ? 'text-emerald-700' : 'text-red-700 font-semibold'
                          }
                        >
                          ({activeNode.artifactPinMatch ? 'Pin Match' : 'DRIFT'})
                        </span>
                      </span>
                    </div>
                    <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="font-medium text-slate-600 shrink-0">Policy Config UOR</span>
                      <span className="font-mono text-[11px] text-slate-900 break-all tabular-nums">
                        {activeNode.configUor}{' '}
                        <span
                          className={
                            activeNode.configPinMatch ? 'text-emerald-700' : 'text-red-700 font-semibold'
                          }
                        >
                          ({activeNode.configPinMatch ? 'Pin Match' : 'DRIFT'})
                        </span>
                      </span>
                    </div>
                    <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="font-medium text-slate-600 shrink-0">Input / Output UOR</span>
                      <span className="font-mono text-[11px] text-slate-700 break-all tabular-nums">
                        {activeNode.inputUor.slice(0, 26)}… → {activeNode.outputUor.slice(0, 26)}…
                      </span>
                    </div>
                    <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="font-medium text-slate-600 shrink-0">Derived Node UOR</span>
                      <span className="font-mono text-[11px] text-slate-900 break-all tabular-nums">
                        {activeNode.derivedNodeUor ??
                          `Refused: ${activeNode.admission.reason} (Rank ${activeNode.admission.rank})`}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* 5-Step Zero-Network Offline Provenance Verifier */}
            {offlineVerification && (
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      5-Step Zero-Network Reviewer Provenance Proof
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Independent SIU, reinsurer, or state regulator verification with zero network
                      dependencies (WT-04)
                    </p>
                  </div>
                  <span
                    data-testid="offline-verifier-verdict"
                    className={`text-xs font-semibold font-mono px-2.5 py-1 rounded-md self-start sm:self-auto ${
                      offlineVerification.verdict === 'VERIFIED'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : offlineVerification.verdict === 'BLOCKED_DRIFT'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {offlineVerification.verdict}
                  </span>
                </div>

                {activeBundle.statement && (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPermuteBomDrill((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        permuteBomDrill
                          ? 'bg-blue-50 border-blue-600 text-blue-800'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {permuteBomDrill
                        ? 'Permuted BOM Order: ON'
                        : 'Test BOM Permutation Invariance (NR-03)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTamperMerkleDrill((v) => !v)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        tamperMerkleDrill
                          ? 'bg-red-50 border-red-600 text-red-800'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {tamperMerkleDrill
                        ? 'Merkle Checkpoint Tampered (R5)'
                        : 'Tamper Merkle Checkpoint (Risk R5)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTamperStatementDrill((v) => !v)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        tamperStatementDrill
                          ? 'bg-red-50 border-red-600 text-red-800'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {tamperStatementDrill
                        ? 'Statement Bytes Altered'
                        : 'Tamper VCBOM Statement Bytes'}
                    </button>
                  </div>
                )}

                <div className="space-y-2.5">
                  {offlineVerification.steps.map((st) => (
                    <div
                      key={st.step}
                      className={`p-3.5 rounded-lg border flex items-start gap-3 ${
                        st.passed
                          ? 'bg-slate-50/70 border-slate-200'
                          : 'bg-red-50 border-red-200'
                      }`}
                    >
                      {st.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            Step {st.step}: {st.title}
                          </span>
                          <span className="text-xs font-mono text-slate-500">{st.register}</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{st.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
