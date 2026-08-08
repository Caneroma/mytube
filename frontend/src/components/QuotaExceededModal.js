import React from 'react';
import Link from 'next/link';
import { AlertTriangle, Crown, X } from 'lucide-react';
import { PLANS } from '../lib/subscriptionPlans';

export default function QuotaExceededModal({ quotaInfo, onClose }) {
  if (!quotaInfo) return null;

  const planLabel = PLANS[quotaInfo.plan]?.label || quotaInfo.plan || 'Free';
  const limitLabel = quotaInfo.limit ?? 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl shadow-2xl max-w-md w-full p-6 relative overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-full hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[var(--text-primary)] leading-snug">
              Daily Download Limit Reached
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {planLabel} Tier Quota Exceeded
            </p>
          </div>
        </div>

        <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-6">
          You have reached your daily limit of <span className="font-bold text-[var(--text-primary)]">{limitLabel} downloads</span> for the 24-hour rolling window on the <span className="font-bold uppercase text-red-600">{planLabel}</span> plan.
        </p>

        <div className="bg-[var(--bg-secondary)] p-4 rounded-2xl border border-[var(--border-color)] mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-yellow-500" />
            <span className="text-sm font-semibold">Need more downloads?</span>
          </div>
          <span className="text-xs text-red-600 font-bold uppercase">Upgrade Tier</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex-1 border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] py-2.5 rounded-full font-medium text-sm transition-colors text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <Link
            href="/pricing"
            className="flex-1 bg-red-600 hover:bg-red-700 text-white text-center py-2.5 rounded-full font-semibold text-sm transition-colors shadow-sm"
          >
            Upgrade Plan
          </Link>
        </div>
      </div>
    </div>
  );
}
