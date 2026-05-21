import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

type Lot = {
  id: number;
  shares: string;
  price: string;
  fee: string;
};

const defaultLots: Lot[] = [
  { id: 1, shares: "10", price: "100", fee: "0" },
  { id: 2, shares: "5", price: "120", fee: "0" }
];

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

const quantity = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 8
});

function parsePositive(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function makeLot(id: number): Lot {
  return { id, shares: "", price: "", fee: "0" };
}

export default function StockAverageTool() {
  const [lots, setLots] = useState(defaultLots);
  const [nextId, setNextId] = useState(3);

  const totals = useMemo(() => {
    const rows = lots.map((lot) => {
      const shares = parsePositive(lot.shares);
      const price = parsePositive(lot.price);
      const fee = parsePositive(lot.fee);
      const cost = shares * price + fee;

      return { shares, price, fee, cost };
    });

    const totalShares = rows.reduce((sum, row) => sum + row.shares, 0);
    const totalCost = rows.reduce((sum, row) => sum + row.cost, 0);
    const totalFees = rows.reduce((sum, row) => sum + row.fee, 0);

    return {
      rows,
      totalShares,
      totalCost,
      totalFees,
      averagePrice: totalShares > 0 ? totalCost / totalShares : 0
    };
  }, [lots]);

  function updateLot(id: number, field: keyof Omit<Lot, "id">, value: string) {
    setLots((current) =>
      current.map((lot) => (lot.id === id ? { ...lot, [field]: value } : lot))
    );
  }

  function addLot() {
    setLots((current) => [...current, makeLot(nextId)]);
    setNextId((id) => id + 1);
  }

  function removeLot(id: number) {
    setLots((current) =>
      current.length === 1 ? current : current.filter((lot) => lot.id !== id)
    );
  }

  function reset() {
    setLots(defaultLots);
    setNextId(3);
  }

  return (
    <div className="tool-panel">
      <div className="toolbar" aria-label="Stock calculator controls">
        <button type="button" className="ghost-button" onClick={addLot}>
          <Plus size={16} aria-hidden="true" />
          Add lot
        </button>
        <button type="button" className="ghost-button" onClick={reset}>
          <RotateCcw size={16} aria-hidden="true" />
          Reset
        </button>
      </div>

      <div className="stock-table" aria-label="Stock buy lots">
        <div className="stock-row is-heading">
          <span>Lot</span>
          <span>Shares</span>
          <span>Buy price</span>
          <span>Fee</span>
          <span>Lot cost</span>
          <span></span>
        </div>

        {lots.map((lot, index) => (
          <div className="stock-row" key={lot.id}>
            <strong>{index + 1}</strong>
            <label>
              <span>Shares lot {index + 1}</span>
              <input
                aria-label={`Shares lot ${index + 1}`}
                inputMode="decimal"
                min="0"
                type="number"
                value={lot.shares}
                onChange={(event) => updateLot(lot.id, "shares", event.target.value)}
              />
            </label>
            <label>
              <span>Buy price lot {index + 1}</span>
              <input
                aria-label={`Buy price lot ${index + 1}`}
                inputMode="decimal"
                min="0"
                type="number"
                value={lot.price}
                onChange={(event) => updateLot(lot.id, "price", event.target.value)}
              />
            </label>
            <label>
              <span>Fee lot {index + 1}</span>
              <input
                aria-label={`Fee lot ${index + 1}`}
                inputMode="decimal"
                min="0"
                type="number"
                value={lot.fee}
                onChange={(event) => updateLot(lot.id, "fee", event.target.value)}
              />
            </label>
            <code>{currency.format(totals.rows[index]?.cost ?? 0)}</code>
            <button
              type="button"
              className="icon-button"
              title={`Remove lot ${index + 1}`}
              aria-label={`Remove lot ${index + 1}`}
              disabled={lots.length === 1}
              onClick={() => removeLot(lot.id)}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <section className="summary-grid" aria-label="Stock average summary">
        <div className="summary-item">
          <span>Total shares</span>
          <strong>{quantity.format(totals.totalShares)}</strong>
        </div>
        <div className="summary-item">
          <span>Total cost</span>
          <strong>{currency.format(totals.totalCost)}</strong>
        </div>
        <div className="summary-item">
          <span>Average price</span>
          <strong>{currency.format(totals.averagePrice)}</strong>
        </div>
        <div className="summary-item">
          <span>Total fees</span>
          <strong>{currency.format(totals.totalFees)}</strong>
        </div>
      </section>

      <footer className="tool-footer">
        <p className="status">
          {totals.totalShares > 0 ? "Ready" : "Enter at least one share quantity"}
        </p>
      </footer>
    </div>
  );
}
