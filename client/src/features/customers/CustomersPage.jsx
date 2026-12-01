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
  Printer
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

  // Add Customer Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    mobileNumber: '',
    address: '',
    notes: ''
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

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!formData.name.trim()) {
      setFormError(i18n.language === 'bn' ? 'গ্রাহকের নাম আবশ্যক' : 'Customer name is required');
      return;
    }

    try {
      setFormLoading(true);
      const res = await customerService.createCustomer({ ...formData, businessModule: 'BUSINESS' });
      if (res.success) {
        setIsAddModalOpen(false);
        setFormData({ name: '', mobileNumber: '', address: '', notes: '' });
        fetchCustomers();
      }
    } catch (err) {
      setFormError(err.message || 'Failed to create customer');
    } finally {
      setFormLoading(false);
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
        <Button onClick={() => setIsAddModalOpen(true)} variant="primary" icon={Plus}>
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
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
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

                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-600">
                            <span>{i18n.language === 'bn' ? 'খাতা' : 'Ledger'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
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

      {/* Add Customer Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={i18n.language === 'bn' ? 'নতুন গ্রাহক যোগ করুন' : 'Add New Customer'}
      >
        <form onSubmit={handleCreateCustomer} className="space-y-4">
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
            <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {i18n.language === 'bn' ? 'গ্রাহক সংরক্ষণ করুন' : 'Save Customer'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CustomersPage;

