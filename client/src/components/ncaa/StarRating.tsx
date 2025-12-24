import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  rating: number;
  maxStars?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function StarRating({ rating, maxStars = 5, size = "md", className }: StarRatingProps) {
  const sizeClasses = {
    sm: "w-3 h-3",
    md: "w-4 h-4",
    lg: "w-5 h-5",
  };

  return (
    <div className={cn("star-rating", className)} data-testid="star-rating">
      {Array.from({ length: maxStars }).map((_, i) => (
        <Star
          key={i}
          className={cn(
            "star",
            sizeClasses[size],
            i < rating ? "filled fill-current" : "empty"
          )}
        />
      ))}
    </div>
  );
}

export default StarRating;
