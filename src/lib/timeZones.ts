export const deviceTimeZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

export const TIME_ZONES = Intl.supportedValuesOf("timeZone");

/** "America/Argentina/Buenos_Aires" to "Buenos Aires". */
export const zoneCity = (timeZone: string) =>
  timeZone.split("/").pop()!.replace(/_/g, " ");
