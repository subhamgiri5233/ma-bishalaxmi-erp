import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Store, Phone, Lock, Globe, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

const LoginPage = () => {
  const { t, i18n } = useTranslation();
  const { user, login, changeLanguage } = useAuth();
  const navigate = useNavigate();

  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // If already authenticated, redirect to dashboard
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    // Clean mobile number (remove any spaces or dashes)
    const cleanMobile = mobileNumber.replace(/\D/g, '');
    if (cleanMobile.length !== 10) {
      setErrorMessage(
        i18n.language === 'bn'
          ? 'অনুগ্রহ করে সঠিক ১০-সংখ্যার মোবাইল নম্বর লিখুন।'
          : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }

    setLoading(true);
    try {
      const response = await login(cleanMobile, password);
      if (response.success) {
        if (response.data?.user?.role === 'FISHERY_EMPLOYEE') {
          navigate('/fishery/my/dashboard', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      }
    } catch (error) {
      setErrorMessage(
        error.message ||
          (i18n.language === 'bn'
            ? 'ভুল মোবাইল নম্বর বা পাসওয়ার্ড প্রদান করেছেন।'
            : 'Invalid mobile number or password.')
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleLanguage = () => {
    const nextLang = i18n.language === 'bn' ? 'en' : 'bn';
    changeLanguage(nextLang);
  };

  return (
    <div className="min-h-screen bg-slate-100/70 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        {/* Top Language Toggle */}
        <div className="flex justify-end mb-3">
          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white rounded-full border border-slate-200 shadow-2xs hover:bg-slate-50 transition-colors"
          >
            <Globe className="w-3.5 h-3.5 text-brand-600" />
            <span>{i18n.language === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}</span>
          </button>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          {/* Brand Header */}
          <div className="text-center mb-6">
            <div className="w-16 h-16 mx-auto mb-3.5 shadow-md rounded-2xl overflow-hidden ring-2 ring-emerald-500/20">
              <img src="/favicon.svg" alt="Ma Bishalaxmi Logo" className="w-full h-full object-contain" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              {t('brand.name')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {t('auth.loginSubtitle')}
            </p>
          </div>

          {/* Error Alert */}
          {errorMessage && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label={t('auth.mobileNumber')}
              id="mobileNumber"
              name="mobileNumber"
              type="tel"
              maxLength={10}
              placeholder={t('auth.mobilePlaceholder')}
              icon={Phone}
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              required
              autoFocus
            />

            <Input
              label={t('auth.password')}
              id="password"
              name="password"
              type="password"
              placeholder={t('auth.passwordPlaceholder')}
              icon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loading}
                className="w-full"
              >
                {loading ? t('auth.signingIn') : t('auth.signInButton')}
              </Button>
            </div>
          </form>
        </div>

        {/* Footer info */}
        <p className="text-center text-xs text-slate-400 mt-4">
          &copy; {new Date().getFullYear()} {t('brand.fullName')}. All rights reserved.
        </p>
      </div>
    </div>
  );
};

export default LoginPage;

