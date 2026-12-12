import { useEffect } from "react";
import { Clock, Package, Receipt, ShieldCheck, User, X } from "lucide-react";
import { MEASUREMENT_METHODS, formatWasteQty, getWasteReasonMeta } from "../../utils/wasteMeasurement.js";
import "../../assets/css/admin/WasteEntryDetails.css";

// Spoilage kept on a voided or reverted order saves its story in the note, for example
// "Spoilage on reverted last item #AM-1: Reverted (Mango Shake ×1): spilled (Authorized by dex (admin) [admin])".
// Pull out the parts people want to read. Anything that does not match is left out, and the full note is always shown.
export function parseSpoilageNote(note) {
  const text = String(note || "").trim();
  const result = { orderItem: "", reason: "", authorizedBy: "" };
  if (!text) return result;

  let body = text;
  const auth = body.match(/\s*\(Authorized by (.+?) \[([a-z_]+)\]\)\s*$/i);
  if (auth) {
    result.authorizedBy = auth[1].trim();
    body = body.slice(0, auth.index).trim();
  }

  const lastItem = body.match(/Reverted \((.+? ×\d+)\):\s*([\s\S]*)$/);
  const partItem = body.match(/^Spoilage on reverted (\d+× .+?) \(#[^)]+\):\s*([\s\S]*)$/);
  const voided = body.match(/^Spoilage on voided order #[^:]+:\s*([\s\S]*)$/);
  if (lastItem) {
    result.orderItem = lastItem[1].trim();
    result.reason = lastItem[2].trim();
  } else if (partItem) {
    result.orderItem = partItem[1].trim();
    result.reason = partItem[2].trim();
  } else if (voided) {
    result.orderItem = "Whole order";
    result.reason = voided[1].trim();
  } else {
    result.reason = body;
  }
  return result;
}

export function shortSpoilageNote(entry) {
  if (!entry?.note) return "";
  if (!entry.orderId) return entry.note;
  return parseSpoilageNote(entry.note).reason || entry.note;
}

function Row({ icon: Icon, label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="wed-row">
      <dt>{Icon && <Icon size={14} aria-hidden="true" />}{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default function WasteEntryDetails({ entry, onClose, formatDateTime }) {
  useEffect(() => {
    if (!entry) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entry, onClose]);

  if (!entry) return null;

  const fromOrder = Boolean(entry.orderId);
  const parsed = fromOrder ? parseSpoilageNote(entry.note) : { orderItem: "", reason: "", authorizedBy: "" };
  const reasonMeta = getWasteReasonMeta(entry.wasteReason);
  const method = MEASUREMENT_METHODS.find((m) => m.value === entry.measurementMethod);
  const hasCost = entry.wasteValue !== undefined;
  const hasStockChange = !fromOrder && entry.beforeQuantity != null && entry.afterQuantity != null;

  return (
    <div className="wed-backdrop" onClick={onClose}>
      <div
        className="wed-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wed-title"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="wed-tape" aria-hidden="true" />
        <button type="button" className="wed-close" onClick={onClose} aria-label="Close details">
          <X size={18} aria-hidden="true" />
        </button>

        <div className="wed-head">
          <span className="wed-bubble" aria-hidden="true">{fromOrder ? "🧾" : "🥀"}</span>
          <div>
            <p className="wed-kicker">{fromOrder ? "Spoilage from an order" : `Waste · ${reasonMeta.label}`}</p>
            <h2 id="wed-title">{entry.itemName || "Unknown ingredient"}</h2>
            {entry.isReversed && <span className="wed-undone">Undone</span>}
          </div>
        </div>

        <div className="wed-stats">
          {hasCost && (
            <div className="wed-stat wed-stat-cost">
              <small>cost</small>
              <strong>₱{Number(entry.wasteValue || 0).toFixed(2)}</strong>
            </div>
          )}
          <div className="wed-stat">
            <small>amount</small>
            <strong>{fromOrder ? "Used in the order" : formatWasteQty(entry.deductedQuantity, entry.unit)}</strong>
          </div>
        </div>

        <dl className="wed-list">
          <Row icon={Receipt} label="Order">{fromOrder ? `#${entry.orderNumber || entry.orderId}` : null}</Row>
          <Row icon={Package} label="Order item">{parsed.orderItem || null}</Row>
          <Row label="Reason">{fromOrder ? (parsed.reason || null) : reasonMeta.label}</Row>
          <Row icon={ShieldCheck} label="Authorized by">{parsed.authorizedBy || null}</Row>
          <Row icon={User} label="Recorded by">{entry.actor || "Staff"}</Row>
          <Row icon={Clock} label="Date and time">{formatDateTime(entry.timestamp)}</Row>
          <Row label="Measured by">
            {method ? `${method.label}${entry.measuredInputQty != null ? ` (${formatWasteQty(entry.measuredInputQty, entry.measuredInputUnit || entry.unit)})` : ""}` : null}
          </Row>
          <Row label="Stock">
            {hasStockChange
              ? `${formatWasteQty(entry.beforeQuantity, entry.unit)} → ${formatWasteQty(entry.afterQuantity, entry.unit)}`
              : null}
          </Row>
          <Row label="Stock">{fromOrder ? "Already taken out when the order was made, so nothing more was deducted." : null}</Row>
        </dl>

        {entry.note && (
          <div className="wed-note">
            <small>full note</small>
            <p>“{entry.note}”</p>
          </div>
        )}
      </div>
    </div>
  );
}
