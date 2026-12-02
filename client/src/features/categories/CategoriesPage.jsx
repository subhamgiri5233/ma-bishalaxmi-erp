import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Layers,
  Plus,
  Search,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Edit2,
  RefreshCw,
  Archive,
  Package,
  Trash2
} from 'lucide-react';
import { categoryService } from '../../services/categoryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const UNIT_OPTIONS = [
  'Bag',
  'Piece',
  'KG',
  'Litre',
  'CFT',
  'Packet',
  'Box',
  'Tin',
  'Quintal',
  'Ton',
  'Truck'
];

const CategoriesPage = () => {
  const { t, i18n } = useTranslation();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form fields (Category name is primary, no manual code needed)
  const [formData, setFormData] = useState({
    name: '',
    unit: 'Bag',
    secondaryUnit: '',
    conversionFactor: 1,
    minimumStockAlert: 10,
    description: ''
  });

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;

      const res = await categoryService.getCategories(params);
      if (res.success && res.data?.categories) {
        setCategories(res.data.categories);
      }
    } catch (err) {
      console.error('Failed to fetch categories:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, [search, statusFilter]);

  const handleOpenAdd = () => {
    setFormData({
      name: '',
      unit: 'Bag',
      secondaryUnit: '',
      conversionFactor: 1,
      minimumStockAlert: 10,
      description: ''
    });
    setErrorMsg('');
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (cat) => {
    setSelectedCategory(cat);
    setFormData({
      name: cat.name,
      unit: cat.unit || 'Bag',
      secondaryUnit: cat.secondaryUnit || '',
      conversionFactor: cat.conversionFactor || 1,
      minimumStockAlert: cat.minimumStockAlert ?? 10,
      description: cat.description || ''
    });
    setErrorMsg('');
    setIsEditModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setErrorMsg(i18n.language === 'bn' ? 'ক্যাটাগরির নাম আবশ্যক' : 'Category name is required');
      return;
    }

    try {
      setSubmitting(true);
      await categoryService.createCategory({
        name: trimmedName,
        unit: formData.unit || 'Bag',
        minimumStockAlert: Number(formData.minimumStockAlert) || 0,
        description: formData.description?.trim() || '',
        secondaryUnit: formData.secondaryUnit || '',
        conversionFactor: formData.secondaryUnit ? Number(formData.conversionFactor) || 1 : 1
      });
      setIsAddModalOpen(false);
      fetchCategories();
    } catch (err) {
      setErrorMsg(err.message || (i18n.language === 'bn' ? 'ক্যাটাগরি তৈরি ব্যর্থ হয়েছে' : 'Failed to create category'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedCategory) return;
    setErrorMsg('');
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setErrorMsg(i18n.language === 'bn' ? 'ক্যাটাগরির নাম আবশ্যক' : 'Category name is required');
      return;
    }

    try {
      setSubmitting(true);
      await categoryService.updateCategory(selectedCategory._id, {
        name: trimmedName,
        unit: formData.unit || 'Bag',
        secondaryUnit: formData.secondaryUnit || '',
        conversionFactor: formData.secondaryUnit ? Number(formData.conversionFactor) || 1 : 1,
        minimumStockAlert: Number(formData.minimumStockAlert) || 0,
        description: formData.description?.trim() || ''
      });
      setIsEditModalOpen(false);
      fetchCategories();
    } catch (err) {
      setErrorMsg(err.message || (i18n.language === 'bn' ? 'ক্যাটাগরি আপডেট ব্যর্থ হয়েছে' : 'Failed to update category'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (cat) => {
    try {
      const res = await categoryService.toggleStatus(cat._id);
      if (res.success) {
        fetchCategories();
      }
    } catch (err) {
      alert(err.message || (i18n.language === 'bn' ? 'ক্যাটাগরির স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে' : 'Failed to change category status'));
    }
  };

  const handleDeleteCategory = async (force = false) => {
    if (!deletingCategory) return;
    try {
      setDeleteLoading(true);
      await categoryService.deleteCategory(deletingCategory._id, force);
      setDeletingCategory(null);
      fetchCategories();
    } catch (err) {
      alert(err.message || (i18n.language === 'bn' ? 'ক্যাটাগরি মোছা ব্যর্থ হয়েছে' : 'Failed to delete category'));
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
            <Layers className="w-6 h-6 text-brand-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'ক্যাটাগরি ও পণ্য ইউনিট ব্যবস্থাপনা' : 'Category & Inventory Units'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'ব্যবসায়িক পণ্য ক্যাটাগরি, পরিমাপের ইউনিট ও ন্যূনতম স্টক সতর্কতা নিয়ন্ত্রণ করুন'
              : 'Manage primary business categories, measurement units, and minimum stock alerts'}
          </p>
        </div>
        <Button onClick={handleOpenAdd} variant="primary" icon={Plus}>
          {i18n.language === 'bn' ? 'নতুন ক্যাটাগরি যোগ করুন' : 'Add Category'}
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="w-full sm:w-80">
            <Input
              icon={Search}
              placeholder={i18n.language === 'bn' ? 'ক্যাটাগরি বা কোড খুঁজুন...' : 'Search categories or code...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">{i18n.language === 'bn' ? 'সকল স্ট্যাটাস' : 'All Status'}</option>
              <option value="ACTIVE">{i18n.language === 'bn' ? 'সক্রিয়' : 'Active'}</option>
              <option value="INACTIVE">{i18n.language === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive'}</option>
            </select>
            <Button variant="outline" size="sm" onClick={fetchCategories} icon={RefreshCw}>
              {i18n.language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Category Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ক্যাটাগরির নাম' : 'Category Name'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'পরিমাপের ইউনিট' : 'Unit of Measure'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'বর্তমান স্টক' : 'Current Stock'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'সতর্কতা সীমা' : 'Min Alert'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'গড় ক্রয়মূল্য' : 'Avg Cost (WAC)'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'স্টক মূল্য' : 'Stock Value'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">{i18n.language === 'bn' ? 'পদক্ষেপ' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                    {i18n.language === 'bn' ? 'লোড হচ্ছে...' : 'Loading categories...'}
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <Package className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    {i18n.language === 'bn' ? 'কোনো ক্যাটাগরি পাওয়া যায়নি' : 'No categories found.'}
                  </td>
                </tr>
              ) : (
                categories.map((cat) => {
                  const isLow = (cat.currentStock || 0) <= (cat.minimumStockAlert || 10);
                  return (
                    <tr key={cat._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {cat.name}
                        {cat.description && (
                          <div className="text-xs font-normal text-slate-400 truncate max-w-xs">{cat.description}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                          {cat.unit}
                        </span>
                        {cat.secondaryUnit && cat.secondaryUnit !== cat.unit && (
                          <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
                            1 {cat.secondaryUnit} = {cat.conversionFactor || 1} {cat.unit}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isLow ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {cat.currentStock || 0} {cat.unit}
                          {isLow && <AlertTriangle className="w-3.5 h-3.5" title="Low Stock Alert" />}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-xs">
                        {cat.minimumStockAlert} {cat.unit}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">₹{(cat.averagePurchaseRate || 0).toFixed(2)}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        ₹{(cat.stockValuation || (cat.currentStock || 0) * (cat.averagePurchaseRate || 0)).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(cat)}
                          title="Click to toggle Active/Inactive"
                          className="cursor-pointer"
                        >
                          <Badge variant={cat.status === 'ACTIVE' ? 'success' : 'default'}>
                            {cat.status === 'ACTIVE' ? (i18n.language === 'bn' ? 'সক্রিয়' : 'Active') : (i18n.language === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive')}
                          </Badge>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(cat)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCategory(cat)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete Category"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* Add Category Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={i18n.language === 'bn' ? 'নতুন ক্যাটাগরি তৈরি করুন' : 'Add New Category'}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {errorMsg && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {errorMsg}
            </div>
          )}
          <Input
            label={i18n.language === 'bn' ? 'ক্যাটাগরির নাম' : 'Category Name'}
            placeholder="e.g. Cement, Mustard Oil, Rice, It/Bricks, Sand"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            autoFocus
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'পরিমাপের ইউনিট *' : 'Unit of Measure *'}
              </label>
              <select
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <Input
              type="number"
              min="0"
              label={i18n.language === 'bn' ? 'ন্যূনতম স্টক সতর্কতা' : 'Min Stock Alert'}
              value={formData.minimumStockAlert}
              onChange={(e) => setFormData({ ...formData, minimumStockAlert: Number(e.target.value) })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'বিকল্প ইউনিট (ঐচ্ছিক, যেমন CFT/Bag)' : 'Alternate Unit (Optional, e.g. CFT/Bag)'}
              </label>
              <select
                value={formData.secondaryUnit}
                onChange={(e) => {
                  const sec = e.target.value;
                  setFormData({
                    ...formData,
                    secondaryUnit: sec,
                    conversionFactor: sec ? formData.conversionFactor || 1 : 1
                  });
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="">{i18n.language === 'bn' ? 'কোনটিই নয়' : 'None (Single Unit)'}</option>
                {UNIT_OPTIONS.filter((u) => u !== formData.unit).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            {formData.secondaryUnit && (
              <Input
                type="number"
                step="any"
                min="0.001"
                label={
                  i18n.language === 'bn'
                    ? `১ ${formData.secondaryUnit} = কত ${formData.unit}?`
                    : `1 ${formData.secondaryUnit} = ? ${formData.unit}`
                }
                value={formData.conversionFactor}
                onChange={(e) => setFormData({ ...formData, conversionFactor: e.target.value })}
              />
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              placeholder="e.g. 50kg bags, Ultratech / ACC"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {i18n.language === 'bn' ? 'সংরক্ষণ করুন' : 'Save Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Category Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={i18n.language === 'bn' ? 'ক্যাটাগরি সম্পাদনা করুন' : 'Edit Category'}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          {errorMsg && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {errorMsg}
            </div>
          )}
          <Input
            label={i18n.language === 'bn' ? 'ক্যাটাগরির নাম' : 'Category Name'}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'পরিমাপের ইউনিট *' : 'Unit of Measure *'}
              </label>
              <select
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <Input
              type="number"
              min="0"
              label={i18n.language === 'bn' ? 'ন্যূনতম স্টক সতর্কতা' : 'Min Stock Alert'}
              value={formData.minimumStockAlert}
              onChange={(e) => setFormData({ ...formData, minimumStockAlert: Number(e.target.value) })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'বিকল্প ইউনিট (ঐচ্ছিক, যেমন CFT/Bag)' : 'Alternate Unit (Optional, e.g. CFT/Bag)'}
              </label>
              <select
                value={formData.secondaryUnit}
                onChange={(e) => {
                  const sec = e.target.value;
                  setFormData({
                    ...formData,
                    secondaryUnit: sec,
                    conversionFactor: sec ? formData.conversionFactor || 1 : 1
                  });
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="">{i18n.language === 'bn' ? 'কোনটিই নয়' : 'None (Single Unit)'}</option>
                {UNIT_OPTIONS.filter((u) => u !== formData.unit).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            {formData.secondaryUnit && (
              <Input
                type="number"
                step="any"
                min="0.001"
                label={
                  i18n.language === 'bn'
                    ? `১ ${formData.secondaryUnit} = কত ${formData.unit}?`
                    : `1 ${formData.secondaryUnit} = ? ${formData.unit}`
                }
                value={formData.conversionFactor}
                onChange={(e) => setFormData({ ...formData, conversionFactor: e.target.value })}
              />
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'বিবরণ' : 'Description'}
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsEditModalOpen(false)}>
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {i18n.language === 'bn' ? 'আপডেট করুন' : 'Update Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Category Confirmation Modal */}
      {deletingCategory && (
        <Modal
          isOpen={Boolean(deletingCategory)}
          onClose={() => setDeletingCategory(null)}
          title={i18n.language === 'bn' ? 'ক্যাটাগরি মুছে ফেলা নিশ্চিতকরণ' : 'Delete Category Confirmation'}
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs leading-relaxed space-y-2">
              <div className="font-bold text-sm flex items-center gap-1.5 text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {i18n.language === 'bn'
                    ? `আপনি কি নিশ্চিত যে "${deletingCategory.name}" ক্যাটাগরি মুছে ফেলতে চান?`
                    : `Are you sure you want to delete category "${deletingCategory.name}"?`}
                </span>
              </div>
              <p className="text-slate-600">
                {i18n.language === 'bn'
                  ? 'এই ক্যাটাগরিটি সিস্টেম থেকে স্থায়ীভাবে মুছে যাবে।'
                  : 'This category will be permanently removed from the business system.'}
              </p>
              {deletingCategory.currentStock > 0 && (
                <div className="mt-2 p-2 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 font-semibold">
                  {i18n.language === 'bn'
                    ? `সতর্কতা: এই ক্যাটাগরিতে বর্তমানে ${deletingCategory.currentStock} ${deletingCategory.unit} স্টক মজুদ রয়েছে (মূল্য: ₹${(
                        (deletingCategory.currentStock || 0) * (deletingCategory.averagePurchaseRate || 0)
                      ).toFixed(2)})। মুছে ফেললে স্টক তথ্য মুছে যাবে।`
                    : `Notice: This category currently holds ${deletingCategory.currentStock} ${deletingCategory.unit} in stock balance (valuation: ₹${(
                        (deletingCategory.currentStock || 0) * (deletingCategory.averagePurchaseRate || 0)
                      ).toFixed(2)}). Confirm to force delete.`}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDeletingCategory(null)}>
                {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={deleteLoading}
                onClick={() => handleDeleteCategory(true)}
              >
                {i18n.language === 'bn' ? 'স্থায়ীভাবে মুছে ফেলুন' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default CategoriesPage;

