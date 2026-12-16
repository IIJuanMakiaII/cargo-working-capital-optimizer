export type ContainerId = "20GP" | "40GP" | "40HC";

export type ContainerSpec = {
  id: ContainerId;
  name: string;
  internal: {
    lengthM: number;
    widthM: number;
    heightM: number;
  };
  volumeM3: number;
  payloadKg: number;
  tareKg: number;
};

/** Referencia vial por unidad: carga de un contenedor más su tara. */
export const ROAD_PAYLOAD_LIMIT_KG = 24_500;

export const CONTAINERS: Record<ContainerId, ContainerSpec> = {
  "20GP": {
    id: "20GP",
    name: "20' Standard",
    internal: { lengthM: 5.898, widthM: 2.352, heightM: 2.393 },
    volumeM3: 33.2,
    payloadKg: 28_200,
    tareKg: 2_230,
  },
  "40GP": {
    id: "40GP",
    name: "40' Standard",
    internal: { lengthM: 12.032, widthM: 2.352, heightM: 2.393 },
    volumeM3: 67.7,
    payloadKg: 26_700,
    tareKg: 3_700,
  },
  "40HC": {
    id: "40HC",
    name: "40' High Cube",
    internal: { lengthM: 12.032, widthM: 2.352, heightM: 2.698 },
    volumeM3: 76.4,
    payloadKg: 26_580,
    tareKg: 3_900,
  },
};
