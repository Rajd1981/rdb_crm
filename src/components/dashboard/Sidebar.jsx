import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Globe,
  HandCoins,
  Building,
  QrCode,
  GraduationCap,
  CreditCard,
  Truck,
  Users,
  CalendarCheck,
  Receipt,
  Award,
  BookOpen,
  Package,
  MessageSquare,
  FileText,
  Trash2,
  ChevronRight,
} from "lucide-react";
import logo from "../../assets/logo.png";
import { API_BASE_URL } from "../../config/api";
import { getAuthUser } from "../../components/RouteGuards";

/**
 * Every node has a unique `key`. That key is what gets stored in the
 * `menu_items.menu_key` SQL column and referenced from
 * `role_menu_permissions.menu_key` (see menu_schema.sql).
 *
 * type:
 *  - "section"  -> plain section divider label, never hidden
 *  - "leaf-top" -> top-level clickable item (no children)
 *  - "group"    -> expandable item with children
 *  - "leaf"     -> clickable item nested inside a group
 */
const MENU = [
  { type: "section", label: "Settings" },

  {
    type: "group",
    key: "website_setting",
    label: "Website Setting",
    icon: Globe,
    children: [{ type: "leaf", key: "header_setting", label: "Header Setting" },
    ],
  },

  {
    type: "group",
    key: "api_integration",
    label: "RDBST",
    icon: HandCoins,
    children: [
      { type: "leaf", key: "rdbst_application", label: "RDBST Applications" },
      { type: "leaf", key: "scholarship", label: "Generate Scholarship & Offer" },
      { type: "leaf", key: "rdbst_assign_invisilator", label: "RDBST Assign Invigilator" },
      { type: "leaf", key: "rdbst_paper_generator", label: "RDBST Paper Generator" },
      { type: "leaf", key: "rdbst_omr_print", label: "RDBST OMR Print" },      
      { type: "leaf", key: "rdbst_seating_print", label: "RDBST Seating Print" },
      { type: "leaf", key: "roll_no_generator", label: "RDBST Roll No Generator" },
      {
        type: "group",
        key: "message_template",
        label: "Settings",
        children: [
          { type: "leaf", key: "rdbst_paper_upload", label: "RDBST Paper Upload" },
          { type: "leaf", key: "rdbst_seating_setting", label: "RDBST Seating Setting" },
          { type: "leaf", key: "rdbst_messages", label: "RDBST Messages" },
          { type: "leaf", key: "rdbst_settings", label: "RDBST Settings" },
        ],
      },
    ],
  },

  {
    type: "group",
    key: "school_setting",
    label: "School Setting",
    icon: Building,
    children: [
      { type: "leaf", key: "school_info", label: "School Info" },
      { type: "leaf", key: "multi_header", label: "Multi Header" },
      { type: "leaf", key: "system_settings", label: "System Settings" },
      { type: "leaf", key: "renewal_setting", label: "Renewal Setting" },
      { type: "leaf", key: "transfer_certificate_setting", label: "Transfer Certificate Setting" },
      { type: "leaf", key: "class_info", label: "Class Info" },
      { type: "leaf", key: "section_info", label: "Section Info" },
      { type: "leaf", key: "house_info", label: "House Info" },
      { type: "leaf", key: "locality_info", label: "Locality Info" },
      // { type: "leaf", key: "shift_info", label: "Shift Info" },
      { type: "leaf", key: "stream_info", label: "Stream Info" },
      { type: "leaf", key: "category_info", label: "Category Info" },
      { type: "leaf", key: "caste_info", label: "Caste Info" },
      { type: "leaf", key: "hostel_info", label: "Hostel Info" },
      { type: "leaf", key: "email_setting", label: "Email Setting" },
      { type: "leaf", key: "student_promotion", label: "Student Promotion" },
      { type: "leaf", key: "student_fee_promotion", label: "Student Fee Promotion" },
      {
        type: "group",
        key: "class_fee_setting",
        label: "Class Fee Setting",
        children: [
          { type: "leaf", key: "fee_category", label: "Fee Category" },
          { type: "leaf", key: "fee_head", label: "Fee Head" },
          { type: "leaf", key: "fee_plan", label: "Configure Fee Plan" },
        ],
      },
      {
        type: "group",
        key: "user_credential",
        label: "User Credential",
        children: [
          { type: "leaf", key: "user_types", label: "User Types" },
          { type: "leaf", key: "manage_users", label: "Manage Users" },
        ],
      },
      {
        type: "group",
        key: "student_import_export",
        label: "Import / Export",
        children: [
          { type: "leaf", key: "import_student", label: "Import Student" },
          { type: "leaf", key: "export_student", label: "Export Student" },
        ],
      },
      { type: "leaf", key: "user_manual", label: "User Manual" },
    ],
  },

  { type: "leaf-top", key: "qr_attendance", label: "QR Attendance Setting", icon: QrCode },

  { type: "section", label: "Accounting" },

  {
    type: "group",
    key: "student",
    label: "Student",
    icon: GraduationCap,
    children: [
      { type: "leaf", key: "student_enquiry", label: "Student Enquiry" },
      { type: "leaf", key: "student_admission", label: "Student Admission" },
      { type: "leaf", key: "student_renewal", label: "Student Renewal" },
      { type: "leaf", key: "edit_student", label: "Edit Student" },
      { type: "leaf", key: "scholar_register_maintain", label: "Scholar Register Maintain" },
      { type: "leaf", key: "scholars_register", label: "Scholar Register" },
      { type: "leaf", key: "roll_no_setting", label: "Roll No Setting" },
      { type: "leaf", key: "update_sr_no", label: "Update Sr. No" },
      { type: "leaf", key: "student_id_card", label: "Student ID Card" },
      { type: "leaf", key: "document_wallet", label: "Document Wallet" },
    ],
  },

  {
    type: "group",
    key: "fee_info",
    label: "Fee Info",
    icon: CreditCard,
    children: [
      { type: "leaf", key: "fee_entry", label: "Fee Entry" },
      { type: "leaf", key: "fee_modify", label: "Fee Modify" },
      // { type: "leaf", key: "due_payment", label: "Due Payment" },
      { type: "leaf", key: "due_list", label: "Due List" },
      { type: "leaf", key: "paid_due_list", label: "Paid Due List" },
      { type: "leaf", key: "student_fee_report", label: "Student Fee Report" },
    ],
  },

  {
    type: "group",
    key: "transport_info",
    label: "Transport Info",
    icon: Truck,
    children: [
      { type: "leaf", key: "area_entry", label: "Area Entry" },
      { type: "leaf", key: "vehicale_entry", label: "Vehicale Entry" },
      { type: "leaf", key: "allow_vehicale", label: "Allow Vehicale" },
      { type: "leaf", key: "transport_send_message", label: "Send Message" },
      { type: "leaf", key: "vehicle_stu_list", label: "Vehicle Stu. List" },
    ],
  },

  {
    type: "group",
    key: "employee_info",
    label: "Employee Info",
    icon: Users,
    children: [
      { type: "leaf", key: "department_info", label: "Department Info" },
      { type: "leaf", key: "employee_info", label: "Employee Info" },
      { type: "leaf", key: "assign_class_teacher", label: "Assign Class Teacher" },
      { type: "leaf", key: "assign_subject_teacher", label: "Assign Subject Teacher" },
      { type: "leaf", key: "class_period_settings", label: "Class Period Settings" },
      // { type: "leaf", key: "advance_payment", label: "Advance Payment" },
      // { type: "leaf", key: "salary_payment", label: "Salary Payment" },
      { type: "leaf", key: "employee_id_card", label: "Id Card" },
      { type: "leaf", key: "employee_attendance", label: "Attendance" },
    ],
  },

  {
    type: "group",
    key: "attendance",
    label: "Attendance",
    icon: CalendarCheck,
    children: [
      { type: "leaf", key: "attendance_entry", label: "Attendance Entry" },
      // { type: "leaf", key: "attendance_send_message", label: "Send Message" },
    ],
  },

  {
    type: "group",
    key: "expense",
    label: "Expense",
    icon: Receipt,
    children: [
      { type: "leaf", key: "expense_type", label: "Expense Type" },
      { type: "leaf", key: "expense_entry", label: "Expense Entry" },
    ],
  },

  {
    type: "group",
    key: "certificate",
    label: "Certificate",
    icon: Award,
    children: [
      { type: "leaf", key: "rusticate_student", label: "Rusticate Student" },
      { type: "leaf", key: "transfer_certificate", label: "Transfer Certificate" },
      { type: "leaf", key: "dob_certificate", label: "DOB Certificate" },
      { type: "leaf", key: "character_certificate", label: "Character Certificate" },
      { type: "leaf", key: "fee_certificate", label: "Fee Certificate" },
      { type: "leaf", key: "experience_letter", label: "Experience Letter" },
    ],
  },

  {
    type: "group",
    key: "examination",
    label: "Examination",
    icon: BookOpen,
    children: [
      { type: "leaf", key: "subject_entry", label: "Subject Entry" },
      { type: "leaf", key: "exam_entry", label: "Exam Entry" },
      { type: "leaf", key: "seating_plan_setting", label: "Seating Plan Setting" },
      { type: "leaf", key: "print_seating_plan", label: "Print Seating Plan" },
      { type: "leaf", key: "admit_card", label: "Admit Card" },
      { type: "leaf", key: "mark_entry", label: "Mark Entry" },
      // { type: "leaf", key: "exam_attendance_entry", label: "Attendance Entry" },
      { type: "leaf", key: "rank_setting", label: "Rank Setting" },
      { type: "leaf", key: "print_exam_result", label: "Print Exam Result" },
    ],
  },

  {
    type: "group",
    key: "inventory",
    label: "Inventory",
    icon: Package,
    children: [
      {
        type: "group",
        key: "inventory_settings",
        label: "Settings",
        children: [
          { type: "leaf", key: "company_info", label: "Company Info" },
          { type: "leaf", key: "item_category", label: "Item Category" },
          { type: "leaf", key: "item_entry", label: "Item Entry" },
          { type: "leaf", key: "package_entry", label: "Package Entry" },
        ],
      },
      {
        type: "group",
        key: "inventory_vendor",
        label: "Vendor",
        children: [
          { type: "leaf", key: "vendor_info", label: "Vendor Info" },
          { type: "leaf", key: "purchase_entry", label: "Purchase Entry" },
          { type: "leaf", key: "vendor_payment", label: "Vendor Payment" },
        ],
      },
      { type: "leaf", key: "inventory_sale", label: "Sell" },
      { type: "leaf", key: "payment_receipt", label: "Payment Receipt" },
      {
        type: "group",
        key: "inventory_stocks",
        label: "Stocks",
        children: [
          { type: "leaf", key: "current_stocks", label: "Current Stocks" },
          { type: "leaf", key: "out_of_stocks", label: "Out Of Stocks" },
          { type: "leaf", key: "reorder_stocks", label: "Reorder Stocks" },
        ],
      },
    ],
  },

  {
    type: "group",
    key: "message",
    label: "Message",
    icon: MessageSquare,
    children: [
      // { type: "leaf", key: "message_templates", label: "Message Templates" },
      // { type: "leaf", key: "whatsapp_templates", label: "Whatsapp Templates" },
      { type: "leaf", key: "student_message", label: "Student Message" },
      { type: "leaf", key: "employee_message", label: "Employee Message" },
      { type: "leaf", key: "attendance_message", label: "Attendance Message" },
      { type: "leaf", key: "notice_message", label: "Notice Message" },
    ],
  },

  { type: "section", label: "Report" },

  {
    type: "group",
    key: "reports",
    label: "Report",
    icon: FileText,
    children: [
      {
        type: "group",
        key: "ledger_report",
        label: "Ledger Report",
        children: [
          { type: "leaf", key: "daybook_report", label: "Daybook Report" },
          { type: "leaf", key: "cash_ledger", label: "Cash Ledger" },
          { type: "leaf", key: "bank_ledger", label: "Bank Ledger" },
          { type: "leaf", key: "online_ledger", label: "Online Ledger" },
        ],
      },
      { type: "leaf", key: "expense_report", label: "Expense Report" },
      { type: "leaf", key: "student_report", label: "Day Fee Report" },
      { type: "leaf", key: "enquiry_report", label: "Enquiry Report" },
      { type: "leaf", key: "renewal_fee_report", label: "Renewal Fee Report" },
      // { type: "leaf", key: "employee_report", label: "Employee Report" },
      { type: "leaf", key: "inventory_ledger_report", label: "Inventory Ledger" },
      // { type: "leaf", key: "user_logs_report", label: "User Logs Report" },
    ],
  },

  {
    type: "group",
    key: "recycle_bin",
    label: "Recycle Bin",
    icon: Trash2,
    isFooter: true,
    children: [
      {
        type: "group",
        key: "recycle_student",
        label: "Student",
        children: [
          { type: "leaf", key: "recycle_student_enquiry", label: "Student Enquiry" },
          // { type: "leaf", key: "recycle_student_admission", label: "Student Admission" },
        ],
      },
      // { type: "leaf", key: "recycle_inventory", label: "Inventory" },
      // { type: "leaf", key: "recycle_student_fee", label: "Student Fee" },
    ],
  },
];

/**
 * Recursively filters nodes based on permissions.
 * If the parent group is permitted in allowedKeys, its children are preserved.
 */
function filterMenu(nodes, allowedKeys, parentAllowed = false) {
  if (!allowedKeys) return nodes;

  const walk = (list, isParentAllowed) =>
    list.reduce((acc, node) => {
      if (node.type === "section") {
        acc.push(node);
        return acc;
      }

      const isCurrentAllowed = isParentAllowed || allowedKeys.has(node.key);

      if (node.type === "leaf-top" || node.type === "leaf") {
        if (isCurrentAllowed) {
          acc.push(node);
        }
        return acc;
      }

      if (node.type === "group") {
        const filteredChildren = walk(node.children || [], isCurrentAllowed);
        if (filteredChildren.length > 0 || isCurrentAllowed) {
          acc.push({ ...node, children: filteredChildren });
        }
        return acc;
      }

      return acc;
    }, []);

  return walk(nodes, parentAllowed);
}

/**
 * Accordion state: `openMap` maps a "level id" (the parent group's key,
 * or "root" / "footer-root" for the top level) to the single child key
 * that is open at that level.
 */
function MenuGroup({ node, depth, levelId, openMap, toggleSubmenu, onLaunchWindow }) {
  const isOpen = openMap[levelId] === node.key;
  const Icon = node.icon;
  const padLeft = 12 + depth * 16;

  return (
    <div>
      <button
        onClick={() => toggleSubmenu(levelId, node.key)}
        style={{ paddingLeft: padLeft }}
        className={`w-full flex items-center justify-between pr-3 py-2 rounded-lg transition-colors duration-200 ${
          isOpen ? "text-white font-medium" : "text-slate-300 hover:bg-white/5 hover:text-white"
        }`}
      >
        <div className="flex items-center gap-2.5">
          {Icon && <Icon size={15} className="text-slate-400 shrink-0" />}
          <span>{node.label}</span>
        </div>
        <ChevronRight
          size={13}
          className={`shrink-0 transition-transform duration-200 ease-in-out ${isOpen ? "rotate-90" : "rotate-0"}`}
        />
      </button>

      {/* Grid-rows accordion animation */}
      <div
        className={`grid transition-all duration-200 ease-in-out ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden py-0.5">
          {node.children.map((child) =>
            child.type === "group" ? (
              <MenuGroup
                key={child.key}
                node={child}
                depth={depth + 1}
                levelId={node.key}
                openMap={openMap}
                toggleSubmenu={toggleSubmenu}
                onLaunchWindow={onLaunchWindow}
              />
            ) : (
              <button
                key={child.key}
                onClick={() => onLaunchWindow(child.key, child.label)}
                style={{ paddingLeft: padLeft + 16 }}
                className="w-full text-left py-1.5 pr-3 text-[12.5px] text-slate-400 hover:text-[var(--accent-color,#f2a900)] rounded-lg transition-colors duration-200"
              >
                {child.label}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * `permissions` (optional): an array of allowed menu_key strings.
 * If omitted, `fetchPermissions` (optional async fn) is called on mount;
 * if neither is given, every menu item is shown.
 */
export default function Sidebar({ activeSessionName, onLaunchWindow, permissions, fetchPermissions }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [openMap, setOpenMap] = useState({});
  const [allowedKeys, setAllowedKeys] = useState(
    permissions ? new Set(permissions) : null
  );

  const [themeStyles, setThemeStyles] = useState({
    sidebar_bg: "#151b28",
    sidebar_text: "#E2E8F0",
    accent_color: "#f2a900",
  });

  // Load and subscribe to branch theme configuration
  useEffect(() => {
    const fetchTheme = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/theme_settings.php?branch_id=${branchId}`);
        const data = await res.json();
        if (data.status === "success" && data.data) {
          setThemeStyles({
            sidebar_bg: data.data.sidebar_bg || "#151b28",
            sidebar_text: data.data.sidebar_text || "#E2E8F0",
            accent_color: data.data.accent_color || "#f2a900",
          });
        }
      } catch {
        // Fallback default styles preserved
      }
    };

    fetchTheme();

    const handleThemeUpdate = (e) => {
      if (e.detail) {
        setThemeStyles({
          sidebar_bg: e.detail.sidebar_bg || "#151b28",
          sidebar_text: e.detail.sidebar_text || "#E2E8F0",
          accent_color: e.detail.accent_color || "#f2a900",
        });
      }
    };

    window.addEventListener("theme_updated", handleThemeUpdate);
    return () => window.removeEventListener("theme_updated", handleThemeUpdate);
  }, [branchId]);

  useEffect(() => {
    if (permissions) {
      setAllowedKeys(new Set(permissions));
      return;
    }
    if (fetchPermissions) {
      fetchPermissions().then((keys) => setAllowedKeys(new Set(keys)));
    }
  }, [permissions, fetchPermissions]);

  const toggleSubmenu = (levelId, key) => {
    setOpenMap((prev) => ({
      ...prev,
      [levelId]: prev[levelId] === key ? null : key,
    }));
  };

  const visibleMenu = filterMenu(MENU, allowedKeys);
  const footerNodes = visibleMenu.filter((n) => n.isFooter);
  const bodyNodes = visibleMenu.filter((n) => !n.isFooter);

  return (
    <aside
      className="w-64 border-r border-slate-800 flex flex-col z-10 shrink-0 transition-colors duration-200"
      style={{
        backgroundColor: themeStyles.sidebar_bg,
        color: themeStyles.sidebar_text,
        "--sidebar-bg": themeStyles.sidebar_bg,
        "--sidebar-text": themeStyles.sidebar_text,
        "--accent-color": themeStyles.accent_color,
      }}
    >
      {/* Brand Header */}
      <div className="bg-white px-4 py-3.5 flex items-center gap-2.5 border-b border-slate-200">
        <img src={logo} alt="Logo" className="h-10 w-10 shrink-0" />
        <div className="leading-tight">
          <div className="text-[10px] font-semibold tracking-wide text-slate-500">RDB • आर डी बी</div>
          <div className="text-2xl font-extrabold tracking-tight text-[#151b28] -mt-0.5">CRM</div>
        </div>
      </div>

      {/* Academic Year Banner */}
      <div
        className="text-[#151b28] text-center text-[11px] font-extrabold uppercase tracking-wider py-2 transition-colors duration-200"
        style={{ backgroundColor: themeStyles.accent_color }}
      >
        Academic Year — {activeSessionName || "2026-27"}
      </div>

      {/* Scrollable Nav Area */}
      <div className="flex-1 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden p-3 space-y-0.5 text-[13px]">
            <button
              onClick={() => {
                window.location.href = "/dashboard";
                if (onLaunchWindow) onLaunchWindow("dashboard", "Dashboard");
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-white bg-white/5 rounded-lg font-medium">
              <LayoutDashboard size={15} style={{ color: themeStyles.accent_color }} />
              <span>Dashboard</span>
            </button>

        {bodyNodes.map((node, i) => {
          if (node.type === "section") {
            return (
              <div key={`sec-${i}`} className="pt-3 pb-1 px-3 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                {node.label}
              </div>
            );
          }
          if (node.type === "leaf-top") {
            const Icon = node.icon;
            return (
              <button
                key={node.key}
                onClick={() => onLaunchWindow(node.key, node.label)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-300 hover:bg-white/5 hover:text-white rounded-lg transition-colors duration-200"
              >
                {Icon && <Icon size={15} className="text-slate-400" />}
                <span>{node.label}</span>
              </button>
            );
          }
          return (
            <MenuGroup
              key={node.key}
              node={node}
              depth={0}
              levelId="root"
              openMap={openMap}
              toggleSubmenu={toggleSubmenu}
              onLaunchWindow={onLaunchWindow}
            />
          );
        })}
      </div>

      {/* Fixed Footer Tray (Recycle Bin) */}
      {footerNodes.length > 0 && (
        <div className="p-3 border-t border-slate-800">
          {footerNodes.map((node) => (
            <MenuGroup
              key={node.key}
              node={node}
              depth={0}
              levelId="footer-root"
              openMap={openMap}
              toggleSubmenu={toggleSubmenu}
              onLaunchWindow={onLaunchWindow}
            />
          ))}
        </div>
      )}
    </aside>
  );
}