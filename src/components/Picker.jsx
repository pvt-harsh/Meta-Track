import { useEffect, useRef, useState } from "react";
import CoinLogo from "./CoinLogo";

const GLYPH = { aed: "د.إ", zar: "R" };

export function Mark({ item, size = 24 }) {
  if (item.coin) return <CoinLogo coin={item.coin} size={size} />;
  const g = GLYPH[item.code] || item.symbol;
  return <span className="pick-sign" style={{ width: size, height: size, fontSize: size * (g.length > 1 ? 0.4 : 0.58) }} aria-hidden="true">{g}</span>;
}

/** Searchable list of currencies and coins, each with its symbol or logo. */
export default function Picker({ id, value, onChange, coins, money = [], disabled }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("crypto");
  const [at, setAt] = useState(0);
  const [place, setPlace] = useState({ up: true, height: 260 });
  const root = useRef(null);
  const btn = useRef(null);
  const cash = money.map((m) => ({ key: `fiat:${m.code}`, name: m.label, tag: m.code.toUpperCase(), code: m.code, symbol: m.symbol }));
  const all = [...cash, ...coins.map((c) => ({ key: c.id, name: c.name, tag: c.symbol.toUpperCase(), coin: c }))];
  const current = all.find((i) => i.key === value);
  const term = q.trim().toLowerCase();
  const rows = all.filter((i) => (term ? `${i.name} ${i.tag}`.toLowerCase().includes(term) : (tab === "money") === !i.coin)).slice(0, 250);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!root.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => { if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" }); }, [open, at, id]);

  // Opens upward. Only when there is no room above (the top of a dialog) does it open downward.
  const measure = () => {
    const r = btn.current.getBoundingClientRect();
    const dialog = btn.current.closest('[role="dialog"]');
    const edge = dialog ? dialog.getBoundingClientRect().top : document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0;
    const room = r.top - Math.max(0, edge);
    const up = room >= 240 || room > window.innerHeight - r.bottom;
    setPlace({ up, height: up ? Math.min(260, Math.max(110, room - 130)) : 260 });
  };

  const show = () => { measure(); setQ(""); setAt(0); setTab(value?.startsWith("fiat:") ? "money" : "crypto"); setOpen(!open); };
  const close = () => { setOpen(false); btn.current.focus(); };
  const pick = (item) => { onChange(item.key); close(); };
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(at + 1, rows.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (rows[at]) pick(rows[at]); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div className="pick" ref={root}>
      <button type="button" id={id} ref={btn} className="pick-btn" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} onClick={show}>
        {current ? <><Mark item={current} /><span>{current.name}</span><i>{current.tag}</i></> : <span>Select an asset</span>}
        <b aria-hidden="true">▾</b>
      </button>
      {open && (
        <div className={`pick-panel ${place.up ? "up" : ""}`}>
          <input autoFocus value={q} placeholder="Search name or code" aria-label="Search" aria-activedescendant={`${id}-${at}`} onKeyDown={onKey} onChange={(e) => { setQ(e.target.value); setAt(0); }} />
          {cash.length > 0 && !term && (
            <div className="pick-tabs">
              {[["money", "Currencies"], ["crypto", "Crypto"]].map(([k, label]) => <button type="button" key={k} aria-pressed={tab === k} onClick={() => { setTab(k); setAt(0); }}>{label}</button>)}
            </div>
          )}
          <div className="pick-list" role="listbox" style={{ maxHeight: place.height }}>
            {rows.map((item, n) => (
              <button type="button" role="option" tabIndex={-1} id={`${id}-${n}`} key={item.key} aria-selected={item.key === value} className={`pick-row ${n === at ? "on" : ""}`} onMouseEnter={() => setAt(n)} onClick={() => pick(item)}>
                <Mark item={item} /><span>{item.name}</span><i>{item.tag}</i>
              </button>
            ))}
            {!rows.length && <p className="muted">No match.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
