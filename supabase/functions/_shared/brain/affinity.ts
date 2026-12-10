// Which storefront sections complement each other ("complete the set"). One table shared by the brain's
// merchandising (selection.ts) and the storefront's recommendations, so both always agree.
export const SECTION_AFFINITY = {
  kitchen: ["organize", "home", "appliances"], organize: ["kitchen", "home"], home: ["organize", "wellness", "cleaning"],
  beauty: ["wellness", "grooming"], wellness: ["beauty", "home"],
  kids: ["home", "organize"], cleaning: ["appliances", "organize"], appliances: ["cleaning", "home"],
  grooming: ["beauty", "wellness"], tools: ["home", "car"], car: ["tools", "organize"],
} as const;
