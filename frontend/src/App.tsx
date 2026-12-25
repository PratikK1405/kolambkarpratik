import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteShell } from './components/layout/SiteShell';
import { HomePage } from './pages/HomePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { AboutPage } from './pages/AboutPage';
import { BlogPage } from './pages/BlogPage';
import { BlogPostPage } from './pages/BlogPostPage';
import { ContactPage } from './pages/ContactPage';
import { ErrorPage, NotFoundPage } from './pages/NotFoundPage';
import { Spinner } from './components/ui/Feedback';

const AdminLoginPage = lazy(() =>
  import('./pages/admin/LoginPage').then((module) => ({ default: module.AdminLoginPage })),
);
const AdminLayout = lazy(() =>
  import('./pages/admin/AdminLayout').then((module) => ({ default: module.AdminLayout })),
);
const DashboardPage = lazy(() =>
  import('./pages/admin/DashboardPage').then((module) => ({ default: module.DashboardPage })),
);
const ProjectsAdminPage = lazy(() =>
  import('./pages/admin/ProjectsAdminPage').then((module) => ({ default: module.ProjectsAdminPage })),
);
const MessagesAdminPage = lazy(() =>
  import('./pages/admin/MessagesAdminPage').then((module) => ({ default: module.MessagesAdminPage })),
);
const ProfileAdminPage = lazy(() =>
  import('./pages/admin/ProfileAdminPage').then((module) => ({ default: module.ProfileAdminPage })),
);
const SettingsAdminPage = lazy(() =>
  import('./pages/admin/SettingsAdminPage').then((module) => ({ default: module.SettingsAdminPage })),
);
const AuditAdminPage = lazy(() =>
  import('./pages/admin/AuditAdminPage').then((module) => ({ default: module.AuditAdminPage })),
);
const ContentAdminPages = lazy(() =>
  import('./pages/admin/ContentAdminPages').then((module) => ({ default: module.ContentAdminRouter })),
);

function AdminFallback() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <Spinner label="Loading admin…" />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<AdminFallback />}>
      <Routes>
        <Route element={<SiteShell />} errorElement={<ErrorPage />}>
          <Route index element={<HomePage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:slug" element={<ProjectDetailPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="blog" element={<BlogPage />} />
          <Route path="blog/:slug" element={<BlogPostPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/admin/login" element={<AdminLoginPage />} errorElement={<ErrorPage />} />
        <Route path="/admin" element={<AdminLayout />} errorElement={<ErrorPage />}>
          <Route index element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsAdminPage />} />
          <Route path="blog" element={<ContentAdminPages kind="blog" />} />
          <Route path="experience" element={<ContentAdminPages kind="experience" />} />
          <Route path="education" element={<ContentAdminPages kind="education" />} />
          <Route path="certifications" element={<ContentAdminPages kind="certifications" />} />
          <Route path="skills" element={<ContentAdminPages kind="skills" />} />
          <Route path="testimonials" element={<ContentAdminPages kind="testimonials" />} />
          <Route path="social-links" element={<ContentAdminPages kind="social-links" />} />
          <Route path="profile" element={<ProfileAdminPage />} />
          <Route path="settings" element={<SettingsAdminPage />} />
          <Route path="messages" element={<MessagesAdminPage />} />
          <Route path="audit" element={<AuditAdminPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
