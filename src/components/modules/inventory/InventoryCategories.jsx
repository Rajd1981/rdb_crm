import React, { useState, useEffect, useCallback } from 'react';
import { 
  Boxes, Plus, Edit2, Trash2, Search, CheckCircle2, 
  AlertCircle, Loader2, RefreshCw, X, Tag 
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const QUICK_CATEGORIES = [
  { name: 'Books', code: 'BOOK' },
  { name: 'Notebooks / Copies', code: 'COPY' },
  { name: 'School Uniforms', code: 'UNIF' },
  { name: 'Shoes & Socks', code: 'SHOE' },
  { name: 'Stationery', code: 'STAT' },
  { name: 'School Bags', code: 'BAG' }
];

export default function InventoryCategories() {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [categories, setCategories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    category_name: '',
    category_code: '',
    description: '',
    status: 'active'
  });

  // Load Categories
  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setFeedback({ type: '', message: '' });

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_category_action.php?branch_id=${branchId}`);
      const json = await res.json();
      if (json.status === 'success') {
        setCategories(json.data || []);
      } else {
        setFeedback({ type: 'error', message: json.message || 'Failed to fetch categories.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error connecting to backend.' });
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // Open modal for new entry
  const handleAddNew = () => {
    setEditingId(null);
    setFormData({
      category_name: '',
      category_code: '',
      description: '',
      status: 'active'
    });
    setIsModalOpen(true);
  };

  // Open modal for editing
  const handleEdit = (cat) => {
    setEditingId(cat.id);
    setFormData({
      category_name: cat.category_name || '',
      category_code: cat.category_code || '',
      description: cat.description || '',
      status: cat.status || 'active'
    });
    setIsModalOpen(true);
  };

  // Quick Preset Click
  const handleQuickPreset = (preset) => {
    setFormData(prev => ({
      ...prev,
      category_name: preset.name,
      category_code: preset.code
    }));
  };

  // Save / Update Category
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.category_name.trim()) {
      setFeedback({ type: 'error', message: 'Category Name is required.' });
      return;
    }

    setSaving(true);
    setFeedback({ type: '', message: '' });

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_category_action.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        fetchCategories();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Failed to save.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error while saving category.' });
    } finally {
      setSaving(false);
    }
  };

  // Delete Category
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_category_action.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_category',
          id: id,
          branch_id: branchId
        })
      });

      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        fetchCategories();
      } else {
        setFeedback({ type: 'error', message: json.message });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to delete category.' });
    }
  };

  const filteredCategories = categories.filter(c =>
    c.category_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.category_code && c.category_code.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Boxes size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Inventory Item Categories</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Classify stock items into distinct categories such as Books, Uniforms, Copies, and Shoes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchCategories}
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
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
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

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs max-w-md">
        <Search size={15} className="text-slate-400 shrink-0" />
        <input
          type="text"
          placeholder="Search by category name or code (e.g. Books, COPY)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-transparent text-xs font-semibold outline-none"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600">
            <X size={14} />
          </button>
        )}
      </div>

      {/* Categories Table View */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading categories...</p>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Boxes size={28} className="mx-auto mb-2 opacity-40" />
            <p>No item categories found. Click &quot;Add Category&quot; to create your first one.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Category Name</th>
                <th className="py-3 px-4">Category Code</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredCategories.map((cat, idx) => (
                <tr key={cat.id} className="hover:bg-slate-50 transition">
                  <td className="py-3 px-4 text-center font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-2">
                    <Tag size={13} className="text-[#17264A]" />
                    <span>{cat.category_name}</span>
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-600">
                    {cat.category_code ? (
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                        {cat.category_code}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {cat.description || '—'}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        cat.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cat.status === 'active' ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(cat)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition"
                        title="Edit"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat.id, cat.category_name)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-600 transition"
                        title="Delete"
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
                {editingId ? 'Edit Item Category' : 'Add Item Category'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            {/* Quick Presets (Only on Add) */}
            {!editingId && (
              <div>
                <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Quick Suggestions
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CATEGORIES.map((preset) => (
                    <button
                      key={preset.code}
                      type="button"
                      onClick={() => handleQuickPreset(preset)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
                    >
                      + {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Books, Notebooks, Uniform"
                  value={formData.category_name}
                  onChange={(e) => setFormData({ ...formData, category_name: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-slate-50 font-semibold focus:bg-white focus:border-[#17264A] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BOOK, COPY, SHOE"
                    value={formData.category_code}
                    onChange={(e) => setFormData({ ...formData, category_code: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-slate-50 font-semibold focus:bg-white focus:border-[#17264A] outline-none uppercase font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-slate-50 font-semibold focus:bg-white focus:border-[#17264A] outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description / Remarks
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional notes or details for this category..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-slate-50 font-semibold focus:bg-white focus:border-[#17264A] outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl font-bold text-xs bg-[#17264A] text-white hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {saving ? <Loader2 size={13} className="animate-spin" /> : <Tag size={13} />}
                  <span>{editingId ? 'Update Category' : 'Save Category'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}