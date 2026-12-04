import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background text-foreground p-4">
      <h1 className="text-4xl font-bold mb-2">404 - Page Not Found</h1>
      <p className="text-muted-foreground mb-6">The page you are looking for does not exist.</p>
      <div className="flex items-center gap-3">
        <Link to="/">
          <Button variant="outline">Back to Website</Button>
        </Link>
        <Link to="/dashboard">
          <Button>View Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}

