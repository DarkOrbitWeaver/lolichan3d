import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "./Icon";
export function IconButton({
  icon,
  label,
  onClick,
  active = false,
  disabled = false,
  text = false,
  className = "",
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  text?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      class={
        "icon-button " +
        (active ? "active " : "") +
        (text ? "with-label " : "") +
        className
      }
      aria-label={label}
      title={label}
      aria-pressed={active ? true : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
      {text && <span>{label}</span>}
    </button>
  );
}
export function Action({
  icon,
  children,
  onClick,
  disabled = false,
  primary = false,
}: {
  icon: IconName;
  children: ComponentChildren;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      class={"action " + (primary ? "primary" : "")}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
      <span>{children}</span>
    </button>
  );
}
export function Range({
  title,
  min,
  max,
  step,
  value,
  change,
}: {
  title: string;
  min: number;
  max: number;
  step: number;
  value: number;
  change: (v: number) => void;
}) {
  return (
    <div class="range">
      <div class="range-head">
        <label>
          {title}
          <input
            aria-label={title}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onInput={(e) => change(e.currentTarget.valueAsNumber)}
          />
        </label>
        <span>{Math.round(value * 100) / 100}</span>
      </div>
      <div class="range-steps">
        <IconButton
          icon="minus"
          label={"Decrease " + title}
          onClick={() =>
            change(Math.max(min, Number((value - step).toFixed(3))))
          }
        />
        <IconButton
          icon="plus"
          label={"Increase " + title}
          onClick={() =>
            change(Math.min(max, Number((value + step).toFixed(3))))
          }
        />
      </div>
    </div>
  );
}
export function Toggle({
  label,
  checked,
  change,
  detail,
}: {
  label: string;
  checked: boolean;
  change: (v: boolean) => void;
  detail?: string;
}) {
  return (
    <label class="toggle">
      <div>
        <strong>{label}</strong>
        {detail && <small>{detail}</small>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => change(e.currentTarget.checked)}
      />
      <span class="switch" aria-hidden="true" />
    </label>
  );
}
