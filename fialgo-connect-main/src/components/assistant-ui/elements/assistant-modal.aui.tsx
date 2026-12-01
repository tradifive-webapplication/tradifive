"use client";

import { BotIcon, ChevronDownIcon, HistoryIcon, PlusIcon } from "lucide-react";
import {
  type ComponentPropsWithoutRef,
  type FC,
  type ReactNode,
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  ThreadListPrimitive,
  useAuiEvent,
  useAuiState,
} from "@assistant-ui/react";

import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import {
  ThreadListItems,
  ThreadListRoot,
  ThreadListSearch,
} from "@/components/assistant-ui/elements/thread-list.aui";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { cn } from "@/lib/utils";
import { type ModalView, useModalSize } from "../utils/modal-size";

export interface AssistantModalProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  anchorClassName?: string;
  subtitle?: string;
  onSubtitleClick?: () => void;
  banner?: ReactNode;
  extraHeaderActions?: ReactNode;
}

export const AssistantModal: FC<AssistantModalProps> = ({
  open,
  onOpenChange,
  anchorClassName,
  subtitle,
  onSubtitleClick,
  banner,
  extraHeaderActions,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const [view, setView] = useState<ModalView>("thread");
  const contentRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const { size, reset, handleProps } = useModalSize(contentRef);
  const thread = useMemo(() => <Thread />, []);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (open === undefined) setInternalOpen(nextOpen);
      if (nextOpen) setView("thread");
      onOpenChange?.(nextOpen);
    },
    [onOpenChange, open],
  );

  useAuiEvent("thread.runStart", () => {
    setView("thread");
    if (!isOpen) setOpen(true);
  });

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, setOpen]);

  const modalPortal =
    typeof document !== "undefined"
      ? createPortal(
          <>
            {/* Bottom-right floating trigger button */}
            <div
              className={
                anchorClassName ??
                "aui-root aui-modal-anchor fixed right-4 bottom-20 sm:bottom-4 size-11 z-[9998]"
              }
            >
              <AssistantModalButton
                data-state={isOpen ? "open" : "closed"}
                onClick={() => setOpen(!isOpen)}
              />
            </div>

            {/* Bottom-right Mini AI Coach modal directly anchored to viewport (zero Popper transform) */}
            {isOpen && (
              <div
                ref={contentRef}
                role="dialog"
                aria-modal="false"
                aria-labelledby={titleId}
                data-state="open"
                style={size ?? undefined}
                className={cn(
                  "group/modal aui-root aui-mini-coach aui-modal-content bg-popover text-popover-foreground ring-foreground/10",
                  "fixed right-4 bottom-[8.75rem] sm:bottom-[4.75rem] z-[9999]",
                  "animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-200",
                  "flex h-[500px] max-h-[calc(100vh-7rem)] w-[400px] max-w-[calc(100vw-2rem)] origin-bottom-right flex-col overflow-clip overscroll-contain rounded-xl p-0 antialiased ring-1 outline-none",
                  "shadow-[0_16px_48px_-24px_rgb(0_0_0/0.25)] dark:shadow-[0_16px_48px_-24px_rgb(0_0_0/0.6)]",
                  "[&_.aui-thread-root]:bg-inherit [&_.aui-thread-viewport-footer]:bg-popover",
                )}
              >
                <AssistantModalResizeHandle {...handleProps} onDoubleClick={reset} />
                <AssistantModalHeader
                  titleId={titleId}
                  view={view}
                  onViewChange={setView}
                  subtitle={subtitle}
                  onSubtitleClick={onSubtitleClick}
                  extraHeaderActions={extraHeaderActions}
                />
                {banner && view !== "list" && (
                  <div className="border-foreground/10 shrink-0 border-b px-3 py-2">
                    {banner}
                  </div>
                )}
                <div className="aui-modal-body relative min-h-0 flex-1">
                  <div
                    ref={(node) => {
                      if (node) node.inert = view === "list";
                    }}
                    className="aui-modal-thread h-full"
                  >
                    {thread}
                  </div>
                  {view === "list" && (
                    <AssistantModalThreadList onSelect={() => setView("thread")} />
                  )}
                </div>
              </div>
            )}
          </>,
          document.body,
        )
      : null;

  return modalPortal;
};

const AssistantModalHeader: FC<{
  titleId: string;
  view: ModalView;
  onViewChange: (view: ModalView) => void;
  subtitle?: string;
  onSubtitleClick?: () => void;
  extraHeaderActions?: ReactNode;
}> = ({ titleId, view, onViewChange, subtitle, onSubtitleClick, extraHeaderActions }) => {
  const title = useAuiState((s) => s.threadListItem.title);
  const hasThreads = useAuiState((s) => s.threads.threadIds.length > 0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shownViewRef = useRef(view);

  useEffect(() => {
    if (shownViewRef.current === view) return;
    shownViewRef.current = view;
    const heading = titleRef.current;
    const active = document.activeElement;
    if (
      active === document.body ||
      active === heading?.closest("[role='dialog']")
    ) {
      heading?.focus();
    }
  }, [view]);

  return (
    <div className="aui-modal-header border-foreground/10 flex h-11 shrink-0 items-center gap-2 border-b ps-3.5 pe-2">
      <div className="min-w-0 flex-1">
        <h2
          ref={titleRef}
          id={titleId}
          tabIndex={-1}
          className="aui-modal-title truncate text-[13px] font-medium leading-tight outline-none"
        >
          {view === "list" ? "Threads" : title || "New Chat"}
        </h2>
        {subtitle && view !== "list" && (
          onSubtitleClick ? (
            <button
              type="button"
              onClick={onSubtitleClick}
              className="block max-w-full truncate text-left text-[10.5px] leading-tight text-muted-foreground tabular-nums hover:text-foreground transition-colors"
            >
              {subtitle}
            </button>
          ) : (
            <p className="truncate text-[10.5px] leading-tight text-muted-foreground tabular-nums">
              {subtitle}
            </p>
          )
        )}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {extraHeaderActions}
        <TooltipIconButton
          tooltip="Threads"
          side="bottom"
          aria-pressed={view === "list"}
          disabled={!hasThreads && view === "thread"}
          className="aui-modal-threads text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground size-7 rounded-md p-0"
          onClick={() => onViewChange(view === "list" ? "thread" : "list")}
        >
          <HistoryIcon className="size-3.5" />
        </TooltipIconButton>
        <ThreadListPrimitive.New asChild>
          <TooltipIconButton
            tooltip="New Thread"
            side="bottom"
            className="aui-modal-new text-muted-foreground hover:text-foreground size-7 rounded-md p-0"
            onClick={() => onViewChange("thread")}
          >
            <PlusIcon className="size-3.5" />
          </TooltipIconButton>
        </ThreadListPrimitive.New>
      </div>
    </div>
  );
};

const AssistantModalThreadList: FC<{ onSelect: () => void }> = ({
  onSelect,
}) => {
  const [search, setSearch] = useState("");
  const hasThreads = useAuiState((s) => s.threads.threadIds.length > 0);

  return (
    <ThreadListRoot
      className="aui-modal-thread-list bg-popover absolute inset-0 overflow-y-auto p-2"
      onClick={(event) => {
        const target = event.target as Element;
        if (target.closest("[data-slot='aui_thread-list-item-trigger']")) {
          onSelect();
        }
      }}
    >
      {hasThreads && (
        <ThreadListSearch value={search} onValueChange={setSearch} />
      )}
      <ThreadListItems searchQuery={hasThreads ? search : ""} />
    </ThreadListRoot>
  );
};

const AssistantModalResizeHandle: FC<ComponentPropsWithoutRef<"button">> = (
  props,
) => {
  return (
    <button
      type="button"
      aria-label="Resize Assistant"
      className="aui-modal-resize-handle group-hover/modal:border-foreground/15 hover:border-foreground/40 focus-visible:border-ring absolute start-0 top-0 z-10 size-6 cursor-nwse-resize touch-none rounded-ss-xl border-s-2 border-t-2 border-transparent transition-colors outline-none [clip-path:polygon(0_0,100%_0,100%_6px,6px_6px,6px_100%,0_100%)] motion-reduce:transition-none rtl:cursor-nesw-resize rtl:[clip-path:polygon(0_0,100%_0,100%_100%,calc(100%_-_6px)_100%,calc(100%_-_6px)_6px,0_6px)]"
      {...props}
    />
  );
};

type AssistantModalButtonProps = {
  "data-state"?: "open" | "closed";
  onClick?: () => void;
};

const AssistantModalButton = forwardRef<
  HTMLButtonElement,
  AssistantModalButtonProps
>(({ "data-state": state, onClick, ...rest }, ref) => {
  const tooltip = state === "open" ? "Close Assistant" : "Open Assistant";

  return (
    <TooltipIconButton
      variant="ghost"
      tooltip={tooltip}
      side="left"
      onClick={onClick}
      {...rest}
      className="aui-modal-button bg-background text-foreground border-border/60 hover:border-border hover:bg-background size-full rounded-full border transition-[border-color,scale] duration-150 ease-out active:scale-95 motion-reduce:transition-none"
      ref={ref}
    >
      <BotIcon
        data-state={state}
        className="aui-modal-button-closed-icon absolute size-5 transition-[scale,opacity,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] data-[state=closed]:scale-100 data-[state=closed]:opacity-100 data-[state=closed]:blur-[0px] data-[state=open]:scale-25 data-[state=open]:opacity-0 data-[state=open]:blur-[4px] motion-reduce:transition-none"
      />

      <ChevronDownIcon
        data-state={state}
        className="aui-modal-button-open-icon absolute size-5 transition-[scale,opacity,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] data-[state=closed]:scale-25 data-[state=closed]:opacity-0 data-[state=closed]:blur-[4px] data-[state=open]:scale-100 data-[state=open]:opacity-100 data-[state=open]:blur-[0px] motion-reduce:transition-none"
      />
      <span className="aui-sr-only sr-only">{tooltip}</span>
    </TooltipIconButton>
  );
});

AssistantModalButton.displayName = "AssistantModalButton";
