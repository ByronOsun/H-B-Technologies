"use client";

/**
 * Form-style editing controls for settings that have no visual position on a
 * page (navigation, footer, contact details, SEO).
 */

import { useId, type ReactNode } from "react";
import type { NavLink } from "@/lib/content";
import { moveItem } from "./EditorComponents";
import f from "./forms.module.css";
import { Icon } from "@/components/Icon";

export function Panel({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className={f.panel}>
      <header className={f.panelHead}>
        <h2 className={f.panelTitle}>{title}</h2>
        {description && <p className={f.panelDesc}>{description}</p>}
      </header>
      <div className={f.panelBody}>{children}</div>
    </section>
  );
}

/** Shows which public pages a module changes, with links to open them. */
export function AppearsOn({ paths }: { paths: { label: string; href: string }[] }) {
  return (
    <p className={f.appearsOn}>
      <span>Changes appear on:</span>
      {paths.map((p) => (
        <a key={p.href} href={p.href} target="_blank" rel="noreferrer" className={f.appearsLink}>
          {p.label} <Icon name="external" />
        </a>
      ))}
    </p>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  help?: string;
  multiline?: boolean;
  maxLength?: number;
  /** Soft target shown in the counter (e.g. ideal SEO title length). */
  recommended?: number;
  placeholder?: string;
  type?: "text" | "email" | "tel" | "url";
  required?: boolean;
}

export function Field({ label, value, onChange, help, multiline, maxLength, recommended, placeholder, type = "text", required }: FieldProps) {
  const id = useId();
  const len = value?.length ?? 0;
  const limit = recommended ?? maxLength;
  const over = limit !== undefined && len > limit;
  return (
    <div className={f.field}>
      <label htmlFor={id} className={f.label}>
        {label}
        {required && <span className={f.req} aria-hidden="true"> *</span>}
      </label>
      {multiline ? (
        <textarea
          id={id}
          className={f.input}
          rows={3}
          value={value ?? ""}
          maxLength={maxLength}
          placeholder={placeholder}
          required={required}
          aria-describedby={help ? `${id}-help` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          id={id}
          className={f.input}
          type={type}
          value={value ?? ""}
          maxLength={maxLength}
          placeholder={placeholder}
          required={required}
          aria-describedby={help ? `${id}-help` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <div className={f.fieldFoot}>
        {help && <span id={`${id}-help`} className={f.help}>{help}</span>}
        {limit !== undefined && (
          <span className={`${f.counter} ${over ? f.counterOver : ""}`}>
            {len}/{limit}
          </span>
        )}
      </div>
    </div>
  );
}

export function StringList({
  label,
  items,
  onChange,
  help,
  addLabel = "Add item",
  placeholder,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  help?: string;
  addLabel?: string;
  placeholder?: string;
}) {
  const list = items ?? [];
  return (
    <fieldset className={f.fieldset}>
      <legend className={f.label}>{label}</legend>
      {help && <p className={f.help}>{help}</p>}
      <ol className={f.rows}>
        {list.map((item, i) => (
          <li key={i} className={f.row}>
            <input
              className={f.input}
              value={item}
              placeholder={placeholder}
              aria-label={`${label} ${i + 1}`}
              onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <RowTools
              name={`${label} ${i + 1}`}
              onUp={i > 0 ? () => onChange(moveItem(list, i, -1)) : undefined}
              onDown={i < list.length - 1 ? () => onChange(moveItem(list, i, 1)) : undefined}
              onRemove={() => onChange(list.filter((_, j) => j !== i))}
            />
          </li>
        ))}
      </ol>
      <button type="button" className={f.addBtn} onClick={() => onChange([...list, ""])}>+ {addLabel}</button>
    </fieldset>
  );
}

export function LinkList({
  label,
  items,
  onChange,
  help,
}: {
  label: string;
  items: NavLink[];
  onChange: (items: NavLink[]) => void;
  help?: string;
}) {
  const list = items ?? [];
  const patch = (i: number, p: Partial<NavLink>) => onChange(list.map((l, j) => (j === i ? { ...l, ...p } : l)));
  return (
    <fieldset className={f.fieldset}>
      <legend className={f.label}>{label}</legend>
      {help && <p className={f.help}>{help}</p>}
      <ol className={f.rows}>
        {list.map((l, i) => (
          <li key={i} className={`${f.row} ${f.linkRow}`}>
            <input className={f.input} value={l.label} placeholder="Label" aria-label={`${label} ${i + 1} label`} onChange={(e) => patch(i, { label: e.target.value })} />
            <input className={f.input} value={l.href} placeholder="/page or https://…" aria-label={`${label} ${i + 1} link`} onChange={(e) => patch(i, { href: e.target.value.trim() })} />
            <RowTools
              name={l.label || `link ${i + 1}`}
              onUp={i > 0 ? () => onChange(moveItem(list, i, -1)) : undefined}
              onDown={i < list.length - 1 ? () => onChange(moveItem(list, i, 1)) : undefined}
              onRemove={() => {
                if (window.confirm(`Remove the "${l.label || l.href}" link?`)) onChange(list.filter((_, j) => j !== i));
              }}
            />
          </li>
        ))}
      </ol>
      <button type="button" className={f.addBtn} onClick={() => onChange([...list, { label: "", href: "/" }])}>+ Add link</button>
    </fieldset>
  );
}

function RowTools({ name, onUp, onDown, onRemove }: { name: string; onUp?: () => void; onDown?: () => void; onRemove: () => void }) {
  return (
    <span className={f.rowTools}>
      <button type="button" className={f.iconBtn} onClick={onUp} disabled={!onUp} aria-label={`Move ${name} up`}><Icon name="arrow-up" /></button>
      <button type="button" className={f.iconBtn} onClick={onDown} disabled={!onDown} aria-label={`Move ${name} down`}><Icon name="arrow-down" /></button>
      <button type="button" className={`${f.iconBtn} ${f.iconRemove}`} onClick={onRemove} aria-label={`Remove ${name}`}><Icon name="x" /></button>
    </span>
  );
}

/** Approximate Google search result preview for SEO fields. */
export function SearchPreview({ title, description, path }: { title: string; description: string; path: string }) {
  return (
    <div className={f.serp} aria-label="Search result preview">
      <span className={f.serpUrl}>vizia.co.ke{path === "/" ? "" : path}</span>
      <span className={f.serpTitle}>{title || "Page title"}</span>
      <span className={f.serpDesc}>{description || "Page description"}</span>
    </div>
  );
}
