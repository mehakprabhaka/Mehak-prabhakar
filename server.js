import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = path.resolve(__dirname, 'planner.db');
const PUBLIC_DIR = path.resolve(__dirname, 'public');

// Initialize SQLite database with foreign keys enabled
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS presentations (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    topic TEXT NOT NULL,
    audience TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS slides (
    id TEXT PRIMARY KEY,
    presentation_id TEXT NOT NULL,
    sequence INTEGER NOT NULL,
    title TEXT NOT NULL,
    bullets TEXT NOT NULL,
    notes TEXT DEFAULT '',
    seconds INTEGER NOT NULL CHECK (seconds > 0),
    FOREIGN KEY (presentation_id) REFERENCES presentations(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_slides_presentation_seq
    ON slides (presentation_id, sequence);
`);

function createId(prefix) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

function safeParseBullets(raw) {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
  } catch {
    // Fallback if malformed JSON is ever encountered
  }
  return [];
}

function hydrateSlide(row) {
  return {
    id: row.id,
    presentation_id: row.presentation_id,
    sequence: row.sequence,
    title: row.title,
    bullets: safeParseBullets(row.bullets),
    notes: row.notes ?? '',
    seconds: row.seconds,
  };
}

function seedDatabaseIfEmpty() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM presentations').get();
  if (count > 0) {
    return;
  }

  const seedPresentations = [
    {
      id: 'pres_demo_finops',
      owner_id: 'user_demo_1',
      topic: 'Enterprise Cloud Cost Optimization & FinOps Roadmap',
      audience: 'VP Engineering, Finance & Platform Leads',
      duration_minutes: 15,
      created_at: '2026-12-01 09:30:00',
      slides: [
        {
          title: 'Executive Context & Spend Trajectory',
          bullets: [
            'Annualized cloud run-rate grew 38% YoY while active compute utilization averaged 27%',
            'Unallocated sandbox clusters and idle staging environments drive 41% of avoidable spend',
            'Target outcome: reclaim 22% of monthly infrastructure spend within two quarters without throttling velocity',
          ],
          notes:
            'Thank you all for joining today. Over the past four quarters, our cloud spend has outpaced customer growth by nearly fourteen percentage points. This gap is not caused by production demand; our telemetry shows average CPU utilization sitting below thirty percent across non-production environments. Today we will walk through a practical, engineering-led FinOps roadmap designed to cut twenty-two percent of monthly infrastructure waste in two quarters while protecting deployment speed for every product squad.',
          seconds: 90,
        },
        {
          title: 'Telemetry Audit: Where Budget Leaks Today',
          bullets: [
            'Over-provisioned Kubernetes node groups account for $64k/month in unused reservation headroom',
            'Cross-AZ data transfer from chatty microservices contributes 19% of total network egress fees',
            'Orphaned EBS snapshots and unattached load balancers persist 90+ days post-decommission',
            'Zero-tag resources block finance from attributing 31% of shared platform costs',
          ],
          notes:
            'When we audited last quarter’s billing exports alongside cluster metrics, four concrete leaks stood out immediately. First, oversized Kubernetes node groups leave sixty-four thousand dollars a month stranded in unused capacity. Second, chatty microservice calls across availability zones account for nearly one-fifth of our network egress charges. Third, automated cleanup scripts skip orphaned storage volumes and idle load balancers. Finally, missing resource tags prevent Finance from attributing thirty-one percent of shared platform spend back to owning teams.',
          seconds: 135,
        },
        {
          title: 'Phase 1: Automated Guardrails & Tagging Enforcement',
          bullets: [
            'Enforce mandatory owner, cost-center, and environment tags at Terraform plan stage',
            'Deploy scheduled off-hours hibernation for dev and QA clusters (6 PM to 7 AM weekdays)',
            'Enable automated lifecycle policies to expire unattached volumes after 14 days',
            'Publish weekly per-squad unit cost anomalies directly in engineering Slack channels',
          ],
          notes:
            'Phase one focuses on zero-friction automation over the next thirty days. Rather than asking engineers to audit spreadsheets, we will enforce owner and cost-center tags directly inside our Terraform CI gate so untagged infrastructure never reaches staging. Next, scheduled off-hours hibernation will scale down development and QA clusters overnight and on weekends, capturing immediate compute savings. We will also turn on fourteen-day storage expiration policies and stream concise weekly cost anomaly digests into squad channels.',
          seconds: 150,
        },
        {
          title: 'Phase 2: Compute Rightsizing & Commitment Strategy',
          bullets: [
            'Migrate stateless batch workloads to Spot instances with automatic on-demand fallback',
            'Adopt Karpenter bin-packing to replace static node pools with workload-aware scaling',
            'Consolidate 1-year Compute Savings Plans centrally to achieve 72% baseline coverage',
          ],
          notes:
            'Once visibility and hygiene are locked in, Phase two tackles unit economics across compute. Stateless batch pipelines and CI runners will shift to Spot capacity backed by automated on-demand fallback, cutting worker compute costs by up to sixty percent. For Kubernetes, replacing rigid static node groups with dynamic bin-packing ensures pods pack tightly onto right-sized instances. With predictable baseline usage established, Finance and Platform can commit centrally to one-year Savings Plans targeting seventy-two percent coverage.',
          seconds: 150,
        },
        {
          title: 'Architecture Spotlight: Egress & Storage Tiering',
          bullets: [
            'Introduce topology-aware service routing to keep high-volume RPC traffic inside local AZs',
            'Transition cold observability logs older than 14 days to S3 Glacier Instant Retrieval',
            'Deduplicate redundant metrics cardinality across Prometheus and APM ingestion pipelines',
          ],
          notes:
            'Beyond raw compute, two architectural adjustments yield compounding monthly savings. Enabling topology-aware routing inside our service mesh keeps high-throughput RPC traffic inside the same availability zone whenever healthy replicas exist, eliminating unnecessary cross-zone transfer fees. Simultaneously, tiering observability logs older than two weeks into archival object storage and pruning high-cardinality duplicate metrics reduces our monitoring bill by thirty-five percent without sacrificing incident debugging speed.',
          seconds: 135,
        },
        {
          title: 'Governance Model & Shared KPI Scorecards',
          bullets: [
            'Track cost per 1,000 API requests and cost per active tenant as primary engineering KPIs',
            'Establish monthly 30-minute FinOps reviews between Engineering Directors and FP&A',
            'Reinvest 25% of verified savings into developer productivity and reliability tooling',
          ],
          notes:
            'Sustainable cost discipline fails when it feels purely punitive. To keep incentives aligned, we are replacing raw cloud bill targets with unit economics—specifically cost per thousand API requests and cost per active tenant. Engineering Directors and FP&A partners will review trends together in a focused thirty-minute monthly sync. Crucially, twenty-five percent of verified savings stay inside Engineering to fund build acceleration and reliability automation.',
          seconds: 120,
        },
        {
          title: '90-Day Execution Milestones & Decision Ask',
          bullets: [
            'Weeks 1–3: Enable CI tagging gate, volume reaper, and overnight non-prod schedules',
            'Weeks 4–8: Roll out Karpenter autoscaling and topology-aware routing on tier-1 services',
            'Week 10: Sign off on centralized Savings Plan tranche ($180k annual commitment)',
            'Decision needed today: Approve 2 platform engineers for the 6-week implementation sprint',
          ],
          notes:
            'To summarize our path forward over the next ninety days: in weeks one through three, we ship automated tagging, storage cleanup, and non-production schedules. Weeks four through eight deliver dynamic Kubernetes scaling and local-zone routing across our highest-traffic services. By week ten, we will bring a calibrated Savings Plan tranche to Finance for final sign-off. Our only ask today is approval to dedicate two platform engineers for a six-week sprint starting Monday. Thank you, and let us open for questions.',
          seconds: 120,
        },
      ],
    },
    {
      id: 'pres_demo_onboarding',
      owner_id: 'user_demo_1',
      topic: 'Zero-Friction Customer Onboarding Redesign',
      audience: 'Product Leadership & Growth Squads',
      duration_minutes: 12,
      created_at: '2026-12-02 14:15:00',
      slides: [
        {
          title: 'The Activation Gap in Our Current Funnel',
          bullets: [
            'Sign-up to first-value completion currently sits at 34%, down 6 points since Q2',
            'Median time-to-first-dashboard takes 18 minutes across 7 mandatory configuration screens',
            '48% of self-serve evaluators drop off during empty-workspace integration setup',
          ],
          notes:
            'Welcome everyone. Today we are looking at why strong top-of-funnel sign-ups are stalling before activation. Over the last two quarters, our sign-up to first-value conversion slipped to thirty-four percent. Session replays show the median new user spends eighteen minutes navigating seven mandatory setup forms before ever seeing live product value. Nearly half of evaluators abandon the flow at the blank integration screen. Our redesign eliminates that upfront wall.',
          seconds: 75,
        },
        {
          title: 'Qualitative Insights from 24 Churned Trials',
          bullets: [
            'Evaluators want to inspect realistic output before requesting engineering API keys',
            'Role ambiguity forces solo champions to guess enterprise security settings prematurely',
            'Lack of immediate visual momentum makes complex workflows feel intimidating on day one',
          ],
          notes:
            'We interviewed twenty-four evaluators who abandoned trials in the first forty-eight hours, and three consistent themes emerged. First, buyers want to experience realistic output immediately before asking an engineer for production API keys. Second, our current flow asks solo champions to configure enterprise permissions and security rules before they even know if the product fits their team. Third, landing on an empty dashboard creates cognitive fatigue instead of momentum.',
          seconds: 105,
        },
        {
          title: 'Design Principle: Value Before Configuration',
          bullets: [
            'Replace 7-step setup wizard with instant interactive sandbox preloaded with domain data',
            'Defer billing, SSO, and teammate invites until the user saves their first custom workflow',
            'Provide one-click "Switch to Live Data" banner anchored inside the workspace header',
          ],
          notes:
            'Our core design principle for the new experience is simple: deliver value before configuration. Instead of gating the workspace behind a seven-step wizard, every new account lands immediately inside a live, interactive sandbox tailored to the use case they selected during sign-up. Billing details, SSO policies, and team invitations move out of the critical path until the user saves their first real artifact, while a persistent action lets them connect live data whenever ready.',
          seconds: 120,
        },
        {
          title: 'Streamlined 3-Minute First-Run Journey',
          bullets: [
            'Step 1 (0:30): Pick role and primary goal via two visual cards—no blank text fields',
            'Step 2 (1:30): Customize a pre-built template with guided inline sample toggles',
            'Step 3 (3:00): Share live preview link or connect one OAuth integration in two clicks',
          ],
          notes:
            'Here is how the three-minute journey unfolds. Within thirty seconds, the user selects their role and primary goal from crisp visual presets rather than filling out profile forms. By ninety seconds, they are already editing a working template with real data toggles and immediate preview feedback. At the three-minute mark, they can share an interactive preview with stakeholders or connect their primary OAuth source in two clicks.',
          seconds: 120,
        },
        {
          title: 'Contextual Guidance Without Modal Fatigue',
          bullets: [
            'Eliminate blocking product tours and multi-pop-up coachmarks on initial page load',
            'Embed a compact 3-item progress checklist inside the workspace side rail',
            'Trigger adaptive inline tips only when a user hovers or stalls for 20+ seconds',
          ],
          notes:
            'To keep the interface calm and fast, we are retiring all blocking tooltip tours that hijack the screen on first visit. Instead, a compact three-step checklist lives quietly in the side rail so users always see what comes next without losing focus. Contextual hints appear inline only if someone pauses on a complex control for twenty seconds, respecting experienced users while supporting newcomers.',
          seconds: 105,
        },
        {
          title: 'Experimentation Plan & Guardrail Metrics',
          bullets: [
            'Run 50/50 A/B rollout across self-serve web sign-ups for 21 days (n ≈ 4,200 accounts)',
            'Primary success metric: Day-1 activation rate lift from 34% to ≥ 48%',
            'Guardrails: 14-day team retention, support ticket volume, and live connector attach rate',
          ],
          notes:
            'We will validate this redesign through a controlled fifty-fifty split test across new self-serve sign-ups over twenty-one days, giving us roughly four thousand two hundred accounts for statistical confidence. Our primary target is lifting day-one activation from thirty-four percent to at least forty-eight percent. At the same time, we will monitor fourteen-day retention and live connector attachment so we confirm sandbox engagement converts into durable product adoption.',
          seconds: 105,
        },
        {
          title: 'Delivery Schedule & Cross-Squad Ownership',
          bullets: [
            'Growth Squad: Adaptive 2-question sign-up intent capture and telemetry events',
            'Core App Squad: Seeded sandbox state provisioning and one-click live workspace upgrade',
            'Design Systems: Unified checklist rail and empty-state templates ready by Friday',
            'Target A/B launch: Three weeks from today pending telemetry QA sign-off',
          ],
          notes:
            'To hit our launch window three weeks from today, responsibilities are cleanly divided. Growth owns the lightweight intent capture and funnel instrumentation. Core App builds the seeded sandbox provisioning and seamless upgrade path to live production workspaces. Design Systems wraps up the checklist rail and empty-state patterns by Friday. Let us align on any scope risks before locking the sprint plan.',
          seconds: 90,
        },
      ],
    },
  ];

  const insertPresentation = db.prepare(`
    INSERT INTO presentations (id, owner_id, topic, audience, duration_minutes, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertSlide = db.prepare(`
    INSERT INTO slides (id, presentation_id, sequence, title, bullets, notes, seconds)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const seedTx = db.transaction(() => {
    for (const pres of seedPresentations) {
      insertPresentation.run(
        pres.id,
        pres.owner_id,
        pres.topic,
        pres.audience,
        pres.duration_minutes,
        pres.created_at
      );

      pres.slides.forEach((slide, index) => {
        insertSlide.run(
          createId('sld'),
          pres.id,
          index + 1,
          slide.title,
          JSON.stringify(slide.bullets),
          slide.notes,
          slide.seconds
        );
      });
    }
  });

  seedTx();
}

function distributeSeconds(totalSeconds, weights) {
  const sumWeights = weights.reduce((acc, w) => acc + w, 0);
  const raw = weights.map((w) => Math.max(15, Math.floor((totalSeconds * w) / sumWeights)));
  let currentTotal = raw.reduce((acc, s) => acc + s, 0);

  // Adjust from middle/core slides first so total matches totalSeconds exactly
  let idx = 0;
  while (currentTotal < totalSeconds) {
    raw[idx % raw.length] += 1;
    currentTotal += 1;
    idx += 1;
  }
  while (currentTotal > totalSeconds) {
    const targetIdx = idx % raw.length;
    if (raw[targetIdx] > 10) {
      raw[targetIdx] -= 1;
      currentTotal -= 1;
    }
    idx += 1;
    if (idx > totalSeconds * 2) break;
  }
  return raw;
}

function generateStructuredSlides(topic, audience, durationMinutes) {
  const totalSeconds = durationMinutes * 60;
  let slideCount = 7;
  if (durationMinutes <= 5) {
    slideCount = 5;
  } else if (durationMinutes <= 12) {
    slideCount = 6;
  } else if (durationMinutes <= 25) {
    slideCount = 7;
  } else {
    slideCount = 8;
  }

  const templates = [
    {
      weight: 1.0,
      title: `Opening Context: Why ${topic} Matters Now`,
      bullets: [
        `Frame the core challenge and urgency around ${topic}`,
        `Align with what matters most to ${audience}`,
        `Preview the key decisions and outcomes for this ${durationMinutes}-minute session`,
      ],
      notes: `Welcome everyone. Over the next ${durationMinutes} minutes, we will examine ${topic} from the perspective of ${audience}. Our goal is to move from shared context to clear, actionable decisions by the end of this walkthrough.`,
    },
    {
      weight: 1.25,
      title: 'Current Baseline & Key Pain Points',
      bullets: [
        `Document current performance baseline and measurable friction points in ${topic}`,
        `Highlight bottlenecks that directly impact ${audience}`,
        'Quantify the cost of maintaining the status quo over the next two quarters',
      ],
      notes: `Before proposing changes, let us ground ourselves in the current baseline. Today’s workflows around ${topic} create avoidable friction and measurable drag for ${audience}. Addressing these bottlenecks now prevents compounding operational risk later.`,
    },
    {
      weight: 1.35,
      title: 'Strategic Approach & Core Pillars',
      bullets: [
        `Introduce the three-pillar framework guiding ${topic}`,
        'Balance short-term wins with durable long-term architecture',
        'Define clear non-goals so teams stay focused on high-leverage work',
      ],
      notes: `Our strategy rests on three focused pillars designed to deliver immediate momentum without creating technical or operational debt. Just as importantly, we have explicitly scoped out low-impact initiatives so execution stays sharp.`,
    },
    {
      weight: 1.4,
      title: 'Execution Blueprint & Workflow Mechanics',
      bullets: [
        `Walk through the step-by-step operating model for ${topic}`,
        'Clarify ownership handoffs, tooling standards, and quality gates',
        `Show how daily workflows improve for ${audience}`,
      ],
      notes: `Here is how the operating blueprint translates strategy into repeatable weekly execution. Each phase pairs concrete deliverables with clear ownership boundaries so teams can ship independently without coordination bottlenecks.`,
    },
    {
      weight: 1.2,
      title: 'Risk Mitigation & Trade-Off Analysis',
      bullets: [
        'Identify top operational, adoption, and timeline risks upfront',
        'Pair each risk with an automated guardrail or fallback trigger',
        'Review resource trade-offs and capacity assumptions transparently',
      ],
      notes: `Every meaningful initiative carries trade-offs. Rather than discovering risks mid-flight, we have mapped the primary failure modes upfront and built measurable fallback triggers to keep delivery predictable.`,
    },
    {
      weight: 1.2,
      title: 'Success Metrics & Accountability Cadence',
      bullets: [
        'Anchor evaluation on 2–3 leading indicators and 1 primary outcome metric',
        `Establish a lightweight review cadence tailored for ${audience}`,
        'Define clear thresholds that trigger course correction',
      ],
      notes: `We will measure progress using a focused set of leading and lagging indicators reviewed on a consistent cadence. Clear thresholds ensure we spot drift early and celebrate verified milestones.`,
    },
    {
      weight: 1.15,
      title: 'Phased Rollout Timeline & Milestones',
      bullets: [
        'Phase 1 (Weeks 1–3): Foundation setup, instrumentation, and pilot validation',
        'Phase 2 (Weeks 4–8): Broad rollout across priority workflows and teams',
        'Phase 3 (Weeks 9–12): Optimization, retrospectives, and scale handoff',
      ],
      notes: `Our rollout is structured across three crisp horizons: an initial pilot to validate assumptions quickly, followed by scaled adoption and continuous tuning based on live feedback.`,
    },
    {
      weight: 1.0,
      title: 'Summary, Next Steps & Decision Ask',
      bullets: [
        `Recap core value unlocked through ${topic}`,
        'Confirm immediate owners and Monday kick-off actions',
        `Open floor for questions and alignment from ${audience}`,
      ],
      notes: `To bring everything together: we have a clear baseline, a pragmatic blueprint, and measurable guardrails. Our immediate ask is alignment on owners and kick-off priorities so we can begin execution right away. Thank you, and I welcome your questions.`,
    },
  ];

  // Pick appropriate subset preserving opening and closing slides
  let selected;
  if (slideCount === 5) {
    selected = [templates[0], templates[1], templates[2], templates[3], templates[7]];
  } else if (slideCount === 6) {
    selected = [templates[0], templates[1], templates[2], templates[3], templates[5], templates[7]];
  } else if (slideCount === 7) {
    selected = [
      templates[0],
      templates[1],
      templates[2],
      templates[3],
      templates[4],
      templates[5],
      templates[7],
    ];
  } else {
    selected = templates;
  }

  const allocatedSeconds = distributeSeconds(
    totalSeconds,
    selected.map((s) => s.weight)
  );

  return selected.map((tpl, idx) => ({
    title: tpl.title,
    bullets: tpl.bullets,
    notes: tpl.notes,
    seconds: allocatedSeconds[idx],
  }));
}

function getCallerUserId(req) {
  const headerUser = req.header('x-user-id');
  if (typeof headerUser === 'string' && headerUser.trim().length > 0) {
    return headerUser.trim();
  }
  if (req.body && typeof req.body.owner_id === 'string' && req.body.owner_id.trim().length > 0) {
    return req.body.owner_id.trim();
  }
  return '';
}

function getPresentationWithSlides(presentationId) {
  const presentation = db
    .prepare(
      `SELECT id, owner_id, topic, audience, duration_minutes, created_at
       FROM presentations
       WHERE id = ?`
    )
    .get(presentationId);

  if (!presentation) {
    return null;
  }

  const slideRows = db
    .prepare(
      `SELECT id, presentation_id, sequence, title, bullets, notes, seconds
       FROM slides
       WHERE presentation_id = ?
       ORDER BY sequence ASC`
    )
    .all(presentationId);

  return {
    ...presentation,
    slides: slideRows.map(hydrateSlide),
  };
}

seedDatabaseIfEmpty();

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(PUBLIC_DIR));

// 1. Health endpoint
app.get('/api/health', (_req, res) => {
  db.prepare('SELECT 1').get();
  res.json({ status: 'ok', database: 'sqlite' });
});

// 2. List presentations ordered newest first
app.get('/api/presentations', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT
         p.id,
         p.owner_id,
         p.topic,
         p.audience,
         p.duration_minutes,
         p.created_at,
         COUNT(s.id) AS slide_count,
         COALESCE(SUM(s.seconds), 0) AS total_seconds
       FROM presentations p
       LEFT JOIN slides s ON s.presentation_id = p.id
       GROUP BY p.id
       ORDER BY datetime(p.created_at) DESC, p.rowid DESC`
    )
    .all();

  res.json(rows);
});

// 3. Get single presentation with ordered slides
app.get('/api/presentations/:id', (req, res) => {
  const presentation = getPresentationWithSlides(req.params.id);
  if (!presentation) {
    return res.status(404).json({ error: 'Presentation not found.' });
  }
  return res.json(presentation);
});

// 4. Create new presentation with auto-generated structured slides
app.post('/api/presentations', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
  const audience = typeof body.audience === 'string' ? body.audience.trim() : '';
  const rawDuration = body.duration_minutes;
  const durationMinutes = Number(rawDuration);

  const callerId = getCallerUserId(req) || 'user_demo_1';

  if (!topic) {
    return res.status(400).json({ error: 'Topic is required and cannot be empty.' });
  }
  if (!audience) {
    return res.status(400).json({ error: 'Audience is required and cannot be empty.' });
  }
  if (
    rawDuration === undefined ||
    rawDuration === null ||
    rawDuration === '' ||
    !Number.isFinite(durationMinutes) ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return res
      .status(400)
      .json({ error: 'duration_minutes must be a positive integer greater than 0.' });
  }

  const presentationId = createId('pres');
  const generatedSlides = generateStructuredSlides(topic, audience, durationMinutes);

  const insertPresentation = db.prepare(`
    INSERT INTO presentations (id, owner_id, topic, audience, duration_minutes)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertSlide = db.prepare(`
    INSERT INTO slides (id, presentation_id, sequence, title, bullets, notes, seconds)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const createTx = db.transaction(() => {
    insertPresentation.run(presentationId, callerId, topic, audience, durationMinutes);
    generatedSlides.forEach((slide, idx) => {
      insertSlide.run(
        createId('sld'),
        presentationId,
        idx + 1,
        slide.title,
        JSON.stringify(slide.bullets),
        slide.notes,
        slide.seconds
      );
    });
  });

  createTx();

  const created = getPresentationWithSlides(presentationId);
  return res.status(201).json(created);
});

// 5. Replace/update slides in a transaction with owner permission check
app.put('/api/presentations/:id/slides', (req, res) => {
  const presentationId = req.params.id;
  const existing = db
    .prepare('SELECT id, owner_id, topic, audience, duration_minutes FROM presentations WHERE id = ?')
    .get(presentationId);

  if (!existing) {
    return res.status(404).json({ error: 'Presentation not found.' });
  }

  const callerId = getCallerUserId(req);
  if (!callerId || callerId !== existing.owner_id) {
    return res.status(403).json({
      error: `Permission denied: presentation belongs to "${existing.owner_id}", but caller is "${callerId || 'anonymous'}".`,
    });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (!Array.isArray(body.slides) || body.slides.length === 0) {
    return res.status(400).json({ error: 'slides must be a non-empty array.' });
  }

  const normalizedSlides = [];
  for (let i = 0; i < body.slides.length; i += 1) {
    const rawSlide = body.slides[i];
    if (!rawSlide || typeof rawSlide !== 'object') {
      return res.status(400).json({ error: `Slide ${i + 1} must be an object.` });
    }
    const title = typeof rawSlide.title === 'string' ? rawSlide.title.trim() : '';
    if (!title) {
      return res.status(400).json({ error: `Slide ${i + 1} title cannot be empty.` });
    }

    const rawSeconds = rawSlide.seconds;
    const seconds = Number(rawSeconds);
    if (!Number.isFinite(seconds) || !Number.isInteger(seconds) || seconds <= 0) {
      return res.status(400).json({
        error: `Slide ${i + 1} seconds must be a positive integer greater than 0.`,
      });
    }

    const bullets = Array.isArray(rawSlide.bullets)
      ? rawSlide.bullets.map((b) => String(b).trim()).filter(Boolean)
      : [];
    const notes = typeof rawSlide.notes === 'string' ? rawSlide.notes : '';
    const slideId =
      typeof rawSlide.id === 'string' && rawSlide.id.trim().length > 0
        ? rawSlide.id.trim()
        : createId('sld');

    normalizedSlides.push({
      id: slideId,
      title,
      bullets,
      notes,
      seconds,
    });
  }

  const deleteSlides = db.prepare('DELETE FROM slides WHERE presentation_id = ?');
  const insertSlide = db.prepare(`
    INSERT INTO slides (id, presentation_id, sequence, title, bullets, notes, seconds)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const replaceTx = db.transaction(() => {
    deleteSlides.run(presentationId);
    normalizedSlides.forEach((slide, idx) => {
      insertSlide.run(
        slide.id,
        presentationId,
        idx + 1,
        slide.title,
        JSON.stringify(slide.bullets),
        slide.notes,
        slide.seconds
      );
    });
  });

  replaceTx();

  const updated = getPresentationWithSlides(presentationId);
  return res.json(updated);
});

// 6. Delete presentation with owner permission check (cascades to slides)
app.delete('/api/presentations/:id', (req, res) => {
  const presentationId = req.params.id;
  const existing = db
    .prepare('SELECT id, owner_id FROM presentations WHERE id = ?')
    .get(presentationId);

  if (!existing) {
    return res.status(404).json({ error: 'Presentation not found.' });
  }

  const callerId = getCallerUserId(req);
  if (!callerId || callerId !== existing.owner_id) {
    return res.status(403).json({
      error: `Permission denied: presentation belongs to "${existing.owner_id}", but caller is "${callerId || 'anonymous'}".`,
    });
  }

  db.prepare('DELETE FROM presentations WHERE id = ?').run(presentationId);
  return res.json({ deleted: true, id: presentationId });
});

// Return JSON 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global error handler
app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  return res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Smart Presentation Planner server running on http://localhost:${PORT}`);
});
