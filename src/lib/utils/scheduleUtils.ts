import type { BusinessHours } from '@/types/businessHours';

function isToday(date: Date): boolean {
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export function generateTimeSlots(
  horarioFuncionamento: BusinessHours[],
  date: Date,
  duracaoMinutos: number,
): string[] {
  const dayOfWeek = date.getDay(); // 0=Dom … 6=Sáb — igual ao diaSemana da API
  const dayHours = horarioFuncionamento.find(h => h.diaSemana === dayOfWeek && h.ativo);
  if (!dayHours) return [];

  const now = new Date();
  const currentMinutes = isToday(date) ? now.getHours() * 60 + now.getMinutes() : -1;

  const slots: string[] = [];
  for (const turn of dayHours.turnos) {
    if (!turn.horaInicio || !turn.horaFim) continue;
    let current = timeToMinutes(turn.horaInicio);
    const end = timeToMinutes(turn.horaFim);
    while (current + duracaoMinutos <= end) {
      if (current > currentMinutes) {
        slots.push(minutesToTime(current));
      }
      current += duracaoMinutos;
    }
  }
  return slots;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, '0');
  const m = (minutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}
