import { EmptyState } from "@components/empty-state";
import { SearchIcon } from "@components/icons";
import { ButtonLink } from "@components/ui";

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchIcon}
      size="lg"
      title="Page not found"
      text="It was moved or deleted, or the link has a typo."
    >
      <ButtonLink href="/overview">Open Overview</ButtonLink>
    </EmptyState>
  );
}
