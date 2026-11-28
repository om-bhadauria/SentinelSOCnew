import { useState, useRef, useEffect, useId } from 'react';
import { cn } from '../utils/cn';
import { ChevronDown, Check } from 'lucide-react';

const Dropdown = ({
  items = [],
  placeholder = 'Select...',
  value,
  onChange,
  disabled,
  className,
  searchable = false,
  itemRenderer,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const itemsRef = useRef([]);
  const triggerId = useId();
  const listboxId = `${triggerId}-listbox`;

  const filteredItems = (items || []).filter((item) =>
    item &&
    !item.divider &&
    typeof item.label === 'string' &&
    item.label.toLowerCase().includes((searchQuery || '').toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchQuery('');
        setHighlightedIndex(-1);
      }
    };

document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (event) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setHighlightedIndex((prev) =>
          prev < filteredItems.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        event.preventDefault();
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : filteredItems.length - 1
        );
        break;
      case 'Enter':
        event.preventDefault();
        if (highlightedIndex >= 0 && filteredItems[highlightedIndex]) {
          handleSelect(filteredItems[highlightedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSearchQuery('');
        setHighlightedIndex(-1);
        triggerRef.current?.focus();
        break;
      case 'Tab':
        setIsOpen(false);
        setSearchQuery('');
        setHighlightedIndex(-1);
        break;
      default:
        break;
    }
  };

  const handleSelect = (item) => {
    onChange?.(item.value, item);
    if (!item.multiple) {
      setIsOpen(false);
      setSearchQuery('');
      setHighlightedIndex(-1);
    }
  };

  const selectedItem = items.find((item) => item.value === value);

  return (
    <div
      ref={dropdownRef}
      className={cn('relative inline-block', className)}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-labelledby={triggerId}
        id={triggerId}
        className={cn(
          'w-full min-w-[180px] flex items-center justify-between gap-3 px-3 py-2',
          'bg-surface-panel border border-border-subtle rounded-lg',
          'text-white text-sm',
          'transition-all duration-200 ease-out',
          'hover:border-border-emphasis focus:outline-none',
          'focus:ring-2 focus:ring-accent focus:border-transparent',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          isOpen && 'border-accent/50 shadow-[0_0_0_1px_var(--color-accent)]'
        )}
      >
        <span className={cn('truncate flex-1', !selectedItem && 'text-textMuted')}>
          {selectedItem?.label || placeholder}
        </span>
        <ChevronDown
          className={cn(
            'w-4 h-4 flex-shrink-0 text-textMuted transition-transform duration-200',
            isOpen && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          key={`${isOpen}-${searchQuery}`}
          className="absolute z-50 mt-1 w-full min-w-[180px] glass-panel-elevated overflow-hidden animate-slide-down-fade"
          role="listbox"
          id={listboxId}
          aria-activedescendant={highlightedIndex >= 0 ? `${listboxId}-option-${highlightedIndex}` : undefined}
        >
          {searchable && (
            <div className="p-2 border-b border-border-subtle">
              <Input
                type="search"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="text-xs"
                leftIcon={
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                }
              />
            </div>
          )}
          <div
            className="max-h-[240px] overflow-y-auto scrollbar-thin"
            ref={(el) => { itemsRef.current = el; }}
          >
            {filteredItems.length === 0 && items.some(item => !item.divider) ? (
              <div className="px-3 py-4 text-center text-textMuted text-sm animate-fade-in">
                {searchQuery ? 'No matches found' : 'No options available'}
              </div>
            ) : (
              items.map((item, index) => {
                if (item.divider) {
                  return (
                    <div key={`divider-${index}`} className="border-t border-white/10 my-1" role="separator" />
                  );
                }
                const isFiltered = filteredItems.includes(item);
                const filteredIndex = filteredItems.indexOf(item);
                return (
                  <button
                    key={item.value}
                    ref={(el) => { if (filteredIndex === highlightedIndex) el?.focus(); }}
                    type="button"
                    role="option"
                    aria-selected={item.value === value}
                    id={`${listboxId}-option-${filteredIndex}`}
                    onClick={() => handleSelect(item)}
                    onMouseEnter={() => setHighlightedIndex(filteredIndex)}
                    className={cn(
                      'w-full px-3 py-2 text-left text-sm',
                      'transition-all duration-150 ease-out',
                      'hover:bg-white/5 focus:bg-white/5',
                      'rounded-none',
                      filteredIndex === highlightedIndex && 'bg-white/5 outline-none',
                      item.value === value && 'bg-primary-muted text-accent',
                      item.disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
                      isFiltered ? 'animate-slide-down-fade' : 'hidden'
                    )}
                    disabled={item.disabled}
                    style={{ 
                      display: isFiltered ? 'block' : 'none',
                      animationDelay: `${filteredIndex * 20}ms`
                    }}
                  >
                    {itemRenderer ? (
                      itemRenderer(item, { selected: item.value === value, highlighted: filteredIndex === highlightedIndex })
                    ) : (
                      <div className="flex items-center gap-2">
                        {item.icon && <span className="flex-shrink-0" aria-hidden="true">{item.icon}</span>}
                        <span className="truncate">{item.label}</span>
                        {item.value === value && (
                          <Check className="w-4 h-4 flex-shrink-0 text-accent" aria-hidden="true" />
                        )}
                        {item.description && (
                          <span className="ml-auto text-xs text-textMuted hidden sm:block">{item.description}</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export { Dropdown };