import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Truck,
  Search,
  RefreshCw,
  MapPin,
  Calendar,
  Phone,
  FileText,
  Building2,
  CheckCircle2,
  Clock,
  Scale
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';

const PaddyTransportPage = () => {
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  const [dispatches, setDispatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [destinationFilter, setDestinationFilter] = useState('');
  const [summary, setSummary] = useState({
    totalTrips: 0,
    totalFreightCost: 0,
    totalDispatchedQuintals: 0
  });

  const fetchDispatches = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (destinationFilter) params.destination = destinationFilter;

      const res = await riceService.getTransportDispatches(params);
      if (res.success && res.data) {
        setDispatches(res.data.dispatches || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to load transport dispatches:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDispatches();
  }, [search, destinationFilter]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-blue-700 uppercase tracking-wider bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
              {isBengali ? 'লজিস্টিকস ও পরিবহন' : 'Logistics & Transport'}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {isBengali ? 'দূরবর্তী পাইকারদের ধান ডেলিভারি' : 'Long-haul Paddy Freight'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <Truck className="w-6 h-6 text-blue-600" />
            {isBengali ? 'ধান পরিবহন ও দূরবর্তী ডেলিভারি রেজিস্টার' : 'Paddy Transport & Dispatch Register'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isBengali
              ? 'লরি নম্বর, চালক, গন্তব্য এবং মালবাহী খরচের পূর্ণ বিবরণী'
              : 'Track vehicle numbers, driver contacts, freight charges, and long-haul dispatch status'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchDispatches}
            disabled={loading}
            className="border-slate-300 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            {isBengali ? 'রিফ্রেশ' : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* 3 Summary Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Total Trips */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট গাড়ি ডেলিভারি' : 'Total Dispatches'}
            </span>
            <Truck className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {summary.totalTrips} <span className="text-sm font-semibold text-slate-500">{isBengali ? 'টি ট্রিপ' : 'Trips'}</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'বহনকারী লরি ও ট্রাক ডেলিভারি' : 'Long-haul vehicle runs'}
          </p>
        </div>

        {/* 2. Total Paddy Weight Dispatched */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট প্রেরিত ধান' : 'Total Weight Dispatched'}
            </span>
            <Scale className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-purple-700 mt-2">
            {Number(summary.totalDispatchedQuintals || 0).toFixed(2)} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'মোট লোড হওয়া ধানের পরিমাণ' : 'Cumulative loaded freight'}
          </p>
        </div>

        {/* 3. Total Freight Cost */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট পরিবহন খরচ' : 'Cumulative Freight Value'}
            </span>
            <FileText className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{Number(summary.totalFreightCost || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'লরি ও গাড়ি ভাড়ার মোট পরিমাণ' : 'Total recorded transport costs'}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="p-4 bg-white border border-slate-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              placeholder={isBengali ? 'গাড়ি নং, চালক, গন্তব্য বা চালান নং দিয়ে খুঁজুন...' : 'Search vehicle #, driver, destination or invoice #...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          <div>
            <Input
              type="text"
              placeholder={isBengali ? 'গন্তব্য দিয়ে ফিল্টার (যেমন: মেদিনীপুর, হাওড়া)...' : 'Filter by destination...'}
              value={destinationFilter}
              onChange={(e) => setDestinationFilter(e.target.value)}
              className="text-xs"
            />
          </div>
        </div>
      </Card>

      {/* Dispatches Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'গাড়ি চালান ও পরিবহন তালিকা' : 'Dispatches & Logistics Ledger'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {dispatches.length} {isBengali ? 'টি চালান ডেলিভারি রেকর্ড' : 'dispatches on record'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
            <p className="text-xs font-medium">{isBengali ? 'পরিবহন তালিকা লোড হচ্ছে...' : 'Loading transport dispatches...'}</p>
          </div>
        ) : dispatches.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <Truck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {isBengali ? 'কোনো পরিবহন চালান পাওয়া যায়নি' : 'No transport dispatches found'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isBengali ? 'পাইকারি বিক্রয়ের সময় গাড়ির তথ্য দিলে তা এখানে প্রদর্শিত হবে।' : 'Transport records will appear here as wholesale sales are dispatched.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'চালান #' : 'Invoice #'}</th>
                  <th className="py-3 px-4">{isBengali ? 'গাড়ি নং ও ধরন' : 'Vehicle # & Mode'}</th>
                  <th className="py-3 px-4">{isBengali ? 'চালক ও ফোন' : 'Driver & Contact'}</th>
                  <th className="py-3 px-4">{isBengali ? 'গন্তব্য' : 'Destination'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ক্রেতা' : 'Buyer'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'লোডিং ওজন' : 'Loaded Weight'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'ভাড়া খরচ' : 'Freight Cost'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'ডেলিভারি স্ট্যাটাস' : 'Delivery Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dispatches.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-medium">
                      {new Date(d.saleDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-slate-900">
                      {d.saleNumber}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-bold text-slate-900">{d.vehicleNumber || '—'}</div>
                      <div className="text-[10px] text-slate-500">{d.transportMode}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{d.driverName || '—'}</div>
                      {d.driverPhone && <div className="text-[10px] text-slate-500 font-mono">{d.driverPhone}</div>}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-bold text-blue-700 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{d.destination || '—'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{d.buyerName}</div>
                      {d.businessName && <div className="text-[10px] text-slate-500">{d.businessName}</div>}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                      {d.quantitySold} {d.inputUnit}
                      <div className="text-[10px] text-slate-500 font-normal">{d.quantitySoldKg} KG</div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="font-bold text-slate-900">
                        {d.transportCost > 0 ? `₹${d.transportCost.toLocaleString('en-IN')}` : '—'}
                      </div>
                      <div className="text-[10px] text-slate-500">Paid by: {d.transportPaidBy}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        d.deliveryStatus === 'DELIVERED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {d.deliveryStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default PaddyTransportPage;
