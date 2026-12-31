import React, { useState, useEffect, useCallback } from 'react';
import { 
  Building2, MapPin, Image as ImageIcon, UploadCloud, 
  Save, CheckCircle2, AlertCircle, Loader2, RefreshCw, X 
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function InventoryCompanyInfo() {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [companyName, setCompanyName] = useState('');
  const [address, setAddress] = useState('');
  const [existingImageUrl, setExistingImageUrl] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Load existing company profile
  const fetchCompanyInfo = useCallback(async () => {
    setLoading(true);
    setFeedback({ type: '', message: '' });

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_company.php?branch_id=${branchId}`);
      const json = await res.json();

      if (json.status === 'success' && json.data) {
        setCompanyName(json.data.company_name || '');
        setAddress(json.data.address || '');
        setExistingImageUrl(json.data.full_header_url || null);
        setImagePreview(null);
        setImageFile(null);
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to load company profile from server.' });
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    fetchCompanyInfo();
  }, [fetchCompanyInfo]);

  // Handle local image selection
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const removeSelectedImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  // Submit via FormData (multipart/form-data)
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!companyName.trim()) {
      setFeedback({ type: 'error', message: 'Company name is required.' });
      return;
    }

    setSaving(true);
    setFeedback({ type: '', message: '' });

    const formData = new FormData();
    formData.append('branch_id', branchId);
    formData.append('company_name', companyName.trim());
    formData.append('address', address.trim());
    if (imageFile) {
      formData.append('header_image', imageFile);
    }

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_company.php`, {
        method: 'POST',
        body: formData
      });

      const json = await res.json();

      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message || 'Saved successfully!' });
        if (json.header_url) {
          setExistingImageUrl(json.header_url);
        }
        setImageFile(null);
        setImagePreview(null);
      } else {
        setFeedback({ type: 'error', message: json.message || 'Unable to update details.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error occurred while saving.' });
    } finally {
      setSaving(false);
    }
  };

  const currentDisplayImage = imagePreview || existingImageUrl;

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-4xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Building2 size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Inventory Company Details</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Set the company name, address, and header banner image for inventory invoices and print slips
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchCompanyInfo}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span className="font-semibold">Refresh</span>
        </button>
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

      {/* Form Container */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        {loading ? (
          <div className="py-12 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading company information...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 1. Company Name */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                <Building2 size={13} className="text-[#17264A]" />
                <span>Company Name *</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. RDB Educational Supplies & Stationers"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs bg-slate-50 font-semibold focus:bg-white focus:border-[#17264A] outline-none transition"
              />
            </div>

            {/* 2. Address */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                <MapPin size={13} className="text-[#17264A]" />
                <span>Address</span>
              </label>
              <textarea
                rows={3}
                placeholder="Enter street address, city, state, and pin code..."
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs bg-slate-50 font-semibold focus:bg-white focus:border-[#17264A] outline-none transition"
              />
            </div>

            {/* 3. Header Banner Image */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                <ImageIcon size={13} className="text-[#17264A]" />
                <span>Header Image / Letterhead Banner</span>
              </label>

              {/* Image Preview Box */}
              {currentDisplayImage ? (
                <div className="relative mb-3 rounded-xl border border-slate-200 bg-slate-50 p-2 overflow-hidden max-w-xl">
                  <img
                    src={currentDisplayImage}
                    alt="Header Preview"
                    className="w-full h-36 object-contain rounded-lg bg-white border border-slate-100"
                  />
                  {imagePreview && (
                    <button
                      type="button"
                      onClick={removeSelectedImage}
                      className="absolute top-3 right-3 bg-rose-600 text-white rounded-full p-1 shadow-sm hover:bg-rose-700"
                      title="Cancel selected image"
                    >
                      <X size={13} />
                    </button>
                  )}
                  <span className="block text-center text-[10px] text-slate-400 mt-1">
                    {imagePreview ? 'Newly selected file preview (unsaved)' : 'Current saved header image'}
                  </span>
                </div>
              ) : null}

              {/* Upload Drop Zone / Input */}
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-slate-300 rounded-xl p-5 bg-slate-50 hover:bg-slate-100/70 transition cursor-pointer max-w-xl">
                <UploadCloud size={24} className="text-slate-400 mb-1.5" />
                <span className="font-bold text-slate-700">Click to upload header image</span>
                <span className="text-[10px] text-slate-400 mt-0.5">PNG, JPG, or WEBP (Max 2MB, recommended banner width: 800px+)</span>
                <input
                  type="file"
                  accept="image/png, image/jpeg, image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            </div>

            {/* Submit Button */}
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-[#17264A] text-white hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                <span>Save Company Profile</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}