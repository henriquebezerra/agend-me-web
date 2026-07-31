export interface HorarioFuncionamento {
  id: number;
  idEstabelecimento: number;
  diaSemana: number;
  horaInicio: string;
  horaFim: string;
  ativo: boolean;
  horarios: string[];
}

export interface TurnoFuncionamento {
  startTime: string;
  endTime: string;
}

export interface DiaFuncionamento {
  dayOfWeek: number;
  active: boolean;
  shifts: TurnoFuncionamento[];
}
