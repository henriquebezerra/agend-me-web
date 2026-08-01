export interface Shift {
  horaInicio: string;
  horaFim: string;
}

export interface BusinessHours extends BusinessDay {
  idEstabelecimento: number;
}

export interface BusinessDay {
  id: number | null;
  diaSemana: number;
  ativo: boolean;
  turnos: Shift[];
}
