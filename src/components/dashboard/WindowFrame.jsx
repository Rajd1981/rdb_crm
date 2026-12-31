import React, { useState, useEffect, useRef } from "react";
import { RotateCw } from "lucide-react";
import HeaderSetting from "../modules/website/HeaderSetting";
import UserManual from "../modules/support/UserManual";
import SchoolInfo from "../modules/school/SchoolInfo";
import MultiHeader from "../modules/school/MultiHeader";
import ClassInfo from "../modules/school/ClassInfo";
import SectionInfo from "../modules/school/SectionInfo";
import HouseInfo from "../modules/school/HouseInfo";
import LocalityInfo from "../modules/school/LocalityInfo";
import StreamInfo from "../modules/school/StreamInfo";
import CategoryInfo from "../modules/school/CategoryInfo";
import CasteInfo from "../modules/school/CasteInfo";
import HostelInfo from "../modules/school/HostelInfo";
import FeeCategory from "../modules/school/FeeCategory";
import FeeHead from "../modules/school/FeeHead";
import FeePlan from "../modules/school/FeePlan";
import UserTypes from "../modules/school/UserTypes";
import ManageUsers from "../modules/school/ManageUsers";
import QrAttendanceSetting from "../modules/school/QrAttendanceSetting";
import ProfileDetails from "../modules/school/ProfileDetails";
import SettingsPage from "../modules/school/SettingsPage";
import StudentEnquiry from "../modules/school/StudentEnquiry";
import RecycleStudentEnquiry from "../modules/school/RecycleStudentEnquiry";
import AreaEntry from "../modules/school/AreaEntry";
import StudentAdmission from "../modules/school/StudentAdmission";
import ImportStudent from "../modules/school/ImportStudent";
import RollNoSetting from "../modules/school/RollNoSetting";
import UpdateSrNo from "../modules/school/UpdateSrNo";
import StudentIdCard from "../modules/school/StudentIdCard";
import DocumentWallet from "../modules/school/DocumentWallet";
import FeePayment from "../modules/school/FeePayment";
import FeeModify from "../modules/school/FeeModify";
import ScholarRegister from "../modules/school/ScholarRegister";
import EditStudent from "../modules/school/EditStudent";
import MaintainScholarRegister from "../modules/school/MaintainScholarRegister";
import StudentPromotion from "../modules/school/StudentPromotion";
import StudentRenewal from "../modules/school/StudentRenewal";
import RenewalSetting from "../modules/school/RenewalSetting";
import StudentFeePromotion from "../modules/school/StudentFeePromotion";
import TransferCertificate from "../modules/school/TransferCertificate";
import TransferCertificateSetting from "../modules/school/TcSettings";
import CharacterCertificate from "../modules/school/CharacterCertificate";
import DobCertificate from "../modules/school/DobCertificate";
import FeeCertificate from "../modules/school/FeeCertificate";
import StudentRustication from "../modules/school/StudentRustication";
import FeeDueList from "../modules/school/FeeDueList";
import PaidDueList from "../modules/school/PaidDueList";
import StudentFeeReport from "../modules/school/StudentFeeReport";
import VehicleEntry from "../modules/school/VehicleEntry";
import AllowVehicle from "../modules/school/AllowVehicle";
import ExpenseEntry from "../modules/school/ExpenseEntry";
import ExpenseType from "../modules/school/ExpenseType";
import StudentAttendance from "../modules/school/StudentAttendance";
import SubjectEntry from "../modules/exam/SubjectEntry";
import ExamEntry from "../modules/exam/ExamEntryPage";
import PrintAdmitCardPage from "../modules/exam/PrintAdmitCardPage";
import ExamMarkEntry from "../modules/exam/ExamMarkEntry";
import ExamRankSetting from "../modules/exam/ExamRankSetting";
import PrintExamResultPage from "../modules/exam/PrintExamResultPage";
import ExamSeatingPlanPage from "../modules/exam/ExamSeatingPlanPage"
import PrintSeatingPlanPage from "../modules/exam/PrintSeatingPlanPage";
import InventoryCompanyInfo from "../modules/inventory/InventoryCompanyInfo";
import InventoryCategory from "../modules/inventory/InventoryCategories";
import InventoryItemEntry from "../modules/inventory/InventoryItemEntry";
import InventoryPackageBuilder from "../modules/inventory/InventoryPackageBuilder";
import InventorySellEntry from "../modules/inventory/InventorySellEntry";
import InventoryReceiptsList from "../modules/inventory/InventoryReceiptsList";
import InventoryCurrentStock from "../modules/inventory/InventoryCurrentStock";
import InventoryOutOfStock from "../modules/inventory/InventoryOutOfStock";
import InventoryReorderStock from "../modules/inventory/InventoryReorderStock";
import DailyFeeReport from "../modules/report/DailyFeeReport";
import ExpenseReport from "../modules/report/ExpenseReport";
import EnquiryFeeReport from "../modules/report/EnquiryFeeReport";
import RenewalFeeReport from "../modules/report/RenewalFeeReport";
import InventoryLedgerReport from "../modules/report/InventoryLedgerReport";
import DayBookReport from "../modules/report/DayBookReport";
import CashLedgerReport from "../modules/report/CashLedgerReport";
import BankLedgerReport from "../modules/report/BankLedgerReport";
import OnlineLedgerReport from "../modules/report/OnlineLedgerReport";
import DepartmentInfo from "../modules/employees/DepartmentInfo";
import EmployeeInfo from "../modules/employees/EmployeeInfo";
import AssignClassTeacher from "../modules/employees/AssignClassTeacher";
import EmployeeAttendance from "../modules/employees/EmployeeAttendance";
import TeacherIdCard from "../modules/employees/TeacherIdCard";
import AssignSubjectTeacher from "../modules/employees/AssignSubjectTeacher";
import ClassPeriodSettings from "../modules/employees/ClassPeriodSettings";
import RdbstApplication from "../modules/rdbst/RdbstApplication";
import RdbstAssignInvisilator from "../modules/rdbst/RdbstAssignInvisilator";
import Scholarship from "../modules/rdbst/Scholarship";
import RdbstMessages from "../modules/rdbst/RdbstMessages";
import RdbstOmrPrint from "../modules/rdbst/RdbstOmrPrint";
import RdbstPaperGenerator from "../modules/rdbst/RdbstPaperGenerator";
import RdbstPaperUpload from "../modules/rdbst/RdbstPaperUpload";
import RdbstSeatingSetting from "../modules/rdbst/RdbstSeatingSetting";
import RdbstSeatingPrint from "../modules/rdbst/RdbstSeatingPrint";
import RdbstSettings from "../modules/rdbst/RdbstSettings";
import RollNoGenerator from "../modules/rdbst/RollNoGenerator";


export default function WindowFrame({
  win,
  activeSession,
  onMinimize,
  onMaximize,
  onClose,
  onFocus,
  launchWindow,
  onLaunchWindow,
}) {
  // Consolidated launcher reference
  const handleLaunch = launchWindow || onLaunchWindow;

  // Stagger default position slightly based on win.zIndex to prevent windows stacking directly on top of each other
  const [position, setPosition] = useState(() => ({
    x: Math.min(80 + ((win.zIndex || 20) % 10) * 16, Math.max(20, window.innerWidth - 900)),
    y: Math.min(50 + ((win.zIndex || 20) % 10) * 16, Math.max(20, window.innerHeight - 660)),
  }));

  const [animState, setAnimState] = useState("opening"); // 'opening' | 'open' | 'closing' | 'minimizing'
  const [contentKey, setContentKey] = useState(0);
  const [isReloading, setIsReloading] = useState(false);

  const isDragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  // 1. Initial macOS Pop-In Animation
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      setAnimState("open");
    });
    return () => cancelAnimationFrame(frameId);
  }, []);

  // 2. macOS Window Close
  const handleMacClose = () => {
    setAnimState("closing");
    setTimeout(() => {
      onClose(win.id);
    }, 200);
  };

  // 3. macOS Window Minimize
  const handleMacMinimize = () => {
    setAnimState("minimizing");
    setTimeout(() => {
      onMinimize(win.id);
      setAnimState("open");
    }, 220);
  };

  // 4. Force Reload Handler
  const handleReload = (e) => {
    e.stopPropagation();
    setIsReloading(true);
    setContentKey((prev) => prev + 1);
    setTimeout(() => setIsReloading(false), 500);
  };

  // 5. Titlebar Dragging
  const handleMouseDown = (e) => {
    if (win.isMaximized) return;
    if (e.target.closest(".mac-titlebar-btn")) return;

    isDragging.current = true;
    dragOffset.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };

    if (onFocus) onFocus(win.id);
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDragging.current) return;

      let newX = e.clientX - dragOffset.current.x;
      let newY = e.clientY - dragOffset.current.y;

      // Keep titlebar reachable on screen
      newX = Math.max(10, Math.min(newX, window.innerWidth - 180));
      newY = Math.max(10, Math.min(newY, window.innerHeight - 80));

      setPosition({ x: newX, y: newY });
    };

    const handleMouseUp = () => {
      isDragging.current = false;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const renderWindowContent = () => {
    switch (win.id) {
      case "header_setting":
        return <HeaderSetting key={contentKey} activeSession={activeSession} />;
      case "user_manual":
        return <UserManual key={contentKey} />;
      case "school_info":
        return <SchoolInfo key={contentKey} activeSession={activeSession} />;
      case "multi_header":
        return <MultiHeader key={contentKey} activeSession={activeSession} />;
      case "class_info":
        return <ClassInfo key={contentKey} activeSession={activeSession} />;
      case "section_info":
        return <SectionInfo key={contentKey} activeSession={activeSession} />;
      case "house_info":
        return <HouseInfo key={contentKey} activeSession={activeSession} />;
      case "locality_info":
        return <LocalityInfo key={contentKey} activeSession={activeSession} />;
      case "stream_info":
        return <StreamInfo key={contentKey} activeSession={activeSession} />;
      case "category_info":
        return <CategoryInfo key={contentKey} activeSession={activeSession} />;
      case "caste_info":
        return <CasteInfo key={contentKey} activeSession={activeSession} />;
      case "hostel_info":
        return <HostelInfo key={contentKey} activeSession={activeSession} />;
      case "fee_category":
        return <FeeCategory key={contentKey} activeSession={activeSession} />;
      case "fee_head":
        return <FeeHead key={contentKey} activeSession={activeSession} />;
      case "fee_plan":
        return <FeePlan key={contentKey} activeSession={activeSession} />;
      case "user_types":
        return <UserTypes key={contentKey} activeSession={activeSession} />;
      case "manage_users":
        return <ManageUsers key={contentKey} activeSession={activeSession} />;
      case "qr_attendance":
        return <QrAttendanceSetting key={contentKey} activeSession={activeSession} />;
      case "profile_details":
        return <ProfileDetails key={contentKey} />;
      case "settings":
        return <SettingsPage key={contentKey} activeSession={activeSession} />;
      case "student_enquiry":
        return (
          <StudentEnquiry
            key={contentKey}
            activeSession={activeSession}
            onLaunchWindow={(id, title) => {
              if (typeof handleLaunch === "function") {
                handleLaunch(id, title);
              } else if (typeof onFocus === "function") {
                onFocus(id);
              }
            }}
          />
        );

      case "recycle_student_enquiry":
        return <RecycleStudentEnquiry key={contentKey} activeSession={activeSession} />;
      case "area_entry":
        return <AreaEntry key={contentKey} activeSession={activeSession} />;
      case "student_admission":
        return <StudentAdmission key={contentKey} activeSession={activeSession} />;
      case "import_student":
        return <ImportStudent key={contentKey} activeSession={activeSession} />;
      case "roll_no_setting":
        return <RollNoSetting key={contentKey} activeSession={activeSession} />;
      case "update_sr_no":
        return <UpdateSrNo key={contentKey} activeSession={activeSession} />;
      case "student_id_card":
        return <StudentIdCard key={contentKey} activeSession={activeSession} />;
      case "document_wallet":
        return <DocumentWallet key={contentKey} activeSession={activeSession} />;
      case "fee_entry":
        return <FeePayment key={contentKey} activeSession={activeSession} />;
      case "fee_modify":
        return <FeeModify key={contentKey} activeSession={activeSession} />;
      case "scholars_register":
        return <ScholarRegister key={contentKey} activeSession={activeSession} />;
      case "scholar_register_maintain":
        return <MaintainScholarRegister key={contentKey} activeSession={activeSession} />;
      case "edit_student":
        return <EditStudent key={contentKey} activeSession={activeSession} />;
      case "student_promotion":
        return <StudentPromotion key={contentKey} activeSession={activeSession} />;
      case "student_renewal":
        return <StudentRenewal key={contentKey} activeSession={activeSession} />;
      case "renewal_setting":
        return <RenewalSetting key={contentKey} activeSession={activeSession} />;
      case "student_fee_promotion":
        return <StudentFeePromotion key={contentKey} activeSession={activeSession} />;
      case "transfer_certificate":
        return <TransferCertificate key={contentKey} activeSession={activeSession} />;
      case "transfer_certificate_setting":
        return <TransferCertificateSetting key={contentKey} activeSession={activeSession} />;
      case "character_certificate":
        return <CharacterCertificate key={contentKey} activeSession={activeSession} />;
      case "dob_certificate":
        return <DobCertificate key={contentKey} activeSession={activeSession} />;
      case "fee_certificate":
        return <FeeCertificate key={contentKey} activeSession={activeSession} />;
      case "rusticate_student":
        return <StudentRustication key={contentKey} activeSession={activeSession} />;
      case "due_list":
        return <FeeDueList key={contentKey} activeSession={activeSession} />;
      case "paid_due_list":
        return <PaidDueList key={contentKey} activeSession={activeSession} />;
      case "student_fee_report":
        return <StudentFeeReport key={contentKey} activeSession={activeSession} />;
      case "vehicale_entry":
        return <VehicleEntry key={contentKey} activeSession={activeSession} />;
      case "allow_vehicale":
        return <AllowVehicle key={contentKey} activeSession={activeSession} />;
      case "expense_entry":
        return <ExpenseEntry key={contentKey} activeSession={activeSession} />;
      case "expense_type":
        return <ExpenseType key={contentKey} activeSession={activeSession} />;
      case "attendance_entry":
        return <StudentAttendance key={contentKey} activeSession={activeSession} />;
      case "subject_entry":
        return <SubjectEntry key={contentKey} activeSession={activeSession} />;
      case "exam_entry":
        return <ExamEntry key={contentKey} activeSession={activeSession} />;
      case "admit_card":
        return <PrintAdmitCardPage key={contentKey} activeSession={activeSession} />;
      case "mark_entry":
        return <ExamMarkEntry key={contentKey} activeSession={activeSession} />;
      case "rank_setting":
        return <ExamRankSetting key={contentKey} activeSession={activeSession} />;
      case "print_exam_result":
        return <PrintExamResultPage key={contentKey} activeSession={activeSession} />;
      case "seating_plan_setting":
        return <ExamSeatingPlanPage key={contentKey} activeSession={activeSession} />;
      case "print_seating_plan":
        return <PrintSeatingPlanPage key={contentKey} activeSession={activeSession} />;
      case "company_info":
        return <InventoryCompanyInfo key={contentKey} activeSession={activeSession} />;
      case "item_category":
        return <InventoryCategory key={contentKey} activeSession={activeSession} />;
      case "item_entry":
        return <InventoryItemEntry key={contentKey} activeSession={activeSession} />;
      case "package_entry": 
        return <InventoryPackageBuilder key={contentKey} activeSession={activeSession} />;
      case "inventory_sale":
        return <InventorySellEntry key={contentKey} activeSession={activeSession} />;
      case "payment_receipt":
        return <InventoryReceiptsList key={contentKey} activeSession={activeSession} />;
      case "current_stocks":
        return <InventoryCurrentStock key={contentKey} activeSession={activeSession} />;
      case "out_of_stocks":
        return <InventoryOutOfStock key={contentKey} activeSession={activeSession} />;
      case "reorder_stocks":
        return <InventoryReorderStock key={contentKey} activeSession={activeSession} />;
      case "student_report":
        return <DailyFeeReport key={contentKey} activeSession={activeSession} />;
      case "expense_report":
        return <ExpenseReport key={contentKey} activeSession={activeSession} />;
      case "enquiry_report":
        return <EnquiryFeeReport key={contentKey} activeSession={activeSession} />;
      case "renewal_fee_report":
        return <RenewalFeeReport key={contentKey} activeSession={activeSession} />;
      case "inventory_ledger_report":
        return <InventoryLedgerReport key={contentKey} activeSession={activeSession} />;
      case "daybook_report":
        return <DayBookReport key={contentKey} activeSession={activeSession} />;
      case "cash_ledger":
        return <CashLedgerReport key={contentKey} activeSession={activeSession} />;
      case "bank_ledger":
        return <BankLedgerReport key={contentKey} activeSession={activeSession} />;
      case "online_ledger":
        return <OnlineLedgerReport key={contentKey} activeSession={activeSession} />;
      case "department_info":
        return <DepartmentInfo key={contentKey} activeSession={activeSession} />;
      case "employee_info":
        return <EmployeeInfo key={contentKey} activeSession={activeSession} />;
      case "assign_class_teacher":
        return <AssignClassTeacher key={contentKey} activeSession={activeSession} />;
      case "employee_attendance":
        return <EmployeeAttendance key={contentKey} activeSession={activeSession} />;
      case "employee_id_card":
        return <TeacherIdCard key={contentKey} activeSession={activeSession} />;
      case "assign_subject_teacher":
        return <AssignSubjectTeacher key={contentKey} activeSession={activeSession} />;
      case "class_period_settings":
        return <ClassPeriodSettings key={contentKey} activeSession={activeSession} />;
      case "rdbst_application":
        return <RdbstApplication key={contentKey} activeSession={activeSession} />;
      case "scholarship":
        return <Scholarship key={contentKey} activeSession={activeSession} />;
      case "rdbst_messages":
        return <RdbstMessages key={contentKey} activeSession={activeSession} />;
      case "rdbst_settings":
        return <RdbstSettings key={contentKey} activeSession={activeSession} />;
      case "rdbst_assign_invisilator":
        return <RdbstAssignInvisilator key={contentKey} activeSession={activeSession} />;
      case "rdbst_omr_print":
        return <RdbstOmrPrint key={contentKey} activeSession={activeSession} />;
      case "rdbst_paper_generator":
        return <RdbstPaperGenerator key={contentKey} activeSession={activeSession} />;
      case "rdbst_paper_upload":
        return <RdbstPaperUpload key={contentKey} activeSession={activeSession} />;
      case "rdbst_seating_setting":
        return <RdbstSeatingSetting key={contentKey} activeSession={activeSession} />;
      case "rdbst_seating_print":
        return <RdbstSeatingPrint key={contentKey} activeSession={activeSession} />;
      case "roll_no_generator":
        return <RollNoGenerator key={contentKey} activeSession={activeSession} />;

      default:
        return (
          <div key={contentKey} className="space-y-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 text-xs text-slate-700">
              Active Database Target:{" "}
              <span className="font-mono font-semibold text-[#b8860b]">
                {activeSession?.session_name || "Synchronizing"}
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Workflow interface for <strong>{win.title}</strong> will render here.
            </p>
          </div>
        );
    }
  };

  const getTransformStyles = () => {
    if (animState === "opening") return "scale(0.92) translateY(18px)";
    if (animState === "closing") return "scale(0.88) translateY(24px)";
    if (animState === "minimizing") return "scale(0.2) translateY(500px)";
    return "scale(1) translateY(0)";
  };

  const getOpacity = () => {
    if (animState === "opening" || animState === "closing" || animState === "minimizing") return 0;
    return 1;
  };

  // Spacious sizing for full-table/multi-card modules
  const isLargeModule = [
    "student_enquiry",
    "student_admission",
    "import_student",
    "roll_no_setting",
    "update_sr_no",
    "student_id_card",
    "fee_plan",
    "manage_users",
    "recycle_student_enquiry",
    "document_wallet",
    "fee_entry",
    "fee_modify",
    "scholar_register_maintain",
    "student_promotion",
    "student_renewal",
    "renewal_setting",
    "student_fee_promotion",
    "transfer_certificate",
    "transfer_certificate_setting",
    "character_certificate",
    "dob_certificate",
    "fee_certificate",
    "rusticate_student",
    "due_list",
    "paid_due_list",
    "student_fee_report",
    "vehicale_entry",
    "allow_vehicale",
    "expense_entry",
    "expense_type",
    "rank_setting",
    "mark_entry",
    "print_exam_result",
    "print_seating_plan",
    "online_ledger",
    "rdbst_application",
    "scholarship",
    "rdbst_messages",
    "rdbst_settings",
    "rdbst_assign_invisilator",
    "rdbst_omr_print",
    "rdbst_paper_generator",
    "rdbst_paper_upload",
    "rdbst_seating_setting",
    "rdbst_seating_print",
    "roll_no_generator"

    
  ].includes(win.id);

  const defaultWidth = isLargeModule ? "min(980px, 95vw)" : "min(720px, 92vw)";
  const defaultHeight = isLargeModule ? "min(660px, 88vh)" : "min(540px, 80vh)";

  return (
    <div
      onMouseDown={() => onFocus && onFocus(win.id)}
      style={{
        zIndex: win.zIndex || 20,
        left: win.isMaximized ? 0 : `${position.x}px`,
        top: win.isMaximized ? 0 : `${position.y}px`,
        width: win.isMaximized ? "100%" : defaultWidth,
        height: win.isMaximized ? "calc(100% - 3.5rem)" : defaultHeight,
        transform: win.isMaximized ? "none" : getTransformStyles(),
        opacity: getOpacity(),
        transformOrigin: "50% 90%",
        transition: isDragging.current
          ? "none"
          : "transform 240ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease-out, width 220ms cubic-bezier(0.16, 1, 0.3, 1), height 220ms cubic-bezier(0.16, 1, 0.3, 1)",
      }}
      className={`absolute flex flex-col overflow-hidden border border-black/10 bg-white/95 backdrop-blur-2xl shadow-[0_25px_70px_rgba(0,0,0,0.3),0_0_0_1px_rgba(255,255,255,0.7)_inset] ${
        win.isMaximized ? "rounded-none" : "rounded-2xl"
      }`}
    >
      {/* macOS Glass Titlebar */}
      <div
        onMouseDown={handleMouseDown}
        onDoubleClick={() => onMaximize(win.id)}
        className={`group relative flex h-10 shrink-0 items-center justify-between border-b border-black/[0.08] bg-gradient-to-b from-[#fbfbfb]/90 to-[#ebebeb]/90 px-3.5 select-none ${
          win.isMaximized ? "cursor-default" : "cursor-move"
        }`}
      >
        {/* Left: macOS Traffic Lights */}
        <div className="mac-titlebar-btn flex items-center gap-2 z-10">
          {/* Close */}
          <button
            type="button"
            onClick={handleMacClose}
            className="group/btn relative flex h-3 w-3 items-center justify-center rounded-full bg-[#FF5F56] border border-[#E0443E] shadow-sm transition-transform active:scale-90 cursor-pointer"
            title="Close"
          >
            <svg
              className="h-1.5 w-1.5 opacity-0 group-hover:opacity-100 text-[#4A0002] transition-opacity duration-150"
              viewBox="0 0 6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            >
              <line x1="1" y1="1" x2="5" y2="5" />
              <line x1="5" y1="1" x2="1" y2="5" />
            </svg>
          </button>

          {/* Minimize */}
          <button
            type="button"
            onClick={handleMacMinimize}
            className="group/btn relative flex h-3 w-3 items-center justify-center rounded-full bg-[#FFBD2E] border border-[#DEA123] shadow-sm transition-transform active:scale-90 cursor-pointer"
            title="Minimize"
          >
            <svg
              className="h-1.5 w-1.5 opacity-0 group-hover:opacity-100 text-[#5A3800] transition-opacity duration-150"
              viewBox="0 0 6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            >
              <line x1="1" y1="3" x2="5" y2="3" />
            </svg>
          </button>

          {/* Zoom / Maximize */}
          <button
            type="button"
            onClick={() => onMaximize(win.id)}
            className="group/btn relative flex h-3 w-3 items-center justify-center rounded-full bg-[#27C93F] border border-[#1AAB29] shadow-sm transition-transform active:scale-90 cursor-pointer"
            title="Zoom"
          >
            <svg
              className="h-1.5 w-1.5 opacity-0 group-hover:opacity-100 text-[#004D08] transition-opacity duration-150"
              viewBox="0 0 6 6"
              fill="currentColor"
            >
              <polygon points="1,1 4,1 1,4" />
              <polygon points="5,5 2,5 5,2" />
            </svg>
          </button>
        </div>

        {/* Center: Window Title */}
        <div className="absolute inset-x-0 text-center pointer-events-none">
          <span className="text-[12.5px] font-medium tracking-tight text-slate-700">
            {win.title}
          </span>
        </div>

        {/* Right: macOS Toolbar Actions */}
        <div className="mac-titlebar-btn flex items-center gap-1 z-10">
          <button
            type="button"
            onClick={handleReload}
            title="Reload window content"
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-black/5 hover:text-slate-800 transition-colors active:scale-95 cursor-pointer"
          >
            <RotateCw
              size={13}
              className={`transition-transform duration-500 ${
                isReloading ? "rotate-[360deg] text-[#0B2340]" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Window Body Area */}
      <div className="flex-1 overflow-y-auto p-5 text-[13px] text-slate-600 bg-white/80">
        {renderWindowContent()}
      </div>
    </div>
  );
}