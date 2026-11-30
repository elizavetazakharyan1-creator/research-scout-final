import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LogOut, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/lib/research/store";
import { useSession } from "@/lib/auth/session";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Account settings — Research Scout" },
      { name: "description", content: "Manage your Research Scout profile and session." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const w = useWorkspace();
  const { signOut } = useSession();
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (w.profile?.display_name !== undefined) {
      setDisplayName(w.profile.display_name);
    }
  }, [w.profile?.display_name]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await w.updateProfile(displayName);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <Link to="/my-research" className="font-mono text-xs text-muted-foreground hover:text-primary">
        ← Back to My Research
      </Link>
      <h1 className="mt-4 text-4xl font-semibold">Settings</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Manage your researcher profile for your private workspace.
      </p>

      <form onSubmit={(e) => void save(e)} className="mt-8 space-y-5 rounded-2xl border border-border bg-card p-6 shadow-soft">
        <div>
          <label className="block text-sm font-medium">
            Email
            <Input value={w.user?.email ?? ""} disabled className="mt-2 bg-muted" />
          </label>
        </div>
        <div>
          <label className="block text-sm font-medium">
            Display name
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              className="mt-2"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving…" : "Save profile"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void signOut()}
          >
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </form>
    </div>
  );
}
