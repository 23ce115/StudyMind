import { Monitor, Moon, Sun } from "@phosphor-icons/react";
import { setTheme, useTheme } from "../lib/theme";

const THEMES = [
  ["light", "Light", Sun],
  ["dark", "Dark", Moon],
  ["system", "Auto", Monitor],
];

/** Light / Dark / Auto segmented control. */
export default function ThemePicker({ big }) {
  const theme = useTheme();
  return (
    <div className={`seg ${big ? "big" : ""}`} role="radiogroup" aria-label="Theme">
      {THEMES.map(([v, label, Icon]) => (
        <button key={v} type="button" role="radio" aria-checked={theme === v} className={theme === v ? "on" : ""} onClick={() => setTheme(v)}>
          <Icon size={big ? 18 : 15} weight={theme === v ? "fill" : "regular"} /> {label}
        </button>
      ))}
    </div>
  );
}
