import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Lot = {
  id: number;
  shares: string;
  sharesLocked: boolean;
  price: string;
  costBasis: string;
};

const defaultLots: Lot[] = [
  { id: 1, shares: "10", sharesLocked: true, price: "100", costBasis: "1000" },
  { id: 2, shares: "5", sharesLocked: true, price: "120", costBasis: "600" }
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

function formatInputNumber(value: number) {
  if (!Number.isFinite(value)) return "";
  return Number(value.toFixed(8)).toString();
}

function costBasisFor(shares: string, price: string) {
  if (shares === "" || price === "") return "";
  return formatInputNumber(parsePositive(shares) * parsePositive(price));
}

function makeLot(id: number): Lot {
  return { id, shares: "", sharesLocked: false, price: "", costBasis: "" };
}

export default function StockAverageTool() {
  const [lots, setLots] = useState(defaultLots);
  const [nextId, setNextId] = useState(3);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  const totals = useMemo(() => {
    const rows = lots.map((lot) => {
      const shares = parsePositive(lot.shares);
      const price = parsePositive(lot.price);
      const cost = parsePositive(lot.costBasis);

      return { shares, price, cost };
    });

    const totalShares = rows.reduce((sum, row) => sum + row.shares, 0);
    const totalCost = rows.reduce((sum, row) => sum + row.cost, 0);

    return {
      rows,
      totalShares,
      totalCost,
      averagePrice: totalShares > 0 ? totalCost / totalShares : 0
    };
  }, [lots]);

  function updateShares(id: number, shares: string) {
    setLots((current) => current.map((lot) => {
      if (lot.id !== id) return lot;
      return {
        ...lot,
        shares,
        sharesLocked: shares !== "",
        costBasis: costBasisFor(shares, lot.price)
      };
    }));
  }

  function updatePrice(id: number, price: string) {
    setLots((current) => current.map((lot) => {
      if (lot.id !== id) return lot;

      if (!lot.sharesLocked && lot.costBasis !== "" && parsePositive(price) > 0) {
        return {
          ...lot,
          price,
          shares: formatInputNumber(parsePositive(lot.costBasis) / parsePositive(price))
        };
      }

      return { ...lot, price, costBasis: costBasisFor(lot.shares, price) };
    }));
  }

  function updateCostBasis(id: number, costBasis: string) {
    setLots((current) => current.map((lot) => {
      if (lot.id !== id) return lot;

      const shares = parsePositive(lot.shares);
      const price = parsePositive(lot.price);

      if (!lot.sharesLocked && price > 0) {
        return {
          ...lot,
          costBasis,
          shares: formatInputNumber(parsePositive(costBasis) / price)
        };
      }

      if (shares > 0) {
        return {
          ...lot,
          costBasis,
          price: formatInputNumber(parsePositive(costBasis) / shares)
        };
      }

      return { ...lot, costBasis };
    }));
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
    <div className="tool-panel" data-tool-ready={isHydrated ? "true" : "false"}>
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
          <span>Cost basis</span>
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
                onChange={(event) => updateShares(lot.id, event.target.value)}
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
                onChange={(event) => updatePrice(lot.id, event.target.value)}
              />
            </label>
            <label>
              <span>Cost basis lot {index + 1}</span>
              <input
                aria-label={`Cost basis lot ${index + 1}`}
                inputMode="decimal"
                min="0"
                type="number"
                value={lot.costBasis}
                onChange={(event) => updateCostBasis(lot.id, event.target.value)}
              />
            </label>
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
          <span>Total cost basis</span>
          <strong>{currency.format(totals.totalCost)}</strong>
        </div>
        <div className="summary-item">
          <span>Average price</span>
          <strong>{currency.format(totals.averagePrice)}</strong>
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
