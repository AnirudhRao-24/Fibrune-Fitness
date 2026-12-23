import { Check, ChevronDown } from "lucide-react";
import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

type Option = ComponentProps<"option">;
type Props = ComponentProps<"select">;

export function Dropdown({
  children,
  value,
  defaultValue,
  className,
  disabled,
  ...props
}: Props) {
  const options = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<Option>(child) || child.type !== "option") return [];
    const label = Children.toArray(child.props.children).join("");
    return [
      {
        label,
        value: String(child.props.value ?? label),
        disabled: child.props.disabled,
      },
    ];
  });
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const native = useRef<HTMLSelectElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(
    String(defaultValue ?? options[0]?.value ?? ""),
  );
  const [labelledBy, setLabelledBy] = useState("");
  const [position, setPosition] = useState<CSSProperties>();
  const isOpen = !!position;
  const [active, setActive] = useState(-1);
  const typed = useRef({ text: "", time: 0 });
  const selected = String(value ?? current);
  const selectedIndex = options.findIndex(
    (option) => option.value === selected,
  );
  const enabled = options
    .map((option, i) => (option.disabled ? -1 : i))
    .filter((i) => i >= 0);

  useLayoutEffect(() => {
    if (props["aria-label"] || props["aria-labelledby"]) return;
    const labels = Array.from(trigger.current?.labels ?? []);
    labels.forEach((label, i) => {
      if (!label.id) label.id = id + "-label-" + i;
    });
    setLabelledBy(labels.map((label) => label.id).join(" "));
  }, [id, props["aria-label"], props["aria-labelledby"]]);

  function measure() {
    const r = trigger.current?.getBoundingClientRect();
    if (!r || r.bottom <= 0 || r.top >= innerHeight) {
      setPosition(undefined);
      return;
    }
    const width = Math.min(window.innerWidth - 20, Math.max(r.width, 208));
    const below = window.innerHeight - r.bottom - 14;
    const above = r.top - 14;
    const up = below < 210 && above > below;
    setPosition({
      left: Math.max(10, Math.min(r.left, innerWidth - width - 10)),
      width,
      maxHeight: Math.max(64, Math.min(320, up ? above : below)),
      ...(up ? { bottom: innerHeight - r.top + 5 } : { top: r.bottom + 5 }),
    });
  }
  function open() {
    if (!enabled.length || trigger.current?.matches(":disabled")) return;
    measure();
    setActive(enabled.includes(selectedIndex) ? selectedIndex : enabled[0]);
  }

  function choose(index: number) {
    const option = options[index];
    if (!option || option.disabled || !native.current) return;
    native.current.value = option.value;
    native.current.dispatchEvent(new Event("change", { bubbles: true }));
    setPosition(undefined);
  }

  useEffect(() => {
    if (!isOpen) return;
    let frame = 0;
    function reposition() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    }
    function outside(event: PointerEvent) {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !list.current?.contains(target))
        setPosition(undefined);
    }
    function scroll(event: Event) {
      if (!list.current?.contains(event.target as Node)) reposition();
    }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", scroll, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", scroll, true);
      cancelAnimationFrame(frame);
    };
  }, [isOpen]);

  useEffect(() => {
    const menu = list.current;
    const option = menu?.querySelector<HTMLElement>('[data-active="true"]');
    if (!isOpen || !menu || !option) return;
    if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop;
    const bottom = option.offsetTop + option.offsetHeight;
    if (bottom > menu.scrollTop + menu.clientHeight)
      menu.scrollTop = bottom - menu.clientHeight;
  }, [active, isOpen]);

  function key(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (key === "Tab") {
      setPosition(undefined);
      return;
    }
    if (key === "Escape" && position) {
      event.stopPropagation();
      setPosition(undefined);
      return;
    }
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (position) choose(active);
      else open();
    } else if (["ArrowUp", "ArrowDown", "Home", "End"].includes(key)) {
      event.preventDefault();
      if (!position) open();
      const previous = enabled.indexOf(position ? active : selectedIndex);
      const next =
        key === "Home"
          ? 0
          : key === "End"
            ? enabled.length - 1
            : Math.max(
                0,
                Math.min(
                  enabled.length - 1,
                  previous + (key === "ArrowDown" ? 1 : -1),
                ),
              );
      setActive(enabled[next]);
    } else if (
      key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      if (!position) open();
      const now = Date.now();
      const text =
        (now - typed.current.time < 600 ? typed.current.text : "") +
        key.toLowerCase();
      typed.current = { text, time: now };
      const match = enabled.find((i) =>
        options[i].label.toLowerCase().startsWith(text),
      );
      if (match !== undefined) setActive(match);
    }
  }

  return (
    <span className={"dropdown " + (className ?? "")}>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        className="dropdownTrigger"
        disabled={disabled}
        aria-label={props["aria-label"]}
        aria-labelledby={props["aria-labelledby"] || labelledBy || undefined}
        aria-required={props.required}
        aria-controls={position ? id : undefined}
        aria-expanded={!!position}
        aria-activedescendant={
          position && active >= 0 ? id + "-" + active : undefined
        }
        onClick={() => (position ? setPosition(undefined) : open())}
        onKeyDown={key}
      >
        <span>{options[selectedIndex]?.label || "Choose…"}</span>
        <ChevronDown size={16} />
      </button>
      <select
        {...props}
        className="dropdownNative"
        ref={native}
        aria-hidden="true"
        tabIndex={-1}
        disabled={disabled}
        value={value}
        defaultValue={defaultValue}
        onChange={(event) => {
          setCurrent(event.target.value);
          props.onChange?.(event);
        }}
        onInvalid={(event) => {
          event.preventDefault();
          props.onInvalid?.(event);
          requestAnimationFrame(() => {
            trigger.current?.focus();
            open();
          });
        }}
      >
        {children}
      </select>
      {position &&
        createPortal(
          <div
            role="listbox"
            ref={list}
            id={id}
            className="dropdownMenu"
            style={position}
            aria-label={props["aria-label"]}
            aria-labelledby={labelledBy || undefined}
          >
            {options.map((option, i) => (
              <button
                key={i}
                id={id + "-" + i}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={i === selectedIndex}
                data-active={i === active}
                disabled={option.disabled}
                onPointerDown={(event) => {
                  if (event.pointerType === "mouse") event.preventDefault();
                }}
                onClick={() => {
                  choose(i);
                  trigger.current?.focus({ preventScroll: true });
                }}
              >
                <span>{option.label || "Choose…"}</span>
                {i === selectedIndex && <Check size={16} />}
              </button>
            ))}
          </div>,
          trigger.current?.closest("dialog[open]") ?? document.body,
        )}
    </span>
  );
}
