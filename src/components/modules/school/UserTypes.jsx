import React, { useState, useEffect } from "react";
import {
  Shield,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  X,
  Clock,
  Calendar,
  KeyRound,
  LayoutGrid,
  CheckSquare,
  Square,
  Lock,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const DAYS_LIST = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function UserTypes({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [roles, setRoles] = useState([]);
  const [allMenus, setAllMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    role_name: "",
    is_time_restricted: 0,
    login_start_time: "08:00",
    login_end_time: "18:00",
    allowed_days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    can_save: 1,
    can_edit: 1,
    can_delete: 0,
    can_restore: 0,
    can_back_date: 0,
    can_future_date: 0,
    menu_keys: [],
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [resRoles, resMenus] = await Promise.all([
        fetch(`${API_BASE_URL}/roles_permissions.php?branch_id=${branchId}`),
        fetch(`${API_BASE_URL}/roles_permissions.php?action=menus&branch_id=${branchId}`),
      ]);

      const dataRoles = await resRoles.json();
      const dataMenus = await resMenus.json();

      if (dataRoles.status === "success") setRoles(dataRoles.data || []);
      if (dataMenus.status === "success") setAllMenus(dataMenus.data || []);
    } catch {
      setFeedback({ type: "error", message: "Failed to load roles and menu tree." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchId]);

  const handleOpenAdd = () => {
    setEditingId(null);
    setActiveTab("general");
    setForm({
      role_name: "",
      is_time_restricted: 0,
      login_start_time: "08:00",
      login_end_time: "18:00",
      allowed_days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      can_save: 1,
      can_edit: 1,
      can_delete: 0,
      can_restore: 0,
      can_back_date: 0,
      can_future_date: 0,
      menu_keys: allMenus.map((m) => m.menu_key),
    });
    setShowModal(true);
  };

  const handleOpenEdit = async (role) => {
    setEditingId(role.id);
    setActiveTab("general");
    try {
      const res = await fetch(
        `${API_BASE_URL}/roles_permissions.php?action=role_permissions&role_id=${role.id}&branch_id=${branchId}`
      );
      const resData = await res.json();
      const activeKeys = (resData.data || [])
        .filter((p) => Number(p.can_view) === 1)
        .map((p) => p.menu_key);

      setForm({
        role_name: role.role_name,
        is_time_restricted: Number(role.is_time_restricted) || 0,
        login_start_time: role.login_start_time ? role.login_start_time.substring(0, 5) : "08:00",
        login_end_time: role.login_end_time ? role.login_end_time.substring(0, 5) : "18:00",
        allowed_days: role.allowed_days ? role.allowed_days.split(",") : DAYS_LIST,
        can_save: Number(role.can_save),
        can_edit: Number(role.can_edit),
        can_delete: Number(role.can_delete),
        can_restore: Number(role.can_restore),
        can_back_date: Number(role.can_back_date),
        can_future_date: Number(role.can_future_date),
        menu_keys: activeKeys,
      });
      setShowModal(true);
    } catch {
      setFeedback({ type: "error", message: "Failed to fetch role permissions." });
    }
  };

  const handleToggleDay = (day) => {
    setForm((prev) => {
      const exists = prev.allowed_days.includes(day);
      return {
        ...prev,
        allowed_days: exists
          ? prev.allowed_days.filter((d) => d !== day)
          : [...prev.allowed_days, day],
      };
    });
  };

  const handleToggleMenu = (key) => {
    setForm((prev) => {
      const exists = prev.menu_keys.includes(key);
      return {
        ...prev,
        menu_keys: exists
          ? prev.menu_keys.filter((k) => k !== key)
          : [...prev.menu_keys, key],
      };
    });
  };

  const handleToggleAllMenus = () => {
    setForm((prev) => ({
      ...prev,
      menu_keys:
        prev.menu_keys.length === allMenus.length ? [] : allMenus.map((m) => m.menu_key),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.role_name.trim()) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/roles_permissions.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_id: branchId,
          id: editingId,
          ...form,
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowModal(false);
        loadData();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving role." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this custom role from your branch?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/roles_permissions.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", branch_id: branchId, id }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setRoles((prev) => prev.filter((r) => r.id !== id));
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete role." });
    }
  };

  const filteredRoles = roles.filter((r) =>
    (r.role_name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-full flex-col justify-between space-y-4">
      <div className="space-y-4">
        {feedback.message && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
              feedback.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {feedback.type === "error" ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Top Header Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors shadow-sm"
            >
              <Plus size={13} />
              <span>Create Branch Role</span>
            </button>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 ml-2">
              Branch Roles ({roles.length})
            </span>
          </div>

          <div className="relative w-48">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search branch roles..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-[11.5px] outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        {/* Roles Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5 w-16">#ID</th>
                <th className="px-4 py-2.5">Role Name</th>
                <th className="px-4 py-2.5">Login Window</th>
                <th className="px-4 py-2.5">Permitted Days</th>
                <th className="px-4 py-2.5">Data Controls</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    <Loader2 className="inline mr-2 animate-spin text-[#f2a900]" size={15} />
                    Loading branch roles...
                  </td>
                </tr>
              ) : filteredRoles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No custom roles found for Branch #{branchId}.
                  </td>
                </tr>
              ) : (
                filteredRoles.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">#{r.id}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800 flex items-center gap-2">
                      <Shield size={14} className="text-[#f2a900]" />
                      <span>{r.role_name}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      {Number(r.is_time_restricted) === 1 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 border border-amber-200">
                          <Clock size={11} />
                          {r.login_start_time?.substring(0, 5)} - {r.login_end_time?.substring(0, 5)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200">
                          24/7 Always Open
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 text-[11px]">
                      {r.allowed_days || "Mon-Sat"}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1 text-[10.5px]">
                        {Number(r.can_back_date) === 1 && (
                          <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                            Back Date
                          </span>
                        )}
                        {Number(r.can_future_date) === 1 && (
                          <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                            Future Date
                          </span>
                        )}
                        {Number(r.can_delete) === 1 && (
                          <span className="bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded border border-rose-200">
                            Delete
                          </span>
                        )}
                        {Number(r.can_restore) === 1 && (
                          <span className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200">
                            Restore
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(r)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                          title="Edit Permissions"
                        >
                          <Pencil size={13} />
                        </button>
                        {r.id !== 1 && (
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                            title="Delete Role"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-2 text-[11px] text-slate-400 flex items-center justify-between">
        <span>Branch RBAC Configuration</span>
        <span>Branch #{branchId}</span>
      </div>

      {/* Configuration Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-[#f2a900]">
                  <KeyRound size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    {editingId ? `Configure Role: ${form.role_name}` : "Create Custom Branch Role"}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Set operational powers, timing boundaries, and sidebar menu visibility for Branch #{branchId}.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex gap-1 border-b border-slate-200 pb-1 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("general")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === "general"
                    ? "bg-[#151b28] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Clock size={12} />
                <span>Schedule & Data Operations</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("menus")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === "menus"
                    ? "bg-[#151b28] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <LayoutGrid size={12} />
                <span>Sidebar Access ({form.menu_keys.length}/{allMenus.length})</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto space-y-4 pr-1 flex-1">
              {activeTab === "general" ? (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Role Name
                    </label>
                    <input
                      type="text"
                      required
                      value={form.role_name}
                      onChange={(e) => setForm({ ...form, role_name: e.target.value })}
                      placeholder="e.g. Senior Accountant, Front Desk, Librarian"
                      className={inputClass}
                    />
                  </div>

                  {/* Login Time Limits */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <Clock size={13} className="text-[#f2a900]" />
                        <span>Login Working Hours</span>
                      </div>
                      <div className="flex gap-2">
                        <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            name="time_opt"
                            checked={form.is_time_restricted === 0}
                            onChange={() => setForm({ ...form, is_time_restricted: 0 })}
                            className="text-[#151b28] focus:ring-0"
                          />
                          <span>Always (24/7)</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            name="time_opt"
                            checked={form.is_time_restricted === 1}
                            onChange={() => setForm({ ...form, is_time_restricted: 1 })}
                            className="text-[#151b28] focus:ring-0"
                          />
                          <span>Time-to-Time Limit</span>
                        </label>
                      </div>
                    </div>

                    {form.is_time_restricted === 1 && (
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/60">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            From Time (Open)
                          </label>
                          <input
                            type="time"
                            value={form.login_start_time}
                            onChange={(e) => setForm({ ...form, login_start_time: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            To Time (Close)
                          </label>
                          <input
                            type="time"
                            value={form.login_end_time}
                            onChange={(e) => setForm({ ...form, login_end_time: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Permitted Days */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Calendar size={13} className="text-[#f2a900]" />
                      <span>Allowed Login Days</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {DAYS_LIST.map((d) => {
                        const isChecked = form.allowed_days.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => handleToggleDay(d)}
                            className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                              isChecked
                                ? "bg-[#151b28] text-white border-[#151b28]"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            {d}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Operational Data Security Flags */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Lock size={13} className="text-[#f2a900]" />
                      <span>Data Entry & Management Powers</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs text-slate-700">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.can_save === 1}
                          onChange={(e) => setForm({ ...form, can_save: e.target.checked ? 1 : 0 })}
                          className="rounded text-[#151b28] focus:ring-0"
                        />
                        <span>Can Save / Insert</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.can_edit === 1}
                          onChange={(e) => setForm({ ...form, can_edit: e.target.checked ? 1 : 0 })}
                          className="rounded text-[#151b28] focus:ring-0"
                        />
                        <span>Can Edit Data</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.can_delete === 1}
                          onChange={(e) => setForm({ ...form, can_delete: e.target.checked ? 1 : 0 })}
                          className="rounded text-[#151b28] focus:ring-0"
                        />
                        <span>Can Delete Data</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.can_restore === 1}
                          onChange={(e) => setForm({ ...form, can_restore: e.target.checked ? 1 : 0 })}
                          className="rounded text-[#151b28] focus:ring-0"
                        />
                        <span>Can Restore Data</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.can_back_date === 1}
                          onChange={(e) => setForm({ ...form, can_back_date: e.target.checked ? 1 : 0 })}
                          className="rounded text-[#151b28] focus:ring-0"
                        />
                        <span>Allow Back-Date Entry</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.can_future_date === 1}
                          onChange={(e) => setForm({ ...form, can_future_date: e.target.checked ? 1 : 0 })}
                          className="rounded text-[#151b28] focus:ring-0"
                        />
                        <span>Allow Future-Date Entry</span>
                      </label>
                    </div>
                  </div>
                </>
              ) : (
                /* Sidebar Buttons Access List */
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-700">
                      Toggle Sidebar Menus Allowed for this Role
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleAllMenus}
                      className="text-xs text-[#007aff] font-semibold hover:underline"
                    >
                      {form.menu_keys.length === allMenus.length ? "Deselect All" : "Select All"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[380px] overflow-y-auto pr-1">
                    {allMenus.map((m) => {
                      const isAllowed = form.menu_keys.includes(m.menu_key);
                      return (
                        <div
                          key={m.id}
                          onClick={() => handleToggleMenu(m.menu_key)}
                          className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            isAllowed
                              ? "border-slate-800 bg-[#151b28]/5 text-slate-900 font-medium"
                              : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                          }`}
                        >
                          <div className="truncate pr-2">
                            <div className="text-xs">{m.label}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {m.menu_key} {m.parent_key ? `(${m.parent_key})` : ""}
                            </div>
                          </div>
                          {isAllowed ? (
                            <CheckSquare size={16} className="text-[#151b28] shrink-0" />
                          ) : (
                            <Square size={16} className="text-slate-300 shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
                >
                  {submitting ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : editingId ? (
                    <Pencil size={13} />
                  ) : (
                    <Plus size={13} />
                  )}
                  <span>{editingId ? "Update Role" : "Save Role"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";