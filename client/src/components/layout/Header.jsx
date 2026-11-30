import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Menu,
  Globe,
  LogOut,
  KeyRound,
  User as UserIcon,
  ChevronDown,
  Check,
  Store,
  Fish,
  Wheat,
  Sparkles,
  LayoutGrid
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Modal from '../common/Modal';
import Input from '../common/Input';
import Button from '../common/Button';
import Badge from '../common/Badge';
import { authService } from '../../services/authService';

const Header = ({ onOpenMobileMenu, onToggleSidebar, desktopSidebarOpen = true }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, logout, changeLanguage, activeModule, switchModule, isAdmin, isFisheryEmployee } = useAuth();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  // Change password form states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const userMenuRef = useRef(null);
  const langMenuRef = useRef(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLanguageSwitch = (langCode) => {
    changeLanguage(langCode);
    setLangMenuOpen(false);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordLoading(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setPasswordSuccess(t('auth.passwordChangedSuccess'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setPasswordModalOpen(false);
        setPasswordSuccess('');
      }, 1500);
    } catch (err) {
      setPasswordError(err.message || 'Failed to update password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <>
      <header className="h-16 bg-white border-b border-slate-200/80 px-4 md:px-8 flex items-center justify-between sticky top-0 z-30 select-none">
        {/* Left Side: Navigation Toggle (Desktop & Mobile) + Brand/Module Switcher */}
        <div className="flex items-center gap-3">
          {/* Hamburger Menu Toggle (Mobile always, and Desktop only when sidebar is collapsed) */}
          <button
            type="button"
            onClick={onToggleSidebar || onOpenMobileMenu}
            className={`p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none ${desktopSidebarOpen ? 'md:hidden' : 'block'
              }`}
            aria-label="Toggle navigation menu"
            title={i18n.language === 'bn' ? 'মেনু প্রদর্শন' : 'Expand sidebar'}
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Brand Name on Mobile or on Desktop when Sidebar is hidden */}
          <span className={`font-bold text-slate-800 text-sm ${desktopSidebarOpen ? 'md:hidden' : 'inline'}`}>
            {t('brand.name')}
          </span>

          {/* Enterprise Module Switcher (Super Admin) or Module Badge */}
          {isAdmin ? (
            <div className="flex items-center bg-slate-100 p-0.5 sm:p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  switchModule('BUSINESS');
                  navigate('/dashboard');
                }}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all ${activeModule === 'BUSINESS'
                    ? 'bg-white text-emerald-700 shadow-2xs border border-emerald-200/80'
                    : 'text-slate-500 hover:text-slate-800'
                  }`}
                title="Switch to Ma Bishalaxmi Enterprise Module"
              >
                <Store className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="hidden lg:inline">
                  {i18n.language === 'bn' ? 'মা বিশালাক্ষী এন্টারপ্রাইজ' : 'Ma Bishalaxmi Enterprise'}
                </span>
                <span className="lg:hidden">
                  {i18n.language === 'bn' ? 'বিল্ডিং' : 'Enterprise'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  switchModule('JEWELLERY');
                  navigate('/jewellery/billing');
                }}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all ${activeModule === 'JEWELLERY'
                    ? 'bg-white text-amber-900 shadow-2xs border border-amber-400 font-extrabold'
                    : 'text-slate-500 hover:text-slate-800'
                  }`}
                title="Switch to Maa Bishalaxmi Jewellery Works"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="hidden lg:inline">
                  {i18n.language === 'bn' ? 'জুয়েলারি ওয়ার্কস' : 'Jewellery Works'}
                </span>
                <span className="lg:hidden">
                  {i18n.language === 'bn' ? 'জুয়েলারি' : 'Jewellery'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  switchModule('RICE_TRADING');
                  navigate('/rice/dashboard');
                }}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all ${activeModule === 'RICE_TRADING'
                    ? 'bg-white text-amber-800 shadow-2xs border border-amber-300/80'
                    : 'text-slate-500 hover:text-slate-800'
                  }`}
                title="Switch to Rice Trading Management"
              >
                <Wheat className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="hidden lg:inline">
                  {i18n.language === 'bn' ? 'ধান ব্যবসা (Rice)' : 'Rice Trading'}
                </span>
                <span className="lg:hidden">
                  {i18n.language === 'bn' ? 'ধান' : 'Rice'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  switchModule('FISHERY');
                  navigate('/fishery/dashboard');
                }}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all ${activeModule === 'FISHERY'
                    ? 'bg-white text-cyan-800 shadow-2xs border border-cyan-300/80'
                    : 'text-slate-500 hover:text-slate-800'
                  }`}
                title="Switch to Fishery Management Module"
              >
                <Fish className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                <span className="hidden lg:inline">
                  {i18n.language === 'bn' ? 'মৎস্য খামার (Fishery)' : 'Fishery'}
                </span>
                <span className="lg:hidden">
                  {i18n.language === 'bn' ? 'মৎস্য' : 'Fishery'}
                </span>
              </button>
            </div>
          ) : isFisheryEmployee ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs font-bold">
              <Fish className="w-3.5 h-3.5 text-cyan-600" />
              <span>{i18n.language === 'bn' ? 'মৎস্য খামার কর্মী পোর্টাল' : 'Fishery Employee Portal'}</span>
            </div>
          ) : activeModule === 'RICE_TRADING' ? (
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              <Wheat className="w-3.5 h-3.5 text-amber-600" />
              <span>{i18n.language === 'bn' ? 'ধান ব্যবসা' : 'Rice Trading Management'}</span>
            </div>
          ) : (
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <Store className="w-3.5 h-3.5 text-emerald-600" />
              <span>{i18n.language === 'bn' ? 'মা বিশালাক্ষী এন্টারপ্রাইজ' : 'Ma Bishalaxmi Enterprise'}</span>
            </div>
          )}
        </div>

        {/* Right actions: Language switcher & User profile */}
        <div className="flex items-center gap-3">
          {/* Language Switcher Dropdown */}
          <div className="relative" ref={langMenuRef}>
            <button
              onClick={() => setLangMenuOpen(!langMenuOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <span>{i18n.language === 'bn' ? 'বাংলা' : 'English'}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {langMenuOpen && (
              <div className="absolute right-0 mt-2 w-40 rounded-xl bg-white shadow-lg border border-slate-100 py-1.5 z-40">
                <button
                  onClick={() => handleLanguageSwitch('en')}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium"
                >
                  <span>English</span>
                  {i18n.language === 'en' && <Check className="w-3.5 h-3.5 text-brand-600" />}
                </button>
                <button
                  onClick={() => handleLanguageSwitch('bn')}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium font-bengali"
                >
                  <span>বাংলা (Bengali)</span>
                  {i18n.language === 'bn' && <Check className="w-3.5 h-3.5 text-brand-600" />}
                </button>
              </div>
            )}
          </div>

          {/* User Profile Pill & Dropdown */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2.5 p-1.5 pl-2.5 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all text-left"
            >
              <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-xs shrink-0">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-800 leading-tight">
                  {user?.name}
                </p>
                <p className="text-[10px] text-slate-500">
                  {user?.role === 'ADMIN' ? t('header.roleAdmin') : t('header.roleMember')}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white shadow-lg border border-slate-100 py-2 z-40">
                <div className="px-4 py-2 border-b border-slate-100 sm:hidden">
                  <p className="text-xs font-semibold text-slate-800">{user?.name}</p>
                  <p className="text-[11px] text-slate-500">{user?.mobileNumber}</p>
                  <div className="mt-1">
                    <Badge variant={user?.role === 'ADMIN' ? 'success' : 'neutral'} size="sm">
                      {user?.role === 'ADMIN' ? t('header.roleAdmin') : t('header.roleMember')}
                    </Badge>
                  </div>
                </div>

                <div className="px-4 py-2 hidden sm:block border-b border-slate-100">
                  <p className="text-[11px] text-slate-500">{user?.mobileNumber}</p>
                </div>

                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    setPasswordModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium"
                >
                  <KeyRound className="w-4 h-4 text-slate-400" />
                  <span>{t('header.changePassword')}</span>
                </button>

                <div className="border-t border-slate-100 my-1" />

                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-xs text-red-600 hover:bg-red-50 font-medium"
                >
                  <LogOut className="w-4 h-4 text-red-500" />
                  <span>{t('nav.logout')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Change Password Modal */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title={t('header.changePassword')}
        subtitle="Keep your account secure by updating your password"
      >
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          {passwordError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {passwordError}
            </div>
          )}
          {passwordSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700">
              {passwordSuccess}
            </div>
          )}

          <Input
            label={t('auth.currentPassword')}
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            autoComplete="current-password"
          />

          <Input
            label={t('auth.newPassword')}
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            autoComplete="new-password"
            helperText="Minimum 6 characters"
          />

          <Input
            label={t('auth.confirmNewPassword')}
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={() => setPasswordModalOpen(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={passwordLoading}
            >
              {t('auth.changePasswordBtn')}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};

export default Header;

