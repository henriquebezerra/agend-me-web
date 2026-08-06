export type ShiftError = {
  horaInicio?: string;
  horaFim?: string;
  overlap?: string;
};

export interface Shift {
  id: number | null;
  horaInicio: string | null;
  horaFim: string | null;
}

export interface BusinessHours {
  idEstabelecimento: number;
  diaSemana: number;
  ativo: boolean;
  turnos: Shift[];
}

export interface BusinessDay {
  diaSemana: number;
  ativo: boolean;
  turnos: Shift[];
}
