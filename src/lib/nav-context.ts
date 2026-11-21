import "server-only";
import { cache } from "react";
import type { NavContext } from "@/components/nav";
import { getSession } from "@/lib/auth";
import { getConfig, getTeam } from "@/lib/data";

export const getNavContext = cache(async (): Promise<NavContext> => {
  const { supabase, userId, profile } = await getSession();
  const [{ levels }, team, northStar, openTasks] = await Promise.all([
    getConfig(),
    getTeam(),
    supabase.from("vision_goals").select("title").eq("user_id", userId).eq("is_north_star", true).maybeSingle(),
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("user_id", userId).neq("status", "erledigt"),
  ]);
  return {
    name: profile.full_name,
    levelName: levels.find((l) => l.id === profile.career_level_id)?.name ?? "Noch keine Stufe",
    hasTeam: team.downline.length > 0,
    isAdmin: profile.is_admin,
    northStar: northStar.data?.title ?? null,
    openTasks: openTasks.count ?? 0,
  };
});
