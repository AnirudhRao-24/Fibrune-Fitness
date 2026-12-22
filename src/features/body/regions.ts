const mapping: Record<string, RegExp> = {
  chest: /Pectoralis|Subclavius/,
  shoulders:
    /Deltoid|SerratusAnterior|Infraspinatus|Supraspinatus|Subscapularis|TeresMinor/,
  triceps: /TricepsBrachii|Anconeus/,
  biceps: /BicepsBrachii|^Brachialis|Coracobrachialis/,
  forearms:
    /Brachioradialis|Carpi|Pronator|Supinator|PalmarisLongus|ExtensorDigitorum_|ExtensorIndicis|ExtensorDigitiMinimi|AbductorPollicisLongus|FlexorDigitorumProfundus|FlexorDigitorumSuperficialis|PollicisLongus/,
  abdominals:
    /RectusAbdominis|TransversusAbdominis|ExternalOblique|InternalOblique/,
  quadriceps: /Vastus|RectusFemoris/,
  hamstrings: /Semimembranosus|Semitendinosus|BicepsFemoris/,
  glutes: /GluteusMaximus/,
  abductors: /GluteusMedius|GluteusMinimus|TensorFasciaeLatae/,
  adductors: /^Adductor(Brevis|Longus|Magnus|Minimus)|Gracilis|Pectineus/,
  calves: /Gastrocnemius|Soleus|Plantaris/,
  lats: /LatissimusDorsi|TeresMajor/,
  traps: /Trapezius/,
  "middle back":
    /Rhomboid|IliocostalisThoracis|SpinalisThoracis|ThoracicRotator|LongissimusThoracis|SemispinalisThoracis/,
  "lower back": /Lumborum|Multifidus|LumbarRotator/,
  neck: /Sternocleidomastoid|Scalenus|Splenius|Capitis|Cervicis|CervicalRotator|Platysma|LongusColli|LevatorScapulae/,
};

const gymNames: Record<string, string> = {
  chest: "Chest",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  abdominals: "Abs",
  lats: "Lats",
  traps: "Traps",
  "middle back": "Mid back",
  "lower back": "Lower back",
  glutes: "Glutes",
  quadriceps: "Quads",
  hamstrings: "Hamstrings",
  calves: "Calves",
  neck: "Neck",
  adductors: "Inner thighs",
  abductors: "Outer hips",
};

export const gymRegions = Object.keys(gymNames);

export type MuscleSelection = { region: string; side?: string };
export const backMuscles = new Set(["lats", "traps", "middle back", "lower back", "triceps", "glutes", "hamstrings", "calves"]);

export function muscleLabel(region: string) {
  return gymNames[region] ?? region;
}

export function muscleSearchText(regions: string[]) {
  return regions.flatMap((region) => [region, muscleLabel(region)]).join(" ");
}

export function describe(raw: string) {
  const side = raw.endsWith("_SX")
    ? "Left"
    : raw.endsWith("_DX")
      ? "Right"
      : "";
  const region = Object.keys(mapping).find((key) => mapping[key].test(raw));
  return { side, region };
}
