const VISITOR_ID_KEY = "cfb_visitor_id";
const LAST_TRACKED_KEY = "cfb_last_tracked";
const DEBOUNCE_MS = 2000;

function getVisitorId(): string {
  let visitorId = localStorage.getItem(VISITOR_ID_KEY);
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }
  return visitorId;
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let lastTrackedPath: string | null = null;

export async function trackPageView(path: string) {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }

  debounceTimer = setTimeout(async () => {
    if (path === lastTrackedPath) {
      return;
    }
    lastTrackedPath = path;

    try {
      const visitorId = getVisitorId();
      const referrer = document.referrer || undefined;

      await fetch("/api/analytics/pageview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, visitorId, referrer }),
        credentials: "include",
      });
    } catch (error) {
      console.debug("Analytics tracking failed:", error);
    }
  }, DEBOUNCE_MS);
}
