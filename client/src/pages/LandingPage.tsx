
import { useRef } from "react";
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
  Users
} from "lucide-react";
import headsetImage from "@/assets/coaches-corner.jpg";
import { motion, useScroll, useTransform, useSpring, MotionValue } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

// --- Parallax Components ---

function ParallaxFloatingItem({ 
  children, 
  yOffset = 50, 
  duration = 3, 
  delay = 0,
  className = ""
}: { 
  children: React.ReactNode, 
  yOffset?: number, 
  duration?: number, 
  delay?: number,
  className?: string 
}) {
  return (
    <motion.div
      animate={{ 
        y: [0, -yOffset, 0],
        rotate: [0, 5, -5, 0]
      }}
      transition={{ 
        duration: duration, 
        repeat: Infinity, 
        repeatType: "reverse", 
        ease: "easeInOut",
        delay: delay
      }}
      className={`absolute pointer-events-none z-0 ${className}`}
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
    setLocation("/dashboard");
  };

  const { scrollYProgress } = useScroll();
  const backgroundY = useTransform(scrollYProgress, [0, 1], ["0%", "20%"]);

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white overflow-hidden font-sans selection:bg-[#D4A843] selection:text-black">
      
      {/* BACKGROUND PARALLAX LAYER */}
      <motion.div 
        style={{ y: backgroundY }}
        className="fixed inset-0 z-0 pointer-events-none opacity-20"
      >
        {/* Faded Yard Lines */}
        <div className="absolute inset-0" 
          style={{ 
            backgroundImage: "linear-gradient(to bottom, transparent 49%, #ffffff 50%, transparent 51%)", 
            backgroundSize: "100% 100px" 
          }} 
        />
        {/* Stadium Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-[#D4A843] opacity-20 blur-[150px]" />
      </motion.div>

      {/* FLOATING ELEMENTS LAYER (Global) */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <ParallaxFloatingItem yOffset={30} duration={5} className="top-[15%] left-[5%] opacity-10">
           <Trophy className="w-24 h-24 text-[#D4A843]" />
        </ParallaxFloatingItem>
        <ParallaxFloatingItem yOffset={40} duration={7} delay={1} className="top-[40%] right-[8%] opacity-10">
           <Timer className="w-32 h-32 text-white" />
        </ParallaxFloatingItem>
        <ParallaxFloatingItem yOffset={25} duration={6} delay={2} className="bottom-[20%] left-[10%] opacity-10">
           <Video className="w-20 h-20 text-[#D4A843]" />
        </ParallaxFloatingItem>
      </div>

      {/* Header */}
      <header className="h-20 border-b border-white/10 sticky top-0 z-50 bg-[#0f0f0f]/80 backdrop-blur-md">
        <div className="container mx-auto px-6 h-full flex items-center justify-between">
          <div className="font-heading text-3xl font-bold tracking-wider text-white">
            CFB <span className="text-[#D4A843]">PIPELINE</span>
          </div>
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              className="hidden md:flex font-medium text-gray-400 hover:text-white hover:bg-white/5"
              onClick={handleLogin}
            >
              Sign In
            </Button>
            <Button 
              className="bg-[#D4A843] text-[#0f0f0f] font-bold px-8 hover:bg-[#b58d33] transition-all shadow-[0_0_20px_rgba(212,168,67,0.3)] hover:shadow-[0_0_30px_rgba(212,168,67,0.5)]"
              onClick={handleLogin}
            >
              Login
            </Button>
          </div>
        </div>
      </header>

      {/* SECTION 1 - HERO */}
      <section className="relative py-20 lg:py-32 overflow-hidden z-10">
        <div className="container mx-auto px-6 relative">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="space-y-8 relative"
            >
               {/* Decorative Footballs Floating Up */}
               <ParallaxFloatingItem yOffset={60} duration={4} className="-top-20 -left-20 opacity-20">
                  <div className="w-16 h-24 border-2 border-[#D4A843] rounded-[50%] rotate-45" />
               </ParallaxFloatingItem>

              <h1 className="text-6xl lg:text-8xl font-heading font-bold leading-[0.9] text-white tracking-tight">
                YOUR PATH TO THE <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#D4A843] to-[#F5E0A3]">
                  ROSTER STARTS HERE.
                </span>
              </h1>
              <p className="text-xl text-gray-400 leading-relaxed max-w-lg">
                The "Zillow for College Football Roster Spots." Connect with coaches, track portal windows, and find your perfect fit.
              </p>
              
              <motion.div 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="inline-block"
              >
                <Button 
                  size="lg" 
                  className="h-16 px-10 text-xl font-heading tracking-wide bg-[#D4A843] text-[#0f0f0f] hover:bg-[#F5E0A3] transition-all shadow-[0_0_30px_rgba(212,168,67,0.4)]"
                  onClick={handleLogin}
                >
                  BUILD YOUR FREE PROFILE <ArrowRight className="ml-2 h-6 w-6" />
                </Button>
              </motion.div>

              <div className="flex items-center gap-6 text-sm text-gray-500 pt-4 font-mono uppercase tracking-widest">
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-[#D4A843]" />
                  <span>500+ Active Coaches</span>
                </div>
                <div className="flex items-center gap-2">
                  <ActivityIcon className="h-4 w-4 text-[#D4A843]" />
                  <span>Real-time Intel</span>
                </div>
              </div>
            </motion.div>

            <ScrollParallax offset={-30}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, rotate: -5 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ duration: 1, delay: 0.2 }}
                className="relative group"
              >
                <div className="absolute -inset-1 bg-gradient-to-r from-[#D4A843] to-transparent rounded-2xl blur-2xl opacity-30 group-hover:opacity-50 transition-opacity duration-500" />
                <img 
                  src={headsetImage} 
                  alt="Coaches Corner Headset" 
                  className="w-full max-w-xl mx-auto rounded-2xl shadow-2xl border border-white/10 relative z-10 grayscale-[30%] group-hover:grayscale-0 transition-all duration-700"
                />
                
                {/* Floating UI Badges on Image */}
                <motion.div 
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute -right-6 top-10 bg-[#0f0f0f] border border-[#D4A843] p-4 rounded-xl shadow-2xl z-20"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-3 w-3 rounded-full bg-green-500 animate-pulse" />
                    <span className="font-heading text-xl text-white">PORTAL OPEN</span>
                  </div>
                </motion.div>
              </motion.div>
            </ScrollParallax>
          </div>
        </div>
      </section>

      {/* SECTION 2 - HOW IT WORKS */}
      <section className="py-24 relative z-10 border-t border-white/5 bg-[#0f0f0f]">
        <div className="container mx-auto px-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-20"
          >
            <h2 className="text-4xl md:text-6xl font-heading font-bold text-white mb-4">
              FROM UNKNOWN TO <span className="text-[#D4A843]">UNSTOPPABLE</span>
            </h2>
            <div className="h-1 w-24 bg-[#D4A843] mx-auto rounded-full" />
          </motion.div>

          <div className="grid md:grid-cols-3 gap-12 relative">
            {/* Connecting Line */}
            <div className="hidden md:block absolute top-12 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-[#D4A843]/30 to-transparent" />

            <StepCard 
              number="01" 
              title="Build Your Profile" 
              icon={ClipboardList} 
              delay={0}
            />
            <StepCard 
              number="02" 
              title="Connect with Coaches" 
              icon={Users} 
              delay={0.2} 
            />
            <StepCard 
              number="03" 
              title="Track Recruitment" 
              icon={Target} 
              delay={0.4} 
            />
          </div>
        </div>
      </section>

      {/* SECTION 3 - COACH DATABASE PREVIEW */}
      <section className="py-32 relative overflow-hidden bg-gradient-to-b from-[#0f0f0f] to-[#151515]">
        <div className="container mx-auto px-6 relative z-10">
          <div className="flex flex-col md:flex-row items-center justify-between mb-16">
            <motion.div
              initial={{ x: -50, opacity: 0 }}
              whileInView={{ x: 0, opacity: 1 }}
              viewport={{ once: true }}
            >
              <h2 className="text-5xl md:text-7xl font-heading font-bold text-white leading-none">
                500+ COACHES. <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-500">ONE SEARCH.</span>
              </h2>
            </motion.div>
            
            <motion.div
              initial={{ x: 50, opacity: 0 }}
              whileInView={{ x: 0, opacity: 1 }}
              viewport={{ once: true }}
              className="mt-8 md:mt-0 relative w-full md:w-auto"
            >
              <div className="relative">
                <Input 
                  placeholder="Find a coach..." 
                  className="w-full md:w-80 bg-white/5 border-[#D4A843]/30 text-white pl-12 h-14 rounded-full focus:ring-[#D4A843] focus:border-[#D4A843]" 
                />
                <Search className="absolute left-4 top-4 text-[#D4A843] h-6 w-6" />
              </div>
            </motion.div>
          </div>

          {/* 3D Parallax Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 perspective-1000">
             <CoachParallaxCard 
               name="Lincoln Riley" 
               school="USC" 
               title="Head Coach" 
               division="FBS" 
               delay={0}
             />
             <CoachParallaxCard 
               name="Ryan Day" 
               school="Ohio State" 
               title="Head Coach" 
               division="FBS" 
               delay={0.1}
             />
             <CoachParallaxCard 
               name="Deion Sanders" 
               school="Colorado" 
               title="Head Coach" 
               division="FBS" 
               delay={0.2}
             />
          </div>
        </div>
      </section>

      {/* SECTION 4 - TRANSFER PORTAL COUNTDOWN */}
      <section className="py-32 relative z-10 bg-[#0f0f0f] border-y border-white/5">
        <div className="absolute inset-0 overflow-hidden">
           <div className="absolute -right-20 top-0 w-[500px] h-[500px] bg-[#D4A843] opacity-5 blur-[100px] rounded-full" />
        </div>

        <div className="container mx-auto px-6 text-center">
          <motion.div
             initial={{ scale: 0.8, opacity: 0 }}
             whileInView={{ scale: 1, opacity: 1 }}
             viewport={{ once: true }}
             className="inline-flex items-center gap-2 mb-6 bg-red-500/10 border border-red-500/30 px-4 py-2 rounded-full"
          >
             <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
             <span className="text-red-400 font-mono text-sm tracking-widest uppercase">Portal Status: Closed</span>
          </motion.div>

          <h2 className="text-5xl md:text-8xl font-heading font-bold text-white mb-12">
            THE PORTAL WAITS <br />
            <span className="text-white/20">FOR NO ONE</span>
          </h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            <CountdownBox value="11" label="Days" />
            <CountdownBox value="04" label="Hours" />
            <CountdownBox value="32" label="Minutes" />
            <CountdownBox value="15" label="Seconds" />
          </div>

          <motion.div 
            className="mt-16"
            whileHover={{ scale: 1.02 }}
          >
             <Button variant="outline" className="border-[#D4A843] text-[#D4A843] hover:bg-[#D4A843] hover:text-black h-12 px-8 uppercase tracking-widest font-bold">
               Get Window Alerts
             </Button>
          </motion.div>
        </div>
      </section>

      {/* SECTION 5 - ROSTER OPPORTUNITIES */}
      <section className="py-32 relative bg-[#121212]">
        <div className="container mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
             <div>
               <h2 className="text-5xl font-heading font-bold text-white mb-6">
                 FIND YOUR <span className="text-[#D4A843]">FIT</span>
               </h2>
               <p className="text-gray-400 text-lg mb-8 leading-relaxed">
                 Don't waste time contacting full position rooms. Our intelligence platform identifies schools with immediate roster needs based on draft departures and transfers.
               </p>
               
               <div className="space-y-4">
                 <OpportunityRow school="LSU" need="Cornerback" count={3} />
                 <OpportunityRow school="Florida State" need="Quarterback" count={1} />
                 <OpportunityRow school="Clemson" need="Wide Receiver" count={2} />
               </div>
             </div>

             <div className="relative h-[500px] w-full bg-[#0f0f0f] rounded-2xl border border-white/10 p-8 overflow-hidden group">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5" />
                
                {/* Floating Map Pins */}
                <ParallaxFloatingItem yOffset={-40} duration={4} className="top-1/4 left-1/4">
                   <MapPin className="h-12 w-12 text-[#D4A843] drop-shadow-[0_0_15px_rgba(212,168,67,0.5)]" />
                </ParallaxFloatingItem>
                <ParallaxFloatingItem yOffset={-60} duration={5} delay={1} className="top-1/2 right-1/4">
                   <MapPin className="h-10 w-10 text-white/50" />
                </ParallaxFloatingItem>
                <ParallaxFloatingItem yOffset={-30} duration={6} delay={2} className="bottom-1/4 left-1/2">
                   <MapPin className="h-8 w-8 text-white/30" />
                </ParallaxFloatingItem>

                {/* Simulated Map UI */}
                <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-[#0f0f0f] to-transparent z-10" />
             </div>
          </div>
        </div>
      </section>

      {/* SECTION 6 - STRATEGY */}
      <section className="py-24 bg-[#0f0f0f] border-t border-white/5">
        <div className="container mx-auto px-6">
          <h2 className="text-center text-4xl font-heading font-bold text-white mb-16">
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

      {/* SECTION 7 - SOCIAL PROOF */}
      <section className="py-24 bg-[#151515] relative overflow-hidden">
        <div className="container mx-auto px-6 text-center">
           <Quote className="h-12 w-12 text-[#D4A843] mx-auto mb-6 opacity-50" />
           <h2 className="text-3xl md:text-5xl font-heading font-bold text-white mb-12">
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
        <div className="absolute inset-0 bg-[#0f0f0f] opacity-90" /> {/* Dark overlay */}
        
        <div className="container mx-auto px-6 relative z-10 text-center space-y-8">
           <ParallaxFloatingItem yOffset={20} duration={2} className="top-0 left-1/2 -translate-x-1/2 opacity-50">
             <Trophy className="h-32 w-32 text-[#D4A843]" />
           </ParallaxFloatingItem>

           <h2 className="text-6xl md:text-9xl font-heading font-bold text-white tracking-tighter">
             YOUR ROSTER SPOT <br /> IS WAITING.
           </h2>
           
           <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
             <Button 
               className="h-20 px-12 text-2xl font-bold bg-[#D4A843] text-black hover:bg-white hover:text-black transition-all shadow-2xl"
               onClick={handleLogin}
             >
               BUILD YOUR FREE PROFILE
             </Button>
           </motion.div>
        </div>
      </section>

    </div>
  );
}

// --- Sub-Components ---

function StepCard({ number, title, icon: Icon, delay }: any) {
  return (
    <ScrollParallax offset={20}>
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        whileInView={{ opacity: 1, x: 0 }}
        transition={{ delay, duration: 0.5 }}
        viewport={{ once: true }}
        className="bg-[#1a1a1a] p-8 rounded-2xl border border-white/5 relative z-10 hover:border-[#D4A843]/50 transition-colors group"
      >
        <div className="text-6xl font-heading font-bold text-white/5 mb-4 absolute top-4 right-6 group-hover:text-[#D4A843]/10 transition-colors">
          {number}
        </div>
        <div className="h-16 w-16 bg-[#D4A843]/10 rounded-xl flex items-center justify-center mb-6 group-hover:bg-[#D4A843] transition-colors duration-300">
          <Icon className="h-8 w-8 text-[#D4A843] group-hover:text-black transition-colors" />
        </div>
        <h3 className="text-2xl font-heading font-bold text-white mb-2">{title}</h3>
        <p className="text-gray-400 text-sm">Step-by-step guidance to ensure you don't miss a single opportunity.</p>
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
      whileHover={{ y: -10, rotateX: 5, boxShadow: "0 20px 40px -10px rgba(212,168,67,0.15)" }}
      className="bg-white p-6 rounded-xl border border-white/10 relative overflow-hidden group transform transition-all duration-300"
    >
      <div className="absolute top-0 right-0 bg-[#D4A843] text-black text-xs font-bold px-3 py-1 rounded-bl-lg">
        {division}
      </div>
      <div className="flex items-center gap-4 mb-4">
        <div className="h-14 w-14 bg-gray-100 rounded-full flex items-center justify-center font-bold text-2xl text-gray-400 group-hover:bg-[#D4A843] group-hover:text-black transition-colors">
          {name.charAt(0)}
        </div>
        <div>
          <h3 className="text-xl font-bold text-black">{name}</h3>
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
    <div className="bg-[#1a1a1a] border border-white/10 p-4 rounded-xl text-center">
      <div className="text-4xl md:text-6xl font-heading font-bold text-white mb-1 font-mono">
        {value}
      </div>
      <div className="text-xs text-[#D4A843] uppercase tracking-widest">{label}</div>
    </div>
  )
}

function OpportunityRow({ school, need, count }: any) {
  return (
    <motion.div 
      initial={{ x: -20, opacity: 0 }}
      whileInView={{ x: 0, opacity: 1 }}
      viewport={{ once: true }}
      className="flex items-center justify-between bg-[#1a1a1a] p-4 rounded-lg border border-white/5 hover:border-[#D4A843]/30 transition-colors cursor-pointer"
    >
      <div className="flex items-center gap-4">
        <div className="h-10 w-10 bg-white/5 rounded-full flex items-center justify-center font-bold text-white">
          {school.charAt(0)}
        </div>
        <div>
          <div className="font-bold text-white">{school}</div>
          <div className="text-xs text-gray-400">Needs: <span className="text-[#D4A843]">{need}</span></div>
        </div>
      </div>
      <Badge className="bg-[#D4A843] text-black hover:bg-white border-none">
        {count} Spots
      </Badge>
    </motion.div>
  )
}

function StrategyCard({ icon: Icon, title, desc }: any) {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="bg-[#151515] p-6 rounded-xl border border-white/5 hover:border-[#D4A843] transition-colors group"
    >
      <Icon className="h-8 w-8 text-gray-500 group-hover:text-[#D4A843] mb-4 transition-colors" />
      <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
      <p className="text-sm text-gray-400">{desc}</p>
    </motion.div>
  )
}

function TestimonialCard({ quote, author, stars }: any) {
  return (
    <motion.div 
      whileHover={{ scale: 1.02 }}
      className="bg-[#1a1a1a] p-8 rounded-2xl border border-white/5 relative"
    >
      <div className="flex justify-center gap-1 mb-6">
        {[...Array(stars)].map((_, i) => (
          <Star key={i} className="h-4 w-4 text-[#D4A843] fill-[#D4A843]" />
        ))}
      </div>
      <p className="text-white text-lg font-medium mb-6 leading-relaxed">"{quote}"</p>
      <div className="text-sm font-bold text-gray-500 uppercase tracking-widest">{author}</div>
    </motion.div>
  )
}

function ActivityIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  )
}
