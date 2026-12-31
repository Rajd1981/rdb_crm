import React, { useState, useEffect } from "react";
import {
  MapPin,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  Power,
  Check,
  X,
  Phone,
  User,
  Truck
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function AllowVehicle({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Dropdown states
  const [vehicles, setVehicles] = useState([]);
  const [areas, setAreas] = useState([]);

  // Assignment List
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Form State
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [selectedAreaIds, setSelectedAreaIds] = useState([]);

  // Search Filter
  const [search, setSearch] = useState("");

  // Reliable fetch helper
  const apiCall = async (url, options = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        "X-Session-Id": String(sessionId)
      }
    });

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(text || `Server error (${res.status})`);
    }

    if (!res.ok || data.status !== "success") {
      throw new Error(data.message || `Request failed (${res.status})`);
    }

    return data;
  };

  // 1. Load Metadata (Vehicles from Global DB, Active Areas from Session DB)
  const loadMetadata = async () => {
    try {
      const data = await apiCall(
        `${API_BASE_URL}/allow_vehicle.php?action=get_metadata&branch_id=${branchId}&session_id=${sessionId}`
      );
      setVehicles(data.vehicles || []);
      setAreas(data.areas || []);
      if (data.vehicles?.length > 0 && !selectedVehicleId) {
        setSelectedVehicleId(data.vehicles[0].id);
      }
    } catch (err) {
      console.error("Failed loading metadata:", err);
    }
  };

  // 2. Load Active Assignments from Session DB
  const loadAssignments = async () => {
    try {
      setLoading(true);
      const data = await apiCall(
        `${API_BASE_URL}/allow_vehicle.php?action=list&branch_id=${branchId}&session_id=${sessionId}`
      );
      setAssignments(data.data || []);
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Failed to load route allocations." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetadata();
    loadAssignments();
  }, [branchId, sessionId]);

  const handleToggleAreaCheckbox = (aid) => {
    setSelectedAreaIds((prev) =>
      prev.includes(aid) ? prev.filter((id) => id !== aid) : [...prev, aid]
    );
  };

  const handleSelectAllAreas = () => {
    if (selectedAreaIds.length === areas.length) {
      setSelectedAreaIds([]);
    } else {
      setSelectedAreaIds(areas.map((a) => a.id));
    }
  };

  // 3. Assign Vehicle to Selected Routes
  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedVehicleId) {
      alert("Please select a vehicle.");
      return;
    }
    if (selectedAreaIds.length === 0) {
      alert("Please select at least one route area.");
      return;
    }

    try {
      setSaving(true);
      setFeedback({ type: "", message: "" });

      const data = await apiCall(`${API_BASE_URL}/allow_vehicle.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign_vehicle",
          branch_id: branchId,
          session_id: sessionId,
          vehicle_id: selectedVehicleId,
          area_ids: selectedAreaIds
        })
      });

      setFeedback({ type: "success", message: data.message });
      setSelectedAreaIds([]);
      loadAssignments();
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Failed to assign vehicle." });
    } finally {
      setSaving(false);
    }
  };

  // 4. Toggle Status (Active / Inactive)
  const handleToggleStatus = async (id) => {
    try {
      await apiCall(`${API_BASE_URL}/allow_vehicle.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_status",
          branch_id: branchId,
          session_id: sessionId,
          id: id
        })
      });

      setAssignments((prev) =>
        prev.map((row) => (row.id === id ? { ...row, is_active: row.is_active ? 0 : 1 } : row))
      );
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  };

  // 5. Delete Assignment
  const handleDelete = async (id, vehicleNo, areaName) => {
    if (!window.confirm(`Unassign route '${areaName}' from vehicle '${vehicleNo}'?`)) return;

    try {
      const data = await apiCall(`${API_BASE_URL}/allow_vehicle.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_assignment",
          branch_id: branchId,
          session_id: sessionId,
          id: id
        })
      });

      setFeedback({ type: "success", message: data.message });
      loadAssignments();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  };

  const displayedAssignments = assignments.filter((row) => {
    const q = search.toLowerCase();
    return (
      row.vehicle_no?.toLowerCase().includes(q) ||
      row.driver_name?.toLowerCase().includes(q) ||
      row.area_name?.toLowerCase().includes(q) ||
      row.driver_phone?.includes(q)
    );
  });

  const selectedVehicleObj = vehicles.find((v) => String(v.id) === String(selectedVehicleId));

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs max-w-6xl mx-auto">
      {/* Alert Notifications */}
      {feedback.message && (
        <div
          className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? (
              <AlertCircle size={17} className="shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
            )}
            <span className="font-semibold text-xs">{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback({ type: "", message: "" })}
            className="cursor-pointer text-slate-400 hover:text-slate-600"
          >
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
            <h2 className="text-sm font-bold text-slate-900">
              Allow Vehicle to Routes — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Assign registered fleet vehicles to transport areas / routes for the active academic session
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Form: Route Allocation Desk */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3.5 h-fit">
          <div className="flex items-center justify-between border-b pb-2">
            <b className="text-xs text-slate-900 flex items-center gap-1.5">
              <Plus size={14} className="text-[#17264A]" />
              <span>Assign Vehicle to Route(s)</span>
            </b>
            <span className="text-[10px] text-slate-400 font-bold uppercase">Session Bound</span>
          </div>

          <form onSubmit={handleAssignSubmit} className="space-y-3">
            {/* Vehicle Selector */}
            <div>
              <label className="text-[10px] font-bold text-slate-700 block mb-1">
                Select Fleet Vehicle *
              </label>
              <select
                required
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-bold text-xs text-[#17264A] outline-none focus:border-[#17264A] focus:bg-white"
              >
                {vehicles.length === 0 ? (
                  <option value="">No Active Vehicles Found</option>
                ) : (
                  vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.vehicle_no} — {v.driver_name} ({v.driver_phone})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Selected Driver Info Badge */}
            {selectedVehicleObj && (
              <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 text-[11px] space-y-1">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <User size={12} className="text-slate-400" />
                  <span>
                    Driver: <b className="text-slate-800">{selectedVehicleObj.driver_name}</b>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 font-mono">
                  <Phone size={12} className="text-slate-400" />
                  <span>
                    Phone: <b className="text-slate-800">{selectedVehicleObj.driver_phone}</b>
                  </span>
                </div>
              </div>
            )}

            {/* Routes / Transport Areas Checklist */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-slate-700">
                  Select Routes / Transport Areas *
                </label>
                <button
                  type="button"
                  onClick={handleSelectAllAreas}
                  className="text-[10px] text-indigo-600 font-bold hover:underline cursor-pointer"
                >
                  {selectedAreaIds.length === areas.length ? "Deselect All" : "Select All"}
                </button>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 p-2 divide-y divide-slate-100 bg-slate-50/50">
                {areas.length === 0 ? (
                  <div className="p-4 text-center text-slate-400">No transport areas found.</div>
                ) : (
                  areas.map((a) => {
                    const isChecked = selectedAreaIds.includes(a.id);
                    return (
                      <label
                        key={a.id}
                        className="py-1.5 px-1.5 flex items-center justify-between cursor-pointer hover:bg-white rounded-lg transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleAreaCheckbox(a.id)}
                            className="rounded border-slate-300 text-[#17264A] focus:ring-0 cursor-pointer"
                          />
                          <div>
                            <span className="font-semibold text-slate-800 block text-xs">{a.area_name}</span>
                            {a.description && (
                              <span className="text-[9.5px] text-slate-400 block">{a.description}</span>
                            )}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-emerald-800 font-bold">
                          ₹{Number(a.monthly_fare).toFixed(2)}/mo
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || selectedAreaIds.length === 0}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#17264A] text-white py-2.5 font-bold shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer transition-all"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              <span>Assign to {selectedAreaIds.length} Selected Route(s)</span>
            </button>
          </form>
        </div>

        {/* Right Table: Active Route Allocations */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b pb-3">
            <div className="flex items-center gap-2">
              <b className="text-xs text-slate-900">Assigned Route Allocations</b>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                {assignments.length} Total
              </span>
            </div>

            <div className="relative w-48">
              <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
              <input
                type="text"
                placeholder="Search vehicle or route..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1 text-xs outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[10.5px] font-bold text-[#17264A]">
                  <th className="p-2.5">Vehicle No</th>
                  <th className="p-2.5">Driver</th>
                  <th className="p-2.5">Route / Area</th>
                  <th className="p-2.5 text-right">Fare</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#17264A]" />
                      <span>Loading route allocations...</span>
                    </td>
                  </tr>
                ) : displayedAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No vehicles assigned to routes yet for this session.
                    </td>
                  </tr>
                ) : (
                  displayedAssignments.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-2.5 font-mono font-bold text-slate-900">{row.vehicle_no}</td>
                      <td className="p-2.5">
                        <span className="block font-bold text-slate-800 uppercase">{row.driver_name}</span>
                        <span className="block font-mono text-[10px] text-slate-400">{row.driver_phone}</span>
                      </td>
                      <td className="p-2.5">
                        <span className="font-semibold text-slate-800 block">{row.area_name}</span>
                        {row.description && (
                          <span className="text-[9.5px] text-slate-400 block">{row.description}</span>
                        )}
                      </td>
                      <td className="p-2.5 text-right font-mono text-emerald-800 font-bold">
                        ₹{Number(row.monthly_fare).toFixed(2)}
                      </td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(row.id)}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold cursor-pointer transition-colors ${
                            row.is_active
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-500 border border-slate-200"
                          }`}
                        >
                          <Power size={10} />
                          <span>{row.is_active ? "Active" : "Inactive"}</span>
                        </button>
                      </td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(row.id, row.vehicle_no, row.area_name)}
                          title="Remove Route Allocation"
                          className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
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