import type { IExercise } from "../models/Exercise";

/** Ejercicio conocido con valores de partida razonables para alguien que empieza. */
export type CatalogExercise = Pick<IExercise, "name" | "muscleGroup" | "sets" | "reps" | "repsUnit" | "rest" | "tips">;

/**
 * Los consejos no llevan comas: en el formulario la lista de consejos se escribe separada por comas.
 * `rest` va en segundos, como lo guarda el backend.
 */
const ex = (
  name: string,
  muscleGroup: string[],
  sets: number,
  reps: number,
  rest: number,
  tip: string,
  repsUnit: IExercise["repsUnit"] = "count"
): CatalogExercise => ({ name, muscleGroup, sets, reps, repsUnit, rest: String(rest), tips: [tip] });

export const EXERCISE_CATALOG: CatalogExercise[] = [
  // Pecho
  ex("Press de banca", ["Pecho", "Tríceps"], 4, 8, 120, "Junta las escápulas y apoya bien los pies"),
  ex("Press de banca con mancuernas", ["Pecho", "Tríceps"], 4, 10, 90, "Baja las mancuernas hasta la altura del pecho"),
  ex("Press inclinado con mancuernas", ["Pecho", "Hombros"], 4, 10, 90, "Banco a unos 30 grados"),
  ex("Press inclinado con barra", ["Pecho", "Hombros"], 4, 8, 120, "Baja la barra a la parte alta del pecho"),
  ex("Aperturas con mancuernas", ["Pecho"], 3, 12, 60, "Codos ligeramente flexionados todo el recorrido"),
  ex("Cruce de poleas", ["Pecho"], 3, 12, 60, "Junta las manos delante del pecho y aprieta"),
  ex(
    "Press de pecho en máquina",
    ["Pecho", "Tríceps"],
    3,
    12,
    60,
    "Ajusta el asiento para que las asas queden a la altura del pecho"
  ),
  ex("Contractora de pecho", ["Pecho"], 3, 12, 60, "Movimiento lento y controlado"),
  ex("Flexiones", ["Pecho", "Tríceps"], 3, 12, 60, "Cuerpo recto de la cabeza a los talones"),
  ex("Flexiones con rodillas apoyadas", ["Pecho", "Tríceps"], 3, 10, 60, "Mantén la cadera alineada con la espalda"),
  ex("Fondos en paralelas", ["Pecho", "Tríceps"], 3, 10, 90, "Inclina un poco el torso hacia delante"),
  // Espalda
  ex("Dominadas", ["Espalda", "Bíceps"], 4, 6, 120, "Sube hasta que la barbilla pase la barra"),
  ex("Dominadas asistidas", ["Espalda", "Bíceps"], 3, 8, 90, "Baja del todo antes de la siguiente repetición"),
  ex("Jalón al pecho", ["Espalda", "Bíceps"], 4, 10, 90, "Lleva la barra al pecho sin balancearte"),
  ex("Remo con barra", ["Espalda"], 4, 8, 120, "Espalda recta y torso inclinado"),
  ex("Remo con mancuerna", ["Espalda"], 3, 10, 90, "Lleva el codo hacia la cadera"),
  ex("Remo en polea baja", ["Espalda"], 3, 12, 60, "Saca el pecho al tirar"),
  ex("Remo en máquina", ["Espalda"], 3, 12, 60, "Aprieta las escápulas al final"),
  ex("Peso muerto", ["Espalda", "Piernas", "Glúteos"], 4, 5, 180, "La barra pegada a las piernas en todo el recorrido"),
  ex("Pullover en polea", ["Espalda"], 3, 12, 60, "Brazos casi estirados"),
  ex("Face pull", ["Hombros", "Espalda"], 3, 15, 60, "Tira de la cuerda hacia la cara con los codos altos"),
  ex("Hiperextensiones", ["Espalda baja", "Glúteos"], 3, 15, 60, "Sube hasta alinear el cuerpo sin arquear de más"),
  // Piernas y glúteos
  ex("Sentadilla", ["Piernas", "Glúteos"], 4, 8, 120, "Rodillas en la dirección de las puntas de los pies"),
  ex("Sentadilla con peso corporal", ["Piernas", "Glúteos"], 3, 15, 45, "Baja como si te sentaras en una silla"),
  ex("Sentadilla goblet", ["Piernas", "Glúteos"], 3, 12, 90, "Sujeta la mancuerna pegada al pecho"),
  ex("Sentadilla búlgara", ["Piernas", "Glúteos"], 3, 10, 90, "El peso en la pierna de delante"),
  ex("Sentadilla sumo", ["Piernas", "Glúteos"], 3, 12, 90, "Pies abiertos y puntas hacia fuera"),
  ex("Prensa de piernas", ["Piernas", "Glúteos"], 4, 10, 90, "No bloquees las rodillas arriba"),
  ex("Zancadas", ["Piernas", "Glúteos"], 3, 12, 60, "Paso largo y torso erguido"),
  ex(
    "Peso muerto rumano",
    ["Isquiotibiales", "Glúteos"],
    4,
    8,
    120,
    "Lleva la cadera hacia atrás con la espalda recta"
  ),
  ex("Extensión de cuádriceps", ["Cuádriceps"], 3, 12, 60, "Sube controlado y aguanta un segundo arriba"),
  ex("Curl femoral", ["Isquiotibiales"], 3, 12, 60, "No levantes la cadera del banco"),
  ex("Hip thrust", ["Glúteos"], 4, 10, 90, "Aprieta los glúteos arriba con la barbilla recogida"),
  ex("Puente de glúteos", ["Glúteos"], 3, 15, 60, "Empuja con los talones"),
  ex("Abducción de cadera", ["Glúteos"], 3, 15, 45, "Abre despacio y vuelve sin soltar"),
  ex("Step-up", ["Piernas", "Glúteos"], 3, 10, 60, "Sube empujando con la pierna de arriba"),
  ex("Elevación de talones", ["Pantorrillas"], 4, 15, 45, "Sube del todo y baja lento"),
  // Hombros
  ex("Press militar", ["Hombros", "Tríceps"], 4, 8, 120, "Aprieta abdomen y glúteos para no arquear la espalda"),
  ex("Press de hombros con mancuernas", ["Hombros", "Tríceps"], 3, 10, 90, "Baja hasta la altura de las orejas"),
  ex("Press Arnold", ["Hombros"], 3, 10, 90, "Gira las muñecas mientras subes"),
  ex("Elevaciones laterales", ["Hombros"], 3, 15, 60, "Sube hasta la altura de los hombros sin impulso"),
  ex("Elevaciones frontales", ["Hombros"], 3, 12, 60, "Brazos casi estirados"),
  ex("Pájaros", ["Hombros", "Espalda"], 3, 15, 60, "Torso inclinado y codos ligeramente flexionados"),
  ex("Remo al mentón", ["Hombros", "Trapecio"], 3, 12, 60, "Codos por encima de las manos"),
  ex("Encogimientos de hombros", ["Trapecio"], 3, 15, 60, "Sube los hombros hacia las orejas sin girarlos"),
  // Brazos
  ex("Curl de bíceps con barra", ["Bíceps"], 3, 10, 60, "Codos pegados al cuerpo"),
  ex("Curl de bíceps con mancuernas", ["Bíceps"], 3, 12, 60, "Sin balancear el torso"),
  ex("Curl martillo", ["Bíceps", "Antebrazos"], 3, 12, 60, "Palmas mirándose entre sí"),
  ex("Curl en polea", ["Bíceps"], 3, 12, 60, "Tensión constante todo el recorrido"),
  ex("Curl predicador", ["Bíceps"], 3, 10, 60, "Baja hasta estirar casi del todo"),
  ex("Extensión de tríceps en polea", ["Tríceps"], 3, 12, 60, "Solo se mueven los antebrazos"),
  ex("Extensión de tríceps sobre la cabeza", ["Tríceps"], 3, 12, 60, "Codos apuntando al techo"),
  ex("Press francés", ["Tríceps"], 3, 10, 90, "Baja la barra hacia la frente con control"),
  ex("Patada de tríceps", ["Tríceps"], 3, 12, 60, "Brazo pegado al cuerpo"),
  ex("Fondos en banco", ["Tríceps"], 3, 12, 60, "Espalda cerca del banco"),
  ex("Press de banca agarre cerrado", ["Tríceps", "Pecho"], 3, 8, 90, "Manos a la anchura de los hombros"),
  // Core
  ex("Plancha", ["Core"], 3, 30, 45, "Abdomen apretado y cadera alineada", "seconds"),
  ex("Plancha lateral", ["Core"], 3, 30, 45, "Cadera arriba en línea con el cuerpo", "seconds"),
  ex("Crunch abdominal", ["Core"], 3, 15, 45, "Sube el pecho sin tirar del cuello"),
  ex("Elevación de piernas", ["Core"], 3, 12, 60, "Espalda baja pegada al suelo"),
  ex("Russian twist", ["Core"], 3, 20, 45, "Gira el torso y no solo los brazos"),
  ex("Bicicleta abdominal", ["Core"], 3, 20, 45, "Codo hacia la rodilla contraria"),
  ex("Dead bug", ["Core"], 3, 12, 45, "Mueve brazo y pierna contrarios sin despegar la espalda"),
  ex("Rueda abdominal", ["Core"], 3, 10, 60, "Avanza solo hasta donde controles la espalda"),
  ex("Mountain climbers", ["Core", "Cardio"], 3, 30, 45, "Rodillas al pecho a ritmo constante", "seconds"),
  // Cardio y cuerpo completo
  ex("Burpees", ["Cuerpo completo", "Cardio"], 3, 10, 60, "Aterriza suave al saltar"),
  ex("Saltos de tijera", ["Cardio"], 3, 30, 30, "Brazos y piernas a la vez", "seconds"),
  ex("Saltar la cuerda", ["Cardio"], 3, 60, 60, "Saltos pequeños sobre la punta de los pies", "seconds"),
  ex("Kettlebell swing", ["Glúteos", "Core"], 3, 15, 60, "El impulso sale de la cadera y no de los brazos"),
];
