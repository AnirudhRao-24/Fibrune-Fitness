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

export function describe(raw: string) {
  const side = raw.endsWith("_SX")
    ? "Left"
    : raw.endsWith("_DX")
      ? "Right"
      : "";
  const name = raw
    .replace(/_(DX|SX)$/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/ Of /g, " of ");
  const region = Object.keys(mapping).find((key) => mapping[key].test(raw));
  return { name, side, region };
}
