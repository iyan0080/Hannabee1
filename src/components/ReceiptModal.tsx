import React, { useState } from 'react';
import { useRegisterModal } from '../context/ModalContext';
import { Transaction, StoreSettings } from '../types';
import {
  formatRupiah,
  formatDate,
  generateReceiptWhatsAppText,
  openWhatsApp,
  cleanPhoneNumber,
  getTransactionRemainingDebt,
} from '../utils/format';
import { HannaBeeLogo } from './HannaBeeLogo';
import { Printer, MessageCircle, X, Check, Copy, Share2 } from 'lucide-react';

interface ReceiptModalProps {
  transaction: Transaction | null;
  storeSettings: StoreSettings;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  transaction,
  storeSettings,
  onClose,
}) => {
  useRegisterModal(Boolean(transaction), onClose, 'receipt-modal');

  const [copied, setCopied] = useState(false);
  const [recipientPhone, setRecipientPhone] = useState(transaction?.customerPhone || '');

  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleSendWhatsApp = () => {
    const text = generateReceiptWhatsAppText(transaction, storeSettings);
    openWhatsApp(recipientPhone || transaction.customerPhone || '', text);
  };

  const handleCopyText = () => {
    const text = generateReceiptWhatsAppText(transaction, storeSettings);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const is58mm = storeSettings.paperWidth === '58mm';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131b2e]/50 backdrop-blur-xs p-4 overflow-y-auto cursor-pointer"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-[#c4c5d7]/40 flex flex-col max-h-[90vh] cursor-default"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-[#0037b0] text-white px-5 py-3.5 flex items-center justify-between no-print">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#6ffbbe]/20 text-[#6ffbbe] flex items-center justify-center font-bold">
              ✓
            </div>
            <div>
              <h3 className="font-display font-semibold text-sm">Struk Transaksi</h3>
              <p className="text-xs text-[#cad3ff] font-mono">{transaction.invoiceNumber}</p>
            </div>
          </div>
          <button
            id="close-receipt-btn"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/15 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Action Controls for WhatsApp */}
        <div className="p-4 bg-emerald-50 border-b border-emerald-100 no-print">
          <label className="block text-xs font-medium text-emerald-900 mb-1.5">
            Kirim Struk Otomatis ke WhatsApp Pelanggan:
          </label>
          <div className="flex gap-2">
            <input
              id="receipt-wa-input"
              type="tel"
              placeholder="Contoh: 08123456789"
              value={recipientPhone}
              onChange={e => setRecipientPhone(e.target.value)}
              className="flex-1 bg-white border border-emerald-300 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
            />
            <button
              id="send-wa-receipt-btn"
              onClick={handleSendWhatsApp}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition"
            >
              <MessageCircle size={15} />
              Kirim WA
            </button>
          </div>
        </div>

        {/* Printable Thermal Receipt Container */}
        <div className="p-5 overflow-y-auto bg-slate-100/70 flex justify-center">
          <div
            id="printable-thermal-receipt"
            className={`bg-white shadow-sm border border-slate-200 p-4 text-slate-800 font-mono text-xs ${
              is58mm ? 'w-[280px]' : 'w-[340px]'
            }`}
          >
            {/* Header Store Info */}
            <div className="text-center pb-3 border-b border-dashed border-slate-400">
              <div className="flex justify-center mb-1.5">
                <HannaBeeLogo size="xs" variant="badge" />
              </div>
              <h2 className="font-bold text-sm text-slate-900 uppercase tracking-tight">
                {storeSettings.storeName}
              </h2>
              {storeSettings.tagline && (
                <p className="text-[10px] text-slate-500 italic mt-0.5">{storeSettings.tagline}</p>
              )}
              <p className="text-[10px] text-slate-600 mt-1">{storeSettings.address}</p>
              <p className="text-[10px] text-slate-600">Telp: {storeSettings.phone}</p>
            </div>

            {/* Meta Transaction Info */}
            <div className="py-2.5 border-b border-dashed border-slate-400 space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span>No. Nota:</span>
                <span className="font-bold">{transaction.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Tanggal:</span>
                <span>{formatDate(transaction.timestamp)}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir:</span>
                <span>{transaction.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span>Pelanggan:</span>
                <span className="font-medium">{transaction.customerName || 'Umum'}</span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <span className={`font-bold ${
                  transaction.status === 'BATAL'
                    ? 'text-red-700'
                    : transaction.status === 'DIRETUR_SEBAGIAN'
                    ? 'text-indigo-700'
                    : transaction.status === 'LUNAS'
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}>
                  {transaction.status === 'BATAL'
                    ? '❌ DIBATALKAN'
                    : transaction.status === 'DIRETUR_SEBAGIAN'
                    ? '🔄 DIRETUR SEBAGIAN'
                    : transaction.status}
                </span>
              </div>
            </div>

            {/* Cancellation Notice on Receipt */}
            {transaction.status === 'BATAL' && (
              <div className="py-2 border-b border-dashed border-red-400 text-[10px] text-red-700 space-y-0.5">
                <div className="font-bold uppercase tracking-wider text-center">[ TRANSAKSI INI DIBATALKAN ]</div>
                {transaction.cancellationReason && (
                  <div>
                    <span>Alasan Batal: </span>
                    <span className="italic font-medium">"{transaction.cancellationReason}"</span>
                  </div>
                )}
                {transaction.cancelledAt && (
                  <div>Waktu Batal: {formatDate(transaction.cancelledAt)}</div>
                )}
              </div>
            )}

            {/* Return Notice on Receipt */}
            {transaction.status === 'DIRETUR_SEBAGIAN' && transaction.returnRecords && transaction.returnRecords.length > 0 && (
              <div className="py-2 border-b border-dashed border-indigo-400 text-[10px] text-indigo-900 space-y-1">
                <div className="font-bold uppercase tracking-wider text-center">[ CATATAN RETUR SEBAGIAN ]</div>
                {transaction.returnRecords.map((rec, rIdx) => (
                  <div key={rIdx} className="bg-indigo-50/60 p-1.5 rounded space-y-0.5">
                    <div className="flex justify-between font-semibold">
                      <span>Retur #{rIdx + 1} ({formatRupiah(rec.totalRefundAmount)}):</span>
                      <span>{rec.refundMethod}</span>
                    </div>
                    <div className="italic text-[9px]">"{rec.reason}"</div>
                    <div className="pl-1 border-l border-indigo-300">
                      {rec.items.map((it, itIdx) => (
                        <div key={itIdx} className="flex justify-between text-[9px]">
                          <span>{it.returnedQuantity}x {it.productName}</span>
                          <span>{formatRupiah(it.refundSubtotal)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Items List */}
            <div className="py-2.5 border-b border-dashed border-slate-400">
              <div className="flex justify-between font-bold text-[11px] mb-2 text-slate-900">
                <span>MENU / ITEM</span>
                <span>TOTAL</span>
              </div>
              <div className="space-y-3">
                {transaction.items.map((item, idx) => (
                  <div key={idx} className="text-[11px] pb-1.5 border-b border-slate-100 last:border-b-0 last:pb-0">
                    <div className="font-medium text-slate-900">{item.productName}</div>
                    {item.selectedVariants.length > 0 && (
                      <div className="text-[10px] text-slate-500 pl-1">
                        + {item.selectedVariants.map(v => v.name).join(', ')}
                      </div>
                    )}
                    {item.notes && (
                      <div className="text-[10px] text-slate-400 italic pl-1">
                        Catatan: {item.notes}
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600 pl-1">
                      <span>{item.quantity} x {formatRupiah(item.finalPricePerUnit)}</span>
                      <span className="font-semibold text-slate-800">{formatRupiah(item.subtotal)}</span>
                    </div>
                    {item.discountAmount && item.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700 text-[10px] pl-1 font-medium">
                        <span>
                          * {item.discountType === 'PERCENTAGE' ? `Diskon (${item.discountValue}%)` : 'Diskon Item'}
                        </span>
                        <span>-{formatRupiah(item.discountAmount)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Summary */}
            <div className="py-2.5 border-b border-dashed border-slate-400 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatRupiah(transaction.subtotal)}</span>
              </div>
              {transaction.discount > 0 && (
                <div className="flex justify-between text-red-600">
                  <span>Diskon:</span>
                  <span>-{formatRupiah(transaction.discount)}</span>
                </div>
              )}
              {transaction.tax > 0 && (
                <div className="flex justify-between">
                  <span>Pajak ({storeSettings.taxRate}%):</span>
                  <span>+{formatRupiah(transaction.tax)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-xs pt-1 border-t border-slate-200 text-slate-900">
                <span>TOTAL AWAL:</span>
                <span>{formatRupiah(transaction.finalAmount)}</span>
              </div>
              {transaction.totalReturnedAmount && transaction.totalReturnedAmount > 0 && (
                <>
                  <div className="flex justify-between text-indigo-700 font-medium">
                    <span>Total Diretur:</span>
                    <span>-{formatRupiah(transaction.totalReturnedAmount)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-xs text-indigo-900 pt-0.5 border-t border-dotted border-slate-300">
                    <span>NET SESUDAH RETUR:</span>
                    <span>{formatRupiah(Math.max(0, transaction.finalAmount - transaction.totalReturnedAmount))}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-slate-700">
                <span>Metode Bayar:</span>
                <span className="font-bold">
                  {transaction.paymentMethod === 'SALDO_DEPOSIT' ? 'SALDO DEPOSIT' : transaction.paymentMethod}
                </span>
              </div>
              {transaction.paymentMethod === 'SALDO_DEPOSIT' && (
                <>
                  <div className="flex justify-between text-emerald-800">
                    <span>Saldo Digunakan:</span>
                    <span className="font-bold font-mono">
                      {formatRupiah(transaction.depositUsed || transaction.finalAmount)}
                    </span>
                  </div>
                  {transaction.remainingDeposit !== undefined && (
                    <div className="flex justify-between text-slate-700">
                      <span>Sisa Saldo Deposit:</span>
                      <span className="font-bold font-mono text-emerald-700">
                        {formatRupiah(transaction.remainingDeposit)}
                      </span>
                    </div>
                  )}
                </>
              )}
              {transaction.paymentMethod === 'TUNAI' && (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>Uang Diterima:</span>
                    <span>{formatRupiah(transaction.amountPaid)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-800">
                    <span>Kembalian:</span>
                    <span>{formatRupiah(transaction.change)}</span>
                  </div>
                </>
              )}
              {transaction.paymentMethod === 'KASBON' && (() => {
                const netBill = Math.max(0, transaction.finalAmount - (transaction.totalReturnedAmount || 0));
                const paid = Math.max(
                  (transaction.paymentHistory || []).reduce((s, p) => s + (p.amount || 0), 0),
                  transaction.amountPaid || 0
                );
                const remaining = getTransactionRemainingDebt(transaction);
                const isFullyPaid = remaining === 0;

                return (
                  <>
                    {paid > 0 && (
                      <div className="flex justify-between text-emerald-800">
                        <span>Sudah Dibayar (Cicilan):</span>
                        <span className="font-bold font-mono">{formatRupiah(paid)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-rose-800 pt-0.5 border-t border-dotted border-slate-300">
                      <span className="font-bold">Sisa Kasbon Nota Ini:</span>
                      <span className="font-bold font-mono">
                        {isFullyPaid ? 'Rp 0 (LUNAS)' : formatRupiah(remaining)}
                      </span>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Footer */}
            <div className="text-center pt-3 text-[10px] text-slate-600 space-y-1">
              <p className="font-medium">{storeSettings.receiptFooter || 'Terima kasih atas kunjungan Anda!'}</p>
              <p className="text-[9px] text-slate-400 font-semibold tracking-wide">
                {storeSettings.storeName} • {storeSettings.tagline || 'Jajanan Wareg Seger'}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Bottom Buttons */}
        <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 no-print">
          <button
            id="copy-receipt-btn"
            onClick={handleCopyText}
            className="px-3 py-2 border border-slate-300 hover:bg-slate-100 rounded-lg text-xs text-slate-700 font-medium flex items-center gap-1.5 transition"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copied ? 'Tersalin!' : 'Salin Teks'}
          </button>

          <div className="flex items-center gap-2">
            <button
              id="print-receipt-btn"
              onClick={handlePrint}
              className="bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition"
            >
              <Printer size={15} />
              Cetak Struk
            </button>
            <button
              id="done-receipt-btn"
              onClick={onClose}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-semibold shadow-xs transition"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
