'use client';

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';

interface SearchableSelectProps {
  label: string;
  value: string;
  options: string[];
  placeholder?: string;
  required?: boolean;
  onChange: (value: string) => void;
}

export function SearchableSelect({
  label,
  value,
  options,
  placeholder = 'Select option...',
  required,
  onChange,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputId = useId();

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div className="form-field searchable-select" ref={containerRef}>
      <label htmlFor={inputId}>
        {label}
        {required ? ' *' : ''}
      </label>
      <div className="searchable-select-control">
        <button
          id={inputId}
          type="button"
          className="searchable-select-trigger"
          aria-expanded={open}
          onClick={() => {
            setOpen((prev) => !prev);
            setQuery('');
          }}
        >
          <span className={value ? '' : 'searchable-placeholder'}>
            {value || placeholder}
          </span>
          <span className="searchable-chevron" aria-hidden="true">
            {open ? '▴' : '▾'}
          </span>
        </button>

        {open ? (
          <div className="searchable-popover" role="listbox">
            <input
              type="search"
              className="searchable-input"
              placeholder={`Filter ${label.toLowerCase()}...`}
              value={query}
              autoFocus
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="searchable-options">
              {filteredOptions.length === 0 ? (
                <div className="searchable-empty">No matching options</div>
              ) : (
                filteredOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="option"
                    aria-selected={option === value}
                    className={`searchable-option${
                      option === value ? ' searchable-option-active' : ''
                    }`}
                    onClick={() => {
                      onChange(option);
                      setOpen(false);
                    }}
                  >
                    <span>{option}</span>
                    {option === value ? <span aria-hidden="true">✓</span> : null}
                  </button>
                ))
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

interface MultiSelectTagsProps {
  label: string;
  selected: string[];
  options: string[];
  placeholder?: string;
  helperText?: string;
  onChange: (next: string[]) => void;
}

export function MultiSelectTags({
  label,
  selected,
  options,
  placeholder = 'Search or filter options...',
  helperText,
  onChange,
}: MultiSelectTagsProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((item) => item.toLowerCase().includes(q));
  }, [options, query]);

  function toggleItem(item: string) {
    if (selected.includes(item)) {
      onChange(selected.filter((x) => x !== item));
    } else {
      onChange([...selected, item]);
    }
  }

  return (
    <div className="form-field form-field-full multiselect-field">
      <div className="multiselect-header">
        <span>{label}</span>
        <span className="multiselect-count">{selected.length} selected</span>
      </div>
      <input
        type="search"
        className="multiselect-search"
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="tag-picker-grid">
        {filtered.map((item) => {
          const isSelected = selected.includes(item);
          return (
            <button
              key={item}
              type="button"
              className={`tag-pill-toggle${isSelected ? ' tag-pill-toggle-active' : ''}`}
              aria-pressed={isSelected}
              onClick={() => toggleItem(item)}
            >
              <span>{item}</span>
              <span aria-hidden="true">{isSelected ? '×' : '+'}</span>
            </button>
          );
        })}
      </div>
      {helperText ? <p className="field-helper">{helperText}</p> : null}
    </div>
  );
}

interface ContextDrawerProps {
  open: boolean;
  eyebrow: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}

export function ContextDrawer({
  open,
  eyebrow,
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: ContextDrawerProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className={`drawer-panel${wide ? ' drawer-panel-wide' : ''}`}>
        <div className="drawer-header">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h2>{title}</h2>
            {subtitle ? <p className="panel-description">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close panel"
          >
            ×
          </button>
        </div>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  );
}
