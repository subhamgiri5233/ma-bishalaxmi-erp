import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  UserPlus,
  Search,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Edit2,
  Lock,
  Phone,
  Store,
  Sparkles,
  Wheat
} from 'lucide-react';
import { userService } from '../../services/userService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';

const SHOP_CONFIG = [
  {
    id: 'BUSINESS',
    nameEn: 'Ma Bishalaxmi Enterprise',
    nameBn: 'মা বিশালাক্ষী এন্টারপ্রাইজ',
    shortEn: 'Enterprise',
    descEn: 'Building materials, hardware, sales & purchases',
    descBn: 'বিল্ডিং মেটেরিয়ালস, বিক্রয় ও ক্রয়',
    icon: Store,
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    operations: [
      { key: 'canRecordSales', labelEn: 'Record, Edit & Print Sales Bills', labelBn: 'বিক্রয় ও বিলিং (Sales)' },
      { key: 'canRecordPurchases', labelEn: 'Record & Edit Inward Purchases', labelBn: 'ক্রয় এন্ট্রি (Purchases)' },
      { key: 'canViewInventory', labelEn: 'View Stock & Inventory Ledger', labelBn: 'স্টক ও ইনভেন্টরি দেখা' },
      { key: 'canManageStockAdjustments', labelEn: 'Adjust Stock Manually', labelBn: 'স্টক সমন্বয় করা' },
      { key: 'canViewReports', labelEn: 'View Financial Reports & Analytics', labelBn: 'রিপোর্ট ও বিশ্লেষণ দেখা' }
    ]
  },
  {
    id: 'JEWELLERY',
    nameEn: 'Maa Bishalaxmi Jewellery Works',
    nameBn: 'মা বিশালাক্ষী জুয়েলারি ওয়ার্কস',
    shortEn: 'Jewellery',
    descEn: 'Gold & silver billing, invoices & rates',
    descBn: 'সোনার ও রূপার বিলিং ও ইনভয়েস',
    icon: Sparkles,
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    operations: [
      { key: 'canCreateJewelleryBill', labelEn: 'Create, Edit & Print Jewellery Bills / Pay Due', labelBn: 'জুয়েলারি বিল তৈরি, এডিট ও বাকি আদায়' },
      { key: 'canManageJewellery', labelEn: 'Update Daily Gold/Silver Rates & Delete Bills / Stock', labelBn: 'দৈনিক দর আপডেট ও বিল ডিলিট' }
    ]
  },
  {
    id: 'RICE_TRADING',
    nameEn: 'Rice Trading Management',
    nameBn: 'ধান ব্যবসা পরিচালনা',
    shortEn: 'Rice Trading',
    descEn: 'Paddy procurement, wholesale sales & transport',
    descBn: 'ধান ক্রয়, পাইকারি বিক্রয় ও পরিবহন',
    icon: Wheat,
    badgeClass: 'bg-orange-50 text-orange-900 border-orange-200',
    operations: [
      { key: 'canManagePaddySales', labelEn: 'Record Wholesale Paddy Sales & Print Bills', labelBn: 'পাইকারি ধান বিক্রয় ও বিল' },
      { key: 'canProcurePaddy', labelEn: 'Record Paddy Procurement', labelBn: 'ধান ক্রয় ও পরিমাপ' },
      { key: 'canManageFarmers', labelEn: 'Manage Farmers & Profiles', labelBn: 'কৃষক তালিকা ও খতিয়ান' },
      { key: 'canDisburseAdvances', labelEn: 'Disburse Farmer Advances', labelBn: 'কৃষক অগ্রিম প্রদান' },
      { key: 'canManageTransport', labelEn: 'Manage Transport Dispatches', labelBn: 'পরিবহন ও ট্রাক চালান' }
    ]
  }
];

const DEFAULT_PERMISSIONS = {
  canRecordSales: true,
  canRecordPurchases: false,
  canViewInventory: true,
  canManageStockAdjustments: false,
  canViewReports: false,
  canCreateJewelleryBill: true,
  canManageJewellery: false,
  canManageFarmers: false,
  canDisburseAdvances: false,
  canProcurePaddy: false,
  canManagePaddySales: true,
  canManageTransport: false
};

const UsersPage = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // Form states for new member
  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [allowedModules, setAllowedModules] = useState(['BUSINESS']);
  const [permissions, setPermissions] = useState({ ...DEFAULT_PERMISSIONS });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await userService.getUsers({ search });
      if (res.success && res.data?.users) {
        setUsers(res.data.users);
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [search]);

  const toggleShopSelection = (shopId, currentModules, setter) => {
    const exists = currentModules.includes(shopId);
    if (exists && currentModules.length <= 1) return; // At least one shop must stay selected
    setter(exists ? currentModules.filter((id) => id !== shopId) : [...currentModules, shopId]);
  };

  const resetAddForm = () => {
    setName('');
    setMobileNumber('');
    setPassword('');
    setAllowedModules(['BUSINESS']);
    setPermissions({ ...DEFAULT_PERMISSIONS });
    setFormError('');
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFormError('');
    if (allowedModules.length === 0) {
      setFormError(isBn ? 'অনুগ্রহ করে অন্তত একটি দোকান নির্বাচন করুন' : 'Please select at least one shop.');
      return;
    }

    setFormLoading(true);
    try {
      const res = await userService.createUser({
        name,
        mobileNumber: mobileNumber.replace(/\D/g, ''),
        password,
        role: 'MEMBER',
        allowedModules,
        permissions
      });

      if (res.success) {
        setIsAddModalOpen(false);
        resetAddForm();
        fetchUsers();
      }
    } catch (err) {
      setFormError(err.message || 'Failed to create member account.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      await userService.toggleStatus(user._id);
      fetchUsers();
    } catch (err) {
      alert(err.message || 'Failed to toggle account status.');
    }
  };

  const handleOpenEditUser = (u) => {
    setFormError('');
    setEditingUser({
      ...u,
      allowedModules: Array.isArray(u.allowedModules) && u.allowedModules.length > 0 ? u.allowedModules : ['BUSINESS'],
      permissions: { ...DEFAULT_PERMISSIONS, ...(u.permissions || {}) },
      newPassword: ''
    });
  };

  const handleUpdatePermissions = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editingUser.allowedModules || editingUser.allowedModules.length === 0) {
      setFormError(isBn ? 'অনুগ্রহ করে অন্তত একটি দোকান নির্বাচন করুন' : 'Select at least one shop.');
      return;
    }

    setFormError('');
    setFormLoading(true);
    try {
      const payload = {
        name: editingUser.name,
        allowedModules: editingUser.allowedModules,
        permissions: editingUser.permissions
      };
      if (editingUser.newPassword && editingUser.newPassword.trim().length >= 6) {
        payload.newPassword = editingUser.newPassword.trim();
      }
      await userService.updateUser(editingUser._id, payload);
      setEditingUser(null);
      fetchUsers();
    } catch (err) {
      setFormError(err.message || 'Failed to update user.');
    } finally {
      setFormLoading(false);
    }
  };

  const renderShopAndOpsSelector = (selectedShops, onToggleShop, currentPerms, onTogglePerm) => (
    <div className="space-y-4">
      {/* Step A: Shop Assignment */}
      <div className="pt-2 border-t border-slate-100">
        <p className="text-xs font-bold text-slate-800 mb-1">
          {isBn ? '১. কোন দোকানের জন্য কর্মী যোগ করছেন? *' : '1. Which shop(s) is this staff added to? *'}
        </p>
        <p className="text-[11px] text-slate-500 mb-2.5">
          {isBn
            ? 'একটি বা একাধিক দোকান নির্বাচন করুন যেখানে এই কর্মী লগইন ও বিলিং করতে পারবেন'
            : 'Choose one or more shops where this staff member can sign in and work'}
        </p>
        <div className="grid grid-cols-1 gap-2">
          {SHOP_CONFIG.map((shop) => {
            const Icon = shop.icon;
            const isSelected = selectedShops.includes(shop.id);
            return (
              <label
                key={shop.id}
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-emerald-50/70 border-emerald-400 shadow-2xs'
                    : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onToggleShop(shop.id)}
                  className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
                />
                <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${shop.badgeClass}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900">
                    {isBn ? shop.nameBn : shop.nameEn}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isBn ? shop.descBn : shop.descEn}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Step B: Operations / Permissions per Selected Shop */}
      <div className="pt-2 border-t border-slate-100">
        <p className="text-xs font-bold text-slate-800 mb-1">
          {isBn ? '২. তিনি কী কী কাজ (Operations) করতে পারবেন?' : '2. Which operations can this staff perform?'}
        </p>
        <div className="space-y-3 mt-2">
          {SHOP_CONFIG.filter((s) => selectedShops.includes(s.id)).map((shop) => {
            const Icon = shop.icon;
            return (
              <div key={shop.id} className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 pb-1.5 border-b border-slate-200/70">
                  <Icon className="w-3.5 h-3.5 text-brand-600" />
                  <span>{isBn ? shop.nameBn : shop.nameEn}</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  {shop.operations.map((op) => (
                    <label key={op.key} className="flex items-center gap-2 text-slate-700 cursor-pointer py-0.5">
                      <input
                        type="checkbox"
                        checked={Boolean(currentPerms[op.key])}
                        onChange={(e) => onTogglePerm(op.key, e.target.checked)}
                        className="rounded text-brand-600 focus:ring-brand-500"
                      />
                      <span>{isBn ? op.labelBn : op.labelEn}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {t('users.title')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('users.subtitle')}
          </p>
        </div>
        <Button
          variant="primary"
          icon={UserPlus}
          onClick={() => {
            resetAddForm();
            setIsAddModalOpen(true);
          }}
        >
          {t('users.addUser')}
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder={t('common.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>
      </Card>

      {/* Users Table */}
      <Card>
        {loading ? (
          <LoadingSpinner />
        ) : users.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-xs">
            {t('common.noRecords')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                  <th className="py-3 px-4 font-semibold">{t('users.name')}</th>
                  <th className="py-3 px-4 font-semibold">{t('users.mobile')}</th>
                  <th className="py-3 px-4 font-semibold">{t('users.role')}</th>
                  <th className="py-3 px-4 font-semibold">{isBn ? 'দোকান সমূহ (Shops)' : 'Assigned Shops'}</th>
                  <th className="py-3 px-4 font-semibold">{t('users.permissions')}</th>
                  <th className="py-3 px-4 font-semibold">{t('users.status')}</th>
                  <th className="py-3 px-4 font-semibold text-right">{t('users.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {users.map((u) => {
                  const userShops = Array.isArray(u.allowedModules) && u.allowedModules.length > 0 ? u.allowedModules : ['BUSINESS'];
                  return (
                    <tr key={u._id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {u.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono">
                        {u.mobileNumber}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={u.role === 'ADMIN' ? 'success' : 'neutral'}>
                          {u.role}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        {u.role === 'ADMIN' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                            All Shops
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-[190px]">
                            {userShops.map((mId) => {
                              const cfg = SHOP_CONFIG.find((s) => s.id === mId);
                              return (
                                <span
                                  key={mId}
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${cfg?.badgeClass || 'bg-slate-50 text-slate-700 border-slate-200'}`}
                                >
                                  {cfg?.shortEn || mId}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {u.role === 'ADMIN' ? (
                          <span className="text-[11px] text-brand-700 font-medium flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" /> Full System Access
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {u.permissions?.canRecordSales && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-50 text-blue-700">Sales</span>
                            )}
                            {u.permissions?.canRecordPurchases && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-50 text-purple-700">Purchases</span>
                            )}
                            {u.permissions?.canViewInventory && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700">Inventory</span>
                            )}
                            {u.permissions?.canManageStockAdjustments && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-rose-50 text-rose-700">Stock Adj</span>
                            )}
                            {u.permissions?.canViewReports && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-50 text-amber-700">Reports</span>
                            )}
                            {userShops.includes('JEWELLERY') && u.permissions?.canCreateJewelleryBill && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-yellow-50 text-amber-900">Jwl Billing</span>
                            )}
                            {userShops.includes('JEWELLERY') && u.permissions?.canManageJewellery && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-950">Jwl Admin</span>
                            )}
                            {userShops.includes('RICE_TRADING') && u.permissions?.canManagePaddySales && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-orange-50 text-orange-800">Paddy Sales</span>
                            )}
                            {userShops.includes('RICE_TRADING') && u.permissions?.canProcurePaddy && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-lime-50 text-lime-800">Procurement</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>
                          {u.status === 'ACTIVE' ? (
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Active
                            </span>
                          ) : (
                            <span className="flex items-center gap-1">
                              <XCircle className="w-3 h-3" /> Inactive
                            </span>
                          )}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {u.role !== 'ADMIN' && (
                            <>
                              <button
                                onClick={() => handleOpenEditUser(u)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                                title="Edit shop & operations"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <Button
                                variant={u.status === 'ACTIVE' ? 'ghost' : 'outline'}
                                size="sm"
                                className={u.status === 'ACTIVE' ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700'}
                                onClick={() => handleToggleStatus(u)}
                              >
                                {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add New Staff Member Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={t('users.addUser')}
        subtitle={isBn ? 'কর্মীর বিবরণ, দোকান ও অনুমতি নির্বাচন করুন' : 'Select staff details, assigned shop(s), and allowed operations'}
      >
        <form onSubmit={handleCreateUser} className="space-y-4 max-h-[82vh] overflow-y-auto pr-1">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
              {formError}
            </div>
          )}

          <Input
            label={t('users.name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rahul Sen"
            required
          />

          <Input
            label={t('users.mobile')}
            type="tel"
            maxLength={10}
            icon={Phone}
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder="e.g. 9830123456"
            required
          />

          <Input
            label={t('auth.password')}
            type="password"
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Temporary password (min. 6 characters)"
            required
          />

          {renderShopAndOpsSelector(
            allowedModules,
            (shopId) => toggleShopSelection(shopId, allowedModules, setAllowedModules),
            permissions,
            (key, val) => setPermissions((prev) => ({ ...prev, [key]: val }))
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={formLoading}
            >
              {t('common.submit')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff Shop & Operations Modal */}
      {editingUser && (
        <Modal
          isOpen={Boolean(editingUser)}
          onClose={() => setEditingUser(null)}
          title={`Edit ${editingUser.name}`}
          subtitle={`Mobile: ${editingUser.mobileNumber}`}
        >
          <form onSubmit={handleUpdatePermissions} className="space-y-4 max-h-[82vh] overflow-y-auto pr-1">
            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
                {formError}
              </div>
            )}

            <Input
              label={t('users.name')}
              value={editingUser.name}
              onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
              required
            />

            <Input
              label={isBn ? 'নতুন পাসওয়ার্ড (ঐচ্ছিক)' : 'Reset Password (Optional, min 6 chars)'}
              type="password"
              icon={Lock}
              value={editingUser.newPassword || ''}
              onChange={(e) => setEditingUser({ ...editingUser, newPassword: e.target.value })}
              placeholder="Leave blank to keep existing password"
            />

            {renderShopAndOpsSelector(
              editingUser.allowedModules || ['BUSINESS'],
              (shopId) =>
                toggleShopSelection(shopId, editingUser.allowedModules || ['BUSINESS'], (nextModules) =>
                  setEditingUser((prev) => ({ ...prev, allowedModules: nextModules }))
                ),
              editingUser.permissions || {},
              (key, val) =>
                setEditingUser((prev) => ({
                  ...prev,
                  permissions: { ...prev.permissions, [key]: val }
                }))
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingUser(null)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={formLoading}
              >
                {t('common.save')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default UsersPage;

