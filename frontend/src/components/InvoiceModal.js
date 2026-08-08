import React from 'react';
import { CheckCircle, Printer, X } from 'lucide-react';
import { PLANS } from '../lib/subscriptionPlans';

export default function InvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;

  const planLabel = PLANS[invoice.plan]?.label || invoice.plan;
  const amountFormatted = `₹${(invoice.amount / 100).toFixed(2)}`;
  const dateFormatted = invoice.completed_at
    ? new Date(invoice.completed_at).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : new Date().toLocaleDateString();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in print:bg-white print:p-0">
      <div id="printable-invoice" className="bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl shadow-2xl max-w-md w-full p-6 relative overflow-hidden print:shadow-none print:border-none print:max-w-full">
        {/* Top Header Banner */}
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-950/60 text-green-600 flex items-center justify-center">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight">Payment Successful</h2>
              <p className="text-xs text-[var(--text-secondary)]">Invoice #{invoice.invoice_number}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-[var(--bg-secondary)] rounded-full text-[var(--text-secondary)] transition-colors print:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invoice Details Body */}
        <div className="space-y-3 text-sm py-2">
          <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
            <span className="text-[var(--text-secondary)]">Plan</span>
            <span className="font-semibold uppercase text-red-600">{planLabel} Tier</span>
          </div>
          <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
            <span className="text-[var(--text-secondary)]">Amount Paid</span>
            <span className="font-bold text-base">{amountFormatted}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
            <span className="text-[var(--text-secondary)]">Date</span>
            <span>{dateFormatted}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
            <span className="text-[var(--text-secondary)]">Order ID</span>
            <span className="font-mono text-xs truncate max-w-[180px]">{invoice.razorpay_order_id}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-[var(--text-secondary)]">Payment ID</span>
            <span className="font-mono text-xs truncate max-w-[180px]">{invoice.razorpay_payment_id || 'N/A'}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 mt-6 pt-4 border-t border-[var(--border-color)] print:hidden">
          <button
            onClick={handlePrint}
            className="flex-1 flex items-center justify-center gap-2 border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] py-2.5 rounded-full font-medium text-sm transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print / Save
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-full font-medium text-sm transition-colors shadow-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
