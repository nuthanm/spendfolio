"use client";

import {
  BLOOD_GROUPS,
  CHILD_DOCUMENTS,
  DELIVERY_TYPES,
  NAKSHATRAS,
  RASHIS,
  formatAge,
  newId,
  type ChildDetails,
  type GrowthEntry,
} from "@/lib/baby";
import { todayIsoDate } from "@/lib/dates";
import { Field, NumInput, Section } from "@/components/baby/ui";

type Props = {
  details: ChildDetails;
  onChange: (updater: (prev: ChildDetails) => ChildDetails) => void;
};

function Select({
  value,
  options,
  onChange,
  placeholder = "Not set",
}: {
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

export function ProfileTab({ details, onChange }: Props) {
  function set<K extends keyof ChildDetails>(key: K, value: ChildDetails[K]) {
    onChange((prev) => ({ ...prev, [key]: value }));
  }
  function text(key: keyof ChildDetails, placeholder = "", type = "text") {
    return (
      <input
        className="field"
        type={type}
        placeholder={placeholder}
        value={String(details[key] ?? "")}
        onChange={(e) => set(key, e.target.value as never)}
      />
    );
  }

  const latest: GrowthEntry | undefined = details.growth[details.growth.length - 1];

  /** Current weight / height edit the latest measurement, creating one for today if none exists. */
  function setCurrent(patch: Partial<GrowthEntry>) {
    onChange((prev) => {
      const growth = [...prev.growth];
      const last = growth[growth.length - 1];
      if (last) growth[growth.length - 1] = { ...last, ...patch };
      else growth.push({ id: newId(), date: todayIsoDate(), weightKg: null, heightCm: null, ...patch });
      return { ...prev, growth };
    });
  }

  return (
    <div className="space-y-6">
      <Section title="Identity" description={details.dob ? formatAge(details.dob) : "Add the date of birth so every plan can count the years left."}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Name (if set)">{text("name", "Baby")}</Field>
          <Field label="Boy or girl">
            <select className="field" value={details.gender} onChange={(e) => set("gender", e.target.value)}>
              <option value="">Not set</option>
              <option value="boy">Boy</option>
              <option value="girl">Girl</option>
            </select>
          </Field>
          <Field label="Date of birth">{text("dob", "", "date")}</Field>
          <Field label="Time of birth">{text("birthTime", "", "time")}</Field>
        </div>
      </Section>

      <Section title="Nakshatra & Rashi" description="Used for naming and horoscope. Pada and lagna help the astrologer.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Nakshatra (birth star)">
            <Select value={details.nakshatra} options={NAKSHATRAS} onChange={(v) => set("nakshatra", v)} />
          </Field>
          <Field label="Pada">
            <Select value={details.nakshatraPada} options={["1", "2", "3", "4"]} onChange={(v) => set("nakshatraPada", v)} />
          </Field>
          <Field label="Rashi (moon sign)">
            <Select value={details.rashi} options={RASHIS} onChange={(v) => set("rashi", v)} />
          </Field>
          <Field label="Lagna (ascendant)">
            <Select value={details.lagna} options={RASHIS} onChange={(v) => set("lagna", v)} />
          </Field>
          <Field label="Gotra">{text("gotra")}</Field>
        </div>
      </Section>

      <Section title="Birth measurements & health" description="Birth figures stay fixed; current weight and height update the growth log.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Blood group">
            <Select value={details.bloodGroup} options={BLOOD_GROUPS} onChange={(v) => set("bloodGroup", v)} />
          </Field>
          <Field label="Birth weight">
            <NumInput value={details.birthWeightKg} suffix="kg" onChange={(v) => set("birthWeightKg", v)} />
          </Field>
          <Field label="Birth length (height)">
            <NumInput value={details.birthLengthCm} suffix="cm" onChange={(v) => set("birthLengthCm", v)} />
          </Field>
          <Field label="Head circumference at birth">
            <NumInput value={details.headCircumferenceCm} suffix="cm" onChange={(v) => set("headCircumferenceCm", v)} />
          </Field>
          <Field label="Delivery type">
            <Select value={details.deliveryType} options={DELIVERY_TYPES} onChange={(v) => set("deliveryType", v)} />
          </Field>
          <Field label="Current weight">
            <NumInput value={latest?.weightKg ?? null} suffix="kg" onChange={(v) => setCurrent({ weightKg: v })} />
          </Field>
          <Field label="Current height">
            <NumInput value={latest?.heightCm ?? null} suffix="cm" onChange={(v) => setCurrent({ heightCm: v })} />
          </Field>
          <Field label="Measured on">
            <input
              className="field"
              type="date"
              value={latest?.date ?? ""}
              onChange={(e) => e.target.value && setCurrent({ date: e.target.value })}
            />
          </Field>
        </div>
      </Section>

      <Section title="Place of birth">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Place of birth (city)">{text("placeOfBirth")}</Field>
          <Field label="Hospital name">{text("hospitalName")}</Field>
          <Field label="Hospital location / address">{text("hospitalLocation")}</Field>
          <Field label="Delivering doctor">{text("doctorName")}</Field>
        </div>
      </Section>

      <Section title="Care & medical">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Paediatrician">{text("paediatricianName")}</Field>
          <Field label="Paediatrician phone">{text("paediatricianPhone", "", "tel")}</Field>
          <Field label="Allergies">{text("allergies", "None known")}</Field>
          <Field label="Medical notes">{text("medicalNotes", "Conditions, medicines")}</Field>
        </div>
      </Section>

      <Section title="Documents" description="Tick what is done so nothing is missed for school admission, passport, or insurance.">
        <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
          <Field label="Birth certificate number">{text("birthCertificateNo")}</Field>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {CHILD_DOCUMENTS.map((doc) => {
              const done = details.documents.includes(doc.id);
              return (
                <label
                  key={doc.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line/70 bg-white/40 px-3 text-sm text-ink hover:bg-white/60"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={done}
                    onChange={(e) =>
                      set(
                        "documents",
                        e.target.checked
                          ? [...details.documents, doc.id]
                          : details.documents.filter((d) => d !== doc.id),
                      )
                    }
                  />
                  {doc.label}
                </label>
              );
            })}
          </div>
        </div>
      </Section>
    </div>
  );
}
