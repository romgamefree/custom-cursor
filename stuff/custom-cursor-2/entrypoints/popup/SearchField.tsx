import { useRef } from 'react';

interface SearchFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export default function SearchField({ id, label, value, onChange }: SearchFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="search-wrap">
      <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.1 15.1 4.4 4.4" />
      </svg>
      <input ref={input} id={id} type="search" aria-label={label} placeholder={label} autoComplete="off" value={value} onChange={event => onChange(event.target.value)} />
      {value && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => {
        onChange('');
        input.current?.focus();
      }}>&#215;</button>}
    </div>
  );
}
