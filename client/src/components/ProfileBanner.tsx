import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, X } from "lucide-react";
import { useState } from "react";

export default function ProfileBanner() {
  const [dismissed, setDismissed] = useState(false);

  const { data: meData } = useQuery({
    queryKey: ["/api/me"],
    queryFn: async () => {
      const res = await fetch("/api/me", { credentials: "include" });
      return res.json();
    },
  });

  const user = meData?.user;

  if (!user || user.profileCompleted || dismissed) return null;

  return (
    <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mb-4" data-testid="profile-banner">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600" />
          <p className="text-amber-800">
            Complete your profile to unlock personalized coach recommendations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/profile/wizard">
            <button
              className="bg-primary text-white px-4 py-2 rounded-md text-sm font-medium flex items-center gap-2 hover:bg-primary/90 transition-colors"
              data-testid="button-complete-profile"
            >
              Complete Profile <ArrowRight className="w-4 h-4" />
            </button>
          </Link>
          <button
            onClick={() => setDismissed(true)}
            className="p-1 text-amber-600 hover:text-amber-800"
            data-testid="button-dismiss-banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
