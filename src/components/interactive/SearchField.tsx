import { useRef } from 'preact/hooks';
import { Search, X } from 'lucide-preact';

export interface SearchFieldProps {
  value: string;
  onInput: (nextValue: string) => void;
  placeholder: string;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  matchedCount?: number;
  totalCount?: number;
  id?: string;
  className?: string;
}

/**
 * Barra de búsqueda local unificada (Glosario, Videoteca y Dosier de Roles):
 * - Icono Search integrado que se tiñe en --accent-green al enfocar.
 * - Oculta el botón nativo × del navegador y provee limpieza coherente + tecla Esc.
 * - Ranura tabular opcional con conteo en vivo cuando hay consulta activa.
 */
export function SearchField({
  value,
  onInput,
  placeholder,
  ariaLabel,
  size = 'md',
  matchedCount,
  totalCount,
  id,
  className = '',
}: SearchFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hasValue = value.length > 0;
  const showInlineCount =
    hasValue && typeof matchedCount === 'number' && typeof totalCount === 'number';

  const handleClear = () => {
    onInput('');
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && value.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      onInput('');
    }
  };

  return (
    <div
      class={`xt-search xt-search--${size}${hasValue ? ' has-value' : ''}${className ? ` ${className}` : ''}`}
    >
      <Search
        class="xt-search__icon"
        size={size === 'sm' ? 14 : 15}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        id={id}
        type="search"
        class="xt-search__input"
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        autocomplete="off"
        spellcheck={false}
        onInput={(e) => onInput((e.target as HTMLInputElement).value)}
        onKeyDown={handleKeyDown}
      />
      {(showInlineCount || hasValue) && (
        <span class="xt-search__trail">
          {showInlineCount && (
            <span class="xt-search__count tabular" aria-hidden="true">
              {matchedCount}/{totalCount}
            </span>
          )}
          {hasValue && (
            <button
              type="button"
              class="xt-search__clear"
              onClick={handleClear}
              aria-label="Limpiar búsqueda"
            >
              <X size={size === 'sm' ? 13 : 14} strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
        </span>
      )}
    </div>
  );
}
