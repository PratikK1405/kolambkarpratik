import { ContentStatus, ProfileAvailability } from '@prisma/client';
import argon2 from 'argon2';
import { prisma } from '../src/lib/prisma';
import dotenv from 'dotenv';
dotenv.config();

async function main() {
  const email = process.env.ADMIN_EMAIL || 'kolambkarpratik05@gmail.com';
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  const passwordHash = await argon2.hash(password);

  // 1. Seed Admin User
  await prisma.adminUser.upsert({
    where: { email },
    update: {},
    create: {
      email,
      passwordHash,
    },
  });

  // 2. Seed Profile
  await prisma.profile.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      fullName: 'Pratik Kolambkar',
      headline: 'Computer Engineering Undergrad · Backend & Full-Stack Software Engineer',
      shortBio: 'Computer Engineering undergrad (CGPA 8.52) with two backend internships building multi-tenant APIs, CASL-powered access control, and ML-accelerated services using NestJS, FastAPI, and PostgreSQL.',
      location: 'Quepem, Goa, India',
      email: 'kolambkarpratik05@gmail.com',
      phone: '+91 77198 72030',
      availability: ProfileAvailability.OPEN_TO_WORK,
    },
  });

  // 3. Seed Projects
  await prisma.project.upsert({
    where: { slug: 'deskwise' },
    update: {},
    create: {
      title: 'Deskwise',
      slug: 'deskwise',
      summary: 'Privacy-first ticketing platform with FastAPI, React, and multi-role RBAC with INT8 ONNX quantized models.',
      metrics: '⚡ INT8 Quantization: -75% model size, -30% latency',
      status: ContentStatus.PUBLISHED,
      featured: true,
      order: 1000,
      githubUrl: 'https://github.com/PratikK1405',
    },
  });

  console.log('Database seeded successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
