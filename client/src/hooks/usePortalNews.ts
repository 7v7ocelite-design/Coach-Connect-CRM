import { useState, useEffect, useCallback } from "react";

interface NewsArticle {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  logo: string;
  division: string;
  snippet: string;
}

interface NewsResponse {
  articles: NewsArticle[];
  byDivision: {
    fbs: NewsArticle[];
    fcs: NewsArticle[];
    d2: NewsArticle[];
    d3: NewsArticle[];
  };
  lastUpdated: string;
  totalFound: number;
}

export function usePortalNews() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [byDivision, setByDivision] = useState<NewsResponse["byDivision"]>({
    fbs: [],
    fcs: [],
    d2: [],
    d3: [],
  });
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [totalFound, setTotalFound] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNews = useCallback(async () => {
    try {
      setError(null);
      const response = await fetch("/api/portal-news");
      if (!response.ok) {
        throw new Error("Failed to fetch news");
      }
      const data: NewsResponse = await response.json();
      setArticles(data.articles || []);
      setByDivision(data.byDivision || { fbs: [], fcs: [], d2: [], d3: [] });
      setLastUpdated(data.lastUpdated);
      setTotalFound(data.totalFound || 0);
    } catch (err) {
      console.error("Failed to fetch news:", err);
      setError(err instanceof Error ? err.message : "Failed to fetch news");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews();
    const interval = setInterval(fetchNews, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchNews]);

  const refreshNews = useCallback(() => {
    setLoading(true);
    fetchNews();
  }, [fetchNews]);

  const getArticlesByDivision = useCallback(
    (division: "all" | "fbs" | "fcs" | "d2" | "d3") => {
      if (division === "all") return articles;
      return byDivision[division] || [];
    },
    [articles, byDivision]
  );

  return {
    articles,
    byDivision,
    lastUpdated,
    totalFound,
    loading,
    error,
    refreshNews,
    getArticlesByDivision,
  };
}
