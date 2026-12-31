import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  AlertOctagon, Search, RefreshCw, Layers, 
  IndianRupee, Plus, CheckCircle2, AlertCircle, 
  Loader2, X, ArrowUpRight
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function InventoryOutOfStock({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Quick Restock Modal
  const [restockModalItem, setRestockModalItem] = useState(null);
  const [addQty, setAddQty] = useState('');
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // 1. Fetch Out-of-Stock Items (stock_quantity <= 0)
  const fetchOutOfStock = useCallback(async () => {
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
        const raw = itemsJson.data || [];
        // Strictly filter 0 or negative items
        const zeroItems = raw.filter(it => (parseInt(it.stock_quantity, 10) || 0) <= 0);
        setItems(zeroItems);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchOutOfStock();
  }, [fetchOutOfStock]);

  // 2. Handle Instant Restock via POST to inventory_item_action.php
  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    const qty = parseInt(addQty, 10);
    if (!qty || qty <= 0) {
      alert('Please enter a valid stock increment greater than 0.');
      return;
    }

    setUpdating(true);
    try {
      const payload = {
        id: restockModalItem.id,
        category_id: restockModalItem.category_id,
        class_id: restockModalItem.class_id,
        item_name: restockModalItem.item_name,
        purchase_price: restockModalItem.purchase_price,
        sell_price: restockModalItem.sell_price,
        stock_quantity: qty, // New direct restock balance
        unit: restockModalItem.unit,
        status: 'active'
      };

      const res = await fetch(`${API_BASE_URL}/inventory_item_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: `Stock replenished for "${restockModalItem.item_name}"!` });
        setRestockModalItem(null);
        setAddQty('');
        fetchOutOfStock();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Restock failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to connect to inventory server.' });
    } finally {
      setUpdating(false);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter(it => {
      const q = searchTerm.toLowerCase();
      return (
        it.item_name?.toLowerCase().includes(q) ||
        it.item_code?.toLowerCase().includes(q) ||
        it.category_name?.toLowerCase().includes(q)
      );
    });
  }, [items, searchTerm]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
            <AlertOctagon size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-rose-950">Out of Stock Inventory (Zero Stock)</h2>
            <p className="text-[11px] text-rose-700 mt-0.5">
              Items currently depleted (0 quantity remaining). Sell entries for these items are automatically blocked.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchOutOfStock}
          disabled={loading}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-800 font-bold transition cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Depleted Items</span>
        </button>
      </div>

      {feedback.message && (
        <div className={`flex items-center gap-2 p-3 rounded-xl border ${feedback.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span className="font-semibold">{feedback.message}</span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Total Depleted SKUs</span>
            <span className="text-xl font-extrabold text-rose-600 font-mono mt-0.5 block">{items.length} Products</span>
            <span className="text-[10.5px] text-slate-500 font-medium">Blocking package kit sales</span>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 text-rose-600">
            <AlertOctagon size={22} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Average Sell Price of Missing Items</span>
            <span className="text-xl font-extrabold text-slate-800 font-mono mt-0.5 block">
              ₹{items.length > 0 ? (items.reduce((acc, it) => acc + parseFloat(it.sell_price || 0), 0) / items.length).toFixed(2) : '0.00'}
            </span>
            <span className="text-[10.5px] text-slate-500 font-medium">Potential missed revenue per sale</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 text-slate-700">
            <IndianRupee size={22} />
          </div>
        </div>
      </div>

      {/* Search Input */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-xs">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search out-of-stock item name or code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
        </div>
      </div>

      {/* Out of Stock Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <RefreshCw size={24} className="mx-auto animate-spin mb-2 text-rose-600" />
            <p>Scanning inventory for zero-stock items...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-20 text-center text-emerald-700">
            <CheckCircle2 size={36} className="mx-auto mb-2 opacity-80" />
            <h3 className="font-bold text-sm">All Inventory Stocked!</h3>
            <p className="text-[11px] text-slate-500 mt-1">There are currently no items with 0 stock in this academic session.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Item Code</th>
                <th className="py-3 px-3.5">Item Name</th>
                <th className="py-3 px-3.5">Category</th>
                <th className="py-3 px-3.5">Target Class</th>
                <th className="py-3 px-3.5 text-right">Selling Price</th>
                <th className="py-3 px-3.5 text-center">Remaining</th>
                <th className="py-3 px-3.5 text-center w-36">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredItems.map((it, idx) => (
                <tr key={it.id} className="hover:bg-rose-50/40 transition">
                  <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-3.5 font-mono font-bold text-slate-900">
                    <span className="bg-rose-50 text-rose-800 px-2 py-0.5 rounded border border-rose-200 text-[11px]">
                      {it.item_code}
                    </span>
                  </td>
                  <td className="py-3 px-3.5 font-bold text-slate-900">{it.item_name}</td>
                  <td className="py-3 px-3.5 font-semibold text-slate-600">{it.category_name}</td>
                  <td className="py-3 px-3.5 text-slate-600">{it.class_name}</td>
                  <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-800">
                    ₹{parseFloat(it.sell_price || 0).toFixed(2)}
                  </td>
                  <td className="py-3 px-3.5 text-center font-mono font-extrabold text-rose-600">
                    0 {it.unit}
                  </td>
                  <td className="py-3 px-3.5 text-center">
                    <button
                      type="button"
                      onClick={() => setRestockModalItem(it)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] text-white hover:bg-slate-800 transition font-bold text-xs cursor-pointer shadow-xs"
                    >
                      <Plus size={13} />
                      <span>Restock Now</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Quick Restock Modal */}
      {restockModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b pb-3">
              <span className="font-bold text-slate-900 text-xs">
                Quick Restock Product
              </span>
              <button 
                onClick={() => setRestockModalItem(null)} 
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                <div className="font-bold text-slate-900">{restockModalItem.item_name}</div>
                <div className="text-[11px] font-mono text-slate-500">
                  Code: <b>{restockModalItem.item_code}</b> | Unit: <b>{restockModalItem.unit}</b>
                </div>
              </div>

              <form onSubmit={handleRestockSubmit} className="space-y-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Received Quantity ({restockModalItem.unit}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    autoFocus
                    placeholder="e.g. 50"
                    value={addQty}
                    onChange={(e) => setAddQty(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 focus:bg-white outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRestockModalItem(null)}
                    className="px-4 py-2 rounded-xl border text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updating}
                    className="px-5 py-2 rounded-xl bg-emerald-700 text-white font-bold text-xs hover:bg-emerald-800 transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    {updating ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    <span>Add to Stock</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}