export interface ExperienceItem {
  id: string
  role: string
  company: string
  period: string
  description: string
  badges: string[]
}

export interface ProjectItem {
  id: string
  name: string
  category: 'ml' | 'iot' | 'web'
  tag: string
  description: string
  metric: string
  badges: string[]
  githubUrl?: string
  liveUrl?: string
}

export interface SkillCategoryItem {
  title: string
  icon: string
  skills: string[]
}

export interface EducationItem {
  degree: string
  institution: string
  period: string
  score: string
}

export interface CertificationItem {
  name: string
  issuer: string
  year: string
  description: string
}
