import { useState, useEffect } from "react";

interface CountdownTimerProps {
  targetDate: Date;
  className?: string;
  compact?: boolean;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total: number;
}

function calculateTimeLeft(targetDate: Date): TimeLeft {
  const now = new Date().getTime();
  const target = targetDate.getTime();
  const difference = target - now;

  if (difference <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
  }

  return {
    days: Math.floor(difference / (1000 * 60 * 60 * 24)),
    hours: Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
    minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
    seconds: Math.floor((difference % (1000 * 60)) / 1000),
    total: difference,
  };
}

export default function CountdownTimer({ targetDate, className = "", compact = false }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(calculateTimeLeft(targetDate));

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft(targetDate));
    }, 1000);

    return () => clearInterval(timer);
  }, [targetDate]);

  if (timeLeft.total <= 0) {
    return <span className={className}>OPEN NOW</span>;
  }

  const pad = (n: number) => n.toString().padStart(2, "0");

  if (compact) {
    return (
      <span className={className}>
        {timeLeft.days}d {pad(timeLeft.hours)}h {pad(timeLeft.minutes)}m {pad(timeLeft.seconds)}s
      </span>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="text-center">
        <div className="text-2xl md:text-3xl font-heading font-bold text-primary">{timeLeft.days}</div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Days</div>
      </div>
      <span className="text-2xl text-muted-foreground">:</span>
      <div className="text-center">
        <div className="text-2xl md:text-3xl font-heading font-bold text-primary">{pad(timeLeft.hours)}</div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Hours</div>
      </div>
      <span className="text-2xl text-muted-foreground">:</span>
      <div className="text-center">
        <div className="text-2xl md:text-3xl font-heading font-bold text-primary">{pad(timeLeft.minutes)}</div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Min</div>
      </div>
      <span className="text-2xl text-muted-foreground">:</span>
      <div className="text-center">
        <div className="text-2xl md:text-3xl font-heading font-bold text-primary">{pad(timeLeft.seconds)}</div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Sec</div>
      </div>
    </div>
  );
}

export function CountdownBanner() {
  const portalOpenDate = new Date("2026-01-02T00:00:00");
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(calculateTimeLeft(portalOpenDate));

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft(portalOpenDate));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (timeLeft.total <= 0) {
    return null;
  }

  const pad = (n: number) => n.toString().padStart(2, "0");

  return (
    <div className="bg-gradient-to-r from-primary/90 to-primary text-primary-foreground py-2 px-4 text-center text-sm font-medium sticky top-0 z-[60]">
      <a href="/find-fit" className="flex items-center justify-center gap-2 hover:underline">
        <span>⏰</span>
        <span>Portal Opens in</span>
        <span className="font-bold font-mono">
          {timeLeft.days}d {pad(timeLeft.hours)}h {pad(timeLeft.minutes)}m {pad(timeLeft.seconds)}s
        </span>
        <span className="hidden sm:inline">|</span>
        <span className="hidden sm:inline font-semibold">Get Matched Now →</span>
      </a>
    </div>
  );
}
