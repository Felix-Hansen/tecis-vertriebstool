import { ArrowRight, EyeOff, Pencil, Plus, Sparkles, Star, Users } from "lucide-react";
import { Modal } from "@/components/forms";
import { GoalArt, goalCategory, GoalIcon } from "@/components/goal-art";
import { Reveal } from "@/components/motion";
import { Badge, EmptyState, LinkButton, PageHeader, Progress } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { eur } from "@/lib/format";
import { withImages, type GoalWithImage } from "@/lib/goal-images";
import { setNorthStar } from "./actions";
import { GoalForm } from "./goal-form";

export const metadata = { title: "Meine Vision" };

const PRIORITY = { 1: "Herzensziel", 2: "Wichtig", 3: "Schön zu haben" } as Record<number, string>;

function GoalImage({ goal, className }: { goal: GoalWithImage; className?: string }) {
  if (goal.image_src) {
    return (
      <div className={`relative ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={goal.image_src} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
        {goal.image_credit && (
          <span className="absolute right-3 bottom-3 rounded-full bg-black/45 px-2 py-0.5 text-[10px] text-white backdrop-blur">{goal.image_credit}</span>
        )}
      </div>
    );
  }
  return <GoalArt seed={goal.motif} className={className} />;
}

export default async function VisionPage() {
  const { supabase, userId } = await getSession();
  const { data } = await supabase
    .from("vision_goals")
    .select("*")
    .eq("user_id", userId)
    .order("is_north_star", { ascending: false })
    .order("priority")
    .order("created_at");
  const goals = await withImages(supabase, data ?? []);
  const star = goals.find((g) => g.is_north_star);
  const others = goals.filter((g) => !g.is_north_star);

  const newGoal = (
    <Modal
      trigger={
        <>
          <Plus className="size-4" /> Neues Ziel
        </>
      }
      title="Ein neues Ziel"
      description="Nimm dir einen Moment. Je klarer das Bild, desto stärker trägt es dich."
      wide
    >
      <GoalForm userId={userId} firstGoal={goals.length === 0} />
    </Modal>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Wofür du das alles machst"
        title="Meine Vision"
        lead="Deine Ziele gehören dir. Du entscheidest, was du festhältst – und was du davon teilst."
        actions={newGoal}
      />

      {goals.length === 0 && (
        <EmptyState
          icon={<Sparkles className="size-5" />}
          title="Hier beginnt dein Warum"
          text="Was soll in deinem Leben möglich werden? Ein Zuhause, mehr Zeit, eine Reise, ein eigenes Team – halte fest, was dich antreibt."
          action={newGoal}
        />
      )}

      {star && (
        <section className="tile tile-lg relative animate-rise overflow-hidden rounded-[2rem] bg-navy-800 text-white [animation-delay:100ms]">
          <div className="grid lg:grid-cols-[1.2fr_1fr]">
            <div className="relative p-7 sm:p-10 lg:p-12">
              <p className="flex items-center gap-2 text-sm font-medium text-lime-500">
                <Star className="size-4 animate-twinkle fill-lime-500" /> Mein Leitstern
              </p>
              <h2 className="mt-4 font-display text-4xl leading-[1.05] sm:text-6xl">{star.title}</h2>
              {star.meaning && (
                <p className="mt-5 max-w-xl text-xl leading-snug font-medium text-white/70 sm:text-2xl">{star.meaning}</p>
              )}
              {star.description && <p className="mt-4 max-w-xl leading-relaxed text-white/70">{star.description}</p>}
              <div className="mt-8 flex flex-wrap items-center gap-2">
                <Badge tone="onNavy">
                  <GoalIcon category={star.category} className="size-3.5" /> {goalCategory(star.category).label}
                </Badge>
                {star.target_date && <Badge tone="onNavy">bis {formatDate(star.target_date)}</Badge>}
                {star.target_amount !== null && <Badge tone="onNavy">{eur(star.target_amount)}</Badge>}
                <Badge tone="onNavy">
                  {star.shared_with_upline ? <Users className="size-3.5" /> : <EyeOff className="size-3.5" />}
                  {star.shared_with_upline ? "Mit Führungskraft geteilt" : "Privat"}
                </Badge>
              </div>
              <div className="mt-8 max-w-xl">
                <div className="mb-2 flex justify-between text-sm text-white/70">
                  <span>Mein Weg dorthin</span>
                  <span className="tabular text-white">{star.progress_pct} %</span>
                </div>
                <Progress value={star.progress_pct / 100} tone="lime" onNavy label="Fortschritt" />
              </div>
              <div className="mt-8 flex flex-wrap gap-2">
                <LinkButton href="/karriere" variant="accent">
                  Was bringt mich dorthin? <ArrowRight className="size-4" />
                </LinkButton>
                <Modal
                  trigger={
                    <>
                      <Pencil className="size-4" /> Bearbeiten
                    </>
                  }
                  title="Ziel bearbeiten"
                  variant="onNavy"
                  wide
                >
                  <GoalForm goal={star} userId={userId} />
                </Modal>
              </div>
            </div>
            <GoalImage goal={star} className="h-64 w-full lg:h-full lg:min-h-[30rem]" />
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-6 font-display text-3xl text-navy-800 sm:text-4xl">{star ? "Weitere Ziele" : "Meine Ziele"}</h2>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {others.map((goal, i) => (
              <Reveal key={goal.id} delay={i * 80} as="article">
                <div className="card-hover flex h-full flex-col overflow-hidden rounded-(--radius-card) bg-surface">
                  <div className="relative">
                    <GoalImage goal={goal} className="h-48 w-full" />
                    <span className="absolute top-3 left-3">
                      <Badge tone={goal.status === "erreicht" ? "lime" : "navy"}>
                        <GoalIcon category={goal.category} className="size-3.5" />
                        {goal.status === "erreicht" ? "Erreicht" : goal.status === "pausiert" ? "Pausiert" : goalCategory(goal.category).label}
                      </Badge>
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-2xl leading-tight text-navy-800">{goal.title}</h3>
                    {goal.meaning && <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-muted">{goal.meaning}</p>}
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      <Badge>{PRIORITY[goal.priority]}</Badge>
                      {goal.target_date && <Badge>bis {formatDate(goal.target_date)}</Badge>}
                      {goal.target_amount !== null && <Badge>{eur(goal.target_amount)}</Badge>}
                      <Badge tone={goal.shared_with_upline ? "sky" : "neutral"}>
                        {goal.shared_with_upline ? <Users className="size-3" /> : <EyeOff className="size-3" />}
                        {goal.shared_with_upline ? "Geteilt" : "Privat"}
                      </Badge>
                    </div>
                    <div className="mt-auto pt-5">
                      <div className="mb-1.5 flex justify-between text-xs text-muted">
                        <span>Fortschritt</span>
                        <span className="tabular">{goal.progress_pct} %</span>
                      </div>
                      <Progress value={goal.progress_pct / 100} tone="sky" size="sm" label="Fortschritt" />
                      <div className="mt-4 flex items-center justify-between">
                        <form action={setNorthStar}>
                          <input type="hidden" name="id" value={goal.id} />
                          <button type="submit" className="flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:text-sky-500">
                            <Star className="size-4" /> Als Leitstern
                          </button>
                        </form>
                        <Modal
                          trigger={
                            <>
                              <Pencil className="size-4" /> Bearbeiten
                            </>
                          }
                          title="Ziel bearbeiten"
                          variant="ghost"
                          size="sm"
                          wide
                        >
                          <GoalForm goal={goal} userId={userId} />
                        </Modal>
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
