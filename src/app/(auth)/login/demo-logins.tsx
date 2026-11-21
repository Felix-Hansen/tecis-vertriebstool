"use client";

// Nur sichtbar, wenn NEXT_PUBLIC_DEMO=1 gesetzt ist (Vorführung mit erfundenen Demo-Daten).

const accounts = [
  { label: "Führungskraft + Admin", name: "Katharina Brandt", email: "leitung@kompass.example" },
  { label: "Teamleiter", name: "Jonas Weber", email: "teamleiter@kompass.example" },
  { label: "Seniorberaterin", name: "Lena Hoffmann", email: "beraterin@kompass.example" },
  { label: "Trainee", name: "Ben Schulz", email: "trainee@kompass.example" },
];

const PASSWORD = "Kompass-Demo-2026";

export function DemoLogins() {
  const fill = (email: string) => {
    const form = document.querySelector("form");
    const set = (name: string, value: string) => {
      const input = form?.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      if (input) input.value = value;
    };
    set("email", email);
    set("password", PASSWORD);
    form?.requestSubmit();
  };

  return (
    <div className="mt-10 animate-fade rounded-3xl bg-sand-200 p-5 [animation-delay:500ms]">
      <p className="text-sm font-medium text-navy-800">Demo-Zugänge</p>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Erfundene Personen und Zahlen. Ein Klick meldet dich in der jeweiligen Rolle an.
      </p>
      <div className="mt-4 grid gap-2">
        {accounts.map((a) => (
          <button
            key={a.email}
            type="button"
            onClick={() => fill(a.email)}
            className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 text-left text-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-(--shadow-card)"
          >
            <span>
              <span className="block font-medium text-navy-800">{a.name}</span>
              <span className="block text-xs text-muted">{a.label}</span>
            </span>
            <span className="text-xs text-sky-500">Anmelden</span>
          </button>
        ))}
      </div>
    </div>
  );
}
