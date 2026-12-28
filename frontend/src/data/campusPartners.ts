import { API_URL } from "@/lib/api";

export interface CampusPartnerPhoto {
  url: string;
  caption?: string | null;
}

export interface CampusPartnerItem {
  slug: string;
  name: string;
  short_code: string | null;
  city: string | null;
  state: string | null;
  address: string;
  collaboration_summary?: string | null;
  website: string | null;
  domain: string | null;
  logo_src: string | null;
  logo_wide?: boolean;
  photos?: CampusPartnerPhoto[];
  is_mou: boolean;
  is_active_campus: boolean;
  show_on_landing?: boolean;
  students_count: number;
}

export interface CampusPartnersResponse {
  partners: CampusPartnerItem[];
  summary: {
    total: number;
    mou_count: number;
    active_campus_count: number;
  };
}

export const INITIAL_MOU_PARTNERS: CampusPartnerItem[] = [
  {
    slug: "pdea-coem-pune",
    name: "PDEA's College of Engineering",
    short_code: "PDEA",
    city: "Pune",
    state: "Maharashtra",
    address: "Manjari (BK), Pune - 412307 (Maharashtra), India",
    website: "https://www.pdeacoem.org/",
    domain: "pdeacoem.org",
    logo_src: "/images/partners/pdea.png",
    logo_wide: false,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "mait-delhi",
    name: "Maharaja Agrasen Institute of Technology",
    short_code: "MAIT",
    city: "New Delhi",
    state: "Delhi",
    address: "PSP Area, Plot No-1, Sector-22, Rohini, Delhi - 110086, India",
    website: "https://mait.ac.in/",
    domain: "mait.ac.in",
    logo_src: "/images/partners/mait.svg",
    logo_wide: false,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "mangalmay-greater-noida",
    name: "Mangalmay Group of Institutions",
    short_code: "MGI",
    city: "Greater Noida",
    state: "Uttar Pradesh",
    address: "8 and 9, Knowledge Park II, Greater Noida, Uttar Pradesh - 201310",
    website: "https://www.mangalmay.org/",
    domain: "mangalmay.org",
    logo_src: "/images/partners/mangalmay.webp",
    logo_wide: true,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "mit-pune",
    name: "Maharashtra Institute of Technology",
    short_code: "MIT",
    city: "Pune",
    state: "Maharashtra",
    address: "Paud Road, Kothrud, Pune - 411038 (Maharashtra), India",
    website: null,
    domain: null,
    logo_src: "/images/partners/mit-pune.png",
    logo_wide: false,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "hitam-hyderabad",
    name: "Hyderabad Institute of Technology and Management",
    short_code: "HITAM",
    city: "Hyderabad",
    state: "Telangana",
    address: "Gowdavelly, Medchal, Medchal-Malkajgiri (Dist.), Telangana - 501401, India",
    website: "https://hitam.org/",
    domain: "hitam.org",
    logo_src: "/images/partners/hitam.png",
    logo_wide: false,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "megha-omega-hyderabad",
    name: "Megha & Omega Group of Institutions",
    short_code: "MOGI",
    city: "Hyderabad",
    state: "Telangana",
    address: "Habsiguda, Ramanthapur, Boduppal & Ghatkesar, Hyderabad, Telangana, India",
    website: "https://meghaomegagroup.org/",
    domain: "meghaomegagroup.org",
    logo_src: "/images/partners/megha-omega.png",
    logo_wide: false,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "eternal-university-baru-sahib",
    name: "Eternal University",
    short_code: "EU",
    city: "Baru Sahib",
    state: "Himachal Pradesh",
    address: "Baru Sahib, Distt. Sirmour, Himachal Pradesh - 173101, India",
    website: "https://eternaluniversity.edu.in/",
    domain: "eternaluniversity.edu.in",
    logo_src: "/images/partners/eternal-university.png",
    logo_wide: false,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "st-aloysius-jabalpur",
    name: "St. Aloysius Institute of Technology",
    short_code: "SAIT",
    city: "Jabalpur",
    state: "Madhya Pradesh",
    address: "Gaur Bridge, Mandla Road, Jabalpur, Madhya Pradesh - 482020, India",
    website: "https://saitjbp.in/",
    domain: "saitjbp.in",
    logo_src: "/images/partners/sait-jabalpur.png",
    logo_wide: true,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "malwa-group-indore",
    name: "Malwa Group of Institutions",
    short_code: "MGI",
    city: "Indore",
    state: "Madhya Pradesh",
    address: "Sanwer Road, Indore, Madhya Pradesh - 452001, India",
    website: "https://mgiindore.com/",
    domain: "mgiindore.com",
    logo_src: "/images/partners/mgi-indore.png",
    logo_wide: true,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "dr-subhash-university-junagadh",
    name: "Dr. Subhash University",
    short_code: "DSU",
    city: "Junagadh",
    state: "Gujarat",
    address: "Dr. Subhash Road, Near Khamdhrol Railway Crossing, Junagadh, Gujarat - 362001, India",
    website: "https://dsuni.ac.in/",
    domain: "dsuni.ac.in",
    logo_src: "/images/partners/dsu-junagadh.svg",
    logo_wide: true,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
  {
    slug: "jspm-bsiotr-pune",
    name: "JSPM's Bhivarabai Sawant Institute of Technology & Research",
    short_code: "BSIOTR",
    city: "Pune",
    state: "Maharashtra",
    address: "Gate No. 720/2, Nagar Road, Wagholi, Pune, Maharashtra - 412207, India",
    website: "https://jspmbsiotr.edu.in/",
    domain: "jspmbsiotr.edu.in",
    logo_src: "/images/partners/jspm-bsiotr.png",
    logo_wide: false,
    is_mou: true,
    is_active_campus: false,
    students_count: 0,
  },
];

export function campusMonogram(name: string, shortCode?: string | null): string {
  if (shortCode && shortCode.trim()) return shortCode.trim().slice(0, 4).toUpperCase();
  const words = name
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !["of", "and", "the", "for", "in"].includes(w.toLowerCase()));
  if (words.length === 0) return "AR";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function resolvePartnerLogoSrc(src?: string | null): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/api/")) {
    const base = API_URL.replace(/\/+$/, "");
    return `${base}${trimmed.slice(4)}`;
  }
  return trimmed;
}
