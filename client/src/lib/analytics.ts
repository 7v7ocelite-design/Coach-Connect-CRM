const VISITOR_ID_KEY = "cfb_visitor_id";

function getVisitorId(): string {
  let visitorId = localStorage.getItem(VISITOR_ID_KEY);
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }
  return visitorId;
}

export async function trackPageView(path: string) {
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
}
