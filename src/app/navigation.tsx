import { ArrowUpRight, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { actions as tools } from "./ToolPanels";

export function Quick({
  navigate,
  open,
}: {
  navigate: (i: number) => void;
  open: (s: string) => void;
}) {
  const [q, set] = useState(""),
    [index, highlight] = useState(0);
  const actions: [string, () => void][] = [
    ["Daily check-in", () => open("Daily check-in")],
    ["Log workout", () => navigate(1)],
    [
      "Exercise library",
      () => {
        navigate(1);
        open("Exercise library");
      },
    ],
    ["Log meal", () => navigate(2)],
    [
      "Scan barcode",
      () => {
        navigate(2);
        open("Scan barcode");
      },
    ],
    ["Body map", () => navigate(0)],
    ["Progress", () => navigate(4)],
    ["Today", () => navigate(3)],
    ["Profile", () => navigate(5)],
    ...tools.map((name): [string, () => void] => [name, () => open(name)]),
    ["Backup & export", () => open("Backup & export")],
  ];
  const list = actions.filter(([name]) =>
    name.toLowerCase().includes(q.toLowerCase().trim()),
  );
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [index]);
  return (
    <div className="palette" ref={ref}>
      <label>
        <Search />
        <input
          autoFocus
          aria-label="Find an action"
          placeholder="Find an action…"
          value={q}
          onChange={(e) => {
            set(e.target.value);
            highlight(0);
          }}
          onKeyDown={(e) => {
            if (!list.length) return;
            if (e.key === "Enter") list[index][1]();
            if (["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              highlight(
                (index + (e.key === "ArrowDown" ? 1 : -1) + list.length) %
                  list.length,
              );
            }
          }}
        />
      </label>
      {!list.length && <p>No matching actions</p>}
      {list.map(([name, fn], i) => (
        <button key={name} onClick={fn} aria-selected={i === index}>
          {name}
          <ArrowUpRight />
        </button>
      ))}
    </div>
  );
}

export function useMotion(tab: number, modal: string) {
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const e of entries)
          if (e.isIntersecting) {
            observer.unobserve(e.target);
            e.target.animate(
              [
                { opacity: 0.58, transform: "translateY(12px)" },
                { opacity: 1, transform: "translateY(0px)" },
              ],
              {
                duration: 345,
                delay: Math.min(i++, 4) * 27,
                easing: "cubic-bezier(.2,.84,.28,1)",
                fill: "backwards",
              },
            );
          }
      },
      { threshold: 0 },
    );
    document
      .querySelectorAll(
        ".daily article,.dashboard article,.settings .editor,.atlas .report,.heading",
      )
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [tab]);
  useEffect(() => {
    const root = document.documentElement;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    function press(e: PointerEvent) {
      const button = (e.target as Element)?.closest("button");
      if (
        !button ||
        button.disabled ||
        media.matches ||
        e.pointerType === "touch"
      )
        return;
      const rect = button.getBoundingClientRect();
      const dot = document.createElement("span");
      dot.className = "tapWave";
      dot.style.cssText =
        "top:" +
        e.clientY +
        "px;left:" +
        e.clientX +
        "px;clip-path:inset(" +
        [
          e.clientY - rect.top,
          rect.right - e.clientX,
          rect.bottom - e.clientY,
          e.clientX - rect.left,
        ]
          .map((x) => 240 - x + "px")
          .join(" ") +
        " round 10px)";
      document.body.append(dot);
      setTimeout(() => dot.remove(), 450);
    }
    let frame = 0;
    function scroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const height = root.scrollHeight - innerHeight;
        root.style.setProperty(
          "--scroll",
          String(height > 0 ? Math.max(0, Math.min(1, scrollY / height)) : 0),
        );
      });
    }
    const resize = new ResizeObserver(scroll);
    resize.observe(document.body);
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("pointerdown", press);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      root.style.removeProperty("--scroll");
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("pointerdown", press);
    };
  }, []);
  useEffect(() => {
    if (!modal) return;
    const el = document.querySelector(".dialog");
    if (el) el.scrollTop = 0;
    const focused = document.activeElement as HTMLElement;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const main = document.querySelector("main"),
      header = document.querySelector("header");
    if (main) main.inert = true;
    if (header) header.inert = true;
    if (!el?.contains(focused))
      (el?.querySelector("button") as HTMLElement)?.focus({
        preventScroll: true,
      });
    return () => {
      document.body.style.overflow = old;
      if (main) main.inert = false;
      if (header) header.inert = false;
      if (focused?.isConnected) focused.focus({ preventScroll: true });
    };
  }, [modal]);
}
