import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";

export function NotFoundPage() {
  return (
    <>
      <h1 id="page-title">Page not found</h1>
      <Button asChild variant="outline">
        <Link to={routes.home.path}>Return home</Link>
      </Button>
    </>
  );
}
