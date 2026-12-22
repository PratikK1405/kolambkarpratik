import type { ExperienceItem, ProjectItem, SkillCategoryItem, EducationItem, CertificationItem } from '../types'

export const personalInfo = {
  name: 'Pratik Kolambkar',
  handle: 'PRATIK.DEV',
  role: 'Backend & Full-Stack SDE',
  headline: 'Computer Engineering Undergrad · Backend & Full-Stack Software Engineer',
  shortBio:
    'Computer Engineering undergrad (CGPA 8.52) with two backend internships building multi-tenant APIs, CASL-powered access control, and ML-accelerated services using NestJS, FastAPI, and PostgreSQL.',
  location: 'Quepem, Goa, India',
  email: 'kolambkarpratik05@gmail.com',
  phone: '+91 77198 72030',
  github: 'https://github.com/PratikK1405',
  linkedin: 'https://www.linkedin.com/in/pratik-kolambkar-2b905b28b/',
  stats: [
    { value: '2', label: 'Internships' },
    { value: '3', label: 'Projects' },
    { value: '8.52', label: 'Undergrad CGPA' },
  ],
}

export const experiences: ExperienceItem[] = [
  {
    id: 's3c-labs',
    role: 'Software Engineering Intern',
    company: 'S3C Labs',
    period: 'Feb 2026 – Present',
    description:
      'Engineered a multi-tenant ERP backend (NestJS, Prisma, PostgreSQL) with tenant isolation, CASL RBAC, dual token auth, and an idempotent grading engine. Built an offline-first React Native (TypeScript) fuel-tracking app with resilient sync, eliminating duplicate telemetry.',
    badges: ['NestJS', 'Prisma', 'PostgreSQL', 'CASL RBAC', 'React Native', 'TypeScript', 'Offline-First Sync'],
  },
  {
    id: 'persistent-systems',
    role: 'Software Engineering Intern',
    company: 'Persistent Systems',
    period: 'Aug 2026 – Oct 2026',
    description:
      'Designed and developed backend services, role-based access control, and automated SLA workflows, and built the React frontend. Optimized AI models for fast, low-cost CPU inference and implemented core privacy and security features.',
    badges: ['Backend Services', 'RBAC', 'SLA Workflows', 'React.js', 'AI CPU Inference', 'Privacy & Security'],
  },
]

export const projects: ProjectItem[] = [
  {
    id: 'deskwise',
    name: 'Deskwise',
    category: 'ml',
    tag: 'AI / Machine Learning & Backend',
    description:
      'Built a privacy-first ticketing platform with FastAPI, React, and multi-role RBAC. Quantized three DistilBERT models to INT8 ONNX, reducing size by 75% and inference latency by 30%, complemented with deterministic routing and SLA monitoring.',
    metric: '⚡ INT8 Quantization: -75% model size, -30% latency',
    badges: ['FastAPI', 'Python', 'React.js', 'PostgreSQL', 'ONNX Runtime', 'DistilBERT'],
    githubUrl: 'https://github.com/PratikK1405',
  },
  {
    id: 'iot-safety-device',
    name: 'IoT Personal Safety Device',
    category: 'iot',
    tag: 'Embedded Systems & Hardware',
    description:
      'Engineered an Arduino-based safety device providing real-time GPS tracking and emergency SMS alerts. Optimized embedded firmware, power management, and validated end-to-end reliability through thorough field testing.',
    metric: '📍 Real-time GPS tracking & GSM emergency alerts',
    badges: ['Arduino Nano', 'Embedded C/C++', 'SIM800L (GSM)', 'NEO-6M (GPS)'],
    githubUrl: 'https://github.com/PratikK1405',
  },
  {
    id: 'rideeasy',
    name: 'RideEasy',
    category: 'web',
    tag: 'Full-Stack Platform',
    description:
      'Built a complete vehicle-booking platform with inventory workflows, an admin dashboard, session-based authentication, and role-based access control (RBAC) ensuring robust transactional operations.',
    metric: '🔐 Session Auth & Dynamic Inventory Management',
    badges: ['PHP', 'MySQL', 'JavaScript', 'HTML & CSS', 'RBAC'],
    githubUrl: 'https://github.com/PratikK1405',
  },
]

export const skillCategories: SkillCategoryItem[] = [
  {
    title: 'Backend & APIs',
    icon: '⚡',
    skills: ['NestJS', 'FastAPI', 'Node.js', 'ExpressJS', 'PHP', 'RESTful APIs'],
  },
  {
    title: 'Frontend & Mobile',
    icon: '🎨',
    skills: ['React.js', 'TypeScript', 'TailwindCSS', 'React Native', 'JavaScript', 'HTML5/CSS3'],
  },
  {
    title: 'AI / ML & Optimization',
    icon: '🤖',
    skills: ['DistilBERT', 'ONNX Runtime', 'Model Quantization', 'CPU Inference', 'n8n Automation'],
  },
  {
    title: 'Databases & ORM',
    icon: '🗄️',
    skills: ['PostgreSQL', 'MySQL', 'Supabase', 'Prisma', 'SQL'],
  },
  {
    title: 'Tools & DevOps',
    icon: '🛠️',
    skills: ['Docker', 'Git & GitHub', 'Postman', 'Sentry', 'VS Code', 'Claude Code / Copilot'],
  },
  {
    title: 'Core Concepts & CS',
    icon: '📐',
    skills: ['DSA', 'OOP', 'DBMS', 'RBAC (CASL)', 'System Design Basics', 'Unit Testing (Jest / Pytest)'],
  },
]

export const educations: EducationItem[] = [
  {
    degree: 'B.E. in Computer Engineering',
    institution: 'Shree Rayeshwar Institute of Engg. & Info Tech, Shiroda, Goa',
    period: '2023 – 2027',
    score: 'CGPA: 8.52 / 10',
  },
  {
    degree: 'Higher Secondary School Certificate (HSSC)',
    institution: 'Rosary Higher Secondary School, Navelim, Goa',
    period: 'Completed 2023',
    score: '70%',
  },
  {
    degree: 'Secondary School Certificate (SSC)',
    institution: 'Our Lady Mother of the Poor High School, Tilamol, Goa',
    period: 'Completed 2021',
    score: '78%',
  },
]

export const certifications: CertificationItem[] = [
  {
    name: 'Software Engineering Virtual Experience',
    issuer: 'JPMorgan Chase (Forage)',
    year: '2026',
    description: 'Kafka, H2 database, and REST API backend architecture simulation.',
  },
  {
    name: 'AI & Workflow Automation',
    issuer: 'Simplilearn SkillUp',
    year: '2026',
    description: 'AI autonomous agents and n8n API automation workflows.',
  },
]
