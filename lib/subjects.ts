import type { Lecture } from "./catalogue";
export function href(v: Lecture, course = v.course) {
  return "/watch/" + v.id + (course ? "?course=" + course : "");
}
export const languages = [
  "English",
  "Hindi",
  "Hinglish",
  "Bengali",
  "Tamil",
  "Telugu",
  "Marathi",
  "Kannada",
  "Malayalam",
  "Gujarati",
  "Other",
] as const;
const syllabus = [
  [
    "polity",
    "Indian Polity and Governance",
    "Landmark",
    "Constitution|Fundamental Rights|DPSP|Parliament|Judiciary|Federalism|Constitutional Bodies|Local Government|Public Policy",
  ],
  [
    "ancient-history",
    "Ancient History",
    "Pyramid",
    "Indus Valley|Vedic Period|Mauryas|Guptas|Buddhism and Jainism",
  ],
  [
    "medieval-history",
    "Medieval History",
    "Castle",
    "Delhi Sultanate|Mughal Empire|Vijayanagara|Bhakti and Sufi Movements",
  ],
  [
    "modern-history",
    "Modern Indian History",
    "ScrollText",
    "Colonial Rule|Revolt of 1857|Freedom Struggle|Post Independence",
  ],
  [
    "world-history",
    "World History",
    "Globe",
    "Revolutions|World Wars|Decolonisation",
  ],
  [
    "culture",
    "Art and Culture",
    "Palette",
    "Architecture|Literature|Performing Arts|Heritage",
  ],
  [
    "geography",
    "Indian Geography",
    "MapPinned",
    "Physiography|Rivers|Monsoon|Resources|Population",
  ],
  [
    "physical-geography",
    "Physical Geography",
    "Mountain",
    "Geomorphology|Climatology|Oceanography",
  ],
  [
    "world-geography",
    "World Geography",
    "Earth",
    "Continents|Mapping|Natural Resources",
  ],
  [
    "economy",
    "Indian Economy",
    "ChartNoAxesCombined",
    "Growth and Development|Inflation|Banking|Fiscal Policy|External Sector|Budget",
  ],
  [
    "environment",
    "Environment and Ecology",
    "Leaf",
    "Ecology|Biodiversity|Climate Change|Conservation|Pollution",
  ],
  [
    "science",
    "Science and Technology",
    "Atom",
    "Space|Biotechnology|Health|IT and Computing|Energy",
  ],
  [
    "international-relations",
    "International Relations",
    "Handshake",
    "Neighbourhood|Bilateral Relations|International Organisations|Global Issues",
  ],
  [
    "internal-security",
    "Internal Security",
    "Shield",
    "Border Management|Cyber Security|Organised Crime",
  ],
  [
    "society",
    "Indian Society",
    "Users",
    "Diversity|Urbanisation|Globalisation|Social Change",
  ],
  [
    "social-justice",
    "Social Justice",
    "Scale",
    "Health|Education|Welfare Schemes|Vulnerable Groups",
  ],
  [
    "ethics",
    "Ethics and Integrity",
    "BookHeart",
    "Ethical Thinkers|Probity|Attitude|Emotional Intelligence|Case Studies",
  ],
  [
    "disaster-management",
    "Disaster Management",
    "Waves",
    "Natural Hazards|Risk Reduction|Response and Recovery",
  ],
  [
    "agriculture",
    "Agriculture",
    "Wheat",
    "Crops|Irrigation|Food Security|Agricultural Markets",
  ],
  [
    "current-affairs",
    "Current Affairs",
    "Newspaper",
    "Daily Analysis|Monthly Review|Government Reports|International News",
  ],
  [
    "csat",
    "CSAT",
    "Calculator",
    "Comprehension|Logical Reasoning|Numeracy|Data Interpretation",
  ],
  [
    "ncert",
    "NCERT",
    "LibraryBig",
    "History|Geography|Civics|Economics|Science",
  ],
  [
    "essay",
    "Essay",
    "NotebookPen",
    "Philosophical Essays|Topical Essays|Structure and Practice",
  ],
  [
    "answer-writing",
    "Answer Writing",
    "PenLine",
    "GS Paper 1|GS Paper 2|GS Paper 3|GS Paper 4",
  ],
  [
    "pyq",
    "Previous Year Questions",
    "Files",
    "Prelims|Mains|CSAT|Optional Papers",
  ],
  [
    "optional",
    "Optional Subjects",
    "GraduationCap",
    "Anthropology|Geography|History|Mathematics|Political Science and International Relations|Public Administration|Sociology|Philosophy|Literature|Other Options",
  ],
];
export const subjects = syllabus.map(
  ([slug, name, icon, topics], displayOrder) => ({
    slug,
    name,
    icon,
    displayOrder,
    topics: topics
      .split("|")
      .map((name) => ({ name, slug: name.toLowerCase().replaceAll(" ", "-") })),
  }),
);
export const subjectBySlug = (slug: string) =>
  subjects.find((s) => s.slug === slug);
export function formatTime(s: number) {
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60]
    .slice(s >= 3600 ? 0 : 1)
    .map((x, i) => (i ? String(x).padStart(2, "0") : x))
    .join(":");
}
