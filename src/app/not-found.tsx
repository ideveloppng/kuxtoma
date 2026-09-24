import Link from 'next/link';
import ThemedLogo from '../components/ThemedLogo';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-soft px-6">
      <div className="w-full max-w-md rounded-ui border border-hairline bg-page p-10 text-center">
        <Link href="/" aria-label="Kuxtoma home" className="mb-8 inline-block">
          <ThemedLogo kind="logo" className="h-7 w-auto object-contain" />
        </Link>
        <p className="field-label mb-3">Error 404</p>
        <h1 className="mb-4 text-2xl font-medium tracking-tight text-ink">Page not found</h1>
        <p className="mb-6 text-sm leading-relaxed text-muted">
          The page you are looking for does not exist or has moved.
        </p>
        <Link href="/" className="btn btn-primary btn-md">
          <span className="btn-label">Back to home</span>
        </Link>
      </div>
    </main>
  );
}
