import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, Receipt, Wallet, X } from 'lucide-react';
import type {
  LedgerCategory,
  LedgerEntry,
  PaymentStatus,
  PondState,
  VehicleTelemetry,
} from '../../types/ops';
import { diffDays, formatMmk, getOutstandingAmount } from '../../utils/calculations';
import { uploadReceiptPhoto } from '../../utils/receiptUpload';

/* ================= ADD SALE MODAL (EXACT DAILY SALES K FORMAT) ================= */
interface AddSaleModalProps {
  isOpen: boolean;
  activeDate: string;
  nextVoucher: string;
  ponds: [PondState, PondState];
  vehicles: VehicleTelemetry[];
  onClose: () => void;
  onSubmit: (payload: {
    date: string;
    voucher: string;
    pondId: 1 | 2;
    vehicleNo: string;
    vehicleId?: string;
    destination: string;
    itemCode: string;
    itemName: string;
    qtyKyin: number;
    unitRate: number;
    materialAmount: number;
    transportCharge: number;
    clientOrVendor: string;
    description: string;
    amount: number;
    status: PaymentStatus;
    paidAmount: number;
    note?: string;
  }) => void;
}

export function AddSaleModal({
  isOpen,
  activeDate,
  nextVoucher,
  ponds,
  vehicles,
  onClose,
  onSubmit,
}: AddSaleModalProps) {
  const activeSellingPond = ponds.find((p) => p.status === 'Selling') ?? ponds[0];
  const [date, setDate] = useState(activeDate);
  const [voucher, setVoucher] = useState(nextVoucher);
  const [vehicleNo, setVehicleNo] = useState('1P-7978');
  const [client, setClient] = useState('Nay Min');
  const [destination, setDestination] = useState('MLD');
  const [pondId, setPondId] = useState<1 | 2>(activeSellingPond.id);
  const [itemName, setItemName] = useState('sand');
  const [qtyKyin, setQtyKyin] = useState('3');
  const [unitRate, setUnitRate] = useState('35000');
  const [transportCharge, setTransportCharge] = useState('80000');
  const [status, setStatus] = useState<PaymentStatus>('Paid');
  const [partialPaid, setPartialPaid] = useState('100000');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDate(activeDate);
      setVoucher(nextVoucher);
      setPondId(activeSellingPond.id);
      setError(null);
    }
  }, [isOpen, activeDate, nextVoucher, activeSellingPond.id]);

  if (!isOpen) return null;

  const selectedPond = ponds.find((p) => p.id === pondId) ?? activeSellingPond;
  const parsedQty = Math.max(0, Number(qtyKyin) || 0);
  const parsedRate = Math.max(0, Number(unitRate) || 0);
  const parsedTransport = Math.max(0, Number(transportCharge) || 0);
  const materialAmount = Math.round(parsedQty * parsedRate);
  const totalAmount = materialAmount + parsedTransport;

  const matchedCompanyVehicle = vehicles.find(
    (v) => v.name.toLowerCase() === vehicleNo.trim().toLowerCase(),
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client.trim()) {
      setError('Customer name (ဝယ်သူအမည်) is required.');
      return;
    }
    if (parsedQty <= 0) {
      setError('Quantity (င်းအရေအတွက်) must be greater than 0.');
      return;
    }
    if (totalAmount <= 0) {
      setError('Total Amount must be greater than 0.');
      return;
    }

    const finalPaid =
      status === 'Paid'
        ? totalAmount
        : status === 'Unpaid'
          ? 0
          : Math.min(totalAmount, Math.max(0, Number(partialPaid) || 0));

    onSubmit({
      date,
      voucher: voucher.trim() || nextVoucher,
      pondId,
      vehicleNo: vehicleNo.trim() || 'Self-Pickup',
      vehicleId: matchedCompanyVehicle?.id,
      destination: destination.trim() || 'MLD',
      itemCode: '0001',
      itemName: itemName.trim() || 'sand',
      qtyKyin: parsedQty,
      unitRate: parsedRate,
      materialAmount,
      transportCharge: parsedTransport,
      clientOrVendor: client.trim(),
      description: `${itemName.trim() || 'sand'} (0001) — ${Number(parsedQty.toFixed(2))} kyin · ${destination.trim() || 'MLD'}${parsedTransport > 0 ? ` (+Transport ${formatMmk(parsedTransport)})` : ''}`,
      amount: totalAmount,
      status: finalPaid >= totalAmount ? 'Paid' : finalPaid <= 0 ? 'Unpaid' : 'Partial',
      paidAmount: finalPaid,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Add Sale · Daily Sales K (အရောင်းဘောင်ချာ အသစ်)
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                Matches: ယာဉ်အမှတ် · ဝယ်သူအမည် · ပေးပို့မည့်နေရာ · Pond · ကျင်း · ပို့ဆောင်ခ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-800 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5 text-xs overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">ယာဉ်အမှတ် (Vehicle)</label>
              <input
                type="text"
                list="vehicle-presets"
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value)}
                placeholder="e.g. 1P-7978, 9E-9825"
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:border-slate-900"
              />
              <datalist id="vehicle-presets">
                <option value="1P-7978" />
                <option value="2R-8945" />
                <option value="9E-9825" />
                <option value="5R-3835" />
                <option value="8A-9378" />
                <option value="7G-4389" />
                <option value="2L-5908" />
              </datalist>
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Voucher Ref</label>
              <input
                type="text"
                value={voucher}
                onChange={(e) => setVoucher(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">ဝယ်သူအမည် (Buyer)</label>
              <input
                type="text"
                list="buyer-presets"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <datalist id="buyer-presets">
                <option value="wireless" />
                <option value="Nay Min" />
                <option value="Power" />
                <option value="U Zaw Lay" />
                <option value="Ma Hsu" />
                <option value="Myat" />
                <option value="N-27" />
                <option value="A-16" />
                <option value="Zwal" />
              </datalist>
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">ပေးပို့မည့်နေရာ</label>
              <input
                type="text"
                list="dest-presets"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:border-slate-900"
              />
              <datalist id="dest-presets">
                <option value="MLD" />
                <option value="SPT" />
                <option value="S N T" />
              </datalist>
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Pond (သဲကန်)</label>
              <select
                value={pondId}
                onChange={(e) => setPondId(Number(e.target.value) as 1 | 2)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              >
                {ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    Pond {p.id} ({p.stockKyin} kyin · {p.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Item Name</label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">င်းအရေအတွက် (kyin)</label>
              <input
                type="number"
                min={0.01}
                step="any"
                value={qtyKyin}
                onChange={(e) => setQtyKyin(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">နှုန်း (Rate MMK)</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={unitRate}
                onChange={(e) => setUnitRate(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">ပို့ဆောင်ခ (MMK)</label>
              <input
                type="number"
                min={0}
                step={5000}
                value={transportCharge}
                onChange={(e) => setTransportCharge(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Payment Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
              >
                <option value="Paid">Paid (ငွေသားရရှိပြီး)</option>
                <option value="Unpaid">Unpaid (အကြွေးကျန်)</option>
                <option value="Partial">Partial (တစ်စိတ်တစ်ပိုင်း)</option>
              </select>
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Note (Optional)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional remark..."
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          {status === 'Partial' && (
            <div>
              <label className="text-slate-600 block mb-1 font-medium">
                Cash Paid Upfront (MMK)
              </label>
              <input
                type="number"
                min={0}
                max={totalAmount || undefined}
                value={partialPaid}
                onChange={(e) => setPartialPaid(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>
          )}

          {/* Live Calculated Total Preview */}
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950 space-y-1 text-xs tabular-nums">
            <div className="flex justify-between">
              <span>ပမာဏ ရရှိငွေ (Material):</span>
              <span className="font-mono font-semibold">{formatMmk(materialAmount)} MMK</span>
            </div>
            <div className="flex justify-between">
              <span>ပို့ဆောင်ခ ကားဈေးနှုန်း (Transport):</span>
              <span className="font-mono font-semibold">+{formatMmk(parsedTransport)} MMK</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-emerald-200 font-bold text-sm">
              <span>Total Amount:</span>
              <span className="font-mono text-emerald-800">{formatMmk(totalAmount)} MMK</span>
            </div>
            <p className="text-[11px] text-emerald-800 pt-0.5">
              Deducts {Number(parsedQty.toFixed(2))} kyin from {selectedPond.name} (remaining:{' '}
              {Math.max(0, Math.round((selectedPond.stockKyin - parsedQty) * 100) / 100)} kyin)
              {matchedCompanyVehicle && parsedTransport > 0
                ? ` · Attributes +${formatMmk(parsedTransport)} transport revenue to ${matchedCompanyVehicle.name}`
                : ''}
            </p>
          </div>

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              Record to Daily Sales K
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ================= ADD INCOME / EXPENSE MODAL (EXACT SHEET FORMAT) ================= */
interface AddExpenseModalProps {
  isOpen: boolean;
  activeDate: string;
  nextVoucher: string;
  isDirector?: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    date: string;
    voucher: string;
    category: LedgerCategory;
    fuelBuyMode?: 'tank_purchase' | 'direct_refill';
    description: string;
    clientOrVendor: string;
    node: string;
    amount: number;
    qtyGal?: number;
    qtyKyin?: number;
    note?: string;
    receiptUrl?: string;
    receiptCaption?: string;
  }) => void;
}

const VEHICLE_POND_OPTIONS = [
  'None',
  '1P-7978',
  '2R-8945',
  'Sand Boat',
  'Dozer',
  'Office Car',
  'Main Tank',
  'Pond 1',
  'Pond 2',
  'Personal',
];

export function AddExpenseModal({
  isOpen,
  activeDate,
  nextVoucher,
  isDirector = true,
  onClose,
  onSubmit,
}: AddExpenseModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [date, setDate] = useState(activeDate);
  const [category, setCategory] = useState<LedgerCategory>('Labour');
  const [fuelBuyMode, setFuelBuyMode] = useState<'tank_purchase' | 'direct_refill'>('direct_refill');
  const [vehicleOrPond, setVehicleOrPond] = useState('Sand Boat');
  const [voucher, setVoucher] = useState(nextVoucher);
  const [description, setDescription] = useState('Pond 2 Sand fill');
  const [amount, setAmount] = useState('120000');
  const [qtyGal, setQtyGal] = useState('40');
  const [qtyKyin, setQtyKyin] = useState('50');
  const [note, setNote] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | undefined>(undefined);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDate(activeDate);
      setVoucher(nextVoucher);
      setReceiptUrl(undefined);
      setError(null);
      if (!isDirector && category === 'Personal') {
        setCategory('Labour');
      }
    }
  }, [isOpen, activeDate, nextVoucher, isDirector, category]);

  if (!isOpen) return null;

  const handleReceiptPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const { url } = await uploadReceiptPhoto(file);
      setReceiptUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload receipt photo.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleCategoryChange = (nextCat: LedgerCategory) => {
    setCategory(nextCat);
    if (nextCat === 'Personal') setVehicleOrPond('Personal');
    else if (nextCat === 'Credit Collection') setVehicleOrPond('None');
    else if (nextCat === 'Fuel Buy' && fuelBuyMode === 'tank_purchase') setVehicleOrPond('Main Tank');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmt = Number(amount);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setError('Amount (MMK) must be greater than 0.');
      return;
    }

    const finalNode =
      category === 'Personal'
        ? 'Personal'
        : category === 'Fuel Buy' && fuelBuyMode === 'tank_purchase'
          ? 'Main Tank'
          : vehicleOrPond;

    onSubmit({
      date,
      voucher: voucher.trim() || nextVoucher,
      category,
      fuelBuyMode: category === 'Fuel Buy' ? fuelBuyMode : undefined,
      description: description.trim() || category,
      clientOrVendor: finalNode !== 'None' ? finalNode : description.trim() || category,
      node: finalNode,
      amount: parsedAmt,
      qtyGal: category === 'Fuel Buy' ? Math.max(0, Number(qtyGal) || 0) : undefined,
      qtyKyin: category === 'Labour' ? Math.max(0, Number(qtyKyin) || 0) : undefined,
      note: note.trim() || (receiptUrl ? 'photo' : undefined),
      receiptUrl,
      receiptCaption: receiptUrl ? description.trim() || 'Receipt photo' : undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Add Income / Expense (ဝင်ငွေ / ထွက်ငွေ အသစ်)
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                Matches: Type · Category · Vehicle / Pond · Description · Amount · Note
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-800 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5 text-xs">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Category (အမျိုးအစား)</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as LedgerCategory)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
              >
                <option value="Labour">labour (လုပ်သား / ယာဉ်မောင်း)</option>
                <option value="Fuel Buy">Fuel Buy (ဆီဝယ်ယူမှု)</option>
                <option value="Maintenance">Maintenance (ပြင်ဆင်စရိတ်)</option>
                <option value="Credit Collection">Credit Collection (အကြွေးကောက်ငွေသား)</option>
                <option value="Loan Repayment">Loan Repayment (ကြွေးဆပ်ငွေ)</option>
                <option value="Office Use">Office Use (ရုံးသုံး)</option>
                <option value="Refund Adjustment">Refund Adjustment (ပြန်အမ်း/လျှော့ငွေ)</option>
                <option value="Other">Other (အထွေထွေ)</option>
                {isDirector && (
                  <option value="Personal">Personal Draw (သီးသန့် - Director Only)</option>
                )}
              </select>
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Vehicle / Pond</label>
              <select
                value={vehicleOrPond}
                onChange={(e) => setVehicleOrPond(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              >
                {VEHICLE_POND_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {category === 'Fuel Buy' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-600 block mb-1 font-medium">Fuel Accounting Mode</label>
                <select
                  value={fuelBuyMode}
                  onChange={(e) => {
                    const mode = e.target.value as 'tank_purchase' | 'direct_refill';
                    setFuelBuyMode(mode);
                    if (mode === 'tank_purchase') setVehicleOrPond('Main Tank');
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium"
                >
                  <option value="tank_purchase">Main Tank Purchase In (Inventory Capital)</option>
                  <option value="direct_refill">Direct Refill (Operating Fuel Burn)</option>
                </select>
              </div>
              <div>
                <label className="text-slate-600 block mb-1 font-medium">Gallons (Gal)</label>
                <input
                  type="number"
                  min={0}
                  value={qtyGal}
                  onChange={(e) => setQtyGal(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Amount (MMK)</label>
              <input
                type="number"
                min={1}
                step={1000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Ref No</label>
              <input
                type="text"
                value={voucher}
                onChange={(e) => setVoucher(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Description (အကြောင်းအရာ)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Bo Bo - Driver, Norzel repair"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">Note (မှတ်ချက်)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. 34000 +26000, 40 galon, photo"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
          </div>

          {category === 'Labour' && vehicleOrPond.toLowerCase().includes('pond') && (
            <div>
              <label className="text-slate-600 block mb-1 font-medium">
                Pumping Volume (Kyin — linked to Pumping Rate formula)
              </label>
              <input
                type="number"
                min={0}
                value={qtyKyin}
                onChange={(e) => setQtyKyin(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
              />
            </div>
          )}

          {/* Receipt Photo Attachment */}
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2.5 min-w-0">
              {receiptUrl ? (
                <img
                  src={receiptUrl}
                  alt="Receipt preview"
                  className="w-10 h-10 rounded object-cover border border-slate-300 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                  <Camera className="w-4 h-4" />
                </div>
              )}
              <div className="min-w-0">
                <div className="font-semibold text-slate-800 truncate">
                  {receiptUrl ? 'Receipt photo attached ✓' : 'Attach Bill / Repair Photo (Optional)'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {receiptUrl ? 'Will be linked directly to this voucher' : 'JPEG, PNG, or WebP invoice photo'}
                </div>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleReceiptPick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadingPhoto}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-semibold shrink-0 cursor-pointer disabled:opacity-50"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>{uploadingPhoto ? 'Uploading...' : receiptUrl ? 'Change' : 'Upload Photo'}</span>
            </button>
          </div>

          <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-[11px] leading-snug">
            {category === 'Personal' ? (
              <span>
                <strong>Strict Personal Isolation:</strong> Logged exclusively to Personal Exp;
                operational True Net Profit stays isolated.
              </span>
            ) : category === 'Fuel Buy' && fuelBuyMode === 'tank_purchase' ? (
              <span>
                <strong>Main Tank Inventory Capital:</strong> Adds gallons to Main Tank bulk inflow
                and updates Cash Out without double-counting as daily fuel burn.
              </span>
            ) : category === 'Credit Collection' ? (
              <span>
                <strong>Cash Drawer Inflow:</strong> Adds physical cash collected from old credit
                without double-counting today&apos;s sales revenue.
              </span>
            ) : (
              <span>
                Appends directly to <strong>Daily income and expense</strong> and updates Cash Out
                and Ending Cash Balance immediately.
              </span>
            )}
          </div>

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Save to Daily income and expense
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ================= ONE-CLICK CREDIT SETTLEMENT MODAL ================= */
interface SettleCreditModalProps {
  entry: LedgerEntry | null;
  activeDate: string;
  onClose: () => void;
  onConfirmSettle: (entryId: string, collectAmountMmk: number) => void;
}

export function SettleCreditModal({
  entry,
  activeDate,
  onClose,
  onConfirmSettle,
}: SettleCreditModalProps) {
  const outstanding = entry ? getOutstandingAmount(entry) : 0;
  const [collectAmount, setCollectAmount] = useState(String(outstanding));

  useEffect(() => {
    if (entry) {
      setCollectAmount(String(getOutstandingAmount(entry)));
    }
  }, [entry]);

  if (!entry) return null;

  const agingDays = diffDays(entry.date, activeDate);
  const parsedCollect = Math.min(outstanding, Math.max(0, Number(collectAmount) || 0));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedCollect <= 0) return;
    onConfirmSettle(entry.id, parsedCollect);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Collect Customer Credit (အကြွေးကောက်ခံရန်)
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                {entry.voucher} · {agingDays} days aging
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-800 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Customer (ဝယ်သူ):</span>
              <span className="font-semibold text-slate-900">{entry.clientOrVendor}</span>
            </div>
            {entry.vehicleNo && (
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle / Destination:</span>
                <span className="font-mono text-slate-800">
                  {entry.vehicleNo} {entry.destination ? `· ${entry.destination}` : ''}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Invoice Date:</span>
              <span className="font-mono text-slate-800">{entry.date}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Voucher:</span>
              <span className="font-mono text-slate-800">{formatMmk(entry.amount)} MMK</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-200">
              <span className="text-slate-700 font-semibold">Remaining Balance:</span>
              <span className="font-mono font-bold text-rose-700">
                {formatMmk(outstanding)} MMK
              </span>
            </div>
          </div>

          <div>
            <label className="text-slate-700 block mb-1 font-semibold">
              Cash Amount Collected Today (MMK)
            </label>
            <input
              type="number"
              min={1}
              max={outstanding}
              step={1000}
              value={collectAmount}
              onChange={(e) => setCollectAmount(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono font-bold tabular-nums focus:outline-none focus:border-slate-900"
            />
            <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-500">
              <span>
                {parsedCollect >= outstanding
                  ? 'Full settlement — marks voucher Paid'
                  : `Partial settlement — ${formatMmk(outstanding - parsedCollect)} MMK remains`}
              </span>
              <button
                type="button"
                onClick={() => setCollectAmount(String(outstanding))}
                className="text-slate-800 font-semibold underline cursor-pointer"
              >
                Full Amount
              </button>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={parsedCollect <= 0}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              Confirm Cash Receipt (+{formatMmk(parsedCollect)} MMK)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
