export interface Shift {
  horaInicio: string;
  horaFim: string;
}

export interface BusinessHours {
  id: number;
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
