import { ContentStatus, ProfileAvailability, SocialPlatform, ThemeMode } from '@prisma/client';
import argon2 from 'argon2';
import dotenv from 'dotenv';
import { prisma } from '../src/lib/prisma';
import { slugify } from '../src/lib/slug';

dotenv.config();

const email = (process.env.ADMIN_EMAIL || 'kolambkarpratik05@gmail.com').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';

async function main() {
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters (set it in backend/.env)');
  }

  // 1. Single owner account. The seed never overwrites an existing password.
  await prisma.adminUser.upsert({
    where: { email },
    update: {},
    create: { email, passwordHash: await argon2.hash(password) },
  });

  // 2. Profile (singleton)
  await prisma.profile.upsert({
    where: { id: 'profile_singleton' },
    update: {},
    create: {
      id: 'profile_singleton',
      fullName: 'Pratik Kolambkar',
      headline: 'Full-Stack & Applied-ML Developer',
      shortBio:
        'Computer Engineering undergrad building multi-tenant APIs and ML-powered services with React, NestJS, FastAPI, and PostgreSQL. AI-assisted backend and full-stack engineer.',
      longBio:
        '<p>I am a Computer Engineering undergraduate at Shree Rayeshwar Institute of Engineering and IT, Goa, and a software engineer focused on backend systems and applied machine learning.</p>' +
        '<p>At S3C Labs I engineered a multi-tenant ERP backend with NestJS, Prisma and PostgreSQL, including tenant isolation, CASL role-based access control, dual-token authentication and an idempotent grading engine. I also built an offline-first React Native fuel-tracking app with resilient sync.</p>' +
        '<p>At Persistent Systems I designed backend services and role-based access control, automated SLA workflows, built the React frontend, optimized AI models for CPU inference, and implemented privacy and security features.</p>' +
        '<p>I like clear domain boundaries, small reusable pieces, and software that stays fast on modest hardware.</p>',
      location: 'Quepem, Goa, India',
      email: 'kolambkarpratik05@gmail.com',
      phone: '+91 77198 72030',
      availability: ProfileAvailability.OPEN_TO_WORK,
    },
  });

  // 3. Social links
  if ((await prisma.socialLink.count()) === 0) {
    await prisma.socialLink.createMany({
      data: [
        {
          profileId: 'profile_singleton',
          platform: SocialPlatform.GITHUB,
          url: 'https://github.com/PratikK1405',
          label: 'GitHub',
          order: 0,
        },
        {
          profileId: 'profile_singleton',
          platform: SocialPlatform.LINKEDIN,
          url: 'https://www.linkedin.com/in/pratik-kolambkar-2b905b28b/',
          label: 'LinkedIn',
          order: 1000,
        },
        {
          profileId: 'profile_singleton',
          platform: SocialPlatform.EMAIL,
          url: 'mailto:kolambkarpratik05@gmail.com',
          label: 'Email',
          order: 2000,
        },
      ],
    });
  }

  // 4. Site settings (singleton)
  await prisma.siteSetting.upsert({
    where: { id: 'site_setting_singleton' },
    update: {},
    create: {
      id: 'site_setting_singleton',
      siteTitle: 'Pratik Kolambkar | Full-Stack & Applied-ML Developer',
      tagline: 'Full-Stack & Applied-ML Developer',
      accentColor: '#0F398C',
      defaultTheme: ThemeMode.DARK,
      sectionVisibility: { blog: true, testimonials: false },
      sectionOrder: ['hero', 'projects', 'about', 'skills', 'experience', 'blog', 'contact'],
      navLinks: [
        { label: 'Home', href: '/', order: 0 },
        { label: 'Work', href: '/projects', order: 1000 },
        { label: 'About', href: '/about', order: 2000 },
        { label: 'Blog', href: '/blog', order: 3000 },
        { label: 'Contact', href: '/contact', order: 4000 },
      ],
      seoDefaults: {
        metaTitleSuffix: ' | Pratik Kolambkar',
        metaDescription:
          'Portfolio of Pratik Kolambkar, full-stack and applied-ML developer building multi-tenant APIs and ML-powered services.',
        ogImageUrl: '',
      },
      footerText: 'Built with React, Express and PostgreSQL.',
    },
  });

  // 5. Projects (seed from resume; case-study fields use resume facts only)
  const projects = [
    {
      slug: 'deskwise',
      title: 'Deskwise',
      summary:
        'Privacy-first ticketing platform with multi-role RBAC, deterministic routing and SLA monitoring; quantized DistilBERT models for fast CPU inference.',
      problem:
        'Support teams need ticket routing and SLA tracking without sending sensitive customer text to external machine-learning services. CPU-only servers must still classify tickets fast enough for live queues.',
      approach:
        'Built an asynchronous FastAPI backend with a React frontend, PostgreSQL storage and multi-role role-based access control. Three DistilBERT models were quantized to INT8 ONNX for local inference. Routing rules are deterministic and SLA timers are monitored per ticket.',
      stack:
        'FastAPI, Python, React.js, Tailwind CSS, PostgreSQL, ONNX Runtime, DistilBERT',
      challenges:
        'Running transformer inference on CPU within a small memory budget, and keeping routing decisions predictable while classification stays fast under concurrent requests.',
      outcome:
        'Quantization reduced model size by 75% and inference latency by 30% compared with the baseline models, enabling privacy-preserving classification on CPU instances.',
      githubUrl: 'https://github.com/PratikK1405',
      liveUrl: null as string | null,
      featured: true,
      order: 1000,
      tags: ['FastAPI', 'Python', 'React.js', 'Tailwind CSS', 'PostgreSQL', 'ONNX Runtime', 'DistilBERT'],
    },
    {
      slug: 'iot-safety-device',
      title: 'IoT-Based Personal Safety Device',
      summary:
        'Wearable safety device with real-time GPS tracking and emergency SMS alerts, built on Arduino Nano with optimized embedded firmware.',
      problem:
        'People in distress need a fast, low-cost way to share their location with trusted contacts without depending on a smartphone app.',
      approach:
        'Combined an Arduino Nano with a NEO-6M GPS module and a SIM800L GSM module in Embedded C/C++. Firmware aggregates location fixes, builds an emergency SMS with a map link, and triggers alerts from a single button press. Power management was tuned for field use.',
      stack: 'Arduino Nano, Embedded C/C++, SIM800L, NEO-6M',
      challenges:
        'Keeping GSM transmissions reliable while GPS fixes fluctuate, and fitting the firmware and power budget of a small microcontroller.',
      outcome:
        'A field-tested prototype that sends real-time location alerts by SMS and runs on a compact battery-powered build.',
      githubUrl: 'https://github.com/PratikK1405',
      liveUrl: null as string | null,
      featured: true,
      order: 2000,
      tags: ['Arduino Nano', 'Embedded C/C++', 'SIM800L', 'NEO-6M'],
    },
    {
      slug: 'rideeasy',
      title: 'RideEasy',
      summary:
        'Vehicle-booking platform with inventory workflows, an admin dashboard, session authentication and role-based access control.',
      problem:
        'Small vehicle-rental operators need one place to manage fleet availability, bookings and staff permissions without spreadsheets.',
      approach:
        'Built a server-rendered PHP and MySQL application with a session-based login flow, role-based access control, booking and inventory workflows, and an admin dashboard for fleet and reservation management.',
      stack: 'HTML, CSS, JavaScript, PHP, MySQL',
      challenges:
        'Preventing double bookings when two reservations target the same vehicle, and giving staff the right permissions without slowing daily operations.',
      outcome:
        'A complete booking flow with controlled inventory updates, protected admin actions and a working dashboard.',
      githubUrl: 'https://github.com/PratikK1405',
      liveUrl: null as string | null,
      featured: true,
      order: 3000,
      tags: ['HTML', 'CSS', 'JavaScript', 'PHP', 'MySQL'],
    },
  ];

  for (const project of projects) {
    const tagRows = [];
    for (const name of project.tags) {
      const slug = slugify(name);
      const tag = await prisma.tag.upsert({
        where: { slug },
        update: { name },
        create: { name, slug },
      });
      tagRows.push(tag);
    }
    await prisma.project.upsert({
      where: { slug: project.slug },
      update: {},
      create: {
        slug: project.slug,
        title: project.title,
        summary: project.summary,
        problem: `<p>${project.problem}</p>`,
        approach: `<p>${project.approach}</p>`,
        stack: project.stack,
        challenges: `<p>${project.challenges}</p>`,
        outcome: `<p>${project.outcome}</p>`,
        githubUrl: project.githubUrl,
        liveUrl: project.liveUrl,
        featured: project.featured,
        status: ContentStatus.PUBLISHED,
        order: project.order,
        tags: { create: tagRows.map((tag) => ({ tagId: tag.id })) },
      },
    });
  }

  // 6. Skills
  if ((await prisma.skillCategory.count()) === 0) {
    const skillData: { name: string; skills: { name: string; iconSlug?: string }[] }[] = [
      {
        name: 'Frontend',
        skills: [
          { name: 'React.js', iconSlug: 'react' },
          { name: 'TypeScript', iconSlug: 'typescript' },
          { name: 'Tailwind CSS', iconSlug: 'tailwindcss' },
          { name: 'React Native', iconSlug: 'react' },
        ],
      },
      {
        name: 'Backend',
        skills: [
          { name: 'Node.js', iconSlug: 'nodedotjs' },
          { name: 'NestJS', iconSlug: 'nestjs' },
          { name: 'Express.js', iconSlug: 'express' },
          { name: 'FastAPI', iconSlug: 'fastapi' },
          { name: 'PHP', iconSlug: 'php' },
        ],
      },
      {
        name: 'Languages',
        skills: [{ name: 'C' }, { name: 'C++', iconSlug: 'cplusplus' }, { name: 'Python', iconSlug: 'python' }, { name: 'JavaScript', iconSlug: 'javascript' }],
      },
      {
        name: 'Databases',
        skills: [
          { name: 'PostgreSQL', iconSlug: 'postgresql' },
          { name: 'MySQL', iconSlug: 'mysql' },
          { name: 'Supabase', iconSlug: 'supabase' },
        ],
      },
      {
        name: 'Concepts',
        skills: [
          { name: 'DSA' },
          { name: 'OOP' },
          { name: 'DBMS' },
          { name: 'RBAC' },
          { name: 'System Design Basics' },
          { name: 'Unit Testing' },
        ],
      },
      {
        name: 'AI/ML',
        skills: [
          { name: 'DistilBERT', iconSlug: 'huggingface' },
          { name: 'ONNX Runtime', iconSlug: 'onnx' },
          { name: 'Quantization' },
        ],
      },
      {
        name: 'Tools',
        skills: [
          { name: 'Git', iconSlug: 'git' },
          { name: 'GitHub', iconSlug: 'github' },
          { name: 'VS Code', iconSlug: 'visualstudiocode' },
          { name: 'Postman', iconSlug: 'postman' },
          { name: 'Sentry', iconSlug: 'sentry' },
          { name: 'Docker', iconSlug: 'docker' },
        ],
      },
      {
        name: 'AI-assisted Dev',
        skills: [
          { name: 'Claude Code', iconSlug: 'claude' },
          { name: 'GitHub Copilot', iconSlug: 'githubcopilot' },
        ],
      },
    ];

    let categoryOrder = 0;
    for (const category of skillData) {
      await prisma.skillCategory.create({
        data: {
          name: category.name,
          order: categoryOrder,
          skills: {
            create: category.skills.map((skill, index) => ({
              name: skill.name,
              iconSlug: skill.iconSlug ?? null,
              order: index * 1000,
            })),
          },
        },
      });
      categoryOrder += 1000;
    }
  }

  // 7. Experience (month-precision dates; sort order = newest start date first)
  if ((await prisma.experience.count()) === 0) {
    await prisma.experience.createMany({
      data: [
        {
          organization: 'S3C Labs',
          role: 'Software Engineering Intern',
          startDate: new Date('2026-02-01'),
          endDate: null,
          isCurrent: true,
          bullets: [
            'Engineered a multi-tenant ERP backend (NestJS, Prisma, PostgreSQL) with tenant isolation, CASL RBAC, dual-token auth and an idempotent grading engine.',
            'Built an offline-first React Native fuel-tracking app with resilient sync, eliminating duplicate telemetry.',
          ],
          order: 0,
        },
        {
          organization: 'Persistent Systems',
          role: 'Software Engineering Intern',
          startDate: new Date('2026-08-01'),
          endDate: new Date('2026-10-01'),
          isCurrent: false,
          bullets: [
            'Designed backend services and role-based access control, automated SLA workflows, and built the React frontend.',
            'Optimized AI models for CPU inference and implemented privacy and security features.',
          ],
          order: 1000,
        },
      ],
    });
  }

  // 8. Education
  if ((await prisma.education.count()) === 0) {
    await prisma.education.createMany({
      data: [
        {
          institution: 'Shree Rayeshwar Institute of Engineering and IT, Shiroda, Goa',
          degree: 'B.E. Computer Engineering',
          startYear: 2023,
          endYear: 2027,
          detail: 'CGPA 8.52/10',
          order: 0,
        },
        {
          institution: 'Rosary Higher Secondary School, Navelim, Goa',
          degree: 'HSSC',
          startYear: 2023,
          endYear: 2023,
          detail: '70%',
          order: 1000,
        },
        {
          institution: 'Our Lady Mother of the Poor High School, Tilamol, Goa',
          degree: 'SSC',
          startYear: 2021,
          endYear: 2021,
          detail: '78%',
          order: 2000,
        },
      ],
    });
  }

  // 9. Certifications
  if ((await prisma.certification.count()) === 0) {
    await prisma.certification.createMany({
      data: [
        {
          name: 'Software Engineering Virtual Experience',
          issuer: 'JPMorgan Chase (Forage)',
          year: 2026,
          detail: 'Kafka, H2, REST API backend simulation',
          order: 0,
        },
        {
          name: 'AI & Workflow Automation',
          issuer: 'Simplilearn SkillUp',
          year: 2026,
          detail: 'AI agents, n8n API automation',
          order: 1000,
        },
      ],
    });
  }

  console.log('Database seeded successfully.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
