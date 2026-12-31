import React, { useState, useEffect } from "react";
import {
  UserPlus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  X,
  Phone,
  Shield,
  MapPin,
  Lock,
  User,
  KeyRound,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ManageUsers({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    role_id: "",
    password: "",
    is_active: 1,
  });

  const loadUsers = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/manage_users.php?branch_id=${branchId}`);
      const result = await res.json();
      if (result.status === "success") {
        setUsers(result.data || []);
        setRoles(result.roles || []);
      } else {
        setFeedback({ type: "error", message: result.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load branch users." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [branchId]);

  const handleOpenAdd = () => {
    setEditingId(null);
    setForm({
      name: "",
      phone: "",
      address: "",
      role_id: roles[0]?.id || "",
      password: "",
      is_active: 1,
    });
    setShowModal(true);
  };

  const handleOpenEdit = (u) => {
    setEditingId(u.id);
    setForm({
      name: u.name || "",
      phone: u.phone || "",
      address: u.address || "",
      role_id: u.role_id || "",
      password: "", // Left blank unless updating
      is_active: Number(u.is_active),
    });
    setShowModal(true);
  };

  const handleToggleStatus = async (user) => {
    if (user.id === 1) return;
    const newStatus = Number(user.is_active) === 1 ? 0 : 1;

    // Optimistic UI update
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, is_active: newStatus } : u))
    );

    try {
      await fetch(`${API_BASE_URL}/manage_users.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_status",
          branch_id: branchId,
          id: user.id,
          is_active: newStatus,
        }),
      });
    } catch {
      loadUsers(); // rollback on network error
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.role_id) {
      setFeedback({ type: "error", message: "Please fill in all required fields." });
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/manage_users.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_id: branchId,
          id: editingId,
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          role_id: form.role_id,
          password: form.password,
          is_active: form.is_active,
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowModal(false);
        loadUsers();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving user account." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to remove this user account?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/manage_users.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          branch_id: branchId,
          id,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setUsers((prev) => prev.filter((u) => u.id !== id));
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete user." });
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      (u.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.uid || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.phone || "").includes(searchTerm);
    const matchesRole = filterRole === "all" || String(u.role_id) === String(filterRole);
    return matchesSearch && matchesRole;
  });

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

        {/* Action Header & Search Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors shadow-sm"
            >
              <UserPlus size={13} />
              <span>Create New User</span>
            </button>

            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#151b28]"
            >
              <option value="all">All Roles</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.role_name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-48">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Name, UID, Phone..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-[11.5px] outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5">User Details</th>
                <th className="px-4 py-2.5">UID</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Phone Number</th>
                <th className="px-4 py-2.5 text-center">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    <Loader2 className="inline mr-2 animate-spin text-[#f2a900]" size={15} />
                    Loading branch users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No users found matching your search.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-800">{u.name}</div>
                      {u.address && (
                        <div className="text-[11px] text-slate-400 flex items-center gap-1">
                          <MapPin size={10} />
                          <span className="truncate max-w-[200px]">{u.address}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11.5px] font-semibold text-slate-700">
                      {u.uid}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 border border-slate-200">
                        <Shield size={11} className="text-[#f2a900]" />
                        <span>{u.role_name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11.5px] text-slate-600">
                      {u.phone}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(u)}
                        disabled={u.id === 1}
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold border transition-colors ${
                          Number(u.is_active) === 1
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                        } ${u.id === 1 ? "cursor-default opacity-80" : "cursor-pointer"}`}
                      >
                        {Number(u.is_active) === 1 ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(u)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                          title="Edit User"
                        >
                          <Pencil size={13} />
                        </button>
                        {u.id !== 1 && (
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                            title="Delete User"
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

      {/* Footer Meta */}
      <div className="border-t border-slate-200 pt-2 text-[11px] text-slate-400 flex items-center justify-between">
        <span>Active User Management</span>
        <span>Branch #{branchId}</span>
      </div>

      {/* Configuration Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-[#f2a900]">
                  <User size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    {editingId ? "Edit User Account" : "Create New User Account"}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Configure staff login credentials, branch role, and access state.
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

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Full Name</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Ramesh Kumar"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">WhatsApp / Phone</label>
                  <div className="relative">
                    <Phone className="absolute left-2.5 top-2 text-slate-400" size={13} />
                    <input
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="919876543210"
                      className={`${inputClass} pl-7`}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Assigned Role</label>
                  <select
                    required
                    value={form.role_id}
                    onChange={(e) => setForm({ ...form, role_id: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">-- Select Role --</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.role_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {editingId ? "New Password (Optional)" : "Account Password"}
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-2.5 top-2 text-slate-400" size={13} />
                    <input
                      type="password"
                      required={!editingId}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder={editingId ? "Leave blank to keep" : "••••••••"}
                      className={`${inputClass} pl-7`}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Physical Address / Notes</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g. User address"
                  className={inputClass}
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active === 1}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked ? 1 : 0 })}
                    className="rounded text-[#151b28] focus:ring-0"
                  />
                  <span>User Account Active (Permit Login)</span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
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
                    <UserPlus size={13} />
                  )}
                  <span>{editingId ? "Update Account" : "Create Account"}</span>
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