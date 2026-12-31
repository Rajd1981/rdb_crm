import React, { useState, useEffect, useCallback } from 'react';
import { 
  Package, Plus, Edit2, Trash2, Search, CheckCircle2, 
  AlertCircle, Loader2, RefreshCw, X, Filter 
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function InventoryItemEntry({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  // Dropdown master lists
  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);

  // Search & Filter controls
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('0');
  const [filterCategory, setFilterCategory] = useState('0');

  // Loading & Feedback states
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [codeLoading, setCodeLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    item_code: '',
    class_id: '0',
    category_id: '',
    item_name: '',
    purchase_price: '',
    sell_price: '',
    stock_quantity: '0',
    unit: 'Pcs',
    status: 'active'
  });

  // 1. Fetch Master Metadata (Classes from Global DB & Categories)
  const fetchMetadata = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_item_action.php?action=metadata&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setClasses(json.classes || []);
        setCategories(json.categories || []);
      } else {
        console.error('Metadata load error:', json.message);
      }
    } catch (err) {
      console.error('Failed to load classes and categories metadata:', err);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // 2. Fetch Session-Isolated Inventory Items
  const fetchItems = useCallback(async () => {
    setLoading(true);
    setFeedback({ type: '', message: '' });

    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_item_action.php?branch_id=${branchId}&class_id=${filterClass}&category_id=${filterCategory}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setItems(json.data || []);
      } else {
        setFeedback({ type: 'error', message: json.message || 'Failed to fetch inventory items.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error connecting to inventory server.' });
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId, filterClass, filterCategory]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // 3. Request Next Unique Item Code
  const fetchNextCode = async () => {
    setCodeLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_item_action.php?action=get_next_code&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setFormData(prev => ({ ...prev, item_code: json.item_code }));
      }
    } catch (err) {
      console.error('Failed to generate code:', err);
    } finally {
      setCodeLoading(false);
    }
  };

  // Open Modal for New Item
  const handleAddNew = async () => {
    setEditingId(null);
    setFormData({
      item_code: 'Generating...',
      class_id: '0',
      category_id: categories.length > 0 ? String(categories[0].id) : '',
      item_name: '',
      purchase_price: '',
      sell_price: '',
      stock_quantity: '0',
      unit: 'Pcs',
      status: 'active'
    });
    setIsModalOpen(true);
    await fetchNextCode();
  };

  // Open Modal for Edit Item
  const handleEdit = (item) => {
    setEditingId(item.id);
    setFormData({
      item_code: item.item_code,
      class_id: String(item.class_id ?? 0),
      category_id: String(item.category_id ?? ''),
      item_name: item.item_name || '',
      purchase_price: item.purchase_price ?? '',
      sell_price: item.sell_price ?? '',
      stock_quantity: String(item.stock_quantity ?? 0),
      unit: item.unit || 'Pcs',
      status: item.status || 'active'
    });
    setIsModalOpen(true);
  };

  // Submit Handler (Create or Update)
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.item_name.trim() || !formData.category_id) {
      setFeedback({ type: 'error', message: 'Item Name and Item Category are required.' });
      return;
    }

    setSaving(true);
    setFeedback({ type: '', message: '' });

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_item_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          id: editingId,
          branch_id: branchId,
          ...formData
        })
      });

      const json = await res.json();

      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        setIsModalOpen(false);
        fetchItems();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Failed to save item.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error while saving inventory item.' });
    } finally {
      setSaving(false);
    }
  };

  // Delete Handler
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}" from this session's inventory?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_item_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'delete_item',
          id: id,
          branch_id: branchId
        })
      });

      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        fetchItems();
      } else {
        setFeedback({ type: 'error', message: json.message });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to delete item.' });
    }
  };

  // Real-time search filter
  const filteredItems = items.filter(it => {
    const q = searchQuery.toLowerCase();
    const nameMatch = (it.item_name || '').toLowerCase().includes(q);
    const codeMatch = (it.item_code || '').toLowerCase().includes(q);
    const catMatch = (it.category_name || '').toLowerCase().includes(q);
    return nameMatch || codeMatch || catMatch;
  });

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Package size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Inventory Items &amp; Stock Register</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Manage books, uniforms, shoes, and copies with session-isolated pricing and stock quantities
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchItems}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span className="font-semibold">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleAddNew}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs bg-[#17264A] text-white hover:bg-slate-800 transition cursor-pointer shadow-xs"
          >
            <Plus size={14} />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Feedback Messages */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 p-3 rounded-xl border ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span className="font-semibold">{feedback.message}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search by item name, code, category..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600">
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Class Filter */}
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="0">All Classes (Universal)</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>
                {c.class_name || c.name || `Class ${c.id}`}
              </option>
            ))}
          </select>

          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="0">All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>
                {cat.category_name || cat.name || `Category #${cat.id}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Items Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading session inventory items...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Package size={28} className="mx-auto mb-2 opacity-40" />
            <p>No inventory items registered in this academic session.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Item Code</th>
                <th className="py-3 px-4">Item Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Class Target</th>
                <th className="py-3 px-4 text-right">Purchase Price</th>
                <th className="py-3 px-4 text-right">Sell Price</th>
                <th className="py-3 px-4 text-center">In Stock</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredItems.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50 transition">
                  <td className="py-3 px-4 text-center font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-4 font-mono font-bold text-slate-800">
                    <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                      {item.item_code}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">{item.item_name}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      {item.category_name || 'General'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 font-semibold">{item.class_name || 'General'}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-600">
                    ₹{parseFloat(item.purchase_price || 0).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                    ₹{parseFloat(item.sell_price || 0).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md font-bold text-[11px] ${
                        Number(item.stock_quantity) <= 5
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {item.stock_quantity} {item.unit || 'Pcs'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                        title="Edit Item"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id, item.item_name)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-600 transition cursor-pointer"
                        title="Delete Item"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900">
                {editingId ? 'Edit Inventory Item' : 'Add Inventory Item'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Row 1: Item Code (Auto) & Item Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Item Code (Auto)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={formData.item_code}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-100 font-mono font-bold text-slate-700 outline-none"
                    />
                    {!editingId && (
                      <button
                        type="button"
                        onClick={fetchNextCode}
                        disabled={codeLoading}
                        className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                        title="Regenerate Code"
                      >
                        <RefreshCw size={12} className={codeLoading ? 'animate-spin' : ''} />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Item Category *
                  </label>
                  <select
                    required
                    value={formData.category_id}
                    onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                  >
                    <option value="">-- Choose Category --</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {cat.category_name || cat.name || `Category #${cat.id}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Target Class */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Applicable Class
                </label>
                <select
                  value={formData.class_id}
                  onChange={(e) => setFormData({ ...formData, class_id: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                >
                  <option value="0">General (All Classes / Universal)</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.class_name || c.name || `Class ${c.id}`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Row 3: Item Name */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. NCERT Science Class 10, Uniform Shirt Size 32"
                  value={formData.item_name}
                  onChange={(e) => setFormData({ ...formData, item_name: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-slate-50 font-semibold focus:bg-white focus:border-[#17264A] outline-none"
                />
              </div>

              {/* Row 4: Purchase Price & Selling Price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Purchase Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={formData.purchase_price}
                    onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold font-mono focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={formData.sell_price}
                    onChange={(e) => setFormData({ ...formData, sell_price: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-bold font-mono text-emerald-700 focus:bg-white outline-none"
                  />
                </div>
              </div>

              {/* Row 5: Initial Stock Quantity & Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Stock Quantity
                  </label>
                  <input
                    type="number"
                    value={formData.stock_quantity}
                    onChange={(e) => setFormData({ ...formData, stock_quantity: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold font-mono focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Unit
                  </label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                  >
                    <option value="Pcs">Pcs</option>
                    <option value="Set">Set</option>
                    <option value="Pair">Pair</option>
                    <option value="Pkt">Packet (Pkt)</option>
                    <option value="Box">Box</option>
                  </select>
                </div>
              </div>

              {/* Form Buttons */}
              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl font-bold text-xs bg-[#17264A] text-white hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {saving ? <Loader2 size={13} className="animate-spin" /> : <Package size={13} />}
                  <span>{editingId ? 'Update Item' : 'Save Item'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}