import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/equipment")({
  beforeLoad: () => {
    throw redirect({ to: "/rent" });
  },
});
