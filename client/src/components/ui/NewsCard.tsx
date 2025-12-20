import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTimeAgo } from "@/lib/formatTimeAgo";

interface NewsCardProps {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  logo: string;
  division: string;
  snippet?: string;
  className?: string;
}

const divisionStyles: Record<string, string> = {
  FBS: "bg-blue-100 text-blue-700",
  FCS: "bg-green-100 text-green-700",
  D2: "bg-purple-100 text-purple-700",
  D3: "bg-orange-100 text-orange-700",
};

export function NewsCard({
  title,
  link,
  pubDate,
  source,
  logo,
  division,
  snippet,
  className,
}: NewsCardProps) {
  const formattedTime = pubDate ? formatTimeAgo(pubDate) : "Recently";

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block p-4 hover:bg-gradient-to-r hover:from-[#D4A843]/10 hover:to-transparent transition-all duration-200 group border-b border-gray-100 last:border-0 hover:border-l-4 hover:border-l-[#D4A843]",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl flex-shrink-0">{logo}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span
              className={cn(
                "text-xs px-2 py-0.5 rounded-full font-medium",
                divisionStyles[division] || "bg-gray-100 text-gray-700"
              )}
            >
              {division}
            </span>
            <span className="text-xs text-gray-500 font-medium">{source}</span>
            <span className="text-xs text-gray-300">•</span>
            <span className="text-xs text-gray-400">{formattedTime}</span>
          </div>
          <p className="font-medium text-gray-900 line-clamp-2 group-hover:text-amber-600 transition-colors leading-snug">
            {title}
          </p>
          {snippet && (
            <p className="text-sm text-gray-500 line-clamp-1 mt-1">{snippet}</p>
          )}
        </div>
        <ChevronRight className="h-5 w-5 text-gray-300 group-hover:text-amber-500 transition-colors flex-shrink-0 mt-1" />
      </div>
    </a>
  );
}
