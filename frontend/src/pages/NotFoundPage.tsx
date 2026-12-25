import { Link, useRouteError } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta';
import { Button } from '../components/ui/Button';
import { Container } from '../components/ui/Section';

export function NotFoundPage() {
  usePageMeta('Page not found | Pratik Kolambkar');
  return (
    <div className="pt-40 pb-24">
      <Container>
        <p className="text-meta-style uppercase text-link">Error 404</p>
        <h1 className="rx-display mt-3 text-heading">This page took a detour.</h1>
        <p className="mt-4 max-w-[46ch] text-base text-foreground">
          The page you asked for does not exist or has moved. Use the links below to get back on track.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button to="/" variant="accent">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back home
          </Button>
          <Button to="/projects" variant="outline">
            View work
          </Button>
        </div>
      </Container>
    </div>
  );
}

export function ErrorPage() {
  const error = useRouteError() as { status?: number; statusText?: string } | undefined;
  const notFound = error?.status === 404;
  usePageMeta(notFound ? 'Page not found | Pratik Kolambkar' : 'Something went wrong | Pratik Kolambkar');
  return (
    <div className="pt-40 pb-24">
      <Container>
        <p className="text-meta-style uppercase text-link">{notFound ? 'Error 404' : 'Unexpected error'}</p>
        <h1 className="rx-display mt-3 text-heading">
          {notFound ? 'This page took a detour.' : 'Something went wrong.'}
        </h1>
        <p className="mt-4 max-w-[46ch] text-base text-foreground">
          {notFound
            ? 'The page you asked for does not exist or has moved.'
            : 'The page could not be displayed. Try again, or return home.'}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {!notFound && (
            <Button variant="outline" onClick={() => window.location.reload()}>
              Try again
            </Button>
          )}
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-medium text-on-fill hover:bg-primary-hover"
          >
            Back home
          </Link>
        </div>
      </Container>
    </div>
  );
}
