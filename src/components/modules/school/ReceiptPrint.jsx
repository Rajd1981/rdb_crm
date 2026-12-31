import React, { useState, useEffect } from "react";

/* ------------------------------------------------------------------ */
/*  Shared CSS – used by BOTH the on-screen preview and the print window
/* ------------------------------------------------------------------ */
export const RECEIPT_CSS = `
@media print {
  @page {
    size: A4 portrait;
    margin: 0;
  }
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}

.rcpt-page{
  --ink:#17264A; --ink-2:#2F4177; --wash:#F1F3F9; --rule:#C5CBDD; --muted:#5F6784; --ok:#1E7B4F;
  width:21cm; min-height:14.85cm; max-height:14.85cm; padding:.45cm .6cm; box-sizing:border-box; background:#fff; overflow:hidden;
  display:grid; grid-template-columns:1fr 1fr; column-gap:.6cm; align-items:start;
  font-family:"Segoe UI",Arial,Helvetica,sans-serif; color:#111;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;
  position:relative;
  page-break-inside:avoid;
  break-inside:avoid;
}
.rcpt-page *{box-sizing:border-box}

/* Dashed vertical cut line between the two copies */
.rcpt-page::before{
  content:""; position:absolute; top:.45cm; bottom:.45cm; left:50%;
  border-left:1px dashed #9AA1B8; transform:translateX(-.5px);
  pointer-events:none;
}

.rcpt-wrapper{
  display:flex; flex-direction:column; justify-content:flex-start; height:auto;
}

.rcpt{
  position:relative; border:1.3px solid var(--ink); border-radius:8px;
  overflow:hidden; font-size:9px; line-height:1.25; background:#fff;
}

/* ---------- Letterhead ---------- */
.rcpt-head{
  display:block; overflow:hidden; background:#fff; line-height:0; text-align:center;
}
.rcpt-head img{
  display:block; width:100%; height:auto; max-height:62px; object-fit:contain; object-position:center; margin:0 auto;
}
.rcpt-head h3{
  margin:0; padding:8px 6px 7px; line-height:1.2; font-family:Georgia,"Times New Roman",serif; font-size:14px;
  color:var(--ink); letter-spacing:.4px; text-align:center;
}

/* ---------- Title bar ---------- */
.rcpt-title{
  background:var(--ink); color:#fff; padding:2.5px 8px;
  display:flex; justify-content:space-between; align-items:center;
}
.rcpt-title b{font-family:Georgia,serif; font-size:11px; font-weight:700; letter-spacing:.5px}
.rcpt-title span{
  font-size:8px; border:1px solid rgba(255,255,255,.55); border-radius:20px; padding:0 6px;
}

/* ---------- Receipt no + date strip ---------- */
.rcpt-strip{
  display:flex; justify-content:space-between; align-items:flex-end;
  background:var(--wash); padding:2.5px 8px 3px; border-bottom:1px solid var(--rule);
}
.rcpt-strip small{display:block; font-size:7px; color:var(--muted); line-height:1.1}
.rcpt-strip .no{font-family:Georgia,serif; font-size:12px; font-weight:700; color:var(--ink); line-height:1.1}
.rcpt-strip .dt{font-size:9.5px; font-weight:700; color:var(--ink); text-align:right}
.rcpt-strip .dt small{text-align:right}

/* ---------- Body ---------- */
.rcpt-body{padding:4px 7px 5px; position:relative}

/* Fee months */
.rcpt-months{
  display:flex; gap:4px; align-items:baseline; padding:1.5px 5px; margin-bottom:4px;
  border-left:3px solid var(--ink-2); background:var(--wash); border-radius:0 4px 4px 0;
}
.rcpt-months small{font-size:7px; color:var(--muted); white-space:nowrap}
.rcpt-months b{font-size:8.5px; color:var(--ink)}

/* Student details – 6-column grid */
.rcpt-info{display:grid; grid-template-columns:repeat(6,1fr); gap:2.5px 6px; margin-bottom:5px}
.rcpt-f{min-width:0; grid-column:span 2}
.rcpt-f.s4{grid-column:span 4}
.rcpt-f small{display:block; font-size:6.5px; color:var(--muted); line-height:1.05}
.rcpt-f span{
  display:block; font-size:8.5px; font-weight:600; color:#111;
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
.rcpt-f.name span{font-size:10px; font-weight:700; color:var(--ink)}
.up{text-transform:uppercase}

/* ---------- Fee table ---------- */
.rcpt-table{width:100%; border-collapse:collapse; border-top:1.2px solid var(--ink); border-bottom:1.2px solid var(--ink)}
.rcpt-table th{
  text-align:left; font-size:7.5px; font-weight:700; color:var(--ink);
  padding:2px 3px; border-bottom:1px solid var(--rule); background:var(--wash);
}
.rcpt-table th.amt,.rcpt-table td.amt{text-align:right; width:30%; font-variant-numeric:tabular-nums}
.rcpt-table td{padding:1px 3px; font-size:8.5px; border-bottom:1px dotted var(--rule)}
.rcpt-table tr:last-child td{border-bottom:0}
.rcpt-table td.muted{color:var(--muted)}

/* ---------- Totals area ---------- */
.rcpt-sum{display:grid; grid-template-columns:1fr 1.15fr; gap:6px; margin-top:5px; align-items:start}

.rcpt-pay{border:1px solid var(--rule); border-radius:5px; padding:2px 5px}
.rcpt-pay small{display:block; font-size:6.5px; color:var(--muted)}
.rcpt-pay .mode{font-family:Georgia,serif; font-size:10px; font-weight:700; color:var(--ink); margin-bottom:2px}
.rcpt-pay .ln{display:flex; justify-content:space-between; font-size:8px; padding:1px 0; border-top:1px dotted var(--rule)}
.rcpt-pay .ln b{font-variant-numeric:tabular-nums}

.rcpt-tot .ln{
  display:flex; justify-content:space-between; font-size:8.5px; padding:1px 3px;
  border-bottom:1px dotted var(--rule); font-variant-numeric:tabular-nums;
}
.rcpt-tot .ln.strong{
  font-weight:700; color:var(--ink); background:var(--wash);
  border-top:1px solid var(--ink); border-bottom:1px solid var(--rule);
}
.rcpt-tot .ln.due{
  background:var(--ink); color:#fff; font-weight:700; font-size:9.5px;
  border-radius:0 0 4px 4px; border-bottom:0; padding:2px 4px;
}

/* ---------- Status Stamp ---------- */
.rcpt-stamp{
  position:absolute; left:35%; top:140px; transform:rotate(-13deg);
  border:2.5px double var(--ok); color:var(--ok); border-radius:5px;
  padding:1px 8px; font-family:Georgia,serif; font-weight:700; font-size:15px; letter-spacing:1.5px;
  opacity:.22; pointer-events:none; text-align:center; line-height:1.1;
}
.rcpt-stamp.part{color:#B45309; border-color:#B45309; font-size:12px}

/* ---------- Words + Signature ---------- */
.rcpt-bottom{display:flex; gap:6px; align-items:stretch; margin-top:5px}
.rcpt-words{
  flex:1; min-width:0; background:var(--wash); border-radius:5px; padding:3px 6px;
  font-size:8px; line-height:1.3; border:1px solid var(--rule);
}
.rcpt-words small{color:var(--muted); font-size:6.5px}
.rcpt-words .w{font-weight:700; color:var(--ink); font-size:8.5px}
.rcpt-signbox{
  width:86px; display:flex; flex-direction:column; justify-content:flex-end; text-align:center;
}
.rcpt-sign{display:block; height:22px; max-width:82px; object-fit:contain; margin:0 auto 1px}
.rcpt-signbox .line{border-top:1px solid var(--ink); padding-top:1px; font-size:7px; font-weight:700; color:var(--ink); line-height:1.1}

/* ---------- Footer ---------- */
.rcpt-foot{
  display:flex; justify-content:space-between; align-items:center;
  padding:2.5px 8px; background:var(--wash); border-top:1px solid var(--rule);
  font-size:7px; color:var(--muted);
}
.rcpt-foot .copy{
  font-weight:700; color:var(--ink); border:1px solid var(--ink); border-radius:20px; padding:0 6px;
}
.rcpt-ads{
  display:flex; justify-content:space-between; font-size:6px; color:#8E9198;
  font-style:italic; padding:3px 2px 0;
}
`;

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(dStr) {
  if (!dStr) return "";
  const d = new Date(dStr);
  return `${String(d.getDate()).padStart(2, "0")}-${MONTH_ABBR[d.getMonth()]}-${d.getFullYear()}`;
}

export function getIndianStandardTime(dateInput = null) {
  const dateObj = dateInput ? new Date(dateInput) : new Date();
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(dateObj);
}

/* ------------------------------------------------------------------ */
/*  Individual Receipt Slip Component                                 */
/* ------------------------------------------------------------------ */
function ReceiptCopy({ copyType, data, branchDetails, authUser, activeSession, apiBaseUrl, months }) {
  const st = data.student || {};
  const isDueClearance = data.months_covered === "DUE_CLEARANCE";

  const [backendBreakdown, setBackendBreakdown] = useState(data.breakdown || null);

  const monthsLabel = isDueClearance
    ? "Due Clearance"
    : (data.months_covered || "")
        .split(",")
        .map((m) => months.find((x) => x.key === m.trim().toLowerCase())?.name || m.trim().toUpperCase())
        .filter(Boolean)
        .join(", ");

  const gross = parseFloat(data.gross_amount || 0);
  const disc = parseFloat(data.discount_amount || 0);
  const paid = parseFloat(data.paid_amount || 0);
  const due = parseFloat(data.due_amount || 0);
  const grandTotal = gross - disc;

  // Background fetch for breakdown if printing an archived slip
  useEffect(() => {
    if (!isDueClearance && !backendBreakdown && (st.student_id || data.student_id)) {
      const studentId = st.student_id || data.student_id;
      const branchId = authUser?.branch_id || data.branch_id || 1;
      const sessionId = activeSession?.id || "";

      fetch(
        `${apiBaseUrl}/fee_payment.php?action=get_student_fee_details&branch_id=${branchId}&session_id=${sessionId}&student_id=${studentId}`,
        { headers: { "X-Session-Id": sessionId } }
      )
        .then((res) => res.json())
        .then((resData) => {
          if (resData.status === "success" && resData.breakdown) {
            setBackendBreakdown(resData.breakdown);
          }
        })
        .catch(() => {});
    }
  }, [st.student_id, data.student_id, isDueClearance]);

  // Aggregate heads across covered months (deduplicate identical names and sum their amounts)
  let feeItems = [];

  if (isDueClearance) {
    feeItems.push({ name: "Due Clearance", amount: gross });
  } else {
    const accumulated = {};
    const targetMonths = (data.months_covered || "")
      .split(",")
      .map((m) => m.trim().toLowerCase())
      .filter(Boolean);

    if (data.head_totals && Object.keys(data.head_totals).length > 0) {
      Object.entries(data.head_totals).forEach(([hName, amt]) => {
        accumulated[hName] = (accumulated[hName] || 0) + parseFloat(amt || 0);
      });
    } else if (backendBreakdown) {
      targetMonths.forEach((mKey) => {
        const mData = backendBreakdown[mKey];
        if (mData && Array.isArray(mData.heads)) {
          mData.heads.forEach((h) => {
            const hName = (h.head || "Monthly Fee").trim();
            accumulated[hName] = (accumulated[hName] || 0) + parseFloat(h.amount || 0);
          });
        }
      });
    }

    Object.entries(accumulated).forEach(([name, amt]) => {
      if (amt > 0) feeItems.push({ name, amount: amt });
    });

    if (feeItems.length === 0) {
      feeItems.push({
        name: `Fee for ${monthsLabel || "Academic Months"}`,
        amount: Math.max(0, gross)
      });
    }
  }

  // -------------------------------------------------------------
  // Exact Mathematical Derivation:
  // 1. feeTotalSum = Sum of fee name rows only
  // 2. previousDueAmount = (grandTotal - feeTotalSum)
  // -------------------------------------------------------------
  const feeTotalSum = isDueClearance
    ? gross
    : feeItems.reduce((acc, curr) => acc + curr.amount, 0);

  const previousDueAmount = isDueClearance
    ? 0
    : Math.max(0, parseFloat((grandTotal - feeTotalSum).toFixed(2)));

  const isCash = data.payment_mode === "Cash";
  const schoolName = authUser?.branch_name || "RDB ACADEMY";
  const isFullyPaid = due <= 0.005;

  const formattedWords = (data.amount_in_words || "")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());

  return (
    <div className="rcpt">
      {/* Letterhead */}
      <div className="rcpt-head">
        {branchDetails?.school_header ? (
          <img src={`${apiBaseUrl}/${branchDetails.school_header}`} alt="School header" />
        ) : (
          <h3>{schoolName}</h3>
        )}
      </div>

      {/* Title */}
      <div className="rcpt-title">
        <b>Fee Receipt</b>
        <span>Session {activeSession?.session_name || ""}</span>
      </div>

      {/* Receipt No + Date Strip */}
      <div className="rcpt-strip">
        <div>
          <small>Receipt no.</small>
          <div className="no">{data.receipt_no}</div>
        </div>
        <div className="dt">
          <small>Date</small>
          {formatDate(data.payment_date)}
        </div>
      </div>

      <div className="rcpt-body">
        {/* Status Stamp */}
        <div className={`rcpt-stamp ${isFullyPaid ? "" : "part"}`}>
          {isFullyPaid ? "PAID" : " Due Balance ₹" + due.toFixed(2)}
        </div>

        {/* Fee Months */}
        <div className="rcpt-months">
          <small>Fee months</small>
          <b>{monthsLabel}</b>
        </div>

        {/* Student Details Grid */}
        <div className="rcpt-info">
          <div className="rcpt-f name s4"><small>Student's name</small><span className="up">{st.name}</span></div>
          <div className="rcpt-f"><small>Reg no.</small><span>{st.reg_no || st.student_id}</span></div>

          <div className="rcpt-f s4"><small>Father's name</small><span className="up">{st.father_name || "—"}</span></div>
          <div className="rcpt-f"><small>Sr no.</small><span>{st.sr_no_manual || st.student_id}</span></div>

          <div className="rcpt-f"><small>Class</small><span>{st.class_name}</span></div>
          <div className="rcpt-f"><small>Contact no.</small><span>{st.contact || "—"}</span></div>
          <div className="rcpt-f"><small>House</small><span>{st.house_name || "General"}</span></div>

          <div className="rcpt-f"><small>Transport</small><span>{st.transport_type || "By Self"}</span></div>
          <div className="rcpt-f s4"><small>Address</small><span className="up">{st.address || "CAMPUS"}</span></div>
        </div>

        {/* Itemized Fee Heads Table */}
        <table className="rcpt-table">
          <thead>
            <tr>
              <th>Fee name</th>
              <th className="amt">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {feeItems.map((item, idx) => (
              <tr key={`${item.name}-${idx}`}>
                <td>{item.name}</td>
                <td className="amt">{Number(item.amount).toFixed(2)}</td>
              </tr>
            ))}
            {!isDueClearance && (
              <tr>
                <td className="muted">Other fee</td>
                <td className="amt muted">0.00</td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Payment & Totals Breakdown */}
        <div className="rcpt-sum">
          <div className="rcpt-pay">
            <small>Paid by</small>
            <div className="mode">{data.payment_mode}</div>
            <div className="ln"><span>Cash</span><b>{isCash ? paid.toFixed(2) : "0.00"}</b></div>
            <div className="ln"><span>Bank</span><b>{!isCash ? paid.toFixed(2) : "0.00"}</b></div>
          </div>

          <div className="rcpt-tot">
            {/* Fee total = addition of fee name rows only */}
            <div className="ln">
              <span>Fee total</span>
              <span>{feeTotalSum.toFixed(2)}</span>
            </div>

            {/* Previous dues row: hidden on Due Clearance, shown with '+' on fee months */}
            {!isDueClearance && (
              <div className="ln">
                <span>Previous dues</span>
                <span>+ {previousDueAmount.toFixed(2)}</span>
              </div>
            )}

            <div className="ln">
              <span>Discount</span>
              <span>− {disc.toFixed(2)}</span>
            </div>

            <div className="ln strong">
              <span>Grand total</span>
              <span>{grandTotal.toFixed(2)}</span>
            </div>

            <div className="ln">
              <span>Total paid</span>
              <span>{paid.toFixed(2)}</span>
            </div>

            <div className="ln due">
              <span>Balance due</span>
              <span>{due.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Amount in Words + Signature */}
        <div className="rcpt-bottom">
          <div className="rcpt-words">
            <small>Amount in words</small>
            <div className="w">{formattedWords}</div>
            {data.transaction_ref ? (
              <div><small>Narration&nbsp;</small>{data.transaction_ref}</div>
            ) : null}
            <div><small>Received by&nbsp;</small><b>{data.created_by || "RDB"}</b></div>
          </div>
          <div className="rcpt-signbox">
            {branchDetails?.principal_sign && (
              <img className="rcpt-sign" src={`${apiBaseUrl}/${branchDetails.principal_sign}`} alt="Principal signature" />
            )}
            <div className="line">{schoolName}</div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="rcpt-foot">
        <span className="copy">{copyType}</span>
        <span>Thank you for your Coopration</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Half-A4 Sheet: Student Copy (left) + Office Copy (right)          */
/* ------------------------------------------------------------------ */
export function ReceiptSheet(props) {
  const printedAt = `${formatDate(props.data?.payment_date)} ${props.data?.current_time || getIndianStandardTime()}`;
  return (
    <>
      <style>{RECEIPT_CSS}</style>
      <div id="printable-a4-receipt" className="rcpt-page">
        <div className="rcpt-wrapper">
          <ReceiptCopy copyType="Student Copy" {...props} />
          <div className="rcpt-ads">
            <span>Powered by RDB Tech Team</span>
            <span>Printed {printedAt}</span>
          </div>
        </div>
        <div className="rcpt-wrapper">
          <ReceiptCopy copyType="Office Copy" {...props} />
          <div className="rcpt-ads">
            <span>Powered by RDB Tech Team</span>
            <span>Printed {printedAt}</span>
          </div>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Print Trigger Function                                            */
/* ------------------------------------------------------------------ */
export function printReceipt(title = "Fee Receipt") {
  const el = document.getElementById("printable-a4-receipt");
  if (!el) return;

  const w = window.open("", "_blank", "width=1000,height=800");
  if (!w) {
    alert("Please allow pop-ups to print the receipt.");
    return;
  }

  w.document.write(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <title>${title}</title>
    <style>
      ${RECEIPT_CSS}
    </style>
  </head>
  <body>
    ${el.outerHTML}
  </body>
</html>`);
  w.document.close();

  const pending = Array.from(w.document.images)
    .filter((img) => !img.complete)
    .map((img) => new Promise((r) => { img.onload = img.onerror = r; }));

  Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 2500))]).then(() => {
    w.focus();
    w.print();
    w.close();
  });
}