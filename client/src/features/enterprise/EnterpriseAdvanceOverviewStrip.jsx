import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDownLeft, ArrowUpRight, Wallet, ArrowRight } from 'lucide-react';
import { customerService } from '../../services/customerService';
import { mahajonService } from '../../services/mahajonService';
import Card from '../../components/common/Card';

/**
 * Shared 2-card Enterprise advance banner displayed in both Customer Management
 * and Mahajons & Advances so the user always sees both:
 *  - You Received Advance (Customer -> Shop)
 *  - You Sent Advance (Shop Owner -> Mahajon)
 */
const EnterpriseAdvanceOverviewStrip = ({
  currentSection = 'CUSTOMERS', // 'CUSTOMERS' | 'MAHAJONS'
  refreshKey = 0,
  onReceiveAdvanceClick,
  onSendAdvanceClick
}) => {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const isBengali = i18n.language === 'bn';

  const [stats, setStats] = useState({
    custActiveAdvance: 0,
    custTotalReceived: 0,
    custVoucherCount: 0,
    mahActiveAdvance: 0,
    mahTotalSent: 0,
    mahVoucherCount: 0
  });

  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      try {
        const [custRes, custAdvRes, mahRes, mahAdvRes] = await Promise.all([
          customerService.getCustomers({ businessModule: 'BUSINESS', limit: 1 }),
          customerService.getAdvances({ limit: 500 }),
          mahajonService.getMahajons({ limit: 500 }),
          mahajonService.getAdvances({ limit: 500 })
        ]);

        if (!active) return;

        const custAdvances = custAdvRes?.success ? custAdvRes.data?.advances || [] : [];
        const custTotalReceived = custAdvances.reduce((sum, a) => sum + Number(a.amount || 0), 0);
        const mahAdvances = mahAdvRes?.success ? mahAdvRes.data?.advances || [] : [];

        setStats({
          custActiveAdvance: Number(custRes?.data?.summary?.totalAdvanceSum || 0),
          custTotalReceived,
          custVoucherCount: custAdvances.length,
          mahActiveAdvance: Number(mahRes?.data?.summary?.totalAdvanceBalance || 0),
          mahTotalSent: Number(mahRes?.data?.summary?.totalAdvanceGiven || 0),
          mahVoucherCount: mahAdvances.length
        });
      } catch (err) {
        console.error('Failed to load Enterprise advance overview stats:', err);
      }
    };

    loadStats();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
      {/* YOU RECEIVED ADVANCE (Customer -> Shop) */}
      <Card
        className={`p-4 border-l-4 border-l-emerald-600 transition-shadow ${
          currentSection === 'CUSTOMERS'
            ? 'ring-2 ring-emerald-500/20 bg-gradient-to-br from-emerald-50/70 to-white'
            : 'bg-white hover:shadow-md'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>{isBengali ? 'আপনি অগ্রিম পেয়েছেন (গ্রাহক → দোকান)' : 'YOU RECEIVED ADVANCE (Customer → Shop)'}</span>
            </div>
            <div className="flex items-baseline gap-2.5 pt-1 flex-wrap">
              <span className="text-xl sm:text-2xl font-black text-emerald-800 font-mono">
                ₹{stats.custActiveAdvance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {isBengali ? 'সক্রিয় গ্রাহক অগ্রিম' : 'Active Balance'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {isBengali ? 'মোট সংগৃহীত:' : 'Total Received:'}{' '}
              <strong className="font-mono text-slate-800">
                ₹{stats.custTotalReceived.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </strong>{' '}
              ({stats.custVoucherCount} {isBengali ? 'টি রসিদ' : 'receipts'})
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700 shrink-0 hidden sm:flex">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-emerald-100">
          <button
            type="button"
            onClick={() => {
              if (onReceiveAdvanceClick) {
                onReceiveAdvanceClick();
              } else {
                navigate('/customers?openAdvance=1');
              }
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white shadow-2xs whitespace-nowrap"
          >
            + {isBengali ? 'অগ্রিম গ্রহণ করুন' : 'Collect Advance'}
          </button>
          {currentSection !== 'CUSTOMERS' && (
            <button
              type="button"
              onClick={() => navigate('/customers?tab=ADVANCES')}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{isBengali ? 'গ্রাহক অগ্রিম দেখুন' : 'View Customer Received'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </Card>

      {/* YOU SENT ADVANCE (Shop Owner -> Mahajon) */}
      <Card
        className={`p-4 border-l-4 border-l-amber-600 transition-shadow ${
          currentSection === 'MAHAJONS'
            ? 'ring-2 ring-amber-500/20 bg-gradient-to-br from-amber-50/70 to-white'
            : 'bg-white hover:shadow-md'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-200">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>{isBengali ? 'আপনি অগ্রিম পাঠিয়েছেন (দোকান → মহাজন)' : 'YOU SENT ADVANCE (Shop → Mahajon)'}</span>
            </div>
            <div className="flex items-baseline gap-2.5 pt-1 flex-wrap">
              <span className="text-xl sm:text-2xl font-black text-amber-800 font-mono">
                ₹{stats.mahActiveAdvance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {isBengali ? 'মহাজনের কাছে জমা' : 'Active Balance'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {isBengali ? 'মোট প্রদত্ত:' : 'Total Sent:'}{' '}
              <strong className="font-mono text-slate-800">
                ₹{stats.mahTotalSent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </strong>{' '}
              ({stats.mahVoucherCount} {isBengali ? 'টি ভাউচার' : 'vouchers'})
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-100 text-amber-800 shrink-0 hidden sm:flex">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-amber-100">
          <button
            type="button"
            onClick={() => {
              if (onSendAdvanceClick) {
                onSendAdvanceClick();
              } else {
                navigate('/mahajons?openAdvance=1');
              }
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs whitespace-nowrap"
          >
            + {isBengali ? 'মহাজনকে অগ্রিম দিন' : 'Send Advance to Mahajon'}
          </button>
          {currentSection !== 'MAHAJONS' && (
            <button
              type="button"
              onClick={() => navigate('/mahajons?tab=ADVANCES')}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{isBengali ? 'মহাজন অগ্রিম দেখুন' : 'View Mahajon Sent'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </Card>
    </div>
  );
};

export default EnterpriseAdvanceOverviewStrip;
