'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Data ──────────────────────────────────────────────────────────────────────

const STATS = [
  { label: 'Revenue',   value: '₦485.2K', trend: '+12%' },
  { label: 'Orders',    value: '124',      trend: '+8%'  },
  { label: 'Customers', value: '89',       trend: '+5%'  },
  { label: 'Products',  value: '34',       trend: ''     },
];

const BAR_HEIGHTS = [40, 62, 48, 80, 55, 92, 70];

const ORDERS = [
  { id: 'KX1042', name: 'Chioma A.',  amount: '₦35,000', status: 'Paid',    method: 'Online',        date: 'Jun 21' },
  { id: 'KX1041', name: 'David O.',   amount: '₦8,500',  status: 'Pending', method: 'Bank Transfer', date: 'Jun 20' },
  { id: 'KX1040', name: 'Ngozi B.',   amount: '₦12,000', status: 'Shipped', method: 'Online',        date: 'Jun 19' },
  { id: 'KX1039', name: 'Emeka U.',   amount: '₦28,000', status: 'Paid',    method: 'Online',        date: 'Jun 18' },
  { id: 'KX1038', name: 'Temi K.',    amount: '₦5,000',  status: 'Pending', method: 'Bank Transfer', date: 'Jun 17' },
];

const PRODUCTS = [
  { name: 'Ankara Fabric Set',  price: '₦12,500', stock: 15, active: true  },
  { name: 'Leather Handbag',    price: '₦28,000', stock: 8,  active: true  },
  { name: 'Silk Headwrap',      price: '₦4,500',  stock: 32, active: true  },
  { name: 'Beaded Necklace',    price: '₦8,000',  stock: 0,  active: false },
  { name: 'Kente Dress',        price: '₦35,000', stock: 5,  active: true  },
];

const TRANSACTIONS = [
  { ref: 'TXN-8821', name: 'Order Payment', amount: '₦35,000', type: 'credit' },
  { ref: 'TXN-8820', name: 'Order Payment', amount: '₦12,000', type: 'credit' },
  { ref: 'TXN-8819', name: 'Withdrawal',    amount: '₦50,000', type: 'debit'  },
  { ref: 'TXN-8818', name: 'Order Payment', amount: '₦28,000', type: 'credit' },
];

const CUSTOMERS = [
  { name: 'Chioma A.', location: 'Lagos',  orders: 8, spent: '₦185,000' },
  { name: 'David O.',  location: 'Abuja',  orders: 3, spent: '₦42,500'  },
  { name: 'Ngozi B.',  location: 'PH',     orders: 5, spent: '₦76,000'  },
  { name: 'Emeka U.',  location: 'Enugu',  orders: 2, spent: '₦56,000'  },
  { name: 'Temi K.',   location: 'Ibadan', orders: 1, spent: '₦5,000'   },
];

const SCREENS = ['Dashboard', 'Products', 'Orders', 'Payments', 'Customers'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === 'Paid'    ? 'bg-accent text-white' :
    status === 'Pending' ? 'border border-warning/60 text-warning-strong' :
                           'border border-hairline text-muted';
  return <span className={`text-[7px] font-bold uppercase px-1.5 py-0.5 ${cls}`}>{status}</span>;
}

// ─── Screen components ─────────────────────────────────────────────────────────

function DashboardScreen() {
  return (
    <div className="p-3 space-y-2.5">
      <p className="text-[7px] font-bold uppercase tracking-widest text-muted">Overview — June 2025</p>
      <div className="grid grid-cols-2 gap-1.5">
        {STATS.map((s) => (
          <div key={s.label} className="bg-page border border-hairline px-2.5 py-2">
            <p className="text-[7px] text-muted uppercase tracking-wider mb-1">{s.label}</p>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-ink leading-none">{s.value}</p>
              {s.trend && <span className="text-[7px] font-bold text-success-strong">{s.trend}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="bg-page border border-hairline px-3 py-2.5">
        <p className="text-[7px] font-bold uppercase tracking-wider text-muted mb-2">Revenue · Last 7 days</p>
        <div className="flex items-end gap-1.5 h-14">
          {BAR_HEIGHTS.map((h, i) => (
            <div key={i} className="flex-1 flex flex-col justify-end">
              <div className="w-full bg-accent" style={{ height: `${h}%` }} />
            </div>
          ))}
        </div>
        <div className="flex mt-1">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i} className="flex-1 text-center text-[6px] text-muted">{d}</span>
          ))}
        </div>
      </div>
      <div className="bg-page border border-hairline">
        <div className="px-3 py-2 border-b border-hairline flex items-center justify-between">
          <p className="text-[7px] font-bold uppercase tracking-wider text-muted">Recent Orders</p>
          <p className="text-[7px] text-muted uppercase tracking-wider">View All →</p>
        </div>
        {ORDERS.slice(0, 4).map((o) => (
          <div key={o.id} className="px-3 py-2 flex items-center justify-between border-b border-hairline last:border-b-0">
            <div>
              <p className="text-[8px] font-bold text-ink">{o.name}</p>
              <p className="text-[7px] text-muted">{o.method}</p>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-[8px] font-bold text-ink">{o.amount}</p>
              <StatusBadge status={o.status} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProductsScreen() {
  return (
    <div className="p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <p className="text-[7px] font-bold uppercase tracking-widest text-muted">Products — 34 items</p>
        <span className="bg-accent text-white text-[7px] font-bold uppercase tracking-wider px-2 py-1">+ Add Product</span>
      </div>
      <div className="bg-page border border-hairline px-2.5 py-1.5 flex items-center gap-2">
        <span className="text-[8px] text-muted">⌕</span>
        <span className="text-[8px] text-muted">Search products...</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5 mb-1">
        {[
          { label: 'Active', value: '29', color: 'text-success-strong' },
          { label: 'Draft',  value: '5',  color: 'text-muted' },
        ].map((s) => (
          <div key={s.label} className="bg-page border border-hairline px-2.5 py-2 flex items-center justify-between">
            <p className="text-[7px] text-muted uppercase tracking-wider">{s.label}</p>
            <p className={`text-[11px] font-bold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>
      <div className="bg-page border border-hairline">
        {PRODUCTS.map((p) => (
          <div key={p.name} className="px-3 py-2.5 flex items-center justify-between border-b border-hairline last:border-b-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 bg-soft flex-shrink-0" />
              <div>
                <p className="text-[8px] font-bold text-ink">{p.name}</p>
                <p className="text-[7px] text-muted">Stock: {p.stock}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-[8px] font-bold text-ink">{p.price}</p>
              <span className={`text-[7px] font-bold uppercase px-1.5 py-0.5 ${p.active ? 'bg-success/15 text-success-strong' : 'bg-soft text-muted'}`}>
                {p.active ? 'Active' : 'Draft'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function OrdersScreen() {
  return (
    <div className="p-3 space-y-2.5">
      <p className="text-[7px] font-bold uppercase tracking-widest text-muted">Orders — 124 total</p>
      <div className="flex gap-1">
        {['All', 'Paid', 'Pending', 'Shipped'].map((tab, i) => (
          <span key={tab} className={`text-[7px] font-bold uppercase tracking-wider px-2.5 py-1 ${i === 0 ? 'bg-deep text-white' : 'bg-page border border-hairline text-muted'}`}>
            {tab}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {[
          { label: 'This Month', value: '₦325K', trend: '+18%' },
          { label: 'Pending',    value: '12',     trend: ''      },
        ].map((s) => (
          <div key={s.label} className="bg-page border border-hairline px-2.5 py-2">
            <p className="text-[7px] text-muted uppercase tracking-wider mb-1">{s.label}</p>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-ink leading-none">{s.value}</p>
              {s.trend && <span className="text-[7px] font-bold text-success-strong">{s.trend}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="bg-page border border-hairline">
        {ORDERS.map((o) => (
          <div key={o.id} className="px-3 py-2.5 flex items-center justify-between border-b border-hairline last:border-b-0">
            <div>
              <p className="text-[8px] font-bold text-ink">{o.name}</p>
              <p className="text-[7px] text-muted">#{o.id} · {o.date}</p>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-[8px] font-bold text-ink">{o.amount}</p>
              <StatusBadge status={o.status} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PaymentsScreen() {
  return (
    <div className="p-3 space-y-2.5">
      <p className="text-[7px] font-bold uppercase tracking-widest text-muted">Payments</p>
      <div className="bg-accent text-white px-3 py-4">
        <p className="text-[7px] uppercase tracking-wider text-white/60 mb-1">Total Earnings</p>
        <p className="text-2xl font-bold leading-none tracking-tight">₦485,200</p>
        <div className="flex items-center justify-between mt-3">
          <p className="text-[7px] text-white/60">Available for withdrawal</p>
          <span className="text-[7px] font-bold uppercase bg-page text-accent px-2 py-1">Withdraw</span>
        </div>
      </div>
      <div className="bg-page border border-hairline px-3 py-2.5 flex items-center justify-between">
        <div>
          <p className="text-[7px] text-muted uppercase tracking-wider mb-0.5">Bank Account</p>
          <p className="text-[8px] font-bold text-ink">GTBank — ****4521</p>
        </div>
        <span className="text-[7px] font-bold text-accent uppercase cursor-pointer">Change</span>
      </div>
      <div className="bg-page border border-hairline">
        <div className="px-3 py-2 border-b border-hairline">
          <p className="text-[7px] font-bold uppercase tracking-wider text-muted">Transaction History</p>
        </div>
        {TRANSACTIONS.map((t) => (
          <div key={t.ref} className="px-3 py-2.5 flex items-center justify-between border-b border-hairline last:border-b-0">
            <div>
              <p className="text-[8px] font-bold text-ink">{t.name}</p>
              <p className="text-[7px] text-muted">{t.ref}</p>
            </div>
            <p className={`text-[8px] font-bold ${t.type === 'credit' ? 'text-success-strong' : 'text-danger-strong'}`}>
              {t.type === 'credit' ? '+' : '−'}{t.amount}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function CustomersScreen() {
  return (
    <div className="p-3 space-y-2.5">
      <p className="text-[7px] font-bold uppercase tracking-widest text-muted">Customers — 89 total</p>
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { label: 'Total',       value: '89'  },
          { label: 'Repeat',      value: '42'  },
          { label: 'Avg. Orders', value: '3.8' },
        ].map((s) => (
          <div key={s.label} className="bg-page border border-hairline px-2 py-2 text-center">
            <p className="text-[11px] font-bold text-ink">{s.value}</p>
            <p className="text-[6px] text-muted uppercase tracking-wider leading-tight mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>
      <div className="bg-page border border-hairline">
        <div className="px-3 py-2 border-b border-hairline grid grid-cols-3 gap-2">
          <p className="text-[6px] font-bold uppercase tracking-wider text-muted">Name</p>
          <p className="text-[6px] font-bold uppercase tracking-wider text-muted text-center">Orders</p>
          <p className="text-[6px] font-bold uppercase tracking-wider text-muted text-right">Total Spent</p>
        </div>
        {CUSTOMERS.map((c) => (
          <div key={c.name} className="px-3 py-2.5 border-b border-hairline last:border-b-0 grid grid-cols-3 gap-2 items-center">
            <div>
              <p className="text-[8px] font-bold text-ink">{c.name}</p>
              <p className="text-[7px] text-muted">{c.location}</p>
            </div>
            <p className="text-[8px] font-bold text-ink text-center">{c.orders}</p>
            <p className="text-[8px] font-bold text-ink text-right">{c.spent}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const SCREEN_COMPONENTS = [DashboardScreen, ProductsScreen, OrdersScreen, PaymentsScreen, CustomersScreen];

// ─── Main ──────────────────────────────────────────────────────────────────────

export default function DashboardMockup() {
  const [active, setActive] = useState(0);
  const [dir, setDir] = useState(1);

  useEffect(() => {
    const t = setInterval(() => {
      setDir(1);
      setActive((p) => (p + 1) % SCREENS.length);
    }, 3800);
    return () => clearInterval(t);
  }, []);

  const go = (i: number) => {
    if (i === active) return;
    setDir(i > active ? 1 : -1);
    setActive(i);
  };

  const ActiveScreen = SCREEN_COMPONENTS[active];

  return (
    <div className="relative">
      {/* Browser chrome */}
      <div className="bg-ink/90 h-9 flex items-center px-3 gap-3">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => <div key={i} className="w-2.5 h-2.5 bg-white/15" />)}
        </div>
        <div className="flex-1 bg-white/10 h-5 flex items-center px-2.5 mx-1">
          <span className="text-[9px] text-white/30 font-mono">vendor.kuxtoma.com/dashboard</span>
        </div>
      </div>

      {/* Dashboard shell */}
      <div className="flex bg-soft overflow-hidden" style={{ height: '560px' }}>
        {/* Sidebar */}
        <div className="w-28 sm:w-32 bg-deep flex-shrink-0 py-3">
          <p className="px-3 text-[7px] font-bold uppercase tracking-widest text-white/25 mb-3">
            Adaeze Store
          </p>
          {SCREENS.map((label, i) => (
            <button
              key={label}
              onClick={() => go(i)}
              style={{ width: 'calc(100% - 16px)' }}
              className={`block mx-2 mb-0.5 px-2 py-2 text-left text-[8px] font-bold uppercase tracking-wider transition-colors ${
                i === active ? 'bg-white text-deep' : 'text-white/35 hover:text-white/60'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Main content — animated */}
        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div
              key={active}
              custom={dir}
              initial={{ x: dir * 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: dir * -24, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="absolute inset-0 overflow-y-auto"
            >
              <ActiveScreen />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Shadow tile */}
      <div className="absolute -bottom-2 -right-2 w-full h-full border border-white/20 -z-10" />
    </div>
  );
}
