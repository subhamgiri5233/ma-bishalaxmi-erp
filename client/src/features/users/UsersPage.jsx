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
  Phone
} from 'lucide-react';
import { userService } from '../../services/userService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';

const UsersPage = () => {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // Form states for new member
  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [permissions, setPermissions] = useState({
    canRecordPurchases: false,
    canRecordSales: true,
    canViewReports: false,
    canViewInventory: true,
    canManageStockAdjustments: false
  });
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

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormLoading(true);

    try {
      const res = await userService.createUser({
        name,
        mobileNumber: mobileNumber.replace(/\D/g, ''),
        password,
        role: 'MEMBER',
        permissions
      });

      if (res.success) {
        setIsAddModalOpen(false);
        setName('');
        setMobileNumber('');
        setPassword('');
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

  const handleUpdatePermissions = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setFormLoading(true);

    try {
      await userService.updateUser(editingUser._id, {
        name: editingUser.name,
        permissions: editingUser.permissions
      });
      setEditingUser(null);
      fetchUsers();
    } catch (err) {
      alert(err.message || 'Failed to update user.');
    } finally {
      setFormLoading(false);
    }
  };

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
          onClick={() => setIsAddModalOpen(true)}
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
                  <th className="py-3 px-4 font-semibold">{t('users.permissions')}</th>
                  <th className="py-3 px-4 font-semibold">{t('users.status')}</th>
                  <th className="py-3 px-4 font-semibold text-right">{t('users.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {users.map((u) => (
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
                        <span className="text-[11px] text-brand-700 font-medium flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> Full System Access
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {u.permissions?.canRecordSales && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-50 text-blue-700">
                              Sales
                            </span>
                          )}
                          {u.permissions?.canRecordPurchases && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-50 text-purple-700">
                              Purchases
                            </span>
                          )}
                          {u.permissions?.canViewReports && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-50 text-amber-700">
                              Reports
                            </span>
                          )}
                          {u.permissions?.canViewInventory && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700">
                              Inventory
                            </span>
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
                              onClick={() => setEditingUser(u)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                              title="Edit permissions"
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
                ))}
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
        subtitle="Staff members can log in using their 10-digit mobile number"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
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

          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-700 mb-2">
              {t('users.permissions')}
            </p>
            <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permissions.canRecordSales}
                  onChange={(e) =>
                    setPermissions({ ...permissions, canRecordSales: e.target.checked })
                  }
                  className="rounded text-brand-600 focus:ring-brand-500"
                />
                <span>{t('users.canRecordSales')}</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permissions.canRecordPurchases}
                  onChange={(e) =>
                    setPermissions({ ...permissions, canRecordPurchases: e.target.checked })
                  }
                  className="rounded text-brand-600 focus:ring-brand-500"
                />
                <span>{t('users.canRecordPurchases')}</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permissions.canViewInventory}
                  onChange={(e) =>
                    setPermissions({ ...permissions, canViewInventory: e.target.checked })
                  }
                  className="rounded text-brand-600 focus:ring-brand-500"
                />
                <span>{t('users.canViewInventory')}</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permissions.canViewReports}
                  onChange={(e) =>
                    setPermissions({ ...permissions, canViewReports: e.target.checked })
                  }
                  className="rounded text-brand-600 focus:ring-brand-500"
                />
                <span>{t('users.canViewReports')}</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permissions.canManageStockAdjustments}
                  onChange={(e) =>
                    setPermissions({ ...permissions, canManageStockAdjustments: e.target.checked })
                  }
                  className="rounded text-brand-600 focus:ring-brand-500"
                />
                <span>{t('users.canManageStockAdjustments')}</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <Button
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

      {/* Edit Permissions Modal */}
      {editingUser && (
        <Modal
          isOpen={Boolean(editingUser)}
          onClose={() => setEditingUser(null)}
          title={`Edit ${editingUser.name}`}
          subtitle={`Mobile: ${editingUser.mobileNumber}`}
        >
          <form onSubmit={handleUpdatePermissions} className="space-y-4">
            <Input
              label={t('users.name')}
              value={editingUser.name}
              onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
              required
            />

            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                {t('users.permissions')}
              </p>
              <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingUser.permissions?.canRecordSales || false}
                    onChange={(e) =>
                      setEditingUser({
                        ...editingUser,
                        permissions: {
                          ...editingUser.permissions,
                          canRecordSales: e.target.checked
                        }
                      })
                    }
                    className="rounded text-brand-600 focus:ring-brand-500"
                  />
                  <span>{t('users.canRecordSales')}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingUser.permissions?.canRecordPurchases || false}
                    onChange={(e) =>
                      setEditingUser({
                        ...editingUser,
                        permissions: {
                          ...editingUser.permissions,
                          canRecordPurchases: e.target.checked
                        }
                      })
                    }
                    className="rounded text-brand-600 focus:ring-brand-500"
                  />
                  <span>{t('users.canRecordPurchases')}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingUser.permissions?.canViewInventory || false}
                    onChange={(e) =>
                      setEditingUser({
                        ...editingUser,
                        permissions: {
                          ...editingUser.permissions,
                          canViewInventory: e.target.checked
                        }
                      })
                    }
                    className="rounded text-brand-600 focus:ring-brand-500"
                  />
                  <span>{t('users.canViewInventory')}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingUser.permissions?.canViewReports || false}
                    onChange={(e) =>
                      setEditingUser({
                        ...editingUser,
                        permissions: {
                          ...editingUser.permissions,
                          canViewReports: e.target.checked
                        }
                      })
                    }
                    className="rounded text-brand-600 focus:ring-brand-500"
                  />
                  <span>{t('users.canViewReports')}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingUser.permissions?.canManageStockAdjustments || false}
                    onChange={(e) =>
                      setEditingUser({
                        ...editingUser,
                        permissions: {
                          ...editingUser.permissions,
                          canManageStockAdjustments: e.target.checked
                        }
                      })
                    }
                    className="rounded text-brand-600 focus:ring-brand-500"
                  />
                  <span>{t('users.canManageStockAdjustments')}</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <Button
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

