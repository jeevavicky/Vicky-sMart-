import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Order, OrderStatus } from '../types';
import { Check, CheckCircle2, Package, Truck, Home, Ban } from 'lucide-react';

interface OrderProgressBarProps {
  order: Order;
  compact?: boolean;
}

interface StageConfig {
  id: 'confirmed' | 'packed' | 'out_for_delivery' | 'delivered';
  label: string;
  shortLabel: string;
  statuses: OrderStatus[];
  icon: React.FC<{ className?: string }>;
}

const STAGES: StageConfig[] = [
  {
    id: 'confirmed',
    label: 'Confirmed',
    shortLabel: 'Confirmed',
    statuses: ['Placed', 'Approved'],
    icon: CheckCircle2,
  },
  {
    id: 'packed',
    label: 'Packed',
    shortLabel: 'Packed',
    statuses: ['Packed', 'Shipped'],
    icon: Package,
  },
  {
    id: 'out_for_delivery',
    label: 'Out for Delivery',
    shortLabel: 'On the Way',
    statuses: ['Out for Delivery'],
    icon: Truck,
  },
  {
    id: 'delivered',
    label: 'Delivered',
    shortLabel: 'Delivered',
    statuses: ['Delivered'],
    icon: Home,
  },
];

function getStageProgress(status: OrderStatus): {
  activeIndex: number;
  fillPercent: number;
  statusHeadline: string;
  statusSubtext: string;
} {
  switch (status) {
    case 'Placed':
      return {
        activeIndex: 0,
        fillPercent: 10,
        statusHeadline: 'Order Placed',
        statusSubtext: 'Received at store · confirming your items now',
      };
    case 'Approved':
      return {
        activeIndex: 0,
        fillPercent: 22,
        statusHeadline: 'Order Confirmed',
        statusSubtext: 'Approved by store · preparing fresh items for packing',
      };
    case 'Packed':
    case 'Shipped':
      return {
        activeIndex: 1,
        fillPercent: 50,
        statusHeadline: 'Packed & Ready',
        statusSubtext: 'Freshly packed · waiting for rider pickup',
      };
    case 'Out for Delivery':
      return {
        activeIndex: 2,
        fillPercent: 78,
        statusHeadline: 'Out for Delivery',
        statusSubtext: 'Delivery partner is on the way to your doorstep',
      };
    case 'Delivered':
      return {
        activeIndex: 3,
        fillPercent: 100,
        statusHeadline: 'Delivered',
        statusSubtext: 'Order delivered successfully · thank you for shopping',
      };
    default:
      return {
        activeIndex: 0,
        fillPercent: 10,
        statusHeadline: status,
        statusSubtext: 'Tracking your order in real time',
      };
  }
}

function getStageTimestamp(order: Order, stage: StageConfig): string | null {
  if (!order.timeline || order.timeline.length === 0) return null;
  // Find the latest matching timeline entry for this stage
  for (let i = order.timeline.length - 1; i >= 0; i--) {
    const entry = order.timeline[i];
    if (stage.statuses.includes(entry.status)) {
      const date = new Date(entry.timestamp);
      if (!Number.isNaN(date.getTime())) {
        return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      }
    }
  }
  return null;
}

export const OrderProgressBar: React.FC<OrderProgressBarProps> = ({
  order,
  compact = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (order.orderStatus === 'Cancelled') {
    const cancelledEntry = [...(order.timeline || [])]
      .reverse()
      .find((entry) => entry.status === 'Cancelled');
    const cancelledTime = cancelledEntry
      ? new Date(cancelledEntry.timestamp).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })
      : null;

    return (
      <div
        role="status"
        aria-label={`Order ${order.orderNumber} cancelled`}
        className="bg-rose-50/90 border border-rose-200 rounded-xl p-3 space-y-2"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-rose-900">
            <Ban className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Order Cancelled</span>
          </div>
          {cancelledTime && (
            <span className="text-[11px] font-semibold text-rose-700 tabular-nums">
              {cancelledTime}
            </span>
          )}
        </div>
        <div className="w-full h-1.5 rounded-full bg-rose-200/80 overflow-hidden">
          <div className="h-full w-full bg-rose-500 rounded-full" />
        </div>
        {cancelledEntry?.note && (
          <p className="text-[11px] text-rose-800 font-medium leading-snug">
            {cancelledEntry.note}
          </p>
        )}
      </div>
    );
  }

  const { activeIndex, fillPercent, statusHeadline, statusSubtext } = getStageProgress(
    order.orderStatus
  );
  const isCompleted = order.orderStatus === 'Delivered';
  const stepFraction = activeIndex / (STAGES.length - 1);

  return (
    <div
      className={`bg-[#F7FAF8] border border-emerald-200/80 rounded-xl ${
        compact ? 'p-3' : 'p-3.5 sm:p-4'
      } space-y-3`}
      aria-label={`Order ${order.orderNumber} delivery progress: ${statusHeadline}`}
    >
      {/* Top Status Summary Row */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-950">
            <span>{statusHeadline}</span>
            <span className="text-emerald-700/60" aria-hidden="true">·</span>
            <span className="text-[11px] font-bold text-[#15733A] tabular-nums">
              {Math.round(fillPercent)}%
            </span>
          </div>
          {!compact && (
            <p className="text-[11px] text-slate-600 font-medium mt-0.5 leading-snug">
              {order.assignedRiderName && order.orderStatus === 'Out for Delivery'
                ? `${order.assignedRiderName} is on the way (${order.estimatedDelivery || '15 - 30 mins'})`
                : statusSubtext}
            </p>
          )}
        </div>

        <span className="text-[11px] font-bold text-slate-500 shrink-0 tabular-nums">
          {isCompleted
            ? 'Completed'
            : order.estimatedDelivery
            ? `ETA ${order.estimatedDelivery}`
            : `Stage ${activeIndex + 1} of ${STAGES.length}`}
        </span>
      </div>

      {/* Horizontal Visual Progress Bar & Nodes */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={fillPercent}
        aria-valuetext={`${statusHeadline} (${fillPercent}%)`}
        className="relative pt-1"
      >
        {/* Track Background + Animated Fill Line positioned cleanly through node centers */}
        <div className="relative flex items-start justify-between">
          {/* Base rail */}
          <div
            aria-hidden="true"
            className="absolute top-4 left-[12.5%] right-[12.5%] h-1.5 bg-emerald-100 rounded-full overflow-hidden"
          >
            <motion.div
              initial={prefersReducedMotion ? { scaleX: stepFraction } : { scaleX: 0 }}
              animate={{
                scaleX:
                  order.orderStatus === 'Placed'
                    ? 0.08
                    : order.orderStatus === 'Approved'
                    ? 0.16
                    : stepFraction,
              }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-full origin-left bg-gradient-to-r from-[#15733A] via-[#1E964E] to-amber-400 rounded-full"
            />
          </div>

          {STAGES.map((stage, idx) => {
            const StageIcon = stage.icon;
            const isPast = idx < activeIndex || isCompleted;
            const isCurrent = idx === activeIndex && !isCompleted;
            const stageTime = getStageTimestamp(order, stage);

            return (
              <div
                key={stage.id}
                className="relative z-10 flex flex-col items-center text-center w-1/4 px-0.5"
              >
                {/* Stage Node Circle */}
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                    isPast
                      ? 'bg-[#15733A] border-[#15733A] text-white shadow-xs'
                      : isCurrent
                      ? 'bg-amber-400 border-[#15733A] text-slate-950 ring-4 ring-amber-200/80 shadow-sm'
                      : 'bg-white border-emerald-200 text-slate-400'
                  }`}
                >
                  {isPast ? (
                    <Check className="w-4 h-4 stroke-[3]" />
                  ) : (
                    <StageIcon className="w-4 h-4" />
                  )}
                </div>

                {/* Stage Label (Always legible on mobile & desktop) */}
                <span
                  className={`mt-1.5 text-[10px] sm:text-[11px] leading-tight font-extrabold ${
                    isCurrent
                      ? 'text-emerald-950'
                      : isPast
                      ? 'text-[#15733A]'
                      : 'text-slate-400 font-semibold'
                  }`}
                >
                  <span className="sm:hidden">{stage.shortLabel}</span>
                  <span className="hidden sm:inline">{stage.label}</span>
                </span>

                {/* Real-Time Stage Timestamp */}
                {!compact && stageTime && (isPast || isCurrent) && (
                  <span className="text-[9px] sm:text-[10px] text-slate-500 font-semibold mt-0.5 tabular-nums">
                    {stageTime}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
