import { useEffect, useState } from "preact/hooks";
import { IconButton } from "./Controls";
import { Icon } from "./Icon";
const palette = [
  "#20232c",
  "#ffffff",
  "#b24e4c",
  "#ce875a",
  "#d6b648",
  "#4d8c78",
  "#426ba0",
  "#9174aa",
];
type RGB = [number, number, number];
const rgb = (hex: string): RGB =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const hex = (c: RGB) =>
  "#" +
  c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
export function ColorPicker({
  value,
  change,
  label = "Brush color",
}: {
  value: string;
  change: (color: string) => void;
  label?: string;
}) {
  const [expanded, setExpanded] = useState(false),
    [draft, setDraft] = useState<RGB>(() => rgb(value));
  useEffect(() => setDraft(rgb(value)), [value]);
  function setChannel(i: number, v: number, commit: boolean) {
    const next = [...draft] as RGB;
    next[i] = Math.max(0, Math.min(255, v));
    setDraft(next);
    if (commit) change(hex(next));
  }
  return (
    <div class="color-picker">
      <div class="color-picker-header">
        <strong>{label}</strong>
        <span class="color-preview" style={{ background: hex(draft) }} />
        <code>{hex(draft).toUpperCase()}</code>
        <IconButton
          icon={expanded ? "up" : "down"}
          label={expanded ? "Hide custom color" : "Show custom color"}
          onClick={() => setExpanded((v) => !v)}
          active={expanded}
        />
      </div>
      <div class="palette">
        {palette.map((c) => (
          <button
            key={c}
            aria-label={"Color " + c}
            class={"color-chip " + (value === c ? "chosen" : "")}
            style={{ background: c }}
            onClick={() => change(c)}
          />
        ))}
      </div>
      {expanded && (
        <div class="custom-channels">
          {(["Red", "Green", "Blue"] as const).map((name, i) => {
            const a = [...draft] as RGB,
              b = [...draft] as RGB;
            a[i] = 0;
            b[i] = 255;
            return (
              <div class="channel" key={name}>
                <label>
                  {name}
                  <span>{draft[i]}</span>
                  <input
                    aria-label={label + " " + name}
                    type="range"
                    min={0}
                    max={255}
                    step={1}
                    value={draft[i]}
                    style={{
                      background:
                        "linear-gradient(90deg," + hex(a) + "," + hex(b) + ")",
                    }}
                    onInput={(e) =>
                      setChannel(i, e.currentTarget.valueAsNumber, false)
                    }
                    onChange={(e) =>
                      setChannel(i, e.currentTarget.valueAsNumber, true)
                    }
                  />
                </label>
                <IconButton
                  icon="minus"
                  label={"Decrease " + name}
                  onClick={() => setChannel(i, draft[i] - 5, true)}
                />
                <IconButton
                  icon="plus"
                  label={"Increase " + name}
                  onClick={() => setChannel(i, draft[i] + 5, true)}
                />
              </div>
            );
          })}
          <label class="name-field">
            Hex color
            <input
              aria-label={label + " hex"}
              value={hex(draft).toUpperCase()}
              onChange={(e) => {
                const v = e.currentTarget.value.trim();
                if (/^#[0-9a-f]{6}$/i.test(v)) change(v.toLowerCase());
                else e.currentTarget.value = hex(draft).toUpperCase();
              }}
            />
          </label>
          <div class="muted">
            <Icon name="help" size={14} /> Adjust the channels or enter a
            six-digit color code.
          </div>
        </div>
      )}
    </div>
  );
}
