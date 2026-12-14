import React, { useMemo, useState } from 'react';
import { VcbomRoiInputs, computeVcbomRoi } from '../lib/vcbomEngine';

export const InsurerEconomicsView: React.FC = () => {
  const [inputs, setInputs] = useState<VcbomRoiInputs>({
    annualTransactions: 180000,
    externalComputeVendors: 14,
    avgAuditReviewCostUsd: 390,
    piiCustodyLiabilityPerRecordUsd: 165,
  });

  const roi = useMemo(() => computeVcbomRoi(inputs), [inputs]);

  const pillars = [
    {
      index: '01.',
      title: 'Deterministic Provenance From Compute Bill of Materials',
      metric: 'UOR DAG + .vcbom-pins.json',
      body: 'Every automated underwriting, pricing, and claim payout transaction generates a VCBOM binding policy rules, ML models, third-party data feeds, and disbursement kernels. Reviewers re-derive the exact Root UOR Hash to verify what code and data actually executed.',
    },
    {
      index: '02.',
      title: 'Zero-PII Auditability for Reinsurers & State Examiners',
      metric: 'Redacted := Withheld (OB-01)',
      body: 'Traditional compliance warehouses copy sensitive medical, vehicle, and policyholder PII into audit logs. With UOR Hashes and closed HostEffect constructors, external auditors verify transaction lineage mathematically without ever holding regulated customer data.',
    },
    {
      index: '03.',
      title: 'Instant Detection of Silent Model & Deductible Drift',
      metric: 'Stage-0 + Fail-Closed Pins',
      body: 'If an external AI estimator pushes unapproved model weights or a vendor payload embeds invisible Unicode prompt smuggling, the VCBOM node hash diverges immediately from the carrier registry lockfile and blocks settlement before funds leave.',
    },
    {
      index: '04.',
      title: 'Open-Commons Standardization Across the Insurance Market',
      metric: 'WT-06 (MIT OR Apache-2.0)',
      body: 'Anchored on open UOR Foundation primitives, in-toto VCBOM statements, and DSSE offline proofs, carriers, reinsurers, and regulators share a single vendor-neutral verification format rather than brittle proprietary audit exports.',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 mb-1.5">
          <span>VCBOM Standard Brief</span>
          <span aria-hidden="true">·</span>
          <span>UOR Foundation Open-Commons (WT-06)</span>
          <span aria-hidden="true">·</span>
          <span>Insurance Governance &amp; Economics</span>
        </div>
        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
          Why Insurance Carriers Standardize on VCBOM &amp; UOR Hashes
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          How Verified Compute Bills of Materials transform transaction provenance review for SIU
          teams, treaty reinsurers, and insurance regulators.
        </p>
      </div>

      {/* 4 Strategic Value Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {pillars.map((p) => (
          <article key={p.index} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span className="font-mono text-blue-700 font-semibold">{p.index}</span>
              <span className="font-mono">{p.metric}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug">{p.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{p.body}</p>
          </article>
        ))}
      </section>

      {/* Interactive Provenance Audit ROI Simulator */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-xl font-bold text-slate-900">
            Carrier Provenance Audit &amp; Compliance Value Simulator
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Model annual SIU/reinsurance review labor savings, PII custody exposure avoided, and
            unpinned vendor compute risk reduction.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <label htmlFor="vcbom-tx-vol">Annual Automated Insurance Transactions</label>
                <span className="font-mono tabular-nums text-slate-900">
                  {inputs.annualTransactions.toLocaleString()}
                </span>
              </div>
              <input
                id="vcbom-tx-vol"
                type="range"
                min={20000}
                max={600000}
                step={10000}
                value={inputs.annualTransactions}
                onChange={(e) =>
                  setInputs({ ...inputs, annualTransactions: Number(e.target.value) })
                }
                className="w-full accent-blue-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <label htmlFor="vcbom-vendors">External AI &amp; Data Feed Compute Vendors</label>
                <span className="font-mono tabular-nums text-slate-900">
                  {inputs.externalComputeVendors}
                </span>
              </div>
              <input
                id="vcbom-vendors"
                type="range"
                min={2}
                max={80}
                step={1}
                value={inputs.externalComputeVendors}
                onChange={(e) =>
                  setInputs({ ...inputs, externalComputeVendors: Number(e.target.value) })
                }
                className="w-full accent-blue-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <label htmlFor="vcbom-audit-cost">Average Sampled Transaction Review Cost (USD)</label>
                <span className="font-mono tabular-nums text-slate-900">
                  ${inputs.avgAuditReviewCostUsd}
                </span>
              </div>
              <input
                id="vcbom-audit-cost"
                type="range"
                min={100}
                max={1200}
                step={10}
                value={inputs.avgAuditReviewCostUsd}
                onChange={(e) =>
                  setInputs({ ...inputs, avgAuditReviewCostUsd: Number(e.target.value) })
                }
                className="w-full accent-blue-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <label htmlFor="vcbom-pii-cost">PII Custody Breach Benchmark / Record (USD)</label>
                <span className="font-mono tabular-nums text-slate-900">
                  ${inputs.piiCustodyLiabilityPerRecordUsd}
                </span>
              </div>
              <input
                id="vcbom-pii-cost"
                type="range"
                min={50}
                max={350}
                step={5}
                value={inputs.piiCustodyLiabilityPerRecordUsd}
                onChange={(e) =>
                  setInputs({
                    ...inputs,
                    piiCustodyLiabilityPerRecordUsd: Number(e.target.value),
                  })
                }
                className="w-full accent-blue-700"
              />
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-medium text-slate-500">
                Provenance Review Savings / Year
              </div>
              <div
                data-testid="roi-audit-savings"
                className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900"
              >
                ${roi.annualAuditSavingsUsd.toLocaleString()}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                76% faster SIU &amp; treaty review via bottom-up UOR Hash derivation
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-medium text-slate-500">
                PII Telemetry Records Eliminated
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {roi.piiExposureRecordsEliminated.toLocaleString()}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                ${roi.piiLiabilityAvoidedUsd.toLocaleString()} modeled custody liability avoided
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-medium text-slate-500">
                Unpinned Compute Risk Mitigated
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                ${roi.unpinnedComputeRiskMitigatedUsd.toLocaleString()}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Fail-closed .vcbom-pins.json enforcement across {inputs.externalComputeVendors}{' '}
                vendors
              </p>
            </div>

            <div className="p-5 rounded-xl bg-blue-50 border border-blue-200">
              <div className="text-xs font-semibold text-blue-800">
                Total Carrier Value &amp; Commons Backing
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-950">
                ${roi.totalCarrierValueUsd.toLocaleString()}
              </div>
              <p className="mt-1 text-xs text-blue-900 font-mono tabular-nums">
                Open-commons benchmark (4%): ${roi.suggestedCommonsBackingUsd.toLocaleString()}/yr
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stakeholder Provenance Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Insurance Ecosystem Provenance Responsibilities
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Participant</th>
                <th className="py-3 px-4">VCBOM / UOR Artifact</th>
                <th className="py-3 px-6">Verification Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900">
                  Claims &amp; Underwriting Ops
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-700">
                  .vcbom-pins.json + Root UOR Hash
                </td>
                <td className="py-3.5 px-6 text-slate-600">
                  Every payout and binder is cryptographically bound to approved rulebooks and model
                  digests.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900">
                  SIU &amp; Internal Model Risk
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-700">
                  Bottom-Up VCBOM DAG Re-Derivation
                </td>
                <td className="py-3.5 px-6 text-slate-600">
                  Pinpoints exact compute layer where artifact drift, config mutation, or Stage-0
                  tampering occurred.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900">
                  Treaty Reinsurers
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-700">
                  vcbom-provenance/v1 + Withheld PII
                </td>
                <td className="py-3.5 px-6 text-slate-600">
                  Independently verifies ceded claims followed treaty underwriting rules without
                  ingesting PII.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900">
                  State Insurance Regulators
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-700">
                  DSSE v1.0 PAE + C2SP Merkle Proof
                </td>
                <td className="py-3.5 px-6 text-slate-600">
                  Runs 5-step offline market conduct audits proving non-discriminatory, pinned model
                  execution.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
