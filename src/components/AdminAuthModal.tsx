import React, { useState } from 'react';
import { Lock, Mail, X, ShieldCheck, KeyRound, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { DEFAULT_ADMIN_EMAIL } from '../utils/wpHelpers';

interface AdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminToken: string | null;
  onAuthenticated: (token: string) => void;
  onLogout: () => void;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({
  isOpen,
  onClose,
  adminToken,
  onAuthenticated,
  onLogout,
}) => {
  const [emailInput, setEmailInput] = useState(DEFAULT_ADMIN_EMAIL);
  const [tokenInput, setTokenInput] = useState('551673ba49354756f0152d204d567776');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = emailInput.trim().toLowerCase();
    const cleanedToken = tokenInput.trim();

    if (!cleanedEmail) {
      setErrorMsg('Vui lòng nhập Gmail quản trị viên (quocduy240@gmail.com).');
      return;
    }
    if (!cleanedToken) {
      setErrorMsg('Vui lòng nhập mật khẩu (biến ADMIN_TOKEN) để xác thực.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanedToken}`,
        },
        body: JSON.stringify({
          email: cleanedEmail,
          password: cleanedToken,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        sessionStorage.setItem('ADMIN_TOKEN', cleanedToken);
        sessionStorage.setItem('ADMIN_EMAIL', data.email || cleanedEmail);
        onAuthenticated(cleanedToken);
        onClose();
      } else {
        setErrorMsg(data.error || 'Sai thông tin Gmail hoặc mật khẩu ADMIN_TOKEN.');
      }
    } catch {
      setErrorMsg('Không thể kết nối tới Cloudflare Worker API (/api/auth/verify).');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
    >
      <div className="w-full max-w-md bg-[#FAF8F5] border border-zinc-300 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-amber-800" />
            <h2 id="admin-modal-title" className="text-lg font-semibold text-zinc-900">
              Đăng nhập Quản trị (WP-Admin)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ xác thực"
            className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {adminToken ? (
          <div className="py-6 space-y-5">
            <div className="p-4 bg-emerald-950/5 border border-emerald-800/20 rounded-lg flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-sm text-zinc-700 space-y-1">
                <p className="font-semibold text-zinc-900">
                  Đã đăng nhập: {DEFAULT_ADMIN_EMAIL}
                </p>
                <p className="text-xs text-zinc-600">
                  Phiên Quản trị viên đã được xác thực qua biến môi trường{' '}
                  <code className="font-mono-tabular">ADMIN_TOKEN</code>. Toàn bộ quyền Thêm, Sửa, Xóa trên D1, xóa cache KV và Upload R2 đã mở khóa.
                </p>
              </div>
            </div>

            <div className="text-xs text-zinc-500 space-y-1 font-mono-tabular">
              <div>Admin Gmail: {DEFAULT_ADMIN_EMAIL}</div>
              <div>D1 Binding: fullstack-cms-store-2026-db</div>
              <div>R2 Bucket: fullstack-cms-store-2026-r2</div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-900 border border-zinc-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  sessionStorage.removeItem('ADMIN_TOKEN');
                  sessionStorage.removeItem('ADMIN_EMAIL');
                  onLogout();
                  onClose();
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Đăng xuất Admin
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="pt-5 space-y-4">
            <p className="text-sm text-zinc-600 leading-relaxed">
              Đăng nhập bằng tài khoản Gmail Quản trị viên và mật khẩu lấy từ biến môi trường{' '}
              <code className="font-mono-tabular font-medium text-zinc-900">ADMIN_TOKEN</code> để mở khóa <strong>WP-Admin</strong>.
            </p>

            <div>
              <label htmlFor="admin-email-input" className="block text-xs font-semibold text-zinc-800 mb-1.5">
                Tài khoản Gmail Quản trị
              </label>
              <div className="relative">
                <input
                  id="admin-email-input"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="quocduy240@gmail.com"
                  className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
                  autoComplete="email"
                />
                <Mail className="w-4 h-4 text-zinc-400 absolute right-3.5 top-3" />
              </div>
            </div>

            <div>
              <label htmlFor="admin-token-input" className="block text-xs font-semibold text-zinc-800 mb-1.5">
                Mật khẩu (biến ADMIN_TOKEN)
              </label>
              <div className="relative">
                <input
                  id="admin-token-input"
                  type={showPassword ? 'text' : 'password'}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Nhập mật khẩu từ biến ADMIN_TOKEN"
                  className="w-full px-3.5 py-2.5 pr-16 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900 font-mono-tabular"
                  autoComplete="current-password"
                />
                <div className="absolute right-2.5 top-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="p-1 text-zinc-400 hover:text-zinc-700 rounded"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <Lock className="w-4 h-4 text-zinc-400" />
                </div>
              </div>
              <p className="mt-1.5 text-xs text-zinc-500">
                Gmail <code className="font-mono-tabular">quocduy240@gmail.com</code> và mật khẩu{' '}
                <code className="font-mono-tabular">ADMIN_TOKEN</code> từ <code className="font-mono-tabular">.env</code> đã được điền sẵn.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-900 border border-zinc-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {loading ? 'Đang đăng nhập...' : 'Đăng nhập WP-Admin'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

