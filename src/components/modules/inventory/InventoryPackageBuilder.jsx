import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Boxes, Plus, Trash2, Edit2, ShoppingBag, CheckCircle2, 
  AlertCircle, Loader2, RefreshCw, X, IndianRupee, Layers, Tag, RotateCcw, Lock 
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function InventoryPackageBuilder({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  // Master Lists
  const [classes, setClasses] = useState([]);
  const [packages, setPackages] = useState([]);
  const [availableClassPool, setAvailableClassPool] = useState([]);

  // Form & Editing States
  const [isCreating, setIsCreating] = useState(false);
  const [editingPackageId, setEditingPackageId] = useState(null);
  const [selectedClass, setSelectedClass] = useState('');
  const [packageName, setPackageName] = useState('');
  const [packageCode, setPackageCode] = useState(''); // Strictly system-generated and non-editable
  const [discount, setDiscount] = useState('0');

  // Working Table Items & Stashed Removed Items
  const [packageItems, setPackageItems] = useState([]);
  const [removedItems, setRemovedItems] = useState([]);

  // Loading & Feedback
  const [loading, setLoading] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // 1. Fetch Classes (Global DB) and Existing Packages (Session DB)
  const loadInitialData = useCallback(async () => {
    try {
      const [clsRes, pkgRes] = await Promise.all([
        fetch(`${API_BASE_URL}/inventory_item_action.php?action=metadata&branch_id=${branchId}`, {
          headers: { 'X-Session-Id': String(sessionId) }
        }),
        fetch(`${API_BASE_URL}/inventory_package_action.php?branch_id=${branchId}`, {
          headers: { 'X-Session-Id': String(sessionId) }
        })
      ]);

      const clsData = await clsRes.json();
      const pkgData = await pkgRes.json();

      if (clsData?.status === 'success') {
        setClasses(clsData.classes || []);
      }
      if (pkgData?.status === 'success') {
        setPackages(pkgData.data || []);
      }
    } catch (err) {
      console.error('Failed to load initial package data:', err);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // 2. Fetch Class Inventory Items
  const fetchClassItems = async (classId) => {
    if (!classId) {
      setAvailableClassPool([]);
      setPackageItems([]);
      setRemovedItems([]);
      return;
    }

    setLoadingItems(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_package_action.php?action=get_class_items&branch_id=${branchId}&class_id=${classId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const pool = (json.data || []).map(it => ({
          item_id: it.item_id,
          item_code: it.item_code,
          item_name: it.item_name,
          category_name: it.category_name,
          unit_price: parseFloat(it.unit_price || 0),
          quantity: 1,
          unit: it.unit || 'Pcs',
          stock_quantity: it.stock_quantity
        }));
        setAvailableClassPool(pool);
        return pool;
      }
    } catch (e) {
      console.error('Failed to load items for class:', e);
    } finally {
      setLoadingItems(false);
    }
    return [];
  };

  // Handle Class Selection
  const handleClassChange = async (classId) => {
    setSelectedClass(classId);
    setRemovedItems([]);
    if (!classId) {
      setPackageItems([]);
      setPackageCode('');
      setPackageName('');
      return;
    }

    const clsObj = classes.find(c => String(c.id) === String(classId));
    const clsName = clsObj?.class_name || `Class ${classId}`;
    setPackageName(`${clsName} Complete Kit`);
    
    // Auto-generate system locked code
    const generatedCode = `PKG-${classId}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    setPackageCode(generatedCode);

    const pool = await fetchClassItems(classId);
    setPackageItems(pool);
  };

  // 3. Open Edit Mode for an Existing Package
  const handleEditPackage = async (pkg) => {
    setEditingPackageId(pkg.id);
    setSelectedClass(String(pkg.class_id));
    setPackageName(pkg.package_name);
    setPackageCode(pkg.package_code); // Retain original locked code
    setDiscount(String(pkg.package_discount || 0));
    setIsCreating(true);
    setLoadingItems(true);
    setRemovedItems([]);

    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_package_action.php?action=get_package_details&package_id=${pkg.id}&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();

      if (json.status === 'success' && json.data) {
        const savedItems = (json.data.items || []).map(it => ({
          item_id: it.item_id,
          item_code: it.item_code,
          item_name: it.item_name,
          category_name: it.category_name,
          unit_price: parseFloat(it.unit_price || 0),
          quantity: parseInt(it.quantity, 10) || 1,
          unit: it.unit || 'Pcs',
          stock_quantity: it.stock_quantity
        }));

        setPackageItems(savedItems);

        // Fetch candidate class pool to find unselected items
        const poolRes = await fetch(
          `${API_BASE_URL}/inventory_package_action.php?action=get_class_items&branch_id=${branchId}&class_id=${pkg.class_id}`,
          { headers: { 'X-Session-Id': String(sessionId) } }
        );
        const poolJson = await poolRes.json();
        if (poolJson.status === 'success') {
          const pool = poolJson.data || [];
          setAvailableClassPool(pool);
          const savedIds = new Set(savedItems.map(s => String(s.item_id)));
          const unselected = pool
            .filter(p => !savedIds.has(String(p.item_id)))
            .map(p => ({
              item_id: p.item_id,
              item_code: p.item_code,
              item_name: p.item_name,
              category_name: p.category_name,
              unit_price: parseFloat(p.unit_price || 0),
              quantity: 1,
              unit: p.unit || 'Pcs',
              stock_quantity: p.stock_quantity
            }));
          setRemovedItems(unselected);
        }
      }
    } catch (e) {
      console.error('Failed to load package for editing:', e);
    } finally {
      setLoadingItems(false);
    }
  };

  // 4. Line Items Modifications
  const handleQuantityChange = (index, qty) => {
    const val = Math.max(1, parseInt(qty, 10) || 1);
    setPackageItems(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], quantity: val };
      return copy;
    });
  };

  const handlePriceChange = (index, price) => {
    const val = Math.max(0, parseFloat(price) || 0);
    setPackageItems(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], unit_price: val };
      return copy;
    });
  };

  // Remove Item -> Stash in removedItems tray
  const handleRemoveItem = (index) => {
    const itemToRemove = packageItems[index];
    setPackageItems(prev => prev.filter((_, idx) => idx !== index));
    setRemovedItems(prev => [...prev, itemToRemove]);
  };

  // Restore Item via Plus (+) button
  const handleRestoreItem = (item) => {
    setRemovedItems(prev => prev.filter(r => String(r.item_id) !== String(item.item_id)));
    setPackageItems(prev => [...prev, { ...item, quantity: 1 }]);
  };

  // 5. Compute Totals in Real-time
  const totals = useMemo(() => {
    const gross = packageItems.reduce((acc, it) => acc + (it.unit_price * it.quantity), 0);
    const disc = Math.max(0, parseFloat(discount) || 0);
    const net = Math.max(0, gross - disc);
    const count = packageItems.reduce((acc, it) => acc + it.quantity, 0);
    return { gross, disc, net, count };
  }, [packageItems, discount]);

  // 6. Save or Update Package
  const handleSavePackage = async (e) => {
    e.preventDefault();
    if (!selectedClass || packageItems.length === 0) {
      setFeedback({ type: 'error', message: 'Please select a class and ensure at least one item is in the kit.' });
      return;
    }

    setSaving(true);
    setFeedback({ type: '', message: '' });

    try {
      const payload = {
        id: editingPackageId,
        branch_id: branchId,
        class_id: parseInt(selectedClass, 10),
        package_name: packageName.trim(),
        package_code: packageCode.trim(), // Server uses system code
        package_discount: totals.disc,
        items: packageItems.map(it => ({
          item_id: it.item_id,
          unit_price: it.unit_price,
          quantity: it.quantity
        }))
      };

      const res = await fetch(`${API_BASE_URL}/inventory_package_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        resetForm();
        loadInitialData();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Failed to save package.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error while saving package bundle.' });
    } finally {
      setSaving(false);
    }
  };

  // Delete Package
  const handleDeletePackage = async (pkgId, name) => {
    if (!window.confirm(`Are you sure you want to delete package "${name}"?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_package_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({ action: 'delete_package', id: pkgId, branch_id: branchId })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        loadInitialData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const resetForm = () => {
    setIsCreating(false);
    setEditingPackageId(null);
    setSelectedClass('');
    setPackageName('');
    setPackageCode('');
    setDiscount('0');
    setPackageItems([]);
    setRemovedItems([]);
  };

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <ShoppingBag size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Class Inventory Package Builder</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Assemble complete student kits with auto-generated package codes, item restoration, and real-time total calculation
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isCreating) resetForm();
            else {
              resetForm();
              setIsCreating(true);
            }
          }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs bg-[#17264A] text-white hover:bg-slate-800 transition cursor-pointer shadow-xs"
        >
          {isCreating ? <X size={14} /> : <Plus size={14} />}
          <span>{isCreating ? 'Close Package' : 'Create New Package'}</span>
        </button>
      </div>

      {/* Notifications */}
      {feedback.message && (
        <div className={`flex items-center gap-2 p-3 rounded-xl border ${feedback.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span className="font-semibold">{feedback.message}</span>
        </div>
      )}

      {/* CREATE / EDIT PACKAGE FORM */}
      {isCreating && (
        <form onSubmit={handleSavePackage} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Boxes size={14} className="text-[#17264A]" />
              <span>{editingPackageId ? `Edit Package (#${editingPackageId})` : 'Step 1: Configure Class & Kit Details'}</span>
            </h3>
            {editingPackageId && (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                Editing Mode
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Class Dropdown */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Select Class *
              </label>
              <select
                required
                value={selectedClass}
                disabled={Boolean(editingPackageId)}
                onChange={(e) => handleClassChange(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer disabled:opacity-60"
              >
                <option value="">-- Choose Target Class --</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>{c.class_name}</option>
                ))}
              </select>
            </div>

            {/* Package Name */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Package Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Class 10 Complete Kit"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
              />
            </div>

            {/* Package Code (Strictly Read-Only / Non-Editable) */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Package Code 
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly
                  disabled
                  value={packageCode || 'Auto-generated on class select'}
                  placeholder="Auto-generated"
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-slate-100 font-mono font-bold text-slate-600 outline-none cursor-not-allowed select-none"
                />
                {/* <span className="absolute right-2.5 top-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400 bg-slate-200/70 px-2 py-0.5 rounded">
                  <Lock size={10} />
                  <span>Locked</span>
                </span> */}
              </div>
            </div>
          </div>

          {/* Step 2: Line Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden mt-4">
            <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                Step 2: Kit Items &amp; Quantities
              </span>
              <span className="text-[10.5px] text-slate-500 font-semibold">
                {packageItems.length} active items in this bundle
              </span>
            </div>

            {loadingItems ? (
              <div className="py-12 text-center text-slate-400">
                <Loader2 size={22} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                <p>Loading items for class...</p>
              </div>
            ) : packageItems.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <p>No active items in this package. Select a class above or restore removed items below.</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100/60 text-[10.5px] font-bold text-slate-600 uppercase">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">Item Details</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 w-32 text-right">Unit Price (₹)</th>
                    <th className="py-2.5 px-3 w-28 text-center">Quantity</th>
                    <th className="py-2.5 px-3 w-32 text-right">Subtotal (₹)</th>
                    <th className="py-2.5 px-3 w-14 text-center">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {packageItems.map((it, idx) => {
                    const rowSubtotal = it.unit_price * it.quantity;
                    return (
                      <tr key={it.item_id} className="hover:bg-slate-50 transition">
                        <td className="py-2.5 px-3 text-center font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{it.item_name}</div>
                          <span className="font-mono text-[10px] text-slate-400">{it.item_code}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            {it.category_name}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            value={it.unit_price}
                            onChange={(e) => handlePriceChange(idx, e.target.value)}
                            className="w-24 text-right border rounded-lg px-2 py-1 text-xs font-mono font-bold bg-white outline-none"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <input
                              type="number"
                              min="1"
                              value={it.quantity}
                              onChange={(e) => handleQuantityChange(idx, e.target.value)}
                              className="w-16 text-center border rounded-lg px-2 py-1 text-xs font-mono font-bold bg-white outline-none"
                            />
                            <span className="text-[10px] text-slate-400">{it.unit}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          ₹{rowSubtotal.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="text-rose-500 hover:text-rose-700 p-1 rounded cursor-pointer"
                            title="Remove from package"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* REMOVED / EXCLUDED ITEMS TRAY (Click Plus (+) to Add back) */}
          {removedItems.length > 0 && (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/50 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                  <RotateCcw size={13} className="text-amber-700" />
                  <span>Available / Excluded Items ({removedItems.length})</span>
                </span>
                <span className="text-[10px] text-amber-700 font-semibold">
                  Click &quot;+&quot; on any item below to add it back into this bundle
                </span>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {removedItems.map((rem) => (
                  <div
                    key={rem.item_id}
                    className="flex items-center gap-2 bg-white border border-amber-200 rounded-xl px-2.5 py-1.5 shadow-2xs text-xs font-semibold"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{rem.item_name}</span>
                      <span className="text-[10px] text-slate-400 font-mono block">₹{rem.unit_price} / {rem.unit}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreItem(rem)}
                      className="p-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer shadow-2xs ml-1"
                      title="Add back into package"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Package Summary & Auto-Calculation Box */}
          {packageItems.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-slate-500 text-[11px]">Total Units in Kit:</span>
                <div className="text-base font-bold text-slate-900">{totals.count} Pieces / Units</div>
              </div>

              <div className="flex items-center gap-6">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-0.5">Package Discount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-28 text-right border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-mono font-bold bg-white outline-none"
                  />
                </div>

                <div className="text-right">
                  <span className="block text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">Gross Total</span>
                  <span className="text-xs font-mono text-slate-500 line-through">₹{totals.gross.toFixed(2)}</span>
                </div>

                <div className="text-right border-l pl-6 border-slate-200">
                  <span className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider">Total Package Amount</span>
                  <span className="text-lg font-mono font-bold text-emerald-700">₹{totals.net.toFixed(2)}</span>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl font-bold text-xs bg-[#17264A] text-white hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <ShoppingBag size={14} />}
                  <span>{editingPackageId ? 'Update Package' : 'Save Package Bundle'}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* EXISTING PACKAGES LIST */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-xs">Active Session Packages</h3>
          <span className="text-[11px] text-slate-500">Total Kits: <strong>{packages.length}</strong></span>
        </div>

        {packages.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <ShoppingBag size={28} className="mx-auto mb-2 opacity-40" />
            <p>No inventory packages created for this session yet.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Package Code</th>
                <th className="py-3 px-4">Package Name</th>
                <th className="py-3 px-4">Target Class</th>
                <th className="py-3 px-4 text-center">Total Items</th>
                <th className="py-3 px-4 text-right">Package Price</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {packages.map((pkg, idx) => (
                <tr key={pkg.id} className="hover:bg-slate-50 transition">
                  <td className="py-3 px-4 text-center font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-4 font-mono font-bold text-slate-800">
                    <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                      {pkg.package_code}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">{pkg.package_name}</td>
                  <td className="py-3 px-4 font-semibold text-slate-700">{pkg.class_name}</td>
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800">
                      {pkg.total_items_count} Units
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 text-sm">
                    ₹{parseFloat(pkg.final_amount).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditPackage(pkg)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                        title="Edit Package"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePackage(pkg.id, pkg.package_name)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-600 transition cursor-pointer"
                        title="Delete Package"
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
    </div>
  );
}