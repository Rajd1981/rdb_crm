import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Users, UserPlus, Edit2, Trash2, Search, X, 
  CheckCircle2, AlertCircle, Loader2, RefreshCw, 
  Key, Phone, Crown, Briefcase, Eye, EyeOff, Building2,
  Lock, ArrowRight, UserCheck, UserX, Camera, Upload, User
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function EmployeeInfo() {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const loggedInUserName = authUser.name || authUser.username || 'Admin';

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [nextCode, setNextCode] = useState('EMP-26-1001');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('0');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [showPasswordText, setShowPasswordText] = useState(true);

  // Photo Upload State
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  // Form Fields
  const [formData, setFormData] = useState({
    name: '',
    father_husband_name: '',
    gender: 'Male',
    dob: '',
    joining_date: new Date().toISOString().split('T')[0],
    mobile_no: '',
    email: '',
    address: '',
    department_id: '',
    is_hod: false,
    secondary_department_id: '',
    designation: 'Faculty / Staff',
    qualification: '',
    basic_salary: '',
    plain_password: '123456',
    status: 'Active'
  });

  // 1. Fetch Metadata (Departments & Next Emp Code)
  const loadMetadata = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/employee_action.php?action=metadata&branch_id=${branchId}`);
      const json = await res.json();
      if (json.status === 'success') {
        setDepartments(json.departments || []);
        setNextCode(json.next_employee_code || 'EMP-26-1001');
      }
    } catch (e) {
      console.error('Metadata error:', e);
    }
  }, [branchId]);

  // 2. Fetch Employee Records
  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const url = `${API_BASE_URL}/employee_action.php?action=list&branch_id=${branchId}&department_id=${selectedDeptFilter}&status=${selectedStatusFilter}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.status === 'success') {
        setEmployees(json.data || []);
      } else {
        setEmployees([]);
      }
    } catch (err) {
      console.error('Failed to load employees:', err);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [branchId, selectedDeptFilter, selectedStatusFilter]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  // Open Modal
  const handleOpenModal = (emp = null) => {
    setFeedback({ type: '', message: '' });
    setPhotoFile(null);

    if (emp) {
      setEditingEmp(emp);
      setPhotoPreview(emp.photo_url || null);
      setFormData({
        name: emp.name || '',
        father_husband_name: emp.father_husband_name || '',
        gender: emp.gender || 'Male',
        dob: emp.dob || '',
        joining_date: emp.joining_date || '',
        mobile_no: emp.mobile_no || '',
        email: emp.email || '',
        address: emp.address || '',
        department_id: String(emp.department_id || ''),
        is_hod: parseInt(emp.is_hod, 10) === 1,
        secondary_department_id: String(emp.secondary_department_id || ''),
        designation: emp.designation || 'Faculty / Staff',
        qualification: emp.qualification || '',
        basic_salary: emp.basic_salary || '',
        plain_password: emp.plain_password || '123456',
        status: emp.status || 'Active'
      });
    } else {
      setEditingEmp(null);
      setPhotoPreview(null);
      setFormData({
        name: '',
        father_husband_name: '',
        gender: 'Male',
        dob: '',
        joining_date: new Date().toISOString().split('T')[0],
        mobile_no: '',
        email: '',
        address: '',
        department_id: departments[0]?.id ? String(departments[0].id) : '',
        is_hod: false,
        secondary_department_id: '',
        designation: 'Faculty / Staff',
        qualification: '',
        basic_salary: '',
        plain_password: '123456',
        status: 'Active'
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingEmp(null);
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  // Photo file selection handler
  const handlePhotoSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert("Photo size should be less than 5MB");
        return;
      }
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  // 3. Save Employee Form Submission (Using FormData for Image Upload)
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || formData.mobile_no.length < 10 || !formData.department_id) {
      setFeedback({ type: 'error', message: 'Name, valid 10-digit mobile number, and Primary Department are required.' });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const dataPayload = new FormData();
      dataPayload.append('action', 'save_employee');
      dataPayload.append('branch_id', String(branchId));
      dataPayload.append('id', String(editingEmp?.id || 0));
      dataPayload.append('created_by', loggedInUserName);

      Object.keys(formData).forEach(key => {
        if (key === 'is_hod') {
          dataPayload.append('is_hod', formData.is_hod ? '1' : '0');
        } else {
          dataPayload.append(key, formData[key]);
        }
      });

      if (photoFile) {
        dataPayload.append('employee_photo_file', photoFile);
      }

      const res = await fetch(`${API_BASE_URL}/employee_action.php`, {
        method: 'POST',
        body: dataPayload
      });
      const json = await res.json();

      if (json.status === 'success') {
        handleCloseModal();
        setFeedback({ type: 'success', message: json.message });
        fetchEmployees();
        loadMetadata();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Saving failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving employee profile.' });
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Toggle Active / Inactive
  const handleToggleStatus = async (id) => {
    try {
      const res = await fetch(`${API_BASE_URL}/employee_action.php`, {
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
        fetchEmployees();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // 5. Delete Employee
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to deactivate and remove employee "${name}"?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/employee_action.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_employee',
          branch_id: branchId,
          id
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        fetchEmployees();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error deleting employee.' });
    }
  };

  // Filtered List
  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return employees;
    const q = searchQuery.toLowerCase();
    return employees.filter(emp =>
      emp.name?.toLowerCase().includes(q) ||
      emp.employee_code?.toLowerCase().includes(q) ||
      emp.mobile_no?.includes(q) ||
      emp.department_name?.toLowerCase().includes(q) ||
      emp.designation?.toLowerCase().includes(q)
    );
  }, [employees, searchQuery]);

  const activeCount = useMemo(() => employees.filter(e => e.status === 'Active').length, [employees]);
  const hodCount = useMemo(() => employees.filter(e => parseInt(e.is_hod, 10) === 1).length, [employees]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-amber-400 shadow-sm">
            <Users size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Employee Information &amp; Access Directory</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Staff onboarding, employee photographs, primary and HOD departments, plain text credentials, and account status
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { fetchEmployees(); loadMetadata(); }}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh Directory"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition cursor-pointer"
          >
            <UserPlus size={14} />
            <span>Add New Employee</span>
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Total Staff Members</span>
            <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
              <Users size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-2">
            {employees.length}
          </div>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            Registered on campus
          </span>
        </div>

        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Active Staff</span>
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <UserCheck size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-emerald-700 mt-2">
            {activeCount}
          </div>
          <span className="text-[10px] text-emerald-600 font-medium block mt-0.5">
            Permitted portal login
          </span>
        </div>

        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Department Heads (HOD)</span>
            <div className="p-2 rounded-xl bg-amber-100 text-amber-800">
              <Crown size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-amber-700 mt-2">
            {hodCount}
          </div>
          <span className="text-[10px] text-amber-600 font-medium block mt-0.5">
            Holding dual/HOD portfolios
          </span>
        </div>

        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Inactive / Deactivated</span>
            <div className="p-2 rounded-xl bg-rose-100 text-rose-800">
              <UserX size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-rose-700 mt-2">
            {employees.length - activeCount}
          </div>
          <span className="text-[10px] text-rose-600 font-medium block mt-0.5">
            Access suspended
          </span>
        </div>
      </div>

      {/* Control Bar: Department Dropdown, Status Filter & Live Search */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Department Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
            <Building2 size={13} className="text-slate-400" />
            <span className="text-[10px] font-bold text-slate-400 uppercase">Dept:</span>
            <select
              value={selectedDeptFilter}
              onChange={(e) => setSelectedDeptFilter(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            >
              <option value="0">All Departments</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.department_name}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Status:</span>
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            >
              <option value="ALL">All Status</option>
              <option value="Active">Active Only</option>
              <option value="Inactive">Inactive Only</option>
            </select>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search employee, mobile, code, designation..."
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

      {/* Employee Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
            <p>Compiling employee directory...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Users size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No staff members found.</p>
            <span className="text-[11px] text-slate-400">Click "Add New Employee" above to enroll your first staff member.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5 w-14 text-center">Photo</th>
                <th className="py-3 px-3.5">Code</th>
                <th className="py-3 px-3.5">Employee Name &amp; Contact</th>
                <th className="py-3 px-3.5">Departments Assigned</th>
                <th className="py-3 px-3.5">Designation</th>
                <th className="py-3 px-3.5">Login Credentials</th>
                <th className="py-3 px-3.5 text-center">Status</th>
                <th className="py-3 px-3.5 w-24 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredList.map((emp, idx) => {
                const isActive = emp.status === 'Active';
                const isHod = parseInt(emp.is_hod, 10) === 1;

                return (
                  <tr key={emp.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                    {/* Employee Photo Thumbnail */}
                    <td className="py-3 px-3.5 text-center">
                      {emp.photo_url ? (
                        <img 
                          src={emp.photo_url} 
                          alt={emp.name} 
                          className="h-9 w-9 rounded-full object-cover border border-slate-200 mx-auto shadow-2xs" 
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-slate-100 border border-slate-200 text-slate-500 font-bold text-[11px] flex items-center justify-center mx-auto uppercase">
                          {emp.name ? emp.name.charAt(0) : <User size={14} />}
                        </div>
                      )}
                    </td>
                    
                    {/* Code */}
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-800">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[10.5px]">
                        {emp.employee_code}
                      </span>
                    </td>

                    {/* Name & Contact */}
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{emp.name}</span>
                        {isHod && (
                          <span className="bg-amber-100 text-amber-800 text-[9.5px] px-1.5 py-0.2 rounded font-bold border border-amber-200 inline-flex items-center gap-0.5">
                            <Crown size={10} /> HOD
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-slate-500 font-mono mt-0.5 flex items-center gap-1">
                        <Phone size={10} className="text-slate-400" />
                        <span>{emp.mobile_no}</span>
                        {emp.email && <span className="text-slate-400"> | {emp.email}</span>}
                      </div>
                    </td>

                    {/* Departments (Primary + Secondary if HOD) */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-800">
                        {emp.department_name}
                      </div>
                      {isHod && emp.secondary_department_name && (
                        <div className="text-[10px] text-amber-700 font-medium mt-0.5 flex items-center gap-1">
                          <ArrowRight size={10} />
                          <span>Leads: <b>{emp.secondary_department_name}</b></span>
                        </div>
                      )}
                    </td>

                    {/* Designation */}
                    <td className="py-3 px-3.5 font-semibold text-slate-700">
                      {emp.designation || 'Staff'}
                    </td>

                    {/* Login Credentials Box */}
                    <td className="py-3 px-3.5 font-mono text-[11px]">
                      <div className="text-slate-600">User: <b>{emp.mobile_no}</b></div>
                      <div className="text-slate-900">Pass: <span className="bg-amber-50 px-1.5 py-0.5 rounded font-bold border border-amber-200 text-amber-900">{emp.plain_password}</span></div>
                    </td>

                    {/* Status Toggle Button */}
                    <td className="py-3 px-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(emp.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        {isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>

                    {/* Action Buttons */}
                    <td className="py-3 px-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(emp)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(emp.id, emp.name)}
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

      {/* Add / Edit Employee Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-5 space-y-4 my-auto animate-in fade-in zoom-in-95 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <Users size={15} />
                <span>{editingEmp ? `Edit Profile - ${editingEmp.employee_code}` : `Register New Employee (${nextCode})`}</span>
              </span>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Photo Upload & Preview Bar */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center gap-4">
                <div className="relative h-20 w-20 rounded-2xl bg-white border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs group">
                  {photoPreview ? (
                    <img src={photoPreview} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    <Camera size={26} className="text-slate-400 group-hover:text-slate-600 transition" />
                  )}
                  <label className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white cursor-pointer transition">
                    <Upload size={16} />
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handlePhotoSelect} 
                      className="hidden" 
                    />
                  </label>
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <span>Staff Photograph</span>
                    {photoFile && <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">New Image Selected</span>}
                  </h4>
                  <p className="text-[10.5px] text-slate-500 mt-0.5">
                    Upload official staff passport-size photograph (PNG, JPG, or WEBP up to 5MB).
                  </p>
                  <label className="inline-flex items-center gap-1 mt-2 text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 px-3 py-1 rounded-xl cursor-pointer shadow-2xs transition">
                    <Camera size={12} />
                    <span>{photoPreview ? "Change Photo" : "Upload Photo"}</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handlePhotoSelect} 
                      className="hidden" 
                    />
                  </label>
                </div>
              </div>

              {/* Personal Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Chandra"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Father / Husband Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Shri Radheshyam"
                    value={formData.father_husband_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, father_husband_name: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Gender</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData(prev => ({ ...prev, gender: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={(e) => setFormData(prev => ({ ...prev, dob: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Joining Date</label>
                  <input
                    type="date"
                    value={formData.joining_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, joining_date: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    placeholder="staff@rdbacademy.in"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                  />
                </div>
              </div>

              {/* Department & HOD Section */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider flex items-center gap-1">
                    <Building2 size={13} className="text-[#0f172a]" />
                    <span>Department &amp; Leadership Roles</span>
                  </span>

                  <label className="flex items-center gap-2 cursor-pointer bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl">
                    <input
                      type="checkbox"
                      checked={formData.is_hod}
                      onChange={(e) => setFormData(prev => ({ ...prev, is_hod: e.target.checked }))}
                      className="rounded accent-amber-600"
                    />
                    <span className="text-[10.5px] font-bold text-amber-900 flex items-center gap-1">
                      <Crown size={12} /> Is Head of Department (HOD)
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Primary Department *</label>
                    <select
                      required
                      value={formData.department_id}
                      onChange={(e) => setFormData(prev => ({ ...prev, department_id: e.target.value }))}
                      className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-white font-semibold outline-none cursor-pointer"
                    >
                      <option value="">-- Choose Department --</option>
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>{d.department_name}</option>
                      ))}
                    </select>
                  </div>

                  {formData.is_hod ? (
                    <div>
                      <label className="block text-[10.5px] font-bold text-amber-800 mb-1">
                        Secondary Managed Department (HOD Portfolio)
                      </label>
                      <select
                        value={formData.secondary_department_id}
                        onChange={(e) => setFormData(prev => ({ ...prev, secondary_department_id: e.target.value }))}
                        className="w-full border border-amber-200 bg-amber-50/60 rounded-xl px-3 py-1.5 text-xs font-semibold text-amber-900 outline-none cursor-pointer"
                      >
                        <option value="">-- Select Secondary Department --</option>
                        {departments.filter(d => String(d.id) !== String(formData.department_id)).map(d => (
                          <option key={d.id} value={d.id}>{d.department_name}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="flex items-center text-[11px] text-slate-400 italic pt-5">
                      Enable HOD check if this employee leads two divisions.
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Designation</label>
                    <input
                      type="text"
                      placeholder="e.g. Senior Lecturer / Accountant"
                      value={formData.designation}
                      onChange={(e) => setFormData(prev => ({ ...prev, designation: e.target.value }))}
                      className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-white font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Qualification</label>
                    <input
                      type="text"
                      placeholder="e.g. M.Sc, B.Ed / M.Com"
                      value={formData.qualification}
                      onChange={(e) => setFormData(prev => ({ ...prev, qualification: e.target.value }))}
                      className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-white font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Basic Monthly Salary (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 25000"
                      value={formData.basic_salary}
                      onChange={(e) => setFormData(prev => ({ ...prev, basic_salary: e.target.value }))}
                      className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold bg-white outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Login Credentials & Status */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5 border-b pb-2">
                  <Key size={13} className="text-[#0f172a]" />
                  <span>Portal Login Credentials &amp; Access</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
                      Mobile Number (Username) *
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      required
                      placeholder="10-digit Mobile"
                      value={formData.mobile_no}
                      onChange={(e) => setFormData(prev => ({ ...prev, mobile_no: e.target.value.replace(/[^0-9]/g, '') }))}
                      className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold bg-white outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10.5px] font-bold text-slate-700">Plain Text Password *</label>
                      <button
                        type="button"
                        onClick={() => setShowPasswordText(!showPasswordText)}
                        className="text-[10px] text-slate-400 hover:text-slate-600 flex items-center gap-0.5 cursor-pointer"
                      >
                        {showPasswordText ? <EyeOff size={11} /> : <Eye size={11} />}
                        <span>{showPasswordText ? 'Hide' : 'Show'}</span>
                      </button>
                    </div>
                    <input
                      type={showPasswordText ? "text" : "password"}
                      required
                      placeholder="Password"
                      value={formData.plain_password}
                      onChange={(e) => setFormData(prev => ({ ...prev, plain_password: e.target.value }))}
                      className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold bg-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Account Status</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-white font-bold outline-none cursor-pointer"
                    >
                      <option value="Active">Active (Permit Login)</option>
                      <option value="Inactive">Inactive (Deactivate)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Residential Address</label>
                <textarea
                  rows="2"
                  placeholder="Village / Mohalla, Post, District..."
                  value={formData.address}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none resize-none"
                />
              </div>

              {/* Actions */}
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
                  <span>{editingEmp ? 'Update Profile & Photo' : 'Save & Register Staff'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}