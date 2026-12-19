import { TIcon } from "./glyphs";
import { PopupMenu } from "./popup-menu";
import { type Layout, STATUS_LABEL, type StatusFilter } from "./powers-view";

// The Status and Display menus on Routines and Skills, (measured): Status has a
// grey "Status" label over All, Enabled and Disabled; Display has "Sort by" and "Layout" groups.

const STATUSES: StatusFilter[] = ["all", "enabled", "disabled"];
const LAYOUTS: { value: Layout; label: string }[] = [
  { value: "list", label: "List" },
  { value: "card", label: "Card" },
];

/** The "All ⌄" status menu: a Status group with All, Enabled and Disabled. */
export function StatusMenu({
  label,
  value,
  onChange,
}: {
  label: string;
  value: StatusFilter;
  onChange: (v: StatusFilter) => void;
}) {
  return (
    <PopupMenu
      label={label}
      triggerClass="pw-chip"
      width={190}
      trigger={
        <>
          {STATUS_LABEL[value]} <TIcon name="chevronDown" size={14} className="pw-chev" />
        </>
      }
      groups={[
        {
          label: "Status",
          rows: STATUSES.map((s) => ({ label: STATUS_LABEL[s], checked: value === s, onSelect: () => onChange(s) })),
        },
      ]}
    />
  );
}

/** The "Display" menu: Sort by, then Layout (List or Card). */
export function DisplayMenu<S extends string>(props: {
  label: string;
  sorts: { value: S; label: string }[];
  sort: S;
  layout: Layout;
  onSort: (v: S) => void;
  onLayout: (v: Layout) => void;
}) {
  return (
    <PopupMenu
      label={props.label}
      triggerClass="pw-chip"
      width={210}
      trigger={
        <>
          <TIcon name="sliders" size={16} /> Display
        </>
      }
      groups={[
        {
          label: "Sort by",
          rows: props.sorts.map((s) => ({
            label: s.label,
            checked: props.sort === s.value,
            onSelect: () => props.onSort(s.value),
          })),
        },
        {
          label: "Layout",
          rows: LAYOUTS.map((l) => ({
            label: l.label,
            checked: props.layout === l.value,
            onSelect: () => props.onLayout(l.value),
          })),
        },
      ]}
    />
  );
}
