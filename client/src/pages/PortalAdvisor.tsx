import { PortalAdvisorChat } from '@/components/PortalAdvisorChat';
import { ArrowLeft, BookOpen, TrendingUp, Users, GraduationCap } from 'lucide-react';
import { Link, useSearch } from 'wouter';
import { useQuery } from '@tanstack/react-query';

export default function PortalAdvisor() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const isWelcome = params.get('welcome') === 'true';

  const { data: userData } = useQuery({
    queryKey: ['/api/me'],
    queryFn: async () => {
      const res = await fetch('/api/me', { credentials: 'include' });
      return res.json();
    },
  });

  const user = userData?.user;
  const welcomeMessage = isWelcome && user?.position
    ? `I just completed my profile as a ${user.position} with ${user.eligibilityYears || 'some'} years of eligibility left. What should I focus on first?`
    : undefined;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <Link href="/" className="inline-flex items-center text-gray-600 hover:text-[#D4A843] transition-colors mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Link>
          
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bebas text-[#1a1a2e] tracking-wide mb-2">
              PORTAL ADVISOR
            </h1>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Your AI-powered expert on the NCAA Transfer Portal. Get personalized guidance on transfer success rates, 
              positional demand, eligibility rules, and strategic advice for your recruiting journey.
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <PortalAdvisorChat welcomeMessage={welcomeMessage} />
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
              <h3 className="font-semibold text-[#1a1a2e] mb-4 flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#D4A843]" />
                Knowledge Base
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                The Portal Advisor is trained on comprehensive research covering:
              </p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <span className="text-[#D4A843] mt-0.5">•</span>
                  2024-2025 transfer portal data and trends
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#D4A843] mt-0.5">•</span>
                  FBS, FCS, D2, D3, and JUCO migration patterns
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#D4A843] mt-0.5">•</span>
                  NIL and roster cap implications
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#D4A843] mt-0.5">•</span>
                  Position-specific success rates
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#D4A843] mt-0.5">•</span>
                  Eligibility and academic requirements
                </li>
              </ul>
            </div>

            <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] rounded-xl p-6 text-white">
              <h3 className="font-semibold mb-4">Key Portal Statistics</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[#D4A843] rounded-lg">
                    <TrendingUp className="h-4 w-4 text-[#1a1a2e]" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">3,700+</p>
                    <p className="text-xs text-gray-300">FBS Portal Entries (2024)</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[#D4A843] rounded-lg">
                    <Users className="h-4 w-4 text-[#1a1a2e]" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">70%</p>
                    <p className="text-xs text-gray-300">D2 Uncommitted Rate</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[#D4A843] rounded-lg">
                    <GraduationCap className="h-4 w-4 text-[#1a1a2e]" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">33%</p>
                    <p className="text-xs text-gray-300">Graduate Transfer Share (2023)</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-sm text-amber-800">
                <strong>Disclaimer:</strong> The Portal Advisor provides general guidance based on research data. 
                Always verify eligibility requirements with your school's compliance office before making transfer decisions.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
