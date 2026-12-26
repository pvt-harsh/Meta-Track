import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cardData } from "../../lib/heroData";
import { getHeroCoins } from "../../services/cryptoApi";

const COIN_IDS = { BTC: "bitcoin", ETH: "ethereum", SOL: "solana", BNB: "binancecoin", XRP: "ripple", ADA: "cardano", DOGE: "dogecoin", AVAX: "avalanche-2", DOT: "polkadot", LINK: "chainlink", GRAM: "the-open-network", LTC: "litecoin", ATOM: "cosmos", NEAR: "near", ARB: "arbitrum", OP: "optimism", SUI: "sui", APT: "aptos", INJ: "injective-protocol", TIA: "celestia" };


const ASSETS = [
  { s: "BTC", h: 33 }, { s: "ETH", h: 232 }, { s: "SOL", h: 275 }, { s: "BNB", h: 46 },
  { s: "XRP", h: 205 }, { s: "ADA", h: 218 }, { s: "DOGE", h: 42 }, { s: "AVAX", h: 355 },
  { s: "DOT", h: 322 }, { s: "LINK", h: 222 }, { s: "GRAM", h: 200 }, { s: "LTC", h: 210 },
  { s: "ATOM", h: 255 }, { s: "NEAR", h: 160 }, { s: "ARB", h: 208 }, { s: "OP", h: 352 },
  { s: "SUI", h: 195 }, { s: "APT", h: 150 }, { s: "INJ", h: 188 }, { s: "TIA", h: 285 },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - t) ** 3;

function buildSpecs({ count, images, mobile }) {
  const rnd = mulberry32(20261009);
  const particles = [];
  const cards = [];
  for (let i = 0; i < count; i++) {
    const z = Math.pow(rnd(), 0.8);                       
    const asset = ASSETS[Math.floor(rnd() * ASSETS.length)];
    const thumb = rnd() < 0.2;
    const base = thumb ? 30 + rnd() * 18 : 74 + rnd() * 62;
    const w = Math.round(base * (0.55 + z * 0.9));
    const ratio = thumb ? 1 : [0.78, 1, 1.28][Math.floor(rnd() * 3)];
    const h = Math.round(w * ratio);
    const side = rnd() < 0.5 ? 0 : Math.PI;
    const th0 = rnd() < 0.78 ? side + (rnd() + rnd() + rnd() - 1.5) * 1.15 : rnd() * Math.PI * 2;
    rnd();
    const variant = thumb ? "chip" : ["art", "price", "chart"][Math.floor(rnd() * 3)];
    const image = images?.length ? images[i % images.length] : null;
    for (let n = 0; n < 15; n++) rnd(); // unused draws that keep the card layout exactly as designed
    const card = { id: i, w, h, z, asset, variant, image, thumb };
    cards.push(card);
    const om = (0.10 + rnd() * 0.07) * (0.55 + z * 0.95);  
    const trail = !mobile && z > 0.62 && rnd() < 0.7 ? 3 : 0;
    const common = {
      th0, om, rs: 0.6 + rnd() * 0.5, ra: 0.05 + rnd() * 0.07, rp: rnd() * 6.28, rr: 0.05 + rnd() * 0.08,
      r0: (rnd() - 0.5) * 70, sp: (rnd() - 0.5) * 9, tx: (rnd() - 0.5) * 30, ty: (rnd() - 0.5) * 36,
      par: 10 + z * 30, w, h, op: 0.32 + z * 0.68,
    };
    particles.push({ ...common, card: i, lag: 0, k: 0 });
    for (let k = 1; k <= trail; k++) particles.push({ ...common, card: i, lag: k * 0.34, k, op: common.op * (0.34 / k) });
  }
  return { cards, particles };
}

const Face = memo(function Face({ c, d }) {
  const style = { "--h": c.asset.h };
  if (c.image) return <span className="oc-face oc-photo" style={{ backgroundImage: `url(${c.image})` }} />;
  if (c.variant === "chip") {
    return <span className="oc-face oc-chip" style={style}><b>{c.asset.s.slice(0, 4)}</b></span>;
  }
  return (
    <span className={`oc-face oc-${c.variant}`} style={style}>
      {c.variant === "art" && <i className="oc-glyph">{c.asset.s[0]}</i>}
      <span className="oc-meta"><b>{c.asset.s}</b>{d && <em className={d.up ? "up" : "down"}>{d.up ? "+" : ""}{d.change}%</em>}</span>
      {c.variant !== "art" && d?.spark && (
        <svg className="oc-spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={d.spark} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </span>
  );
});

export default function OrbitHero({ play = true, cardCount, speed = 1, images, accentColor, children, className = "" }) {
  const root = useRef(null);
  const els = useRef([]);
  const moved = useRef(0); // how far the pointer travelled, to tell a tap from a drag
  const navigate = useNavigate();
  const [market, setMarket] = useState({});
  useEffect(() => {
    let on = true;
    getHeroCoins(Object.values(COIN_IDS))
      .then((rows) => on && setMarket(Object.fromEntries(rows.map((r) => [r.id, cardData(r)]))))
      .catch(() => {}); // no data: cards show the coin name only, never made-up numbers
    return () => { on = false; };
  }, []);
  const live = useRef({ play, speed });
  live.current = { play, speed };

  const mobile = typeof window !== "undefined" && window.matchMedia?.("(max-width: 720px)").matches;
  const count = cardCount ?? (mobile ? 24 : 44);
  const { cards, particles } = useMemo(() => buildSpecs({ count, images, mobile }), [count, images, mobile]);

  useEffect(() => {
    const host = root.current;
    if (!host) return undefined;
    const size = { W: 1, H: 1, hw: 1, hh: 1, cy: 0 };
    const mouse = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let t = 14;                 
    let introAt = null;
    let ip = 0;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    let spin = 0, drag = null, hover = false;
    // Angle of the pointer around the hero's centre, so dragging feels like turning a wheel.
    const angle = (e) => { const r = host.getBoundingClientRect(); return Math.atan2((e.clientY - r.top - r.height / 2) / r.height, (e.clientX - r.left - r.width / 2) / r.width); };
    const onDown = (e) => {
      if (e.button) return;
      drag = { a: angle(e), x: e.clientX, y: e.clientY, at: performance.now() };
      moved.current = 0;
      spin = 0;
    };
    const onUp = (e) => {
      if (drag && performance.now() - drag.at > 100) spin = 0;
      drag = null;
      if (e.pointerType === "touch") hover = false;
    };
    const onOver = (e) => { hover = Boolean(e.target.closest(".oc:not(.oc-ghost)")); };
    const onLeave = () => { hover = false; };

    const reduced = () => {
      const m = document.documentElement.dataset.motion;
      return m === "reduced" || (m !== "full" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    };

    function measure() {
      const r = host.getBoundingClientRect();
      size.W = r.width; size.H = r.height;
      const tr = host.querySelector("[data-orbit-text]")?.getBoundingClientRect();
      if (tr) {
        size.hw = tr.width / 2 + 28;
        size.hh = tr.height / 2 + 36;
        size.cy = tr.top + tr.height / 2 - (r.top + r.height / 2);
      }
    }

    function render() {
      const { W, H, hw, hh, cy } = size;
      const RX = W * 0.56, RY = H * 0.54;
      const rf = 0.22 + 0.78 * ip;
      const px = cur.x, py = cur.y;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const el = els.current[i];
        if (!el) continue;
        const tt = t - p.lag;
        const th = p.th0 + p.om * tt - (1 - ip) * 1.5;
        const rr = p.rs * (1 + p.ra * Math.sin(p.rp + tt * p.rr)) * rf;
        const x = Math.cos(th) * RX * rr + -px * p.par * 2;
        const y = Math.sin(th) * RY * rr + -py * p.par * 2;
        const d = Math.max(Math.abs(x) / hw, Math.abs(y - cy) / hh);
        const fade = smooth(0.72, 1.12, d);
        const o = p.op * fade * ip;
        if (o < 0.004) { 
          if (el.style.opacity !== "0") el.style.opacity = "0";
          continue;
        }
        el.style.transform = `translate3d(${(x - p.w / 2).toFixed(1)}px,${(y - p.h / 2).toFixed(1)}px,0) rotateX(${(p.tx + Math.sin(tt * 0.35 + p.rp) * 9).toFixed(1)}deg) rotateY(${(p.ty + Math.cos(tt * 0.3 + p.rp) * 9).toFixed(1)}deg) rotateZ(${(p.r0 + p.sp * tt).toFixed(1)}deg)`;
        el.style.opacity = o.toFixed(3);
      }
    }

    function start() {
      if (raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { play: go, speed: sp } = live.current;
      if (go && introAt == null) introAt = now;
      ip = introAt == null ? 0 : easeOut(clamp((now - introAt) / 2000, 0, 1));
      if (!drag) {
        t += dt * (sp * (hover ? 0.08 : 1) + spin); // slow down under the pointer so a card is easy to catch
        spin *= Math.pow(0.04, dt);
      }
      if (introAt == null) return; 
      const k = 1 - Math.pow(1 - 0.08, dt * 60);       
      cur.x += (mouse.x - cur.x) * k;
      cur.y += (mouse.y - cur.y) * k;
      render();
    }

    function onMove(e) {
      if (drag) {
        const a = angle(e);
        const d = clamp(Math.atan2(Math.sin(a - drag.a), Math.cos(a - drag.a)), -0.2, 0.2) / 0.14;
        const now = performance.now();
        spin = clamp(d / (Math.max(8, now - drag.at) / 1000), -40, 40);
        t += d;
        drag.a = a;
        drag.at = now;
        moved.current = Math.max(moved.current, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
      }
      mouse.x = e.clientX / window.innerWidth - 0.5;
      mouse.y = e.clientY / window.innerHeight - 0.5;
    }
    function onTilt(e) {
      if (e.gamma == null) return;
      mouse.x = clamp(e.gamma / 45, -0.5, 0.5);
      mouse.y = clamp(((e.beta ?? 45) - 45) / 60, -0.5, 0.5);
    }

    measure();
    const ro = new ResizeObserver(() => { measure(); if (reduced()) render(); });
    ro.observe(host);
    const textEl = host.querySelector("[data-orbit-text]");
    if (textEl) ro.observe(textEl);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      host.closest(".lp-hero")?.classList.toggle("is-off", !visible);
      if (reduced()) return;
      if (visible) start(); else stop();
    }, { threshold: 0 });
    io.observe(host);

    if (reduced()) {
      ip = 1; t = 14; render();
      return () => { ro.disconnect(); io.disconnect(); };
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointerover", onOver);
    host.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    start();
    return () => {
      stop();
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointerover", onOver);
      host.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("visibilitychange", onVisibility);
      ro.disconnect(); io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onTilt);
    };
  }, [particles]);

  return (
    <div className={`orbit-hero ${className}`} ref={root} style={accentColor ? { "--orbit-glow": accentColor } : undefined}>
      <div className="orbit-glow" aria-hidden="true" />
      <div className="orbit-stars" aria-hidden="true" />
      <div className="orbit-layer" aria-hidden="true">
        {particles.map((p, i) => {
          const c = cards[p.card];
          const blur = p.k === 0 ? Math.max(0, (0.55 - c.z) * 5.5) : 1.2 + p.k * 0.9;
          return (
            <span key={i} ref={(el) => { els.current[i] = el; }}
              className={`oc ${p.k ? "oc-ghost" : ""}`}
              onClick={p.k ? undefined : (e) => { if (moved.current < 8 && Number(e.currentTarget.style.opacity) > 0.2) navigate(`/coin/${COIN_IDS[c.asset.s]}`); }}
              style={{ width: p.w, height: p.h, "--w": `${p.w}px`, "--h": c.asset.h, zIndex: Math.round(c.z * 100), opacity: 0 }}>
              <span className="oc-body" style={blur > 0.2 ? { filter: `blur(${blur.toFixed(1)}px)` } : undefined}>{p.k === 0 && <Face c={c} d={market[COIN_IDS[c.asset.s]]} />}</span>
            </span>
          );
        })}
      </div>
      <div className="orbit-content">{children}</div>
    </div>
  );
}
