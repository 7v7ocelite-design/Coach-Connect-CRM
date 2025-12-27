import { cn } from "@/lib/utils";
import { 
  Mail, 
  Phone, 
  Heart, 
  ChevronDown, 
  BarChart2, 
  Edit, 
  Trash2,
  ExternalLink,
  Newspaper,
  Loader2
} from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";

interface Tweet {
  id: string;
  text: string;
  created_at?: string;
  public_metrics?: {
    retweet_count: number;
    like_count: number;
  };
}

interface NewsItem {
  title: string;
  url: string;
  snippet: string;
  source: string;
  date?: string;
}

interface EASportsCoachCardProps {
  id: string;
  firstName: string;
  lastName: string;
  schoolName: string;
  mascot?: string;
  division?: string;
  conference?: string;
  position?: string;
  email?: string;
  phone?: string;
  twitter?: string;
  state?: string;
  isSaved?: boolean;
  isAdmin?: boolean;
  onSave?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onViewRoster?: () => void;
  onSchoolClick?: () => void;
  className?: string;
}

function calculateContactScore(coach: { email?: string; phone?: string; twitter?: string }): number {
  let score = 0;
  if (coach.email) score += 40;
  if (coach.phone) score += 30;
  if (coach.twitter) score += 30;
  return score;
}

function getScoreColor(score: number): string {
  if (score >= 70) return 'text-green-400';
  if (score >= 40) return 'text-amber-400';
  return 'text-gray-400';
}

function getScoreBarColor(score: number): string {
  if (score >= 70) return 'bg-gradient-to-r from-green-500 to-green-400';
  if (score >= 40) return 'bg-gradient-to-r from-amber-500 to-amber-400';
  return 'bg-gray-600';
}

function DivisionBadge({ division }: { division: string }) {
  const config: Record<string, { bg: string; text: string; label: string }> = {
    'FBS': { bg: 'bg-amber-500', text: 'text-black', label: 'FBS' },
    'FCS': { bg: 'bg-green-500', text: 'text-white', label: 'FCS' },
    'D2': { bg: 'bg-purple-500', text: 'text-white', label: 'D2' },
    'DII': { bg: 'bg-purple-500', text: 'text-white', label: 'D2' },
    'D3': { bg: 'bg-teal-500', text: 'text-white', label: 'D3' },
    'DIII': { bg: 'bg-teal-500', text: 'text-white', label: 'D3' },
    'NAIA': { bg: 'bg-orange-500', text: 'text-white', label: 'NAIA' },
    'JUCO': { bg: 'bg-blue-500', text: 'text-white', label: 'JUCO' },
  };
  
  const c = config[division] || { bg: 'bg-gray-500', text: 'text-white', label: division?.substring(0, 3) || '?' };
  
  return (
    <span className={cn(
      "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
      c.bg, c.text
    )}>
      {c.label}
    </span>
  );
}

function ConferenceBadge({ conference }: { conference: string }) {
  if (!conference) return null;
  
  const shortName = conference.length > 10 ? conference.substring(0, 8) + '..' : conference;
  
  return (
    <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider bg-gray-700 text-gray-300 border border-gray-600">
      {shortName}
    </span>
  );
}

function ContactButton({ 
  type, 
  available, 
  value, 
  icon 
}: { 
  type: 'email' | 'phone' | 'twitter'; 
  available: boolean; 
  value?: string; 
  icon: React.ReactNode 
}) {
  if (!available) {
    return (
      <button 
        disabled
        className="p-2 rounded-lg bg-gray-700 text-gray-500 cursor-not-allowed"
        title={`No ${type} available`}
      >
        {icon}
      </button>
    );
  }
  
  const handleClick = () => {
    switch (type) {
      case 'email':
        window.location.href = `mailto:${value}`;
        break;
      case 'phone':
        window.location.href = `tel:${value}`;
        break;
      case 'twitter':
        window.open(`https://twitter.com/${value?.replace('@', '')}`, '_blank');
        break;
    }
  };
  
  const colors: Record<string, string> = {
    email: 'text-blue-400 hover:bg-blue-500/20',
    phone: 'text-green-400 hover:bg-green-500/20',
    twitter: 'text-sky-400 hover:bg-sky-500/20',
  };
  
  return (
    <button 
      onClick={handleClick}
      className={cn("p-2 rounded-lg bg-gray-700 transition-colors", colors[type])}
      title={value}
      data-testid={`button-${type}-${value?.substring(0, 10)}`}
    >
      {icon}
    </button>
  );
}

export function EASportsCoachCard({
  id,
  firstName,
  lastName,
  schoolName,
  mascot,
  division,
  conference,
  position,
  email,
  phone,
  twitter,
  state,
  isSaved = false,
  isAdmin = false,
  onSave,
  onEdit,
  onDelete,
  onViewRoster,
  onSchoolClick,
  className
}: EASportsCoachCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'info' | 'tweets' | 'news'>('info');
  const contactScore = calculateContactScore({ email, phone, twitter });
  
  // Fetch tweets when expanded and coach has Twitter
  const { data: tweetsData, isLoading: tweetsLoading } = useQuery({
    queryKey: ['coach-tweets', twitter],
    queryFn: async () => {
      if (!twitter) return { tweets: [] };
      const res = await fetch(`/api/coaches/tweets/${twitter.replace('@', '')}`);
      return res.json();
    },
    enabled: expanded && !!twitter,
    staleTime: 60 * 60 * 1000, // 1 hour
  });
  
  // Fetch news when expanded
  const { data: newsData, isLoading: newsLoading } = useQuery({
    queryKey: ['coach-news', firstName, lastName, schoolName],
    queryFn: async () => {
      const res = await fetch(`/api/coaches/news?coach=${encodeURIComponent(`${firstName} ${lastName}`)}&school=${encodeURIComponent(schoolName)}`);
      return res.json();
    },
    enabled: expanded,
    staleTime: 6 * 60 * 60 * 1000, // 6 hours
  });
  
  const tweets: Tweet[] = tweetsData?.tweets || [];
  const news: NewsItem[] = newsData?.news || [];
  
  return (
    <div 
      className={cn(
        "bg-gray-800 rounded-xl border border-gray-600 overflow-hidden",
        "hover:border-[#D4A843] transition-all group",
        className
      )} 
      data-testid={`coach-card-${id}`}
    >
      <div className="p-4 pb-3">
        <div className="flex justify-between items-start">
          <div className="flex-1 min-w-0">
            <h3 className="font-extrabold text-lg uppercase tracking-wide text-white group-hover:text-[#D4A843] transition-colors truncate">
              {firstName} {lastName}
            </h3>
            
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <button 
                onClick={onSchoolClick}
                className="text-[#D4A843] font-medium text-sm hover:underline cursor-pointer truncate max-w-[180px]"
                data-testid={`link-school-${id}`}
              >
                {schoolName}
              </button>
              {mascot && (
                <span className="text-gray-400 text-xs">({mascot})</span>
              )}
              {division && <DivisionBadge division={division} />}
              {conference && <ConferenceBadge conference={conference} />}
            </div>
            
            <p className="text-gray-400 text-sm mt-2 truncate">{position || "Position Coach"}</p>
            {state && (
              <p className="text-gray-400 text-xs mt-1">{state}</p>
            )}
          </div>
          
          <button 
            onClick={onSave}
            className={cn(
              "p-2 rounded-lg transition-all shrink-0 active:scale-125",
              isSaved 
                ? 'bg-[#D4A843]/20 text-[#D4A843]' 
                : 'bg-gray-700 text-gray-400 hover:text-[#D4A843]'
            )}
            data-testid={`button-save-${id}`}
          >
            <Heart className={cn("h-5 w-5 transition-transform", isSaved && "fill-current scale-110")} />
          </button>
        </div>
      </div>
      
      <div className="px-4 pb-3">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-gray-500 uppercase tracking-wide">Contact Info</span>
          <span className={cn("font-bold", getScoreColor(contactScore))}>
            {contactScore}%
          </span>
        </div>
        <div className="h-2 bg-[#242B33] rounded-full overflow-hidden">
          <div 
            className={cn("h-full rounded-full transition-all", getScoreBarColor(contactScore))}
            style={{ width: `${contactScore}%` }}
          />
        </div>
      </div>
      
      <div className="px-4 pb-4">
        <div className="flex items-center gap-2">
          <ContactButton 
            type="email"
            available={!!email}
            value={email}
            icon={<Mail className="h-4 w-4" />}
          />
          
          <ContactButton 
            type="phone"
            available={!!phone}
            value={phone}
            icon={<Phone className="h-4 w-4" />}
          />
          
          <ContactButton 
            type="twitter"
            available={!!twitter}
            value={twitter}
            icon={
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
            }
          />
          
          <div className="flex-1" />
          
          {onViewRoster && (
            <button 
              onClick={onViewRoster}
              className="p-2 rounded-lg bg-[#242B33] text-gray-400 hover:text-white transition-colors"
              title="Roster Analysis"
              data-testid={`button-roster-${id}`}
            >
              <BarChart2 className="h-4 w-4" />
            </button>
          )}
          
          {isAdmin && onEdit && (
            <button 
              onClick={onEdit}
              className="p-2 rounded-lg bg-[#242B33] text-gray-400 hover:text-white transition-colors"
              title="Edit Coach"
              data-testid={`button-edit-${id}`}
            >
              <Edit className="h-4 w-4" />
            </button>
          )}
          
          {isAdmin && onDelete && (
            <button 
              onClick={onDelete}
              className="p-2 rounded-lg bg-[#242B33] text-gray-400 hover:text-red-400 transition-colors"
              title="Delete Coach"
              data-testid={`button-delete-${id}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          
          <button 
            onClick={() => setExpanded(!expanded)}
            className="p-2 rounded-lg bg-[#242B33] text-gray-400 hover:text-white transition-colors"
            data-testid={`button-expand-${id}`}
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
          </button>
        </div>
      </div>
      
      {expanded && (
        <div className="border-t border-gray-600 bg-gray-900/50">
          {/* Tabs */}
          <div className="flex border-b border-gray-600">
            <button 
              onClick={() => setActiveTab('info')}
              data-testid={`tab-info-${id}`}
              className={cn(
                "flex-1 py-2 text-xs font-medium uppercase tracking-wide transition-colors",
                activeTab === 'info' 
                  ? 'text-[#D4A843] border-b-2 border-[#D4A843]' 
                  : 'text-gray-500 hover:text-gray-300'
              )}
            >
              Contact Info
            </button>
            {twitter && (
              <button 
                onClick={() => setActiveTab('tweets')}
                data-testid={`tab-tweets-${id}`}
                className={cn(
                  "flex-1 py-2 text-xs font-medium uppercase tracking-wide transition-colors flex items-center justify-center gap-1",
                  activeTab === 'tweets' 
                    ? 'text-[#D4A843] border-b-2 border-[#D4A843]' 
                    : 'text-gray-500 hover:text-gray-300'
                )}
              >
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                Posts
              </button>
            )}
            <button 
              onClick={() => setActiveTab('news')}
              data-testid={`tab-news-${id}`}
              className={cn(
                "flex-1 py-2 text-xs font-medium uppercase tracking-wide transition-colors flex items-center justify-center gap-1",
                activeTab === 'news' 
                  ? 'text-[#D4A843] border-b-2 border-[#D4A843]' 
                  : 'text-gray-500 hover:text-gray-300'
              )}
            >
              <Newspaper className="h-3 w-3" />
              News
            </button>
          </div>
          
          <div className="p-4">
            {/* Contact Info Tab */}
            {activeTab === 'info' && (
              <div className="grid grid-cols-2 gap-3 text-sm">
                {email && (
                  <div>
                    <span className="text-gray-500 text-xs uppercase">Email</span>
                    <p className="text-white truncate">{email}</p>
                  </div>
                )}
                {phone && (
                  <div>
                    <span className="text-gray-500 text-xs uppercase">Phone</span>
                    <p className="text-white">{phone}</p>
                  </div>
                )}
                {twitter && (
                  <div>
                    <span className="text-gray-500 text-xs uppercase">Twitter</span>
                    <a 
                      href={`https://twitter.com/${twitter.replace('@', '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-400 hover:underline flex items-center gap-1"
                    >
                      @{twitter.replace('@', '')}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            )}
            
            {/* Tweets Tab */}
            {activeTab === 'tweets' && (
              <div className="space-y-3">
                {tweetsLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
                  </div>
                ) : tweets.length === 0 ? (
                  <p className="text-gray-500 text-sm text-center py-4">No recent posts found</p>
                ) : (
                  tweets.slice(0, 3).map((tweet) => (
                    <div key={tweet.id} className="bg-gray-800 rounded-lg p-3 border border-gray-600">
                      <p className="text-white text-sm leading-relaxed">{tweet.text}</p>
                      <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                        {tweet.created_at && (
                          <span>{formatDistanceToNow(new Date(tweet.created_at), { addSuffix: true })}</span>
                        )}
                        {tweet.public_metrics && (
                          <div className="flex items-center gap-3">
                            <span>{tweet.public_metrics.retweet_count} reposts</span>
                            <span>{tweet.public_metrics.like_count} likes</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
                {twitter && (
                  <a 
                    href={`https://twitter.com/${twitter.replace('@', '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-center text-sky-400 text-xs hover:underline mt-2"
                  >
                    View all on X →
                  </a>
                )}
              </div>
            )}
            
            {/* News Tab */}
            {activeTab === 'news' && (
              <div className="space-y-3">
                {newsLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
                  </div>
                ) : news.length === 0 ? (
                  <p className="text-gray-500 text-sm text-center py-4">No recent news found</p>
                ) : (
                  news.slice(0, 3).map((item, idx) => (
                    <a 
                      key={idx}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block bg-gray-800 rounded-lg p-3 border border-gray-600 hover:border-[#D4A843] transition-colors"
                    >
                      <h4 className="text-white text-sm font-medium line-clamp-2">{item.title}</h4>
                      <p className="text-gray-400 text-xs mt-1 line-clamp-2">{item.snippet}</p>
                      <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                        <span className="text-[#D4A843]">{item.source}</span>
                        <ExternalLink className="h-3 w-3" />
                      </div>
                    </a>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
