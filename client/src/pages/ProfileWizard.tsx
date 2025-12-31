import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { User, GraduationCap, BarChart3, Phone, Check, ArrowRight, ArrowLeft, Mail, Copy, CheckCircle } from "lucide-react";

const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K', 'P', 'ATH'];
const LEVELS = ['FBS', 'FCS', 'D2', 'D3', 'NAIA', 'JUCO'];

const STATS_BY_POSITION: Record<string, { key: string; label: string }[]> = {
  QB: [
    { key: 'passing_yards', label: 'Passing Yards' },
    { key: 'touchdowns', label: 'Passing TDs' },
    { key: 'interceptions', label: 'Interceptions' },
    { key: 'completion_pct', label: 'Completion %' },
  ],
  RB: [
    { key: 'rushing_yards', label: 'Rushing Yards' },
    { key: 'rushing_tds', label: 'Rushing TDs' },
    { key: 'receptions', label: 'Receptions' },
    { key: 'receiving_yards', label: 'Receiving Yards' },
  ],
  WR: [
    { key: 'receptions', label: 'Receptions' },
    { key: 'receiving_yards', label: 'Receiving Yards' },
    { key: 'receiving_tds', label: 'Receiving TDs' },
  ],
  TE: [
    { key: 'receptions', label: 'Receptions' },
    { key: 'receiving_yards', label: 'Receiving Yards' },
    { key: 'receiving_tds', label: 'Receiving TDs' },
    { key: 'pancake_blocks', label: 'Pancake Blocks' },
  ],
  OL: [
    { key: 'pancake_blocks', label: 'Pancake Blocks' },
    { key: 'sacks_allowed', label: 'Sacks Allowed' },
    { key: 'games_started', label: 'Games Started' },
  ],
  DL: [
    { key: 'tackles', label: 'Tackles' },
    { key: 'sacks', label: 'Sacks' },
    { key: 'tackles_for_loss', label: 'TFLs' },
    { key: 'forced_fumbles', label: 'Forced Fumbles' },
  ],
  LB: [
    { key: 'tackles', label: 'Tackles' },
    { key: 'sacks', label: 'Sacks' },
    { key: 'interceptions', label: 'Interceptions' },
    { key: 'forced_fumbles', label: 'Forced Fumbles' },
  ],
  CB: [
    { key: 'interceptions', label: 'Interceptions' },
    { key: 'pass_breakups', label: 'Pass Breakups' },
    { key: 'tackles', label: 'Tackles' },
  ],
  S: [
    { key: 'interceptions', label: 'Interceptions' },
    { key: 'tackles', label: 'Tackles' },
    { key: 'pass_breakups', label: 'Pass Breakups' },
    { key: 'forced_fumbles', label: 'Forced Fumbles' },
  ],
  K: [
    { key: 'field_goals_made', label: 'FGs Made' },
    { key: 'field_goals_attempted', label: 'FGs Attempted' },
    { key: 'longest_fg', label: 'Longest FG' },
  ],
  P: [
    { key: 'punts', label: 'Punts' },
    { key: 'avg_yards', label: 'Avg Yards' },
    { key: 'inside_20', label: 'Inside 20' },
  ],
  ATH: [
    { key: 'all_purpose_yards', label: 'All-Purpose Yards' },
    { key: 'touchdowns', label: 'Total TDs' },
    { key: 'tackles', label: 'Tackles' },
  ],
};

interface FormData {
  position: string;
  gpa: string;
  eligibilityYears: string;
  levelOfPlay: string;
  stats: Record<string, string>;
  email: string;
  twitterHandle: string;
  phone: string;
  highlightsUrl: string;
  offersReceived: string;
}

export default function ProfileWizard() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState(1);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: meData } = useQuery({
    queryKey: ["/api/me"],
    queryFn: async () => {
      const res = await fetch("/api/me", { credentials: "include" });
      return res.json();
    },
  });

  const [formData, setFormData] = useState<FormData>({
    position: '',
    gpa: '',
    eligibilityYears: '',
    levelOfPlay: '',
    stats: {},
    email: '',
    twitterHandle: '',
    phone: '',
    highlightsUrl: '',
    offersReceived: '',
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (meData?.user) {
      setFormData({
        position: meData.user.position || '',
        gpa: meData.user.gpa?.toString() || '',
        eligibilityYears: meData.user.eligibilityYears?.toString() || '',
        levelOfPlay: meData.user.levelOfPlay || '',
        stats: meData.user.stats || {},
        email: meData.user.email || '',
        twitterHandle: meData.user.twitterHandle || '',
        phone: meData.user.phone || '',
        highlightsUrl: meData.user.highlightsUrl || '',
        offersReceived: Array.isArray(meData.user.offersReceived) 
          ? meData.user.offersReceived.join(', ') 
          : '',
      });
    }
  }, [meData]);

  const updateProfile = useMutation({
    mutationFn: async (data: FormData & { profileCompleted: boolean }) => {
      const offersArray = data.offersReceived
        ? data.offersReceived.split(',').map(s => s.trim()).filter(Boolean)
        : [];
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          position: data.position,
          gpa: data.gpa ? parseFloat(data.gpa) : null,
          eligibilityYears: data.eligibilityYears ? parseInt(data.eligibilityYears) : null,
          levelOfPlay: data.levelOfPlay,
          stats: data.stats,
          email: data.email || null,
          twitterHandle: data.twitterHandle,
          phone: data.phone,
          highlightsUrl: data.highlightsUrl,
          offersReceived: offersArray.length > 0 ? offersArray : null,
          profileCompleted: data.profileCompleted,
        }),
      });
      if (!res.ok) throw new Error('Failed to update profile');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/me"] });
      toast({ title: "Profile saved!", description: "Your profile has been updated." });
      setLocation("/portal-advisor?welcome=true");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save profile.", variant: "destructive" });
    },
  });

  const handleNext = () => {
    if (step < 3) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleSubmit = () => {
    updateProfile.mutate({ ...formData, profileCompleted: true });
  };

  const updateFormData = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const updateStat = (key: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      stats: { ...prev.stats, [key]: value },
    }));
  };

  const positionStats = formData.position ? STATS_BY_POSITION[formData.position] || [] : [];
  const progress = (step / 3) * 100;

  const stepIcons = [
    { icon: User, label: "Basic Info" },
    { icon: BarChart3, label: "Stats" },
    { icon: Phone, label: "Contact" },
  ];

  return (
    <Layout>
      <div className="max-w-2xl mx-auto py-8 px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Complete Your Profile</h1>
          <p className="text-gray-600">Help coaches find you by sharing your athletic background</p>
        </div>

        <div className="flex items-center justify-between mb-6">
          {stepIcons.map((s, i) => (
            <div key={i} className="flex items-center">
              <div className={`flex items-center justify-center w-10 h-10 rounded-full ${
                step > i + 1 ? 'bg-green-500' : step === i + 1 ? 'bg-primary' : 'bg-gray-200'
              }`}>
                {step > i + 1 ? (
                  <Check className="w-5 h-5 text-white" />
                ) : (
                  <s.icon className={`w-5 h-5 ${step === i + 1 ? 'text-white' : 'text-gray-500'}`} />
                )}
              </div>
              <span className={`ml-2 text-sm ${step === i + 1 ? 'font-semibold text-gray-900' : 'text-gray-500'}`}>
                {s.label}
              </span>
              {i < 2 && <div className={`w-12 h-0.5 mx-4 ${step > i + 1 ? 'bg-green-500' : 'bg-gray-200'}`} />}
            </div>
          ))}
        </div>

        <Progress value={progress} className="mb-8 h-2" />

        <Card>
          <CardHeader>
            <CardTitle>
              {step === 1 && "Basic Information"}
              {step === 2 && "Your Stats"}
              {step === 3 && "Contact Information"}
            </CardTitle>
            <CardDescription>
              {step === 1 && "Tell us about your playing experience"}
              {step === 2 && "Share your key performance stats"}
              {step === 3 && "How can coaches reach you?"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {step === 1 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="position">Position</Label>
                  <Select value={formData.position} onValueChange={(v) => updateFormData('position', v)}>
                    <SelectTrigger data-testid="select-position">
                      <SelectValue placeholder="Select your position" />
                    </SelectTrigger>
                    <SelectContent>
                      {POSITIONS.map(pos => (
                        <SelectItem key={pos} value={pos}>{pos}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gpa">GPA</Label>
                  <Input
                    id="gpa"
                    type="number"
                    step="0.01"
                    min="0"
                    max="4.0"
                    placeholder="3.50"
                    value={formData.gpa}
                    onChange={(e) => updateFormData('gpa', e.target.value)}
                    data-testid="input-gpa"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="eligibility">Eligibility Years Remaining</Label>
                  <Select value={formData.eligibilityYears} onValueChange={(v) => updateFormData('eligibilityYears', v)}>
                    <SelectTrigger data-testid="select-eligibility">
                      <SelectValue placeholder="Select years remaining" />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5].map(y => (
                        <SelectItem key={y} value={y.toString()}>{y} year{y > 1 ? 's' : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="level">Target Level of Play</Label>
                  <Select value={formData.levelOfPlay} onValueChange={(v) => updateFormData('levelOfPlay', v)}>
                    <SelectTrigger data-testid="select-level">
                      <SelectValue placeholder="Select target level" />
                    </SelectTrigger>
                    <SelectContent>
                      {LEVELS.map(level => (
                        <SelectItem key={level} value={level}>{level}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                {!formData.position ? (
                  <div className="text-center py-8 text-gray-500">
                    <GraduationCap className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Please select your position in Step 1 to see relevant stats</p>
                    <Button variant="outline" onClick={handleBack} className="mt-4">
                      <ArrowLeft className="w-4 h-4 mr-2" /> Go Back
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    {positionStats.map(stat => (
                      <div key={stat.key} className="space-y-2">
                        <Label htmlFor={stat.key}>{stat.label}</Label>
                        <Input
                          id={stat.key}
                          type="number"
                          placeholder="0"
                          value={formData.stats[stat.key] || ''}
                          onChange={(e) => updateStat(stat.key, e.target.value)}
                          data-testid={`input-stat-${stat.key}`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {step === 3 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={formData.email}
                    onChange={(e) => updateFormData('email', e.target.value)}
                    data-testid="input-email"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="twitter">Twitter Handle</Label>
                  <Input
                    id="twitter"
                    placeholder="@yourhandle"
                    value={formData.twitterHandle}
                    onChange={(e) => updateFormData('twitterHandle', e.target.value)}
                    data-testid="input-twitter"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="(555) 123-4567"
                    value={formData.phone}
                    onChange={(e) => updateFormData('phone', e.target.value)}
                    data-testid="input-phone"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="highlights">Highlights Link (Hudl/YouTube)</Label>
                  <Input
                    id="highlights"
                    type="url"
                    placeholder="https://www.hudl.com/video/..."
                    value={formData.highlightsUrl}
                    onChange={(e) => updateFormData('highlightsUrl', e.target.value)}
                    data-testid="input-highlights"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="offers">Offers Received (comma-separated)</Label>
                  <Input
                    id="offers"
                    placeholder="Ohio State, Michigan, Alabama..."
                    value={formData.offersReceived}
                    onChange={(e) => updateFormData('offersReceived', e.target.value)}
                    data-testid="input-offers"
                  />
                  <p className="text-xs text-muted-foreground">Enter school names separated by commas</p>
                </div>

                {(formData.email || formData.twitterHandle || formData.phone) && (
                  <div className="border-t pt-4 mt-4">
                    <Label className="mb-3 block">Quick Contact Actions</Label>
                    <div className="flex flex-wrap gap-2">
                      {formData.email && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => window.open(`mailto:${formData.email}`, '_blank')}
                          className="text-blue-600 border-blue-200 hover:bg-blue-50"
                          data-testid="button-send-email"
                        >
                          <Mail className="w-4 h-4 mr-1.5" />
                          Send Email
                        </Button>
                      )}
                      
                      {formData.twitterHandle && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const handle = formData.twitterHandle.replace('@', '');
                            window.open(`https://twitter.com/intent/tweet?text=@${handle}`, '_blank');
                          }}
                          className="text-sky-500 border-sky-200 hover:bg-sky-50"
                          data-testid="button-tweet-at"
                        >
                          <svg className="w-4 h-4 mr-1.5" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                          </svg>
                          Tweet @
                        </Button>
                      )}
                      
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const contactInfo = [
                            formData.email && `Email: ${formData.email}`,
                            formData.phone && `Phone: ${formData.phone}`,
                            formData.twitterHandle && `Twitter: ${formData.twitterHandle}`,
                          ].filter(Boolean).join('\n');
                          navigator.clipboard.writeText(contactInfo);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                          toast({ title: "Copied!", description: "Contact info copied to clipboard" });
                        }}
                        className={copied ? "text-green-600 border-green-200 bg-green-50" : "text-gray-600 border-gray-200 hover:bg-gray-50"}
                        data-testid="button-copy-contact"
                      >
                        {copied ? (
                          <>
                            <CheckCircle className="w-4 h-4 mr-1.5" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 mr-1.5" />
                            Copy Contact
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex justify-between pt-6">
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={step === 1}
                data-testid="button-back"
              >
                <ArrowLeft className="w-4 h-4 mr-2" /> Back
              </Button>

              {step < 3 ? (
                <Button onClick={handleNext} data-testid="button-next">
                  Next <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={updateProfile.isPending}
                  data-testid="button-submit"
                >
                  {updateProfile.isPending ? "Saving..." : "Complete Profile"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
