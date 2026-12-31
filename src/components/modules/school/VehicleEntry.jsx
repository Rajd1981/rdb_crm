import React, { useState, useEffect } from "react";
import {
  Truck,
  Plus,
  Search,
  Edit2,
  Trash2,
  Phone,
  User,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  RotateCcw,
  Check,
  Power
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function VehicleEntry({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Form State (Insert / Edit)
  const [formData, setFormData] = useState({
    id: 0,
    vehicle_no: "",
    driver_name: "",
    driver_phone: "",
    status: "Active"
  });
  const [isEditing, setIsEditing] = useState(false);

  // Load Vehicles from SQL
  const loadVehicles = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/vehicle_entry.php?branch_id=${branchId}&status=${encodeURIComponent(
          statusFilter
        )}&search=${encodeURIComponent(search)}`
      );
      const d = await res.json();
      if (d.status === "success") {
        setVehicles(d.data || []);
      } else {
        setFeedback({ type: "error", message: d.message || "Failed to load vehicles." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error loading vehicle register." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles();
  }, [branchId, statusFilter, search]);

  // Form Reset
  const handleResetForm = () => {
    setFormData({
      id: 0,
      vehicle_no: "",
      driver_name: "",
      driver_phone: "",
      status: "Active"
    });
    setIsEditing(false);
  };

  // Submit Handler (Create or Update)
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setFeedback({ type: "", message: "" });

      const res = await fetch(`${API_BASE_URL}/vehicle_entry.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_vehicle",
          branch_id: branchId,
          created_by: authUser.name || "Admin",
          ...formData
        })
      });
      const d = await res.json();

      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
        handleResetForm();
        loadVehicles();
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed saving vehicle entry." });
    } finally {
      setSaving(false);
    }
  };

  // Populate row into form
  const handleEditClick = (v) => {
    setFormData({
      id: v.id,
      vehicle_no: v.vehicle_no,
      driver_name: v.driver_name,
      driver_phone: v.driver_phone,
      status: v.status
    });
    setIsEditing(true);
  };

  // Delete Action
  const handleDeleteClick = async (id, vehicleNo) => {
    if (!window.confirm(`Are you sure you want to remove vehicle '${vehicleNo}'?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/vehicle_entry.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_vehicle",
          branch_id: branchId,
          id: id
        })
      });
      const d = await res.json();
      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
        if (formData.id === id) handleResetForm();
        loadVehicles();
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete vehicle record." });
    }
  };

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs max-w-6xl mx-auto">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span className="font-semibold">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <Truck size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Vehicle Master Register</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Manage transport fleet, driver contacts, and operational status for Branch #{branchId}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Form: Add / Edit Vehicle */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3.5 h-fit">
          <div className="flex items-center justify-between border-b pb-2.5">
            <b className="text-xs text-slate-900 flex items-center gap-1.5">
              {isEditing ? <Edit2 size={14} className="text-amber-600" /> : <Plus size={14} className="text-[#17264A]" />}
              <span>{isEditing ? "Edit Vehicle Details" : "Register New Vehicle"}</span>
            </b>
            {isEditing && (
              <button
                type="button"
                onClick={handleResetForm}
                className="text-[10.5px] text-slate-400 hover:text-slate-700 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={11} /> Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-[10px] font-bold text-slate-700 block mb-1">
                Vehicle Registration No *
              </label>
              <input
                type="text"
                required
                value={formData.vehicle_no}
                onChange={(e) => setFormData({ ...formData, vehicle_no: e.target.value.toUpperCase() })}
                placeholder="e.g. UP 52 AB 1234"
                className="w-full rounded-xl border border-slate-200 px-3 py-1.5 uppercase font-mono font-bold outline-none focus:border-[#17264A]"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-700 block mb-1">
                Driver Name *
              </label>
              <div className="relative">
                <User size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={formData.driver_name}
                  onChange={(e) => setFormData({ ...formData, driver_name: e.target.value })}
                  placeholder="Driver full name"
                  className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 outline-none focus:border-[#17264A]"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-700 block mb-1">
                Driver Phone / Mobile *
              </label>
              <div className="relative">
                <Phone size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={formData.driver_phone}
                  onChange={(e) => setFormData({ ...formData, driver_phone: e.target.value })}
                  placeholder="10-digit mobile number"
                  className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 font-mono outline-none focus:border-[#17264A]"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-700 block mb-1">
                Operational Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-semibold outline-none focus:border-[#17264A] bg-white"
              >
                <option value="Active">Active (On Duty)</option>
                <option value="Inactive">Inactive (Off Duty / Maintenance)</option>
              </select>
            </div>

            <div className="pt-2 border-t border-slate-100 flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#17264A] text-white py-2 font-bold shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? <Loader2 size={13} className="animate-spin" /> : isEditing ? <Check size={13} /> : <Plus size={13} />}
                <span>{isEditing ? "Update Vehicle" : "Add Vehicle"}</span>
              </button>

              {isEditing && (
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right Table: Vehicle List & Filter */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b pb-3">
            <div className="flex items-center gap-2">
              <b className="text-xs text-slate-900">Vehicle Register</b>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                {vehicles.length} Total
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              <div className="relative w-44">
                <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search vehicle..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1 text-xs outline-none"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[10.5px] font-bold text-[#17264A]">
                  <th className="p-2.5">S.No</th>
                  <th className="p-2.5">Vehicle No</th>
                  <th className="p-2.5">Driver Name</th>
                  <th className="p-2.5">Driver Phone</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#17264A]" />
                      <span>Loading fleet register...</span>
                    </td>
                  </tr>
                ) : vehicles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No vehicles found matching the filter.
                    </td>
                  </tr>
                ) : (
                  vehicles.map((v, idx) => (
                    <tr key={v.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-2.5 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="p-2.5 font-mono font-bold text-slate-900">{v.vehicle_no}</td>
                      <td className="p-2.5 font-bold uppercase text-slate-800">{v.driver_name}</td>
                      <td className="p-2.5 font-mono text-slate-600">{v.driver_phone}</td>
                      <td className="p-2.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                            v.status === "Active"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-500 border border-slate-200"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              v.status === "Active" ? "bg-emerald-600" : "bg-slate-400"
                            }`}
                          />
                          {v.status}
                        </span>
                      </td>
                      <td className="p-2.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditClick(v)}
                            title="Edit Vehicle"
                            className="p-1 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-indigo-600 cursor-pointer"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(v.id, v.vehicle_no)}
                            title="Delete Vehicle"
                            className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}