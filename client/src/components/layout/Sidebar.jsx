import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Layers,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
  Boxes,
  CalendarDays,
  CalendarRange,
  FileSpreadsheet,
  ShieldCheck,
  UserCog,
  LogOut,
  Store,
  Fish,
  Clock,
  Receipt,
  Menu,
  Wheat,
  Scale,
  Truck,
  ArrowLeftRight,
  LayoutGrid,
  Building2,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const Sidebar = ({ onClose, onToggleSidebar }) => {
  const { t, i18n } = useTranslation();
  const { user, logout, hasRole, hasPermission, activeModule, isAdmin, isFisheryEmployee } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // 1. Module A: Maity & Sonas Business Navigation
  const businessNavItems = [
    {
      to: '/dashboard',
      label: i18n.language === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard',
      icon: LayoutDashboard,
      visible: true
    },
    {
      to: '/categories',
      label: i18n.language === 'bn' ? 'ক্যাটাগরি সমূহ' : 'Categories',
      icon: Layers,
      visible: true
    },
    {
      to: '/purchases',
      label: i18n.language === 'bn' ? 'ক্রয় এন্ট্রি' : 'Purchases',
      icon: ShoppingBag,
      visible: hasRole('ADMIN') || hasPermission('canRecordPurchases')
    },
    {
      to: '/sales',
      label: i18n.language === 'bn' ? 'বিক্রয় ও বিলিং' : 'Sales',
      icon: TrendingUp,
      visible: hasRole('ADMIN') || hasPermission('canRecordSales')
    },
    {
      to: '/customers',
      label: i18n.language === 'bn' ? 'গ্রাহক ব্যবস্থাপনা' : 'Customer Management',
      icon: Users,
      visible: true
    },
    {
      to: '/customer-dues',
      label: i18n.language === 'bn' ? 'গ্রাহক বাকি খাতা' : 'Customer Dues',
      icon: Wallet,
      visible: true
    },
    {
      to: '/mahajons',
      label: i18n.language === 'bn' ? 'মহাজন ও অগ্রিম' : 'Mahajons & Advances',
      icon: Building2,
      visible: hasRole('ADMIN') || hasPermission('canRecordPurchases')
    },
    {
      to: '/inventory',
      label: i18n.language === 'bn' ? 'স্টক ব্যবস্থাপনা' : 'Stock Management',
      icon: Boxes,
      visible: hasRole('ADMIN') || hasPermission('canViewInventory')
    },
    {
      to: '/reports',
      label: i18n.language === 'bn' ? 'সকল রিপোর্ট ও বিশ্লেষণ' : 'Reports & Analytics',
      icon: FileSpreadsheet,
      visible: hasRole('ADMIN') || hasPermission('canViewReports')
    },
    {
      to: '/users',
      label: i18n.language === 'bn' ? 'ব্যবহারকারী কর্মী' : 'User Accounts',
      icon: UserCog,
      visible: hasRole('ADMIN')
    },
    {
      to: '/audit-logs',
      label: i18n.language === 'bn' ? 'অডিট লগ' : 'Audit Logs',
      icon: ShieldCheck,
      visible: hasRole('ADMIN')
    }
  ];

  // 2. Module: Rice Trading Navigation
  const riceTradingNavItems = [
    {
      to: '/rice/dashboard',
      label: i18n.language === 'bn' ? 'ধান ব্যবসা ড্যাশবোর্ড' : 'Rice Dashboard',
      icon: LayoutDashboard,
      visible: true
    },
    {
      to: '/rice/farmers',
      label: i18n.language === 'bn' ? 'কৃষক তালিকা ও খতিয়ান' : 'Farmer Registry',
      icon: Users,
      visible: hasRole('ADMIN') || hasPermission('canManageFarmers')
    },
    {
      to: '/rice/advances',
      label: i18n.language === 'bn' ? 'কৃষক অগ্রিম খাতা' : 'Farmer Advances',
      icon: Wallet,
      visible: hasRole('ADMIN') || hasPermission('canDisburseAdvances')
    },
    {
      to: '/rice/procurement',
      label: i18n.language === 'bn' ? 'ধান ক্রয় ও পরিমাপ' : 'Paddy Procurement',
      icon: Scale,
      visible: hasRole('ADMIN') || hasPermission('canProcurePaddy')
    },
    {
      to: '/rice/stock',
      label: i18n.language === 'bn' ? 'ধান মজুত ও স্টক' : 'Paddy Stock',
      icon: Boxes,
      visible: hasRole('ADMIN') || hasPermission('canViewInventory')
    },
    {
      to: '/rice/buyers',
      label: i18n.language === 'bn' ? 'পাইকারি ক্রেতা খাতা' : 'Wholesale Buyers',
      icon: Building2,
      visible: true
    },
    {
      to: '/rice/sales',
      label: i18n.language === 'bn' ? 'ধান বিক্রয় চালান' : 'Paddy Sales',
      icon: TrendingUp,
      visible: hasRole('ADMIN') || hasPermission('canManagePaddySales')
    },
    {
      to: '/rice/transport',
      label: i18n.language === 'bn' ? 'পরিবহন ও ট্রাক চালান' : 'Transportation',
      icon: Truck,
      visible: hasRole('ADMIN') || hasPermission('canManageTransport')
    },
    {
      to: '/rice/reports',
      label: i18n.language === 'bn' ? 'ধান ব্যবসা রিপোর্ট' : 'Rice Reports',
      icon: FileSpreadsheet,
      visible: hasRole('ADMIN') || hasPermission('canViewReports')
    }
  ];

  // 3. Module: Maa Bishalaxmi Jewellery Works Navigation
  const jewelleryNavItems = [
    {
      to: '/jewellery/dashboard',
      label: i18n.language === 'bn' ? 'জুয়েলারি ড্যাশবোর্ড' : 'Jewellery Dashboard',
      icon: LayoutDashboard,
      visible: true
    },
    {
      to: '/jewellery/billing',
      label: i18n.language === 'bn' ? 'কম্পিউটারাইজড বিলিং' : 'Computerized Billing',
      icon: Sparkles,
      visible: hasRole('ADMIN') || hasPermission('canCreateJewelleryBill')
    },
    {
      to: '/jewellery/invoices',
      label: i18n.language === 'bn' ? 'সকল বিল ও চালান' : 'Invoices & Dues',
      icon: Receipt,
      visible: true
    },
    {
      to: '/jewellery/customers',
      label: i18n.language === 'bn' ? 'গ্রাহক ও অগ্রিম' : 'Customers & Advance',
      icon: Users,
      visible: true
    }
  ];

  // 2. Module B: Fishery Admin Navigation
  const fisheryAdminNavItems = [
    {
      to: '/fishery/dashboard',
      label: i18n.language === 'bn' ? 'মৎস্য ড্যাশবোর্ড' : 'Fishery Dashboard',
      icon: LayoutDashboard,
      visible: true
    },
    {
      to: '/fishery/employees',
      label: i18n.language === 'bn' ? 'কর্মী ব্যবস্থাপনা' : 'Employees',
      icon: Users,
      visible: true
    },
    {
      to: '/fishery/attendance',
      label: i18n.language === 'bn' ? 'উপস্থিতি খাতা' : 'Attendance',
      icon: CalendarDays,
      visible: true
    },
    {
      to: '/fishery/salary',
      label: i18n.language === 'bn' ? 'বেতন ও পেরোল' : 'Salary & Payroll',
      icon: Wallet,
      visible: true
    },
    {
      to: '/fishery/payments',
      label: i18n.language === 'bn' ? 'পেমেন্ট রেকর্ড' : 'Payment Records',
      icon: Receipt,
      visible: true
    },
    {
      to: '/fishery/reports/attendance',
      label: i18n.language === 'bn' ? 'উপস্থিতি রিপোর্ট' : 'Attendance Reports',
      icon: CalendarRange,
      visible: true
    },
    {
      to: '/fishery/reports/salary',
      label: i18n.language === 'bn' ? 'বেতন ব্যয় রিপোর্ট' : 'Salary Reports',
      icon: TrendingUp,
      visible: true
    }
  ];

  // 3. Module B: Fishery Employee Self-Service Navigation
  const fisheryEmployeeNavItems = [
    {
      to: '/fishery/my/dashboard',
      label: i18n.language === 'bn' ? 'আমার ড্যাশবোর্ড' : 'My Dashboard',
      icon: LayoutDashboard,
      visible: true
    },
    {
      to: '/fishery/my/attendance',
      label: i18n.language === 'bn' ? 'আমার উপস্থিতি' : 'My Attendance',
      icon: CalendarDays,
      visible: true
    },
    {
      to: '/fishery/my/salary',
      label: i18n.language === 'bn' ? 'আমার বেতন বিবরণী' : 'My Salary',
      icon: Wallet,
      visible: true
    },
    {
      to: '/fishery/my/payments',
      label: i18n.language === 'bn' ? 'আমার পেমেন্ট ইতিহাস' : 'My Payment History',
      icon: Receipt,
      visible: true
    },
    {
      to: '/fishery/my/profile',
      label: i18n.language === 'bn' ? 'আমার প্রোফাইল' : 'My Profile',
      icon: UserCog,
      visible: true
    }
  ];

  // Resolve active nav items
  const isFishery = activeModule === 'FISHERY';
  const isRice = activeModule === 'RICE_TRADING';
  const isJewellery = activeModule === 'JEWELLERY';

  let navItems = businessNavItems;
  if (isFishery) {
    navItems = isFisheryEmployee ? fisheryEmployeeNavItems : fisheryAdminNavItems;
  } else if (isRice) {
    navItems = riceTradingNavItems;
  } else if (isJewellery) {
    navItems = jewelleryNavItems;
  }

  const brandTheme = isFishery
    ? {
        bg: 'bg-cyan-700',
        activeNavBg: 'bg-cyan-50 text-cyan-800 font-semibold',
        activeIcon: 'text-cyan-700',
        name: i18n.language === 'bn' ? 'মৎস্য খামার' : 'Fishery Management',
        tagline: isFisheryEmployee
          ? (i18n.language === 'bn' ? 'কর্মী পোর্টাল' : 'Employee Portal')
          : (i18n.language === 'bn' ? 'খামার ও পেরোল ইআরপি' : 'Pond & Workforce ERP'),
        icon: Fish
      }
    : isRice
    ? {
        bg: 'bg-amber-600',
        activeNavBg: 'bg-amber-50 text-amber-800 font-semibold',
        activeIcon: 'text-amber-600',
        name: i18n.language === 'bn' ? 'ধান ব্যবসা' : 'Rice Trading Management',
        tagline: i18n.language === 'bn' ? 'ধান সংগ্রহ ও পাইকারি খাতা' : 'Procurement & Distribution',
        icon: Wheat
      }
    : isJewellery
    ? {
        bg: 'bg-gradient-to-r from-amber-700 to-yellow-800',
        activeNavBg: 'bg-amber-50 text-amber-900 font-bold',
        activeIcon: 'text-amber-600',
        name: i18n.language === 'bn' ? 'মা বিশালাক্ষী জুয়েলারি' : 'Jewellery Works',
        tagline: i18n.language === 'bn' ? 'কম্পিউটারাইজড বিলিং ও অলঙ্কার' : '916 Hallmark Billing',
        icon: Sparkles
      }
    : {
        bg: 'bg-brand-600',
        activeNavBg: 'bg-brand-50 text-brand-700 font-semibold',
        activeIcon: 'text-brand-600',
        name: t('brand.name'),
        tagline: t('brand.tagline'),
        icon: Store
      };

  const BrandIcon = brandTheme.icon;

  return (
    <aside className="w-64 bg-white border-r border-slate-200/80 flex flex-col h-full select-none">
      {/* Brand Logo & Name with Hamburger Toggle */}
      <div className="h-16 px-4 flex items-center gap-2.5 border-b border-slate-100">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="p-1.5 -ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none shrink-0"
            title={i18n.language === 'bn' ? 'মেনু লুকান' : 'Collapse sidebar'}
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className={`w-9 h-9 rounded-xl ${brandTheme.bg} overflow-hidden shrink-0 shadow-xs flex items-center justify-center`}>
          {isFishery || isRice || isJewellery ? (
            <BrandIcon className="w-4.5 h-4.5 text-white" />
          ) : (
            <img src="/favicon.svg" alt="Ma Bishalaxmi Logo" className="w-full h-full object-contain" />
          )}
        </div>
        <div className="min-w-0">
          <h1 className="font-bold text-slate-900 text-xs leading-tight tracking-tight truncate">
            {brandTheme.name}
          </h1>
          <p className="text-[10px] font-medium text-slate-500 truncate">
            {brandTheme.tagline}
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {navItems
          .filter((item) => item.visible)
          .map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? brandTheme.activeNavBg
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4 h-4 transition-colors ${
                        isActive ? brandTheme.activeIcon : 'text-slate-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
      </nav>

      {/* User Info & Logout Button */}
      <div className="p-3 border-t border-slate-100">
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="truncate">
            <div className="text-xs font-bold text-slate-900 truncate">{user?.name}</div>
            <div className="text-[10px] text-slate-400 font-mono">{user?.role}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={i18n.language === 'bn' ? 'লগআউট' : 'Logout'}
            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <div className="pt-2 border-t border-slate-100 text-center text-[10px] text-slate-400">
          <span>&copy; {new Date().getFullYear()} Ma Bishalaxmi</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
