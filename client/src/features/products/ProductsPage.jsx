import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Package,
  Layers,
  Plus,
  Search,
  Filter,
  Edit2,
  CheckCircle2,
  XCircle,
  AlertTriangle
} from 'lucide-react';
import { productService } from '../../services/productService';
import { categoryService } from '../../services/categoryService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';

const UNIT_OPTIONS = ['kg', 'gram', 'litre', 'ml', 'piece', 'packet', 'box'];

const ProductsPage = () => {
  const { t, i18n } = useTranslation();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [activeTab, setActiveTab] = useState('products'); // 'products' | 'categories'

  // Products state
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockStatusFilter, setStockStatusFilter] = useState('');

  // Category state
  const [categorySearch, setCategorySearch] = useState('');

  // Product Modals
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Category Modals
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);

  // Form states - Product
  const [prodName, setProdName] = useState('');
  const [prodCode, setProdCode] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodUnit, setProdUnit] = useState('piece');
  const [prodMinStock, setProdMinStock] = useState(10);
  const [prodSellingRate, setProdSellingRate] = useState(0);
  const [prodDescription, setProdDescription] = useState('');
  const [prodError, setProdError] = useState('');
  const [prodLoading, setProdLoading] = useState(false);

  // Form states - Category
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catDescription, setCatDescription] = useState('');
  const [catError, setCatError] = useState('');
  const [catLoading, setCatLoading] = useState(false);

  // Fetch Categories
  const fetchCategories = async () => {
    try {
      const res = await categoryService.getCategories({ search: categorySearch });
      if (res.success && res.data?.categories) {
        setCategories(res.data.categories);
        if (!prodCategory && res.data.categories.length > 0) {
          setProdCategory(res.data.categories[0]._id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch categories:', err);
    }
  };

  // Fetch Products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await productService.getProducts({
        search: productSearch,
        categoryId: categoryFilter || undefined,
        stockStatus: stockStatusFilter || undefined,
        limit: 100
      });
      if (res.success && res.data?.products) {
        setProducts(res.data.products);
      }
    } catch (err) {
      console.error('Failed to fetch products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, [categorySearch]);

  useEffect(() => {
    fetchProducts();
  }, [productSearch, categoryFilter, stockStatusFilter]);

  // Handle Add Product Submit
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setProdError('');
    setProdLoading(true);

    try {
      const res = await productService.createProduct({
        name: prodName,
        productCode: prodCode,
        categoryId: prodCategory,
        unit: prodUnit,
        minimumStockLevel: Number(prodMinStock),
        sellingRate: Number(prodSellingRate),
        description: prodDescription
      });

      if (res.success) {
        setIsAddProductModalOpen(false);
        setProdName('');
        setProdCode('');
        setProdDescription('');
        fetchProducts();
      }
    } catch (err) {
      setProdError(err.message || 'Failed to create product.');
    } finally {
      setProdLoading(false);
    }
  };

  // Handle Edit Product Submit
  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    setProdError('');
    setProdLoading(true);

    try {
      const res = await productService.updateProduct(editingProduct._id, {
        name: editingProduct.name,
        categoryId: editingProduct.categoryId?._id || editingProduct.categoryId,
        unit: editingProduct.unit,
        minimumStockLevel: Number(editingProduct.minimumStockLevel),
        sellingRate: Number(editingProduct.sellingRate),
        description: editingProduct.description
      });

      if (res.success) {
        setEditingProduct(null);
        fetchProducts();
      }
    } catch (err) {
      setProdError(err.message || 'Failed to update product.');
    } finally {
      setProdLoading(false);
    }
  };

  // Toggle Product Status
  const handleToggleProductStatus = async (product) => {
    try {
      await productService.toggleStatus(product._id);
      fetchProducts();
    } catch (err) {
      alert(err.message || 'Failed to toggle product status.');
    }
  };

  // Handle Add Category Submit
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setCatError('');
    setCatLoading(true);

    try {
      const res = await categoryService.createCategory({
        name: catName,
        code: catCode,
        description: catDescription
      });

      if (res.success) {
        setIsAddCategoryModalOpen(false);
        setCatName('');
        setCatCode('');
        setCatDescription('');
        fetchCategories();
      }
    } catch (err) {
      setCatError(err.message || 'Failed to create category.');
    } finally {
      setCatLoading(false);
    }
  };

  // Handle Edit Category Submit
  const handleUpdateCategory = async (e) => {
    e.preventDefault();
    if (!editingCategory) return;
    setCatError('');
    setCatLoading(true);

    try {
      const res = await categoryService.updateCategory(editingCategory._id, {
        name: editingCategory.name,
        description: editingCategory.description
      });

      if (res.success) {
        setEditingCategory(null);
        fetchCategories();
      }
    } catch (err) {
      setCatError(err.message || 'Failed to update category.');
    } finally {
      setCatLoading(false);
    }
  };

  // Toggle Category Status
  const handleToggleCategoryStatus = async (cat) => {
    try {
      await categoryService.toggleStatus(cat._id);
      fetchCategories();
    } catch (err) {
      alert(err.message || 'Failed to toggle category status.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {t('products.title')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('products.subtitle')}
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2">
            {activeTab === 'products' ? (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => setIsAddProductModalOpen(true)}
              >
                {t('products.addProduct')}
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => setIsAddCategoryModalOpen(true)}
              >
                {t('products.addCategory')}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Tabs Selection: Products vs Categories */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('products')}
          className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'products'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>{t('products.tabProducts')}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-600 font-bold">
            {products.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('categories')}
          className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'categories'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{t('products.tabCategories')}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-600 font-bold">
            {categories.length}
          </span>
        </button>
      </div>

      {/* TAB 1: PRODUCTS TABLE & FILTERS */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <Card className="p-4">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder={t('products.searchPlaceholder')}
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>

              {/* Category Filter */}
              <div className="w-full md:w-52">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">{t('products.filterByCategory')}</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Stock Status Filter */}
              <div className="w-full md:w-44">
                <select
                  value={stockStatusFilter}
                  onChange={(e) => setStockStatusFilter(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">All Stock Statuses</option>
                  <option value="IN_STOCK">{t('products.status.inStock')}</option>
                  <option value="LOW_STOCK">{t('products.status.lowStock')}</option>
                  <option value="OUT_OF_STOCK">{t('products.status.outOfStock')}</option>
                </select>
              </div>
            </div>
          </Card>

          {/* Products Table */}
          <Card>
            {loading ? (
              <LoadingSpinner />
            ) : products.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                {t('common.noRecords')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                      <th className="py-3 px-4 font-semibold">{t('products.fields.name')}</th>
                      <th className="py-3 px-4 font-semibold">{t('products.fields.code')}</th>
                      <th className="py-3 px-4 font-semibold">{t('products.fields.category')}</th>
                      <th className="py-3 px-4 font-semibold">{t('products.fields.unit')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('products.fields.currentStock')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('products.fields.avgCost')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('products.fields.sellingRate')}</th>
                      <th className="py-3 px-4 font-semibold text-center">{t('products.fields.status')}</th>
                      {isAdmin && <th className="py-3 px-4 font-semibold text-right">{t('common.actions')}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {products.map((p) => {
                      const isLowStock = p.currentStock > 0 && p.currentStock <= p.minimumStockLevel;
                      const isOutOfStock = p.currentStock <= 0;

                      return (
                        <tr key={p._id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {p.name}
                          </td>
                          <td className="py-3 px-4 text-slate-500 font-mono">
                            {p.productCode}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                              {p.categoryId?.name || '-'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 uppercase font-mono text-[11px]">
                            {p.unit}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1 font-semibold">
                              {isOutOfStock ? (
                                <Badge variant="danger" size="sm">
                                  0 {p.unit}
                                </Badge>
                              ) : isLowStock ? (
                                <Badge variant="warning" size="sm" className="flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                                  <span>{p.currentStock} {p.unit}</span>
                                </Badge>
                              ) : (
                                <Badge variant="success" size="sm">
                                  {p.currentStock} {p.unit}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600">
                            ₹{p.averagePurchaseRate?.toFixed(2) || '0.00'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900">
                            ₹{p.sellingRate?.toFixed(2) || '0.00'}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <Badge variant={p.status === 'ACTIVE' ? 'success' : 'neutral'}>
                              {p.status === 'ACTIVE' ? t('products.status.active') : t('products.status.inactive')}
                            </Badge>
                          </td>
                          {isAdmin && (
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => setEditingProduct(p)}
                                  className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                                  title={t('common.edit')}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className={p.status === 'ACTIVE' ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700'}
                                  onClick={() => handleToggleProductStatus(p)}
                                >
                                  {p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                                </Button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: CATEGORIES TABLE */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder={t('products.searchCategoryPlaceholder')}
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </Card>

          <Card>
            {categories.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                {t('common.noRecords')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                      <th className="py-3 px-4 font-semibold">Category Name</th>
                      <th className="py-3 px-4 font-semibold">Category Code</th>
                      <th className="py-3 px-4 font-semibold">Description</th>
                      <th className="py-3 px-4 font-semibold text-center">Active Products</th>
                      <th className="py-3 px-4 font-semibold text-center">{t('products.fields.status')}</th>
                      {isAdmin && <th className="py-3 px-4 font-semibold text-right">{t('common.actions')}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {categories.map((c) => (
                      <tr key={c._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {c.name}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {c.code}
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">
                          {c.description || '-'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-brand-50 text-brand-700">
                            {c.productCount || 0}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge variant={c.status === 'ACTIVE' ? 'success' : 'neutral'}>
                            {c.status === 'ACTIVE' ? t('products.status.active') : t('products.status.inactive')}
                          </Badge>
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => setEditingCategory(c)}
                                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                                title={t('common.edit')}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className={c.status === 'ACTIVE' ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700'}
                                onClick={() => handleToggleCategoryStatus(c)}
                              >
                                {c.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* MODAL 1: ADD PRODUCT */}
      <Modal
        isOpen={isAddProductModalOpen}
        onClose={() => setIsAddProductModalOpen(false)}
        title={t('products.addProduct')}
        subtitle="Catalog new SKU with measurement units and reorder thresholds"
      >
        <form onSubmit={handleCreateProduct} className="space-y-4">
          {prodError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
              {prodError}
            </div>
          )}

          <Input
            label={t('products.fields.name')}
            value={prodName}
            onChange={(e) => setProdName(e.target.value)}
            placeholder="e.g. Miniket Rice (50kg Bag)"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={t('products.fields.code')}
              value={prodCode}
              onChange={(e) => setProdCode(e.target.value.toUpperCase())}
              placeholder="e.g. RICE-MIN-50"
              required
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t('products.fields.category')} <span className="text-red-500">*</span>
              </label>
              <select
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t('products.fields.unit')} <span className="text-red-500">*</span>
              </label>
              <select
                value={prodUnit}
                onChange={(e) => setProdUnit(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500 uppercase font-mono"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label={t('products.fields.minStock')}
              type="number"
              min={0}
              value={prodMinStock}
              onChange={(e) => setProdMinStock(Number(e.target.value))}
              required
            />

            <Input
              label={t('products.fields.sellingRate')}
              type="number"
              step="any"
              min={0}
              value={prodSellingRate}
              onChange={(e) => setProdSellingRate(Number(e.target.value))}
            />
          </div>

          <Input
            label={t('products.fields.description')}
            value={prodDescription}
            onChange={(e) => setProdDescription(e.target.value)}
            placeholder="Optional specifications..."
          />

          <div className="flex justify-end gap-2 pt-3">
            <Button
              variant="outline"
              onClick={() => setIsAddProductModalOpen(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={prodLoading}
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: EDIT PRODUCT */}
      {editingProduct && (
        <Modal
          isOpen={Boolean(editingProduct)}
          onClose={() => setEditingProduct(null)}
          title={t('products.editProduct')}
          subtitle={`SKU: ${editingProduct.productCode}`}
        >
          <form onSubmit={handleUpdateProduct} className="space-y-4">
            {prodError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
                {prodError}
              </div>
            )}

            <Input
              label={t('products.fields.name')}
              value={editingProduct.name}
              onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('products.fields.category')}
                </label>
                <select
                  value={editingProduct.categoryId?._id || editingProduct.categoryId}
                  onChange={(e) => setEditingProduct({ ...editingProduct, categoryId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('products.fields.unit')}
                </label>
                <select
                  value={editingProduct.unit}
                  onChange={(e) => setEditingProduct({ ...editingProduct, unit: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500 uppercase font-mono"
                >
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={t('products.fields.minStock')}
                type="number"
                min={0}
                value={editingProduct.minimumStockLevel}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, minimumStockLevel: Number(e.target.value) })
                }
              />

              <Input
                label={t('products.fields.sellingRate')}
                type="number"
                step="any"
                min={0}
                value={editingProduct.sellingRate}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, sellingRate: Number(e.target.value) })
                }
              />
            </div>

            <Input
              label={t('products.fields.description')}
              value={editingProduct.description || ''}
              onChange={(e) =>
                setEditingProduct({ ...editingProduct, description: e.target.value })
              }
            />

            <div className="flex justify-end gap-2 pt-3">
              <Button
                variant="outline"
                onClick={() => setEditingProduct(null)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={prodLoading}
              >
                {t('common.save')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 3: ADD CATEGORY */}
      <Modal
        isOpen={isAddCategoryModalOpen}
        onClose={() => setIsAddCategoryModalOpen(false)}
        title={t('products.addCategory')}
        subtitle="Group related products under a business division"
      >
        <form onSubmit={handleCreateCategory} className="space-y-4">
          {catError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
              {catError}
            </div>
          )}

          <Input
            label="Category Name"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="e.g. Grocery & Food Grains"
            required
          />

          <Input
            label="Category Code"
            value={catCode}
            onChange={(e) => setCatCode(e.target.value.toUpperCase())}
            placeholder="e.g. CAT-GROCERY"
            required
          />

          <Input
            label="Description"
            value={catDescription}
            onChange={(e) => setCatDescription(e.target.value)}
            placeholder="Optional notes..."
          />

          <div className="flex justify-end gap-2 pt-3">
            <Button
              variant="outline"
              onClick={() => setIsAddCategoryModalOpen(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={catLoading}
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 4: EDIT CATEGORY */}
      {editingCategory && (
        <Modal
          isOpen={Boolean(editingCategory)}
          onClose={() => setEditingCategory(null)}
          title={t('products.editCategory')}
          subtitle={`Code: ${editingCategory.code}`}
        >
          <form onSubmit={handleUpdateCategory} className="space-y-4">
            {catError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
                {catError}
              </div>
            )}

            <Input
              label="Category Name"
              value={editingCategory.name}
              onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
              required
            />

            <Input
              label="Description"
              value={editingCategory.description || ''}
              onChange={(e) => setEditingCategory({ ...editingCategory, description: e.target.value })}
            />

            <div className="flex justify-end gap-2 pt-3">
              <Button
                variant="outline"
                onClick={() => setEditingCategory(null)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={catLoading}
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

export default ProductsPage;
