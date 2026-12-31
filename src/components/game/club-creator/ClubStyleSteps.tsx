import { Chips } from "@/components/game/creation-parts";
import { RangeField } from "@/components/game/RangeField";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { CREST_EMBLEMS, CREST_PATTERNS, CREST_SHAPES, KIT_PATTERNS } from "@/game/crest-options";
import type { ChantKind, RoofKind } from "@/game/customStyle";
import type { ClubCreationText } from "@/i18n/club-creation-messages";
import { clubStyleMessages } from "@/i18n/club-style-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import type { MyClub } from "@/lib/myClub";

const ROOFS: RoofKind[] = ["aberto", "parcial", "total"];
const CHANTS: ChantKind[] = ["carnaval", "operario", "epico", "silencioso"];

export type ClubPart = "crest" | "kit" | "home";

/** Crest, kit, stadium and fans. Every change shows at once in the preview. */
export function ClubStyleSteps({
  part,
  club,
  text,
  onChange,
}: {
  part: ClubPart;
  club: MyClub;
  text: ClubCreationText;
  onChange: (patch: Partial<MyClub>) => void;
}) {
  const { lang } = useT();
  const names = clubStyleMessages(lang);
  const colour = (label: string, value: string, pick: (value: string) => void) => (
    <Field label={label}>
      <Input
        type="color"
        className="h-12 cursor-pointer p-1"
        value={value}
        onChange={(event) => pick(event.target.value)}
      />
    </Field>
  );
  if (part === "crest") {
    const setCrest = (patch: Partial<MyClub["crest"]>) =>
      onChange({ crest: { ...club.crest, ...patch } });
    return (
      <>
        <div className="creation-pair">
          {colour(text.primary, club.primary, (primary) => onChange({ primary }))}
          {colour(text.secondary, club.secondary, (secondary) => onChange({ secondary }))}
        </div>
        <Chips
          label={text.shape}
          value={club.crest.shape}
          onChange={(shape) => setCrest({ shape })}
          options={CREST_SHAPES.map((id) => ({ id, label: names[`shape_${id}`] }))}
        />
        <Chips
          label={text.crestPattern}
          value={club.crest.pattern}
          onChange={(pattern) => setCrest({ pattern })}
          options={CREST_PATTERNS.map((id) => ({ id, label: names[`crest_${id}`] }))}
        />
        <Chips
          label={text.emblem}
          value={club.crest.emblem}
          onChange={(emblem) => setCrest({ emblem })}
          options={CREST_EMBLEMS.map((id) => ({ id, label: names[`emblem_${id}`] }))}
        />
      </>
    );
  }
  if (part === "kit") {
    const setKit = (patch: Partial<MyClub["kit"]>) => onChange({ kit: { ...club.kit, ...patch } });
    return (
      <>
        <Chips
          label={text.kitPattern}
          value={club.kit.pattern}
          onChange={(pattern) => setKit({ pattern })}
          options={KIT_PATTERNS.map((id) => ({ id, label: names[`kit_${id}`] }))}
        />
        <div className="creation-pair">
          {colour(text.shorts, club.kit.shorts, (shorts) => setKit({ shorts }))}
          {colour(text.socks, club.kit.socks, (socks) => setKit({ socks }))}
          {colour(text.awayBase, club.kit.awayBase, (awayBase) => setKit({ awayBase }))}
          {colour(text.awayDetail, club.kit.awayDetail, (awayDetail) => setKit({ awayDetail }))}
        </div>
      </>
    );
  }
  const setStadium = (patch: Partial<MyClub["stadium"]>) =>
    onChange({ stadium: { ...club.stadium, ...patch } });
  const setFans = (patch: Partial<MyClub["fans"]>) =>
    onChange({ fans: { ...club.fans, ...patch } });
  return (
    <>
      <Field label={text.stadiumName}>
        <Input
          value={club.stadium.name}
          onChange={(event) => setStadium({ name: event.target.value })}
        />
      </Field>
      <RangeField
        label={text.capacity}
        text={fillMessage(text.seats, {
          n: club.stadium.capacity.toLocaleString(featureMessageLanguage(lang)),
        })}
        min={8000}
        max={90000}
        step={1000}
        value={club.stadium.capacity}
        onChange={(capacity) => setStadium({ capacity })}
      />
      <Chips
        label={text.roof}
        value={club.stadium.roof}
        onChange={(roof) => setStadium({ roof })}
        options={ROOFS.map((id) => ({ id, label: text[`roof_${id}`] }))}
      />
      <Chips
        label={text.fans}
        value={club.fans.size}
        onChange={(size) => setFans({ size })}
        options={[text.fans0, text.fans1, text.fans2].map((label, id) => ({ id, label }))}
      />
      <Chips
        label={text.chant}
        value={club.fans.chant}
        onChange={(chant) => setFans({ chant })}
        options={CHANTS.map((id) => ({
          id,
          label: text[`chant_${id}`],
          hint: text[`chant_${id}Hint`],
        }))}
      />
      <div className="creation-pair">
        {colour(text.seatColor, club.stadium.seatColor, (seatColor) => setStadium({ seatColor }))}
        {colour(text.flagA, club.fans.flagA, (flagA) => setFans({ flagA }))}
        {colour(text.flagB, club.fans.flagB, (flagB) => setFans({ flagB }))}
      </div>
    </>
  );
}
