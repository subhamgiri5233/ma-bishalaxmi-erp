import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Plus,
  Search,
  Phone,
  ArrowRight,
  RefreshCw,
  Wallet,
  CheckCircle,
  FileText,
  Printer,
  Edit2,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { customerService } from '../../services/customerService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';
import CustomerBillingPrintModal from './CustomerBillingPrintModal';

const CustomersPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [hasDueOnly, setHasDueOnly] = useState(false);
  const [summary, setSummary] = useState({ totalDueSum: 0, totalSalesSum: 0, totalPaidSum: 0 });

  // Print Statement Modal State
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [selectedCustomerForPrint, setSelectedCustomerForPrint] = useState(null);

  // Add / Edit / Delete Customer Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteNeedsForce, setDeleteNeedsForce] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    mobileNumber: '',
    address: '',
    notes: '',
    status: 'ACTIVE'
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const params = { businessModule: 'BUSINESS' };
      if (search) params.search = search;
      if (hasDueOnly) params.hasDue = true;

      const res = await customerService.getCustomers(params);
      if (res.success && res.data) {
        setCustomers(res.data.customers || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch customers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [search, hasDueOnly]);

  const handleOpenAddModal = () => {
    setEditingCustomer(null);
    setFormData({ name: '', mobileNumber: '', address: '', notes: '', status: 'ACTIVE' });
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (customer, e) => {
    if (e) e.stopPropagation();
    setEditingCustomer(customer);
    setFormData({
      name: customer.name || '',
      mobileNumber: customer.mobileNumber || '',
      address: customer.address || '',
      notes: customer.notes || '',
      status: customer.status || 'ACTIVE'
    });
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!formData.name.trim()) {
      setFormError(i18n.language === 'bn' ? 'গ্রাহকের নাম আবশ্যক' : 'Customer name is required');
      return;
    }

    try {
      setFormLoading(true);
      const res = editingCustomer
        ? await customerService.updateCustomer(editingCustomer._id, formData)
        : await customerService.createCustomer({ ...formData, businessModule: 'BUSINESS' });
      if (res.success) {
        setIsAddModalOpen(false);
        setEditingCustomer(null);
        setFormData({ name: '', mobileNumber: '', address: '', notes: '', status: 'ACTIVE' });
        fetchCustomers();
      }
    } catch (err) {
      setFormError(err.message || (editingCustomer ? 'Failed to update customer' : 'Failed to create customer'));
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteCustomer = async (force = false) => {
    if (!deletingCustomer) return;
    try {
      setDeleteLoading(true);
      setDeleteError('');
      await customerService.deleteCustomer(deletingCustomer._id, force);
      setDeletingCustomer(null);
      setDeleteNeedsForce(false);
      fetchCustomers();
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete customer');
      if (err.error === 'CUSTOMER_HAS_TRANSACTIONS' || err.hasTransactions || err.response?.data?.hasTransactions) {
        setDeleteNeedsForce(true);
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-brand-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'গ্রাহক ও খাতা ব্যবস্থাপনা (Customers)' : 'Customer Management'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'গ্রাহক প্রোফাইল, মোট বিক্রয় ও বকেয়া বাকি (খাতা) হিসাব পর্যবেক্ষণ করুন'
              : 'Customer accounts directory, lifetime sales, and running due khata ledger'}
          </p>
        </div>
        <Button onClick={handleOpenAddModal} variant="primary" icon={Plus}>
          {i18n.language === 'bn' ? 'নতুন গ্রাহক যোগ করুন' : 'Add Customer'}
        </Button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট গ্রাহক বাকি (Customer Dues)' : 'Total Outstanding Debt (Due)'}
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-1">₹{summary.totalDueSum.toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-brand-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'গ্রাহকদের মোট বিক্রয়' : 'Lifetime Sales to Customers'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">₹{summary.totalSalesSum.toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট সংগৃহীত পেমেন্ট' : 'Total Payments Collected'}
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">₹{summary.totalPaidSum.toLocaleString('en-IN')}</div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="w-full sm:w-96">
            <Input
              icon={Search}
              placeholder={i18n.language === 'bn' ? 'গ্রাহকের নাম, মোবাইল বা ID খুঁজুন...' : 'Search by name, mobile, customer ID...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setHasDueOnly(!hasDueOnly)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                hasDueOnly
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {hasDueOnly
                ? (i18n.language === 'bn' ? '✓ কেবল বাকি রয়েছে' : '✓ Showing Debtors Only')
                : (i18n.language === 'bn' ? 'বাকিদার ফিল্টার' : 'Filter Due Balance')}
            </button>
            <Button variant="outline" size="sm" onClick={fetchCustomers} icon={RefreshCw}>
              {i18n.language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Customers Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'গ্রাহক আইডি' : 'Customer ID'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'নাম' : 'Name'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোবাইল' : 'Mobile'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ঠিকানা' : 'Address'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট বিক্রয়' : 'Total Purchases'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট পরিশোধ' : 'Total Paid'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'বর্তমান বাকি' : 'Outstanding Due'}</th>
                <th className="py-3.5 px-4 text-right">{i18n.language === 'bn' ? 'বিলিং ও প্রোফাইল' : 'Billing & Ledger'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                    {i18n.language === 'bn' ? 'লোড হচ্ছে...' : 'Loading customers...'}
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    {i18n.language === 'bn' ? 'কোনো গ্রাহকের তথ্য পাওয়া যায়নি' : 'No customers found.'}
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const hasDue = (c.outstandingBalance || 0) > 0;
                  return (
                    <tr
                      key={c._id}
                      onClick={() => navigate(`/customers/${c._id}`)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-medium text-slate-700 text-xs">{c.customerId}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                      <td className="py-3 px-4 text-slate-600 text-xs">
                        {c.mobileNumber || '-'}
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-xs truncate max-w-xs">{c.address || '-'}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        ₹{(c.totalPurchasesAmount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-medium text-emerald-700">
                        ₹{(c.totalAmountPaid || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        {hasDue ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            ₹{(c.outstandingBalance || 0).toLocaleString('en-IN')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-medium">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                            <span>{i18n.language === 'bn' ? 'বাকি নেই' : 'Zero Due'}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCustomerForPrint(c);
                              setPrintModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-brand-50 text-brand-700 hover:bg-brand-100 border border-brand-200 transition-colors shadow-2xs"
                            title={i18n.language === 'bn' ? 'গ্রাহকের সম্পূর্ণ বিলিং বিবরণী প্রিন্ট করুন' : 'Print Customer Billing Details'}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{i18n.language === 'bn' ? 'প্রিন্ট বিল' : 'Print Bill'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleOpenEditModal(c, e)}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-colors"
                            title={i18n.language === 'bn' ? 'গ্রাহক এডিট করুন' : 'Edit Customer'}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteError('');
                              setDeleteNeedsForce(false);
                              setDeletingCustomer(c);
                            }}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                            title={i18n.language === 'bn' ? 'গ্রাহক ডিলিট করুন' : 'Delete Customer'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/customers/${c._id}`);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-600 ml-1"
                          >
                            <span>{i18n.language === 'bn' ? 'খাতা' : 'Ledger'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Customer Billing & Statement Print Modal */}
      <CustomerBillingPrintModal
        isOpen={printModalOpen}
        onClose={() => {
          setPrintModalOpen(false);
          setSelectedCustomerForPrint(null);
        }}
        customerId={selectedCustomerForPrint?._id}
        initialCustomer={selectedCustomerForPrint}
      />

      {/* Add / Edit Customer Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingCustomer(null);
        }}
        title={
          editingCustomer
            ? (i18n.language === 'bn' ? `গ্রাহক সম্পাদনা — ${editingCustomer.name}` : `Edit Customer — ${editingCustomer.name}`)
            : (i18n.language === 'bn' ? 'নতুন গ্রাহক যোগ করুন' : 'Add New Customer')
        }
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {formError}
            </div>
          )}
          <Input
            label={i18n.language === 'bn' ? 'গ্রাহকের পুরো নাম *' : 'Full Name *'}
            placeholder="e.g. Rahul Das"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            autoFocus
          />
          <Input
            label={i18n.language === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
            placeholder="e.g. 9830112233"
            value={formData.mobileNumber}
            onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'ঠিকানা' : 'Address'}
            </label>
            <textarea
              rows={2}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              placeholder="e.g. Rakshaskhali, Pathar Pratima"
            />
          </div>
          {editingCustomer && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'অ্যাকাউন্ট স্ট্যাটাস' : 'Account Status'}
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="ACTIVE">{i18n.language === 'bn' ? 'সক্রিয় (Active)' : 'Active'}</option>
                <option value="INACTIVE">{i18n.language === 'bn' ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive'}</option>
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'নোট / মন্তব্য (ঐচ্ছিক)' : 'Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingCustomer(null);
              }}
            >
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingCustomer
                ? (i18n.language === 'bn' ? 'গ্রাহক আপডেট করুন' : 'Update Customer')
                : (i18n.language === 'bn' ? 'গ্রাহক সংরক্ষণ করুন' : 'Save Customer')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Customer Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingCustomer)}
        onClose={() => !deleteLoading && setDeletingCustomer(null)}
        title={i18n.language === 'bn' ? 'গ্রাহক ডিলিট নিশ্চিত করুন' : 'Delete Customer'}
      >
        {deletingCustomer && (
          <div className="space-y-4">
            {deleteError && (
              <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-800 rounded-lg space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{deleteError}</span>
                </div>
                {deleteNeedsForce && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    loading={deleteLoading}
                    onClick={() => handleDeleteCustomer(true)}
                  >
                    {i18n.language === 'bn' ? 'তবুও ডিলিট করুন (Force Delete)' : 'Confirm Force Delete'}
                  </Button>
                )}
              </div>
            )}

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 space-y-1">
              <div>
                {i18n.language === 'bn'
                  ? `আপনি কি নিশ্চিতভাবে "${deletingCustomer.name}" (${deletingCustomer.customerId || ''}) ডিলিট করতে চান?`
                  : `Are you sure you want to permanently delete "${deletingCustomer.name}" (${deletingCustomer.customerId || ''})?`}
              </div>
              {deletingCustomer.outstandingBalance > 0 && (
                <div className="font-bold text-rose-700">
                  {i18n.language === 'bn'
                    ? `সতর্কতা: বর্তমান বাকি ₹${Number(deletingCustomer.outstandingBalance).toLocaleString('en-IN')}`
                    : `Warning: Outstanding due balance is ₹${Number(deletingCustomer.outstandingBalance).toLocaleString('en-IN')}`}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDeletingCustomer(null)} disabled={deleteLoading}>
                {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button type="button" variant="danger" loading={deleteLoading} onClick={() => handleDeleteCustomer(false)}>
                {i18n.language === 'bn' ? 'হ্যাঁ, ডিলিট করুন' : 'Delete Customer'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default CustomersPage;

