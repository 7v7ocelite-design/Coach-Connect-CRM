
export interface Coach {
  id: string;
  name: string;
  school: string;
  division: "FBS" | "FCS" | "D2" | "D3";
  conference: string;
  position: string;
  email: string | null;
  phone: string | null;
  twitter: string | null;
  is_premium: boolean;
  priority: "High" | "Medium" | "Low";
  avatar: string;
}

export const MOCK_COACHES: Coach[] = [
  {
    id: "1",
    name: "Lincoln Riley",
    school: "USC",
    division: "FBS",
    conference: "Big Ten",
    position: "Head Coach",
    email: "l.riley@usc.edu",
    phone: "213-555-0101",
    twitter: "@LincolnRiley",
    is_premium: true,
    priority: "High",
    avatar: "LR"
  },
  {
    id: "2",
    name: "Ryan Day",
    school: "Ohio State",
    division: "FBS",
    conference: "Big Ten",
    position: "Head Coach",
    email: "day.football@osu.edu",
    phone: "614-555-0102",
    twitter: "@ryandaytime",
    is_premium: true,
    priority: "High",
    avatar: "RD"
  },
  {
    id: "3",
    name: "Brian Kelly",
    school: "LSU",
    division: "FBS",
    conference: "SEC",
    position: "Head Coach",
    email: null,
    phone: null,
    twitter: "@CoachBrianKelly",
    is_premium: false,
    priority: "Medium",
    avatar: "BK"
  },
  {
    id: "4",
    name: "Marcus Freeman",
    school: "Notre Dame",
    division: "FBS",
    conference: "Independent",
    position: "Head Coach",
    email: "mfreeman@nd.edu",
    phone: "574-555-0103",
    twitter: "@Marcus_Freeman1",
    is_premium: true,
    priority: "High",
    avatar: "MF"
  },
  {
    id: "5",
    name: "Deion Sanders",
    school: "Colorado",
    division: "FBS",
    conference: "Big 12",
    position: "Head Coach",
    email: "coachprime@colorado.edu",
    phone: "303-555-0104",
    twitter: "@DeionSanders",
    is_premium: true,
    priority: "High",
    avatar: "DS"
  },
  {
    id: "6",
    name: "Sherrone Moore",
    school: "Michigan",
    division: "FBS",
    conference: "Big Ten",
    position: "Head Coach",
    email: null,
    phone: null,
    twitter: "@Coach_SMoore",
    is_premium: false,
    priority: "Medium",
    avatar: "SM"
  },
  {
    id: "7",
    name: "Steve Sarkisian",
    school: "Texas",
    division: "FBS",
    conference: "SEC",
    position: "Head Coach",
    email: "sark@utexas.edu",
    phone: "512-555-0105",
    twitter: "@CoachSark",
    is_premium: true,
    priority: "High",
    avatar: "SS"
  },
  {
    id: "8",
    name: "Curt Cignetti",
    school: "Indiana",
    division: "FBS",
    conference: "Big Ten",
    position: "Head Coach",
    email: "c.cignetti@indiana.edu",
    phone: null,
    twitter: "@CCignettiIU",
    is_premium: false,
    priority: "Medium",
    avatar: "CC"
  },
  {
    id: "9",
    name: "Matt Rhule",
    school: "Nebraska",
    division: "FBS",
    conference: "Big Ten",
    position: "Head Coach",
    email: "mrhule@huskers.com",
    phone: "402-555-0106",
    twitter: "@CoachMattRhule",
    is_premium: true,
    priority: "Medium",
    avatar: "MR"
  },
  {
    id: "10",
    name: "James Franklin",
    school: "Penn State",
    division: "FBS",
    conference: "Big Ten",
    position: "Head Coach",
    email: "jfranklin@psu.edu",
    phone: "814-555-0107",
    twitter: "@coachjfranklin",
    is_premium: true,
    priority: "High",
    avatar: "JF"
  },
  {
    id: "11",
    name: "Alex Golesh",
    school: "USF",
    division: "FBS",
    conference: "AAC",
    position: "Head Coach",
    email: "agolesh@usf.edu",
    phone: null,
    twitter: "@CoachGolesh",
    is_premium: false,
    priority: "Medium",
    avatar: "AG"
  },
  {
    id: "12",
    name: "Jamey Chadwell",
    school: "Liberty",
    division: "FBS",
    conference: "CUSA",
    position: "Head Coach",
    email: "jchadwell@liberty.edu",
    phone: "434-555-0108",
    twitter: "@CoachChadwell",
    is_premium: true,
    priority: "Medium",
    avatar: "JC"
  },
  {
    id: "13",
    name: "Brent Dearmon",
    school: "FAU",
    division: "FBS",
    conference: "AAC",
    position: "Head Coach",
    email: null,
    phone: "785-424-5784",
    twitter: "@BrentDearmon",
    is_premium: true,
    priority: "High",
    avatar: "BD"
  },
  {
    id: "14",
    name: "Oscar Giles",
    school: "Texas",
    division: "FBS",
    conference: "SEC",
    position: "Offensive Tackles",
    email: null,
    phone: "512-318-7437",
    twitter: "@OscarGiles95",
    is_premium: true,
    priority: "High",
    avatar: "OG"
  },
  {
    id: "15",
    name: "Ryan McNamee",
    school: "UNLV",
    division: "FBS",
    conference: "Mountain West",
    position: "Director of Football Operations",
    email: null,
    phone: "215-498-2799",
    twitter: "@RyanMcnamee",
    is_premium: true,
    priority: "Medium",
    avatar: "RM"
  },
  {
    id: "16",
    name: "Billy High",
    school: "North Carolina",
    division: "FBS",
    conference: "ACC",
    position: "Dir. Internal/Advanced Scouting",
    email: null,
    phone: "919-704-1225",
    twitter: "@billy_high",
    is_premium: true,
    priority: "Medium",
    avatar: "BH"
  },
  {
    id: "17",
    name: "Todd Bradford",
    school: "Oklahoma State",
    division: "FBS",
    conference: "Big 12",
    position: "Director of Football Recruiting",
    email: "todd.bradford@okstate.edu",
    phone: "405-714-2049",
    twitter: "@CoachRTBradford",
    is_premium: true,
    priority: "High",
    avatar: "TB"
  },
  {
    id: "19",
    name: "Kenny Dillingham",
    school: "Arizona State",
    division: "FBS",
    conference: "Big 12",
    position: "Head Coach",
    email: "kenny.dillingham@asu.edu",
    phone: "480-555-0109",
    twitter: "@KennyDillingham",
    is_premium: true,
    priority: "High",
    avatar: "KD"
  },
  {
    id: "20",
    name: "Tote Nation",
    school: "Kennesaw State",
    division: "FBS",
    conference: "CUSA",
    position: "Offensive Coordinator",
    email: null,
    phone: "470-555-0110",
    twitter: "@ToteNation",
    is_premium: false,
    priority: "Medium",
    avatar: "TN"
  },
  {
    id: "21",
    name: "Mike Elko",
    school: "Texas A&M",
    division: "FBS",
    conference: "SEC",
    position: "Head Coach",
    email: "melko@athletics.tamu.edu",
    phone: "979-555-0111",
    twitter: "@CoachMikeElko",
    is_premium: true,
    priority: "High",
    avatar: "ME"
  },
  {
    id: "22",
    name: "Manny Diaz",
    school: "Duke",
    division: "FBS",
    conference: "ACC",
    position: "Head Coach",
    email: "manny.diaz@duke.edu",
    phone: "919-555-0112",
    twitter: "@Coach_MannyDiaz",
    is_premium: true,
    priority: "High",
    avatar: "MD"
  },
  {
    id: "23",
    name: "Fran Brown",
    school: "Syracuse",
    division: "FBS",
    conference: "ACC",
    position: "Head Coach",
    email: "fbrown@syr.edu",
    phone: "315-555-0113",
    twitter: "@FranBrownCuse",
    is_premium: true,
    priority: "High",
    avatar: "FB"
  }
];

export const MOCK_NEEDS = [
  { school: "LSU", position: "Defensive Back", notes: "Losing 3 starters to NFL Draft. Immediate starter needed." },
  { school: "Ohio State", position: "Offensive Tackle", notes: "Right Tackle graduating. Need veteran presence." },
  { school: "USC", position: "Linebacker", notes: "Depth chart thin after transfers out. Looking for experience." },
  { school: "Florida State", position: "Quarterback", notes: "Starting QB declared for draft. Open competition." },
  { school: "Clemson", position: "Wide Receiver", notes: "Need a deep threat to stretch the field." },
];

export const MOCK_CHANGES = [
  { school: "Purdue", date: "2025-11-28", status: "Fired - Window Open" },
  { school: "North Carolina", date: "2025-11-30", status: "Retired - Window Open" },
  { school: "Florida", date: "2025-12-02", status: "Under Review" },
];

export const STATS = {
  totalCoaches: 142,
  highPriority: 28,
  withEmail: 95,
  withPhone: 42
};
