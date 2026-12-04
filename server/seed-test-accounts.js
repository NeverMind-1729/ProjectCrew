#!/usr/bin/env node
/**
 * ProjectCrew Bulk Test Account Generator
 *
 * Creates realistic, fully configured test accounts (Supabase Auth + profiles +
 * skills with 1-5★ self-assessed ratings + Looking for required/optional/prohibited roles).
 *
 * Examples:
 *   npm run seed:test -- --dry-run --count=30
 *   npm run seed:test -- --count=40
 *   npm run seed:test -- --count=50 --prefix=qa --seed=99
 *   npm run seed:cleanup -- --prefix=crewtest
 *   node server/seed-test-accounts.js --help
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { ROLES, ROLE_CATEGORIES } from '../client/src/roles.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Load .env from repo root and server/ if present (without overriding existing env vars)
for (const envPath of [path.join(ROOT_DIR, '.env'), path.join(__dirname, '.env')]) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

const VALID_ROLES = new Set(ROLES);

// Realistic squad archetypes so generated users form natural mutual matches
// as well as rich optional-role boosts and prohibited-role filtering scenarios.
const ARCHETYPES = [
  {
    name: 'Indie Game Studio',
    bios: [
      'Building compact, polished indie games with clear weekly milestones.',
      'Love cozy mechanics, tight game feel, and rapid playable prototypes.',
      'Weekend jam regular looking to ship a complete vertical slice.'
    ],
    coreRoles: [
      'Programmer', 'Game Programmer', 'Gameplay Programmer', '2D Artist',
      '3D Model Artist', '3D Artist', 'Animator', 'Pixel Artist',
      'Sound Designer', 'Music Composer', 'Game Designer', 'Level Designer',
      'Story Writer', 'UI/UX Designer', 'VFX Artist', 'Playtester', 'QA Engineer'
    ],
    optionalPool: [
      'Shader Artist', 'Technical Artist', 'Narrative Designer', 'Foley Artist',
      'Voice Actor', 'Trailer Editor', 'Lighting Artist', 'Accessibility Specialist',
      'Community Manager', 'Localization Specialist', 'Puzzle Designer', 'Rigger'
    ],
    prohibitedPool: [
      'Web3 Developer', 'Human Resources', 'Sales Lead', 'Financial Analyst',
      'Producer', 'Executive Producer', 'Recruiter', 'PR Specialist', 'Legal Advisor'
    ]
  },
  {
    name: 'Web SaaS Squad',
    bios: [
      'Shipping lightweight web tools with clean architecture and fast UX.',
      'Full-cycle product builder excited about developer and creator utilities.',
      'Focused on accessible interfaces, reliable APIs, and quick user feedback.'
    ],
    coreRoles: [
      'Frontend Developer', 'Backend Developer', 'Full-Stack Developer',
      'UI/UX Designer', 'Product Designer', 'Product Manager', 'DevOps Engineer',
      'QA Engineer', 'Database Administrator', 'API Architect', 'Cloud Engineer'
    ],
    optionalPool: [
      'Security Engineer', 'Automation Tester', 'UX Researcher', 'Design Systems Lead',
      'Copywriter', 'Technical Writer', 'Growth Marketer', 'Site Reliability Engineer',
      'Documentation Lead', 'Accessibility Specialist', 'Marketing Strategist'
    ],
    prohibitedPool: [
      'Voxel Artist', 'Comic Artist', 'Foley Artist', 'Combat Designer',
      'Web3 Developer', 'Voice Actor', 'Streamer / Host', 'Matte Painter'
    ]
  },
  {
    name: 'Mobile App Crew',
    bios: [
      'Crafting snappy mobile apps for everyday habits and small communities.',
      'Care deeply about offline-first UX, smooth motion, and low battery draw.',
      'Looking for dependable teammates to launch an MVP on iOS and Android.'
    ],
    coreRoles: [
      'Mobile Developer', 'iOS Developer', 'Android Developer', 'Cross-Platform Developer',
      'Backend Developer', 'UI Designer', 'UX Researcher', 'Product Manager',
      'Interaction Designer', 'Automation Tester'
    ],
    optionalPool: [
      'Motion Designer', 'Brand Designer', 'Graphic Designer', 'Prototyper',
      'Security Engineer', 'Marketing Strategist', 'Social Media Manager',
      'Customer Support', 'Localization Specialist', 'Copywriter'
    ],
    prohibitedPool: [
      'Engine Programmer', 'Web3 Developer', 'Lore Writer', 'Board Game Designer',
      'Human Resources', 'Cinematographer', 'Robotics Engineer'
    ]
  },
  {
    name: 'Animation & Short Film',
    bios: [
      'Collaborating on expressive 2-to-5 minute animated shorts and reels.',
      'Character-driven storyteller focused on pacing, staging, and color mood.',
      'Looking for an organized small crew for a festival-ready short piece.'
    ],
    coreRoles: [
      '3D Animator', '2D Animator', 'Animator', 'Storyboard Artist',
      'Concept Artist', 'Character Artist', 'Environment Artist', 'Lighting Artist',
      'Rigger', 'Sound Designer', 'Music Composer', 'Video Editor', 'Screenwriter'
    ],
    optionalPool: [
      'Colorist', 'Voice Actor', 'Voice Director', 'Foley Artist',
      'Texture Artist', 'Prop Artist', 'Matte Painter', 'Technical Animator',
      'Film Director', 'Cinematographer', 'Mixing Engineer', 'Mastering Engineer'
    ],
    prohibitedPool: [
      'Sales Lead', 'Database Administrator', 'Web3 Developer', 'DevOps Engineer',
      'Recruiter', 'Financial Analyst', 'Growth Marketer'
    ]
  },
  {
    name: 'AI & Data Product',
    bios: [
      'Turning messy datasets and models into understandable interactive tools.',
      'Interested in evaluation harnesses, clean pipelines, and useful interfaces.',
      'Seeking collaborative builders for an applied machine learning prototype.'
    ],
    coreRoles: [
      'AI/ML Engineer', 'Data Scientist', 'Data Engineer', 'Backend Developer',
      'Frontend Developer', 'Cloud Engineer', 'Technical Architect',
      'Product Manager', 'API Architect', 'Full-Stack Developer'
    ],
    optionalPool: [
      'Security Engineer', 'Technical Writer', 'UX Researcher', 'UI/UX Designer',
      'DevOps Engineer', 'Information Architect', 'Legal Advisor', 'Grant Writer',
      'Documentation Lead', 'QA Engineer'
    ],
    prohibitedPool: [
      'Pixel Artist', 'Web3 Developer', 'Voice Actor', 'Streamer / Host',
      'Combat Designer', 'Comic Artist', 'Event Organizer'
    ]
  },
  {
    name: 'Audio Drama & Narrative',
    bios: [
      'Producing serialized fiction podcasts and interactive narrative episodes.',
      'Obsessed with crisp dialogue, layered ambience, and memorable worldbuilding.',
      'Ready to pair up with writers, voice talent, and audio finishers.'
    ],
    coreRoles: [
      'Story Writer', 'Screenwriter', 'Dialogue Writer', 'Worldbuilder',
      'Lore Writer', 'Voice Actor', 'Voice Director', 'Audio Engineer',
      'Sound Designer', 'Music Composer', 'Podcast Producer', 'Editor / Proofreader'
    ],
    optionalPool: [
      'Foley Artist', 'Mixing Engineer', 'Mastering Engineer', 'Audio Director',
      'Illustrator', 'Graphic Designer', 'Community Manager', 'Social Media Manager',
      'Content Creator', 'Content Strategist', 'Translator', 'Streamer / Host'
    ],
    prohibitedPool: [
      'Embedded Engineer', 'Robotics Engineer', 'Web3 Developer', 'Financial Analyst',
      'Sales Lead', 'Database Administrator', 'Human Resources'
    ]
  },
  {
    name: 'Interactive AR/VR & Systems',
    bios: [
      'Experimenting with spatial interfaces, shaders, and real-time 3D worlds.',
      'Building tactile VR demos and hardware-adjacent creative installations.',
      'Happy to team up on ambitious technical showcases with clear scope.'
    ],
    coreRoles: [
      'AR/VR Developer', 'Graphics Programmer', 'Engine Programmer', 'Network Programmer',
      'Tools Programmer', 'UI Programmer', 'Shader Artist', 'Technical Artist',
      '3D Artist', '3D Model Artist', 'Systems Engineer', 'Embedded Engineer', 'Robotics Engineer'
    ],
    optionalPool: [
      'Texture Artist', 'Prop Artist', 'Audio Programmer', 'Interaction Designer',
      'Prototyper', 'Accessibility Specialist', 'Technical Director', 'Multiplayer Designer',
      'Systems Designer', 'Economy Designer', 'Combat Designer', 'Quest Designer'
    ],
    prohibitedPool: [
      'Human Resources', 'Recruiter', 'PR Specialist', 'Sales Lead',
      'Customer Support', 'Web3 Developer', 'Executive Producer'
    ]
  },
  {
    name: 'Tabletop, Art & Launch',
    bios: [
      'Designing replayable tabletop games, art zines, and illustrated worlds.',
      'Mixing strong visual identity with hands-on playtesting and launch planning.',
      'Looking for reliable illustrators, designers, and organizers to ship print runs.'
    ],
    coreRoles: [
      'Board Game Designer', 'Puzzle Designer', 'Game Designer', 'Illustrator',
      'Graphic Designer', 'Brand Designer', 'Comic Artist', 'Vector Artist',
      'Project Manager', 'Producer', 'Associate Producer', 'Creative Director', 'Art Director'
    ],
    optionalPool: [
      'Scrum Master', 'Operations Manager', 'Business Developer', 'Event Organizer',
      'Grant Writer', 'PR Specialist', 'Marketing Strategist', 'Copywriter',
      'Localization Specialist', 'Translator', 'Community Manager', 'Matte Painter'
    ],
    prohibitedPool: [
      'Web3 Developer', 'Site Reliability Engineer', 'Embedded Engineer',
      'Engine Programmer', 'Network Programmer', 'Robotics Engineer'
    ]
  }
];

const FIRST_NAMES = [
  'Alex', 'Maya', 'Liam', 'Zoe', 'Noah', 'Priya', 'Kai', 'Elena', 'Sam', 'Nora',
  'Devon', 'Tessa', 'Omar', 'Iris', 'Jude', 'Hana', 'Ravi', 'Cleo', 'Mateo', 'Sora',
  'Milo', 'Freya', 'Tariq', 'Lina', 'Owen', 'Yuki', 'Caleb', 'Amina', 'Ezra', 'Nina',
  'Rowan', 'Ananya', 'Luca', 'Vera', 'Quinn', 'Daria', 'Theo', 'Mei', 'Arjun', 'Kira',
  'Hugo', 'Sasha', 'Idris', 'Ruby', 'Finn', 'Leila', 'Bram', 'Nadia', 'Kian', 'Alma'
];

const LAST_TAGS = [
  'Dev', 'Art', 'Lab', 'Hub', 'Kit', 'Box', 'Fox', 'Jay', 'Ray', 'Ash',
  'Bay', 'Oak', 'Sky', 'Ink', 'Arc', 'Hex', 'Bit', 'Pix', 'Vox', 'Mod'
];

// Deterministic mulberry32 PRNG
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pickOne(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function pickUnique(rng, pool, count, excludedSet) {
  const candidates = pool.filter(item => !excludedSet.has(item.toLowerCase()));
  const copy = [...candidates];
  const out = [];
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length);
    const chosen = copy.splice(idx, 1)[0];
    excludedSet.add(chosen.toLowerCase());
    out.push(chosen);
  }
  return out;
}

function clampStars(value, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : fallback;
}

function averageSkillRating(skills) {
  if (!Array.isArray(skills) || !skills.length) return 0;
  const total = skills.reduce((sum, s) => sum + clampStars(s.selfRating, 3), 0);
  return Number((total / skills.length).toFixed(2));
}

// Same mutual-exclusion normalization enforced by server/src.js (prohibited > required > optional)
function normalizeLookingFor(requirements = [], optionalRequirements = [], prohibitedRoles = []) {
  const prohibitedMap = new Map();
  for (const raw of prohibitedRoles) {
    const role = String(raw || '').trim();
    if (role) prohibitedMap.set(role.toLowerCase(), role);
  }
  const requiredMap = new Map();
  for (const item of requirements) {
    const key = item.role.toLowerCase();
    if (!prohibitedMap.has(key)) {
      requiredMap.set(key, { role: item.role, minRating: clampStars(item.minRating, 1) });
    }
  }
  const optionalMap = new Map();
  for (const item of optionalRequirements) {
    const key = item.role.toLowerCase();
    if (!prohibitedMap.has(key) && !requiredMap.has(key)) {
      optionalMap.set(key, { role: item.role, minRating: clampStars(item.minRating, 1) });
    }
  }
  return {
    requirements: [...requiredMap.values()],
    optionalRequirements: [...optionalMap.values()],
    prohibitedRoles: [...prohibitedMap.values()]
  };
}

function hasProhibitedRole(prohibitedRoles, skills) {
  if (!prohibitedRoles?.length || !skills?.length) return false;
  const blocked = new Set(prohibitedRoles.map(r => r.toLowerCase()));
  return skills.some(s => blocked.has(s.role.toLowerCase()));
}

function roleFits(need, skills) {
  const found = skills.find(s => s.role.toLowerCase() === need.role.toLowerCase());
  return Boolean(found && found.selfRating >= need.minRating);
}

function isMutualSuggestion(a, b) {
  if (a.username === b.username) return false;
  if (hasProhibitedRole(a.prohibitedRoles, b.skills)) return false;
  if (hasProhibitedRole(b.prohibitedRoles, a.skills)) return false;
  if (!a.requirements.length || !b.requirements.length) return false;
  return (
    a.requirements.every(r => roleFits(r, b.skills)) &&
    b.requirements.every(r => roleFits(r, a.skills))
  );
}

function makeUsername(prefix, index, firstName, lastTag, usedUsernames) {
  const pad = String(index + 1).padStart(3, '0');
  const shortPrefix = prefix.slice(0, 6);
  const candidates = [
    `${shortPrefix}_${firstName}${pad}`,
    `${shortPrefix}_${firstName}${lastTag}${index + 1}`,
    `${shortPrefix}_u${pad}_${randHex(2)}`
  ];
  for (const raw of candidates) {
    const clean = raw.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 24);
    if (clean.length >= 3 && !usedUsernames.has(clean.toLowerCase())) {
      usedUsernames.add(clean.toLowerCase());
      return clean;
    }
  }
  const fallback = `t${pad}_${crypto.randomBytes(3).toString('hex')}`.slice(0, 24);
  usedUsernames.add(fallback.toLowerCase());
  return fallback;
}

function randHex(bytes) {
  return crypto.randomBytes(bytes).toString('hex');
}

function buildGuaranteedFixtures(prefix, domain, usedUsernames) {
  const fixtures = [
    {
      note: 'Mutual match pair A (high optional overlap with pair B)',
      first: 'MatchA',
      about: 'Gameplay & UI programmer looking for a 2D artist for a cozy 6-week indie build.',
      completedProjects: 5,
      rating: 4.8,
      skills: [
        { role: 'Programmer', selfRating: 5 },
        { role: 'Game Designer', selfRating: 4 },
        { role: 'Sound Designer', selfRating: 3 }
      ],
      requirements: [{ role: '2D Artist', minRating: 3 }],
      optionalRequirements: [
        { role: 'Animator', minRating: 3 },
        { role: 'Story Writer', minRating: 2 }
      ],
      prohibitedRoles: ['Producer', 'Web3 Developer']
    },
    {
      note: 'Mutual match pair B (high optional overlap with pair A)',
      first: 'MatchB',
      about: '2D artist and animator building warm storybook environments and character loops.',
      completedProjects: 6,
      rating: 4.9,
      skills: [
        { role: '2D Artist', selfRating: 5 },
        { role: 'Animator', selfRating: 4 },
        { role: 'Story Writer', selfRating: 3 }
      ],
      requirements: [{ role: 'Programmer', minRating: 4 }],
      optionalRequirements: [
        { role: 'Game Designer', minRating: 3 },
        { role: 'Sound Designer', minRating: 2 }
      ],
      prohibitedRoles: ['Human Resources']
    },
    {
      note: 'Lower-optional match C (matches MatchA with 0 optional overlap for ranking check)',
      first: 'RankC',
      about: '2D illustrator focused strictly on clean backgrounds and portrait sprites.',
      completedProjects: 4,
      rating: 4.9,
      skills: [{ role: '2D Artist', selfRating: 4 }],
      requirements: [{ role: 'Programmer', minRating: 3 }],
      optionalRequirements: [{ role: 'Music Composer', minRating: 4 }],
      prohibitedRoles: ['Sales Lead']
    },
    {
      note: 'Prohibited 1★ boundary test (holds Producer at 1★ — must be hidden from MatchA)',
      first: 'Block1',
      about: '2D artist & animator who also dabbled in Producer tasks (1★) — prohibited test fixture.',
      completedProjects: 7,
      rating: 5.0,
      skills: [
        { role: '2D Artist', selfRating: 5 },
        { role: 'Animator', selfRating: 5 },
        { role: 'Producer', selfRating: 1 }
      ],
      requirements: [{ role: 'Programmer', minRating: 3 }],
      optionalRequirements: [{ role: 'Game Designer', minRating: 2 }],
      prohibitedRoles: ['Recruiter']
    },
    {
      note: 'Prohibited 5★ boundary test (holds Human Resources at 5★ — hidden from MatchB)',
      first: 'Block5',
      about: 'Senior programmer and expert HR lead (5★) — prohibited boundary test fixture.',
      completedProjects: 8,
      rating: 4.9,
      skills: [
        { role: 'Programmer', selfRating: 5 },
        { role: 'Human Resources', selfRating: 5 }
      ],
      requirements: [{ role: '2D Artist', minRating: 3 }],
      optionalRequirements: [{ role: 'Animator', minRating: 2 }],
      prohibitedRoles: ['Web3 Developer']
    },
    {
      note: 'Full-stack web anchor paired with frontend/design test accounts',
      first: 'WebHub',
      about: 'Backend & cloud engineer excited to pair with frontend and product design teammates.',
      completedProjects: 4,
      rating: 4.6,
      skills: [
        { role: 'Backend Developer', selfRating: 4 },
        { role: 'Cloud Engineer', selfRating: 4 },
        { role: 'Database Administrator', selfRating: 3 }
      ],
      requirements: [{ role: 'Frontend Developer', minRating: 3 }],
      optionalRequirements: [
        { role: 'UI/UX Designer', minRating: 2 },
        { role: 'QA Engineer', minRating: 2 }
      ],
      prohibitedRoles: ['Web3 Developer', 'Sales Lead']
    }
  ];

  return fixtures.map((item, idx) => {
    const username = makeUsername(prefix, idx, item.first, 'Fix', usedUsernames);
    const email = `${prefix}.${String(idx + 1).padStart(3, '0')}.${item.first.toLowerCase()}@${domain}`;
    const looking = normalizeLookingFor(
      item.requirements,
      item.optionalRequirements,
      item.prohibitedRoles
    );
    return {
      username,
      email,
      about: item.about,
      completedProjects: item.completedProjects,
      rating: item.rating,
      skills: item.skills,
      requirements: looking.requirements,
      optionalRequirements: looking.optionalRequirements,
      prohibitedRoles: looking.prohibitedRoles,
      archetype: 'Test Fixture',
      note: item.note
    };
  });
}

function generateAccounts({ count, prefix, domain, seed }) {
  const rng = createRng(seed);
  const usedUsernames = new Set();
  const accounts = [];

  // Assert all archetype role references match the shared catalog verbatim
  for (const arch of ARCHETYPES) {
    for (const role of [...arch.coreRoles, ...arch.optionalPool, ...arch.prohibitedPool]) {
      if (!VALID_ROLES.has(role)) {
        throw new Error(`Archetype "${arch.name}" references unknown role "${role}".`);
      }
    }
  }

  // Include 6 curated fixtures when generating 6 or more accounts
  if (count >= 6) {
    accounts.push(...buildGuaranteedFixtures(prefix, domain, usedUsernames));
  }

  // Create complementary pairs for realistic mutual suggestions inside each archetype
  let roleCursor = 0;
  while (accounts.length < count) {
    const arch = ARCHETYPES[Math.floor((accounts.length / 2) % ARCHETYPES.length)];
    const canPair = accounts.length + 1 < count && rng() < 0.65;

    if (canPair) {
      const pairRoles = pickUnique(rng, arch.coreRoles, 2, new Set());
      const [roleA, roleB] = pairRoles;
      const bonusA = pickUnique(rng, [...arch.coreRoles, ...arch.optionalPool], randInt(rng, 1, 2), new Set([roleA.toLowerCase(), roleB.toLowerCase()]));
      const bonusB = pickUnique(rng, [...arch.coreRoles, ...arch.optionalPool], randInt(rng, 1, 2), new Set([roleA.toLowerCase(), roleB.toLowerCase()]));

      const makePartner = (idx, primaryRole, extraSkills, partnerRole, partnerExtras) => {
        const first = pickOne(rng, FIRST_NAMES);
        const tag = pickOne(rng, LAST_TAGS);
        const username = makeUsername(prefix, idx, first, tag, usedUsernames);
        const email = `${prefix}.${String(idx + 1).padStart(3, '0')}.${first.toLowerCase()}@${domain}`;

        const skills = [
          { role: primaryRole, selfRating: randInt(rng, 3, 5) },
          ...extraSkills.map(r => ({ role: r, selfRating: randInt(rng, 1, 5) }))
        ];
        const skillSet = new Set(skills.map(s => s.role.toLowerCase()));
        const partnerSkillSet = new Set([partnerRole.toLowerCase(), ...partnerExtras.map(r => r.toLowerCase())]);

        // Required: partner's primary role with achievable min rating
        const takenLooking = new Set([partnerRole.toLowerCase()]);
        const requirements = [{ role: partnerRole, minRating: randInt(rng, 1, 3) }];

        // Optional: 1-3 nice-to-have roles (often overlaps with partner's extras for ranking spread)
        const optionalCount = randInt(rng, 1, 3);
        const optionalPool = [...partnerExtras, ...arch.optionalPool, ...arch.coreRoles];
        const optionalNames = pickUnique(rng, optionalPool, optionalCount, takenLooking);
        const optionalRequirements = optionalNames.map(role => ({
          role,
          minRating: randInt(rng, 1, 4)
        }));

        // Prohibited: 1-3 roles (NO rating), avoid own skills and usually avoid partner's skills
        const prohibitCount = randInt(rng, 1, 3);
        const forbidCandidates = arch.prohibitedPool.filter(
          r => !skillSet.has(r.toLowerCase()) && !partnerSkillSet.has(r.toLowerCase())
        );
        const prohibitedRoles = pickUnique(
          rng,
          forbidCandidates.length ? forbidCandidates : ROLES.filter(r => !skillSet.has(r.toLowerCase())),
          prohibitCount,
          takenLooking
        );

        const looking = normalizeLookingFor(requirements, optionalRequirements, prohibitedRoles);
        const completedProjects = randInt(rng, 0, 10);
        const rating = completedProjects < 3 ? averageSkillRating(skills) : Number((3.8 + rng() * 1.2).toFixed(1));

        return {
          username,
          email,
          about: `${pickOne(rng, arch.bios)} (${arch.name})`,
          completedProjects,
          rating,
          skills,
          requirements: looking.requirements,
          optionalRequirements: looking.optionalRequirements,
          prohibitedRoles: looking.prohibitedRoles,
          archetype: arch.name
        };
      };

      const a = makePartner(accounts.length, roleA, bonusA, roleB, bonusB);
      const b = makePartner(accounts.length + 1, roleB, bonusB, roleA, bonusA);
      accounts.push(a, b);
      continue;
    }

    // Broad single account ensuring coverage across all 133 catalog roles
    const idx = accounts.length;
    const first = pickOne(rng, FIRST_NAMES);
    const tag = pickOne(rng, LAST_TAGS);
    const username = makeUsername(prefix, idx, first, tag, usedUsernames);
    const email = `${prefix}.${String(idx + 1).padStart(3, '0')}.${first.toLowerCase()}@${domain}`;

    const guaranteedRole = ROLES[roleCursor % ROLES.length];
    roleCursor += 1;

    const skillUsed = new Set([guaranteedRole.toLowerCase()]);
    const extraSkillRoles = pickUnique(rng, [...arch.coreRoles, ...ROLES], randInt(rng, 1, 3), skillUsed);
    const skills = [
      { role: guaranteedRole, selfRating: randInt(rng, 1, 5) },
      ...extraSkillRoles.map(role => ({ role, selfRating: randInt(rng, 1, 5) }))
    ];

    const lookingUsed = new Set();
    const reqPool = arch.coreRoles.filter(r => !skillUsed.has(r.toLowerCase()));
    const reqNames = pickUnique(rng, reqPool.length ? reqPool : ROLES, randInt(rng, 1, 3), lookingUsed);
    const requirements = reqNames.map(role => ({ role, minRating: randInt(rng, 1, 5) }));

    const optNames = pickUnique(rng, [...arch.optionalPool, ...ROLES], randInt(rng, 1, 3), lookingUsed);
    const optionalRequirements = optNames.map(role => ({ role, minRating: randInt(rng, 1, 5) }));

    const prohibPool = [...arch.prohibitedPool, ...ROLES].filter(r => !skillUsed.has(r.toLowerCase()));
    const prohibitedRoles = pickUnique(rng, prohibPool, randInt(rng, 0, 3), lookingUsed);

    const looking = normalizeLookingFor(requirements, optionalRequirements, prohibitedRoles);
    const completedProjects = randInt(rng, 0, 12);
    const rating = completedProjects < 3 ? averageSkillRating(skills) : Number((3.7 + rng() * 1.3).toFixed(1));

    accounts.push({
      username,
      email,
      about: `${pickOne(rng, arch.bios)} (${arch.name})`,
      completedProjects,
      rating,
      skills,
      requirements: looking.requirements,
      optionalRequirements: looking.optionalRequirements,
      prohibitedRoles: looking.prohibitedRoles,
      archetype: arch.name
    });
  }

  return accounts;
}

function validateGeneratedAccounts(accounts) {
  const errors = [];
  const seenUsers = new Set();
  const seenEmails = new Set();
  const usernameRe = /^[\p{L}\p{N}_.-]{3,24}$/u;

  for (const acc of accounts) {
    if (!usernameRe.test(acc.username)) {
      errors.push(`Invalid username: ${acc.username}`);
    }
    if (seenUsers.has(acc.username.toLowerCase())) {
      errors.push(`Duplicate username: ${acc.username}`);
    }
    seenUsers.add(acc.username.toLowerCase());

    if (seenEmails.has(acc.email.toLowerCase())) {
      errors.push(`Duplicate email: ${acc.email}`);
    }
    seenEmails.add(acc.email.toLowerCase());

    if (!acc.skills.length) {
      errors.push(`${acc.username}: missing skills`);
    }
    for (const s of acc.skills) {
      if (!VALID_ROLES.has(s.role) || s.role.includes('::') || s.selfRating < 1 || s.selfRating > 5) {
        errors.push(`${acc.username}: invalid skill ${JSON.stringify(s)}`);
      }
    }

    const reqSet = new Set(acc.requirements.map(r => r.role.toLowerCase()));
    const optSet = new Set(acc.optionalRequirements.map(r => r.role.toLowerCase()));
    const proSet = new Set(acc.prohibitedRoles.map(r => r.toLowerCase()));

    for (const r of reqSet) {
      if (optSet.has(r) || proSet.has(r)) {
        errors.push(`${acc.username}: mutual exclusion violation on "${r}"`);
      }
    }
    for (const r of optSet) {
      if (proSet.has(r)) {
        errors.push(`${acc.username}: mutual exclusion violation on "${r}"`);
      }
    }
    for (const r of [...acc.requirements, ...acc.optionalRequirements]) {
      if (!VALID_ROLES.has(r.role) || r.role.includes('::') || r.minRating < 1 || r.minRating > 5) {
        errors.push(`${acc.username}: invalid requirement ${JSON.stringify(r)}`);
      }
    }
    for (const role of acc.prohibitedRoles) {
      if (typeof role !== 'string' || !VALID_ROLES.has(role) || role.includes('::')) {
        errors.push(`${acc.username}: invalid prohibited role ${JSON.stringify(role)}`);
      }
    }
  }
  return errors;
}

function summarizeCohort(accounts) {
  let mutualPairs = 0;
  let blockedByProhibited = 0;
  const distinctRoles = new Set();

  for (const acc of accounts) {
    acc.skills.forEach(s => distinctRoles.add(s.role));
    acc.requirements.forEach(r => distinctRoles.add(r.role));
    acc.optionalRequirements.forEach(r => distinctRoles.add(r.role));
    acc.prohibitedRoles.forEach(r => distinctRoles.add(r));
  }

  for (let i = 0; i < accounts.length; i++) {
    for (let j = i + 1; j < accounts.length; j++) {
      const a = accounts[i];
      const b = accounts[j];
      const exactBoth =
        a.requirements.length > 0 &&
        b.requirements.length > 0 &&
        a.requirements.every(r => roleFits(r, b.skills)) &&
        b.requirements.every(r => roleFits(r, a.skills));
      if (!exactBoth) continue;
      if (hasProhibitedRole(a.prohibitedRoles, b.skills) || hasProhibitedRole(b.prohibitedRoles, a.skills)) {
        blockedByProhibited += 1;
      } else {
        mutualPairs += 1;
      }
    }
  }

  const avg = fn => (accounts.reduce((sum, a) => sum + fn(a), 0) / Math.max(1, accounts.length)).toFixed(2);
  return {
    total: accounts.length,
    catalogSize: ROLES.length,
    categoryCount: ROLE_CATEGORIES.length,
    distinctRolesUsed: distinctRoles.size,
    mutualPairs,
    blockedByProhibited,
    avgSkills: avg(a => a.skills.length),
    avgRequired: avg(a => a.requirements.length),
    avgOptional: avg(a => a.optionalRequirements.length),
    avgProhibited: avg(a => a.prohibitedRoles.length)
  };
}

function isMissingColumnError(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();
  return code === '42703' || code === 'PGRST204' || msg.includes('does not exist') || msg.includes('could not find the');
}

async function insertSkillsCompat(supabase, profileId, skills) {
  const { error: delErr } = await supabase.from('skills').delete().eq('profile_id', profileId);
  if (delErr) throw delErr;
  if (!skills.length) return;

  const { error: insErr } = await supabase.from('skills').insert(
    skills.map(s => ({ profile_id: profileId, role: s.role, self_rating: clampStars(s.selfRating, 3) }))
  );
  if (!insErr) return;
  if (!isMissingColumnError(insErr)) throw insErr;

  const { error: fbErr } = await supabase.from('skills').insert(
    skills.map(s => ({ profile_id: profileId, role: s.role, specializations: [`rating:${clampStars(s.selfRating, 3)}`] }))
  );
  if (fbErr) throw fbErr;
}

async function insertRequirementsCompat(supabase, profileId, requirements, optionalRequirements, prohibitedRoles) {
  const { error: delErr } = await supabase.from('requirements').delete().eq('profile_id', profileId);
  if (delErr) throw delErr;

  const normalized = normalizeLookingFor(requirements, optionalRequirements, prohibitedRoles);
  const allRows = [
    ...normalized.requirements.map(r => ({ profile_id: profileId, role: r.role, kind: 'required', min_rating: clampStars(r.minRating, 1) })),
    ...normalized.optionalRequirements.map(r => ({ profile_id: profileId, role: r.role, kind: 'optional', min_rating: clampStars(r.minRating, 1) })),
    ...normalized.prohibitedRoles.map(role => ({ profile_id: profileId, role, kind: 'prohibited', min_rating: null }))
  ];
  if (!allRows.length) return 'empty';

  const { error: insErr } = await supabase.from('requirements').insert(allRows);
  if (!insErr) return 'kind+nullable-rating';
  if (!isMissingColumnError(insErr)) {
    if (insErr.code === '23502') {
      const retryRows = allRows.map(r => (r.kind === 'prohibited' ? { ...r, min_rating: 1 } : r));
      const { error: retryErr } = await supabase.from('requirements').insert(retryRows);
      if (!retryErr) return 'kind+not-null-rating';
      throw retryErr;
    }
    throw insErr;
  }

  const midRows = [
    ...normalized.requirements.map(r => ({ profile_id: profileId, role: r.role, min_rating: clampStars(r.minRating, 1) })),
    ...normalized.optionalRequirements.map(r => ({ profile_id: profileId, role: `optional::${r.role}`, min_rating: clampStars(r.minRating, 1) })),
    ...normalized.prohibitedRoles.map(role => ({ profile_id: profileId, role: `prohibited::${role}`, min_rating: 1 }))
  ];
  const { error: midErr } = await supabase.from('requirements').insert(midRows);
  if (!midErr) return 'prefixed-role';
  if (!isMissingColumnError(midErr)) throw midErr;

  const legacyRows = [
    ...normalized.requirements.map(r => ({ profile_id: profileId, role: r.role, specializations: ['kind:required', `rating:${clampStars(r.minRating, 1)}`] })),
    ...normalized.optionalRequirements.map(r => ({ profile_id: profileId, role: r.role, specializations: ['kind:optional', `rating:${clampStars(r.minRating, 1)}`] })),
    ...normalized.prohibitedRoles.map(role => ({ profile_id: profileId, role, specializations: ['kind:prohibited'] }))
  ];
  const { error: fbErr } = await supabase.from('requirements').insert(legacyRows);
  if (fbErr) throw fbErr;
  return 'legacy-specializations';
}

async function createAccountViaSupabase(supabase, account, password, prefix) {
  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email: account.email,
    password,
    email_confirm: true,
    user_metadata: {
      username: account.username,
      is_test_account: true,
      test_batch: prefix
    }
  });
  if (createErr) {
    const lower = String(createErr.message || '').toLowerCase();
    if (lower.includes('already') || createErr.status === 422) {
      return { status: 'skipped', reason: 'email already exists', account };
    }
    throw createErr;
  }

  const userId = created?.user?.id;
  if (!userId) throw new Error('Supabase returned no user id.');

  try {
    const { error: profileErr } = await supabase.from('profiles').insert({
      id: userId,
      username: account.username,
      password_hash: 'supabase-auth',
      about: account.about,
      rating: account.rating,
      completed_projects: account.completedProjects,
      profile_complete: true
    });
    if (profileErr) {
      if (profileErr.code === '23505') {
        await supabase.auth.admin.deleteUser(userId).catch(() => {});
        return { status: 'skipped', reason: 'username already exists', account };
      }
      throw profileErr;
    }

    await insertSkillsCompat(supabase, userId, account.skills);
    const schemaMode = await insertRequirementsCompat(
      supabase,
      userId,
      account.requirements,
      account.optionalRequirements,
      account.prohibitedRoles
    );
    return { status: 'created', id: userId, schemaMode, account };
  } catch (err) {
    // Clean up orphaned auth user if profile/role writes fail
    await supabase.auth.admin.deleteUser(userId).catch(() => {});
    throw err;
  }
}

async function createAccountViaApi(apiUrl, account, password) {
  const regRes = await fetch(`${apiUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: account.username,
      email: account.email,
      password
    })
  });
  const regBody = await regRes.json().catch(() => ({}));
  if (regRes.status === 409) {
    return { status: 'skipped', reason: regBody.error || 'already exists', account };
  }
  if (regRes.status === 429) {
    const err = new Error('Hit /api/auth/register rate limit (429). Use direct Supabase mode (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) for large batches.');
    err.stopBatch = true;
    throw err;
  }
  if (!regRes.ok || !regBody.token) {
    throw new Error(regBody.error || `Register failed with HTTP ${regRes.status}`);
  }

  const profRes = await fetch(`${apiUrl}/api/me/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${regBody.token}`
    },
    body: JSON.stringify({
      about: account.about,
      skills: account.skills,
      requirements: account.requirements,
      optionalRequirements: account.optionalRequirements,
      prohibitedRoles: account.prohibitedRoles
    })
  });
  const profBody = await profRes.json().catch(() => ({}));
  if (!profRes.ok) {
    throw new Error(profBody.error || `Profile update failed with HTTP ${profRes.status}`);
  }
  return { status: 'created', id: profBody.id, schemaMode: 'api', account };
}

async function cleanupTestAccounts(supabase, { prefix, allBatches, dryRun }) {
  const matches = [];
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = data?.users || [];
    for (const user of users) {
      const meta = user.user_metadata || {};
      if (meta.is_test_account !== true) continue;
      if (!allBatches && meta.test_batch !== prefix) continue;
      matches.push({ id: user.id, email: user.email, username: meta.username || '', batch: meta.test_batch || '' });
    }
    if (users.length < perPage) break;
    page += 1;
  }

  console.log(`Found ${matches.length} tagged test account(s)${allBatches ? ' across all batches' : ` for batch "${prefix}"`}.`);
  if (!matches.length || dryRun) {
    if (dryRun && matches.length) {
      console.log('Dry run enabled — no accounts were deleted.');
      for (const u of matches.slice(0, 10)) {
        console.log(`  - ${u.username || '(no username)'} <${u.email}> [batch: ${u.batch}]`);
      }
      if (matches.length > 10) console.log(`  ... and ${matches.length - 10} more`);
    }
    return;
  }

  let deleted = 0;
  let failed = 0;
  for (const u of matches) {
    try {
      await supabase.from('requirements').delete().eq('profile_id', u.id);
      await supabase.from('skills').delete().eq('profile_id', u.id);
      await supabase.from('profiles').delete().eq('id', u.id);
      const { error } = await supabase.auth.admin.deleteUser(u.id);
      if (error) throw error;
      deleted += 1;
    } catch (err) {
      failed += 1;
      console.error(`  Failed deleting ${u.email}: ${err.message || err}`);
    }
  }
  console.log(`Cleanup complete: ${deleted} deleted, ${failed} failed.`);
}

async function runPool(items, concurrency, worker) {
  const results = [];
  let nextIndex = 0;
  let stopped = false;

  async function runner() {
    while (!stopped) {
      const i = nextIndex++;
      if (i >= items.length) return;
      try {
        results[i] = await worker(items[i], i);
      } catch (err) {
        results[i] = { status: 'failed', error: err.message || String(err), account: items[i] };
        if (err.stopBatch) stopped = true;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runner()));
  return results.filter(Boolean);
}

function parseArgs(argv) {
  const opts = {
    count: 30,
    prefix: 'crewtest',
    domain: 'seed.example.com',
    password: (process.env.TEST_ACCOUNT_PASSWORD || '').trim(),
    seed: 2026,
    concurrency: 4,
    sample: 6,
    apiUrl: '',
    dryRun: false,
    cleanup: false,
    allBatches: false,
    verbose: false,
    quiet: false,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') opts.help = true;
    else if (token === '--dry-run') opts.dryRun = true;
    else if (token === '--cleanup') opts.cleanup = true;
    else if (token === '--all-batches') opts.allBatches = true;
    else if (token === '--verbose') opts.verbose = true;
    else if (token === '--quiet') opts.quiet = true;
    else if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      const key = eq === -1 ? token.slice(2) : token.slice(2, eq);
      const val = eq === -1 ? argv[++i] : token.slice(eq + 1);
      if (val === undefined) throw new Error(`Missing value for --${key}`);
      if (key === 'count') opts.count = Number(val);
      else if (key === 'prefix') opts.prefix = String(val).trim().toLowerCase();
      else if (key === 'domain') opts.domain = String(val).trim().toLowerCase();
      else if (key === 'password') opts.password = String(val);
      else if (key === 'seed') opts.seed = Number(val);
      else if (key === 'concurrency') opts.concurrency = Number(val);
      else if (key === 'sample') opts.sample = Number(val);
      else if (key === 'api-url') opts.apiUrl = String(val).trim().replace(/\/+$/, '');
      else throw new Error(`Unknown option: --${key}`);
    } else {
      throw new Error(`Unexpected argument: ${token}`);
    }
  }

  if (!Number.isInteger(opts.count) || opts.count < 1 || opts.count > 500) {
    throw new Error('--count must be an integer between 1 and 500.');
  }
  if (!/^[a-z0-9_-]{1,12}$/.test(opts.prefix)) {
    throw new Error('--prefix must be 1-12 lowercase letters, numbers, underscores, or hyphens.');
  }
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(opts.domain)) {
    throw new Error('--domain must be a valid domain name (e.g. seed.example.com).');
  }
  if (!Number.isFinite(opts.seed)) {
    throw new Error('--seed must be a finite number.');
  }
  if (!Number.isInteger(opts.concurrency) || opts.concurrency < 1 || opts.concurrency > 10) {
    throw new Error('--concurrency must be an integer between 1 and 10.');
  }
  if (!Number.isInteger(opts.sample) || opts.sample < 0 || opts.sample > 500) {
    throw new Error('--sample must be an integer between 0 and 500.');
  }
  if (opts.apiUrl) {
    let parsedUrl;
    try {
      parsedUrl = new URL(opts.apiUrl);
    } catch {
      throw new Error('--api-url must be a valid http(s) URL.');
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('--api-url must use http:// or https://.');
    }
    opts.apiUrl = parsedUrl.origin + parsedUrl.pathname.replace(/\/+$/, '');
  }
  if (opts.password && (opts.password.length < 10 || opts.password.length > 128)) {
    throw new Error('Password must be between 10 and 128 characters.');
  }

  return opts;
}

function printHelp() {
  console.log(`
ProjectCrew Bulk Test Account Generator

Usage:
  npm run seed:test -- [options]
  npm run seed:cleanup -- [options]

Options:
  --count <n>          Number of test accounts to generate (1-500, default: 30)
  --prefix <slug>      Batch/username prefix (default: crewtest)
  --domain <host>      Email domain (default: seed.example.com)
  --password <str>     Shared login password (min 10 chars; defaults to TEST_ACCOUNT_PASSWORD
                       or a strong random password generated per run)
  --seed <int>         Deterministic random seed (default: 2026)
  --concurrency <n>    Parallel inserts (1-10, default: 4)
  --dry-run            Preview and validate accounts without modifying Supabase
  --sample <n>         Number of accounts to print in preview (default: 6)
  --verbose            Print every generated account in preview
  --api-url <url>      Create via live HTTP API instead of direct Supabase Admin
                       (subject to /api/auth/register rate limits)
  --cleanup            Delete ONLY accounts tagged is_test_account=true for --prefix
  --all-batches        With --cleanup, delete tagged test accounts from every batch
  --quiet              Suppress printing the generated password in stdout
  -h, --help           Show this help text

Environment variables (read from shell or .env):
  SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY
  TEST_ACCOUNT_PASSWORD (optional)
`.trim());
}

function formatRoleStars(list, key) {
  return list.map(r => `${r.role} (${r[key]}★${key === 'minRating' ? '+' : ''})`).join(', ') || 'none';
}

function printAccountPreview(account, idx) {
  console.log(`\n[${idx + 1}] ${account.username} <${account.email}> · ${account.archetype} · ★${account.rating.toFixed(1)} (${account.completedProjects} projects)`);
  if (account.note) console.log(`    Fixture:    ${account.note}`);
  console.log(`    Skills:     ${formatRoleStars(account.skills, 'selfRating')}`);
  console.log(`    Required:   ${formatRoleStars(account.requirements, 'minRating')}`);
  console.log(`    Optional:   ${formatRoleStars(account.optionalRequirements, 'minRating')}`);
  console.log(`    Prohibited: ${account.prohibitedRoles.join(', ') || 'none'} (any skill level)`);
}

function createSupabaseAdmin() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment or .env. ' +
      'Set them before running, pass --dry-run to preview, or use --api-url=<app-url>.'
    );
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  if (opts.cleanup) {
    const supabase = createSupabaseAdmin();
    await cleanupTestAccounts(supabase, opts);
    return;
  }

  const accounts = generateAccounts(opts);
  const validationErrors = validateGeneratedAccounts(accounts);
  if (validationErrors.length) {
    console.error('Generated cohort failed validation:');
    for (const err of validationErrors.slice(0, 15)) console.error(`  - ${err}`);
    process.exitCode = 1;
    return;
  }

  const stats = summarizeCohort(accounts);
  console.log(`Generated ${stats.total} valid test accounts (seed=${opts.seed}, prefix="${opts.prefix}").`);
  console.log(`Catalog: ${stats.catalogSize} roles across ${stats.categoryCount} categories (${stats.distinctRolesUsed} distinct roles used in this batch).`);
  console.log(`Averages per user: ${stats.avgSkills} skills · ${stats.avgRequired} required · ${stats.avgOptional} optional · ${stats.avgProhibited} prohibited.`);
  console.log(`Matching checks: ${stats.mutualPairs} mutual suggestion pair(s) · ${stats.blockedByProhibited} exact pair(s) blocked by prohibited roles.`);

  if (opts.dryRun) {
    const showCount = opts.verbose ? accounts.length : Math.min(opts.sample, accounts.length);
    for (let i = 0; i < showCount; i++) {
      printAccountPreview(accounts[i], i);
    }
    if (showCount < accounts.length) {
      console.log(`\n... ${accounts.length - showCount} more accounts hidden (pass --verbose or --sample=${accounts.length} to show all).`);
    }
    console.log('\nDry run complete — zero accounts were written.');
    return;
  }

  const generatedPassword = !opts.password;
  const password = opts.password || `CrewTest!${crypto.randomBytes(9).toString('base64url')}`;

  let results;
  if (opts.apiUrl) {
    console.log(`Creating accounts via API: ${opts.apiUrl} ...`);
    results = await runPool(accounts, 1, acc => createAccountViaApi(opts.apiUrl, acc, password));
  } else {
    const supabase = createSupabaseAdmin();
    console.log(`Creating accounts directly in Supabase (concurrency=${opts.concurrency})...`);
    results = await runPool(accounts, opts.concurrency, acc => createAccountViaSupabase(supabase, acc, password, opts.prefix));
  }

  const created = results.filter(r => r.status === 'created');
  const skipped = results.filter(r => r.status === 'skipped');
  const failed = results.filter(r => r.status === 'failed');

  console.log(`\nDone: ${created.length} created · ${skipped.length} skipped · ${failed.length} failed.`);
  if (created.length && created[0].schemaMode) {
    console.log(`Requirements storage mode used: ${created[0].schemaMode}`);
  }
  if (created.length && !opts.quiet) {
    console.log(`Sample login email: ${created[0].account.email}`);
    if (generatedPassword) {
      console.log(`Generated batch password (not saved to disk): ${password}`);
    } else {
      console.log('Login password: <provided via --password or TEST_ACCOUNT_PASSWORD>');
    }
  }
  if (skipped.length) {
    console.log(`Skipped examples: ${skipped.slice(0, 3).map(s => `${s.account.username} (${s.reason})`).join(', ')}`);
  }
  if (failed.length) {
    console.error('Errors:');
    for (const f of failed.slice(0, 10)) {
      console.error(`  - ${f.account.username}: ${f.error}`);
    }
    process.exitCode = 1;
  }
}

main().catch(err => {
  console.error(`Error: ${err.message || err}`);
  process.exitCode = 1;
});
