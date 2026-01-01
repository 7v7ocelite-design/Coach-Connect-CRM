
import { useRef, useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  CheckCircle2, 
  ArrowRight, 
  MapPin, 
  Trophy, 
  Timer, 
  Calendar, 
  Target, 
  Star, 
  Video, 
  ClipboardList, 
  Search,
  DollarSign,
  TrendingUp,
  ArrowUpRight,
  Quote,
  Users,
  Flag,
  GraduationCap,
  Mail,
  DoorOpen
} from "lucide-react";
import heroImage from "@assets/Gemini_Generated_Image_5hn15j5hn15j5hn1_1765685449411.png";
import coachesCornerImage from "@assets/yo_1765687973422.jpg";
import { motion, useScroll, useTransform, useSpring, MotionValue } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import ChatWidget from "@/components/ChatWidget";

// --- Custom Icons ---

function FootballIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12,2C6.48,2,2,6.48,2,12s4.48,10,10,10s10-4.48,10-10S17.52,2,12,2z M12,20c-4.41,0-8-3.59-8-8s3.59-8,8-8s8,3.59,8,8 S16.41,20,12,20z M12,4c0.55,0,1,0.45,1,1v14c0,0.55-0.45,1-1,1s-1-0.45-1-1V5C11,4.45,11.45,4,12,4z M7.5,7.5 C7.89,7.11,8.52,7.11,8.91,7.5l7.59,7.59c0.39,0.39,0.39,1.02,0,1.41s-1.02,0.39-1.41,0L7.5,8.91C7.11,8.52,7.11,7.89,7.5,7.5z M16.5,7.5c0.39-0.39,1.02-0.39,1.41,0s0.39,1.02,0,1.41L10.32,16.5c-0.39,0.39-1.02,0.39-1.41,0s-0.39-1.02,0-1.41 L16.5,7.5z" />
    </svg>
  );
}

function WhistleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M11 3v8h-3a5 5 0 0 1 -5 -5v-3a3 3 0 0 1 3 -3z" />
      <path d="M11 3a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3" />
      <path d="M14 8h5.5a2.5 2.5 0 0 1 0 5h-4.5" />
    </svg>
  );
}

// --- Parallax Components ---

function ParallaxFloatingItem({ 
  children, 
  yOffset = 100, 
  duration = 4, 
  delay = 0,
  className = "",
  rotate = true
}: { 
  children: React.ReactNode, 
  yOffset?: number, 
  duration?: number, 
  delay?: number,
  className?: string,
  rotate?: boolean
}) {
  return (
    <motion.div
      animate={{ 
        y: [0, -yOffset, 0],
        rotate: rotate ? [0, 10, -10, 0] : 0,
        scale: [1, 1.1, 1]
      }}
      transition={{ 
        duration: duration, 
        repeat: Infinity, 
        repeatType: "reverse", 
        ease: "easeInOut",
        delay: delay
      }}
      className={`absolute pointer-events-none z-0 will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
}

function ScrollParallax({ children, offset = 50, className = "" }: { children: React.ReactNode, offset?: number, className?: string }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"]
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }}>
        {children}
      </motion.div>
    </div>
  );
}

// --- Main Page Component ---

export default function LandingPage() {
  const [, setLocation] = useLocation();

  const handleLogin = () => {
    setLocation("/login");
  };

  const handleExplore = () => {
    setLocation("/database");
  };

  const { scrollYProgress } = useScroll();
  const backgroundY = useTransform(scrollYProgress, [0, 1], ["0%", "20%"]);
  const footballRotate = useTransform(scrollYProgress, [0, 1], [0, 360]);

  const portalOpenDate = new Date("2026-01-02T00:00:00");
  
  const calculateTimeLeft = () => {
    const now = new Date();
    const difference = portalOpenDate.getTime() - now.getTime();
    
    if (difference <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    
    return {
      days: Math.floor(difference / (1000 * 60 * 60 * 24)),
      hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((difference / 1000 / 60) % 60),
      seconds: Math.floor((difference / 1000) % 60)
    };
  };

  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const padZero = (num: number) => num.toString().padStart(2, '0');

  return (
    <div className="min-h-screen bg-white text-[#1a1a1a] overflow-hidden font-sans selection:bg-[#D4A843] selection:text-white">
      
      {/* BACKGROUND LAYER (Yard Lines) */}
      <motion.div 
        style={{ y: backgroundY }}
        className="fixed inset-0 z-0 pointer-events-none"
      >
        <div className="absolute inset-0 bg-[#E8F5E9]/30" /> {/* Subtle green tint */}
        {/* Yard Lines */}
        <div className="absolute inset-0" 
          style={{ 
            backgroundImage: `
              linear-gradient(to bottom, transparent 98%, rgba(34, 197, 94, 0.15) 99%, transparent 100%),
              repeating-linear-gradient(90deg, transparent, transparent 49px, rgba(34, 197, 94, 0.05) 50px, transparent 51px)
            `, 
            backgroundSize: "100% 100px" 
          }} 
        />
      </motion.div>

      {/* FLOATING ELEMENTS LAYER (Global) */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Large Footballs */}
        <motion.div style={{ rotate: footballRotate }} className="absolute top-[10%] left-[5%] opacity-10 text-[#1a1a1a]">
           <FootballIcon className="w-40 h-40" />
        </motion.div>
        <motion.div style={{ rotate: footballRotate }} className="absolute bottom-[20%] right-[5%] opacity-10 text-[#D4A843]">
           <FootballIcon className="w-32 h-32" />
        </motion.div>

        {/* Trophies & Stars */}
        <ParallaxFloatingItem yOffset={60} duration={6} className="top-[25%] right-[15%] opacity-20">
           <Trophy className="w-32 h-32 text-[#D4A843]" />
        </ParallaxFloatingItem>
        <ParallaxFloatingItem yOffset={40} duration={4} delay={1} className="top-[60%] left-[10%] opacity-15">
           <div className="flex gap-1">
             {[1,2,3,4,5].map(i => <Star key={i} className="w-8 h-8 text-[#D4A843] fill-[#D4A843]" />)}
           </div>
        </ParallaxFloatingItem>

        {/* Other Elements */}
        <ParallaxFloatingItem yOffset={80} duration={8} delay={2} className="bottom-[40%] right-[20%] opacity-10">
           <ClipboardList className="w-24 h-24 text-[#1a1a1a]" />
        </ParallaxFloatingItem>
        <ParallaxFloatingItem yOffset={50} duration={5} className="top-[15%] left-[40%] opacity-10">
           <Target className="w-20 h-20 text-red-500" />
        </ParallaxFloatingItem>
      </div>

      {/* Header */}
      <header className="h-20 border-b border-gray-100 sticky top-0 z-50 bg-white/90 backdrop-blur-md">
        <div className="container mx-auto px-6 h-full flex items-center justify-between">
          <div className="font-heading text-3xl font-bold tracking-wider text-[#1a1a1a]">
            CFB <span className="text-[#D4A843]">PIPELINE</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/about">
              <Button 
                variant="ghost" 
                className="hidden md:flex font-medium text-gray-600 hover:text-[#1a1a1a] hover:bg-gray-50"
                data-testid="button-about-header"
              >
                About
              </Button>
            </Link>
            <Button 
              variant="ghost" 
              className="hidden md:flex font-medium text-gray-600 hover:text-[#1a1a1a] hover:bg-gray-50"
              onClick={handleLogin}
              data-testid="button-login-header"
            >
              Log In
            </Button>
            <Button 
              className="bg-[#D4A843] text-white font-bold px-8 hover:bg-[#b58d33] transition-all shadow-lg hover:shadow-xl"
              onClick={() => setLocation("/pricing")}
              data-testid="button-free-trial-header"
            >
              Start Free Trial
            </Button>
          </div>
        </div>
      </header>

      {/* SECTION 1 - HERO */}
      <section className="relative py-20 lg:py-32 overflow-hidden z-10">
        <div className="container mx-auto px-6 relative">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div 
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="space-y-8 relative"
            >
              <ParallaxFloatingItem yOffset={-30} duration={3} className="-top-10 -left-10 opacity-30">
                 <WhistleIcon className="w-16 h-16 text-[#D4A843]" />
              </ParallaxFloatingItem>

              <h1 className="text-6xl lg:text-8xl font-heading font-bold leading-[0.9] text-[#1a1a1a] tracking-tight">
                YOUR PATH TO THE <br />
                <span className="text-[#D4A843]">
                  ROSTER STARTS HERE.
                </span>
              </h1>
              <p className="text-xl text-gray-600 leading-relaxed max-w-lg font-medium">
                The "Zillow for College Football Roster Spots." Connect with coaches, track portal windows, and find your perfect fit.
              </p>
              
              <motion.div 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="inline-block"
              >
                <Button 
                  size="lg" 
                  className="h-16 px-10 text-xl font-heading tracking-wide bg-[#D4A843] text-white hover:bg-[#b58d33] transition-all shadow-xl shadow-[#D4A843]/20"
                  onClick={handleExplore}
                >
                  EXPLORE FREE COACH DATABASE <ArrowRight className="ml-2 h-6 w-6" />
                </Button>
              </motion.div>

              <div className="flex items-center gap-6 text-sm text-gray-500 pt-4 font-mono uppercase tracking-widest">
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-[#D4A843] fill-[#D4A843]" />
                  <span>1,600+ Active Coaches</span>
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#D4A843]" />
                  <span>Real-time Intel</span>
                </div>
              </div>
            </motion.div>

            <ScrollParallax offset={-50}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, rotate: 5 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ duration: 1, delay: 0.2 }}
                className="relative group"
              >
                <div className="absolute -inset-4 bg-gradient-to-tr from-[#D4A843]/20 to-transparent rounded-full blur-3xl -z-10" />
                <img 
                  src={heroImage} 
                  alt="Scouting desk with laptop, stopwatch, whistle and scouting notes" 
                  className="w-full max-w-xl mx-auto rounded-2xl shadow-2xl border border-white relative z-10 hover:scale-[1.02] transition-transform duration-500"
                />
                
                {/* Floating UI Badges on Image */}
                <motion.div 
                  animate={{ y: [0, -15, 0] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute -left-6 bottom-10 bg-white border border-[#22c55e]/30 p-4 rounded-xl shadow-2xl z-20"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-3 w-3 rounded-full bg-[#22c55e] animate-pulse" />
                    <span className="font-heading text-xl text-[#1a1a1a]">PORTAL OPEN</span>
                  </div>
                </motion.div>
              </motion.div>
            </ScrollParallax>
          </div>
        </div>
      </section>

      {/* SECTION 2 - HOW IT WORKS */}
      <section className="py-24 relative z-10 border-t border-gray-100 bg-[#F8F9FA]">
        <div className="container mx-auto px-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-20 relative"
          >
            <ParallaxFloatingItem yOffset={40} duration={5} className="absolute -top-10 left-[20%] opacity-20">
              <Mail className="w-16 h-16 text-[#D4A843]" />
            </ParallaxFloatingItem>
            
            <h2 className="text-4xl md:text-6xl font-heading font-bold text-[#1a1a1a] mb-4">
              FROM UNKNOWN TO <span className="text-[#D4A843]">UNSTOPPABLE</span>
            </h2>
            <div className="h-1 w-24 bg-[#D4A843] mx-auto rounded-full" />
          </motion.div>

          <div className="grid md:grid-cols-3 gap-12 relative">
            <StepCard 
              number="01" 
              title="Build Your Profile" 
              icon={ClipboardList} 
              delay={0}
              extraIcon={<GraduationCap className="w-12 h-12 text-gray-200 absolute -top-4 -right-4" />}
            />
            <StepCard 
              number="02" 
              title="Connect with Coaches" 
              icon={Users} 
              delay={0.2} 
              extraIcon={<WhistleIcon className="w-12 h-12 text-gray-200 absolute -bottom-4 -right-4" />}
            />
            <StepCard 
              number="03" 
              title="Track Recruitment" 
              icon={Target} 
              delay={0.4} 
              extraIcon={<Timer className="w-12 h-12 text-gray-200 absolute top-4 -left-4" />}
            />
          </div>
        </div>
      </section>

      {/* SECTION 3 - COACH DATABASE PREVIEW */}
      <section className="py-32 relative overflow-hidden bg-white">
        <div className="container mx-auto px-6 relative z-10">
          <div className="flex flex-col md:flex-row items-center justify-between mb-16">
            <motion.div
              initial={{ x: -50, opacity: 0 }}
              whileInView={{ x: 0, opacity: 1 }}
              viewport={{ once: true }}
            >
              <h2 className="text-5xl md:text-7xl font-heading font-bold text-[#1a1a1a] leading-none">
                1,600+ COACHES. <br />
                <span className="text-[#D4A843]">OVER 200+ SCHOOLS.</span>
              </h2>
            </motion.div>
            
            <motion.div
              initial={{ x: 50, opacity: 0 }}
              whileInView={{ x: 0, opacity: 1 }}
              viewport={{ once: true }}
              className="mt-8 md:mt-0 relative w-full md:w-auto"
            >
              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-[#D4A843] to-[#F5E0A3] rounded-full opacity-30 group-hover:opacity-60 blur transition duration-500"></div>
                <div className="relative">
                  <Input 
                    placeholder="Find a coach..." 
                    className="w-full md:w-80 bg-white border-gray-200 text-[#1a1a1a] pl-12 h-14 rounded-full shadow-lg focus:ring-[#D4A843] focus:border-[#D4A843]" 
                  />
                  <Search className="absolute left-4 top-4 text-[#D4A843] h-6 w-6" />
                </div>
              </div>
            </motion.div>
          </div>

          {/* Coaches Corner Image */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-12"
          >
            <img 
              src={coachesCornerImage} 
              alt="Coaches Corner - headset and whistle" 
              className="w-full max-w-2xl mx-auto rounded-2xl shadow-xl border border-gray-100"
            />
          </motion.div>

          {/* 3D Parallax Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 perspective-1000">
             <CoachParallaxCard 
               name="Marcus Thompson" 
               school="Georgia" 
               title="Quality Control Analyst" 
               division="FBS" 
               delay={0}
             />
             <CoachParallaxCard 
               name="David Mitchell" 
               school="Penn State" 
               title="Tight Ends Coach" 
               division="FBS" 
               delay={0.1}
             />
             <CoachParallaxCard 
               name="Sarah Williams" 
               school="Texas A&M" 
               title="Director of Player Personnel" 
               division="FBS" 
               delay={0.2}
             />
          </div>
        </div>
      </section>

      {/* SECTION 4 - TRANSFER PORTAL COUNTDOWN */}
      <section className="py-32 relative z-10 bg-[#F8F9FA] border-y border-gray-100 overflow-hidden">
        <ParallaxFloatingItem yOffset={100} duration={10} className="top-10 right-[10%] opacity-10">
           <DoorOpen className="w-64 h-64 text-[#1a1a1a]" />
        </ParallaxFloatingItem>

        <div className="container mx-auto px-6 text-center relative z-10">
          <h2 className="text-5xl md:text-8xl font-heading font-bold text-[#1a1a1a] mb-12">
            THE PORTAL WAITS <br />
            <span className="text-gray-300">FOR NO ONE</span>
          </h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            <CountdownBox value={padZero(timeLeft.days)} label="Days" />
            <CountdownBox value={padZero(timeLeft.hours)} label="Hours" />
            <CountdownBox value={padZero(timeLeft.minutes)} label="Minutes" />
            <CountdownBox value={padZero(timeLeft.seconds)} label="Seconds" />
          </div>

          <motion.div 
            className="mt-16"
            whileHover={{ scale: 1.02 }}
          >
             <Button variant="outline" className="border-[#D4A843] text-[#D4A843] hover:bg-[#D4A843] hover:text-white h-12 px-8 uppercase tracking-widest font-bold shadow-sm">
               Get Window Alerts
             </Button>
          </motion.div>
        </div>
      </section>

      {/* SECTION 5 - ROSTER OPPORTUNITIES */}
      <section className="py-32 relative bg-white">
        <div className="container mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
             <div>
               <h2 className="text-5xl font-heading font-bold text-[#1a1a1a] mb-6">
                 FIND YOUR <span className="text-[#D4A843]">FIT</span>
               </h2>
               <p className="text-gray-600 text-lg mb-8 leading-relaxed">
                 Don't waste time contacting full position rooms. Our intelligence platform identifies schools with immediate roster needs based on draft departures and transfers.
               </p>
               
               <div className="space-y-4">
                 <OpportunityRow school="LSU" need="Cornerback" count={3} />
                 <OpportunityRow school="Florida State" need="Quarterback" count={1} />
                 <OpportunityRow school="Clemson" need="Wide Receiver" count={2} />
               </div>
             </div>

             <div className="relative h-[500px] w-full bg-[#F8F9FA] rounded-2xl border border-gray-200 p-8 overflow-hidden group shadow-inner">
                {/* Floating Map Pins */}
                <ParallaxFloatingItem yOffset={-40} duration={4} className="top-1/4 left-1/4">
                   <MapPin className="h-12 w-12 text-[#D4A843] drop-shadow-lg" />
                </ParallaxFloatingItem>
                <ParallaxFloatingItem yOffset={-60} duration={5} delay={1} className="top-1/2 right-1/4">
                   <MapPin className="h-10 w-10 text-gray-300" />
                </ParallaxFloatingItem>
                <ParallaxFloatingItem yOffset={-30} duration={6} delay={2} className="bottom-1/4 left-1/2">
                   <MapPin className="h-8 w-8 text-gray-300" />
                </ParallaxFloatingItem>
                
                <ParallaxFloatingItem yOffset={20} duration={3} className="bottom-10 right-10 opacity-10">
                   <DollarSign className="w-24 h-24 text-green-600" />
                </ParallaxFloatingItem>

                {/* Simulated Map UI */}
                <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-white to-transparent z-10" />
             </div>
          </div>
        </div>
      </section>

      {/* SECTION 6 - STRATEGY */}
      <section className="py-24 bg-[#F8F9FA] border-t border-gray-100">
        <div className="container mx-auto px-6">
          <h2 className="text-center text-4xl font-heading font-bold text-[#1a1a1a] mb-16">
            RECRUIT LIKE AN <span className="text-[#D4A843]">AGENT</span>
          </h2>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StrategyCard icon={DollarSign} title="Know Your Value" desc="Understand NIL market rates for your position." />
            <StrategyCard icon={Target} title="Target Deficits" desc="Find teams that desperately need you." />
            <StrategyCard icon={ArrowUpRight} title="Draft Departures" desc="Track NFL declarations opening up spots." />
            <StrategyCard icon={Users} title="Coaching Changes" desc="Leverage the 30-day window chaos." />
          </div>
        </div>
      </section>

      {/* SECTION 6.5 - ALL DIVISIONS */}
      <section className="py-20 bg-white border-t border-gray-100">
        <div className="container mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl md:text-5xl font-heading font-bold text-[#1a1a1a] mb-4">
              COVERING <span className="text-[#D4A843]">ALL DIVISIONS</span>
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              From FBS powerhouses to D3 programs, we have intel on every level of college football.
            </p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0 }}
              className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 text-center border border-[#D4A843]/30 hover:border-[#D4A843] hover:shadow-lg transition-all group"
            >
              <img 
                src="/attached_assets/generated_images/fbs_division_shield_logo.png" 
                alt="FBS Logo"
                className="h-16 w-16 object-contain mx-auto mb-3 group-hover:scale-110 transition-transform"
              />
              <h3 className="font-heading font-bold text-xl text-[#D4A843]">FBS</h3>
              <p className="text-sm text-gray-300 mt-1">Power 4 & Group of 5</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 text-center border border-[#D4A843]/30 hover:border-[#D4A843] hover:shadow-lg transition-all group"
            >
              <img 
                src="/attached_assets/generated_images/fcs_division_shield_logo.png" 
                alt="FCS Logo"
                className="h-16 w-16 object-contain mx-auto mb-3 group-hover:scale-110 transition-transform"
              />
              <h3 className="font-heading font-bold text-xl text-[#D4A843]">FCS</h3>
              <p className="text-sm text-gray-300 mt-1">Division I Scholarship</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 text-center border border-[#D4A843]/30 hover:border-[#D4A843] hover:shadow-lg transition-all group"
            >
              <img 
                src="/attached_assets/generated_images/d2_division_circle_logo.png" 
                alt="Division II Logo"
                className="h-16 w-16 object-contain mx-auto mb-3 group-hover:scale-110 transition-transform"
              />
              <h3 className="font-heading font-bold text-xl text-[#D4A843]">Division II</h3>
              <p className="text-sm text-gray-300 mt-1">Partial Scholarships</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 text-center border border-[#D4A843]/30 hover:border-[#D4A843] hover:shadow-lg transition-all group"
            >
              <img 
                src="/attached_assets/generated_images/d3_division_circle_logo.png" 
                alt="Division III Logo"
                className="h-16 w-16 object-contain mx-auto mb-3 group-hover:scale-110 transition-transform"
              />
              <h3 className="font-heading font-bold text-xl text-[#D4A843]">Division III</h3>
              <p className="text-sm text-gray-300 mt-1">Academic Excellence</p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 7 - SOCIAL PROOF */}
      <section className="py-24 bg-white relative overflow-hidden">
        <div className="container mx-auto px-6 text-center">
           <Quote className="h-12 w-12 text-[#D4A843] mx-auto mb-6 opacity-50" />
           <h2 className="text-3xl md:text-5xl font-heading font-bold text-[#1a1a1a] mb-12">
             ATHLETES WHO FOUND THEIR ROSTER
           </h2>

           <div className="grid md:grid-cols-3 gap-8">
              <TestimonialCard 
                quote="I found my new home in 3 days thanks to the Coach Database."
                author="Former D2 -> FBS Starter"
                stars={5}
              />
              <TestimonialCard 
                quote="The Intel dashboard knew about the coaching change before Twitter did."
                author="FCS All-American"
                stars={5}
              />
              <TestimonialCard 
                quote="Best investment I made for my career. Simple as that."
                author="JUCO Transfer"
                stars={5}
              />
           </div>
        </div>
      </section>

      {/* CTA FOOTER */}
      <section className="py-32 relative bg-[#D4A843] overflow-hidden">
        <div className="absolute inset-0 bg-white opacity-5" /> 
        
        <div className="container mx-auto px-6 relative z-10 text-center space-y-8">
           <ParallaxFloatingItem yOffset={20} duration={2} className="top-0 left-1/2 -translate-x-1/2 opacity-50">
             <Trophy className="h-32 w-32 text-white" />
           </ParallaxFloatingItem>

           <h2 className="text-6xl md:text-9xl font-heading font-bold text-white tracking-tighter drop-shadow-md">
             YOUR ROSTER SPOT <br /> IS WAITING.
           </h2>
           
           <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
             <Button 
               className="h-20 px-12 text-2xl font-bold bg-white text-[#D4A843] hover:bg-gray-100 transition-all shadow-2xl border-2 border-white/50"
               onClick={handleExplore}
             >
               START EXPLORING FREE
             </Button>
           </motion.div>
        </div>
      </section>

      <ChatWidget />
    </div>
  );
}

// --- Sub-Components ---

function StepCard({ number, title, icon: Icon, delay, extraIcon }: any) {
  return (
    <ScrollParallax offset={20}>
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        whileInView={{ opacity: 1, x: 0 }}
        transition={{ delay, duration: 0.5 }}
        viewport={{ once: true }}
        className="bg-white p-8 rounded-2xl border border-gray-100 relative z-10 hover:border-[#D4A843]/50 transition-colors group shadow-lg"
      >
        {extraIcon}
        <div className="text-6xl font-heading font-bold text-gray-100 mb-4 absolute top-4 right-6 group-hover:text-[#D4A843]/10 transition-colors">
          {number}
        </div>
        <div className="h-16 w-16 bg-[#D4A843]/10 rounded-xl flex items-center justify-center mb-6 group-hover:bg-[#D4A843] transition-colors duration-300">
          <Icon className="h-8 w-8 text-[#D4A843] group-hover:text-white transition-colors" />
        </div>
        <h3 className="text-2xl font-heading font-bold text-[#1a1a1a] mb-2">{title}</h3>
        <p className="text-gray-500 text-sm">Step-by-step guidance to ensure you don't miss a single opportunity.</p>
      </motion.div>
    </ScrollParallax>
  )
}

function CoachParallaxCard({ name, school, title, division, delay }: any) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 50, rotateX: 10 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.6 }}
      whileHover={{ y: -10, rotateX: 5, boxShadow: "0 25px 50px -12px rgba(212,168,67,0.25)" }}
      className="bg-white p-6 rounded-xl border border-gray-100 relative overflow-hidden group transform transition-all duration-300 shadow-lg hover:shadow-xl"
    >
      <div className="absolute top-0 right-0 bg-[#D4A843] text-white text-xs font-bold px-3 py-1 rounded-bl-lg shadow-sm">
        {division}
      </div>
      <div className="flex items-center gap-4 mb-4">
        <div className="h-14 w-14 bg-gray-50 rounded-full flex items-center justify-center font-bold text-2xl text-gray-400 group-hover:bg-[#D4A843] group-hover:text-white transition-colors">
          {name.charAt(0)}
        </div>
        <div>
          <h3 className="text-xl font-bold text-[#1a1a1a]">{name}</h3>
          <p className="text-sm text-gray-500 font-medium">{school}</p>
        </div>
      </div>
      <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
        <span className="text-sm font-bold text-gray-400">{title}</span>
        <div className="flex gap-2">
           <div className="h-8 w-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-500">
             <Users className="h-4 w-4" />
           </div>
        </div>
      </div>
    </motion.div>
  )
}

function CountdownBox({ value, label }: any) {
  return (
    <div className="bg-white border border-gray-100 p-4 rounded-xl text-center shadow-md">
      <div className="text-4xl md:text-6xl font-heading font-bold text-[#1a1a1a] mb-1 font-mono">
        {value}
      </div>
      <div className="text-xs text-[#D4A843] uppercase tracking-widest font-bold">{label}</div>
    </div>
  )
}

function OpportunityRow({ school, need, count }: any) {
  return (
    <motion.div 
      initial={{ x: -20, opacity: 0 }}
      whileInView={{ x: 0, opacity: 1 }}
      viewport={{ once: true }}
      className="flex items-center justify-between bg-white p-4 rounded-lg border border-gray-100 hover:border-[#D4A843]/30 transition-colors cursor-pointer shadow-sm hover:shadow-md"
    >
      <div className="flex items-center gap-4">
        <div className="h-10 w-10 bg-gray-50 rounded-full flex items-center justify-center font-bold text-[#1a1a1a]">
          {school.charAt(0)}
        </div>
        <div>
          <div className="font-bold text-[#1a1a1a]">{school}</div>
          <div className="text-xs text-gray-500">Needs: <span className="text-[#D4A843] font-semibold">{need}</span></div>
        </div>
      </div>
      <Badge className="bg-[#D4A843] text-white hover:bg-[#b58d33] border-none">
        {count} Spots
      </Badge>
    </motion.div>
  )
}

function StrategyCard({ icon: Icon, title, desc }: any) {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="bg-white p-6 rounded-xl border border-gray-100 hover:border-[#D4A843] transition-colors group shadow-sm hover:shadow-lg"
    >
      <Icon className="h-8 w-8 text-gray-400 group-hover:text-[#D4A843] mb-4 transition-colors" />
      <h3 className="text-lg font-bold text-[#1a1a1a] mb-2">{title}</h3>
      <p className="text-sm text-gray-500">{desc}</p>
    </motion.div>
  )
}

function TestimonialCard({ quote, author, stars }: any) {
  return (
    <motion.div 
      whileHover={{ scale: 1.02 }}
      className="bg-white p-8 rounded-2xl border border-gray-100 relative shadow-lg"
    >
      <div className="flex justify-center gap-1 mb-6">
        {[...Array(stars)].map((_, i) => (
          <Star key={i} className="h-4 w-4 text-[#D4A843] fill-[#D4A843]" />
        ))}
      </div>
      <p className="text-[#1a1a1a] text-lg font-medium mb-6 leading-relaxed">"{quote}"</p>
      <div className="text-sm font-bold text-gray-400 uppercase tracking-widest">{author}</div>
    </motion.div>
  )
}
