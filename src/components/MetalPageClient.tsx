"use client";

import { useState } from "react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { formatShortDate } from "@/lib/dates";
import {
  buyMetal,
  sellMetal,
  updateMetalSale,
  setMetalGoal,
  updateCurrentRate,
  deleteMetalTransaction,
  updateMetalPurchase,
  type MetalHoldingData,
  type MetalTransactionData,
  type MetalType,
} from "@/lib/actions/metal";

type MetalPurchaseFormDetails = {
  date: string;
  itemType: string;
  customItemType: string;
  purity: "24k" | "22k" | "18k";
  quantity: string;
  grams: string;
  rate: string;
  makingCharge: string;
  igstAmount: string;
  sgstAmount: string;
  additionalAmount: string;
  discountPercent: string;
  note: string;
};

type MetalSellFormDetails = {
  date: string;
  grams: string;
  rate: string;
  note: string;
};

export function MetalPageClient({
  metalType,
  initialHolding,
  initialTransactions,
}: {
  metalType: MetalType;
  initialHolding: MetalHoldingData;
  initialTransactions: MetalTransactionData[];
}) {
  const today = new Date().toISOString().split("T")[0];
  const [holding, setHolding] = useState(initialHolding);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editingTransaction, setEditingTransaction] = useState<MetalTransactionData | null>(null);
  const [buyDetails, setBuyDetails] = useState<MetalPurchaseFormDetails>({
    date: today,
    itemType: metalType === "gold" ? "ring" : "ornament",
    customItemType: "",
    purity: "24k",
    quantity: "1",
    grams: "",
    rate: "",
    makingCharge: "",
    igstAmount: "",
    sgstAmount: "",
    additionalAmount: "",
    discountPercent: "",
    note: "",
  });
  const [sellDetails, setSellDetails] = useState<MetalSellFormDetails>({
    date: today,
    grams: "",
    rate: "",
    note: "",
  });

  // Tabs: overview, add-transaction, set-goal
  const [tab, setTab] = useState<"overview" | "buy" | "sell" | "goal" | "rate">("overview");

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const formatGrams = (grams: number) => {
    return grams.toFixed(2);
  };

  const capitalLabel = metalType === "gold" ? "Gold" : "Silver";
  const isGold = metalType === "gold";
  const goldItemOptions = ["ring", "ear rings", "chains"];
  const metalValueLabel = `${capitalLabel} Value`;
  const goldValue = (Number.parseFloat(buyDetails.grams) || 0) * (Number.parseFloat(buyDetails.rate) || 0);
  const makingCharge = Number.parseFloat(buyDetails.makingCharge) || 0;
  const makingChargePercent = goldValue > 0 ? (makingCharge / goldValue) * 100 : 0;
  const igstAmount = Number.parseFloat(buyDetails.igstAmount) || 0;
  const sgstAmount = Number.parseFloat(buyDetails.sgstAmount) || 0;
  const additionalAmount = Number.parseFloat(buyDetails.additionalAmount) || 0;
  const discountPercent = Number.parseFloat(buyDetails.discountPercent) || 0;
  const subtotal = goldValue + makingCharge + igstAmount + sgstAmount + additionalAmount;
  const discountedValue = subtotal * (1 - discountPercent / 100);

  const resetBuyForm = () => {
    setBuyDetails({
      date: today,
      itemType: isGold ? "ring" : "ornament",
      customItemType: "",
      purity: "24k",
      quantity: "1",
      grams: "",
      rate: "",
      makingCharge: "",
      igstAmount: "",
      sgstAmount: "",
      additionalAmount: "",
      discountPercent: "",
      note: "",
    });
  };

  const resetSellForm = () => {
    setSellDetails({
      date: today,
      grams: "",
      rate: "",
      note: "",
    });
  };

  const startEdit = (transaction: MetalTransactionData) => {
    setEditingTransaction(transaction);
    setError("");

    if (transaction.type === "buy") {
      const normalizedItemType = transaction.itemType.toLowerCase();
      const selectedItemType = isGold
        ? (goldItemOptions.includes(normalizedItemType) ? normalizedItemType : "other")
        : transaction.itemType;

      setBuyDetails({
        date: transaction.date,
        itemType: selectedItemType,
        customItemType: isGold && selectedItemType === "other" ? transaction.itemType : "",
        purity: transaction.purity,
        quantity: String(transaction.quantity),
        grams: String(transaction.grams),
        rate: String(transaction.ratePerGram),
        makingCharge: String(transaction.makingCharge),
        igstAmount: String(transaction.igstAmount),
        sgstAmount: String(transaction.sgstAmount),
        additionalAmount: String(transaction.additionalAmount),
        discountPercent: String(transaction.discountPercent),
        note: transaction.note,
      });
      setTab("buy");
      return;
    }

    setSellDetails({
      date: transaction.date,
      grams: String(transaction.grams),
      rate: String(transaction.ratePerGram),
      note: transaction.note,
    });
    setTab("sell");
  };

  const cancelEdit = () => {
    setEditingTransaction(null);
    setError("");
    resetBuyForm();
    resetSellForm();
  };

  // Buy handler
  const handleBuy = async (formData: FormData) => {
    setLoading(true);
    setError("");
    const date = formData.get("date") as string;
    const grams = parseFloat(formData.get("grams") as string);
    const rate = parseFloat(formData.get("rate") as string);
    const note = formData.get("note") as string;
    const rawItemType = (formData.get("itemType") as string) || "";
    const customItemType = ((formData.get("customItemType") as string) || "").trim();
    const itemType = rawItemType === "other" ? customItemType : rawItemType;

    if (!itemType) {
      setLoading(false);
      setError("Please select item type");
      return;
    }

    if (isGold && rawItemType === "other" && !customItemType) {
      setLoading(false);
      setError("Enter the item type when selecting Other");
      return;
    }

    const details = {
      itemType,
      purity: formData.get("purity") as "24k" | "22k" | "18k",
      quantity: parseInt(formData.get("quantity") as string, 10),
      makingCharge: parseFloat(formData.get("makingCharge") as string) || 0,
      igstAmount: parseFloat(formData.get("igstAmount") as string) || 0,
      sgstAmount: parseFloat(formData.get("sgstAmount") as string) || 0,
      additionalAmount: parseFloat(formData.get("additionalAmount") as string) || 0,
      discountPercent: parseFloat(formData.get("discountPercent") as string) || 0,
    };

    const result = await buyMetal(metalType, date, grams, rate, note, details);
    if ("error" in result) {
      setError(result.error);
    } else {
      setTab("overview");
      // Refresh would be better but we'll simulate
      setHolding((prev) => ({
        ...prev,
        totalGrams: prev.totalGrams + grams,
        currentValue: (prev.totalGrams + grams) * (prev.currentRate || rate),
      }));
      setTransactions((prev) => [
        {
          id: `temp-${Date.now()}`,
          date,
          type: "buy",
          grams,
          ratePerGram: rate,
          itemType: details.itemType,
          purity: details.purity,
          quantity: details.quantity,
          goldValue,
          makingCharge: details.makingCharge,
          igstAmount: details.igstAmount,
          sgstAmount: details.sgstAmount,
          additionalAmount: details.additionalAmount,
          discountPercent: details.discountPercent,
          totalAmount: discountedValue,
          note,
          realizedPL: null,
        },
        ...prev,
      ]);
      setEditingTransaction(null);
      resetBuyForm();
    }
    setLoading(false);
  };

  const handleUpdatePurchase = async (formData: FormData) => {
    if (!editingTransaction) return;
    setLoading(true);
    setError("");
    const grams = Number(formData.get("grams"));
    const rate = Number(formData.get("rate"));
    const rawItemType = (formData.get("itemType") as string) || "";
    const customItemType = ((formData.get("customItemType") as string) || "").trim();
    const itemType = rawItemType === "other" ? customItemType : rawItemType;

    if (!itemType) {
      setLoading(false);
      setError("Please select item type");
      return;
    }

    if (isGold && rawItemType === "other" && !customItemType) {
      setLoading(false);
      setError("Enter the item type when selecting Other");
      return;
    }

    const details = {
      itemType,
      purity: formData.get("purity") as "24k" | "22k" | "18k",
      quantity: Number(formData.get("quantity")),
      makingCharge: Number(formData.get("makingCharge")) || 0,
      igstAmount: Number(formData.get("igstAmount")) || 0,
      sgstAmount: Number(formData.get("sgstAmount")) || 0,
      additionalAmount: Number(formData.get("additionalAmount")) || 0,
      discountPercent: Number(formData.get("discountPercent")) || 0,
    };
    const result = await updateMetalPurchase(editingTransaction.id, metalType, formData.get("date") as string, grams, rate, formData.get("note") as string, details);
    if ("error" in result) {
      setError(result.error);
    } else {
      const goldValue = grams * rate;
      const totalAmount = (goldValue + details.makingCharge + details.igstAmount + details.sgstAmount + details.additionalAmount) * (1 - details.discountPercent / 100);
      setTransactions((current) => current.map((transaction) => transaction.id === editingTransaction.id ? { ...transaction, date: formData.get("date") as string, grams, ratePerGram: rate, note: formData.get("note") as string, ...details, goldValue, totalAmount } : transaction));
      cancelEdit();
      setTab("overview");
    }
    setLoading(false);
  };

  // Sell handler
  const handleSell = async (formData: FormData) => {
    setLoading(true);
    setError("");
    const date = formData.get("date") as string;
    const grams = parseFloat(formData.get("grams") as string);
    const rate = parseFloat(formData.get("rate") as string);
    const note = formData.get("note") as string;

    if (editingTransaction?.type === "sell") {
      const result = await updateMetalSale(editingTransaction.id, metalType, date, grams, rate, note);
      if ("error" in result) {
        setError(result.error);
      } else {
        const totalAmount = grams * rate;
        const costOfSold = grams * holding.averageCostPerGram;
        const realizedPL = totalAmount - costOfSold;
        setTransactions((current) => current.map((transaction) => transaction.id === editingTransaction.id ? {
          ...transaction,
          date,
          grams,
          ratePerGram: rate,
          note,
          totalAmount,
          realizedPL,
        } : transaction));
        cancelEdit();
        setTab("overview");
      }
      setLoading(false);
      return;
    }

    const result = await sellMetal(metalType, date, grams, rate, note);
    if ("error" in result) {
      setError(result.error);
    } else {
      setTab("overview");
      const totalAmount = grams * rate;
      const costOfSold = grams * holding.averageCostPerGram;
      const realizedPL = totalAmount - costOfSold;

      setHolding((prev) => ({
        ...prev,
        totalGrams: Math.max(0, prev.totalGrams - grams),
        currentValue: Math.max(0, prev.totalGrams - grams) * (prev.currentRate || rate),
      }));
      setTransactions((prev) => [
        {
          id: `temp-${Date.now()}`,
          date,
          type: "sell",
          grams,
          ratePerGram: rate,
          itemType: "ornament",
          purity: "24k",
          quantity: 1,
          goldValue: grams * rate,
          makingCharge: 0,
          igstAmount: 0,
          sgstAmount: 0,
          additionalAmount: 0,
          discountPercent: 0,
          totalAmount,
          note,
          realizedPL,
        },
        ...prev,
      ]);
      setEditingTransaction(null);
      resetSellForm();
    }
    setLoading(false);
  };

  // Set goal handler
  const handleSetGoal = async (formData: FormData) => {
    setLoading(true);
    setError("");
    const goalGrams = formData.get("goalGrams")
      ? parseFloat(formData.get("goalGrams") as string)
      : null;
    const goalDate = (formData.get("goalDate") as string) || null;
    const notes = (formData.get("notes") as string) || "";

    const result = await setMetalGoal(metalType, goalGrams, goalDate, notes);
    if ("error" in result) {
      setError(result.error);
    } else {
      setTab("overview");
      setHolding((prev) => ({
        ...prev,
        goalGrams,
        goalDate,
        notes,
        progressPercent: goalGrams ? (prev.totalGrams / goalGrams) * 100 : 0,
      }));
    }
    setLoading(false);
  };

  // Update rate handler
  const handleUpdateRate = async (formData: FormData) => {
    setLoading(true);
    setError("");
    const rate = parseFloat(formData.get("rate") as string);

    const result = await updateCurrentRate(metalType, rate);
    if ("error" in result) {
      setError(result.error);
    } else {
      setTab("overview");
      setHolding((prev) => ({
        ...prev,
        currentRate: rate,
        currentValue: prev.totalGrams * rate,
      }));
    }
    setLoading(false);
  };

  // Delete transaction
  const handleDeleteTransaction = async (id: string) => {
    if (!confirm("Delete this transaction?")) return;
    setLoading(true);
    const result = await deleteMetalTransaction(id, metalType);
    if ("error" in result) {
      setError(result.error);
    } else {
      setTransactions((prev) => prev.filter((t) => t.id !== id));
    }
    setLoading(false);
  };

  const plColor = (pl: number) => (pl >= 0 ? "text-safe" : "text-debt");
  const plIcon = (pl: number) => (pl >= 0 ? "↑" : "↓");

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Holding */}
        <div className="rounded-2xl border border-line bg-white/70 p-4">
          <div className="text-xs font-medium text-ink-soft">{capitalLabel} held</div>
          <div className="mt-1 text-2xl font-bold text-ink">
            {formatGrams(holding.totalGrams)}g
          </div>
          <div className="mt-2 text-xs text-ink-soft">Avg cost: {formatCurrency(holding.averageCostPerGram)}/g</div>
        </div>

        {/* Current Value */}
        <div className="rounded-2xl border border-line bg-white/70 p-4">
          <div className="text-xs font-medium text-ink-soft">Current value</div>
          {holding.currentRate ? (
            <>
              <div className="mt-1 text-2xl font-bold text-ink">
                <AnimatedNumber value={holding.currentValue} format={formatCurrency} />
              </div>
              <div className="mt-2 text-xs text-ink-soft">
                at {formatCurrency(holding.currentRate)}/g
              </div>
            </>
          ) : (
            <>
              <div className="mt-1 text-lg font-semibold text-ink-soft">No rate yet</div>
              <button
                type="button"
                onClick={() => setTab("rate")}
                className="mt-3 text-xs font-medium text-gold hover:underline"
              >
                Set today&apos;s rate →
              </button>
            </>
          )}
        </div>

        {/* Goal Progress */}
        {holding.goalGrams ? (
          <div className="rounded-2xl border border-line bg-white/70 p-4">
            <div className="text-xs font-medium text-ink-soft">Goal progress</div>
            <div className="mt-1 text-2xl font-bold text-ink">
              {holding.progressPercent.toFixed(0)}%
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line/30">
              <div
                className="h-full bg-gold transition-all duration-300"
                style={{ width: `${Math.min(100, holding.progressPercent)}%` }}
              />
            </div>
            <div className="mt-2 text-xs text-ink-soft">
              {formatGrams(holding.totalGrams)} / {formatGrams(holding.goalGrams)}g
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-white/70 p-4">
            <div className="text-xs font-medium text-ink-soft">Goal</div>
            <div className="mt-1 text-lg font-semibold text-ink-soft">Not set</div>
            <button
              type="button"
              onClick={() => setTab("goal")}
              className="mt-3 text-xs font-medium text-gold hover:underline"
            >
              Set goal →
            </button>
          </div>
        )}

        {/* Total Investment */}
        <div className="rounded-2xl border border-line bg-white/70 p-4">
          <div className="text-xs font-medium text-ink-soft">Total invested</div>
          <div className="mt-1 text-2xl font-bold text-ink">
            {formatCurrency(holding.totalGrams * holding.averageCostPerGram)}
          </div>
          {holding.currentRate ? (
            <div className={`mt-2 text-xs font-medium ${plColor(holding.currentValue - holding.totalGrams * holding.averageCostPerGram)}`}>
              {plIcon(holding.currentValue - holding.totalGrams * holding.averageCostPerGram)} Unrealised{" "}
              {holding.currentValue - holding.totalGrams * holding.averageCostPerGram >= 0 ? "gain" : "loss"}{" "}
              {formatCurrency(Math.abs(holding.currentValue - holding.totalGrams * holding.averageCostPerGram))}
            </div>
          ) : (
            <div className="mt-2 text-xs text-ink-soft">Gain or loss shows once a rate is set.</div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="-mx-1 overflow-x-auto border-b border-line/60 px-1">
        <div className="flex gap-1">
          {(
            [
              { id: "overview", label: "Overview" },
              { id: "buy", label: "Buy" },
              { id: "sell", label: "Sell" },
              { id: "rate", label: "Set rate" },
              { id: "goal", label: "Goal" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setError("");
                setEditingTransaction(null);
              }}
              data-active={tab === t.id}
              className="min-h-11 whitespace-nowrap border-b-2 border-transparent px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink data-[active=true]:border-gold data-[active=true]:text-ink"
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div>
        {/* Overview Tab */}
        {tab === "overview" && (
          <div>
            {holding.notes && (
              <div className="mb-4 rounded-2xl border border-line bg-white/70 p-4">
                <div className="text-xs font-medium text-ink-soft mb-1">Notes</div>
                <div className="text-sm text-ink">{holding.notes}</div>
              </div>
            )}

            <div>
              <h3 className="mb-3 text-sm font-semibold text-ink">Transaction history</h3>
              {transactions.length === 0 ? (
                <div className="rounded-2xl border border-line bg-white/70 p-8 text-center">
                  <div className="text-sm text-ink-soft">No transactions yet</div>
                </div>
              ) : (
                <div className="space-y-2">
                  {transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between rounded-2xl border border-line bg-white/70 p-3 hover:border-mint"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
                              tx.type === "buy"
                                ? "status-safe"
                                : "status-debt"
                            }`}
                          >
                            {tx.type === "buy" ? "Buy" : "Sell"}
                          </span>
                          <span className="text-sm font-medium text-ink">
                            {formatGrams(tx.grams)}g @ {formatCurrency(tx.ratePerGram)}/g
                          </span>
                          <span className="text-xs text-ink-soft">{formatShortDate(tx.date)}</span>
                        </div>
                        {tx.note && (
                          <div className="mt-1 text-xs text-ink-soft">{tx.note}</div>
                        )}
                        {tx.type === "buy" && (
                          <div className="mt-1 text-xs text-ink-soft">
                            {tx.quantity} {tx.itemType} {tx.purity.toUpperCase()} | {metalValueLabel}: {formatCurrency(tx.goldValue)} | IGST: {formatCurrency(tx.igstAmount)} | SGST: {formatCurrency(tx.sgstAmount)}
                            {tx.additionalAmount > 0 && ` | Additional: ${formatCurrency(tx.additionalAmount)}`}
                            {tx.discountPercent > 0 && ` | Discount: ${tx.discountPercent}%`}
                          </div>
                        )}
                        {tx.realizedPL !== null && (
                          <div className={`mt-1 text-xs font-medium ${plColor(tx.realizedPL)}`}>
                            {plIcon(tx.realizedPL)} P&L: {formatCurrency(Math.abs(tx.realizedPL))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-sm font-semibold text-ink">
                            {formatCurrency(tx.totalAmount)}
                          </div>
                        </div>
                        <button type="button" onClick={() => startEdit(tx)} className="min-h-9 rounded-lg px-2 text-xs font-medium text-ink-soft hover:bg-gold/10 hover:text-gold">Edit</button>
                        <button type="button" aria-label="Delete transaction" onClick={() => handleDeleteTransaction(tx.id)} className="min-h-9 rounded-lg px-2 text-xs font-medium text-ink-soft hover:bg-coral/10 hover:text-coral">Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Buy Tab */}
        {tab === "buy" && (
          <form action={editingTransaction?.type === "buy" ? handleUpdatePurchase : handleBuy} className="space-y-3">
            {editingTransaction?.type === "buy" && (
              <div className="notice-warn flex items-center justify-between text-xs">
                <span>Editing buy transaction</span>
                <button type="button" onClick={cancelEdit} className="font-medium text-gold hover:underline">Cancel</button>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-ink-soft mb-1">Purchase Date</label>
              <input
                type="date"
                name="date"
                required
                value={buyDetails.date}
                onChange={(event) => setBuyDetails((current) => ({ ...current, date: event.target.value }))}
                className="field text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">Item Type</label>
                <select
                  name="itemType"
                  value={buyDetails.itemType}
                  onChange={(event) => setBuyDetails((current) => ({
                    ...current,
                    itemType: event.target.value,
                  }))}
                  className="field text-sm"
                >
                  {isGold ? (
                    <>
                      <option value="ring">Ring</option>
                      <option value="ear rings">Ear Rings</option>
                      <option value="chains">Chains</option>
                      <option value="other">Other</option>
                    </>
                  ) : (
                    <>
                      <option value="coin">Coin</option>
                      <option value="ornament">Ornament</option>
                    </>
                  )}
                </select>
              </div>
              {isGold && buyDetails.itemType === "other" && (
                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">Custom Item Type</label>
                  <input
                    type="text"
                    name="customItemType"
                    required
                    value={buyDetails.customItemType}
                    onChange={(event) => setBuyDetails((current) => ({ ...current, customItemType: event.target.value }))}
                    placeholder="e.g., pendant"
                    className="field text-sm"
                  />
                </div>
              )}
              {!isGold && <input type="hidden" name="customItemType" value="" />}
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">Purity</label>
                <select
                  name="purity"
                  value={buyDetails.purity}
                  onChange={(event) => setBuyDetails((current) => ({
                    ...current,
                    purity: event.target.value as "24k" | "22k" | "18k",
                  }))}
                  className="field text-sm"
                >
                  <option value="24k">24K</option>
                  <option value="22k">22K</option>
                  <option value="18k">18K</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">Quantity</label>
                <input
                  type="number"
                  name="quantity"
                  min="1"
                  required
                  value={buyDetails.quantity}
                  onChange={(event) => setBuyDetails((current) => ({ ...current, quantity: event.target.value }))}
                  className="field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">Grams</label>
                <input
                  type="number"
                  name="grams"
                  step="any"
                  placeholder="10.5"
                  required
                  value={buyDetails.grams}
                  onChange={(event) => setBuyDetails((current) => ({ ...current, grams: event.target.value }))}
                  className="field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">
                  Rate (₹/gram)
                </label>
                <input
                  type="number"
                  name="rate"
                  step="any"
                  placeholder="5000"
                  required
                  value={buyDetails.rate}
                  onChange={(event) => setBuyDetails((current) => ({ ...current, rate: event.target.value }))}
                  className="field text-sm"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">Making Charge</label>
                <input
                  type="number"
                  name="makingCharge"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={buyDetails.makingCharge}
                  onChange={(event) => setBuyDetails((current) => ({ ...current, makingCharge: event.target.value }))}
                  className="field text-sm"
                />
                <div className="mt-1 text-xs text-ink-soft">{makingChargePercent.toFixed(2)}% of {capitalLabel.toLowerCase()} value</div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">IGST Amount</label>
                <input
                  type="number"
                  name="igstAmount"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={buyDetails.igstAmount}
                  onChange={(event) => setBuyDetails((current) => ({ ...current, igstAmount: event.target.value }))}
                  className="field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">SGST Amount</label>
                <input
                  type="number"
                  name="sgstAmount"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={buyDetails.sgstAmount}
                  onChange={(event) => setBuyDetails((current) => ({ ...current, sgstAmount: event.target.value }))}
                  className="field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">Additional Amount</label>
                <input
                  type="number"
                  name="additionalAmount"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={buyDetails.additionalAmount}
                  onChange={(event) => setBuyDetails((current) => ({ ...current, additionalAmount: event.target.value }))}
                  className="field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">Discount (%)</label>
                <input
                  type="number"
                  name="discountPercent"
                  min="0"
                  max="100"
                  step="any"
                  placeholder="0"
                  value={buyDetails.discountPercent}
                  onChange={(event) => setBuyDetails((current) => ({ ...current, discountPercent: event.target.value }))}
                  className="field text-sm"
                />
              </div>
            </div>
            <div className="notice-warn">
              <div>Purchase subtotal: <span className="font-semibold">{formatCurrency(subtotal)}</span></div>
              <div className="mt-1">Final value after discount: <span className="font-semibold">{formatCurrency(discountedValue)}</span></div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-soft mb-1">Note</label>
              <input
                type="text"
                name="note"
                placeholder="e.g., Purchased from jeweler"
                value={buyDetails.note}
                onChange={(event) => setBuyDetails((current) => ({ ...current, note: event.target.value }))}
                className="field text-sm"
              />
            </div>
            {error && <div role="alert" className="notice-error text-xs">{error}</div>}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {loading ? (editingTransaction?.type === "buy" ? "Saving..." : "Adding...") : (editingTransaction?.type === "buy" ? "Save Buy Changes" : "Add Purchase")}
            </button>
          </form>
        )}

        {/* Sell Tab */}
        {tab === "sell" && (
          <form action={handleSell} className="space-y-3">
            {editingTransaction?.type === "sell" && (
              <div className="notice-warn flex items-center justify-between text-xs">
                <span>Editing sell transaction</span>
                <button type="button" onClick={cancelEdit} className="font-medium text-gold hover:underline">Cancel</button>
              </div>
            )}
            <div className="rounded-2xl border border-line bg-white/70 p-3">
              <div className="text-xs text-ink-soft">Available to sell</div>
              <div className="text-lg font-bold text-ink">{formatGrams(holding.totalGrams)}g</div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-soft mb-1">Date</label>
              <input
                type="date"
                name="date"
                required
                value={sellDetails.date}
                onChange={(event) => setSellDetails((current) => ({ ...current, date: event.target.value }))}
                className="field text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">Grams</label>
                <input
                  type="number"
                  name="grams"
                  step="any"
                  placeholder="5.5"
                  required
                  value={sellDetails.grams}
                  onChange={(event) => setSellDetails((current) => ({ ...current, grams: event.target.value }))}
                  className="field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">
                  Rate (₹/gram)
                </label>
                <input
                  type="number"
                  name="rate"
                  step="any"
                  placeholder="5200"
                  required
                  value={sellDetails.rate}
                  onChange={(event) => setSellDetails((current) => ({ ...current, rate: event.target.value }))}
                  className="field text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-soft mb-1">Note</label>
              <input
                type="text"
                name="note"
                placeholder="e.g., Sold to jeweler"
                value={sellDetails.note}
                onChange={(event) => setSellDetails((current) => ({ ...current, note: event.target.value }))}
                className="field text-sm"
              />
            </div>
            {error && <div role="alert" className="notice-error text-xs">{error}</div>}
            <button
              type="submit"
              disabled={loading || holding.totalGrams === 0}
              className="btn-danger w-full px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {loading ? (editingTransaction?.type === "sell" ? "Saving..." : "Selling...") : (editingTransaction?.type === "sell" ? "Save Sell Changes" : "Sell")}
            </button>
          </form>
        )}

        {/* Set Rate Tab */}
        {tab === "rate" && (
          <form action={handleUpdateRate} className="space-y-3">
            <div className="rounded-2xl border border-line bg-white/70 p-3">
              <div className="text-xs text-ink-soft">Current market rate</div>
              <div className="text-lg font-bold text-ink">
                {formatCurrency(holding.currentRate || 0)}/gram
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-soft mb-1">
                New Rate (₹/gram)
              </label>
              <input
                type="number"
                name="rate"
                step="any"
                defaultValue={holding.currentRate || ""}
                placeholder="5000"
                required
                className="field text-sm"
              />
            </div>
            {error && <div role="alert" className="notice-error text-xs">{error}</div>}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {loading ? "Updating..." : "Update Rate"}
            </button>
          </form>
        )}

        {/* Goal Tab */}
        {tab === "goal" && (
          <form action={handleSetGoal} className="space-y-3">
            {holding.goalGrams && (
              <div className="rounded-2xl border border-line bg-white/70 p-3">
                <div className="text-xs text-ink-soft">Current goal</div>
                <div className="text-lg font-bold text-ink">
                  {formatGrams(holding.goalGrams)}g
                  {holding.goalDate && ` by ${holding.goalDate}`}
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-ink-soft mb-1">Goal (grams)</label>
              <input
                type="number"
                name="goalGrams"
                step="any"
                defaultValue={holding.goalGrams || ""}
                placeholder="100"
                className="field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-soft mb-1">Target Date</label>
              <input
                type="date"
                name="goalDate"
                defaultValue={holding.goalDate || ""}
                className="field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-soft mb-1">Notes</label>
              <textarea
                name="notes"
                defaultValue={holding.notes}
                placeholder="Why are you accumulating gold?"
                rows={3}
                className="field text-sm"
              />
            </div>
            {error && <div role="alert" className="notice-error text-xs">{error}</div>}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {loading ? "Saving..." : "Save Goal"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
