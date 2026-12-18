const fs = require('fs');

// Load existing
let txt = fs.readFileSync('/home/zelvior/ungated/data.js', 'utf8');
txt = txt.replace(/^\/\*[\s\S]*?\*\/\s*/, '');
eval(txt);

const existing_sites = SITES;
const existing_urls = new Set(SITES.map(s => s.url));
console.log('Existing sites:', existing_sites.length);

// Agentic Skills from skills.rest (120 skills)
const skillsRest = [
  // Product & Management
  {"name": "delegation-tracker", "url": "https://skills.rest/skill/delegation-tracker-nearai", "desc": "Track delegated commitments and generate overdue follow-up signals.", "cat": "Product & Management"},
  {"name": "feature-forge", "url": "https://skills.rest/skill/feature-forge", "desc": "Clarify feature requirements and write EARS-format specifications with acceptance criteria.", "cat": "Product & Management"},
  {"name": "issues-deduplication", "url": "https://skills.rest/skill/issues-deduplication", "desc": "Detect duplicate YouTrack issues and link them to a primary issue.", "cat": "Product & Management"},
  {"name": "create-plan", "url": "https://skills.rest/skill/create-plan-documenso", "desc": "Create Markdown plan files with unique three-word identifiers and frontmatter.", "cat": "Product & Management"},
  {"name": "skill", "url": "https://skills.rest/skill/skill-andrewyng", "desc": "Automate document parsing, structured data extraction, and classification via the LandingAI ADE API.", "cat": "Product & Management"},
  {"name": "clone", "url": "https://skills.rest/skill/clone", "desc": "Clone the current conversation into a new branched thread.", "cat": "Product & Management"},
  {"name": "dbs-benchmark", "url": "https://skills.rest/skill/dbs-benchmark-dontbesilent2025", "desc": "Apply five-filter analysis to candidate businesses for profitable benchmarks.", "cat": "Product & Management"},
  {"name": "goal-verifier", "url": "https://skills.rest/skill/goal-verifier-cobusgreyling", "desc": "Automate goal completion verification against defined criteria in project management.", "cat": "Product & Management"},

  // Software Engineering
  {"name": "lifecycle/migrate-from-nextjs", "url": "https://skills.rest/skill/lifecycle-migrate-from-nextjs", "desc": "Migrate Next.js App Router projects to TanStack Start routes and server functions.", "cat": "Software Engineering"},
  {"name": "bulk-operations", "url": "https://skills.rest/skill/bulk-operations-dotnet", "desc": "Automate bulk updates and deletes in EF Core via translated LINQ expressions.", "cat": "Software Engineering"},
  {"name": "abp-ddd", "url": "https://skills.rest/skill/abp-ddd", "desc": "Implement Domain-Driven Design patterns within the ABP Framework.", "cat": "Software Engineering"},
  {"name": "zod-4", "url": "https://skills.rest/skill/zod-4-prowler-cloud", "desc": "Migrate and validate data with Zod v4 schemas.", "cat": "Software Engineering"},
  {"name": "run-parity", "url": "https://skills.rest/skill/run-parity", "desc": "Compare React Doctor NDJSON diagnostic reports between pull request heads and base branches.", "cat": "Software Engineering"},
  {"name": "gsap-performance", "url": "https://skills.rest/skill/gsap-performance-greensock", "desc": "Optimize GSAP animations with transform properties, will-change, and batching.", "cat": "Software Engineering"},
  {"name": "implement-universal", "url": "https://skills.rest/skill/implement-universal", "desc": "Orchestrate ticket-driven SWE and Tester phases with hand-off evidence.", "cat": "Software Engineering"},
  {"name": "n9e-create-alert-subscribe", "url": "https://skills.rest/skill/n9e-create-alert-subscribe", "desc": "Create alert subscription rules in Nightingale using severity, tags, and business groups.", "cat": "Software Engineering"},

  // Design & Creative
  {"name": "gsap-scrolltrigger", "url": "https://skills.rest/skill/gsap-scrolltrigger-greensock", "desc": "Create scroll-linked animations and parallax effects with GSAP ScrollTrigger.", "cat": "Design & Creative"},
  {"name": "gpui-layout-and-style", "url": "https://skills.rest/skill/gpui-layout-and-style-longbridge", "desc": "Style GPUI components with CSS-like properties in Rust.", "cat": "Design & Creative"},
  {"name": "creating-styled-wrappers", "url": "https://skills.rest/skill/creating-styled-wrappers", "desc": "Compose styled wrappers around base components using data-attributes for styling.", "cat": "Design & Creative"},
  {"name": "ui-ux-pro-max", "url": "https://skills.rest/skill/ui-ux-pro-max-maxrave-dev", "desc": "Search a database of UI styles, palettes, fonts, and stack-specific best practices.", "cat": "Design & Creative"},
  {"name": "pixel-art", "url": "https://skills.rest/skill/pixel-art-wanshuiyin", "desc": "Generate custom pixel art SVG illustrations from user descriptions.", "cat": "Design & Creative"},
  {"name": "web-design-engineer", "url": "https://skills.rest/skill/web-design-engineer", "desc": "Generate web pages and UI components with HTML, CSS, JavaScript, and React.", "cat": "Design & Creative"},
  {"name": "gif-sticker-maker", "url": "https://skills.rest/skill/gif-sticker-maker", "desc": "Convert user photos into four captioned Funko Pop-style animated GIF stickers.", "cat": "Design & Creative"},
  {"name": "init-workspace", "url": "https://skills.rest/skill/init-workspace-teamwiseflow", "desc": "Create project-specific directory structures and brief templates for design tasks.", "cat": "Design & Creative"},

  // Marketing & Sales
  {"name": "seo-schema", "url": "https://skills.rest/skill/seo-schema-agricidaniel", "desc": "Analyze, validate, and generate Schema.org JSON-LD structured data.", "cat": "Marketing & Sales"},
  {"name": "geo-brand-mentions", "url": "https://skills.rest/skill/geo-brand-mentions-zubair-trabzada", "desc": "Analyze brand mentions across YouTube, Reddit, Wikipedia, and LinkedIn to generate a Brand Authority Score.", "cat": "Marketing & Sales"},
  {"name": "wxwork-moments", "url": "https://skills.rest/skill/wxwork-moments", "desc": "Publish text, images, videos, and links to WeChat Work customer moments.", "cat": "Marketing & Sales"},
  {"name": "ads-plan", "url": "https://skills.rest/skill/ads-plan-agricidaniel", "desc": "Generate strategic paid advertising plans from business objectives, audiences, and budgets.", "cat": "Marketing & Sales"},
  {"name": "twitter-post", "url": "https://skills.rest/skill/twitter-post-teamwiseflow", "desc": "Publish Twitter/X posts with images, videos, or multi-tweet threads.", "cat": "Marketing & Sales"},
  {"name": "marketing-ideas", "url": "https://skills.rest/skill/marketing-ideas", "desc": "Output categorized SaaS marketing ideas with execution notes and prioritized recommendations.", "cat": "Marketing & Sales"},
  {"name": "naver-shopping-search", "url": "https://skills.rest/skill/naver-shopping-search", "desc": "Search Naver Shopping for comparable products and pricing via Open API or public BFF endpoint.", "cat": "Marketing & Sales"},
  {"name": "deck-pitch", "url": "https://skills.rest/skill/deck-pitch", "desc": "Generate investor pitch decks from a structured 10-slide template.", "cat": "Marketing & Sales"},

  // Data & Analytics
  {"name": "n9e-query-alert-events", "url": "https://skills.rest/skill/n9e-query-alert-events", "desc": "Retrieve and filter Nightingale alarm events by severity, time range, and tags.", "cat": "Data & Analytics"},
  {"name": "vision-analysis", "url": "https://skills.rest/skill/vision-analysis", "desc": "Analyze images via MiniMax understand_image to extract subject, context, and details.", "cat": "Data & Analytics"},
  {"name": "network-rca", "url": "https://skills.rest/skill/network-rca", "desc": "Analyze Kubernetes network traffic snapshots with Kubeshark MCP to identify root causes.", "cat": "Data & Analytics"},
  {"name": "spark-engineer", "url": "https://skills.rest/skill/spark-engineer", "desc": "Diagnose and resolve performance bottlenecks in Spark data pipelines.", "cat": "Data & Analytics"},
  {"name": "hugging-face-model-trainer", "url": "https://skills.rest/skill/hugging-face-model-trainer-huggingface", "desc": "Train and fine-tune language models on Hugging Face Jobs using TRL methods.", "cat": "Data & Analytics"},
  {"name": "pdf-extractor", "url": "https://skills.rest/skill/pdf-extractor-alibaba", "desc": "Extract text, tables, and metadata from PDF documents into JSON.", "cat": "Data & Analytics"},
  {"name": "sentence-transformers", "url": "https://skills.rest/skill/sentence-transformers", "desc": "Generate sentence, text, and image embeddings with pre-trained transformer models.", "cat": "Data & Analytics"},
  {"name": "kb-retriever", "url": "https://skills.rest/skill/kb-retriever", "desc": "Navigate hierarchical data_structure.md indices to retrieve answers from local knowledge bases.", "cat": "Data & Analytics"},

  // Legal & Compliance
  {"name": "prowler", "url": "https://skills.rest/skill/prowler-prowler-cloud", "desc": "Scan AWS, Azure, GCP, and Kubernetes for security misconfigurations.", "cat": "Legal & Compliance"},
  {"name": "launch-review", "url": "https://skills.rest/skill/launch-review-anthropics", "desc": "Generate a calibrated legal review memo for product launches.", "cat": "Legal & Compliance"},
  {"name": "nemo-guardrails", "url": "https://skills.rest/skill/nemo-guardrails-orchestra-research", "desc": "Implements programmable runtime safety rails for LLM applications using NVIDIA NeMo Guardrails.", "cat": "Legal & Compliance"},
  {"name": "semaphore-third-party-licenses", "url": "https://skills.rest/skill/semaphore-third-party-licenses", "desc": "Generate THIRD-PARTY-LICENSES.md from Go and npm dependencies.", "cat": "Legal & Compliance"},
  {"name": "sbom", "url": "https://skills.rest/skill/sbom-nvidia", "desc": "Generate CycloneDX SBOMs with Syft, resolve licenses, and export CSV reports.", "cat": "Legal & Compliance"},
  {"name": "clawhub-content-rights-correspondence", "url": "https://skills.rest/skill/clawhub-content-rights-correspondence", "desc": "Draft, send, and record ClawHub content-rights correspondence via the admin CLI.", "cat": "Legal & Compliance"},
  {"name": "nts-business-registration", "url": "https://skills.rest/skill/nts-business-registration", "desc": "Verifies Korean business registration authenticity and status via NTS public API proxy.", "cat": "Legal & Compliance"},
  {"name": "git-safety", "url": "https://skills.rest/skill/git-safety-redis", "desc": "Block unsafe Git operations on protected branches during commits, pushes, merges, rebases, resets, and deletions.", "cat": "Legal & Compliance"},

  // Finance & Accounting
  {"name": "minimax-xlsx", "url": "https://skills.rest/skill/minimax-xlsx-minimax-ai", "desc": "Edit and validate Excel XML workbooks while preserving formulas and references without openpyxl.", "cat": "Finance & Accounting"},
  {"name": "portfolio", "url": "https://skills.rest/skill/portfolio-nearai", "desc": "Scan cross-chain DeFi wallet positions and generate ranked rebalancing proposals with unsigned NEAR Intent bundles.", "cat": "Finance & Accounting"},
  {"name": "gs-quant-backtesting", "url": "https://skills.rest/skill/gs-quant-backtesting", "desc": "Backtest quantitative trading strategies with GS Quant engines and triggers.", "cat": "Finance & Accounting"},
  {"name": "financial-analysis", "url": "https://skills.rest/skill/financial-analysis-kyegomez", "desc": "Automate financial analysis from income statements, balance sheets, and cash flow data.", "cat": "Finance & Accounting"},
  {"name": "used-car-price-search", "url": "https://skills.rest/skill/used-car-price-search", "desc": "Query SK rent-a-car inventory snapshots for used-car prices and monthly rental fees by keyword.", "cat": "Finance & Accounting"},
  {"name": "bear-research", "url": "https://skills.rest/skill/bear-research", "desc": "Compile technical patterns, fundamental risks, and sentiment signals into a bear thesis.", "cat": "Finance & Accounting"},
  {"name": "crypto-derivatives", "url": "https://skills.rest/skill/crypto-derivatives-charliedream1", "desc": "Analyze BTC and ETH derivatives funding rates, term structure, and option volatility.", "cat": "Finance & Accounting"},
  {"name": "trap-detector", "url": "https://skills.rest/skill/trap-detector", "desc": "Scan investment recommendations for fraud indicators and return a risk rating.", "cat": "Finance & Accounting"},

  // Content & Communication
  {"name": "writing-guidelines", "url": "https://skills.rest/skill/writing-guidelines-millionco", "desc": "Audit documentation and prose files against remote markdown style guides.", "cat": "Content & Communication"},
  {"name": "write-post", "url": "https://skills.rest/skill/write-post-arindam200", "desc": "Convert guideline.md and research.md into LinkedIn post drafts via the LinkedIn Writer MCP server.", "cat": "Content & Communication"},
  {"name": "humanizer-zh", "url": "https://skills.rest/skill/humanizer-zh-op7418", "desc": "Detect and correct 24 common AI writing patterns in text.", "cat": "Content & Communication"},
  {"name": "content-creator-setup", "url": "https://skills.rest/skill/content-creator-setup-nearai", "desc": "Create a persistent content creator commitments workspace with pipeline tracking and memory-write confirmation rules.", "cat": "Content & Communication"},
  {"name": "create-justification", "url": "https://skills.rest/skill/create-justification", "desc": "Create justification files with unique IDs and frontmatter under .agents/justifications/.", "cat": "Content & Communication"},
  {"name": "feishu-notify", "url": "https://skills.rest/skill/feishu-notify", "desc": "Send Feishu/Lark notifications via webhook or interactive modes.", "cat": "Content & Communication"},
  {"name": "obsidian-markdown", "url": "https://skills.rest/skill/obsidian-markdown-agricidaniel", "desc": "Define Obsidian Flavored Markdown syntax rules for wikilinks, embeds, callouts, frontmatter, and tags.", "cat": "Content & Communication"},
  {"name": "gen-docs", "url": "https://skills.rest/skill/gen-docs-moonshotai", "desc": "Update Kimi Code CLI documentation from commits and changelog changes.", "cat": "Content & Communication"},

  // Education & Research
  {"name": "proof-writer", "url": "https://skills.rest/skill/proof-writer", "desc": "Generate rigorous mathematical proofs for ML/AI theory claims.", "cat": "Education & Research"},
  {"name": "research", "url": "https://skills.rest/skill/research-arindam200", "desc": "Orchestrates Deep Research server workflows to gather sources and compile research documents.", "cat": "Education & Research"},
  {"name": "huggingface-papers", "url": "https://skills.rest/skill/huggingface-papers-huggingface", "desc": "Fetch and process AI research papers from the Hugging Face Papers API.", "cat": "Education & Research"},
  {"name": "long-context", "url": "https://skills.rest/skill/long-context-orchestra-research", "desc": "Extend transformer context windows using RoPE, YaRN, ALiBi, and position interpolation techniques.", "cat": "Education & Research"},
  {"name": "wiki-lint", "url": "https://skills.rest/skill/wiki-lint-agricidaniel", "desc": "Detect Obsidian wiki integrity issues across pages, wikilinks, claims, and frontmatter.", "cat": "Education & Research"},
  {"name": "openspec-onboard", "url": "https://skills.rest/skill/openspec-onboard-studyzy", "desc": "Guide teams through the OpenSpec lifecycle workflow with stage-by-stage templates.", "cat": "Education & Research"},
  {"name": "llm-council", "url": "https://skills.rest/skill/llm-council-nearai", "desc": "Query multiple LLMs in parallel and synthesize consensus-based answers.", "cat": "Education & Research"},
  {"name": "semester-handoff", "url": "https://skills.rest/skill/semester-handoff", "desc": "Generate end-of-semester case handoff memos and cohort transition summaries for legal clinics.", "cat": "Education & Research"},

  // Personal & Entrepreneur
  {"name": "routine-advisor", "url": "https://skills.rest/skill/routine-advisor-nearai", "desc": "Suggest cron automation routines from recurring workflow patterns and create them after confirmation.", "cat": "Personal & Entrepreneur"},
  {"name": "wiki-mode", "url": "https://skills.rest/skill/wiki-mode", "desc": "Route new wiki content into methodology-specific folders based on .vault-meta/mode.json.", "cat": "Personal & Entrepreneur"},
  {"name": "dbs-action", "url": "https://skills.rest/skill/dbs-action-dontbesilent2025", "desc": "Diagnose startup execution gaps by mapping behavior to Adlerian psychology.", "cat": "Personal & Entrepreneur"},
  {"name": "daangn-cars-search", "url": "https://skills.rest/skill/daangn-cars-search", "desc": "Search Daangn used-car listings via public Remix _data JSON endpoints.", "cat": "Personal & Entrepreneur"},
  {"name": "things-mac", "url": "https://skills.rest/skill/things-mac-linuxhsj", "desc": "Manage Things 3 tasks on macOS via the command-line interface.", "cat": "Personal & Entrepreneur"},
  {"name": "weather", "url": "https://skills.rest/skill/weather-the-open-agent", "desc": "Retrieve current weather and forecasts for specified locations via wttr.in.", "cat": "Personal & Entrepreneur"},
  {"name": "sn-image-resume", "url": "https://skills.rest/skill/sn-image-resume", "desc": "Convert plain resume text into a styled portfolio image.", "cat": "Personal & Entrepreneur"},
  {"name": "hrbp-skill-recruit", "url": "https://skills.rest/skill/hrbp-skill-recruit", "desc": "Instantiate external HRBP agent instances from templates and register them in openclaw.json.", "cat": "Personal & Entrepreneur"},
];

// Agentic Skills from agenticskills.io (150+ skills)
const skillsAgentic = [
  {"name": "Build Awwwards-Quality Sites", "url": "https://agenticskills.io/skills/build-awwwards-quality-sites", "desc": "Art-directs and implements motion-rich marketing, editorial, and portfolio sites to Awwwards-level standards.", "cat": "Design & UI/UX"},
  {"name": "Find Skills", "url": "https://agenticskills.io/skills/find-skills", "desc": "Discover and install agent skills from the ecosystem — the meta-skill for skill discovery.", "cat": "Productivity"},
  {"name": "React Best Practices", "url": "https://agenticskills.io/skills/react-best-practices", "desc": "React best practices and patterns for AI agents, covering hooks, composition, and performance.", "cat": "Web Dev"},
  {"name": "Frontend Design", "url": "https://agenticskills.io/skills/frontend-design", "desc": "Instructs agents to avoid generic AI aesthetics and make bold, intentional design decisions with React & Tailwind.", "cat": "Design & UI/UX"},
  {"name": "Taste Skill", "url": "https://agenticskills.io/skills/taste-skill", "desc": "Designs, builds or critiques websites, landing pages, portfolios and dashboards around the brief.", "cat": "Design & UI/UX"},
  {"name": "Emil Kowalski's Design Skills", "url": "https://agenticskills.io/skills/emilkowalski-skills", "desc": "Twelve design and animation skills from the author of Sonner and Vaul, including Apple design and animation vocabulary.", "cat": "Design & UI/UX"},
  {"name": "Impeccable", "url": "https://agenticskills.io/skills/impeccable", "desc": "A design language that pushes AI agents past safe, generic UI toward deliberate, production-grade craft.", "cat": "Design & UI/UX"},
  {"name": "Brainstorming", "url": "https://agenticskills.io/skills/brainstorming", "desc": "Socratic design refinement that transforms rough ideas into structured, actionable designs.", "cat": "Productivity"},
  {"name": "Marketing Skills", "url": "https://agenticskills.io/skills/marketing-skills", "desc": "A marketing skills bundle for CRO, copywriting, SEO, analytics, paid ads, lifecycle email, and growth engineering.", "cat": "Content & Marketing"},
  {"name": "UI/UX Pro Max", "url": "https://agenticskills.io/skills/ui-ux-pro-max", "desc": "Comprehensive UI/UX design patterns, accessibility standards, and responsive design best practices.", "cat": "Design & UI/UX"},
  {"name": "Animate", "url": "https://agenticskills.io/skills/animate", "desc": "Builds an animation from scratch by making the decisions in the order that determines whether it feels right.", "cat": "Design & UI/UX"},
  {"name": "Skill Creator", "url": "https://agenticskills.io/skills/skill-creator", "desc": "Interactive Q&A-driven tool that guides you through building new SKILL.md files from scratch.", "cat": "Productivity"},
  {"name": "Web Design Guidelines", "url": "https://agenticskills.io/skills/web-design-guidelines", "desc": "Comprehensive web design guidelines and standards for building polished interfaces.", "cat": "Design & UI/UX"},
  {"name": "ImageGen", "url": "https://agenticskills.io/skills/imagegen", "desc": "Generate and edit images using OpenAI's Image API for visual projects and prototyping.", "cat": "AI/ML Development"},
  {"name": "Claude SEO", "url": "https://agenticskills.io/skills/claude-seo", "desc": "SEO bundle for Claude Code: 30 sub-skills and 20 specialist agents covering technical SEO, content quality, schema.", "cat": "SEO"},
  {"name": "Emil Design Engineering", "url": "https://agenticskills.io/skills/emil-design-eng", "desc": "Emil Kowalski's philosophy on UI polish, component design, and the invisible details that make software feel good.", "cat": "Design & UI/UX"},
  {"name": "Social Media Skills", "url": "https://agenticskills.io/skills/social-media-skills", "desc": "A 17-skill social content suite built on a voice-builder foundation.", "cat": "Content & Marketing"},
  {"name": "MCP Builder", "url": "https://agenticskills.io/skills/mcp-builder", "desc": "Guide for creating high-quality MCP servers to integrate external APIs and services with AI agents.", "cat": "Agent Architecture"},
  {"name": "Static Analysis", "url": "https://agenticskills.io/skills/static-analysis", "desc": "Static analysis toolkit with CodeQL, Semgrep, and SARIF result processing for security auditing.", "cat": "Security"},
  {"name": "Claude API", "url": "https://agenticskills.io/skills/claude-api", "desc": "Build, debug, and optimize Claude API / Anthropic SDK apps. Covers prompt caching, model migrations.", "cat": "AI/ML"},
  {"name": "DOCX", "url": "https://agenticskills.io/skills/docx", "desc": "Create, edit, and analyze Word documents with tracked changes and formatting.", "cat": "Documents"},
  {"name": "shadcn/ui", "url": "https://agenticskills.io/skills/shadcn", "desc": "Official shadcn/ui skill — teaches agents the CLI v4, the registry system, component patterns, and Tailwind v4 config.", "cat": "Design & UI/UX"},
  {"name": "Alibaba Cloud Developer Docs", "url": "https://agenticskills.io/skills/alibaba-cloud-developer-docs", "desc": "Alibaba Cloud's official docs skill: answers product, pricing, quota, free-trial and OpenAPI questions.", "cat": "Cloud"},
  {"name": "Graphify", "url": "https://agenticskills.io/skills/graphify", "desc": "Turns a codebase, with its docs, into a knowledge graph your agent queries for connections, paths and explanations.", "cat": "Coding"},
  {"name": "Unslop", "url": "https://agenticskills.io/skills/unslop", "desc": "Audits an AI-looking interface, proposes a direction drawn from your product, then redesigns the screen pass by pass.", "cat": "Design"},
  {"name": "TabRetake", "url": "https://agenticskills.io/skills/tabretake", "desc": "Records a walkthrough of your web app once, then replays it to remake README GIFs and portrait launch videos.", "cat": "Marketing"},
  {"name": "Cloudflare Security Audit", "url": "https://agenticskills.io/skills/cloudflare-security-audit", "desc": "Cloudflare's security review skill: answers security questions, reviews a change before merge, or audits a codebase.", "cat": "Security"},
  {"name": "Stitch Skills", "url": "https://agenticskills.io/skills/stitch-skills", "desc": "Google Labs' 16 skills for Google Stitch: generate and edit UI screens, turn existing frontend code into Stitch designs.", "cat": "Design"},
  {"name": "Ponytail", "url": "https://agenticskills.io/skills/ponytail", "desc": "Makes your agent write the smallest change that fully solves the task: reuse what the codebase, platform or standard provides.", "cat": "Coding"},
  {"name": "Generate LUT", "url": "https://agenticskills.io/skills/generate-lut", "desc": "Turns a color-grading request into a validated .cube LUT, with before/after previews on your photo.", "cat": "Design"},
  {"name": "Telegram Bot UI", "url": "https://agenticskills.io/skills/telegram-bot-ui", "desc": "Designs and builds what a Telegram bot shows and sends: menus, keyboards, streaming replies with Stop.", "cat": "UI/UX"},
  {"name": "GhostPaw Affinity", "url": "https://agenticskills.io/skills/ghostpaw-affinity", "desc": "A local contacts and relationships memory for agents: people, identities, interactions, promises and recurring dates.", "cat": "Memory"},
  {"name": "agent-ready", "url": "https://agenticskills.io/skills/agent-ready", "desc": "Sets up a repository for coding agents: writes or updates AGENTS.md, a CLAUDE.md bridge, shared project memory.", "cat": "DevOps"},
  {"name": "SigmaStudioz Visualizer", "url": "https://agenticskills.io/skills/visualizer", "desc": "Builds working visual explanations: interactive diagrams, data explorers, simulations, Three.js scenes.", "cat": "Data Science"},
  {"name": "Anthropic Design Plugin", "url": "https://agenticskills.io/skills/anthropic-design", "desc": "Seven design skills from Anthropic in one plugin — critique, accessibility audits, design systems.", "cat": "Design"},
  {"name": "Agent Skills", "url": "https://agenticskills.io/skills/addy-agent-skills", "desc": "Twenty-five production engineering skills — TDD, code review, debugging, security hardening, performance.", "cat": "DevOps"},
  {"name": "Humanizer", "url": "https://agenticskills.io/skills/humanizer", "desc": "Strips the tells out of AI-generated prose — the tricolons, the hedges, the 'it's not X, it's Y' cadence.", "cat": "Writing"},
  {"name": "Planning With Files", "url": "https://agenticskills.io/skills/planning-with-files", "desc": "Keeps a long task's plan in markdown on disk, so it survives /clear, compaction, and a crashed session.", "cat": "Productivity"},
  {"name": "REA", "url": "https://agenticskills.io/skills/rea", "desc": "Reverse engineers shipped software with an agent: native binaries, Electron and JavaScript apps, packaged Python.", "cat": "Reverse Engineering"},
  {"name": "Last 30 Days", "url": "https://agenticskills.io/skills/last30days", "desc": "Researches a topic across Reddit, X, YouTube, HN and the web, then synthesizes a grounded summary with its sources.", "cat": "Research"},
  {"name": "Apple Design", "url": "https://agenticskills.io/skills/apple-design", "desc": "Apple's approach to fluid, physical interfaces from its WWDC design talks, translated for the web by Emil Kowalski.", "cat": "Design"},
  {"name": "Find Animation Opportunities", "url": "https://agenticskills.io/skills/find-animation-opportunities", "desc": "Sweeps a codebase for places that should animate but don't, rejects the ones that shouldn't, and proposes exact motion.", "cat": "Design"},
  {"name": "Landing Page Design", "url": "https://agenticskills.io/skills/landing-page-design", "desc": "Complete system for high-converting landing pages: intake questions, structure, layout, conversion copy, SEO.", "cat": "Marketing"},
  {"name": "Web Design Engineer", "url": "https://agenticskills.io/skills/web-design-engineer", "desc": "Builds or redesigns polished browser-rendered artifacts — pages, dashboards, prototypes, decks, data visualization.", "cat": "Design"},
  {"name": "Interface Review", "url": "https://agenticskills.io/skills/interface-review", "desc": "Reviews the interface quality of a change — uncommitted work, a branch, or a PR — rather than a single screen.", "cat": "Design"},
  {"name": "Jakub Krehel's Interface Skills", "url": "https://agenticskills.io/skills/jakub-krehel-skills", "desc": "Eleven interface skills split by concern — typography, color, layout, accessibility, writing.", "cat": "Design"},
  {"name": "Designer Skills Collection", "url": "https://agenticskills.io/skills/designer-skills", "desc": "107 design skills organized by discipline — research, systems, UI, interaction, UX strategy, and visual critique.", "cat": "Design"},
  {"name": "Remotion Best Practices", "url": "https://agenticskills.io/skills/remotion-best-practices", "desc": "Programmatic video creation with React using the Remotion framework.", "cat": "Video"},
  {"name": "React Native Skills", "url": "https://agenticskills.io/skills/react-native-skills", "desc": "React Native and Expo best practices for building performant mobile apps: list performance, animations.", "cat": "Mobile"},
  {"name": "Audit Website", "url": "https://agenticskills.io/skills/audit-website", "desc": "Audits a website with the squirrelscan CLI across SEO, performance, security, accessibility, content and more.", "cat": "SEO"},
  {"name": "SEO Audit", "url": "https://agenticskills.io/skills/seo-audit", "desc": "Comprehensive SEO audit covering technical, on-page, and content optimization.", "cat": "SEO"},
  {"name": "GEO SEO Skills", "url": "https://agenticskills.io/skills/geo-seo-claude", "desc": "Generative Engine Optimization bundle — 15 skills + 5 agents covering GEO audits, citability, schema, and llms.txt.", "cat": "SEO"},
  {"name": "GEO Optimizer", "url": "https://agenticskills.io/skills/geo-optimizer", "desc": "Research-backed GEO toolkit — a Python CLI plus MCP server for auditing and improving content for AI answer engines.", "cat": "SEO"},
  {"name": "Firecrawl CLI", "url": "https://agenticskills.io/skills/firecrawl-cli", "desc": "Scrape, crawl, search, and map the web from the CLI — clean, LLM-ready markdown with JS rendering.", "cat": "Tools"},
  {"name": "Content Research Writer", "url": "https://agenticskills.io/skills/content-research-writer", "desc": "Enhances long-form writing with automated research, inline citations, and section-level feedback.", "cat": "Writing"},
  {"name": "Deep Research", "url": "https://agenticskills.io/skills/deep-research", "desc": "Autonomous multi-step research using a Gemini Deep Research agent — produces thorough, cited reports.", "cat": "Research"},
  {"name": "SEOmator SEO Audit", "url": "https://agenticskills.io/skills/seomator-seo-audit", "desc": "CLI-backed technical SEO audit skill — 251 rules across 20 categories, Playwright-driven Core Web Vitals.", "cat": "SEO"},
  {"name": "Supabase Postgres Best Practices", "url": "https://agenticskills.io/skills/supabase-postgres", "desc": "PostgreSQL optimization across 8 categories including indexing, RLS policies, and migrations.", "cat": "Database"},
  {"name": "PDF", "url": "https://agenticskills.io/skills/pdf", "desc": "Extract text/tables, create new PDFs, merge/split documents, handle forms and OCR.", "cat": "Documents"},
  {"name": "Copywriting", "url": "https://agenticskills.io/skills/copywriting", "desc": "Direct-response copywriting frameworks for landing pages, emails, and ads.", "cat": "Marketing"},
  {"name": "Systematic Debugging", "url": "https://agenticskills.io/skills/systematic-debugging", "desc": "Four-phase structured debugging methodology enforcing root cause analysis before applying fixes.", "cat": "Testing"},
  {"name": "Better Auth Best Practices", "url": "https://agenticskills.io/skills/better-auth", "desc": "Best practices for implementing Better Auth authentication flows — OAuth, sessions, plugins.", "cat": "Backend"},
  {"name": "Web App Testing", "url": "https://agenticskills.io/skills/webapp-testing", "desc": "Test local web apps using Playwright for automated UI verification and debugging.", "cat": "Testing"},
  {"name": "Test-Driven Development", "url": "https://agenticskills.io/skills/test-driven-development", "desc": "RED-GREEN-REFACTOR cycle with testing anti-patterns reference for disciplined TDD.", "cat": "Testing"},
  {"name": "Terraform Code Generation", "url": "https://agenticskills.io/skills/terraform-code-generation", "desc": "Generate and validate Terraform HCL code following HashiCorp best practices.", "cat": "DevOps"},
  {"name": "Deploy to Vercel", "url": "https://agenticskills.io/skills/deploy-to-vercel", "desc": "Deploy apps and websites to Vercel instantly, auto-detects 40+ frameworks and returns preview URLs.", "cat": "DevOps"},
  {"name": "Loki Mode", "url": "https://agenticskills.io/skills/loki-mode", "desc": "Hands a task, issue or spec to the Loki engine, which builds and checks the change and opens a pull request.", "cat": "Agents"},
  {"name": "Hugging Face CLI", "url": "https://agenticskills.io/skills/hugging-face-cli", "desc": "HF Hub CLI for managing models, datasets, repos, and compute jobs on Hugging Face.", "cat": "AI/ML"},
  {"name": "Hugging Face Datasets", "url": "https://agenticskills.io/skills/hugging-face-datasets", "desc": "Create and manage datasets with configs and SQL querying on the Hugging Face Hub.", "cat": "AI/ML"},
  {"name": "Hugging Face TrackIO", "url": "https://agenticskills.io/skills/hugging-face-trackio", "desc": "Track ML experiments with real-time dashboards and metrics logging on Hugging Face.", "cat": "AI/ML"},
  {"name": "AI Research Skills", "url": "https://agenticskills.io/skills/ai-research-skills", "desc": "77 AI research skills across 20 categories covering training, inference, and MLOps workflows.", "cat": "AI/ML"},
  {"name": "Composition Patterns", "url": "https://agenticskills.io/skills/composition-patterns", "desc": "React composition patterns that scale — avoids boolean prop proliferation through compound components.", "cat": "Web Dev"},
  {"name": "React View Transitions", "url": "https://agenticskills.io/skills/react-view-transitions", "desc": "Implement smooth, native-feeling animations using React's View Transition API.", "cat": "Web Dev"},
  {"name": "Vercel CLI with Tokens", "url": "https://agenticskills.io/skills/vercel-cli-with-tokens", "desc": "Deploy and manage Vercel projects using token-based authentication instead of interactive login.", "cat": "DevOps"},
  {"name": "Doc Co-Authoring", "url": "https://agenticskills.io/skills/doc-coauthoring", "desc": "Structured workflow for co-authoring documentation: PRDs, design docs, RFCs, decision docs.", "cat": "Documents"},
  {"name": "Slack GIF Creator", "url": "https://agenticskills.io/skills/slack-gif-creator", "desc": "Generate animated GIFs optimized for Slack — handles dimension constraints (128x128 emoji, 480x480 messages).", "cat": "Tools"},
  {"name": "Web Artifacts Builder", "url": "https://agenticskills.io/skills/web-artifacts-builder", "desc": "Build complex HTML artifacts using React, Vite, Tailwind CSS, and shadcn/ui components.", "cat": "Web Dev"},
  {"name": "Tailwind Design System", "url": "https://agenticskills.io/skills/tailwind-design-system", "desc": "Tailwind CSS design system patterns and component architecture.", "cat": "Web Dev"},
  {"name": "Three.js Skills", "url": "https://agenticskills.io/skills/threejs-skills", "desc": "Three.js skills for creating 3D elements and interactive web experiences.", "cat": "Web Dev"},
  {"name": "Frontend Slides", "url": "https://agenticskills.io/skills/frontend-slides", "desc": "Generate animation-rich HTML presentations with visual style previews.", "cat": "Web Dev"},
  {"name": "UI Skills", "url": "https://agenticskills.io/skills/ui-skills", "desc": "ibelick's 14 UI skills: fast cleanup and accessibility, metadata and animation-performance fixes.", "cat": "Design"},
  {"name": "WordPress Block Development", "url": "https://agenticskills.io/skills/wordpress-block-development", "desc": "Gutenberg blocks: block.json, attributes, rendering, and deprecations.", "cat": "Web Dev"},
  {"name": "WordPress Block Themes", "url": "https://agenticskills.io/skills/wordpress-block-themes", "desc": "Block themes: theme.json, templates, patterns, and style variations.", "cat": "Web Dev"},
  {"name": "Using Neon", "url": "https://agenticskills.io/skills/using-neon", "desc": "Best practices for Neon Serverless Postgres including branching and connection pooling.", "cat": "Database"},
  {"name": "Sanity Best Practices", "url": "https://agenticskills.io/skills/sanity-best-practices", "desc": "Best practices for Sanity Studio, GROQ queries, and content workflows.", "cat": "CMS"},
  {"name": "Tinybird Best Practices", "url": "https://agenticskills.io/skills/tinybird-best-practices", "desc": "Tinybird project guidelines for datasources, pipes, endpoints, and SQL.", "cat": "Data"},
  {"name": "OpenAI Docs", "url": "https://agenticskills.io/skills/openai-docs", "desc": "Authoritative guidance from OpenAI developer documentation for API integration.", "cat": "AI/ML"},
  {"name": "Create Auth", "url": "https://agenticskills.io/skills/create-auth", "desc": "Create full authentication setup with Better Auth including OAuth providers.", "cat": "Backend"},
  {"name": "Cloudflare Wrangler", "url": "https://agenticskills.io/skills/cloudflare-wrangler", "desc": "Run and troubleshoot Wrangler in existing Cloudflare projects that still use a Wrangler config.", "cat": "DevOps"},
  {"name": "Cloudflare Commands", "url": "https://agenticskills.io/skills/cloudflare-commands", "desc": "Cloudflare's starting-point skill: helps an agent choose the right Cloudflare products for a job.", "cat": "DevOps"},
  {"name": "Cloudflare Durable Objects", "url": "https://agenticskills.io/skills/cloudflare-durable-objects", "desc": "Stateful coordination with RPC, SQLite, and WebSockets on Cloudflare's edge.", "cat": "DevOps"},
  {"name": "Cloudflare Web Perf", "url": "https://agenticskills.io/skills/cloudflare-web-perf", "desc": "Audit Core Web Vitals and render-blocking resources for performance optimization.", "cat": "DevOps"},
  {"name": "Cloudflare Deploy", "url": "https://agenticskills.io/skills/cloudflare-deploy", "desc": "Deploy apps to Cloudflare using Workers, Pages, and platform services.", "cat": "DevOps"},
  {"name": "Netlify Deploy", "url": "https://agenticskills.io/skills/netlify-deploy", "desc": "Automate Netlify deployments with CLI auth, linking, and environment support.", "cat": "DevOps"},
  {"name": "Render Deploy", "url": "https://agenticskills.io/skills/render-deploy", "desc": "Deploy applications to Render's cloud platform using Git-backed services.", "cat": "DevOps"},
  {"name": "Terraform Module Generation", "url": "https://agenticskills.io/skills/terraform-module-generation", "desc": "Create and refactor reusable Terraform modules with proper structure.", "cat": "DevOps"},
  {"name": "Terraform Provider Development", "url": "https://agenticskills.io/skills/terraform-provider-development", "desc": "Develop custom Terraform providers with proper schema and CRUD operations.", "cat": "DevOps"},
  {"name": "Azure Developer CLI Deployment", "url": "https://agenticskills.io/skills/azd-deployment", "desc": "Azure Container Apps deployment with Azure Developer CLI (azd).", "cat": "DevOps"},
  {"name": "AWS Skills", "url": "https://agenticskills.io/skills/aws-skills", "desc": "AWS development with CDK best practices, cost optimization, and serverless patterns.", "cat": "DevOps"},
  {"name": "Terraform Skill", "url": "https://agenticskills.io/skills/terraform-skill", "desc": "Community Terraform infrastructure-as-code best practices and patterns.", "cat": "DevOps"},
  {"name": "Requesting Code Review", "url": "https://agenticskills.io/skills/requesting-code-review", "desc": "Pre-review checklist and structured approach to requesting code reviews.", "cat": "Testing"},
  {"name": "Subagent-Driven Development", "url": "https://agenticskills.io/skills/subagent-driven-development", "desc": "Fast iteration with two-stage review — spec compliance first, then code quality.", "cat": "Testing"},
  {"name": "Verification Before Completion", "url": "https://agenticskills.io/skills/verification-before-completion", "desc": "Ensures fixes are verified before declaring tasks done — prevents false completions.", "cat": "Testing"},
  {"name": "Receiving Code Review", "url": "https://agenticskills.io/skills/receiving-code-review", "desc": "Structured approach to responding to code review feedback constructively.", "cat": "Testing"},
  {"name": "Code Review", "url": "https://agenticskills.io/skills/code-review", "desc": "Perform thorough code reviews with structured feedback.", "cat": "Testing"},
  {"name": "Find Bugs", "url": "https://agenticskills.io/skills/find-bugs", "desc": "Systematic bug detection using static analysis patterns and code inspection.", "cat": "Testing"},
  {"name": "GH Fix CI", "url": "https://agenticskills.io/skills/gh-fix-ci", "desc": "Debug and fix failing GitHub Actions PR checks using log inspection and analysis.", "cat": "DevOps"},
  {"name": "GH Address Comments", "url": "https://agenticskills.io/skills/gh-address-comments", "desc": "Address review and issue comments on open GitHub PRs via CLI automation.", "cat": "DevOps"},
  {"name": "Playwright Skill", "url": "https://agenticskills.io/skills/playwright-skill", "desc": "General-purpose browser automation using Playwright for testing and scraping.", "cat": "Testing"},
  {"name": "PyPICT Skill", "url": "https://agenticskills.io/skills/pypict-skill", "desc": "Pairwise Independent Combinatorial Testing for optimized, minimal test suites.", "cat": "Testing"},
  {"name": "Modern Python", "url": "https://agenticskills.io/skills/modern-python", "desc": "Modern Python tooling with uv, ruff, ty, and pytest best practices.", "cat": "Python"},
  {"name": "Variant Analysis", "url": "https://agenticskills.io/skills/variant-analysis", "desc": "Find similar vulnerabilities across codebases via pattern-based analysis.", "cat": "Security"},
  {"name": "Semgrep Rule Creator", "url": "https://agenticskills.io/skills/semgrep-rule-creator", "desc": "Create and refine custom Semgrep rules for automated vulnerability detection.", "cat": "Security"},
  {"name": "Building Secure Contracts", "url": "https://agenticskills.io/skills/building-secure-contracts", "desc": "Smart contract security toolkit with vulnerability scanners for 6 blockchains.", "cat": "Security"},
  {"name": "Differential Review", "url": "https://agenticskills.io/skills/differential-review", "desc": "Security-focused diff review with git history analysis for code changes.", "cat": "Security"},
  {"name": "Property-Based Testing", "url": "https://agenticskills.io/skills/property-based-testing", "desc": "Property-based testing for multiple languages and smart contracts.", "cat": "Testing"},
  {"name": "Security Best Practices", "url": "https://agenticskills.io/skills/security-best-practices", "desc": "Review code for language-specific security vulnerabilities with automated checks.", "cat": "Security"},
  {"name": "Security Threat Model", "url": "https://agenticskills.io/skills/security-threat-model", "desc": "Generate repo-specific threat models identifying trust boundaries and attack surfaces.", "cat": "Security"},
  {"name": "ClawSec", "url": "https://agenticskills.io/skills/clawsec", "desc": "Security skill suite with drift detection, automated audits, and skill integrity verification.", "cat": "Security"},
  {"name": "Varlock", "url": "https://agenticskills.io/skills/varlock-claude-skill", "desc": "Secure environment variable management — secrets never appear in sessions, logs, or git.", "cat": "Security"},
  {"name": "Postgres", "url": "https://agenticskills.io/skills/postgres", "desc": "Execute safe read-only SQL queries against PostgreSQL with multi-connection support.", "cat": "Database"},
  {"name": "ClickHouse Agent Skills", "url": "https://agenticskills.io/skills/clickhouse-agent-skills", "desc": "Best practices for working with ClickHouse analytical databases.", "cat": "Database"},
  {"name": "Kreuzberg", "url": "https://agenticskills.io/skills/kreuzberg", "desc": "Extract text, tables, and metadata from 107 document formats for data pipelines.", "cat": "Data"},
  {"name": "Sentry Skill", "url": "https://agenticskills.io/skills/sentry-skill", "desc": "Inspect Sentry issues, summarize production errors, and pull application health data.", "cat": "DevOps"},
  {"name": "Marketing Psychology", "url": "https://agenticskills.io/skills/marketing-psychology", "desc": "Apply behavioral psychology principles to marketing copy and campaigns.", "cat": "Marketing"},
  {"name": "Content Strategy", "url": "https://agenticskills.io/skills/content-strategy", "desc": "Develop content calendars, topic clusters, and distribution strategies.", "cat": "Marketing"},
  {"name": "Product Marketing Context", "url": "https://agenticskills.io/skills/product-marketing-context", "desc": "Product positioning, messaging frameworks, and competitive differentiation.", "cat": "Marketing"},
  {"name": "Marketing Ideas", "url": "https://agenticskills.io/skills/marketing-ideas", "desc": "Generate creative marketing campaign ideas and growth experiments.", "cat": "Marketing"},
  {"name": "Social Content", "url": "https://agenticskills.io/skills/social-content", "desc": "Create platform-optimized social media content for Twitter, LinkedIn, and more.", "cat": "Marketing"},
  {"name": "Copy Editing", "url": "https://agenticskills.io/skills/copy-editing", "desc": "Professional copy editing with style guide adherence and tone consistency.", "cat": "Marketing"},
  {"name": "Launch Strategy", "url": "https://agenticskills.io/skills/launch-strategy", "desc": "Product launch planning with timeline, channels, and messaging sequence.", "cat": "Marketing"},
  {"name": "Internal Comms", "url": "https://agenticskills.io/skills/internal-comms", "desc": "Write status reports, newsletters, FAQs, and incident reports for internal teams.", "cat": "Marketing"},
  {"name": "Email Marketing Bible", "url": "https://agenticskills.io/skills/email-marketing-bible", "desc": "55K-word comprehensive email marketing guide as an installable AI skill.", "cat": "Marketing"},
  {"name": "X Article Publisher", "url": "https://agenticskills.io/skills/x-article-publisher", "desc": "Publish articles and threads directly to X/Twitter.", "cat": "Marketing"},
  {"name": "Beautiful Prose", "url": "https://agenticskills.io/skills/beautiful-prose", "desc": "Hard-edged writing style contract for producing timeless, polished English prose.", "cat": "Writing"},
  {"name": "Programmatic SEO", "url": "https://agenticskills.io/skills/programmatic-seo", "desc": "Generate SEO-optimized pages at scale with template systems and data feeds.", "cat": "SEO"},
  {"name": "Pricing Strategy", "url": "https://agenticskills.io/skills/pricing-strategy", "desc": "Pricing page optimization, A/B testing frameworks, and conversion analysis.", "cat": "Marketing"},
  {"name": "Competitor Profiling", "url": "https://agenticskills.io/skills/competitor-profiling", "desc": "Researches competitors into dated, side-by-side profiles of positioning, pricing, features and reviews.", "cat": "Marketing"},
  {"name": "Page CRO", "url": "https://agenticskills.io/skills/page-cro", "desc": "Conversion rate optimization for landing pages with heatmap-style analysis.", "cat": "Marketing"},
  {"name": "Analytics Tracking", "url": "https://agenticskills.io/skills/analytics-tracking", "desc": "Set up and configure analytics tracking with proper event taxonomy.", "cat": "Marketing"},
  {"name": "Schema Markup", "url": "https://agenticskills.io/skills/schema-markup", "desc": "Generate structured data (JSON-LD) for rich search results and knowledge panels.", "cat": "SEO"},
  {"name": "SEO & AEO Best Practices", "url": "https://agenticskills.io/skills/seo-aeo-best-practices", "desc": "SEO and answer engine optimization patterns for content-driven sites.", "cat": "SEO"},
  {"name": "Canvas Design", "url": "https://agenticskills.io/skills/canvas-design", "desc": "Design visual art in PNG and PDF formats using sophisticated design philosophies.", "cat": "Design"},
  {"name": "Algorithmic Art", "url": "https://agenticskills.io/skills/algorithmic-art", "desc": "Create generative art using p5.js with seeded randomness, flow fields, and particles.", "cat": "Design"},
  {"name": "Theme Factory", "url": "https://agenticskills.io/skills/theme-factory", "desc": "Style artifacts with 10 pre-set professional themes or generate custom themes on-the-fly.", "cat": "Design"},
  {"name": "Brand Guidelines", "url": "https://agenticskills.io/skills/brand-guidelines", "desc": "Apply brand colors and typography consistently across all generated artifacts.", "cat": "Design"},
  {"name": "Figma Implement Design", "url": "https://agenticskills.io/skills/figma-implement-design", "desc": "Translate Figma designs into production-ready code with pixel-perfect accuracy.", "cat": "Design"},
  {"name": "Figma", "url": "https://agenticskills.io/skills/figma", "desc": "Fetch design context, screenshots, and assets from Figma for implementation.", "cat": "Design"},
  {"name": "Platform Design Skills", "url": "https://agenticskills.io/skills/platform-design-skills", "desc": "300+ design rules from Apple HIG, Material Design 3, and WCAG 2.2.", "cat": "Design"},
  {"name": "D3.js Visualizations", "url": "https://agenticskills.io/skills/claude-d3js-skill", "desc": "Create data visualizations in D3.js with proper scales, axes, and transitions.", "cat": "Data Science"},
  {"name": "Scientific Skills", "url": "https://agenticskills.io/skills/claude-scientific-skills", "desc": "Comprehensive collection of scientific skills for specialized libraries and databases.", "cat": "Science"},
  {"name": "Jupyter Notebook", "url": "https://agenticskills.io/skills/jupyter-notebook", "desc": "Create clean, reproducible Jupyter notebooks for experiments and tutorials.", "cat": "Data Science"},
  {"name": "Writing Plans", "url": "https://agenticskills.io/skills/writing-plans", "desc": "Create detailed implementation plans with bite-sized tasks (2-5 min each) for structured execution.", "cat": "Productivity"},
  {"name": "Executing Plans", "url": "https://agenticskills.io/skills/executing-plans", "desc": "Batch execution of plans with human checkpoints and progress tracking for reliable delivery.", "cat": "Productivity"},
  {"name": "Dispatching Parallel Agents", "url": "https://agenticskills.io/skills/dispatching-parallel-agents", "desc": "Coordinate multiple simultaneous sub-agents for concurrent workflows and parallel task execution.", "cat": "Agents"},
  {"name": "Using Git Worktrees", "url": "https://agenticskills.io/skills/using-git-worktrees", "desc": "Manage multiple Git working trees for parallel development branches and concurrent feature work.", "cat": "DevOps"},
  {"name": "Linear", "url": "https://agenticskills.io/skills/linear", "desc": "Manage issues, projects, and team workflows in Linear project management tool.", "cat": "Productivity"},
  {"name": "Notion Knowledge Capture", "url": "https://agenticskills.io/skills/notion-knowledge-capture", "desc": "Convert conversations into structured, searchable Notion wiki entries for knowledge management.", "cat": "Productivity"},
  {"name": "Skill Seekers", "url": "https://agenticskills.io/skills/skill-seekers", "desc": "Automatically converts any documentation website into an installable Claude AI skill.", "cat": "Tools"},
  {"name": "PPTX", "url": "https://agenticskills.io/skills/pptx", "desc": "Create, edit, and analyze PowerPoint presentations with layouts, templates, and charts.", "cat": "Documents"},
  {"name": "OpenAI PDF", "url": "https://agenticskills.io/skills/openai-pdf", "desc": "Read, create, and review PDFs with layout and visual formatting integrity.", "cat": "Documents"},
  {"name": "NanoBanana PPT Skills", "url": "https://agenticskills.io/skills/nanobanana-ppt-skills", "desc": "AI-powered PPT generation with document analysis and styled images for rich presentations.", "cat": "Documents"},
  {"name": "Nutrient Agent Skill", "url": "https://agenticskills.io/skills/nutrient-agent-skill", "desc": "Document processing: convert, extract, OCR, redact PII, watermark, and digital signatures.", "cat": "Documents"},
  {"name": "Expo App Design", "url": "https://agenticskills.io/skills/expo-app-design", "desc": "Build native-feeling Expo screens — Apple HIG styling, semantic colors, and native UI patterns.", "cat": "Mobile"},
  {"name": "Expo Deployment", "url": "https://agenticskills.io/skills/expo-deployment", "desc": "Deploy Expo apps to production with EAS Build and app store submission workflows.", "cat": "Mobile"},
  {"name": "Upgrading Expo", "url": "https://agenticskills.io/skills/upgrading-expo", "desc": "Safely upgrade Expo SDK versions with migration guidance and breaking change resolution.", "cat": "Mobile"},
  {"name": "iOS Simulator Skill", "url": "https://agenticskills.io/skills/ios-simulator-skill", "desc": "Control iOS Simulator for building, testing, and debugging iOS apps programmatically.", "cat": "Mobile"},
  {"name": "SwiftUI Expert Skill", "url": "https://agenticskills.io/skills/swiftui-expert-skill", "desc": "Modern SwiftUI best practices including iOS 26+ Liquid Glass adoption and native patterns.", "cat": "Mobile"},
  {"name": "React Native Best Practices", "url": "https://agenticskills.io/skills/react-native-best-practices", "desc": "React Native performance optimization from Callstack: FPS, TTI, bundle size, memory leaks.", "cat": "Mobile"},
  {"name": "GitHub Actions for React Native", "url": "https://agenticskills.io/skills/react-native-github-actions", "desc": "GitHub Actions workflow patterns for React Native iOS simulator and Android emulator cloud builds.", "cat": "Mobile"},
  {"name": "Upgrading React Native", "url": "https://agenticskills.io/skills/upgrading-react-native", "desc": "Upgrade React Native apps to newer versions: apply rn-diff-purge template diffs, update package.json.", "cat": "Mobile"},
  {"name": "React Native Brownfield Migration", "url": "https://agenticskills.io/skills/react-native-brownfield-migration", "desc": "Incremental migration strategy to adopt React Native or Expo in existing native iOS/Android apps.", "cat": "Mobile"},
  {"name": "Agents SDK", "url": "https://agenticskills.io/skills/agents-sdk", "desc": "Build stateful AI agents with scheduling, RPC, and MCP servers on Cloudflare's platform.", "cat": "Agents"},
  {"name": "Using Superpowers", "url": "https://agenticskills.io/skills/using-superpowers", "desc": "Introduction to the obra skills system with mandatory skill invocation rules and best practices.", "cat": "Agents"},
  {"name": "Recursive Decomposition", "url": "https://agenticskills.io/skills/recursive-decomposition", "desc": "Handle 100+ file, 50K+ token tasks through recursive decomposition into manageable subtasks.", "cat": "Productivity"},
  {"name": "Microsoft Foundry", "url": "https://agenticskills.io/skills/microsoft-foundry", "desc": "Expert guidance for Microsoft Foundry (Azure AI Foundry): building agents with Agent 365, MCP tools.", "cat": "AI/ML"},
  {"name": "Microsoft Foundry Classic", "url": "https://agenticskills.io/skills/microsoft-foundry-classic", "desc": "Expert guidance for the classic Microsoft Foundry experience (legacy Azure AI Studio workflows).", "cat": "AI/ML"},
  {"name": "Microsoft Foundry Local", "url": "https://agenticskills.io/skills/microsoft-foundry-local", "desc": "Run Microsoft Foundry locally for offline / on-device AI development.", "cat": "AI/ML"},
  {"name": "Microsoft Foundry Tools", "url": "https://agenticskills.io/skills/microsoft-foundry-tools", "desc": "Tooling and CLI patterns for Microsoft Foundry: deployment helpers, scripts, and integration utilities.", "cat": "AI/ML"},
  {"name": "Azure Functions", "url": "https://agenticskills.io/skills/azure-functions", "desc": "Build HTTP/event-driven Functions, Durable workflows, Linux/container apps, VNet-secured endpoints.", "cat": "DevOps"},
  {"name": "Azure App Service", "url": "https://agenticskills.io/skills/azure-app-service", "desc": "Deploy and operate web apps on Azure App Service: Linux/Windows hosting, custom domains.", "cat": "DevOps"},
  {"name": "Azure Kubernetes Service", "url": "https://agenticskills.io/skills/azure-kubernetes-service", "desc": "Run production Kubernetes on Azure: cluster creation, node pools, networking, ingress.", "cat": "DevOps"},
  {"name": "Azure Container Apps", "url": "https://agenticskills.io/skills/azure-container-apps", "desc": "Run containerized services and microservices on Azure Container Apps: KEDA scaling, Dapr, revisions.", "cat": "DevOps"},
  {"name": "Azure Static Web Apps", "url": "https://agenticskills.io/skills/azure-static-web-apps", "desc": "Deploy static frontends + serverless APIs to Azure Static Web Apps: routing, auth providers.", "cat": "DevOps"},
  {"name": "Azure DevOps", "url": "https://agenticskills.io/skills/azure-devops", "desc": "Work with Azure DevOps: Repos, Boards, Pipelines, Artifacts, Test Plans, and service connections.", "cat": "DevOps"},
  {"name": "Azure Pipelines", "url": "https://agenticskills.io/skills/azure-pipelines", "desc": "Author and operate CI/CD pipelines on Azure: YAML pipelines, multi-stage builds, environments.", "cat": "DevOps"},
  {"name": "Azure Cosmos DB", "url": "https://agenticskills.io/skills/azure-cosmos-db", "desc": "Build with Azure Cosmos DB: partition design, RU/s tuning, multi-region replication, change feed.", "cat": "Database"},
  {"name": "Azure SQL Database", "url": "https://agenticskills.io/skills/azure-sql-database", "desc": "Operate managed SQL on Azure: provisioning, scaling tiers, performance tuning, security.", "cat": "Database"},
  {"name": "Azure Blob Storage", "url": "https://agenticskills.io/skills/azure-blob-storage", "desc": "Use Azure Blob Storage for object data: tiering, lifecycle policies, SAS tokens, private endpoints.", "cat": "Database"},
  {"name": "Azure Key Vault", "url": "https://agenticskills.io/skills/azure-key-vault", "desc": "Manage secrets, keys, and certificates on Azure Key Vault: access policies vs RBAC, soft-delete.", "cat": "Security"},
  {"name": "Azure Machine Learning", "url": "https://agenticskills.io/skills/azure-machine-learning", "desc": "Train, deploy, and monitor ML models on Azure ML: workspaces, compute, pipelines.", "cat": "AI/ML"},
  {"name": "Azure Cognitive Search", "url": "https://agenticskills.io/skills/azure-cognitive-search", "desc": "Build search and RAG indexes on Azure Cognitive Search: vector + hybrid search, semantic ranking.", "cat": "AI/ML"},
  {"name": "Azure Databricks", "url": "https://agenticskills.io/skills/azure-databricks", "desc": "Run Spark, Delta Lake, and ML workloads on Azure Databricks: workspaces, clusters, Unity Catalog.", "cat": "Data Science"},
  {"name": "Azure Monitor", "url": "https://agenticskills.io/skills/azure-monitor", "desc": "Observe Azure workloads with Azure Monitor: Log Analytics, KQL queries, Application Insights.", "cat": "DevOps"},
  {"name": ".NET Core Skills", "url": "https://agenticskills.io/skills/dotnet", "desc": "Common everyday C#/.NET coding skills useful to all .NET developers.", "cat": "Backend"},
  {"name": ".NET AI", "url": "https://agenticskills.io/skills/dotnet-ai", "desc": ".NET 8+ AI and ML skills: technology selection (ML.NET, Microsoft.Extensions.AI, Copilot SDK, etc.).", "cat": "AI/ML"},
  {"name": "ASP.NET Core", "url": "https://agenticskills.io/skills/dotnet-aspnet", "desc": "ASP.NET Core skills from the .NET team: build Web API endpoints, and convert Blazor Server apps.", "cat": "Backend"},
  {"name": ".NET Data", "url": "https://agenticskills.io/skills/dotnet-data", "desc": ".NET data access and Entity Framework patterns: querying, migrations, performance, and EF Core.", "cat": "Database"},
  {"name": ".NET Diagnostics", "url": "https://agenticskills.io/skills/dotnet-diag", "desc": ".NET performance investigations, debugging, and incident analysis: dump analysis, perf profiling.", "cat": "Backend"},
  {"name": ".NET MAUI", "url": "https://agenticskills.io/skills/dotnet-maui", "desc": ".NET MAUI development: environment setup, diagnostics, troubleshooting, navigation, data binding.", "cat": "Mobile"},
  {"name": ".NET MSBuild", "url": "https://agenticskills.io/skills/dotnet-msbuild", "desc": "Comprehensive MSBuild and .NET build skills: failure diagnosis, performance optimization.", "cat": "DevOps"},
  {"name": ".NET NuGet", "url": "https://agenticskills.io/skills/dotnet-nuget", "desc": "NuGet and .NET package management: dependency management, version pinning, and modernization.", "cat": "Backend"},
  {"name": ".NET Template Engine", "url": "https://agenticskills.io/skills/dotnet-template-engine", "desc": ".NET Template Engine skills for dotnet new: create projects, discover templates, and publish custom templates.", "cat": "DevOps"},
  {"name": ".NET Test", "url": "https://agenticskills.io/skills/dotnet-test", "desc": "Run .NET tests, write or repair them, review their quality, and check that they catch changes made.", "cat": "Testing"},
  {"name": ".NET Upgrade", "url": "https://agenticskills.io/skills/dotnet-upgrade", "desc": "Migrate and upgrade .NET projects across framework versions, language features, and compatibility targets.", "cat": "DevOps"},
  {"name": "Resend Agent Skills", "url": "https://agenticskills.io/skills/resend-skills", "desc": "Official Resend skills for sending and receiving emails through AI agents.", "cat": "Backend"},
];

// Key skills from skills.sh sitemap (unique ones not already in other sources)
const skillsSh = [
  {"name": "Find Skills", "url": "https://www.skills.sh/vercel-labs/skills/find-skills", "desc": "Discover and install agent skills from the ecosystem.", "cat": "Productivity"},
  {"name": "Design Mobile Apps", "url": "https://www.skills.sh/designed-by-ai/skills/design-mobile-apps", "desc": "Design mobile applications with AI assistance.", "cat": "Design"},
  {"name": "Agent Browser", "url": "https://www.skills.sh/vercel-labs/agent-browser/agent-browser", "desc": "Browse and interact with web content using AI agents.", "cat": "Tools"},
  {"name": "HyperFrames CLI", "url": "https://www.skills.sh/heygen-com/hyperframes/hyperframes-cli", "desc": "Command-line interface for HyperFrames video generation.", "cat": "Video"},
  {"name": "Reddit Automation", "url": "https://www.skills.sh/flowkit-labs/skills/reddit-automation", "desc": "Automate Reddit interactions and content generation.", "cat": "Automation"},
  {"name": "Grill Me", "url": "https://www.skills.sh/mattpocock/skills/grill-me", "desc": "Code review and improvement skill by Matt Pocock.", "cat": "Code Review"},
  {"name": "React Best Practices", "url": "https://www.skills.sh/anthropics/skills/frontend-design", "desc": "React best practices from Anthropic.", "cat": "Web Dev"},
  {"name": "Web Design Guidelines", "url": "https://www.skills.sh/vercel-labs/agent-skills/web-design-guidelines", "desc": "Comprehensive web design guidelines for AI agents.", "cat": "Design"},
  {"name": "Remotion Best Practices", "url": "https://www.skills.sh/remotion-dev/skills/remotion-best-practices", "desc": "Best practices for programmatic video creation with Remotion.", "cat": "Video"},
  {"name": "TDD", "url": "https://www.skills.sh/mattpocock/skills/tdd", "desc": "Test-driven development practices for AI agents.", "cat": "Testing"},
  {"name": "Impeccable", "url": "https://www.skills.sh/pbakaus/impeccable/impeccable", "desc": "Design language for production-grade UI craft.", "cat": "Design"},
  {"name": "Prisma Client API", "url": "https://www.skills.sh/prisma/skills/prisma-client-api", "desc": "Best practices for Prisma Client API usage.", "cat": "Database"},
  {"name": "Graphify", "url": "https://www.skills.sh/howell5/willhong-skills/graphify", "desc": "Turn codebase into knowledge graph for agent queries.", "cat": "Coding"},
  {"name": "Ponytail", "url": "https://www.skills.sh/skills/ponytail", "desc": "Minimal change principle for AI agents.", "cat": "Coding"},
  {"name": "MCP Server Skills", "url": "https://www.skills.sh/netlify/context-and-tools/skill-creator", "desc": "Create MCP servers for agent integrations.", "cat": "Agent Architecture"},
];

// SkillDB categories we'll add as meta-skills (representing packs)
const skilldbPacks = [
  {"name": "Autonomous Agent Skills", "url": "https://skilldb.dev/skills?category=Autonomous%20Agents", "desc": "122 skills for building autonomous AI agents with planning, reasoning, and execution capabilities.", "cat": "Autonomous Agents"},
  {"name": "LLM Engineering Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=llm-engineering-skills", "desc": "14 skills for LLM engineering, prompt optimization, and model integration.", "cat": "AI/ML"},
  {"name": "AI Agent Orchestration", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=ai-agent-orchestration-skills", "desc": "13 skills for orchestrating multiple AI agents in complex workflows.", "cat": "AI/ML"},
  {"name": "Multi-Agent Orchestration", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=multi-agent-orchestration-skills", "desc": "4 skills for coordinating multiple agents in collaborative tasks.", "cat": "AI/ML"},
  {"name": "Agent Memory Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=agent-memory-skills", "desc": "7 skills for implementing memory systems in AI agents.", "cat": "AI/ML"},
  {"name": "Agentic Loops", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=agentic-loops-skills", "desc": "8 skills for building recursive agent loops and iterative workflows.", "cat": "AI/ML"},
  {"name": "Vibe Coding Workflow", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=vibe-coding-workflow-skills", "desc": "8 skills for AI-assisted development workflows.", "cat": "Developer Tools"},
  {"name": "MCP Server Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=mcp-server-skills", "desc": "14 skills for building and using Model Context Protocol servers.", "cat": "Agent Architecture"},
  {"name": "RAG Pipeline Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=rag-pipeline-skills", "desc": "10 skills for building Retrieval-Augmented Generation pipelines.", "cat": "AI/ML"},
  {"name": "LLM Integration Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=llm-integration-skills", "desc": "9 skills for integrating LLMs into applications and workflows.", "cat": "AI/ML"},
  {"name": "Prompt Engineering Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=prompt-engineering-skills", "desc": "10 skills for advanced prompt engineering techniques.", "cat": "AI/ML"},
  {"name": "AI Testing & Evals", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=ai-testing-evals-skills", "desc": "9 skills for testing and evaluating AI agent outputs.", "cat": "Testing"},
  {"name": "Prompt Injection Defense", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=prompt-injection-defense-skills", "desc": "4 skills for defending against prompt injection attacks.", "cat": "Security"},
  {"name": "Security Practices", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=security-practices-skills", "desc": "9 skills for security best practices in AI applications.", "cat": "Security"},
  {"name": "DevSecOps Pipeline", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=devsecops-pipeline-skills", "desc": "5 skills for integrating security into CI/CD pipelines.", "cat": "DevOps"},
  {"name": "Clean Code Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=clean-code-skills", "desc": "8 skills for writing maintainable, clean code with AI assistance.", "cat": "Developer Tools"},
  {"name": "System Design Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=system-design-skills", "desc": "10 skills for system architecture and design with AI agents.", "cat": "Developer Tools"},
  {"name": "API Design Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=api-design-skills", "desc": "10 skills for designing robust APIs with AI assistance.", "cat": "Developer Tools"},
  {"name": "React Patterns Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=react-patterns-skills", "desc": "13 skills for React component patterns and best practices.", "cat": "Web Dev"},
  {"name": "TypeScript Patterns Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=typescript-patterns-skills", "desc": "8 skills for TypeScript type patterns and advanced typing.", "cat": "Web Dev"},
  {"name": "Next.js Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=nextjs-skills", "desc": "9 skills for Next.js framework development with AI.", "cat": "Web Dev"},
  {"name": "Python Patterns Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=python-patterns-skills", "desc": "12 skills for Python development patterns with AI.", "cat": "Backend"},
  {"name": "Go Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=go-skills", "desc": "8 skills for Go language development with AI assistance.", "cat": "Backend"},
  {"name": "Rust Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=rust-skills", "desc": "11 skills for Rust systems programming with AI.", "cat": "Backend"},
  {"name": "Database Engineering Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=database-engineering-skills", "desc": "21 skills for database design, optimization, and management.", "cat": "Database"},
  {"name": "Data Engineering Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=data-engineering-skills", "desc": "18 skills for building data pipelines and engineering workflows.", "cat": "Data"},
  {"name": "MLOps Infrastructure Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=mlops-infrastructure-skills", "desc": "14 skills for ML operations and infrastructure management.", "cat": "AI/ML"},
  {"name": "Deep Learning Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=deep-learning-skills", "desc": "16 skills for deep learning model development and training.", "cat": "AI/ML"},
  {"name": "AI/ML Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=ai-ml-skills", "desc": "10 skills for general AI and machine learning development.", "cat": "AI/ML"},
  {"name": "DevOps Cloud Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=devops-cloud-skills", "desc": "13 skills for cloud DevOps practices with AI agents.", "cat": "DevOps"},
  {"name": "Cybersecurity Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=cybersecurity-skills", "desc": "12 skills for cybersecurity practices and threat modeling.", "cat": "Security"},
  {"name": "Web Scraping Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=web-scraping-skills", "desc": "8 skills for web scraping and data extraction with AI.", "cat": "Tools"},
  {"name": "Browser Automation Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=browser-automation-skills", "desc": "9 skills for browser automation with Playwright and similar tools.", "cat": "Testing"},
  {"name": "API Integration Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=api-integration-skills", "desc": "19 skills for API integration and third-party service connections.", "cat": "Developer Tools"},
  {"name": "Git Workflow Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=git-workflow-skills", "desc": "9 skills for Git workflow management and best practices.", "cat": "DevOps"},
  {"name": "Containerization Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=containerization-skills", "desc": "9 skills for Docker and container orchestration.", "cat": "DevOps"},
  {"name": "Terraform Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=terraform-skills", "desc": "8 skills for infrastructure as code with Terraform.", "cat": "DevOps"},
  {"name": "AWS Services Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=aws-services-skills", "desc": "8 skills for AWS cloud services with AI assistance.", "cat": "Cloud"},
  {"name": "Web3 Development Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=web3-development-skills", "desc": "28 skills for Web3 and blockchain development.", "cat": "Crypto & Web3"},
  {"name": "Solana Ecosystem Skills", "url": "https://skilldb.dev/skills?category=Technology%20%26%20Engineering&pack=solana-ecosystem-skills", "desc": "12 skills for Solana blockchain development.", "cat": "Crypto & Web3"},
];

// Combine all skills
const allSkills = [...skillsRest, ...skillsAgentic, ...skillsSh, ...skilldbPacks];

console.log('Total skills to process:', allSkills.length);

// Add to database
let added = 0;
let skipped = 0;
const newSites = [];

for (const skill of allSkills) {
  if (!existing_urls.has(skill.url)) {
    const id = skill.name.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 64);
    const site = {
      id: id,
      title: skill.name,
      url: skill.url,
      category: "Agentic Skills",
      description: skill.desc,
      tags: ["agentic-skills", skill.cat.toLowerCase().replace(/[^a-z0-9]/g, '-')],
      price: "Free"
    };
    newSites.push(site);
    existing_urls.add(skill.url);
    added++;
  } else {
    skipped++;
  }
}

console.log('Added:', added);
console.log('Skipped (duplicates):', skipped);

// Merge
const allSites = existing_sites.concat(newSites);
console.log('Total after merge:', allSites.length);

// Write back to data.js
const header = `/*
 * UNGATED — static database
 * Complete free-for.dev catalog (1,400+ free-tier services) plus key
 * it-tools.tech utilities, curated from their open-source repositories.
 *   - \`id\` is the unique IndexedDB bookmark key
 *   - \`category\` = topic (drives filter pills); \`price\` = Free | Freemium | Paid (drives price pills)
 *   - favicons are auto-fetched via Google's favicon service
 */
var SITES = `;

const output = header + JSON.stringify(allSites, null, " ") + ";";
fs.writeFileSync("/home/zelvior/ungated/data.js", output);
console.log("Written data.js");