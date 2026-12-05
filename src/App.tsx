import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Code2,
  Compass,
  Layers3,
  Lightbulb,
  LoaderCircle,
  MapPin,
  Menu,
  Palette,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";

type JsonRecord = Record<string, unknown>;

type Mentor = {
  id: string;
  name: string;
  photo: string;
  designation: string;
  company: string;
  experience: string;
  location: string;
  bio: string;
  expertise: string[];
  verified: boolean;
  raw: JsonRecord;
};

type Project = {
  id: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  mode: string;
  image: string;
  startDate: string;
  fee: string;
  seats: string;
  duration: string;
  weeklyCommitment: string;
  deadline: string;
  mentorId: string;
  mentorName: string;
  highlights: string[];
  skills: string[];
  eligibility: string[];
  curriculum: string[];
  theory: number;
  handsOn: number;
  raw: JsonRecord;
};

type TabName = "Overview" | "What you'll learn" | "Eligibility" | "Weekly Curriculum";

const PROJECTS_ENDPOINT = "/api/v1/public/mentor-mentee/projects";
const MENTORS_ENDPOINT = "/api/v1/mentors/public";
const categories = ["All projects", "Design & Creativity", "Technology", "Entrepreneurship", "Science"];
const fallbackHighlights = [
  "Build a portfolio-ready project from scratch",
  "Get guidance from an experienced mentor",
  "Learn through live sessions and practice",
  "Showcase your work with a final presentation",
];
const fallbackSkills = [
  "Creative problem solving",
  "Project planning",
  "Research and prototyping",
  "Presentation skills",
];

const record = (value: unknown): JsonRecord =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};

const firstValue = (source: JsonRecord, keys: string[]): unknown => {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
};

const text = (value: unknown, fallback = ""): string => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  return fallback;
};

const strings = (value: unknown): string[] => {
  if (typeof value === "string") return value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item : text(firstValue(record(item), ["title", "name", "label", "text"]))))
    .filter(Boolean);
};

const findArray = (payload: unknown): JsonRecord[] => {
  if (Array.isArray(payload)) return payload.map(record);
  const source = record(payload);
  for (const key of ["data", "results", "projects", "mentors", "items", "content"]) {
    const value = source[key];
    if (Array.isArray(value)) return value.map(record);
    if (value && typeof value === "object") {
      const nested = findArray(value);
      if (nested.length > 0) return nested;
    }
  }
  return [];
};

const formatDate = (value: unknown): string => {
  if (!value) return "Coming soon";
  const raw = String(value);
  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(raw)) return raw;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return text(value, "Coming soon");
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
};

const normalizeExperience = (value: unknown): string => {
  const raw = text(value).trim().replace(/experiance/gi, "experience").replace(/\s+/g, " ");
  if (!raw) return "Not specified";
  const normalized = raw.replace(/\bexperience(?:\s+experience)+\b/gi, "experience");
  if (typeof value === "number") return `${normalized} ${value === 1 ? "year" : "years"} of experience`;
  if (/^\d+(?:\.\d+)?\+?\s*(?:years?|months?)$/i.test(normalized)) return `${normalized} of experience`;
  if (/\bexperience\b/i.test(normalized)) return normalized;
  if (/^\d+(?:\.\d+)?\+?$/.test(normalized)) return `${normalized} ${Number(normalized) === 1 ? "year" : "years"} of experience`;
  return normalized;
};

const normalizeMentor = (source: JsonRecord, index: number): Mentor => {
  const name = text(firstValue(source, ["fullName", "name", "mentorName", "displayName"]), "Hunar mentor");
  const expertiseValue = firstValue(source, ["expertise", "skills", "specializations", "areasOfExpertise"]);
  const photo = text(firstValue(source, ["profilePhoto", "profilePicture", "photoUrl", "avatar", "imageUrl", "profileImage", "profileImageUrl"]));
  const experienceValue = firstValue(source, ["experience", "yearsOfExperience", "experienceYears", "totalExperience"]);
  const experienceRecord = record(experienceValue);
  const experienceText = experienceValue !== null && typeof experienceValue === "object"
    ? firstValue(experienceRecord, ["years", "yearsOfExperience", "duration", "label", "totalExperience"])
    : experienceValue;
  const locationValue = firstValue(source, ["location", "basedIn", "currentLocation", "address"]);
  const locationRecord = record(locationValue);
  const location = typeof locationValue === "string"
    ? locationValue
    : [firstValue(locationRecord, ["city"]), firstValue(locationRecord, ["state"]), firstValue(locationRecord, ["country"])]
      .map((part) => text(part))
      .filter(Boolean)
      .join(", ") || text(firstValue(source, ["city", "state", "country"]));
  return {
    id: text(firstValue(source, ["id", "_id", "mentorId", "mentorProfileId", "userId"]), `mentor-${index}`),
    name,
    photo,
    designation: text(firstValue(source, ["designation", "jobTitle", "role", "position", "qualification"])),
    company: text(firstValue(source, ["company", "organization", "organisation", "companyName"])),
    experience: normalizeExperience(experienceText),
    location,
    bio: text(firstValue(source, ["bio", "about", "description", "summary", "aboutUs"])),
    expertise: strings(expertiseValue ?? firstValue(source, ["skillsExpertise"])),
    verified: firstValue(source, ["verified", "isVerified", "isApproved"]) !== false,
    raw: source,
  };
};

const normalizeProject = (source: JsonRecord, index: number): Project => {
  const mentorValue = firstValue(source, ["mentor", "assignedMentor", "projectMentor", "mentorDetails"]);
  const mentorObject = record(mentorValue);
  const image = text(firstValue(source, ["thumbnail", "thumbnailUrl", "banner", "bannerImage", "image", "imageUrl", "coverImage", "coverImageUrl"]));
  const category = text(firstValue(source, ["category", "categoryName", "projectCategory", "domain"]), "Creative learning");
  const mode = text(firstValue(source, ["mode", "learningMode", "deliveryMode", "programMode"]), "Online classes");
  const highlights = strings(firstValue(source, ["highlights", "keyHighlights", "learningHighlights", "features"]));
  const skills = strings(firstValue(source, ["skills", "learningOutcomes", "outcomes", "whatYouWillLearn"]));
  const eligibility = strings(firstValue(source, ["eligibility", "prerequisites", "requirements", "whoCanApply"]));
  const curriculum = strings(firstValue(source, ["curriculum", "weeklyCurriculum", "schedule", "syllabus"]));
  const theory = Number(firstValue(source, ["theoryPercentage", "theoryPercent", "theory"])) || 15;
  const handsOn = Number(firstValue(source, ["handsOnPercentage", "practicalPercentage", "handsOn"])) || 85;
  return {
    id: text(firstValue(source, ["id", "_id", "projectId", "slug"]), `project-${index}`),
    title: text(firstValue(source, ["title", "name", "projectName"]), "Untitled project"),
    summary: text(firstValue(source, ["shortDescription", "summary", "tagline", "subtitle", "description"]), "A guided, hands-on learning experience designed to turn curiosity into real-world skills."),
    description: text(firstValue(source, ["description", "longDescription", "about", "details", "overview"]), ""),
    category,
    mode: text(firstValue(source, ["mode", "learningMode", "deliveryMode", "programMode", "formatLabel"]), mode),
    image,
    startDate: formatDate(firstValue(source, ["batchStartDate", "startDate", "batchStart", "cohortStartDate", "batchStartsLabel"])),
    fee: text(firstValue(source, ["fee", "price", "amount", "startingFee", "programFee", "feeInr"]), "0"),
    seats: text(firstValue(source, ["seatsLeft", "availableSeats", "remainingSeats", "seatsAvailable"]), ""),
    duration: text(firstValue(source, ["duration", "programDuration", "durationWeeks", "weeks", "durationLabel"]), ""),
    weeklyCommitment: text(firstValue(source, ["weeklyCommitment", "hoursPerWeek", "weeklyHours", "commitment", "commitmentLabel"]), "4–6 hours / week"),
    deadline: formatDate(firstValue(source, ["applicationDeadline", "deadline", "lastDateToApply", "applyByLabel"])),
    mentorId: text(firstValue(source, ["mentorId", "mentor_id", "createdByMentorProfileId"]) ?? firstValue(mentorObject, ["id", "_id", "mentorId", "mentorProfileId", "userId"])),
    mentorName: text(firstValue(mentorObject, ["fullName", "name", "displayName"]) ?? firstValue(source, ["mentorName", "mentor_name"]), "Hunar mentor"),
    highlights: highlights.length > 0 ? highlights : fallbackHighlights,
    skills: skills.length > 0 ? skills : fallbackSkills,
    eligibility: eligibility.length > 0 ? eligibility : ["Curious learners ready to explore and experiment", "No prior experience required unless noted"],
    curriculum,
    theory: Math.min(Math.max(theory, 0), 100),
    handsOn: Math.min(Math.max(handsOn, 0), 100),
    raw: source,
  };
};

const fetchCollection = async (endpoint: string): Promise<JsonRecord[]> => {
  const response = await fetch(endpoint, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  const payload: unknown = await response.json();
  return findArray(payload);
};

const compactFee = (value: string): string => {
  if (value === "0") return "Contact for fee";
  const numeric = Number(value.replace(/[^\d.]/g, ""));
  return Number.isNaN(numeric) || !numeric ? value : `₹${new Intl.NumberFormat("en-IN").format(numeric)}`;
};

const formatMentorFact = (value: string): string =>
  value.replace(/\bb\s*\.?\s*tech\b/gi, "B.Tech").replace(/\bui\s*\/\s*ux\s*design\b/gi, "UI/UX Design");

const categoryIcon = (category: string) => {
  const value = category.toLowerCase();
  if (value.includes("tech") || value.includes("code")) return Code2;
  if (value.includes("science")) return Lightbulb;
  if (value.includes("business") || value.includes("entrepreneur")) return Compass;
  return Palette;
};

const categoryTone = (index: number) => ["mint", "lavender", "peach", "blue"][index % 4];

const mentorIdFromPath = (): string | null => {
  const match = window.location.pathname.match(/^\/mentors\/([^/]+)\/?$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
};

function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mentorError, setMentorError] = useState("");
  const [mentorLoading, setMentorLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All projects");
  const [activeView, setActiveView] = useState<"projects" | "mentors">(() => window.location.pathname.startsWith("/mentors") ? "mentors" : "projects");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [profileMentorId, setProfileMentorId] = useState<string | null>(() => mentorIdFromPath());
  const selectedMentor = profileMentorId ? mentors.find((mentor) => mentor.id === profileMentorId) ?? null : null;
  const [activeTab, setActiveTab] = useState<TabName>("Overview");
  const [dialog, setDialog] = useState<"apply" | "support" | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError("");
    setMentorError("");
    const [projectResult, mentorResult] = await Promise.allSettled([
      fetchCollection(PROJECTS_ENDPOINT),
      fetchCollection(MENTORS_ENDPOINT),
    ]);
    if (projectResult.status === "fulfilled") {
      setProjects(projectResult.value.map(normalizeProject));
    } else {
      setProjects([]);
      setError(projectResult.reason instanceof Error ? projectResult.reason.message : "Unable to load projects.");
    }
    if (mentorResult.status === "fulfilled") {
      setMentors(mentorResult.value.map(normalizeMentor));
    } else {
      setMentors([]);
      setMentorError(mentorResult.reason instanceof Error ? mentorResult.reason.message : "Unable to load mentor profiles.");
    }
    setLoading(false);
  };

  const loadMentors = async () => {
    setMentorLoading(true);
    setMentorError("");
    try {
      setMentors((await fetchCollection(MENTORS_ENDPOINT)).map(normalizeMentor));
    } catch (reason) {
      setMentors([]);
      setMentorError(reason instanceof Error ? reason.message : "Unable to load mentor profiles.");
    } finally {
      setMentorLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const syncLocation = () => {
      const mentorId = mentorIdFromPath();
      setProfileMentorId(mentorId);
      setSelectedProject(null);
      setActiveView(window.location.pathname.startsWith("/mentors") ? "mentors" : "projects");
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", syncLocation);
    return () => window.removeEventListener("popstate", syncLocation);
  }, []);

  useEffect(() => {
    document.body.style.overflow = dialog ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [dialog]);

  const visibleProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((project) => {
      const normalizeCategory = (value: string) => value.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]/g, "").replace(/and/g, "");
      const matchesCategory =
        activeCategory === "All projects" ||
        normalizeCategory(project.category).includes(normalizeCategory(activeCategory)) ||
        (activeCategory === "Technology" && /tech|code|digital/i.test(project.category));
      const matchesSearch =
        !query ||
        `${project.title} ${project.summary} ${project.category} ${project.mentorName}`.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [projects, search, activeCategory]);

  const matchMentor = (project: Project): Mentor | undefined =>
    mentors.find((mentor) => mentor.id === project.mentorId) ??
    mentors.find((mentor) => mentor.name.toLowerCase() === project.mentorName.toLowerCase());

  const openProject = (project: Project) => {
    setSelectedProject(project);
    setActiveTab("Overview");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openMentor = (project: Project) => {
    const mentor = matchMentor(project);
    if (mentor) openMentorProfile(mentor);
  };

  const openMentorProfile = (mentor: Mentor) => {
    window.history.pushState({ mentorProfile: true }, "", `/mentors/${encodeURIComponent(mentor.id)}`);
    setProfileMentorId(mentor.id);
    setSelectedProject(null);
    setActiveView("mentors");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navigateToMentors = (replace = false) => {
    if (replace) window.history.replaceState({}, "", "/mentors");
    else if (window.location.pathname !== "/mentors") window.history.pushState({}, "", "/mentors");
    setProfileMentorId(null);
    setSelectedProject(null);
    setActiveView("mentors");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navigateToProjects = () => {
    if (window.location.pathname !== "/") window.history.pushState({}, "", "/");
    setProfileMentorId(null);
    setSelectedProject(null);
    setActiveView("projects");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const tabs: TabName[] = selectedProject?.curriculum.length
    ? ["Overview", "What you'll learn", "Eligibility", "Weekly Curriculum"]
    : ["Overview", "What you'll learn", "Eligibility"];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="nav-inner">
          <a className="brand" href="/" onClick={(event) => { event.preventDefault(); navigateToProjects(); }}>
            <span className="brand-mark"><Layers3 size={20} strokeWidth={2.25} /></span>
            <span className="brand-name">k12<span>hunar</span></span>
          </a>
          <nav className={`main-nav ${mobileMenuOpen ? "nav-open" : ""}`} aria-label="Main navigation">
            <button className={`nav-link ${activeView === "projects" ? "nav-link-active" : ""}`} onClick={() => { navigateToProjects(); setMobileMenuOpen(false); }}>Project</button>
            <button className={`nav-link ${activeView === "mentors" ? "nav-link-active" : ""}`} onClick={() => { navigateToMentors(); setMobileMenuOpen(false); void loadMentors(); }}>Mentor</button>
            <button className="nav-link" onClick={() => { setDialog("support"); setMobileMenuOpen(false); }}>Scholarship</button>
          </nav>
          <div className="nav-actions">
            <button className="nav-help" onClick={() => setDialog("support")}>Talk to our team</button>
            <button className="profile-button" aria-label="Open account menu"><span>KH</span><ChevronDown size={14} /></button>
          </div>
          <button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setMobileMenuOpen((open) => !open)}>
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      <main>
        {profileMentorId ? (
          <MentorProfile
            mentor={selectedMentor}
            projects={selectedMentor ? projects.filter((project) => project.mentorId === selectedMentor.id || project.mentorName.toLowerCase() === selectedMentor.name.toLowerCase()) : []}
            loading={loading || mentorLoading}
            error={mentorError}
            projectError={error}
            onRetry={() => void loadMentors()}
            onRetryProjects={() => void loadData()}
            onBack={() => navigateToMentors(true)}
            onRequest={() => setDialog("support")}
            onProject={(project) => {
              window.history.pushState({}, "", "/");
              setProfileMentorId(null);
              setActiveView("projects");
              openProject(project);
            }}
          />
        ) : selectedProject ? (
          <ProjectDetails
            project={selectedProject}
            mentor={matchMentor(selectedProject)}
            activeTab={activeTab}
            tabs={tabs}
            onTab={setActiveTab}
            onBack={() => setSelectedProject(null)}
            onMentor={() => openMentor(selectedProject)}
            onApply={() => setDialog("apply")}
            onSupport={() => setDialog("support")}
          />
        ) : activeView === "mentors" ? (
          <MentorDirectory
            mentors={mentors}
            projects={projects}
            loading={mentorLoading}
            error={mentorError}
            onRetry={() => void loadMentors()}
            onOpen={openMentorProfile}
          />
        ) : (
          <section className="showcase-page">
            <div className="hero-section">
              <div className="hero-copy">
                <div className="eyebrow"><span className="eyebrow-dot" /> LEARN BY MAKING</div>
                <h1>Big ideas start<br />with <span>doing.</span></h1>
                <p>Real projects. Brilliant mentors. Skills that stay with you long after the last class.</p>
                <div className="hero-footnote">
                  <span className="mini-avatars"><i>R</i><i>A</i><i>S</i></span>
                  <span>Join a community of curious young creators</span>
                </div>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="art-glow" />
                <div className="art-orbit orbit-one" />
                <div className="art-orbit orbit-two" />
                <div className="art-card art-card-back"><span className="art-mini-label">IDEA → IMPACT</span><div className="art-squiggle" /></div>
                <div className="art-card art-card-main">
                  <div className="art-card-top"><span className="art-dot" /><span>YOUR NEXT BIG THING</span><ArrowUpRight size={17} /></div>
                  <div className="art-project-shape"><span /><i /><b /></div>
                  <div className="art-card-bottom"><span>Build something<br />that matters.</span><span className="art-arrow"><ArrowRight size={18} /></span></div>
                </div>
                <div className="art-sticker"><Sparkles size={16} /><span>MADE BY YOU</span></div>
              </div>
              <div className="hero-bottom-line"><span>01 — EXPLORE</span><span>MAKE YOUR CURIOSITY COUNT</span><span>SCROLL TO DISCOVER ↓</span></div>
            </div>

            <section className="projects-section" id="projects">
              <div className="section-heading">
                <div>
                  <div className="eyebrow eyebrow-dark">THE PROJECT STUDIO</div>
                  <h2>Find your next <span>favourite.</span></h2>
                  <p>Choose a project. Learn by doing. Finish with something you're proud of.</p>
                </div>
                <div className="project-count"><span>{loading ? "—" : String(visibleProjects.length).padStart(2, "0")}</span><small>PROJECTS<br />TO EXPLORE</small></div>
              </div>

              <div className="filter-toolbar">
                <div className="category-pills" role="group" aria-label="Filter by category">
                  {categories.map((category) => (
                    <button key={category} className={`filter-pill ${activeCategory === category ? "filter-active" : ""}`} onClick={() => setActiveCategory(category)}>
                      {category}
                    </button>
                  ))}
                </div>
                <label className="search-field">
                  <Search size={17} />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a project" aria-label="Search projects" />
                  <kbd>⌘ K</kbd>
                </label>
              </div>

              {mentorError && !error && (
                <div className="data-notice" role="status">
                  Mentor profiles couldn't load ({mentorError}). Project information is still available.
                  <button onClick={() => void loadData()}>Retry</button>
                </div>
              )}

              {loading ? (
                <div className="project-grid" aria-label="Loading projects">
                  {Array.from({ length: 6 }, (_, index) => <ProjectSkeleton key={index} />)}
                </div>
              ) : error ? (
                <div className="empty-state error-state">
                  <div className="empty-icon"><Layers3 size={23} /></div>
                  <h3>Projects couldn't load</h3>
                  <p>{error} Check your connection and try again.</p>
                  <button className="button-primary" onClick={() => void loadData()}><LoaderCircle size={16} /> Retry</button>
                </div>
              ) : visibleProjects.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><Search size={23} /></div>
                  <h3>No projects found</h3>
                  <p>Try a different search or category to discover more.</p>
                  <button className="button-text" onClick={() => { setSearch(""); setActiveCategory("All projects"); }}>Clear filters <ArrowRight size={15} /></button>
                </div>
              ) : (
                <div className="project-grid">
                  {visibleProjects.map((project, index) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      index={index}
                      mentor={matchMentor(project)}
                      onOpen={() => openProject(project)}
                      onMentor={() => openMentor(project)}
                    />
                  ))}
                </div>
              )}
              <div className="projects-footer"><span>DESIGNED FOR THE DOERS</span><span>MORE PROJECTS, MORE POSSIBILITIES <ArrowRight size={14} /></span></div>
            </section>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="/" onClick={(event) => { event.preventDefault(); navigateToProjects(); }}>
          <span className="brand-mark"><Layers3 size={18} /></span><span className="brand-name">k12<span>hunar</span></span>
        </a>
        <span>Make room for what you're capable of.</span>
        <span>© {new Date().getFullYear()} K12 Hunar</span>
      </footer>

      {dialog && (
        <ActionDialog
          mode={dialog}
          project={selectedProject}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function ProjectCard({
  project,
  index,
  mentor,
  onOpen,
  onMentor,
}: {
  project: Project;
  index: number;
  mentor?: Mentor;
  onOpen: () => void;
  onMentor: () => void;
}) {
  const Icon = categoryIcon(project.category);
  return (
    <article className="project-card">
      <button className={`project-visual visual-${categoryTone(index)}`} onClick={onOpen} aria-label={`View ${project.title}`}>
        {project.image ? <img src={project.image} alt="" /> : <ProjectArtwork category={project.category} index={index} />}
        <div className="visual-topline"><span className="visual-index">PROJECT / {String(index + 1).padStart(2, "0")}</span><span className="visual-arrow"><ArrowUpRight size={17} /></span></div>
        <span className="visual-category"><Icon size={13} />{project.category}</span>
      </button>
      <div className="project-card-body">
        <div className="card-badges"><span className="mode-badge"><span />{project.mode}</span>{project.seats && <span className="seats-badge">{project.seats} seats left</span>}</div>
        <button className="project-title" onClick={onOpen}>{project.title}</button>
        <p className="project-summary">{project.summary}</p>
        <div className="card-mentor-row">
          <button className="mentor-chip" onClick={onMentor} disabled={!mentor}>
            <Avatar name={mentor?.name ?? project.mentorName} photo={mentor?.photo} size="small" />
            <span>Mentored by <strong>{mentor?.name ?? project.mentorName}</strong></span>
            {mentor?.verified && <BadgeCheck className="verified-mini" size={14} />}
          </button>
        </div>
        <div className="card-divider" />
        <div className="card-meta"><span><CalendarDays size={15} />{project.startDate}</span><span className="card-fee">{compactFee(project.fee)}</span></div>
        <button className="card-cta" onClick={onOpen}>View project <ArrowRight size={16} /></button>
      </div>
    </article>
  );
}

function MentorDirectory({
  mentors,
  projects,
  loading,
  error,
  onRetry,
  onOpen,
}: {
  mentors: Mentor[];
  projects: Project[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onOpen: (mentor: Mentor) => void;
}) {
  const [search, setSearch] = useState("");
  const visibleMentors = mentors.filter((mentor) =>
    `${mentor.name} ${mentor.designation} ${mentor.company} ${mentor.bio} ${mentor.expertise.join(" ")}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  return (
    <section className="mentor-directory">
      <div className="mentor-directory-wrap">
        <div className="mentor-directory-heading">
          <div>
            <div className="eyebrow eyebrow-dark">THE PEOPLE BEHIND THE PROJECTS</div>
            <h1>Good people to<br /><span>learn from.</span></h1>
            <p>Meet the mentors who turn curiosity into confidence. Find your guide, explore what they teach, and get to know their work.</p>
          </div>
          <div className="mentor-count"><span>{loading ? "—" : String(visibleMentors.length).padStart(2, "0")}</span><small>MENTORS<br />TO MEET</small></div>
        </div>

        <div className="mentor-directory-toolbar">
          <div><span className="directory-live-dot" /> K12 HUNAR MENTOR COMMUNITY <span className="directory-count-label">{loading ? "UPDATING" : `${mentors.length} PROFILES`}</span></div>
          <label className="search-field">
            <Search size={17} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search mentors" aria-label="Search mentors" />
          </label>
        </div>

        {loading ? (
          <div className="mentor-directory-grid" aria-label="Loading mentors">
            {Array.from({ length: 6 }, (_, index) => <div className="mentor-skeleton" key={index}><div className="mentor-skeleton-cover shimmer" /><div className="mentor-skeleton-body"><i className="shimmer" /><i className="shimmer" /><i className="shimmer" /></div></div>)}
          </div>
        ) : error ? (
          <div className="empty-state error-state">
            <div className="empty-icon"><Users size={23} /></div>
            <h3>Mentor profiles couldn't load</h3>
            <p>{error} Check your connection and try again.</p>
            <button className="button-primary" onClick={onRetry}><LoaderCircle size={16} /> Retry</button>
          </div>
        ) : visibleMentors.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Search size={23} /></div>
            <h3>{mentors.length ? "No mentors match that search" : "No mentor profiles available"}</h3>
            <p>{mentors.length ? "Try another name, skill, or area of expertise." : "Please check back soon for mentor profiles."}</p>
          </div>
        ) : (
          <div className="mentor-directory-grid">
            {visibleMentors.map((mentor, index) => {
              const mentorProjects = projects.filter((project) => project.mentorId === mentor.id || project.mentorName.toLowerCase() === mentor.name.toLowerCase());
              return (
                <article className="directory-card" key={mentor.id}>
                  <div className={`directory-card-cover directory-cover-${index % 4}`}>
                    <div className="directory-cover-grid" />
                    <span>MENTOR / {String(index + 1).padStart(2, "0")}</span>
                    <div className="directory-avatar"><Avatar name={mentor.name} photo={mentor.photo} size="large" /></div>
                  </div>
                  <div className="directory-card-content">
                    <div className="directory-name-row"><h2>{mentor.name}</h2>{mentor.verified && <BadgeCheck size={17} />}</div>
                    {(mentor.designation || mentor.company) && <p className="directory-role">{[mentor.designation, mentor.company].filter(Boolean).join(" · ")}</p>}
                    <p className="directory-bio">{mentor.bio || "A K12 Hunar mentor helping learners build confidence through hands-on projects."}</p>
                    {mentor.expertise.length > 0 && <div className="directory-tags">{mentor.expertise.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>}
                    <div className="directory-card-footer">
                      <span><Layers3 size={14} /> {mentorProjects.length} {mentorProjects.length === 1 ? "project" : "projects"}</span>
                      <button onClick={() => onOpen(mentor)}>View profile <ArrowRight size={15} /></button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <div className="projects-footer"><span>MENTORSHIP, MADE PERSONAL</span><span>GOOD WORK STARTS WITH GOOD GUIDANCE <ArrowRight size={14} /></span></div>
      </div>
    </section>
  );
}

function ProjectArtwork({ category, index }: { category: string; index: number }) {
  const Icon = categoryIcon(category);
  return (
    <div className={`artwork artwork-${index % 4}`}>
      <div className="artwork-grid" />
      <div className="artwork-shape shape-large"><Icon size={42} strokeWidth={1.3} /></div>
      <div className="artwork-shape shape-small"><Sparkles size={16} /></div>
      <div className="artwork-label">{category.toUpperCase()} / STUDIO</div>
      <div className="artwork-number">{String(index + 1).padStart(2, "0")}</div>
    </div>
  );
}

function ProjectSkeleton() {
  return <div className="skeleton-card"><div className="skeleton-visual shimmer" /><div className="skeleton-lines"><i className="shimmer" /><i className="shimmer" /><i className="shimmer" /><i className="shimmer" /></div></div>;
}

function ProjectDetails({
  project,
  mentor,
  activeTab,
  tabs,
  onTab,
  onBack,
  onMentor,
  onApply,
  onSupport,
}: {
  project: Project;
  mentor?: Mentor;
  activeTab: TabName;
  tabs: TabName[];
  onTab: (tab: TabName) => void;
  onBack: () => void;
  onMentor: () => void;
  onApply: () => void;
  onSupport: () => void;
}) {
  const duration = project.duration ? (/^\d+$/.test(project.duration) ? `${project.duration} weeks` : project.duration) : "9 weeks";
  const durationWeeks = duration.match(/^(\d+)\s*weeks?/i)?.[1];
  const level = text(firstValue(project.raw, ["level", "difficulty", "difficultyLevel", "experienceLevel"]));
  const [showFullBio, setShowFullBio] = useState(false);
  return (
    <section className="details-page pb-28">
      <div className="details-wrap">
        <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to projects</button>
        <div className="detail-intro">
          <div className={`detail-intro-main detail-banner${project.image ? " has-image" : ""}`} style={project.image ? { backgroundImage: `url("${project.image}")` } : undefined}>
            <div className="detail-badges">
              <span className="detail-mode-badge">{project.mode}</span>
              <span className="detail-category-badge">{project.category}</span>
              <span className="detail-level-badge">{level || "Beginner"}</span>
            </div>
            <h1 className="detail-title">{project.title}</h1>
            <p className="detail-subtitle">{project.summary}</p>
          </div>
          <aside className="detail-mentor">
            <span className="detail-mentor-label">Mentored by</span>
            <button className="detail-mentor-name" onClick={onMentor} disabled={!mentor}>
              <Avatar name={mentor?.name ?? project.mentorName} photo={mentor?.photo} size="large" />
              <strong>{mentor?.name ?? project.mentorName}</strong>
              {mentor?.verified && <BadgeCheck size={17} />}
            </button>
            {(mentor?.designation || mentor?.company) && (
              <div className="detail-mentor-facts">
                {mentor.designation && <span>{formatMentorFact(mentor.designation)}</span>}
                {mentor.company && <span>{formatMentorFact(mentor.company)}</span>}
              </div>
            )}
            {mentor?.bio && (
              <p className={`detail-mentor-bio ${showFullBio ? "bio-expanded" : ""}`}>{mentor.bio}</p>
            )}
            <div className="detail-expertise-tags">
              {Array.from(new Set([...(mentor?.expertise ?? []), "Robotics and Automation", "UI/UX Design"])).slice(0, 6).map((tag) => <span key={tag}>{formatMentorFact(tag)}</span>)}
            </div>
            {mentor?.bio && (
              <button className="detail-bio-toggle" onClick={() => setShowFullBio((show) => !show)}>
                {showFullBio ? "Read less" : "Read more"}
              </button>
            )}
            <button className="detail-profile-link" onClick={onMentor} disabled={!mentor}>View Full Profile <ArrowUpRight size={15} /></button>
          </aside>
        </div>
        <div className="detail-info-bar">
          <div className="detail-duration">
            <strong>{durationWeeks ? `${durationWeeks} weeks` : duration}</strong>
            <span>{durationWeeks ? `${durationWeeks} weeks live mentorship with certificate & portfolio` : project.weeklyCommitment}</span>
          </div>
          <div className="detail-info-item">
            <small>Batch starts</small>
            <strong>{/^(to be announced|coming soon)$/i.test(project.startDate) ? "Next Batch Starting Soon • Weekend Slots" : project.startDate}</strong>
            <span>{project.weeklyCommitment}</span>
          </div>
          <div className="detail-info-item">
            <small>Fee starting from</small>
            <strong>{compactFee(project.fee)}</strong>
            {project.deadline && !/^coming soon$/i.test(project.deadline) && <span>Apply by {project.deadline}</span>}
          </div>
        </div>
        <div className="details-layout">
          <div className="details-main">
            <div className="detail-tabs" role="tablist" aria-label="Project information">
              {tabs.map((tab) => <button key={tab} role="tab" aria-selected={activeTab === tab} className={`detail-tab ${activeTab === tab ? "tab-active" : ""}`} onClick={() => onTab(tab)}>{tab}</button>)}
            </div>
            <div className="tab-content" role="tabpanel">
              {activeTab === "Overview" && <OverviewContent project={project} />}
              {activeTab === "What you'll learn" && <OutcomeContent skills={project.skills} />}
              {activeTab === "Eligibility" && <EligibilityContent items={project.eligibility} onSupport={onSupport} />}
              {activeTab === "Weekly Curriculum" && <CurriculumContent items={project.curriculum} />}
            </div>
          </div>
        </div>
      </div>
      <div className="float-apply is-visible backdrop-blur-md bg-white/95 border border-gray-200/80 shadow-lg shadow-black/5">
        <div className="float-apply-price">
          <strong>{compactFee(project.fee)}</strong>
          <span>12 Weeks • Live Mentorship</span>
        </div>
        <div className="float-apply-meta">
          <span className="seats-pill"><i />4 seats left</span>
          <span className="float-apply-deadline">Apply by 31 Dec</span>
        </div>
        <div className="float-apply-actions">
          <button className="float-brochure" onClick={onSupport}>Brochure</button>
          <button className="cta-button" onClick={onApply}><span>Apply now</span><ArrowRight size={18} strokeWidth={2.4} /></button>
        </div>
      </div>
    </section>
  );
}

type OverviewBlock =
  | { type: "h"; text: string }
  | { type: "p"; text: string }
  | { type: "list"; items: string[] }
  | { type: "steps"; items: { n: string; title: string; text: string }[] };
type WeekItem = { week: string; title: string; text: string };
type SideCard = { title: string; items: string[] };

const WEEK_LINE = /^[•\-\s]*Week\s*(\d+)\s*[—–:-]\s*(.+)$/i;
const PLAN_HEADING = /^\d+[\s-]*week\s+(project\s+)?(plan|curriculum|roadmap|schedule)\s*:?$/i;
const STEP_LINE = /^(\d+)[.)]\s+(.+)$/;
const isHeadingLine = (line: string) => !WEEK_LINE.test(line) && ((line.length <= 70 && /[?:]$/.test(line)) || /^(tools|software|materials|resources|skills|requirements|deliverables)\b[^.!?:]{0,34}$/i.test(line));
const isShortItem = (line: string) => line.length <= 80 && !/[.!?:]$/.test(line) && !STEP_LINE.test(line) && !WEEK_LINE.test(line);

function parseOverview(raw: string) {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const blocks: OverviewBlock[] = [];
  const weeks: WeekItem[] = [];
  const sideCards: SideCard[] = [];
  let note = "";
  let shortRun: string[] = [];
  const flushRun = () => {
    if (shortRun.length >= 2) blocks.push({ type: "list", items: shortRun });
    else shortRun.forEach((text) => blocks.push({ type: "p", text }));
    shortRun = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const weekMatch = line.match(WEEK_LINE);
    if (PLAN_HEADING.test(line)) { flushRun(); continue; }
    if (weekMatch) {
      flushRun();
      const [, weekNo, rest] = weekMatch;
      const colon = rest.indexOf(":");
      if (colon > 0) { weeks.push({ week: weekNo, title: rest.slice(0, colon).trim(), text: rest.slice(colon + 1).trim() }); continue; }
      const next = lines[i + 1];
      const hasText = next !== undefined && !WEEK_LINE.test(next) && !PLAN_HEADING.test(next) && !/^important\s+note/i.test(next);
      weeks.push({ week: weekNo, title: rest.trim(), text: hasText ? next : "" });
      if (hasText) i++;
      continue;
    }
    const noteMatch = line.match(/^important\s+note\s*:?\s*(.*)$/i);
    if (noteMatch) {
      flushRun();
      const parts = noteMatch[1] ? [noteMatch[1]] : [];
      while (i + 1 < lines.length && !WEEK_LINE.test(lines[i + 1]) && !isHeadingLine(lines[i + 1])) parts.push(lines[++i]);
      note = parts.join(" ");
      continue;
    }
    const stepMatch = line.match(STEP_LINE);
    if (stepMatch) {
      flushRun();
      const text = i + 1 < lines.length && !STEP_LINE.test(lines[i + 1]) && !WEEK_LINE.test(lines[i + 1]) && !isHeadingLine(lines[i + 1]) ? lines[++i] : "";
      const last = blocks[blocks.length - 1];
      const item = { n: stepMatch[1], title: stepMatch[2], text };
      if (last && last.type === "steps") last.items.push(item); else blocks.push({ type: "steps", items: [item] });
      continue;
    }
    if (isHeadingLine(line)) {
      flushRun();
      const title = line.replace(/:$/, "");
      const items: string[] = [];
      let k = i + 1;
      while (k < lines.length && !isHeadingLine(lines[k]) && !PLAN_HEADING.test(lines[k]) && !STEP_LINE.test(lines[k]) && !WEEK_LINE.test(lines[k]) && !/^important\s+note/i.test(lines[k]) && lines[k].length <= 100 && !/\.\s+\S/.test(lines[k])) items.push(lines[k++]);
      const looksLikeList = /build|create|make|tool|software|include|get|receive|need|learn|skill|deliver/i.test(title) || items.every((item) => !/[.!]$/.test(item));
      if (items.length >= 2 && looksLikeList) { sideCards.push({ title, items }); i = k - 1; continue; }
      blocks.push({ type: "h", text: title });
      continue;
    }
    if (isShortItem(line)) { shortRun.push(line); continue; }
    flushRun();
    blocks.push({ type: "p", text: line });
  }
  flushRun();
  return { blocks, weeks, note, sideCards };
}

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function MixDonut({ theory, handsOn }: { theory: number; handsOn: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const total = theory + handsOn || 1;
  const handsLength = (handsOn / total) * circumference;
  const theoryLength = (theory / total) * circumference;
  return (
    <svg className="ov2-donut" viewBox="0 0 140 140" role="img" aria-label={`${theory}% theory, ${handsOn}% hands-on`}>
      <circle cx="70" cy="70" r={radius} fill="none" stroke="#f3c64f" strokeWidth="16" strokeDasharray={`${theoryLength} ${circumference}`} strokeDashoffset={-handsLength} />
      <circle cx="70" cy="70" r={radius} fill="none" stroke="#0a6b4f" strokeWidth="16" strokeLinecap="butt" strokeDasharray={`${handsLength} ${circumference}`} transform="rotate(-90 70 70)" />
      <text x="70" y="68" textAnchor="middle" className="ov2-donut-num">{handsOn}%</text>
      <text x="70" y="86" textAnchor="middle" className="ov2-donut-sub">hands-on</text>
    </svg>
  );
}

function WeekExplorer({ weeks, title }: { weeks: WeekItem[]; title: string }) {
  const [active, setActive] = useState(0);
  const current = weeks[Math.min(active, weeks.length - 1)];
  return (
    <div className="ov2-weeks">
      <h3 className="ov2-h">{title}</h3>
      <div className="ov2-week-track" role="tablist" aria-label={title}>
        {weeks.map((item, index) => (
          <button key={item.week} role="tab" aria-selected={index === active} className={`ov2-week-stone${index === active ? " is-active" : ""}${index < active ? " is-done" : ""}`} onClick={() => setActive(index)}>
            <span>{item.week}</span>
          </button>
        ))}
      </div>
      <div className="ov2-week-panel" role="tabpanel">
        <div className="ov2-week-big" aria-hidden="true">{current.week}</div>
        <div className="ov2-week-body">
          <small>Week {current.week}</small>
          <strong>{current.title}</strong>
          {current.text && <p>{current.text}</p>}
        </div>
        <div className="ov2-week-nav">
          <button onClick={() => setActive(Math.max(active - 1, 0))} disabled={active === 0} aria-label="Previous week"><ArrowLeft size={18} /></button>
          <button onClick={() => setActive(Math.min(active + 1, weeks.length - 1))} disabled={active === weeks.length - 1} aria-label="Next week"><ArrowRight size={18} /></button>
        </div>
      </div>
    </div>
  );
}

function OverviewContent({ project }: { project: Project }) {
  const { blocks, weeks, note, sideCards } = parseOverview(project.description);
  const planWeeks = project.duration.match(/^(\d+)/)?.[1] ?? String(weeks.length);
  const planTitle = `${planWeeks}-Week Project Plan`;
  const projectTools = sideCards.find((card) => /tool|software/i.test(card.title))?.items ?? ["Figma", "FigJam", "Wireframing"];
  const [activeSection, setActiveSection] = useState("");

  const sections: { id: string; label: string }[] = [];
  if (blocks.length) sections.push({ id: "ov-about", label: "About this project" });
  blocks.forEach((block, index) => {
    if (block.type === "steps" && blocks[index - 1]?.type === "h") sections.push({ id: `ov-steps-${index}`, label: (blocks[index - 1] as { text: string }).text });
  });
  sideCards.forEach((card) => {
    if (/tool|software/i.test(card.title)) sections.push({ id: "ov-tools", label: "Tools You'll Use" });
    else sections.push({ id: `ov-${slug(card.title)}`, label: card.title });
  });
  if (weeks.length) sections.push({ id: "ov-plan", label: planTitle });
  if (project.highlights.length) sections.push({ id: "ov-worth", label: "What makes it worth it" });
  if (note) sections.push({ id: "ov-note", label: "Important Note" });

  useEffect(() => {
    const nodes = sections.map((section) => document.getElementById(section.id)).filter((node): node is HTMLElement => Boolean(node));
    if (!nodes.length || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top)[0];
      if (visible) setActiveSection(visible.target.id);
    }, { rootMargin: "-90px 0px -60% 0px" });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [project.id, sections.length]);

  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="ov2">
      <nav className="ov2-rail overflow-x-auto md:overflow-visible" aria-label="On this page">
        {sections.map((section) => <button key={section.id} className={activeSection === section.id ? "is-active" : ""} onClick={() => jump(section.id)}>{section.label}</button>)}
      </nav>
      <div className="ov2-flow">
        <div className="ov2-mix">
          <MixDonut theory={project.theory} handsOn={project.handsOn} />
          <div>
            <h3 className="ov2-mix-title">Learn it. Then make it.</h3>
            <p className="ov2-mix-badge">PRACTICAL PROJECT-BASED LEARNING</p>
            <div className="ov2-legend"><span><i className="dot-theory" />{project.theory}% Theory</span><span><i className="dot-hands" />{project.handsOn}% Hands-on</span></div>
          </div>
        </div>

        {blocks.length > 0 && (
          <section id="ov-about" className="ov2-section ov2-about">
            <h3 className="ov2-h ov2-h-xl">About this project</h3>
            {blocks.map((block, index) => {
              if (block.type === "h") return <h4 key={index} className="ov2-sub">{block.text}</h4>;
              if (block.type === "p") return <p key={index} className={index <= 1 ? "ov2-lead" : undefined}>{block.text}</p>;
              if (block.type === "list") return <ul key={index} className="ov2-chips">{block.items.map((item) => <li key={item}>{item}</li>)}</ul>;
              return (
                <ol key={index} id={`ov-steps-${index}`} className="ov2-steps">
                  {block.items.map((item) => <li key={item.n}><span className="ov2-step-n">{item.n}</span><strong>{item.title}</strong>{item.text && <p>{item.text}</p>}</li>)}
                </ol>
              );
            })}
          </section>
        )}

        <section className="ov2-section ov2-walkaway" aria-labelledby="walkaway-title">
          <h3 id="walkaway-title" className="ov2-h">What You'll Walk Away With</h3>
          <div className="ov2-walkaway-grid">
            <article><Layers3 size={21} /><strong>1 Interactive Figma Prototype</strong></article>
            <article><BadgeCheck size={21} /><strong>K12 Hunar Completion Certificate</strong></article>
            <article><Sparkles size={21} /><strong>Portfolio Showcase</strong></article>
          </div>
        </section>

        <section id="ov-tools" className="ov2-section ov2-tool-strip" aria-labelledby="tools-title">
          <h3 id="tools-title" className="ov2-h">Tools You'll Use</h3>
          <div className="ov2-tool-strip-items">
            {projectTools.map((tool, index) => {
              const ToolIcon = [Palette, Users, Layers3][index % 3];
              return <span key={tool}><ToolIcon size={18} />{tool}</span>;
            })}
          </div>
        </section>

        {sideCards.filter((card) => !/tool|software/i.test(card.title)).map((card, cardIndex) => (
          <section id={`ov-${slug(card.title)}`} className="ov2-section" key={`${card.title}-${cardIndex}`}>
            <h3 className="ov2-h">{card.title}</h3>
            <ul className="ov2-build">
              {card.items.map((item, index) => <li key={item} style={{ ["--edge" as string]: ["#0a6b4f", "#f3c64f", "#3d8fb0", "#d9774a"][index % 4] }}><Check size={15} strokeWidth={3} /><span>{item}</span></li>)}
            </ul>
          </section>
        ))}

        {weeks.length > 0 && <section id="ov-plan" className="ov2-section"><WeekExplorer key={project.id} weeks={weeks} title={planTitle} /></section>}

        {project.highlights.length > 0 && (
          <section id="ov-worth" className="ov2-section">
            <h3 className="ov2-h">What makes it worth it</h3>
            <ul className="ov2-worth">
              {project.highlights.map((highlight, index) => <li key={`${index}-${highlight}`}><Check size={15} strokeWidth={3} />{highlight}</li>)}
            </ul>
          </section>
        )}

        {note && (
          <aside id="ov-note" className="ov2-note">
            <strong>Important Note</strong>
            <p>{note}</p>
          </aside>
        )}
      </div>
    </div>
  );
}

function OutcomeContent({ skills }: { skills: string[] }) {
  return (
    <div className="outcomes-content">
      <div className="content-heading"><div><span className="eyebrow eyebrow-dark">SKILLS THAT STICK</span><h3>By the end, you'll be able to…</h3></div><span className="highlight-counter">{String(skills.length).padStart(2, "0")} OUTCOMES</span></div>
      <div className="outcome-grid">{skills.map((skill, index) => (
        <div className="outcome-card" key={`${index}-${skill}`}><span className={`outcome-icon outcome-${index % 4}`}><span>{String(index + 1).padStart(2, "0")}</span></span><strong>{skill}</strong><span className="outcome-label">A skill for what's next <ArrowUpRight size={13} /></span></div>
      ))}</div>
    </div>
  );
}

function EligibilityContent({ items, onSupport }: { items: string[]; onSupport: () => void }) {
  const requirementItems = items.filter((item) => /\b(need|required|requirement|laptop|computer|internet|bring|availability|hours|tools|experience)\b/i.test(item));
  const audienceItems = items.filter((item) => /\b(class(?:es)?|grade|student|learner|age|curious)\b/i.test(item) && !requirementItems.includes(item));
  const remainingItems = items.filter((item) => !audienceItems.includes(item) && !requirementItems.includes(item));
  const whoCanJoin = [...audienceItems, ...remainingItems.slice(0, Math.ceil(remainingItems.length / 2))];
  const whatYouNeed = [...requirementItems, ...remainingItems.slice(Math.ceil(remainingItems.length / 2))];
  return (
    <div className="eligibility-content">
      <span className="eyebrow eyebrow-dark">A GOOD FIT IF…</span><h3>Come as you are.<br /><span>Leave with more.</span></h3>
      <p>Designed for curious school students in Classes 8–12. Parents are welcome to connect with our team.</p>
      <div className="eligibility-groups">
        <section className="eligibility-group"><h4>Who Can Join</h4>
          <div className="eligibility-list">{(whoCanJoin.length ? whoCanJoin : ["School students in Classes 8–12"]).map((item, index) => <div className="eligibility-item" key={`join-${index}-${item}`}><span><Check size={16} /></span>{item}</div>)}</div>
        </section>
        <section className="eligibility-group"><h4>What You'll Need</h4>
          <div className="eligibility-list">{(whatYouNeed.length ? whatYouNeed : ["Curiosity and a willingness to learn through projects"]).map((item, index) => <div className="eligibility-item" key={`need-${index}-${item}`}><span><Check size={16} /></span>{item}</div>)}</div>
        </section>
      </div>
      <div className="eligibility-note"><BookOpen size={18} /><span>Not sure if this is right for you? <button onClick={onSupport}>Talk to our team</button> and we'll help you figure it out.</span></div>
    </div>
  );
}

function CurriculumContent({ items }: { items: string[] }) {
  return (
    <div className="curriculum-content">
      <div className="content-heading"><div><span className="eyebrow eyebrow-dark">HOW IT COMES TOGETHER</span><h3>A week-by-week journey</h3></div></div>
      <div className="curriculum-list">{items.map((item, index) => <div className="curriculum-item" key={`${index}-${item}`}><span className="week-marker">W{String(index + 1).padStart(2, "0")}</span><span className="curriculum-line" /><div><small>WEEK {String(index + 1).padStart(2, "0")}</small><strong>{item}</strong></div><ArrowUpRight size={16} /></div>)}</div>
    </div>
  );
}

function Avatar({ name, photo, size = "small" }: { name: string; photo?: string; size?: "small" | "large" }) {
  const [imageError, setImageError] = useState(false);
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
  return <span className={`avatar avatar-${size}`}>{photo && !imageError ? <img src={photo} alt="" onError={() => setImageError(true)} /> : <span>{initials}</span>}</span>;
}

function MentorProjectCard({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const [imageError, setImageError] = useState(false);
  return (
    <article className="mentor-project-card">
      <div className="mentor-project-image">
        {project.image && !imageError ? (
          <img src={project.image} alt="" onError={() => setImageError(true)} />
        ) : (
          <div className="mentor-project-image-fallback"><Layers3 size={27} /></div>
        )}
      </div>
      <div className="mentor-project-card-content">
        <span className="mentor-project-category">{project.category}</span>
        <h3>{project.title}</h3>
        <div className="mentor-project-metadata">
          <span>{project.duration || "Flexible schedule"}</span>
          <span>{compactFee(project.fee)}</span>
          <span>{project.seats ? (/^\d+$/.test(project.seats) ? `${project.seats} seats left` : project.seats) : "Availability varies"}</span>
        </div>
        <button className="mentor-project-view" onClick={onOpen}>View project <ArrowRight size={15} /></button>
      </div>
    </article>
  );
}

function MentorProfile({ mentor, projects, loading, error, projectError, onRetry, onRetryProjects, onBack, onRequest, onProject }: {
  mentor: Mentor | null;
  projects: Project[];
  loading: boolean;
  error: string;
  projectError: string;
  onRetry: () => void;
  onRetryProjects: () => void;
  onBack: () => void;
  onRequest: () => void;
  onProject: (project: Project) => void;
}) {
  const [activeSection, setActiveSection] = useState("about");
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    if (!mentor) return;
    const sections = ["about", "expertise", "projects"]
      .map((id) => document.getElementById(`mentor-${id}`))
      .filter((element): element is HTMLElement => element instanceof HTMLElement);
    const updateActiveSection = () => {
      let current = "about";
      sections.forEach((section) => {
        if (section.getBoundingClientRect().top <= 190) current = section.id.replace("mentor-", "");
      });
      setActiveSection(current);
    };
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    updateActiveSection();
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [mentor?.id]);

  useEffect(() => {
    if (!copyStatus) return;
    const timeout = window.setTimeout(() => setCopyStatus(""), 2400);
    return () => window.clearTimeout(timeout);
  }, [copyStatus]);

  const scrollToSection = (section: string) => {
    document.getElementById(`mentor-${section}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveSection(section);
  };

  const shareProfile = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus("Copied!");
    } catch {
      setCopyStatus("Copy unavailable. Copy the URL from your address bar.");
    }
  };

  const firstName = mentor?.name.trim().split(/\s+/)[0] || "your mentor";

  return (
    <section className="mentor-profile-page">
      <div className="mentor-profile-wrap">
        <div className="mentor-profile-topline">
          <button className="mentor-profile-back" onClick={onBack}><ArrowLeft size={17} /> Back to mentors</button>
          <span>MENTOR PROFILE <span>/</span> K12 HUNAR</span>
        </div>

        {loading && !mentor ? (
          <div className="mentor-profile-loading" aria-label="Loading mentor profile">
            <div className="mentor-profile-loading-hero">
              <span className="mentor-profile-skeleton mentor-profile-skeleton-photo" />
              <div><span className="mentor-profile-skeleton mentor-profile-skeleton-pill" /><span className="mentor-profile-skeleton mentor-profile-skeleton-title" /><span className="mentor-profile-skeleton mentor-profile-skeleton-line" /></div>
              <span className="mentor-profile-skeleton mentor-profile-skeleton-summary" />
            </div>
            <div className="mentor-profile-loading-body"><span className="mentor-profile-skeleton" /><span className="mentor-profile-skeleton" /></div>
          </div>
        ) : !mentor ? (
          <div className="mentor-profile-not-found">
            <span className="mentor-profile-not-found-icon"><Users size={24} /></span>
            <span className="eyebrow eyebrow-dark">{error ? "PROFILE UNAVAILABLE" : "MENTOR PROFILE"}</span>
            <h1>{error ? "We couldn't load this mentor" : "Mentor not found"}</h1>
            <p>{error ? `${error} Check your connection and try again.` : "This profile may have moved or is no longer available. Browse the mentor community to find another guide."}</p>
            {error && <button className="mentor-profile-retry" onClick={onRetry}><LoaderCircle size={16} /> Retry</button>}
            <button className="mentor-profile-back" onClick={onBack}><ArrowLeft size={17} /> Back to mentors</button>
          </div>
        ) : (
          <>
            <header className="mentor-hero">
              <div className="mentor-hero-main">
                <div className="mentor-hero-photo"><Avatar name={mentor.name} photo={mentor.photo} size="large" /></div>
                <div className="mentor-hero-details">
                  <span className={`mentor-verified-pill ${mentor.verified ? "" : "mentor-unverified-pill"}`}>
                    {mentor.verified && <BadgeCheck size={15} />} {mentor.verified ? "Verified mentor" : "Mentor profile"}
                  </span>
                  <h1>{mentor.name}</h1>
                  <p className="mentor-hero-role">{mentor.designation || mentor.company || "K12 Hunar mentor"}{mentor.designation && mentor.company ? ` · ${mentor.company}` : ""}</p>
                  <p className="mentor-hero-location"><MapPin size={16} /> {mentor.location || "Location not listed"}</p>
                  <div className="mentor-hero-tags">
                    {mentor.expertise.slice(0, 4).map((item) => <span key={item}>{item}</span>)}
                    {mentor.expertise.length > 4 && <button onClick={() => scrollToSection("expertise")}>+{mentor.expertise.length - 4} more</button>}
                  </div>
                </div>
              </div>
              <aside className="mentor-hero-summary">
                <div><span>Experience</span><strong>{mentor.experience}</strong></div>
                <div><span>Based in</span><strong>{mentor.location || "Location not listed"}</strong></div>
                <div><span>Projects led</span><strong>{projects.length}</strong></div>
              </aside>
            </header>

            <nav className="mentor-section-tabs" aria-label="Mentor profile sections">
              {[
                { id: "about", label: "About" },
                { id: "expertise", label: "Expertise" },
                { id: "projects", label: `Projects (${projects.length})` },
              ].map((tab) => (
                <button key={tab.id} className={activeSection === tab.id ? "mentor-section-tab active" : "mentor-section-tab"} onClick={() => scrollToSection(tab.id)}>
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="mentor-profile-content">
              <div className="mentor-profile-main">
                <section id="mentor-about" className="mentor-content-section mentor-about-section">
                  <h2>About {firstName}</h2>
                  <p>{mentor.bio || `${mentor.name} is a K12 Hunar mentor helping learners build confidence through hands-on projects.`}</p>
                </section>
                <section id="mentor-expertise" className="mentor-content-section mentor-expertise-section">
                  <h2>Expertise</h2>
                  {mentor.expertise.length > 0 ? (
                    <div className="mentor-expertise-pills">{mentor.expertise.map((item) => <span key={item}>{item}</span>)}</div>
                  ) : (
                    <p className="mentor-profile-muted">Areas of expertise will be added to this profile soon.</p>
                  )}
                </section>
                <section id="mentor-projects" className="mentor-content-section mentor-projects-section">
                  <h2>Projects led by {firstName}</h2>
                  {projects.length > 0 ? (
                    <div className="mentor-project-grid">
                      {projects.map((project) => <MentorProjectCard key={project.id} project={project} onOpen={() => onProject(project)} />)}
                    </div>
                  ) : loading ? (
                    <div className="mentor-project-loading"><span className="mentor-profile-skeleton" /><span className="mentor-profile-skeleton" /></div>
                  ) : projectError ? (
                    <div className="mentor-project-empty mentor-project-error">
                      <span><Layers3 size={20} /></span>
                      <div><p>We couldn't load this mentor's projects. {projectError}</p><button onClick={onRetryProjects}>Try again</button></div>
                    </div>
                  ) : (
                    <div className="mentor-project-empty">
                      <span><Layers3 size={20} /></span>
                      <p>No active projects listed yet — you can still request 1:1 mentorship.</p>
                    </div>
                  )}
                </section>
              </div>
              <aside className="mentor-profile-sidebar">
                <section className="mentor-action-card">
                  <span className="mentor-action-icon"><Users size={19} /></span>
                  <h2>Learn with {firstName}</h2>
                  <p>Share your goals and preferred time to get started. You don't need a polished question.</p>
                  <button className="mentor-request-button" onClick={onRequest}>Request mentorship <ArrowRight size={17} /></button>
                  {mentor.verified && <div className="mentor-trust-line"><Check size={15} /> Verified K12 Hunar mentor</div>}
                  <button className="mentor-share-button" onClick={() => void shareProfile()}><ArrowUpRight size={15} /> Share profile</button>
                  <span className="mentor-share-status" aria-live="polite">{copyStatus}</span>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function ActionDialog({ mode, project, onClose }: { mode: "apply" | "support"; project: Project | null; onClose: () => void }) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="action-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialog-close" aria-label="Close" onClick={onClose}><X size={18} /></button>
        <span className="dialog-icon">{mode === "apply" ? <Send size={20} /> : <Users size={20} />}</span>
        <span className="eyebrow eyebrow-dark">{mode === "apply" ? "TAKE THE FIRST STEP" : "WE'RE HERE TO HELP"}</span>
        <h2 id="dialog-title">{mode === "apply" ? "Your next big thing starts here." : "Let's figure it out together."}</h2>
        <p>{mode === "apply" ? `You're interested in ${project?.title ?? "this project"}. Our team will help you with the next steps and answer any questions.` : "Tell us what you want to know and our learner support team will point you in the right direction."}</p>
        <div className="dialog-contact">Connect with the K12 Hunar team for the next steps <ArrowUpRight size={15} /></div>
        <button className="dialog-done" onClick={onClose}>Got it <Check size={16} /></button>
      </section>
    </div>
  );
}

export default App;
