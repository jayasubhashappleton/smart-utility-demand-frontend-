import { CornerRightUp } from "lucide-react";
import { useState, useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAutoResizeTextarea } from "@/hooks";

interface AIInputWithLoadingProps {
  id?: string;
  placeholder?: string;
  minHeight?: number;
  maxHeight?: number;
  loadingDuration?: number;
  thinkingDuration?: number;
  onSubmit?: (value: string) => void | Promise<void>;
  className?: string;
  autoAnimate?: boolean;
  externalValue?: string;
}

export function AIInputWithLoading({
  id = "ai-input-with-loading",
  placeholder = "Ask about water demand, ML forecasts, flood risk, scenarios...",
  minHeight = 42,
  maxHeight = 140,
  loadingDuration = 1500,
  thinkingDuration = 1000,
  onSubmit,
  className,
  autoAnimate = false,
  externalValue
}: AIInputWithLoadingProps) {
  const [inputValue, setInputValue] = useState("");
  const [submitted, setSubmitted] = useState(autoAnimate);
  const [isAnimating, setIsAnimating] = useState(autoAnimate);
  
  const { textareaRef, adjustHeight } = useAutoResizeTextarea({
    minHeight,
    maxHeight,
  });

  // Sync with externalValue (e.g. from suggested action pill click)
  useEffect(() => {
    if (externalValue !== undefined && externalValue !== "") {
      setInputValue(externalValue);
      setTimeout(() => {
        adjustHeight();
        textareaRef.current?.focus();
      }, 20);
    }
  }, [externalValue]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const runAnimation = () => {
      if (!isAnimating) return;
      setSubmitted(true);
      timeoutId = setTimeout(() => {
        setSubmitted(false);
        timeoutId = setTimeout(runAnimation, thinkingDuration);
      }, loadingDuration);
    };

    if (isAnimating) {
      runAnimation();
    }

    return () => clearTimeout(timeoutId);
  }, [isAnimating, loadingDuration, thinkingDuration]);

  const handleSubmit = async () => {
    if (!inputValue.trim() || submitted) return;
    
    setSubmitted(true);
    await onSubmit?.(inputValue);
    setInputValue("");
    adjustHeight(true);
    
    setTimeout(() => {
      setSubmitted(false);
    }, loadingDuration);
  };

  return (
    <div className={cn("w-full py-1", className)}>
      <div className="relative w-full mx-auto flex items-start flex-col gap-1">
        <div className="relative w-full mx-auto">
          <Textarea
            id={id}
            placeholder={placeholder}
            className={cn(
              "w-full rounded-2xl pl-3.5 pr-10 py-2.5",
              "bg-slate-50 text-slate-900 placeholder:text-slate-400 font-sans",
              "border border-slate-200 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20",
              "resize-none text-wrap leading-[1.35] text-xs transition-all shadow-xs"
            )}
            style={{ minHeight: `${minHeight}px` }}
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              adjustHeight();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            disabled={submitted}
          />
          <button
            onClick={handleSubmit}
            className={cn(
              "absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-1.5 transition-all cursor-pointer",
              submitted ? "bg-none" : "bg-sky-600 hover:bg-sky-700 text-white shadow-xs active:scale-95"
            )}
            type="button"
            disabled={submitted}
          >
            {submitted ? (
              <div
                className="w-4 h-4 border-2 border-sky-600 border-t-transparent rounded-full animate-spin"
              />
            ) : (
              <CornerRightUp
                className={cn(
                  "w-4 h-4 transition-opacity",
                  inputValue ? "opacity-100 text-white" : "opacity-70 text-white"
                )}
              />
            )}
          </button>
        </div>
        <div className="flex items-center justify-between w-full px-1.5 text-[10px]">
          <span className="text-slate-500 font-medium">
            {submitted ? "⚡ Analyzing municipal model calculations..." : "Press Enter ↵ to submit"}
          </span>
          <span className="text-slate-400">Shift+Enter for line break</span>
        </div>
      </div>
    </div>
  );
}
