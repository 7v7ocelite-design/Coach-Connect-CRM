import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Link } from 'wouter';
import { 
  Mail, 
  BarChart3, 
  ArrowRight,
  Trophy,
  Target
} from 'lucide-react';

export default function About() {
  return (
    <div className="min-h-screen bg-gray-50">
      <section className="bg-green-700 text-white py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">
            Built by Someone Who's Been There
          </h1>
          <p className="text-xl text-green-100 max-w-2xl mx-auto">
            I've helped over 100 players land Division I scholarships. 
            Now I've built a system so you can do it yourself.
          </p>
        </div>
      </section>

      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-2xl shadow-lg p-8 md:p-12">
            <div className="flex items-center gap-3 mb-6">
              <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                <Trophy className="h-6 w-6 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold">My Story</h2>
            </div>
            
            <div className="prose prose-lg max-w-none text-gray-600 space-y-4">
              <p>
                The transfer portal changed everything for college football. But for players, 
                it also created chaos—thousands of athletes competing for attention, sending 
                DMs into the void, and hoping someone notices.
              </p>
              <p>
                I've spent years helping players navigate this process. I've made the calls, 
                sent the emails, and built the relationships. Along the way, I've helped 
                <strong className="text-green-700"> over 100 players land Division I scholarships</strong>.
              </p>
              <p>
                But I can only help so many players one-on-one. That's why I built 
                <strong className="text-green-700"> CFB Pipeline</strong>—to give every player 
                access to the same tools, contacts, and strategies that have worked for my guys.
              </p>
              <p>
                This isn't just a database. It's the system I wish existed when I started.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">
            What CFB Pipeline Does For You
          </h2>
          
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="border-2 hover:border-green-500 transition-colors">
              <CardContent className="pt-6">
                <div className="h-12 w-12 rounded-lg bg-green-100 flex items-center justify-center mb-4">
                  <Mail className="h-6 w-6 text-green-600" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Direct Contact Info</h3>
                <p className="text-gray-600">
                  Access emails and phone numbers for 1,700+ college football coaches. 
                  No more guessing who to contact.
                </p>
              </CardContent>
            </Card>

            <Card className="border-2 hover:border-green-500 transition-colors">
              <CardContent className="pt-6">
                <div className="h-12 w-12 rounded-lg bg-green-100 flex items-center justify-center mb-4">
                  <BarChart3 className="h-6 w-6 text-green-600" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Depth Chart Intel</h3>
                <p className="text-gray-600">
                  See which schools actually need your position. 
                  Target programs where you have a real shot.
                </p>
              </CardContent>
            </Card>

            <Card className="border-2 hover:border-green-500 transition-colors">
              <CardContent className="pt-6">
                <div className="h-12 w-12 rounded-lg bg-green-100 flex items-center justify-center mb-4">
                  <Target className="h-6 w-6 text-green-600" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Track Your Outreach</h3>
                <p className="text-gray-600">
                  Keep all your recruiting efforts organized in one place. 
                  Never lose track of who you've contacted.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 bg-green-700 text-white">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-4xl md:text-5xl font-bold mb-2">100+</div>
              <div className="text-green-200">Players Helped</div>
            </div>
            <div>
              <div className="text-4xl md:text-5xl font-bold mb-2">1,700+</div>
              <div className="text-green-200">Coach Contacts</div>
            </div>
            <div>
              <div className="text-4xl md:text-5xl font-bold mb-2">D1</div>
              <div className="text-green-200">Scholarships Landed</div>
            </div>
            <div>
              <div className="text-4xl md:text-5xl font-bold mb-2">24/7</div>
              <div className="text-green-200">Access</div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">
            How It Works
          </h2>
          
          <div className="space-y-8">
            <div className="flex gap-4 items-start">
              <div className="h-10 w-10 rounded-full bg-green-600 text-white flex items-center justify-center font-bold shrink-0">
                1
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-1">Create Your Profile</h3>
                <p className="text-gray-600">
                  Add your position, stats, and highlight video. This info auto-fills 
                  when you email coaches.
                </p>
              </div>
            </div>

            <div className="flex gap-4 items-start">
              <div className="h-10 w-10 rounded-full bg-green-600 text-white flex items-center justify-center font-bold shrink-0">
                2
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-1">Search & Filter Coaches</h3>
                <p className="text-gray-600">
                  Find coaches by school, division, conference, or position group. 
                  Save the ones you want to target.
                </p>
              </div>
            </div>

            <div className="flex gap-4 items-start">
              <div className="h-10 w-10 rounded-full bg-green-600 text-white flex items-center justify-center font-bold shrink-0">
                3
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-1">Reach Out</h3>
                <p className="text-gray-600">
                  Use our templates to send professional emails. One click opens 
                  your email app with everything pre-filled.
                </p>
              </div>
            </div>

            <div className="flex gap-4 items-start">
              <div className="h-10 w-10 rounded-full bg-green-600 text-white flex items-center justify-center font-bold shrink-0">
                4
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-1">Track & Follow Up</h3>
                <p className="text-gray-600">
                  Keep notes on every coach. Know exactly where you stand in your 
                  recruiting journey.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 bg-gray-900 text-white">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to Take Control of Your Recruitment?
          </h2>
          <p className="text-xl text-gray-300 mb-8">
            Stop waiting for coaches to find you. Start reaching out today.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register">
              <Button size="lg" className="bg-green-600 hover:bg-green-700 gap-2">
                Get Started
                <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <Link href="/pricing">
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-gray-900">
                View Pricing
              </Button>
            </Link>
          </div>
          <p className="text-sm text-gray-400 mt-4">
            $8.99/month - Cancel anytime - No contracts
          </p>
        </div>
      </section>
    </div>
  );
}
