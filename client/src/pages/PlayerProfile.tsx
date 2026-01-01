import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { User, Save, Info, Activity, Target, Link as LinkIcon, Twitter, Phone, Mail, Video } from "lucide-react";
import { ConnectEmailButton } from "@/components/ConnectEmailButton";

const POSITIONS = [
  "Quarterback", "Running Back", "Wide Receiver", "Tight End",
  "Offensive Line", "Defensive Line", "Linebacker", 
  "Cornerback", "Safety", "Kicker", "Punter", "Long Snapper", "Athlete"
];

const DIVISIONS = ["FBS", "FCS", "D2", "D3", "NAIA", "JUCO"];

export default function PlayerProfile() {
  const queryClient = useQueryClient();
  
  const { data: profileData, isLoading } = useQuery({
    queryKey: ["user-profile"],
    queryFn: async () => {
      const res = await fetch("/api/user-profile");
      return res.json();
    },
  });

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    position: "",
    currentSchool: "",
    graduationYear: "",
    height: "",
    weight: "",
    gpa: "",
    eligibility: "",
    yearsPlayed: "",
    hasRedshirt: false,
    transferCount: "0",
    snapCount2024: "",
    snapCountTotal: "",
    snapCountSource: "",
    preferredDivisions: [] as string[],
    bio: "",
    twitterHandle: "",
    filmLink: "",
  });

  useEffect(() => {
    if (profileData?.profile) {
      const p = profileData.profile;
      setFormData({
        firstName: p.firstName || "",
        lastName: p.lastName || "",
        phone: p.phone || "",
        email: p.email || "",
        position: p.position || "",
        currentSchool: p.currentSchool || "",
        graduationYear: p.graduationYear?.toString() || "",
        height: p.height || "",
        weight: p.weight?.toString() || "",
        gpa: p.gpa || "",
        eligibility: p.eligibility || "",
        yearsPlayed: p.yearsPlayed?.toString() || "",
        hasRedshirt: p.hasRedshirt || false,
        transferCount: p.transferCount?.toString() || "0",
        snapCount2024: p.snapCount2024?.toString() || "",
        snapCountTotal: p.snapCountTotal?.toString() || "",
        snapCountSource: p.snapCountSource || "",
        preferredDivisions: p.preferredDivisions ? JSON.parse(p.preferredDivisions) : [],
        bio: p.bio || "",
        twitterHandle: p.twitterHandle || "",
        filmLink: p.filmLink || p.hudlLink || "",
      });
    }
  }, [profileData]);

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch("/api/user-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-profile"] });
      toast.success("Profile saved successfully!");
    },
    onError: () => {
      toast.error("Failed to save profile");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  const toggleDivision = (div: string) => {
    setFormData(prev => ({
      ...prev,
      preferredDivisions: prev.preferredDivisions.includes(div)
        ? prev.preferredDivisions.filter(d => d !== div)
        : [...prev.preferredDivisions, div]
    }));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-[#D4A843] border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <User className="h-8 w-8 text-[#D4A843]" />
            Player Profile
          </h1>
          <p className="text-gray-400 mt-2">
            Complete your profile to help coaches find you and get personalized recommendations.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card className="bg-gray-800 border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <User className="h-5 w-5 text-[#D4A843]" />
                Basic Information
              </CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              <div>
                <Label className="text-gray-300">First Name</Label>
                <Input
                  value={formData.firstName}
                  onChange={e => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="Your first name"
                  data-testid="input-first-name"
                />
              </div>
              <div>
                <Label className="text-gray-300">Last Name</Label>
                <Input
                  value={formData.lastName}
                  onChange={e => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="Your last name"
                  data-testid="input-last-name"
                />
              </div>
              <div>
                <Label className="text-gray-300">Current School</Label>
                <Input
                  value={formData.currentSchool}
                  onChange={e => setFormData(prev => ({ ...prev, currentSchool: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="e.g., University of Michigan"
                  data-testid="input-current-school"
                />
              </div>
              <div>
                <Label className="text-gray-300">Graduation Year</Label>
                <Select
                  value={formData.graduationYear}
                  onValueChange={v => setFormData(prev => ({ ...prev, graduationYear: v }))}
                >
                  <SelectTrigger className="bg-gray-700 border-gray-600 text-white" data-testid="select-graduation-year">
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {[2025, 2026, 2027, 2028, 2029].map(year => (
                      <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-gray-300">Position</Label>
                <Select
                  value={formData.position}
                  onValueChange={v => setFormData(prev => ({ ...prev, position: v }))}
                >
                  <SelectTrigger className="bg-gray-700 border-gray-600 text-white" data-testid="select-position">
                    <SelectValue placeholder="Select position" />
                  </SelectTrigger>
                  <SelectContent>
                    {POSITIONS.map(pos => (
                      <SelectItem key={pos} value={pos}>{pos}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-gray-300">GPA</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  max="4.0"
                  value={formData.gpa}
                  onChange={e => setFormData(prev => ({ ...prev, gpa: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="e.g., 3.5"
                  data-testid="input-gpa"
                />
              </div>
              <div>
                <Label className="text-gray-300">Height</Label>
                <Input
                  value={formData.height}
                  onChange={e => setFormData(prev => ({ ...prev, height: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="e.g., 6'2"
                  data-testid="input-height"
                />
              </div>
              <div>
                <Label className="text-gray-300">Weight (lbs)</Label>
                <Input
                  type="number"
                  value={formData.weight}
                  onChange={e => setFormData(prev => ({ ...prev, weight: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="e.g., 215"
                  data-testid="input-weight"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Phone className="h-5 w-5 text-[#D4A843]" />
                Contact Information
              </CardTitle>
              <CardDescription className="text-gray-400">
                How coaches can reach you directly
              </CardDescription>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              <div>
                <Label className="text-gray-300 flex items-center gap-2">
                  <Phone className="h-4 w-4" /> Phone Number
                </Label>
                <Input
                  type="tel"
                  value={formData.phone}
                  onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="(555) 555-5555"
                  data-testid="input-phone"
                />
              </div>
              <div>
                <Label className="text-gray-300 flex items-center gap-2">
                  <Mail className="h-4 w-4" /> Email
                </Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="you@email.com"
                  data-testid="input-email"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-gray-300 flex items-center gap-2">
                  <Twitter className="h-4 w-4" /> Twitter/X Handle
                </Label>
                <Input
                  value={formData.twitterHandle}
                  onChange={e => setFormData(prev => ({ ...prev, twitterHandle: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="@username"
                  data-testid="input-twitter"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Mail className="h-5 w-5 text-[#D4A843]" />
                Emailing Coaches
              </CardTitle>
              <CardDescription className="text-gray-400">
                {meData?.user?.isAdmin 
                  ? 'Connect your Gmail to send emails directly from the dashboard'
                  : 'Send emails to coaches with pre-written templates'
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {meData?.user?.isAdmin ? (
                <>
                  <ConnectEmailButton variant="default" showDisconnect={true} />
                  
                  <div className="border-t border-gray-600 pt-4 mt-4">
                    <h4 className="text-sm font-medium text-white mb-2">Why connect Gmail?</h4>
                    <ul className="text-sm text-gray-400 space-y-1">
                      <li>• Send emails to coaches without leaving the app</li>
                      <li>• Coaches see your real email and can reply directly</li>
                      <li>• Track all your outreach in one place</li>
                    </ul>
                  </div>

                  <div className="bg-blue-900/30 border border-blue-700 p-3 rounded-lg text-sm text-blue-300">
                    <strong>Don't use Gmail?</strong> No problem! You can still email coaches - 
                    we'll open your default email app with the message pre-filled.
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-300">
                    When you click "Email" on a coach, your default email app will open 
                    with a pre-written message ready to send.
                  </p>
                  <div className="bg-gray-700/50 border border-gray-600 p-3 rounded-lg text-sm text-gray-400">
                    <strong className="text-gray-300">Works with:</strong> Gmail, Outlook, Apple Mail, Yahoo, 
                    and school email accounts.
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Activity className="h-5 w-5 text-[#D4A843]" />
                Playing Experience
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <Label className="text-gray-300">Years Played (College)</Label>
                  <Select
                    value={formData.yearsPlayed}
                    onValueChange={v => setFormData(prev => ({ ...prev, yearsPlayed: v }))}
                  >
                    <SelectTrigger className="bg-gray-700 border-gray-600 text-white" data-testid="select-years-played">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {[0, 1, 2, 3, 4, 5].map(yr => (
                        <SelectItem key={yr} value={yr.toString()}>{yr} year{yr !== 1 ? 's' : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-gray-300">Transfer Count</Label>
                  <Select
                    value={formData.transferCount}
                    onValueChange={v => setFormData(prev => ({ ...prev, transferCount: v }))}
                  >
                    <SelectTrigger className="bg-gray-700 border-gray-600 text-white" data-testid="select-transfer-count">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {[0, 1, 2, 3].map(cnt => (
                        <SelectItem key={cnt} value={cnt.toString()}>{cnt} transfer{cnt !== 1 ? 's' : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <Checkbox
                    id="redshirt"
                    checked={formData.hasRedshirt}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, hasRedshirt: !!checked }))}
                    data-testid="checkbox-redshirt"
                  />
                  <Label htmlFor="redshirt" className="text-gray-300">Used Redshirt Year</Label>
                </div>
              </div>

              <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <h4 className="font-bold text-blue-400 mb-3 flex items-center gap-2">
                  <Info className="h-4 w-4" />
                  Your 2025 Season Snap Count
                </h4>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-gray-300">2025 Snap Count</Label>
                    <Input
                      type="number"
                      value={formData.snapCount2024}
                      onChange={e => setFormData(prev => ({ ...prev, snapCount2024: e.target.value }))}
                      className="bg-gray-700 border-gray-600 text-white"
                      placeholder="Enter from PFF or team stats"
                      data-testid="input-snap-count-2024"
                    />
                  </div>
                  <div>
                    <Label className="text-gray-300">Career Total Snaps</Label>
                    <Input
                      type="number"
                      value={formData.snapCountTotal}
                      onChange={e => setFormData(prev => ({ ...prev, snapCountTotal: e.target.value }))}
                      className="bg-gray-700 border-gray-600 text-white"
                      placeholder="Total career snaps"
                      data-testid="input-snap-count-total"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <Label className="text-gray-300">Source of Snap Count</Label>
                  <Input
                    value={formData.snapCountSource}
                    onChange={e => setFormData(prev => ({ ...prev, snapCountSource: e.target.value }))}
                    className="bg-gray-700 border-gray-600 text-white"
                    placeholder="e.g., PFF, Team Stats, Coach Provided"
                    data-testid="input-snap-source"
                  />
                </div>
                
                <div className="mt-4 p-3 bg-gray-800 rounded-lg">
                  <h5 className="font-semibold text-gray-300 mb-2">Where to Find Your Snap Count</h5>
                  <ul className="text-sm text-gray-400 space-y-1">
                    <li>• <strong className="text-gray-300">PFF</strong>: pff.com/college (if your school subscribes)</li>
                    <li>• <strong className="text-gray-300">Your School</strong>: Ask your position coach or video coordinator</li>
                    <li>• <strong className="text-gray-300">ESPN</strong>: Check your player page on ESPN.com</li>
                    <li>• <strong className="text-gray-300">Sports Reference</strong>: sports-reference.com/cfb</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Target className="h-5 w-5 text-[#D4A843]" />
                Transfer Preferences
              </CardTitle>
              <CardDescription className="text-gray-400">
                Select the division levels you're interested in for your next opportunity.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                {DIVISIONS.map(div => (
                  <button
                    key={div}
                    type="button"
                    onClick={() => toggleDivision(div)}
                    className={`px-4 py-2 rounded-lg font-medium transition-all ${
                      formData.preferredDivisions.includes(div)
                        ? 'bg-[#D4A843] text-black'
                        : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                    data-testid={`button-division-${div}`}
                  >
                    {div}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Video className="h-5 w-5 text-[#D4A843]" />
                Film Link
              </CardTitle>
              <CardDescription className="text-gray-400">
                Share your game film so coaches can evaluate your skills
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-gray-300">Film Link</Label>
                <Input
                  value={formData.filmLink}
                  onChange={e => setFormData(prev => ({ ...prev, filmLink: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white"
                  placeholder="Paste your Hudl, YouTube, or Google Drive link"
                  data-testid="input-film-link"
                />
                <p className="text-xs text-gray-500 mt-1">Accepted: Hudl, YouTube, Vimeo, Google Drive</p>
              </div>
              <div>
                <Label className="text-gray-300">Bio / About You</Label>
                <Textarea
                  value={formData.bio}
                  onChange={e => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                  className="bg-gray-700 border-gray-600 text-white min-h-[100px]"
                  placeholder="Tell coaches about yourself, your goals, and what you bring to a program..."
                  data-testid="input-bio"
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={saveMutation.isPending}
              className="bg-[#D4A843] hover:bg-[#B8902F] text-black font-bold px-8 py-3"
              data-testid="button-save-profile"
            >
              <Save className="h-5 w-5 mr-2" />
              {saveMutation.isPending ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
