import Button from '../components/Button';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="container-page flex flex-col items-center py-28 text-center">
      <p className="font-heading text-7xl font-extrabold text-gradient">404</p>
      <h1 className="mt-4 text-3xl font-bold">This room is empty</h1>
      <p className="mt-3 max-w-md text-navy-500">The page you’re looking for doesn’t exist or has moved.</p>
      <div className="mt-8 flex gap-3">
        <Button to="/">Go home</Button>
        <Button to="/discover" variant="outline">
          Find roommates
        </Button>
      </div>
    </div>
  );
}
