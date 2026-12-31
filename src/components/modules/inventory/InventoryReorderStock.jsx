import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  RotateCcw, Search, RefreshCw, Layers, 
  IndianRupee, Plus, CheckCircle2, AlertCircle, 
  Loader2, X, SlidersHorizontal, ShoppingCart
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function InventoryReorderStock({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Configurable reorder threshold (Default <= 10)
  const [reorderThreshold, setReorderThreshold] = useState(10);

  // Quick Reorder/Restock Modal
  const [activeItem, setActiveItem] = useState(null);
  const [incomingQty, setIncomingQty] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // 1. Fetch Inventory Items
  const loadInventory = useCallback(async () => {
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
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  // 2. Filter items strictly at or below threshold
  const reorderList = useMemo(() => {
    return items.filter(it => {
      const qty = parseInt(it.stock_quantity, 10) || 0;
      const isUnderThreshold = qty <= reorderThreshold;
      const q = searchTerm.toLowerCase();
      const matchSearch = (
        it.item_name?.toLowerCase().includes(q) ||
        it.item_code?.toLowerCase().includes(q)
      );
      return isUnderThreshold && matchSearch;
    });
  }, [items, reorderThreshold, searchTerm]);

  // 3. Submit Reorder Restock Update
  const handleReorderSubmit = async (e) => {
    e.preventDefault();
    const addAmt = parseInt(incomingQty, 10);
    if (!addAmt || addAmt <= 0) {
      alert('Please enter a valid incoming stock quantity.');
      return;
    }

    setSaving(true);
    try {
      const currentQty = parseInt(activeItem.stock_quantity, 10) || 0;
      const newTotal = currentQty + addAmt;

      const payload = {
        id: activeItem.id,
        category_id: activeItem.category_id,
        class_id: activeItem.class_id,
        item_name: activeItem.item_name,
        purchase_price: activeItem.purchase_price,
        sell_price: activeItem.sell_price,
        stock_quantity: newTotal, // Incremented stock balance
        unit: activeItem.unit,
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
        setFeedback({ 
          type: 'success', 
          message: `Added +${addAmt} ${activeItem.unit} to "${activeItem.item_name}". New balance: ${newTotal}.` 
        });
        setActiveItem(null);
        setIncomingQty('');
        loadInventory();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Restock failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to connect to inventory server.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white shadow-xs">
            <RotateCcw size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-amber-950">Inventory Reorder Planning</h2>
            <p className="text-[11px] text-amber-700 mt-0.5">
              Items approaching critical stock thresholds. Order from publishers or vendors before stockouts occur.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadInventory}
          disabled={loading}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-amber-200 bg-white hover:bg-amber-50 text-amber-800 font-bold transition cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Analysis</span>
        </button>
      </div>

      {feedback.message && (
        <div className={`flex items-center gap-2 p-3 rounded-xl border ${feedback.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span className="font-semibold">{feedback.message}</span>
        </div>
      )}

      {/* Controls & Threshold Slider */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search low-stock item..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
        </div>

        {/* Dynamic Threshold Adjustment */}
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 px-3.5 py-1.5 rounded-xl">
          <SlidersHorizontal size={14} className="text-slate-500" />
          <span className="font-bold text-slate-700">Reorder Threshold:</span>
          <select
            value={reorderThreshold}
            onChange={(e) => setReorderThreshold(parseInt(e.target.value, 10))}
            className="bg-white border border-slate-200 rounded-lg px-2 py-0.5 font-bold font-mono outline-none cursor-pointer"
          >
            <option value="5">≤ 5 Units</option>
            <option value="10">≤ 10 Units (Standard)</option>
            <option value="20">≤ 20 Units</option>
            <option value="50">≤ 50 Units (Early Warning)</option>
          </select>
          <span className="text-[10.5px] text-slate-400">({reorderList.length} items flagged)</span>
        </div>
      </div>

      {/* Reorder Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <RefreshCw size={24} className="mx-auto animate-spin mb-2 text-amber-600" />
            <p>Analyzing inventory thresholds...</p>
          </div>
        ) : reorderList.length === 0 ? (
          <div className="py-20 text-center text-emerald-700">
            <CheckCircle2 size={36} className="mx-auto mb-2 opacity-80" />
            <h3 className="font-bold text-sm">All Inventory Levels Safe!</h3>
            <p className="text-[11px] text-slate-500 mt-1">No items are below the {reorderThreshold} unit threshold.</p>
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
                <th className="py-3 px-3.5 text-right">Cost Price (₹)</th>
                <th className="py-3 px-3.5 text-center">Current Stock</th>
                <th className="py-3 px-3.5 text-center">Urgency</th>
                <th className="py-3 px-3.5 text-center w-36">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {reorderList.map((it, idx) => {
                const qty = parseInt(it.stock_quantity, 10) || 0;
                const isZero = qty <= 0;

                return (
                  <tr key={it.id} className="hover:bg-amber-50/30 transition">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-900">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                        {it.item_code}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 font-bold text-slate-900">{it.item_name}</td>
                    <td className="py-3 px-3.5 font-semibold text-slate-600">{it.category_name}</td>
                    <td className="py-3 px-3.5 text-slate-600">{it.class_name}</td>
                    <td className="py-3 px-3.5 text-right font-mono text-slate-700">
                      ₹{parseFloat(it.purchase_price || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-3.5 text-center font-mono font-extrabold text-sm">
                      <span className={isZero ? 'text-rose-600' : 'text-amber-700'}>
                        {qty} {it.unit}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-center">
                      {isZero ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          CRITICAL (0 Left)
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Reorder Soon
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => setActiveItem(it)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] text-white hover:bg-slate-800 transition font-bold text-xs cursor-pointer shadow-xs"
                      >
                        <Plus size={13} />
                        <span>Add Stock</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Quick Add Stock Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b pb-3">
              <span className="font-bold text-slate-900 text-xs">
                Receive Reorder Shipment
              </span>
              <button 
                onClick={() => setActiveItem(null)} 
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                <div className="font-bold text-slate-900">{activeItem.item_name}</div>
                <div className="text-[11px] font-mono text-slate-500 flex justify-between">
                  <span>Code: <b>{activeItem.item_code}</b></span>
                  <span>Currently On Hand: <b className="text-amber-700">{activeItem.stock_quantity} {activeItem.unit}</b></span>
                </div>
              </div>

              <form onSubmit={handleReorderSubmit} className="space-y-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Incoming Units Received ({activeItem.unit}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    autoFocus
                    placeholder="Enter units received from vendor..."
                    value={incomingQty}
                    onChange={(e) => setIncomingQty(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 focus:bg-white outline-none"
                  />
                  {incomingQty > 0 && (
                    <span className="text-[10px] text-emerald-600 font-bold block mt-1">
                      New Total Stock: {(parseInt(activeItem.stock_quantity, 10) || 0) + parseInt(incomingQty, 10)} {activeItem.unit}
                    </span>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveItem(null)}
                    className="px-4 py-2 rounded-xl border text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-[#17264A] text-white font-bold text-xs hover:bg-slate-800 transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    <span>Confirm Stock Arrival</span>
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