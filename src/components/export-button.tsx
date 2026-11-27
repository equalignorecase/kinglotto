import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ExportButton({ href }: { href: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} download>
        <Download className="size-4" /> ส่งออก CSV
      </a>
    </Button>
  );
}
