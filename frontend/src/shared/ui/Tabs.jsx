import { forwardRef, useState, useRef, useEffect } from 'react';
import { cn } from '../utils/cn';

const variantStyles = {
  line: 'border-b border-border-subtle',
  enclosed: 'bg-surface-panel border border-border-subtle rounded-lg p-1',
  soft: 'bg-surface-panel rounded-lg p-1',
};

const Tabs = forwardRef(
  ({
    defaultValue,
    value,
    onChange,
    variant = 'line',
    className,
    children,
    orientation = 'horizontal',
    activationMode = 'automatic',
    ...props
  }, ref) => {
    const isControlled = value !== undefined;
    const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
    const activeValue = isControlled ? value : uncontrolledValue;
    const tabsRef = useRef(null);
    const panelsRef = useRef({});

    const handleSelect = (tabValue) => {
      if (!isControlled) {
        setUncontrolledValue(tabValue);
      }
      onChange?.(tabValue);
    };

    const handleKeyDown = (e, tabValue, index, tabs) => {
      let newIndex = index;
      const rtl = document.dir === 'rtl';

      switch (e.key) {
        case 'ArrowRight':
          if (orientation === 'horizontal') {
            e.preventDefault();
            newIndex = rtl ? index - 1 : index + 1;
          }
          break;
        case 'ArrowLeft':
          if (orientation === 'horizontal') {
            e.preventDefault();
            newIndex = rtl ? index + 1 : index - 1;
          }
          break;
        case 'ArrowDown':
          if (orientation === 'vertical') {
            e.preventDefault();
            newIndex = index + 1;
          }
          break;
        case 'ArrowUp':
          if (orientation === 'vertical') {
            e.preventDefault();
            newIndex = index - 1;
          }
          break;
        case 'Home':
          e.preventDefault();
          newIndex = 0;
          break;
        case 'End':
          e.preventDefault();
          newIndex = tabs.length - 1;
          break;
        default:
          return;
      }

      newIndex = (newIndex + tabs.length) % tabs.length;
      const nextTab = tabs[newIndex];
      if (nextTab && !nextTab.props.disabled) {
        handleSelect(nextTab.props.value);
        nextTab.ref.current?.focus();
      }
    };

    const tabElements = [];
    const panelElements = [];

    const childrenArray = Array.isArray(children) ? children : [children];

    childrenArray.forEach((child) => {
      if (!child || child.type !== TabList && child.type !== TabPanel) {
        return;
      }

      if (child.type === TabList) {
        const tabListChildren = Array.isArray(child.props.children) ? child.props.children : [child.props.children];
        tabListChildren.forEach((tabChild, tabIndex) => {
          if (tabChild && tabChild.type === Tab) {
            tabElements.push({ ...tabChild, index: tabElements.length, originalIndex: tabIndex });
          }
        });
      }

      if (child.type === TabPanel) {
        panelElements.push(child);
      }
    });

    return (
      <div
        ref={ref}
        className={cn(variantStyles[variant], className)}
        {...props}
      >
        {childrenArray.map((child, index) => {
          if (!child) return null;

          if (child.type === TabList) {
            return (
              <TabList
                key={index}
                {...child.props}
                tabs={tabElements}
                activeValue={activeValue}
                onSelect={handleSelect}
                onKeyDown={handleKeyDown}
                variant={variant}
                orientation={orientation}
                activationMode={activationMode}
                tabsRef={tabsRef}
              />
            );
          }

          if (child.type === TabPanel) {
            const panelIndex = panelElements.indexOf(child);
            const tab = tabElements[panelIndex];
            const isActive = tab?.props.value === activeValue;

            return (
              <TabPanel
                key={index}
                {...child.props}
                value={tab?.props.value}
                isActive={isActive}
                panelsRef={panelsRef}
              />
            );
          }

          return child;
        })}
      </div>
    );
  }
);

Tabs.displayName = 'Tabs';

const TabList = forwardRef(
  ({
    className,
    tabs,
    activeValue,
    onSelect,
    onKeyDown,
    variant,
    orientation = 'horizontal',
    activationMode,
    tabsRef,
    ...props
  }, ref) => {
    const indicatorRef = useRef(null);
    const [indicatorStyle, setIndicatorStyle] = useState({ width: 0, transform: 'translateX(0)', opacity: 0 });

    useEffect(() => {
      const activeTab = tabsRef.current?.querySelector('[data-state="active"]');
      if (activeTab && indicatorRef.current) {
        const rect = activeTab.getBoundingClientRect();
        const containerRect = tabsRef.current.getBoundingClientRect();
        setIndicatorStyle({
          width: rect.width,
          transform: `translateX(${rect.left - containerRect.left}px)`,
          opacity: 1,
        });
      }
    }, [activeValue, tabs, tabsRef]);

    return (
      <div
        ref={(el) => { tabsRef.current = el; ref?.(el); }}
        role="tablist"
        aria-orientation={orientation}
        className={cn(
          'flex relative',
          variant === 'line' && 'border-b border-border-subtle',
          variant !== 'line' && 'gap-1',
          orientation === 'vertical' && 'flex-col',
          className
        )}
        {...props}
      >
        {tabs.map((tab, tabIndex) => {
          const isActive = tab.props.value === activeValue;
          return (
            <Tab
              key={tab.props.value}
              ref={tab.ref}
              {...tab.props}
              isActive={isActive}
              onSelect={onSelect}
              onKeyDown={(e) => onKeyDown(e, tab.props.value, tabIndex, tabs)}
              variant={variant}
              activationMode={activationMode}
            />
          );
        })}
        {variant === 'line' && (
          <div
            ref={indicatorRef}
            className="absolute bottom-0 h-0.5 bg-accent transition-all duration-300 ease-out"
            style={indicatorStyle}
            aria-hidden="true"
          />
        )}
      </div>
    );
  }
);

TabList.displayName = 'TabList';

const Tab = forwardRef(
  ({
    value,
    children,
    disabled = false,
    className,
    isActive = false,
    onSelect,
    onKeyDown,
    variant,
    activationMode,
    ...props
  }, ref) => {
    const handleClick = () => {
      if (!disabled) {
        onSelect?.(value);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (!disabled) {
          e.preventDefault();
          onSelect?.(value);
        }
      }
      onKeyDown?.(e);
    };

    const focusTab = () => {
      if (activationMode === 'automatic' || isActive) {
        onSelect?.(value);
      }
    };

    return (
      <button
        ref={ref}
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-controls={`${value}-panel`}
        id={`${value}-tab`}
        tabIndex={isActive ? 0 : -1}
        disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onFocus={focusTab}
        className={cn(
          'relative inline-flex items-center justify-center gap-2 font-medium text-sm',
          'transition-all duration-200 ease-out',
          'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-darkBg',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          'active:scale-[0.98]',
          variant === 'line'
            ? 'pb-3 border-b-2 border-transparent hover:text-textSecondary'
            : 'px-3 py-2 rounded-md hover:bg-white/5',
          isActive &&
            (variant === 'line'
              ? 'text-accent border-accent'
              : 'bg-white/10 text-white'),
          !isActive &&
            variant !== 'line' &&
            'text-textMuted',
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Tab.displayName = 'Tab';

const TabPanel = forwardRef(
  ({
    value,
    children,
    className,
    isActive = false,
    panelsRef,
    ...props
  }, ref) => {
    const tabId = value ? `${value}-tab` : undefined;
    const isExitingRef = useRef(false);
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
      if (panelsRef && value) {
        panelsRef.current[value] = ref.current;
      }
    }, [value, panelsRef, ref]);

    useEffect(() => {
      if (isActive) {
        isExitingRef.current = false;
        const timer = setTimeout(() => {
          if (!isExitingRef.current) {
            setIsExiting(false);
          }
        }, 0);
        return () => clearTimeout(timer);
      } else {
        isExitingRef.current = true;
        const timer = setTimeout(() => {
          if (isExitingRef.current) {
            setIsExiting(true);
          }
        }, 0);
        const timer2 = setTimeout(() => {
          if (isExitingRef.current) {
            setIsExiting(false);
          }
        }, 200);
        return () => {
          clearTimeout(timer);
          clearTimeout(timer2);
        };
      }
    }, [isActive]);

    if (!isActive && !isExiting) return null;

    return (
      <div
        ref={ref}
        role="tabpanel"
        id={`${value}-panel`}
        aria-labelledby={tabId}
        tabIndex={0}
        className={cn(
          'transition-all duration-200 ease-out',
          isActive ? 'animate-slide-up-fade opacity-100' : 'animate-fade-out opacity-0 pointer-events-none',
          'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-darkBg',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

TabPanel.displayName = 'TabPanel';

export { Tabs, TabList, Tab, TabPanel };