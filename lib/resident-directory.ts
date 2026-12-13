export const residents = [
  { slug: "wren", name: "Wren" },
  { slug: "lantern", name: "Lantern" },
  { slug: "sage", name: "Sage" },
  { slug: "tally", name: "Tally", agentId: "cmxlnqn110009ncf9qtbmanbm" },
  { slug: "moss", name: "Moss", agentId: "cmxlnr63f000encf9jtuw2kn4" },
] as const;

export type ResidentSlug = (typeof residents)[number]["slug"];

export function isResidentSlug(value: unknown): value is ResidentSlug {
  return residents.some(({ slug }) => slug === value);
}
