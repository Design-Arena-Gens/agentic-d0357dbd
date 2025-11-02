'use client';

import { useEffect, useMemo, useState } from 'react';

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(value || 0);
}

function startOfMonthIso(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getLastNMonths(n) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleString(undefined, { month: 'short' }) + ' ' + String(d.getFullYear()).slice(2) });
  }
  return out;
}

const STORAGE_KEY = 'expense-tracker:v1:items';

export default function Page() {
  const [expenses, setExpenses] = useState([]);
  const [isHydrated, setIsHydrated] = useState(false);

  // Form state
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('General');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');

  // Filters
  const [filterMonth, setFilterMonth] = useState(() => startOfMonthIso(new Date()));
  const [filterCategory, setFilterCategory] = useState('All');
  const [query, setQuery] = useState('');

  // Hydrate from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setExpenses(parsed);
        }
      }
    } catch {}
    setIsHydrated(true);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
    } catch {}
  }, [expenses, isHydrated]);

  const categories = useMemo(() => {
    const set = new Set(expenses.map((e) => e.category));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [expenses]);

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      const monthMatch = startOfMonthIso(e.date) === filterMonth;
      const catMatch = filterCategory === 'All' || e.category === filterCategory;
      const q = query.trim().toLowerCase();
      const qMatch = !q || e.note.toLowerCase().includes(q) || e.category.toLowerCase().includes(q);
      return monthMatch && catMatch && qMatch;
    });
  }, [expenses, filterMonth, filterCategory, query]);

  const totals = useMemo(() => {
    const totalAll = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const totalMonth = expenses
      .filter((e) => startOfMonthIso(e.date) === filterMonth)
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
    return { totalAll, totalMonth };
  }, [expenses, filterMonth]);

  const chartData = useMemo(() => {
    const months = getLastNMonths(6);
    const map = new Map(months.map((m) => [m.key, 0]));
    for (const e of expenses) {
      const key = startOfMonthIso(e.date);
      if (map.has(key)) {
        map.set(key, map.get(key) + Number(e.amount || 0));
      }
    }
    const arr = months.map((m) => ({ ...m, total: map.get(m.key) || 0 }));
    const max = arr.reduce((mx, r) => Math.max(mx, r.total), 0);
    return { rows: arr, max };
  }, [expenses]);

  function handleAddExpense(event) {
    event.preventDefault();
    const value = parseFloat(amount);
    if (!isFinite(value) || value <= 0) return;
    const next = {
      id: generateId(),
      amount: value,
      category: category.trim() || 'General',
      date,
      note: note.trim(),
    };
    setExpenses((prev) => [next, ...prev]);
    setAmount('');
    setNote('');
  }

  function handleDelete(id) {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }

  return (
    <main className="container">
      <header className="header">
        <h1>Expense Tracker</h1>
        <p className="sub">Fast, simple, private (stored in your browser)</p>
      </header>

      <section className="card">
        <form className="form" onSubmit={handleAddExpense}>
          <div className="field">
            <label>Amount</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
            />
          </div>
          <div className="field">
            <label>Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Groceries"
              list="category-list"
            />
            <datalist id="category-list">
              {Array.from(new Set(expenses.map((e) => e.category))).map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div className="field">
            <label>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field grow">
            <label>Note</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="actions">
            <button type="submit" className="primary">Add</button>
          </div>
        </form>
      </section>

      <section className="grid">
        <div className="card">
          <h2>Overview</h2>
          <div className="stats">
            <div className="stat">
              <div className="stat-label">This Month</div>
              <div className="stat-value">{formatCurrency(totals.totalMonth)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">All Time</div>
              <div className="stat-value">{formatCurrency(totals.totalAll)}</div>
            </div>
          </div>
          <MiniBarChart data={chartData} />
        </div>

        <div className="card">
          <h2>Expenses</h2>
          <div className="filters">
            <div className="field">
              <label>Month</label>
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Category</label>
              <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field grow">
              <label>Search</label>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find by note or category"
              />
            </div>
          </div>

          <ExpenseTable items={filtered} onDelete={handleDelete} />
        </div>
      </section>

      <footer className="footer">
        <span>Made with Next.js. Your data never leaves your browser.</span>
      </footer>
    </main>
  );
}

function ExpenseTable({ items, onDelete }) {
  if (!items.length) {
    return <div className="empty">No expenses found for the current filters.</div>;
  }
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Category</th>
            <th>Note</th>
            <th className="num">Amount</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((e) => (
            <tr key={e.id}>
              <td>{new Date(e.date).toLocaleDateString()}</td>
              <td>{e.category}</td>
              <td className="note">{e.note || '?'}</td>
              <td className="num">{formatCurrency(e.amount)}</td>
              <td className="actions-cell">
                <button className="danger" onClick={() => onDelete(e.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MiniBarChart({ data }) {
  const height = 120;
  const barGap = 12;
  const barWidth = 28;
  const max = data.max || 1;
  const totalWidth = data.rows.length * (barWidth + barGap) + barGap;

  return (
    <div className="chart">
      <svg width={totalWidth} height={height} role="img" aria-label="Spending last 6 months">
        {data.rows.map((row, i) => {
          const h = Math.round((row.total / max) * (height - 24));
          const x = barGap + i * (barWidth + barGap);
          const y = height - h - 20;
          return (
            <g key={row.key}>
              <rect x={x} y={y} width={barWidth} height={h} rx={6} className="bar" />
              <text x={x + barWidth / 2} y={height - 6} textAnchor="middle" className="chart-label">
                {row.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
