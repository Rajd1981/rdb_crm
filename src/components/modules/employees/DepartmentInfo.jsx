import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Building2, Plus, Edit2, Trash2, Search, X, 
  CheckCircle2, AlertCircle, Loader2, RefreshCw, 
  ToggleLeft, ToggleRight, Layers, FileText
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function DepartmentInfo() {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const loggedInUserName = authUser.name || authUser.username || 'Admin';

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [formData, setFormData] = useState({
    department_name: '',
    department_code: '',
    description: ''
  });

  // 1. Fetch Departments
  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/department_action.php?action=list&branch_id=${branchId}`);
      const json = await res.json();
      if (json.status === 'success') {
        setDepartments(json.data || []);
      } else {
        setDepartments([]);
      }
    } catch (err) {
      console.error('Failed to load departments:', err);
      setDepartments([]);
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  // Open Add/Edit Modal
  const handleOpenModal = (dept = null) => {
    setFeedback({ type: '', message: '' });
    if (dept) {
      setEditingDept(dept);
      setFormData({
        department_name: dept.department_name || '',
        department_code: dept.department_code || '',
        description: dept.description || ''
      });
    } else {
      setEditingDept(null);
      setFormData({
        department_name: '',
        department_code: '',
        description: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingDept(null);
  };

  // 2. Submit Add/Edit Form
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.department_name.trim()) {
      setFeedback({ type: 'error', message: 'Department name is required.' });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const payload = {
        action: 'save_department',
        branch_id: branchId,
        id: editingDept?.id || 0,
        department_name: formData.department_name.trim(),
        department_code: formData.department_code.trim(),
        description: formData.description.trim(),
        created_by: loggedInUserName
      };

      const res = await fetch(`${API_BASE_URL}/department_action.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();

      if (json.status === 'success') {
        handleCloseModal();
        setFeedback({ type: 'success', message: json.message });
        fetchDepartments();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Operation failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving department.' });
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Toggle Status
  const handleToggleStatus = async (id) => {
    try {
      const res = await fetch(`${API_BASE_URL}/department_action.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_status',
          branch_id: branchId,
          id
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        fetchDepartments();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // 4. Delete Department
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/department_action.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_department',
          branch_id: branchId,
          id
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        fetchDepartments();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Delete failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error deleting department.' });
    }
  };

  // Filtered List
  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return departments;
    const q = searchQuery.toLowerCase();
    return departments.filter(d => 
      d.department_name?.toLowerCase().includes(q) ||
      d.department_code?.toLowerCase().includes(q) ||
      d.description?.toLowerCase().includes(q)
    );
  }, [departments, searchQuery]);

  const activeCount = useMemo(() => departments.filter(d => parseInt(d.is_active, 10) === 1).length, [departments]);
  const inactiveCount = departments.length - activeCount;

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-amber-400 shadow-sm">
            <Building2 size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Department Master</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Configure institutional departments (Faculty, Administration, Accounts, Operations)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchDepartments}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Department</span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
          feedback.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span className="font-semibold">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: '', message: '' })} className="cursor-pointer text-slate-400 hover:text-slate-600">
            <X size={13} />
          </button>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Total Departments</span>
            <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
              <Layers size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-2">
            {departments.length}
          </div>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            Configured on this campus
          </span>
        </div>

        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Active Departments</span>
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-emerald-700 mt-2">
            {activeCount}
          </div>
          <span className="text-[10px] text-emerald-600 font-medium block mt-0.5">
            Available for employee assignment
          </span>
        </div>

        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Inactive / Suspended</span>
            <div className="p-2 rounded-xl bg-slate-100 text-slate-500">
              <ToggleLeft size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-slate-500 mt-2">
            {inactiveCount}
          </div>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            Hidden from staff registration
          </span>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search department name or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Departments Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
            <p>Loading departments...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Building2 size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No departments found.</p>
            <span className="text-[11px] text-slate-400">Click "Add Department" above to configure your first division.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Code</th>
                <th className="py-3 px-3.5">Department Name</th>
                <th className="py-3 px-3.5">Description</th>
                <th className="py-3 px-3.5 text-center">Status</th>
                <th className="py-3 px-3.5 text-center">Added By</th>
                <th className="py-3 px-3.5 w-24 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredList.map((row, idx) => {
                const isActive = parseInt(row.is_active, 10) === 1;

                return (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                    
                    {/* Code */}
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-800">
                      {row.department_code ? (
                        <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[10.5px]">
                          {row.department_code}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>

                    {/* Name */}
                    <td className="py-3 px-3.5 font-bold text-slate-900">
                      {row.department_name}
                    </td>

                    {/* Description */}
                    <td className="py-3 px-3.5 text-slate-600 max-w-xs truncate">
                      {row.description || '—'}
                    </td>

                    {/* Status Toggle */}
                    <td className="py-3 px-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(row.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>

                    {/* Added By */}
                    <td className="py-3 px-3.5 text-center text-slate-500 text-[11px]">
                      {row.created_by || 'Staff'}
                    </td>

                    {/* Action */}
                    <td className="py-3 px-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(row)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row.id, row.department_name)}
                          className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <Building2 size={15} />
                <span>{editingDept ? 'Edit Department' : 'Create New Department'}</span>
              </span>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Department Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Academic Faculty, Accounts & Finance"
                  value={formData.department_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, department_name: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Department Code (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. ACAD, ADM, ACC"
                  value={formData.department_code}
                  onChange={(e) => setFormData(prev => ({ ...prev, department_code: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold bg-slate-50 focus:bg-white outline-none uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Description / Remarks (Optional)
                </label>
                <textarea
                  rows="3"
                  placeholder="Brief note about this department..."
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>{editingDept ? 'Update Department' : 'Save Department'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}