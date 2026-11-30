import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Boxes,
  History,
  Sliders,
  Plus,
  Search,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  DollarSign
} from 'lucide-react';
import { inventoryService } from '../../services/inventoryService';
import { productService } from '../../services/productService';
import { categoryService } from '../../services/categoryService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';

const ADJUSTMENT_REASONS = [
  'PHYSICAL_COUNT_DISCREPANCY',
  'DAMAGED',
  'EXPIRED',
  'RETURN_WITHOUT_BILL',
  'OTHER'
];

const InventoryPage = () => {
  const { t } = useTranslation();
  const { hasRole, hasPermission } = useAuth();
  const canAdjust = hasRole('ADMIN') || hasPermission('canManageStockAdjustments');

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'ledger' | 'adjustments'

  // Overview states
  const [inventory, setInventory] = useState([]);
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockStatusFilter, setStockStatusFilter] = useState('');

  // Ledger states
  const [ledger, setLedger] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [movementFilter, setMovementFilter] = useState('');

  // Adjustments states
  const [adjustments, setAdjustments] = useState([]);
  const [adjustmentsLoading, setAdjustmentsLoading] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');

  // Form states for adjustment
  const [selectedProductId, setSelectedProductId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState('DECREASE'); // 'INCREASE' | 'DECREASE'
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('PHYSICAL_COUNT_DISCREPANCY');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);
  const [adjustError, setAdjustError] = useState('');

  // Active product for adjustment
  const activeProduct = products.find((p) => p._id === selectedProductId);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const res = await inventoryService.getOverview({
        search,
        categoryId: categoryFilter || undefined,
        stockStatus: stockStatusFilter || undefined
      });
      if (res.success && res.data) {
        setInventory(res.data.inventory || res.data.items || []);
        setSummary(res.data.summary || null);
      }
    } catch (err) {
      console.error('Failed to fetch inventory overview:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchLedger = async () => {
    try {
      setLedgerLoading(true);
      const res = await inventoryService.getLedger({
        movementType: movementFilter || undefined,
        limit: 100
      });
      if (res.success && res.data?.movements) {
        setLedger(res.data.movements);
      }
    } catch (err) {
      console.error('Failed to fetch stock movement ledger:', err);
    } finally {
      setLedgerLoading(false);
    }
  };

  const fetchAdjustments = async () => {
    try {
      setAdjustmentsLoading(true);
      const res = await inventoryService.getAdjustments({ limit: 50 });
      if (res.success && res.data?.adjustments) {
        setAdjustments(res.data.adjustments);
      }
    } catch (err) {
      console.error('Failed to fetch adjustments:', err);
    } finally {
      setAdjustmentsLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await categoryService.getCategories();
      if (res.success && res.data?.categories) {
        setCategories(res.data.categories);
      }
    } catch (err) {
      console.error('Failed to fetch categories:', err);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await productService.getProducts({ status: 'ACTIVE', limit: 200 });
      if (res.success && res.data?.products) {
        setProducts(res.data.products);
        if (res.data.products.length > 0 && !selectedProductId) {
          setSelectedProductId(res.data.products[0]._id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch products:', err);
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchProducts();
  }, []);

  useEffect(() => {
    if (activeTab === 'overview') {
      fetchOverview();
    } else if (activeTab === 'ledger') {
      fetchLedger();
    } else if (activeTab === 'adjustments') {
      fetchAdjustments();
    }
  }, [activeTab, search, categoryFilter, stockStatusFilter, movementFilter]);

  const handleCreateAdjustment = async (e) => {
    e.preventDefault();
    setAdjustError('');
    const targetId = selectedCategoryId || selectedProductId || categories[0]?._id;
    if (!targetId) {
      setAdjustError('Please select a category.');
      return;
    }
    if (Number(adjustQty) <= 0) {
      setAdjustError('Quantity must be greater than zero.');
      return;
    }

    setAdjustLoading(true);
    try {
      const res = await inventoryService.createAdjustment({
        categoryId: targetId,
        productId: targetId,
        adjustmentType,
        quantity: Number(adjustQty),
        reason: adjustReason,
        notes: adjustNotes
      });

      if (res.success) {
        setIsAdjustModalOpen(false);
        setAdjustQty('');
        setAdjustNotes('');
        fetchOverview();
        fetchAdjustments();
      }
    } catch (err) {
      setAdjustError(err.message || 'Failed to submit adjustment.');
    } finally {
      setAdjustLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {t('inventory.title')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('inventory.subtitle')}
          </p>
        </div>

        {canAdjust && (
          <Button
            variant="outline"
            icon={Sliders}
            onClick={() => setIsAdjustModalOpen(true)}
          >
            {t('inventory.newAdjustment')}
          </Button>
        )}
      </div>

      {/* Tabs Selection: Overview vs Ledger vs Adjustments */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'overview'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>{t('inventory.tabOverview')}</span>
        </button>

        <button
          onClick={() => setActiveTab('ledger')}
          className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'ledger'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          <span>{t('inventory.tabLedger')}</span>
        </button>

        <button
          onClick={() => setActiveTab('adjustments')}
          className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'adjustments'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>{t('inventory.tabAdjustments')}</span>
        </button>
      </div>

      {/* TAB 1: STOCK VALUATION & BALANCE OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* Summary KPI Cards */}
          {summary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4 border-l-4 border-l-emerald-600">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  {t('inventory.totalValuation')}
                </span>
                <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                  ₹{Number(summary.totalStockValuation ?? summary.overallStockValue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">Moving WAC Formula</p>
              </Card>

              <Card className="p-4 border-l-4 border-l-blue-600">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Total Active Products
                </span>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {summary.totalProducts}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">Cataloged SKUs</p>
              </Card>

              <Card className="p-4 border-l-4 border-l-amber-500">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  {t('inventory.lowStockCount')}
                </span>
                <p className="text-xl font-bold text-amber-700 mt-1">
                  {summary.lowStockCount}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">Below alert threshold</p>
              </Card>

              <Card className="p-4 border-l-4 border-l-red-600">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Out of Stock Items
                </span>
                <p className="text-xl font-bold text-red-600 mt-1">
                  {summary.outOfStockCount}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">Zero stock balance</p>
              </Card>
            </div>
          )}

          {/* Filter Bar */}
          <Card className="p-4">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search product name or code..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>

              <div className="w-full md:w-52">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-full md:w-44">
                <select
                  value={stockStatusFilter}
                  onChange={(e) => setStockStatusFilter(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">All Stock Statuses</option>
                  <option value="IN_STOCK">In Stock</option>
                  <option value="LOW_STOCK">Low Stock</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                </select>
              </div>
            </div>
          </Card>

          {/* Balance Table */}
          <Card>
            {loading ? (
              <LoadingSpinner />
            ) : inventory.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                {t('common.noRecords')}
              </div>
            ) : (
              <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
                <table className="w-full text-left border-collapse text-xs min-w-[700px]">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                      <th className="py-3 px-4 font-semibold">{t('inventory.table.product')}</th>
                      <th className="py-3 px-4 font-semibold">{t('inventory.table.category')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('inventory.table.purchased')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('inventory.table.sold')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('inventory.table.available')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('inventory.table.avgCost')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('inventory.table.stockValue')}</th>
                      <th className="py-3 px-4 font-semibold text-center">{t('inventory.table.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {inventory.map((item) => (
                      <tr key={item._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-900 block">{item.name}</span>
                          <span className="font-mono text-[10px] text-slate-400">{item.code || item.productCode}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium text-[11px]">
                            {typeof item.category === 'object' ? item.category?.name : (item.category || item.name || '-')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-slate-600">
                          {item.totalPurchasedQty} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-600">
                          {item.totalSoldQty} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className="font-bold text-slate-900">
                            {item.currentStock} {item.unit}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            Min: {item.minimumStockLevel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600">
                          ₹{Number(item.averagePurchaseRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                          ₹{Number(item.stockValuation ?? item.stockValue ?? ((item.currentStock || 0) * (item.averagePurchaseRate || 0))).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge
                            variant={
                              item.stockStatus === 'IN_STOCK'
                                ? 'success'
                                : item.stockStatus === 'LOW_STOCK'
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            {item.stockStatus === 'IN_STOCK'
                              ? t('products.status.inStock')
                              : item.stockStatus === 'LOW_STOCK'
                              ? t('products.status.lowStock')
                              : t('products.status.outOfStock')}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: STOCK MOVEMENT LEDGER */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="w-full sm:w-60">
                <select
                  value={movementFilter}
                  onChange={(e) => setMovementFilter(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">All Movement Types</option>
                  <option value="PURCHASE">Purchase Inward</option>
                  <option value="SALE">Sale Outward</option>
                  <option value="PURCHASE_CANCEL">Purchase Reversal</option>
                  <option value="SALE_CANCEL">Sale Reversal</option>
                  <option value="ADJUSTMENT_ADD">Adjustment (Add)</option>
                  <option value="ADJUSTMENT_SUBTRACT">Adjustment (Deduct)</option>
                </select>
              </div>
            </div>
          </Card>

          <Card>
            {ledgerLoading ? (
              <LoadingSpinner />
            ) : ledger.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                {t('common.noRecords')}
              </div>
            ) : (
              <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
                <table className="w-full text-left border-collapse text-xs min-w-[700px]">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                      <th className="py-3 px-4 font-semibold">{t('inventory.ledger.date')}</th>
                      <th className="py-3 px-4 font-semibold">Product</th>
                      <th className="py-3 px-4 font-semibold">Movement Type</th>
                      <th className="py-3 px-4 font-semibold">{t('inventory.ledger.ref')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('inventory.ledger.qtyChanged')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('inventory.ledger.prevBalance')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('inventory.ledger.newBalance')}</th>
                      <th className="py-3 px-4 font-semibold">{t('inventory.ledger.performedBy')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {ledger.map((m) => {
                      const isPositive = m.quantityChanged > 0;
                      return (
                        <tr key={m._id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                            {new Date(m.movementDate).toLocaleString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {m.productName || m.productId?.name}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-mono font-semibold text-[11px] text-slate-700">
                              {m.movementType}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-brand-700">
                            {m.referenceNumber || '-'}
                          </td>
                          <td className="py-3 px-4 text-right font-bold">
                            <span className={isPositive ? 'text-emerald-700' : 'text-red-600'}>
                              {isPositive ? `+${m.quantityChanged}` : m.quantityChanged} {m.unit}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-500">
                            {m.previousStock} {m.unit}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-slate-900">
                            {m.newStock} {m.unit}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {m.performedBy?.name || 'Staff'}
                          </td>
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

      {/* TAB 3: STOCK ADJUSTMENTS LIST */}
      {activeTab === 'adjustments' && (
        <Card>
          {adjustmentsLoading ? (
            <LoadingSpinner />
          ) : adjustments.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              {t('common.noRecords')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                    <th className="py-3 px-4 font-semibold">Voucher #</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Product</th>
                    <th className="py-3 px-4 font-semibold">Adjustment Type</th>
                    <th className="py-3 px-4 font-semibold text-right">Quantity</th>
                    <th className="py-3 px-4 font-semibold">Reason</th>
                    <th className="py-3 px-4 font-semibold text-right">Before → After</th>
                    <th className="py-3 px-4 font-semibold">Authorized By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {adjustments.map((adj) => (
                    <tr key={adj._id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-brand-700">
                        {adj.adjustmentNumber}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {new Date(adj.date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {adj.productId?.name}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={adj.adjustmentType === 'INCREASE' ? 'success' : 'danger'}>
                          {adj.adjustmentType}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {adj.quantity} {adj.productId?.unit}
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                        {adj.reason}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-600">
                        {adj.previousStock} → <strong>{adj.newStock}</strong>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {adj.approvedBy?.name || 'Admin'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* MODAL: RECORD STOCK ADJUSTMENT */}
      <Modal
        isOpen={isAdjustModalOpen}
        onClose={() => setIsAdjustModalOpen(false)}
        title={t('inventory.newAdjustment')}
        subtitle="Authorized inventory correction with permanent audit tracking"
      >
        <form onSubmit={handleCreateAdjustment} className="space-y-4">
          {adjustError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
              {adjustError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Category / Commodity <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedCategoryId || selectedProductId}
              onChange={(e) => {
                setSelectedCategoryId(e.target.value);
                setSelectedProductId(e.target.value);
              }}
              required
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.unit}) — Stock: {c.currentStock} {c.unit}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Adjustment Type <span className="text-red-500">*</span>
              </label>
              <select
                value={adjustmentType}
                onChange={(e) => setAdjustmentType(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value="DECREASE">Decrease / Deduct Stock</option>
                <option value="INCREASE">Increase / Add Stock</option>
              </select>
            </div>

            <Input
              label={`Quantity (${activeProduct?.unit || 'unit'})`}
              type="number"
              step="any"
              min={0.001}
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              placeholder="e.g. 5"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Reason Code <span className="text-red-500">*</span>
            </label>
            <select
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {ADJUSTMENT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Audit Notes"
            value={adjustNotes}
            onChange={(e) => setAdjustNotes(e.target.value)}
            placeholder="Explain why this stock adjustment is being made..."
          />

          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" onClick={() => setIsAdjustModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={adjustLoading}>
              Commit Stock Adjustment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default InventoryPage;
