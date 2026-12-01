import React, { useState } from 'react';
import { Plus, Download, Lock, Trash2, ArrowUpRight, ArrowDownRight, CheckCircle2 } from 'lucide-react';
import { ProductItem, OrderRecord, LedgerEntry, LedgerEntryType } from '../types';
import { computeFinancialSummary, formatVND } from '../utils/accounting';

interface AccountingLedgerViewProps {
  items: ProductItem[];
  orders: OrderRecord[];
  ledger: LedgerEntry[];
  adminToken: string | null;
  onRequestAuth: () => void;
  onRefreshAll: () => Promise<void>;
}

export const AccountingLedgerView: React.FC<AccountingLedgerViewProps> = ({
  items,
  orders,
  ledger,
  adminToken,
  onRequestAuth,
  onRefreshAll,
}) => {
  const [filterType, setFilterType] = useState<'ALL' | 'RECEIPT' | 'EXPENSE'>('ALL');
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  const [entryType, setEntryType] = useState<LedgerEntryType>('RECEIPT');
  const [category, setCategory] = useState('Doanh Thu Bán Hàng');
  const [amount, setAmount] = useState('5000000');
  const [description, setDescription] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [paymentAccount, setPaymentAccount] = useState('Ngân Hàng (ACB/VCB)');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const summary = computeFinancialSummary(items, orders, ledger);

  const filteredLedger = ledger.filter((e) =>
    filterType === 'ALL' ? true : e.entry_type === filterType
  );

  const handleOpenVoucherModal = (type: LedgerEntryType) => {
    if (!adminToken) {
      onRequestAuth();
      return;
    }
    setEntryType(type);
    setCategory(type === 'RECEIPT' ? 'Doanh Thu Bán Hàng' : 'Vận Hành & Showroom');
    setAmount('4500000');
    setDescription('');
    setReferenceCode('');
    setIsVoucherModalOpen(true);
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) {
      onRequestAuth();
      return;
    }
    if (!description.trim() || !Number(amount)) return;

    setSaving(true);
    try {
      const res = await fetch('/api/ledger', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          entry_type: entryType,
          category,
          amount: Number(amount),
          description: description.trim(),
          reference_code: referenceCode.trim(),
          payment_account: paymentAccount,
          entry_date: entryDate,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback(`Đã ghi sổ chứng từ ${data.voucher_code} vào bảng ledger_entries trên D1.`);
        setIsVoucherModalOpen(false);
        await onRefreshAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entry: LedgerEntry) => {
    if (!adminToken) {
      onRequestAuth();
      return;
    }
    const res = await fetch(`/api/ledger?id=${entry.id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    if (res.ok) {
      setFeedback(`Đã xóa bút toán ${entry.voucher_code}.`);
      await onRefreshAll();
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Ma_Chung_Tu',
      'Loai_Phieu',
      'Hang_Muc',
      'So_Tien_VND',
      'Dien_Giai',
      'Ma_Tham_Chieu',
      'Tai_Khoan',
      'Ngay_Hach_Toan',
    ];
    const rows = ledger.map((e) => [
      e.voucher_code,
      e.entry_type,
      `"${e.category}"`,
      e.amount,
      `"${e.description.replace(/"/g, '""')}"`,
      e.reference_code,
      `"${e.payment_account}"`,
      e.entry_date,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `so-cai-ke-toan-aurelia-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <div className="text-xs font-medium text-amber-900">
            Báo Cáo Kết Quả Kinh Doanh (P&L) · Sổ Quỹ Thu Chi · Định Giá Tồn Kho
          </div>
          <h1 className="text-2xl md:text-3xl font-serif-display font-semibold text-zinc-900 mt-1">
            Phân Hệ Kế Toán Tài Chính & Sổ Cái (ERP Ledger)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 text-xs font-medium text-zinc-800 bg-white hover:bg-zinc-100 border border-zinc-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất Sổ Cái CSV</span>
          </button>

          {adminToken ? (
            <>
              <button
                type="button"
                onClick={() => handleOpenVoucherModal('RECEIPT')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Lập Phiếu Thu</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenVoucherModal('EXPENSE')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Lập Phiếu Chi</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onRequestAuth}
              className="px-4 py-2 text-xs font-semibold text-amber-950 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-700/30 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Mở Khóa Lập Chứng Từ Kế Toán</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="font-semibold underline">
            Đóng
          </button>
        </div>
      )}

      {/* P&L and Balance Sheet Executive Statement Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: P&L Income Statement Table */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-900">
                Báo Cáo Kết Quả Hoạt Động Kinh Doanh (P&L Statement)
              </h2>
              <p className="text-xs text-zinc-500">Tổng hợp thời gian thực từ chứng từ D1 Database</p>
            </div>
            <span className="text-xs font-mono-tabular text-zinc-500">Đơn vị: VND</span>
          </div>

          <div className="divide-y divide-zinc-200 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600">1. Tổng doanh thu đặt hàng (Gross Order Volume)</span>
              <span className="font-mono-tabular font-semibold text-zinc-900">
                {formatVND(summary.grossRevenue)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="font-medium text-zinc-900">
                2. Doanh thu thực thu đã hạch toán (Recognized Receipts)
              </span>
              <span className="font-mono-tabular font-semibold text-emerald-700">
                {formatVND(summary.recognizedRevenue)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600">3. Giá vốn hàng bán xuất kho (COGS)</span>
              <span className="font-mono-tabular text-zinc-700">-{formatVND(summary.totalCogs)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between bg-zinc-50/80 px-2 rounded">
              <span className="font-semibold text-zinc-900">
                4. Lợi nhuận gộp (Gross Profit · Biên lãi {summary.grossMarginPercent}%)
              </span>
              <span className="font-mono-tabular font-semibold text-zinc-900">
                {formatVND(summary.grossProfit)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600">5. Chi phí vận hành, Showroom & Hạ tầng (OPEX)</span>
              <span className="font-mono-tabular text-red-700">
                -{formatVND(summary.operatingExpenses)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600">6. Thuế GTGT đầu ra lũy kế (VAT 8% đã thu)</span>
              <span className="font-mono-tabular text-zinc-700">{formatVND(summary.vatPayable)}</span>
            </div>
            <div className="pt-3.5 flex items-center justify-between text-sm font-semibold text-zinc-900">
              <span>7. Lợi Nhuận Ròng Trước Thuế TNDN (Net Operating Profit)</span>
              <span
                className={`font-mono-tabular text-base ${
                  summary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatVND(summary.netProfit)}
              </span>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Working Capital, Cashflow & Inventory Valuation */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          <div className="p-5 bg-white border border-zinc-200 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-500">Quỹ Tiền Mặt & Ngân Hàng Ròng</div>
              <div className="text-xl font-mono-tabular font-semibold text-zinc-900 mt-1">
                {formatVND(summary.cashOnHand)}
              </div>
              <div className="text-xs text-emerald-700 mt-0.5">
                Thực thu trừ thực chi tiền tệ
              </div>
            </div>
            <ArrowUpRight className="w-6 h-6 text-emerald-700 shrink-0" />
          </div>

          <div className="p-5 bg-white border border-zinc-200 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-500">Công Nợ Phải Thu Khách Hàng (AR / COD)</div>
              <div className="text-xl font-mono-tabular font-semibold text-amber-800 mt-1">
                {formatVND(summary.accountsReceivable)}
              </div>
              <div className="text-xs text-zinc-500 mt-0.5">
                Đơn hàng đang giao chưa thu tiền
              </div>
            </div>
            <ArrowDownRight className="w-6 h-6 text-amber-700 shrink-0" />
          </div>

          <div className="p-5 bg-white border border-zinc-200 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-500">Giá Trị Tồn Kho Hiện Tại (Theo Giá Vốn)</div>
              <div className="text-xl font-mono-tabular font-semibold text-zinc-900 mt-1">
                {formatVND(summary.inventoryValuation)}
              </div>
              <div className="text-xs text-zinc-500 mt-0.5">
                {summary.totalInventoryUnits} đơn vị sản phẩm trong kho D1
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create Voucher Modal */}
      {isVoucherModalOpen && (
        <form
          onSubmit={handleCreateVoucher}
          className="p-6 bg-white border border-zinc-300 rounded-xl space-y-4 shadow-md"
        >
          <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
            <h3 className="text-base font-semibold text-zinc-900">
              {entryType === 'RECEIPT' ? 'Lập Phiếu Thu Tiền (PT)' : 'Lập Phiếu Chi Tiền (PC)'}
            </h3>
            <button
              type="button"
              onClick={() => setIsVoucherModalOpen(false)}
              className="text-xs text-zinc-500 hover:text-zinc-900"
            >
              Đóng
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label htmlFor="v-type" className="block text-xs font-medium text-zinc-700 mb-1">
                Loại chứng từ
              </label>
              <select
                id="v-type"
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as LedgerEntryType)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              >
                <option value="RECEIPT">Phiếu Thu (RECEIPT)</option>
                <option value="EXPENSE">Phiếu Chi (EXPENSE)</option>
              </select>
            </div>

            <div>
              <label htmlFor="v-cat" className="block text-xs font-medium text-zinc-700 mb-1">
                Khoản mục kế toán
              </label>
              <select
                id="v-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              >
                <option value="Doanh Thu Bán Hàng">Doanh Thu Bán Hàng</option>
                <option value="Thu Công Nợ COD">Thu Công Nợ COD</option>
                <option value="Giá Vốn Hàng Bán (COGS)">Giá Vốn Hàng Bán (COGS)</option>
                <option value="Vận Hành & Showroom">Vận Hành & Showroom</option>
                <option value="Marketing & Thương Hiệu">Marketing & Thương Hiệu</option>
                <option value="Hạ Tầng Cloud & ERP">Hạ Tầng Cloud & ERP</option>
              </select>
            </div>

            <div>
              <label htmlFor="v-amount" className="block text-xs font-medium text-zinc-700 mb-1">
                Số tiền (VND) *
              </label>
              <input
                id="v-amount"
                type="number"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="v-account" className="block text-xs font-medium text-zinc-700 mb-1">
                Tài khoản thanh toán
              </label>
              <select
                id="v-account"
                value={paymentAccount}
                onChange={(e) => setPaymentAccount(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              >
                <option value="Ngân Hàng (ACB/VCB)">Ngân Hàng (ACB/VCB)</option>
                <option value="Tiền Mặt Tại Quỹ">Tiền Mặt Tại Quỹ</option>
                <option value="Kho Hàng Thực Tế">Kho Hàng Thực Tế</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="v-desc" className="block text-xs font-medium text-zinc-700 mb-1">
                Diễn giải nội dung chứng từ *
              </label>
              <input
                id="v-desc"
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="VD: Chi phí thuê đối tác vận chuyển đơn hàng nội thành..."
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="v-ref" className="block text-xs font-medium text-zinc-700 mb-1">
                Mã tham chiếu (Đơn hàng / Hợp đồng)
              </label>
              <input
                id="v-ref"
                type="text"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="VD: ORD-840215"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono-tabular"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-200">
            <button
              type="button"
              onClick={() => setIsVoucherModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-700 border border-zinc-300 rounded-lg"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg"
            >
              {saving ? 'Đang hạch toán...' : 'Ghi Sổ Cái D1'}
            </button>
          </div>
        </form>
      )}

      {/* General Ledger Table */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-serif-display font-semibold text-zinc-900">
            Nhật Ký Sổ Cái Chung (General Ledger Entries)
          </h2>

          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg">
            {[
              { id: 'ALL', label: `Tất cả bút toán (${ledger.length})` },
              { id: 'RECEIPT', label: 'Phiếu Thu (RECEIPT)' },
              { id: 'EXPENSE', label: 'Phiếu Chi / Giá Vốn (EXPENSE)' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterType(t.id as 'ALL' | 'RECEIPT' | 'EXPENSE')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filterType === t.id
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="py-3.5 px-4">Số Chứng Từ · Ngày</th>
                  <th className="py-3.5 px-4">Loại · Khoản Mục</th>
                  <th className="py-3.5 px-4">Diễn Giải Chi Tiết</th>
                  <th className="py-3.5 px-4">Tài Khoản · Tham Chiếu</th>
                  <th className="py-3.5 px-4 text-right">Phát Sinh Thu (+)</th>
                  <th className="py-3.5 px-4 text-right">Phát Sinh Chi (-)</th>
                  <th className="py-3.5 px-4 text-right">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 text-xs">
                {filteredLedger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-mono-tabular font-semibold text-zinc-900">
                        {entry.voucher_code}
                      </div>
                      <div className="text-zinc-500 font-mono-tabular">{entry.entry_date}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div
                        className={`font-semibold ${
                          entry.entry_type === 'RECEIPT' ? 'text-emerald-700' : 'text-zinc-800'
                        }`}
                      >
                        {entry.entry_type === 'RECEIPT' ? 'Phiếu Thu' : 'Phiếu Chi'}
                      </div>
                      <div className="text-zinc-500">{entry.category}</div>
                    </td>
                    <td className="py-3 px-4 max-w-md">
                      <div className="text-zinc-900">{entry.description}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-zinc-800">{entry.payment_account}</div>
                      {entry.reference_code && (
                        <div className="text-zinc-500 font-mono-tabular">Ref: {entry.reference_code}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-emerald-700">
                      {entry.entry_type === 'RECEIPT' ? `+${formatVND(entry.amount)}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-zinc-900">
                      {entry.entry_type === 'EXPENSE' ? `-${formatVND(entry.amount)}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {adminToken ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry)}
                          aria-label={`Xóa chứng từ ${entry.voucher_code}`}
                          className="p-1.5 text-zinc-400 hover:text-red-700 rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
