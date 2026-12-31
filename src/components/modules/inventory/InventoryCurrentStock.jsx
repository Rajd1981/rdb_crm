import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Package, Search, RefreshCw, Filter, Layers, 
  IndianRupee, TrendingUp, AlertTriangle, CheckCircle2,
  Boxes, ChevronDown, Download
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function InventoryCurrentStock({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, IN_STOCK, LOW_STOCK, OUT_OF_STOCK

  // 1. Fetch Master Inventory & Metadata
  const loadStockData = useCallback(async () => {
    setLoading(true);
    try {
      const [metaRes, itemsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/inventory_item_action.php?action=metadata&branch_id=${branchId}`, {
          headers: { 'X-Session-Id': String(sessionId) }
        }),
        fetch(`${API_BASE_URL}/inventory_item_action.php?branch_id=${branchId}`, {
          headers: { 'X-Session-Id': String(sessionId) }
        })
      ]);

      const metaJson = await metaRes.json();
      const itemsJson = await itemsRes.json();

      if (metaJson.status === 'success') {
        setClasses(metaJson.classes || []);
        setCategories(metaJson.categories || []);
      }

      if (itemsJson.status === 'success') {
        setItems(itemsJson.data || []);
      }
    } catch (err) {
      console.error('Failed to load current stock items:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    loadStockData();
  }, [loadStockData]);

  // 2. Filter & Search Logic
  const filteredItems = useMemo(() => {
    return items.filter(it => {
      const q = searchTerm.toLowerCase();
      const matchSearch = (
        it.item_name?.toLowerCase().includes(q) ||
        it.item_code?.toLowerCase().includes(q)
      );

      const matchClass = selectedClass === 'ALL' || String(it.class_id) === String(selectedClass);
      const matchCat = selectedCategory === 'ALL' || String(it.category_id) === String(selectedCategory);

      let matchStatus = true;
      const qty = parseInt(it.stock_quantity, 10) || 0;
      if (statusFilter === 'IN_STOCK') matchStatus = qty > 10;
      if (statusFilter === 'LOW_STOCK') matchStatus = qty > 0 && qty <= 10;
      if (statusFilter === 'OUT_OF_STOCK') matchStatus = qty <= 0;

      return matchSearch && matchClass && matchCat && matchStatus;
    });
  }, [items, searchTerm, selectedClass, selectedCategory, statusFilter]);

  // 3. Stock Analytics & Total Valuation
  const analytics = useMemo(() => {
    let totalUnits = 0;
    let purchaseValuation = 0;
    let retailValuation = 0;
    let outOfStockCount = 0;
    let lowStockCount = 0;

    items.forEach(it => {
      const qty = parseInt(it.stock_quantity, 10) || 0;
      const pPrice = parseFloat(it.purchase_price || 0);
      const sPrice = parseFloat(it.sell_price || 0);

      totalUnits += qty;
      purchaseValuation += (qty * pPrice);
      retailValuation += (qty * sPrice);

      if (qty <= 0) outOfStockCount++;
      else if (qty <= 10) lowStockCount++;
    });

    return {
      totalUnits,
      purchaseValuation,
      retailValuation,
      totalSKUs: items.length,
      outOfStockCount,
      lowStockCount
    };
  }, [items]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Package size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Current Stock Inventory</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Live on-hand counts, item valuations, and warehouse availability across all classes
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadStockData}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Stock</span>
        </button>
      </div>

      {/* Analytics Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Total In-Stock Units</span>
            <span className="text-base font-extrabold text-slate-800 font-mono mt-0.5 block">
              {analytics.totalUnits.toLocaleString('en-IN')} Pcs
            </span>
            <span className="text-[10px] text-slate-500 font-semibold">{analytics.totalSKUs} unique products</span>
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700">
            <Boxes size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Cost Valuation (Purchase)</span>
            <span className="text-base font-extrabold text-slate-800 font-mono mt-0.5 block">
              ₹{analytics.purchaseValuation.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-[10px] text-emerald-600 font-semibold">Total capital invested</span>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
            <IndianRupee size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Retail Value (Expected)</span>
            <span className="text-base font-extrabold text-emerald-700 font-mono mt-0.5 block">
              ₹{analytics.retailValuation.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-[10px] text-slate-500 font-semibold">Gross revenue potential</span>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
            <TrendingUp size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Stock Health</span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs font-bold text-amber-600">{analytics.lowStockCount} Low</span>
              <span className="text-slate-300">|</span>
              <span className="text-xs font-bold text-rose-600">{analytics.outOfStockCount} Out</span>
            </div>
            <span className="text-[10px] text-slate-400">Needs attention</span>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700">
            <AlertTriangle size={18} />
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search item code, description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Class Filter */}
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Classes</option>
            <option value="0">General (Universal)</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.class_name}</option>
            ))}
          </select>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.category_name}</option>
            ))}
          </select>

          {/* Stock Condition */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Stock Statuses</option>
            <option value="IN_STOCK">Adequate (&gt; 10)</option>
            <option value="LOW_STOCK">Low Stock (1 - 10)</option>
            <option value="OUT_OF_STOCK">Out of Stock (0)</option>
          </select>
        </div>
      </div>

      {/* Main Stock Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <RefreshCw size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Fetching inventory stock counts...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <Package size={32} className="mx-auto mb-2 opacity-40" />
            <p>No inventory items match your current filter selection.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Item Code</th>
                <th className="py-3 px-3.5">Product Name</th>
                <th className="py-3 px-3.5">Category</th>
                <th className="py-3 px-3.5">Target Class</th>
                <th className="py-3 px-3.5 text-right">Cost Price (₹)</th>
                <th className="py-3 px-3.5 text-right">Retail Price (₹)</th>
                <th className="py-3 px-3.5 text-center">In Stock</th>
                <th className="py-3 px-3.5 text-right">Total Value (₹)</th>
                <th className="py-3 px-3.5 text-center w-28">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredItems.map((it, idx) => {
                const qty = parseInt(it.stock_quantity, 10) || 0;
                const cost = parseFloat(it.purchase_price || 0);
                const retail = parseFloat(it.sell_price || 0);
                const stockVal = qty * cost;

                return (
                  <tr key={it.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-900">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                        {it.item_code}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 font-bold text-slate-900">{it.item_name}</td>
                    <td className="py-3 px-3.5 font-semibold text-slate-600">{it.category_name}</td>
                    <td className="py-3 px-3.5 text-slate-600">{it.class_name}</td>
                    <td className="py-3 px-3.5 text-right font-mono text-slate-500">₹{cost.toFixed(2)}</td>
                    <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-800">₹{retail.toFixed(2)}</td>
                    <td className="py-3 px-3.5 text-center font-mono font-extrabold text-sm">
                      <span className={qty === 0 ? 'text-rose-600' : qty <= 10 ? 'text-amber-600' : 'text-slate-800'}>
                        {qty} {it.unit}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900">
                      ₹{stockVal.toFixed(2)}
                    </td>
                    <td className="py-3 px-3.5 text-center">
                      {qty === 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          Out of Stock
                        </span>
                      ) : qty <= 10 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Low Stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Sufficient
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}