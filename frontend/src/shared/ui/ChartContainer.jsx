import { forwardRef, useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '../utils/cn';
import { RefreshCw, Maximize2, Minimize2, Download, AlertCircle, BarChart2, Loader2 } from 'lucide-react';
import { Skeleton } from './Skeleton';

const SkeletonChart = () => (
  <div className="h-full w-full flex flex-col gap-4">
    <Skeleton variant="rectangular" height="h-40" />
    <div className="flex gap-4">
      <Skeleton variant="rectangular" width="w-1/4" height="h-8" />
      <Skeleton variant="rectangular" width="w-1/4" height="h-8" />
    </div>
  </div>
);

const ChartContainer = forwardRef(
  ({
    title,
    subtitle,
    icon,
    children,
    className,
    loading = false,
    error = null,
    empty = false,
    emptyMessage = 'No data available',
    actions,
    height = 'h-64',
    fullscreen = false,
    onRefresh,
    ...props
  }, ref) => {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isEntering, setIsEntering] = useState(true);
    const containerRef = useRef(null);
    const chartWrapperRef = useRef(null);

    useEffect(() => {
      if (isFullscreen) {
        document.body.style.overflow = 'hidden';
        setIsEntering(true);
        setTimeout(() => setIsEntering(false), 300);
      } else {
        document.body.style.overflow = '';
      }
      return () => { document.body.style.overflow = ''; };
    }, [isFullscreen]);

    const handleFullscreen = () => {
      setIsEntering(true);
      setIsFullscreen(prev => !prev);
      setTimeout(() => setIsEntering(false), 300);
    };

    const handleRefresh = useCallback(async () => {
      if (!onRefresh) return;
      setIsRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
      }
    }, [onRefresh]);

    const handleDownload = useCallback(async () => {
      const svg = chartWrapperRef.current?.querySelector('svg');
      if (!svg) {
        console.warn('ChartContainer: No SVG element found for export');
        return;
      }

      try {
        const serializer = new XMLSerializer();
        const svgString = serializer.serializeToString(svg);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();
        const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);

        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = url;
        });

        canvas.width = img.width || svg.viewBox?.baseVal?.width || 800;
        canvas.height = img.height || svg.viewBox?.baseVal?.height || 400;
        ctx.fillStyle = '#08111d';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);

        const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (pngBlob) {
          const safeTitle = title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
          const filename = `${safeTitle || 'chart'}_${Date.now()}.png`;
          const link = document.createElement('a');
          link.href = URL.createObjectURL(pngBlob);
          link.download = filename;
          link.click();
          URL.revokeObjectURL(link.href);
        }
      } catch (err) {
        console.error('ChartContainer: Export failed', err);
      }
    }, [title]);

    if (loading) {
      return (
        <div
          ref={ref}
          className={cn('glass-panel flex flex-col animate-fade-in', height, className)}
          {...props}
        >
          <div className="flex items-center justify-between mb-4 flex-shrink-0 p-4 border-b border-white/10">
            <Skeleton variant="text" width="w-1/3" />
            <div className="flex gap-2">
              <Skeleton variant="circular" width="w-8 h-8" />
              <Skeleton variant="circular" width="w-8 h-8" />
            </div>
          </div>
          <div className="flex-1">
            <SkeletonChart />
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div
          ref={ref}
          className={cn('glass-panel flex flex-col items-center justify-center text-center p-8 animate-slide-up-fade', height, className)}
          {...props}
        >
          <div className="w-16 h-16 rounded-full bg-danger/10 flex items-center justify-center mb-4 animate-scale-in">
            <AlertCircle size={32} className="text-danger" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-1">Failed to load chart</h3>
          <p className="text-sm text-textMuted mb-4">{error}</p>
          <button
            onClick={handleRefresh}
            className="px-4 py-2 rounded-lg border border-accent/30 bg-accent/10 text-accent text-sm font-semibold transition-colors duration-fast hover:bg-accent hover:text-darkBg"
          >
            Retry
          </button>
        </div>
      );
    }

    if (empty) {
      return (
        <div
          ref={ref}
          className={cn('glass-panel flex flex-col items-center justify-center text-center p-8 animate-fade-in', height, className)}
          {...props}
        >
          <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 animate-scale-in">
            <BarChart2 size={32} className="text-textMuted" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-1">No data available</h3>
          <p className="text-sm text-textMuted">{emptyMessage}</p>
        </div>
      );
    }

    return (
      <div
        ref={(el) => { ref?.(el); containerRef.current = el; }}
        className={cn(
          'glass-panel flex flex-col transition-all duration-500 ease-out',
          isFullscreen ? 'fixed inset-4 z-50 h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] rounded-xl shadow-2xl animate-scale-in' : 'animate-slide-up-fade',
          height,
          className
        )}
        {...props}
      >
        <div className="flex items-center justify-between mb-4 flex-shrink-0 p-4 border-b border-white/10 bg-black/20">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {icon && <div className="shrink-0 text-accent transition-transform duration-300 hover:rotate-6">{icon}</div>}
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-wide text-white truncate">{title}</h2>
              {subtitle && <p className="text-xs text-textMuted truncate">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {actions && <div className="flex gap-1.5">{actions}</div>}
            <button
              onClick={handleRefresh}
              disabled={!onRefresh || isRefreshing}
              className={cn(
                'p-1.5 rounded-lg transition-colors duration-fast focus:outline-none focus:ring-2 focus:ring-accent',
                'hover:bg-white/5 hover:text-white',
                'active:scale-95',
                onRefresh
                  ? 'text-textMuted'
                  : 'text-textMuted/50 cursor-not-allowed'
              )}
              aria-label={onRefresh ? 'Refresh chart data' : 'Refresh not available'}
            >
              {isRefreshing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            </button>
            {fullscreen && (
              <button
                onClick={handleFullscreen}
                className="p-1.5 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors duration-fast focus:outline-none focus:ring-2 focus:ring-accent active:scale-95"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              >
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
            )}
            <button
              onClick={handleDownload}
              className="p-1.5 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors duration-fast focus:outline-none focus:ring-2 focus:ring-accent active:scale-95"
              aria-label="Download chart as PNG"
            >
              <Download size={16} />
            </button>
          </div>
        </div>
        <div className={cn(
          'flex-1 min-h-0 p-4 transition-all duration-500 ease-out',
          isEntering ? 'opacity-0 scale-98' : 'opacity-100 scale-100'
        )} ref={chartWrapperRef}>
          {children}
        </div>
      </div>
    );
  }
);

ChartContainer.displayName = 'ChartContainer';

export { ChartContainer };