import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Phone, Lock, Globe, AlertCircle, ArrowRight } from 'lucide-react';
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

  const isBn = i18n.language === 'bn';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col justify-between p-4 sm:p-6 font-sans antialiased selection:bg-emerald-600 selection:text-white">
      
      {/* Top Bar with Language Toggle */}
      <header className="w-full max-w-md mx-auto flex items-center justify-end py-1">
        <button
          type="button"
          onClick={toggleLanguage}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors shadow-2xs"
          title="Switch Language"
        >
          <Globe className="w-3.5 h-3.5 text-emerald-600" />
          <span>{isBn ? 'English' : 'বাংলায় দেখুন'}</span>
        </button>
      </header>

      {/* Main Centered Login Card */}
      <main className="flex-1 flex items-center justify-center py-4">
        <div className="w-full max-w-sm sm:max-w-md">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200/90 p-6 sm:p-8">
            
            {/* Clean Professional Title */}
            <div className="text-center mb-6">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {isBn ? 'মা বিশালাক্ষী এন্টারপ্রাইজ' : 'Ma Bishalaxmi Enterprise'}
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-amber-700 mt-1">
                {isBn ? '& মা বিশালাক্ষী জুয়েলারি ওয়ার্কস' : '& Maa Bishalaxmi Jewellery Works'}
              </p>
              <p className="text-xs text-slate-500 mt-2 font-medium">
                {isBn
                  ? 'আপনার নিবন্ধিত ১০-সংখ্যার মোবাইল নম্বর ও পাসওয়ার্ড লিখুন'
                  : 'Enter your registered 10-digit mobile number and password'}
              </p>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-xs shadow-xs">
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
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 shadow-sm hover:shadow transition-all text-sm"
                >
                  {loading ? (
                    t('auth.signingIn')
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <span>{t('auth.signInButton')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="w-full max-w-md mx-auto py-3 text-center">
        <p className="text-xs text-slate-400">
          &copy; {new Date().getFullYear()} Ma Bishalaxmi Enterprise & Jewellery Works
        </p>
      </footer>
    </div>
  );
};

export default LoginPage;
