'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// ── Screen definitions ─────────────────────────────────────────────────────────

function DashboardScreen() {
  const stats = [
    { label: 'Revenue',   value: '₦248,500', change: '+12%',  up: true  },
    { label: 'Orders',    value: '34',        change: '+8%',   up: true  },
    { label: 'Products',  value: '89',        change: '',      up: true  },
    { label: 'Customers', value: '127',       change: '+5%',   up: true  },
  ];
  const bars = [40, 65, 50, 80, 60, 90, 70];
  const orders = [
    { id: '#0021', name: 'Adaeze O.',  amt: '₦8,500',  status: 'Pending',   color: '#F59E0B' },
    { id: '#0020', name: 'Tunde M.',   amt: '₦14,000', status: 'Completed', color: '#22C55E' },
    { id: '#0019', name: 'Chisom K.',  amt: '₦25,000', status: 'Processing',color: '#6B6CF4' },
  ];
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Nav */}
      <div className="bg-white border-b border-[#EBEBEB] px-3 py-2 flex items-center justify-between flex-shrink-0">
        <span className="text-[8px] font-bold text-[#0A0A0A]">Dashboard</span>
        <div className="flex items-center gap-1 bg-[#F5F5F5] rounded px-1.5 py-0.5">
          <span className="text-[6px] text-[#737373]">This Month</span>
          <span className="text-[6px] text-[#737373]">▾</span>
        </div>
      </div>

      <div className="flex-1 p-2 space-y-2 overflow-hidden bg-[#F8F8F8]">
        {/* Stat cards */}
        <div className="grid grid-cols-2 gap-1.5">
          {stats.map((s) => (
            <div key={s.label} className="bg-white rounded-xl p-2">
              <div className="text-[5.5px] text-[#737373] uppercase tracking-widest font-bold">{s.label}</div>
              <div className="text-[9px] font-black text-[#0A0A0A] mt-0.5">{s.value}</div>
              {s.change && (
                <div className="text-[5px] font-bold mt-0.5" style={{ color: '#22C55E' }}>{s.change} vs last mo.</div>
              )}
            </div>
          ))}
        </div>

        {/* Bar chart */}
        <div className="bg-white rounded-xl p-2">
          <div className="text-[6px] font-bold text-[#737373] uppercase tracking-widest mb-2">Weekly Sales</div>
          <div className="flex items-end gap-1 h-10">
            {bars.map((h, i) => (
              <div key={i} className="flex-1 rounded-sm" style={{ height: `${h}%`, backgroundColor: i === 5 ? '#6B6CF4' : '#E5E5E5' }} />
            ))}
          </div>
          <div className="flex justify-between mt-1">
            {['M','T','W','T','F','S','S'].map((d, i) => (
              <span key={i} className="flex-1 text-center text-[4.5px] text-[#AAAAAA]">{d}</span>
            ))}
          </div>
        </div>

        {/* Recent orders */}
        <div className="bg-white rounded-xl overflow-hidden">
          <div className="px-2 pt-2 pb-1 flex items-center justify-between">
            <span className="text-[6px] font-bold text-[#737373] uppercase tracking-widest">Recent Orders</span>
            <span className="text-[5.5px] text-[#6B6CF4] font-bold">View all →</span>
          </div>
          {orders.map((o) => (
            <div key={o.id} className="px-2 py-1.5 flex items-center gap-2 border-t border-[#F5F5F5]">
              <div className="w-4 h-4 rounded-full bg-[#F5F5F5] flex items-center justify-center flex-shrink-0">
                <span className="text-[5px] font-bold text-[#737373]">{o.name.charAt(0)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[6px] font-semibold text-[#0A0A0A] truncate">{o.name}</div>
                <div className="text-[5px] text-[#737373]">{o.id}</div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-[6.5px] font-bold text-[#0A0A0A]">{o.amt}</div>
                <div className="text-[5px] font-bold" style={{ color: o.color }}>{o.status}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProductsScreen() {
  const products = [
    { name: 'Ankara Wrap Dress',  price: '₦8,500',  stock: 12, bg: '#FEF3C7', dot: '#F59E0B', active: true  },
    { name: 'Silk Kaftan',        price: '₦14,000', stock: 5,  bg: '#EDE9FE', dot: '#8B5CF6', active: true  },
    { name: 'Gold Earrings Set',  price: '₦4,500',  stock: 0,  bg: '#ECFCCB', dot: '#84CC16', active: false },
    { name: 'Linen Co-ord Set',   price: '₦11,200', stock: 8,  bg: '#DBEAFE', dot: '#3B82F6', active: true  },
  ];
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="bg-white border-b border-[#EBEBEB] px-3 py-2 flex items-center justify-between flex-shrink-0">
        <span className="text-[8px] font-bold text-[#0A0A0A]">Products</span>
        <div className="bg-[#6B6CF4] rounded px-1.5 py-0.5">
          <span className="text-[6px] text-white font-bold">+ Add Product</span>
        </div>
      </div>

      <div className="flex-1 p-2 space-y-1.5 overflow-hidden bg-[#F8F8F8]">
        {/* Search */}
        <div className="bg-white rounded-lg px-2 py-1.5 flex items-center gap-1.5 border border-[#EBEBEB]">
          <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="#AAAAAA" strokeWidth="2.5">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <span className="text-[6px] text-[#CCCCCC]">Search products...</span>
        </div>

        {/* Product list */}
        {products.map((p, i) => (
          <div key={i} className="bg-white rounded-xl flex items-center gap-2 p-2">
            <div className="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ backgroundColor: p.bg }}>
              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: p.dot }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[6.5px] font-semibold text-[#0A0A0A] truncate">{p.name}</div>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="text-[6px] font-bold text-[#6B6CF4]">{p.price}</span>
                <span className="text-[5px] text-[#AAAAAA]">·</span>
                {p.stock > 0
                  ? <span className="text-[5.5px] text-[#22C55E] font-medium">In stock ({p.stock})</span>
                  : <span className="text-[5.5px] text-[#EF4444] font-medium">Out of stock</span>
                }
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <div className="w-3.5 h-3.5 bg-[#F5F5F5] rounded flex items-center justify-center">
                <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </div>
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.active ? '#22C55E' : '#E5E5E5' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function OrdersScreen() {
  const tabs = ['All', 'Pending', 'Processing', 'Completed'];
  const [tab] = useState(0);
  const orders = [
    { id: '#0021', customer: 'Adaeze Okafor',  items: '2 items', amt: '₦8,500',  status: 'Pending',    sc: '#FEF3C7', tc: '#F59E0B', date: 'Oct 12' },
    { id: '#0020', customer: 'Tunde Mensah',   items: '1 item',  amt: '₦14,000', status: 'Completed',  sc: '#ECFDF5', tc: '#22C55E', date: 'Oct 11' },
    { id: '#0019', customer: 'Chisom Kalu',    items: '3 items', amt: '₦25,200', status: 'Processing', sc: '#EDE9FE', tc: '#6B6CF4', date: 'Oct 10' },
    { id: '#0018', customer: 'Blessing Eze',   items: '1 item',  amt: '₦11,200', status: 'Completed',  sc: '#ECFDF5', tc: '#22C55E', date: 'Oct 9'  },
  ];
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="bg-white border-b border-[#EBEBEB] px-3 py-2 flex items-center justify-between flex-shrink-0">
        <span className="text-[8px] font-bold text-[#0A0A0A]">Orders</span>
        <span className="text-[6px] text-[#737373]">34 total</span>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-[#EBEBEB] flex flex-shrink-0">
        {tabs.map((t, i) => (
          <div
            key={t}
            className="flex-1 py-1.5 text-center text-[5.5px] font-bold"
            style={{ color: i === tab ? '#6B6CF4' : '#AAAAAA', borderBottom: i === tab ? '1.5px solid #6B6CF4' : '1.5px solid transparent' }}
          >
            {t}
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-hidden bg-[#F8F8F8] p-2 space-y-1.5">
        {orders.map((o) => (
          <div key={o.id} className="bg-white rounded-xl p-2 flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-[#F5F5F5] flex items-center justify-center flex-shrink-0">
              <span className="text-[5.5px] font-bold text-[#737373]">{o.customer.charAt(0)}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[6.5px] font-semibold text-[#0A0A0A] truncate">{o.customer}</div>
              <div className="text-[5.5px] text-[#AAAAAA]">{o.id} · {o.items}</div>
            </div>
            <div className="text-right flex-shrink-0">
              <div className="text-[6.5px] font-bold text-[#0A0A0A]">{o.amt}</div>
              <div className="text-[5px] font-bold px-1 py-px rounded-full mt-0.5" style={{ color: o.tc, backgroundColor: o.sc }}>
                {o.status}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PaymentsScreen() {
  const txns = [
    { label: 'Payout',        amt: '+₦45,000', date: 'Oct 12', color: '#22C55E', icon: '↑' },
    { label: 'Sale — #0021',  amt: '+₦8,500',  date: 'Oct 12', color: '#22C55E', icon: '↑' },
    { label: 'Payout',        amt: '+₦82,000', date: 'Oct 5',  color: '#22C55E', icon: '↑' },
    { label: 'Sale — #0018',  amt: '+₦11,200', date: 'Oct 9',  color: '#22C55E', icon: '↑' },
  ];
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="bg-white border-b border-[#EBEBEB] px-3 py-2 flex-shrink-0">
        <span className="text-[8px] font-bold text-[#0A0A0A]">Payments</span>
      </div>

      <div className="flex-1 p-2 space-y-1.5 overflow-hidden bg-[#F8F8F8]">
        {/* Earnings card */}
        <div className="rounded-xl p-3 text-white" style={{ background: 'linear-gradient(135deg,#3D35C0 0%,#6B6CF4 100%)' }}>
          <div className="text-[6px] text-white/60 uppercase tracking-widest font-bold">Total Earnings · Oct</div>
          <div className="text-[16px] font-black leading-tight mt-0.5">₦248,500</div>
          <div className="text-[5.5px] text-white/60 mt-0.5 flex items-center gap-1">
            <span className="text-[#86EFAC]">↑ 12%</span> vs last month
          </div>
          <div className="mt-2 pt-2 border-t border-white/20 flex items-center justify-between">
            <div>
              <div className="text-[5px] text-white/50">Available for payout</div>
              <div className="text-[8px] font-bold text-white">₦95,000</div>
            </div>
            <div className="bg-white/20 rounded-lg px-2 py-1">
              <span className="text-[6px] text-white font-bold">Withdraw →</span>
            </div>
          </div>
        </div>

        {/* Bank account */}
        <div className="bg-white rounded-xl p-2 flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#ECFDF5] flex items-center justify-center flex-shrink-0">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2">
              <rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[6.5px] font-semibold text-[#0A0A0A]">GTBank •••• 4521</div>
            <div className="text-[5.5px] text-[#22C55E] font-medium">✓ Connected</div>
          </div>
          <div className="text-[5.5px] text-[#6B6CF4] font-bold">Change</div>
        </div>

        {/* Transactions */}
        <div className="bg-white rounded-xl overflow-hidden">
          <div className="px-2 pt-1.5 pb-1 border-b border-[#F5F5F5]">
            <span className="text-[6px] font-bold text-[#737373] uppercase tracking-widest">Transactions</span>
          </div>
          {txns.map((t, i) => (
            <div key={i} className="px-2 py-1.5 flex items-center gap-2 border-t border-[#F5F5F5] first:border-0">
              <div className="w-4 h-4 rounded-full bg-[#ECFDF5] flex items-center justify-center flex-shrink-0">
                <span className="text-[7px]" style={{ color: t.color }}>{t.icon}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[6px] font-semibold text-[#0A0A0A] truncate">{t.label}</div>
                <div className="text-[5px] text-[#AAAAAA]">{t.date}</div>
              </div>
              <span className="text-[6.5px] font-bold flex-shrink-0" style={{ color: t.color }}>{t.amt}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Screens config ─────────────────────────────────────────────────────────────

const SCREENS = [
  { id: 'dashboard', label: 'Dashboard',  url: 'vendor/dashboard',  Component: DashboardScreen },
  { id: 'products',  label: 'Products',   url: 'vendor/products',   Component: ProductsScreen  },
  { id: 'orders',    label: 'Orders',     url: 'vendor/orders',     Component: OrdersScreen    },
  { id: 'payments',  label: 'Payments',   url: 'vendor/payments',   Component: PaymentsScreen  },
];

// ── Root component ─────────────────────────────────────────────────────────────

export default function StorePreviewMockup() {
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState(1);

  useEffect(() => {
    const t = setInterval(() => {
      setDir(1);
      setIdx((i) => (i + 1) % SCREENS.length);
    }, 4000);
    return () => clearInterval(t);
  }, []);

  const screen = SCREENS[idx];

  return (
    <div className="w-full h-full flex flex-col rounded-2xl overflow-hidden shadow-2xl relative">
      {/* Browser chrome */}
      <div className="bg-[#1C1C1C] px-3 py-2 flex items-center gap-2 flex-shrink-0 z-10">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
        </div>
        <div className="flex-1 bg-[#2C2C2C] rounded-md px-2 py-[3px] flex items-center gap-1 overflow-hidden">
          <svg width="6" height="6" viewBox="0 0 24 24" fill="none" stroke="#4B4B4B" strokeWidth="2">
            <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <AnimatePresence mode="wait">
            <motion.span
              key={screen.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="text-[6.5px] text-white/30 font-medium tracking-wide truncate"
            >
              kuxtoma.com/{screen.url}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* Sidebar + content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Mini sidebar */}
        <div className="bg-[#0A0A0A] w-10 flex flex-col items-center py-2 gap-2 flex-shrink-0">
          {/* Logo */}
          <div className="w-5 h-5 rounded-[3px] bg-[#6B6CF4] flex items-center justify-center mb-1">
            <span className="text-white text-[7px] font-black">K</span>
          </div>
          {[
            { id: 'dashboard', icon: <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>, label: 'Home' },
            { id: 'products',  icon: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></>, label: 'Products' },
            { id: 'orders',    icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></>, label: 'Orders' },
            { id: 'payments',  icon: <><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></>, label: 'Payments' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => { setDir(SCREENS.findIndex(s => s.id === item.id) > idx ? 1 : -1); setIdx(SCREENS.findIndex(s => s.id === item.id)); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
              style={{ backgroundColor: screen.id === item.id ? '#6B6CF4' : 'transparent' }}
              title={item.label}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={screen.id === item.id ? 'white' : '#555'} strokeWidth="1.8">
                {item.icon}
              </svg>
            </button>
          ))}
        </div>

        {/* Main content — animated */}
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={screen.id}
            custom={dir}
            initial={{ x: dir * 30, opacity: 0 }}
            animate={{ x: 0,        opacity: 1 }}
            exit={{   x: dir * -30, opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            <screen.Component />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
