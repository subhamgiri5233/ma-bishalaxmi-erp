import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Menu,
  Globe,
  LogOut,
  KeyRound,
  ChevronDown,
  Check,
  Store,
  Fish,
  Wheat,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Modal from '../common/Modal';
import Input from '../common/Input';
import Button from '../common/Button';
import Badge from '../common/Badge';
import { authService } from '../../services/authService';

const MODULES = [
  {
    id: 'BUSINESS',
    nameEn: 'Ma Bishalaxmi Enterprise',
    nameBn: 'মা বিশালাক্ষী এন্টারপ্রাইজ',
    shortEn: 'Enterprise',
    shortBn: 'এন্টারপ্রাইজ',
    path: '/dashboard',
    icon: Store,
    color: 'text-emerald-700',
    activeBg: 'bg-white text-emerald-800 shadow-2xs border border-emerald-300 font-extrabold',
    hoverColor: 'hover:text-emerald-800',
    iconColor: 'text-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200'
  },
  {
    id: 'JEWELLERY',
    nameEn: 'Maa Bishalaxmi Jewellery Works',
    nameBn: 'মা বিশালাক্ষী জুয়েলারি ওয়ার্কস',
    shortEn: 'Jewellery',
    shortBn: 'জুয়েলারি',
    path: '/jewellery/billing',
    icon: Sparkles,
    color: 'text-amber-900',
    activeBg: 'bg-white text-amber-950 shadow-2xs border border-amber-400 font-extrabold',
    hoverColor: 'hover:text-amber-900',
    iconColor: 'text-amber-500',
    badgeBg: 'bg-amber-50 text-amber-900 border-amber-200'
  },
  {
    id: 'RICE_TRADING',
    nameEn: 'Rice Trading Management',
    nameBn: 'ধান ব্যবসা পরিচালনা',
    shortEn: 'Rice Trading',
    shortBn: 'ধান ব্যবসা',
    path: '/rice/dashboard',
    icon: Wheat,
    color: 'text-amber-800',
    activeBg: 'bg-white text-amber-900 shadow-2xs border border-amber-300 font-extrabold',
    hoverColor: 'hover:text-amber-800',
    iconColor: 'text-amber-600',
    badgeBg: 'bg-amber-50 text-amber-900 border-amber-200'
  },
  {
    id: 'FISHERY',
    nameEn: 'Fishery Management',
    nameBn: 'মৎস্য খামার পরিচালনা',
    shortEn: 'Fishery',
    shortBn: 'মৎস্য খামার',
    path: '/fishery/dashboard',
    icon: Fish,
    color: 'text-cyan-800',
    activeBg: 'bg-white text-cyan-900 shadow-2xs border border-cyan-300 font-extrabold',
    hoverColor: 'hover:text-cyan-800',
    iconColor: 'text-cyan-600',
    badgeBg: 'bg-cyan-50 text-cyan-900 border-cyan-200'
  }
];

const Header = ({ onOpenMobileMenu, onToggleSidebar, desktopSidebarOpen = true }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, logout, changeLanguage, activeModule, switchModule, isAdmin, isFisheryEmployee } = useAuth();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [moduleMenuOpen, setModuleMenuOpen] = useState(false);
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
  const moduleMenuRef = useRef(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangMenuOpen(false);
      }
      if (moduleMenuRef.current && !moduleMenuRef.current.contains(e.target)) {
        setModuleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLanguageSwitch = (langCode) => {
    changeLanguage(langCode);
    setLangMenuOpen(false);
  };

  const handleHamburgerClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      if (onOpenMobileMenu) {
        onOpenMobileMenu();
        return;
      }
    }
    if (onToggleSidebar) {
      onToggleSidebar();
    } else if (onOpenMobileMenu) {
      onOpenMobileMenu();
    }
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

  const isBn = i18n.language === 'bn';
  const currentModule = MODULES.find((m) => m.id === activeModule) || MODULES[0];
  const CurrentModuleIcon = currentModule.icon;

  return (
    <>
      <header className="h-16 bg-white border-b border-slate-200/80 px-2.5 sm:px-4 md:px-8 flex items-center justify-between sticky top-0 z-30 select-none">
        {/* Left Side: Hamburger Toggle + Brand Emblem + Module Selector */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Hamburger Menu Toggle (Mobile always, Desktop when sidebar is collapsed) */}
          <button
            type="button"
            onClick={handleHamburgerClick}
            className={`p-1.5 sm:p-2 -ml-0.5 sm:-ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none shrink-0 ${
              desktopSidebarOpen ? 'md:hidden' : 'block'
            }`}
            aria-label="Toggle navigation menu"
            title={isBn ? 'মেনু প্রদর্শন' : 'Expand sidebar'}
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Website Emblem Logo (shown on mobile or when desktop sidebar is collapsed) */}
          <div
            className={`items-center gap-2 shrink-0 ${desktopSidebarOpen ? 'hidden' : 'flex'}`}
            title="Ma Bishalaxmi"
          >
            <img
              src="/favicon.svg"
              alt="Ma Bishalaxmi"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain rounded-lg"
            />
            <span className="font-bold text-slate-900 text-xs sm:text-sm hidden lg:inline">
              {isBn ? 'মা বিশালাক্ষী' : 'Ma Bishalaxmi'}
            </span>
          </div>

          {/* Mobile-only Emblem Logo (shown on mobile when sidebar is offscreen) */}
          <div className="flex md:hidden items-center shrink-0">
            <img
              src="/favicon.svg"
              alt="Ma Bishalaxmi"
              className="w-7 h-7 object-contain rounded-lg"
            />
          </div>

          {/* Enterprise Module Switcher (Super Admin) */}
          {isAdmin ? (
            <>
              {/* Desktop & Tablet: Segmented Pill Switcher */}
              <div className="hidden sm:flex items-center bg-slate-100 p-0.5 sm:p-1 rounded-xl border border-slate-200 shrink-0">
                {MODULES.map((mod) => {
                  const Icon = mod.icon;
                  const isSelected = activeModule === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        switchModule(mod.id);
                        navigate(mod.path);
                      }}
                      className={`flex items-center gap-1.5 px-2.5 lg:px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                        isSelected ? mod.activeBg : 'text-slate-500 hover:text-slate-800'
                      }`}
                      title={isBn ? mod.nameBn : mod.nameEn}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isSelected ? mod.iconColor : 'text-slate-400'}`} />
                      <span className="hidden lg:inline">{isBn ? mod.nameBn : mod.nameEn}</span>
                      <span className="inline lg:hidden">{isBn ? mod.shortBn : mod.shortEn}</span>
                    </button>
                  );
                })}
              </div>

              {/* Mobile View (< sm): Sleek Active Module Pill Dropdown */}
              <div className="relative sm:hidden" ref={moduleMenuRef}>
                <button
                  type="button"
                  onClick={() => setModuleMenuOpen(!moduleMenuOpen)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-bold transition-all shadow-2xs ${currentModule.badgeBg}`}
                  title={isBn ? currentModule.nameBn : currentModule.nameEn}
                >
                  <CurrentModuleIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[105px]">
                    {isBn ? currentModule.shortBn : currentModule.shortEn}
                  </span>
                  <ChevronDown
                    className={`w-3 h-3 transition-transform ${moduleMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {moduleMenuOpen && (
                  <div className="absolute left-0 mt-2 w-64 rounded-xl bg-white shadow-2xl border border-slate-200 py-1.5 z-50">
                    <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                      {isBn ? 'ব্যবসা মডিউল নির্বাচন করুন' : 'Select Business Module'}
                    </div>
                    {MODULES.map((mod) => {
                      const Icon = mod.icon;
                      const isSelected = activeModule === mod.id;
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => {
                            switchModule(mod.id);
                            navigate(mod.path);
                            setModuleMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left transition-colors ${
                            isSelected
                              ? 'bg-emerald-50/70 font-bold text-slate-900'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${mod.badgeBg}`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs truncate">
                                {isBn ? mod.shortBn : mod.shortEn}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {isBn ? mod.nameBn : mod.nameEn}
                              </p>
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : isFisheryEmployee ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs font-bold">
              <Fish className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
              <span>{isBn ? 'মৎস্য খামার কর্মী পোর্টাল' : 'Fishery Employee Portal'}</span>
            </div>
          ) : activeModule === 'RICE_TRADING' ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              <Wheat className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>{isBn ? 'ধান ব্যবসা' : 'Rice Trading Management'}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <Store className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{isBn ? 'মা বিশালাক্ষী এন্টারপ্রাইজ' : 'Ma Bishalaxmi Enterprise'}</span>
            </div>
          )}
                </div>

        {/* Right actions: Language switcher & User profile */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Language Switcher Dropdown */}
          <div className="relative" ref={langMenuRef}>
            <button
              onClick={() => setLangMenuOpen(!langMenuOpen)}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>{isBn ? 'বাংলা' : 'English'}</span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {langMenuOpen && (
              <div className="absolute right-0 mt-2 w-40 rounded-xl bg-white shadow-lg border border-slate-100 py-1.5 z-40">
                <button
                  onClick={() => handleLanguageSwitch('en')}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium"
                >
                  <span>English</span>
                  {!isBn && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </button>
                <button
                  onClick={() => handleLanguageSwitch('bn')}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 font-medium font-bengali"
                >
                  <span>বাংলা (Bengali)</span>
                  {isBn && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </button>
              </div>
            )}
          </div>

          {/* User Profile Pill & Dropdown */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2 p-1 sm:p-1.5 sm:pl-2.5 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all text-left"
            >
              <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0">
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

                        <div className="px-4 py-1.5 bg-emerald-50/50 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
                          <span>System Engineered</span>
                          <span className="font-bold text-emerald-800">Dev by Subham</span>
                        </div>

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
