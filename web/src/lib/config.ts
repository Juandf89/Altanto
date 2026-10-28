/**
 * Interruptores de presentación (no cambian datos ni contratos). Se fijan al compilar con variables VITE_*.
 *
 * AGENDA_EN_MENU: «Agenda» en el menú principal. Por defecto NO: hoy la API no tiene fuente de sesiones y la pantalla
 * solo puede decirlo (QA H-02). La ruta /agenda sigue viva y se enlaza desde el pie. Para volver a ponerla en el menú:
 * compilar con VITE_AGENDA_EN_MENU=1 (o cambiar el valor por defecto de abajo). La decisión es del Product Lead.
 */
export const AGENDA_EN_MENU: boolean = (import.meta.env.VITE_AGENDA_EN_MENU as string | undefined) === "1";
