"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";

/*
  MOTION KIT: the same one Moko v1 uses.
  curves: arrive = ease-out (.16,1,.3,1) · leave = ease-in (.7,0,.84,0) · logo (.22,1,.36,1) · panel (.25,.9,.25,1)
  times : instant 100 · state 250 · layout 400 · lists stagger 50 ms, capped at 500 ms
  text  : blur-and-lift in · pops use back.out(2) · counters power2.out
  wipe  : a terracotta sheet in power3.in .24 + out power3.out .3, the logo runs across · one flash frame on big moments
  life  : nothing sits still for long: the logo hovers 6px/3s, big numbers breathe 1 to 1.015
  pages : the logo goes to the incoming edge and pulls the new content in; 8 directions, never the same twice in a row
  Everything is attached from here by watching the DOM, so screens stay plain markup.
*/

export function PlateMark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden>
      <circle cx="15" cy="15" r="14" fill="#e5a93b" stroke="#1f1916" strokeWidth="1.8" />
      <circle cx="15" cy="15" r="9.5" fill="none" stroke="#1f1916" strokeWidth="1.4" />
      <circle cx="15" cy="15" r="3" fill="#1f1916" />
    </svg>
  );
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const SIZE = 44;
const DIRS = [
  { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 },
  { x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 },
];
// things that arrive with the blur-lift
const ARRIVE = ".panel, .panel-flat, .panel-ink, .dialog, .choice, .toast";
// things that answer a press with the collapsing shadow
const PRESS = ".btn, .choice, .chip, .tab, .setbox, .pill-tab, .cal-cell";

export default function Motion() {
  const router = useRouter();
  const pathname = usePathname();

  // route finished changing: let a pending wipe finish
  useEffect(() => {
    window.dispatchEvent(new Event("kilo:route"));
  }, [pathname]);

  useEffect(() => {
    gsap.registerPlugin(CustomEase);
    const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const D = (s: number) => (RM ? 0 : s);
    const E = {
      out: CustomEase.create("kout", ".16,1,.3,1"),
      in: CustomEase.create("kin", ".7,0,.84,0"),
      panel: CustomEase.create("kpanel", ".25,.9,.25,1"),
    };
    const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
    const anchorEl = $("#fx-anchor");
    const wipe = $("#fx-wipe");
    const flashEl = $("#fx-flash");
    const coinLayer = $("#fx-coins");

    /* ---------- the logo companion ---------- */
    let home = { x: 16, y: 8 };
    let pos = { ...home };
    let cur: Animation | null = null;
    let homeTimer: number | undefined;
    const place = (p: { x: number; y: number }) => {
      anchorEl.style.transform = `translate(${p.x}px,${p.y}px)`;
      pos = { x: p.x, y: p.y };
    };
    const measureHome = () => {
      const slot = document.getElementById("logo-slot");
      if (!slot) return;
      const r = slot.getBoundingClientRect();
      home = { x: r.left + r.width / 2 - SIZE / 2, y: r.top + r.height / 2 - SIZE / 2 };
      if (!cur) place(home);
      anchorEl.style.opacity = "1";
    };
    const bob = RM
      ? null
      : anchorEl.firstElementChild!.animate(
          [{ transform: "translateY(-6px)" }, { transform: "translateY(6px)" }, { transform: "translateY(-6px)" }],
          { duration: 3000, iterations: Infinity, easing: "ease-in-out" },
        );
    const flyTo = (x: number, y: number, dur = 450) => {
      if (RM) { place({ x, y }); return Promise.resolve(); }
      cur?.cancel();
      const s = pos, dx = x - s.x, dy = y - s.y;
      const mx = s.x + dx / 2 - dy * 0.18, my = s.y + dy / 2 + dx * 0.18 - 30;
      const bank = Math.max(-12, Math.min(12, dx * 0.03));
      const a = anchorEl.animate(
        [
          { transform: `translate(${s.x}px,${s.y}px) rotate(0deg)`, offset: 0 },
          { transform: `translate(${mx}px,${my}px) rotate(${bank}deg)`, offset: 0.5 },
          { transform: `translate(${x}px,${y}px) rotate(0deg)`, offset: 1 },
        ],
        { duration: dur, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" },
      );
      cur = a;
      return a.finished.then(() => { place({ x, y }); a.cancel(); cur = null; }).catch(() => {});
    };
    const goHome = (d = 1200) => {
      window.clearTimeout(homeTimer);
      homeTimer = window.setTimeout(() => flyTo(home.x, home.y, 450), d);
    };
    const pop = (big = false) => {
      if (RM) return;
      const tr = anchorEl.style.transform, k = big ? 1.3 : 1.12;
      anchorEl.animate(
        [{ transform: `${tr} scale(1)` }, { transform: `${tr} scale(${k}) rotate(${big ? -8 : 0}deg)` }, { transform: `${tr} scale(1)` }],
        { duration: big ? 400 : 250, easing: "cubic-bezier(.16,1,.3,1)" },
      );
    };
    const visit = (target: Element, big = false) => {
      window.clearTimeout(homeTimer);
      const r = target.getBoundingClientRect();
      let x = Math.max(4, r.left - SIZE - 6), y = r.top + r.height / 2 - SIZE * 0.36;
      if (r.left - SIZE - 6 < 4) { x = r.right - SIZE / 2; y = r.top - SIZE * 0.6; }
      return flyTo(x, y, 450).then(() => { pop(big); goHome(); });
    };
    const toEdge = (d: { x: number; y: number }) => {
      window.clearTimeout(homeTimer);
      const W = window.innerWidth, H = window.innerHeight;
      flyTo(d.x < 0 ? 12 : d.x > 0 ? W - SIZE - 12 : W / 2 - SIZE / 2, d.y < 0 ? 84 : d.y > 0 ? H - SIZE - 24 : H / 2, 350).then(() => goHome(500));
    };
    /* the logo runs across the screen pulling the wipe sheet (0.55 s), then goes home */
    const run = () => {
      if (RM) return;
      window.clearTimeout(homeTimer);
      cur?.cancel();
      const y = window.innerHeight * 0.42;
      const a = anchorEl.animate(
        [
          { transform: `translate(-90px,${y}px) rotate(-12deg)` },
          { transform: `translate(${window.innerWidth + 40}px,${y}px) rotate(10deg)` },
        ],
        { duration: 550, easing: "cubic-bezier(.45,0,.55,1)" },
      );
      cur = a;
      a.onfinish = () => { cur = null; place(home); };
    };

    /* ---------- arrive: blur-lift in, lists staggered 50 ms (500 ms max) ---------- */
    const liftIn = (els: Element[], { delay = 0, y = 34 }: { delay?: number; y?: number } = {}) => {
      if (!els.length) return;
      const st = Math.min(0.05, 0.5 / Math.max(1, els.length));
      gsap.fromTo(
        els,
        { opacity: 0, y: RM ? 0 : y, scale: 0.97, filter: RM ? "none" : "blur(14px)" },
        { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: D(0.5), ease: E.out, stagger: st, delay, clearProps: "filter,transform,opacity" },
      );
    };
    const slideIn = (els: Element[], d: { x: number; y: number }, delay = 0) => {
      if (!els.length) return;
      const st = Math.min(0.05, 0.5 / Math.max(1, els.length));
      gsap.fromTo(
        els,
        { opacity: 0, x: RM ? 0 : d.x * 70, y: RM ? 0 : d.y * 50, filter: RM ? "none" : "blur(10px)" },
        { opacity: 1, x: 0, y: 0, filter: "blur(0px)", duration: D(0.4), ease: E.out, stagger: st, delay, clearProps: "filter,transform,opacity" },
      );
    };

    /* ---------- counters (power2.out); edits the existing text node so React keeps control ---------- */
    const countUp = (el: HTMLElement) => {
      if (RM || el.childNodes.length !== 1 || el.firstChild!.nodeType !== 3) return;
      const node = el.firstChild as Text;
      const orig = node.nodeValue ?? "";
      const m = orig.match(/^(\D*?)(\d[\d,]*)(\D*)$/);
      if (!m) return;
      const to = parseInt(m[2].replace(/,/g, ""), 10);
      if (!(to >= 2)) return;
      const commas = m[2].includes(",");
      const fmt = (n: number) => (commas ? n.toLocaleString("en-IN") : String(n));
      const o = { v: 0 };
      let last = "";
      const tw = gsap.to(o, {
        v: to, duration: 0.8, ease: "power2.out",
        onUpdate: () => {
          if (last && node.nodeValue !== last) { tw.kill(); return; }
          last = m[1] + fmt(Math.round(o.v)) + m[3];
          node.nodeValue = last;
        },
        onComplete: () => { if (node.nodeValue === last) node.nodeValue = orig; },
      });
    };
    const breathe = (el: HTMLElement) => {
      if (RM) return;
      const tw = gsap.to(el, {
        scale: 1.015, duration: 2.4, yoyo: true, repeat: -1, ease: "sine.inOut", delay: 0.9,
        onRepeat: () => { if (!el.isConnected) tw.kill(); },
      });
    };

    /* ---------- coins: burst from the thing that earned them to the logo, arc by two offset eases ---------- */
    const coins = (from: Element, n = 5) => {
      if (RM) return;
      const fr = from.getBoundingClientRect();
      const sx = fr.left + fr.width / 2 - 8, sy = fr.top + fr.height / 2 - 8;
      const tx = home.x + SIZE / 2 - 8, ty = home.y + SIZE / 2 - 8;
      for (let j = 0; j < n; j++) {
        const c = document.createElement("i");
        coinLayer.appendChild(c);
        gsap.set(c, { x: sx, y: sy, scale: 0 });
        const dl = j * 0.05;
        gsap.to(c, { scale: 1, duration: 0.2, delay: dl, ease: "back.out(2)" });
        gsap.to(c, { x: tx, duration: 0.7, delay: dl, ease: "power1.in" });
        gsap.to(c, {
          y: ty, duration: 0.7, delay: dl, ease: "power3.out",
          onComplete: () => { c.remove(); if (j === n - 1) pop(); },
        });
      }
    };
    const flash = () => {
      if (RM) return;
      gsap.fromTo(flashEl, { opacity: 0.8 }, { opacity: 0, duration: 0.18, ease: "power1.out" });
    };

    /* ---------- watch the DOM: everything that mounts arrives with the kit ---------- */
    let dirIdx = 0;
    let tabDir: { d: { x: number; y: number }; t: number } | null = null;
    let enterDelay = 0;
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        liftIn([e.target], { y: 24 });
      });
    }, { threshold: 0.12 });

    const batch = new Set<Element>();
    let scheduled = false;
    const flushBatch = () => {
      scheduled = false;
      const all = [...batch].filter((el) => el.isConnected);
      batch.clear();
      // drop anything whose ancestor is also arriving: it comes in with it
      const set = new Set(all);
      const tops = all.filter((el) => { let p = el.parentElement; while (p) { if (set.has(p)) return false; p = p.parentElement; } return true; });
      const toasts = tops.filter((el) => el.classList.contains("toast"));
      const dialogs = tops.filter((el) => el.classList.contains("dialog"));
      const rest = tops.filter((el) => !el.classList.contains("toast") && !el.classList.contains("dialog"));

      toasts.forEach((t) => {
        gsap.fromTo(t, { opacity: 0, y: RM ? 0 : 20, filter: RM ? "none" : "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: D(0.4), ease: E.out, clearProps: "filter,transform,opacity" });
        coins(t, 5);
      });
      dialogs.forEach((d) => {
        const ov = d.parentElement;
        if (ov) gsap.fromTo(ov, { backgroundColor: "rgba(31,25,22,0)" }, { backgroundColor: "rgba(31,25,22,.5)", duration: D(0.25), clearProps: "backgroundColor" });
        gsap.fromTo(d, { yPercent: RM ? 0 : 105 }, { yPercent: 0, duration: D(0.4), ease: E.panel, clearProps: "transform" });
      });

      // above the fold arrives now; below the fold arrives when scrolled to
      const vh = window.innerHeight;
      const now: Element[] = [], later: Element[] = [];
      rest.forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        (el.getBoundingClientRect().top > vh - 20 ? later : now).push(el);
      });
      if (now.length) {
        if (tabDir && performance.now() - tabDir.t < 700) { slideIn(now, tabDir.d); tabDir = null; }
        else liftIn(now, { delay: enterDelay });
      }
      later.forEach((el) => { gsap.set(el, { opacity: 0 }); io.observe(el); });
      enterDelay = 0;
    };
    const queue = (el: Element) => {
      batch.add(el);
      if (!scheduled) { scheduled = true; requestAnimationFrame(flushBatch); }
    };
    const scan = (n: Node) => {
      if (!(n instanceof HTMLElement)) return;
      if (n.matches(ARRIVE)) queue(n);
      n.querySelectorAll<HTMLElement>(ARRIVE).forEach(queue);
      if (n.matches(".num, .big-num")) countUp(n);
      n.querySelectorAll<HTMLElement>(".num, .big-num").forEach(countUp);
      if (n.matches(".big-num")) breathe(n);
      n.querySelectorAll<HTMLElement>(".big-num").forEach(breathe);
    };
    const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan)));
    mo.observe(document.body, { childList: true, subtree: true });
    scan(document.body);

    /* ---------- every press answers in 100 ms; the hard shadow collapses, then springs back ---------- */
    const pressed = new Map<HTMLElement, string>();
    const onDown = (e: PointerEvent) => {
      const b = (e.target as Element).closest<HTMLElement>(PRESS);
      if (!b || (b as HTMLButtonElement).disabled) return;
      gsap.to(b, { scale: 0.96, duration: D(0.1), ease: E.out });
      if (b.classList.contains("btn")) {
        const sh = getComputedStyle(b).boxShadow;
        if (sh && sh !== "none") {
          pressed.set(b, sh);
          gsap.to(b, { boxShadow: "0px 0px 0 0 #1f1916", x: 3, y: 3, duration: D(0.1) });
        }
      }
      const tab = b.closest(".tab,.pill-tab");
      if (tab && !tab.matches(".pill-tab")) {
        tabDir = { d: DIRS[dirIdx++ % 8], t: performance.now() };
        toEdge(tabDir.d);
      }
    };
    const onUp = () => {
      document.querySelectorAll<HTMLElement>(PRESS).forEach((b) => {
        if (Number(gsap.getProperty(b, "scale")) < 1) {
          gsap.to(b, { scale: 1, x: 0, y: 0, boxShadow: pressed.get(b) ?? "none", duration: D(0.45), ease: "back.out(3)", clearProps: "boxShadow,x,y,scale" });
          pressed.delete(b);
        }
      });
    };
    /* a set ticked off: the logo hops over and the plates fly to it */
    const onClick = (e: MouseEvent) => {
      const s = (e.target as Element).closest<HTMLElement>(".setbox");
      if (!s) return;
      window.setTimeout(() => {
        if (s.isConnected && s.getAttribute("aria-pressed") === "true") { visit(s, false); coins(s, 4); }
      }, 40);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    document.addEventListener("click", onClick);

    /* ---------- role switch = the wipe: sheet in, route changes under it, sheet out, logo runs across ---------- */
    let wiping = false;
    const strip = (h: string) => (BASE && h.startsWith(BASE) ? h.slice(BASE.length) || "/" : h);
    const onNav = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || !href.startsWith("/") || href.startsWith("//")) return;
      const path = strip(href);
      if (path === strip(location.pathname) + location.search) return;
      if (RM) return;
      e.preventDefault();
      e.stopPropagation();
      if (wiping) return;
      wiping = true;
      let finished = false;
      const out = () => {
        if (finished) return;
        finished = true;
        window.removeEventListener("kilo:route", out);
        enterDelay = 0.12;
        gsap.to(wipe, { x: "110%", duration: 0.3, ease: "power3.out", onComplete: () => { wiping = false; } });
      };
      gsap.set(wipe, { x: "-110%" });
      run();
      gsap.to(wipe, {
        x: "0%", duration: 0.24, ease: "power3.in",
        onComplete: () => {
          window.addEventListener("kilo:route", out);
          router.push(path);
          window.setTimeout(out, 900); // same-path query changes never fire a route event
        },
      });
    };
    document.addEventListener("click", onNav, true);

    measureHome();
    const onResize = () => measureHome();
    window.addEventListener("resize", onResize);
    const t0 = window.setTimeout(measureHome, 300);

    return () => {
      mo.disconnect();
      io.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
      document.removeEventListener("click", onClick);
      document.removeEventListener("click", onNav, true);
      window.clearTimeout(t0);
      window.clearTimeout(homeTimer);
      bob?.cancel();
    };
  }, [router]);

  return (
    <>
      <div id="fx-coins" className="fx-layer" aria-hidden />
      <div id="fx-wipe" className="fx-layer" aria-hidden />
      <div id="fx-flash" className="fx-layer" aria-hidden />
      <div id="fx-anchor" style={{ opacity: 0 }} aria-hidden>
        <PlateMark />
      </div>
    </>
  );
}
