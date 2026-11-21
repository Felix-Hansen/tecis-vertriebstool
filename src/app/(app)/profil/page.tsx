import { signOut } from "@/app/(auth)/login/actions";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Reveal } from "@/components/motion";
import { Avatar, Button, Card, Field, Input, PageHeader, SectionTitle } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getConfig, getVisibleProfiles } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { promille } from "@/lib/format";
import { funnelSteps, resolveFunnel } from "@/lib/funnel";
import { changePassword, saveProfile } from "./actions";

export const metadata = { title: "Profil" };

export default async function ProfilPage() {
  const { profile } = await getSession();
  const config = await getConfig();
  const level = config.levels.find((l) => l.id === profile.career_level_id);
  const manager = (await getVisibleProfiles()).find((p) => p.id === profile.manager_id);
  const funnel = resolveFunnel(config.org.default_funnel, profile.funnel);
  const steps = funnelSteps(config.activityTypes);

  return (
    <div>
      <PageHeader eyebrow="Deine Angaben" title="Profil" />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <Card className="h-full">
            <Avatar name={profile.full_name} size="lg" />
            <p className="mt-5 text-3xl font-semibold tracking-tight text-navy-800">{profile.full_name}</p>
            <p className="text-muted">{profile.email}</p>
            <dl className="mt-7 space-y-4 text-[15px]">
              {[
                ["Karrierestufe", level ? `${level.name} · ${promille(level.provision_rate)}` : "–"],
                ["Führungskraft", manager?.full_name ?? "–"],
                ["Tätigkeitsbeginn", formatDate(profile.start_date)],
                ["Bewertungszeitraum seit", formatDate(profile.level_since)],
                ["Organisation", config.org.name],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line pb-3">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-sm leading-relaxed text-muted">Stufe und Zuordnung ändert die Administration.</p>
            <form action={signOut} className="mt-6">
              <Button variant="secondary">Abmelden</Button>
            </form>
          </Card>
        </Reveal>

        <div className="space-y-4">
          <Reveal delay={90}>
            <Card>
              <SectionTitle hint="Aus diesen Werten berechnet die Planung deine Gesprächsziele. Je ehrlicher, desto hilfreicher.">
                Meine Quoten
              </SectionTitle>
              <ActionForm action={saveProfile}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name" className="sm:col-span-2">
                    <Input name="full_name" required defaultValue={profile.full_name} />
                  </Field>
                  <Field label="Ø Volumen je Abschluss" className="sm:col-span-2">
                    <Input name="avg_volume" inputMode="numeric" required defaultValue={funnel.avg_volume} className="tabular" />
                  </Field>
                  {steps.map((s, i) => (
                    <Field
                      key={s.key}
                      label={`${s.name} → ${steps[i + 1]?.name ?? "Abschluss"}`}
                      hint="Wie viel Prozent führen zum nächsten Schritt?"
                    >
                      <Input name={`rate_${s.key}`} type="number" min={5} max={100} step={5} defaultValue={Math.round(Number(funnel.rates[s.key] ?? 0.5) * 100)} className="tabular" />
                    </Field>
                  ))}
                </div>
                <div className="mt-6">
                  <SubmitButton>Speichern</SubmitButton>
                </div>
              </ActionForm>
            </Card>
          </Reveal>
          <Reveal delay={160}>
            <Card>
              <SectionTitle>Passwort ändern</SectionTitle>
              <ActionForm action={changePassword} resetOnSuccess>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Neues Passwort" hint="Mindestens 10 Zeichen.">
                    <Input name="password" type="password" autoComplete="new-password" required minLength={10} />
                  </Field>
                  <Field label="Wiederholen">
                    <Input name="password_repeat" type="password" autoComplete="new-password" required minLength={10} />
                  </Field>
                </div>
                <div className="mt-6">
                  <SubmitButton variant="secondary">Passwort ändern</SubmitButton>
                </div>
              </ActionForm>
            </Card>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
