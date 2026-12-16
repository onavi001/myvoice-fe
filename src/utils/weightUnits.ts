/** Kilos en una libra (definición exacta). */
export const KG_PER_LB = 0.45359237;

export type WeightUnit = "kg" | "lb";

/** Peso en kg, para comparar registros guardados en unidades distintas. */
export function weightInKg(weight: number, unit: string | undefined): number {
  return unit === "lb" ? weight * KG_PER_LB : weight;
}

/** Convierte un peso a otra unidad, redondeado a un decimal. */
export function convertWeight(weight: number, from: string | undefined, to: WeightUnit): number {
  const kg = weightInKg(weight, from);
  const converted = to === "lb" ? kg / KG_PER_LB : kg;
  return Math.round(converted * 10) / 10;
}
