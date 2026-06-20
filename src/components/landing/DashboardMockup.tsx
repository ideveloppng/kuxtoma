'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const ORDERS = [
  { name: 'Chioma A.',  amount: '₦35,000', status: 'Paid',    method: 'Online' },
  { name: 'David O.',   amount: '₦8,500',  status: 'Pending', method: 'Bank Transfer' },
  { name: 'Ngozi B.',   amount: '₦12,000', status: 'Shipped', method: 'Online' },
  { name: 'Emeka U.',   amount: '₦28,000', status: 'Paid',    method: 'Online' },
];

const BAR_HEIGHTS = [40, 62, 48, 80, 55, 92, 70];

const STATS = [
  { label: 'Revenue',   value: '₦485.2K', trend: '+12%' },
  { label: 'Orders',    value: '124',      trend: '+8%'  },
  { label: 'Customers', value: '89',       trend: '+5%'  },
  { label: 'Products',  value: '34',       trend: ''     },
];

const NAV_ITEMS = ['Dashboard', 'Products', 'Orders', 'Customers', 'Settings'];

export default function DashboardMockup() {
  const [notif, setNotif] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setNotif(true), 2400);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="relative">
      {/* New-order notification */}
      <AnimatePresence>
        {notif && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="absolute -top-5 right-0 z-20 bg-accent text-white px-4 py-3 shadow-2xl"
          >
            <p className="text-[8px] font-bold uppercase tracking-widest text-white/50 mb-0.5">
              New Order Received
            </p>
            <p className="text-[11px] font-bold">Chidinma placed an order · ₦47,000</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Browser chrome */}
      <div className="bg-[#1C1C1C] h-9 flex items-center px-3 gap-3">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => <div key={i} className="w-2.5 h-2.5 bg-white/15" />)}
        </div>
        <div className="flex-1 bg-white/10 h-5 flex items-center px-2.5 mx-1">
          <span className="text-[9px] text-white/30 font-mono">vendor.kuxtoma.com/dashboard</span>
        </div>
      </div>

      {/* Dashboard shell */}
      <div className="flex bg-[#F5F5F5] overflow-hidden">
        {/* Sidebar */}
        <div className="w-28 sm:w-32 bg-black flex-shrink-0 py-3">
          <p className="px-3 text-[7px] font-bold uppercase tracking-widest text-white/25 mb-3">
            Adaeze Store
          </p>
          {NAV_ITEMS.map((label, i) => (
            <div
              key={label}
              className={`mx-2 mb-0.5 px-2 py-2 text-[8px] font-bold uppercase tracking-wider ${
                i === 0 ? 'bg-white text-black' : 'text-white/35'
              }`}
            >
              {label}
            </div>
          ))}
        </div>

        {/* Main */}
        <div className="flex-1 p-3 min-w-0">
          <p className="text-[7px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-2.5">
            Overview — June 2025
          </p>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-1.5 mb-2.5">
            {STATS.map((s) => (
              <div key={s.label} className="bg-white border border-[#E5E5E5] px-2.5 py-2">
                <p className="text-[7px] text-[#AAAAAA] uppercase tracking-wider mb-1">{s.label}</p>
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold text-[#0A0A0A] leading-none">{s.value}</p>
                  {s.trend && <span className="text-[7px] font-bold text-green-600">{s.trend}</span>}
                </div>
              </div>
            ))}
          </div>

          {/* Bar chart */}
          <div className="bg-white border border-[#E5E5E5] px-3 py-2.5 mb-2.5">
            <p className="text-[7px] font-bold uppercase tracking-wider text-[#AAAAAA] mb-2">
              Revenue · Last 7 days
            </p>
            <div className="flex items-end gap-1.5 h-10">
              {BAR_HEIGHTS.map((h, i) => (
                <div key={i} className="flex-1 flex flex-col justify-end">
                  <div className="w-full bg-accent" style={{ height: `${h}%` }} />
                </div>
              ))}
            </div>
            <div className="flex mt-1">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                <span key={i} className="flex-1 text-center text-[6px] text-[#CCCCCC]">{d}</span>
              ))}
            </div>
          </div>

          {/* Orders */}
          <div className="bg-white border border-[#E5E5E5]">
            <div className="px-3 py-2 border-b border-[#E5E5E5] flex items-center justify-between">
              <p className="text-[7px] font-bold uppercase tracking-wider text-[#737373]">Recent Orders</p>
              <p className="text-[7px] text-[#CCCCCC] uppercase tracking-wider">View All →</p>
            </div>
            {ORDERS.map((o) => (
              <div key={o.name} className="px-3 py-2 flex items-center justify-between border-b border-[#E5E5E5] last:border-b-0">
                <div>
                  <p className="text-[8px] font-bold text-[#0A0A0A]">{o.name}</p>
                  <p className="text-[7px] text-[#AAAAAA]">{o.method}</p>
                </div>
                <div className="flex items-center gap-2">
                  <p className="text-[8px] font-bold text-[#0A0A0A]">{o.amount}</p>
                  <span className={`text-[7px] font-bold uppercase px-1.5 py-0.5 ${
                    o.status === 'Paid'
                      ? 'bg-accent text-white'
                      : o.status === 'Pending'
                      ? 'border border-amber-400 text-amber-600'
                      : 'border border-[#E5E5E5] text-[#737373]'
                  }`}>
                    {o.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Shadow tile */}
      <div className="absolute -bottom-2 -right-2 w-full h-full border border-white/20 -z-10" />
    </div>
  );
}
