import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateTimeSlots, timeToMinutes, minutesToTime } from '../scheduleUtils';
import type { BusinessHours } from '@/types/businessHours';

const makeHorarios = (diaSemana: number, ativo: boolean, turnos: { horaInicio: string; horaFim: string }[]): BusinessHours[] => [
  {
    idEstabelecimento: 1,
    diaSemana,
    ativo,
    turnos: turnos.map(t => ({ id: null, ...t })),
  },
];

// Monday 2030-01-14 (diaSemana = 1)
const FUTURE_MONDAY = new Date('2030-01-14T00:00:00');

describe('generateTimeSlots', () => {
  describe('future dates', () => {
    it('returns all slots within the schedule window', () => {
      const horarios = makeHorarios(1, true, [{ horaInicio: '09:00', horaFim: '11:00' }]);
      expect(generateTimeSlots(horarios, FUTURE_MONDAY, 60)).toEqual(['09:00', '10:00']);
    });

    it('does not offer a slot that starts at closing time', () => {
      const horarios = makeHorarios(1, true, [{ horaInicio: '09:00', horaFim: '10:00' }]);
      const slots = generateTimeSlots(horarios, FUTURE_MONDAY, 60);
      expect(slots).toEqual(['09:00']);
      expect(slots).not.toContain('10:00');
    });

    it('respects multiple turnos in the same day', () => {
      const horarios = makeHorarios(1, true, [
        { horaInicio: '08:00', horaFim: '12:00' },
        { horaInicio: '14:00', horaFim: '18:00' },
      ]);
      const slots = generateTimeSlots(horarios, FUTURE_MONDAY, 60);
      expect(slots).toContain('08:00');
      expect(slots).toContain('11:00');
      expect(slots).not.toContain('12:00');
      expect(slots).toContain('14:00');
      expect(slots).toContain('17:00');
      expect(slots).not.toContain('18:00');
    });

    it('returns empty array when day is inactive', () => {
      const horarios = makeHorarios(1, false, [{ horaInicio: '09:00', horaFim: '17:00' }]);
      expect(generateTimeSlots(horarios, FUTURE_MONDAY, 60)).toEqual([]);
    });

    it('returns empty array when day is not in horarioFuncionamento', () => {
      const horarios = makeHorarios(2, true, [{ horaInicio: '09:00', horaFim: '17:00' }]); // Tuesday
      expect(generateTimeSlots(horarios, FUTURE_MONDAY, 60)).toEqual([]); // Monday not found
    });

    it('skips turnos with null horaInicio or horaFim', () => {
      const horarios: BusinessHours[] = [
        {
          idEstabelecimento: 1,
          diaSemana: 1,
          ativo: true,
          turnos: [
            { id: null, horaInicio: null, horaFim: '12:00' },
            { id: null, horaInicio: '14:00', horaFim: null },
            { id: null, horaInicio: '15:00', horaFim: '17:00' },
          ],
        },
      ];
      const slots = generateTimeSlots(horarios, FUTURE_MONDAY, 60);
      expect(slots).toContain('15:00');
      expect(slots).toContain('16:00');
      expect(slots).toHaveLength(2);
    });
  });

  describe('today filtering', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('filters past slots for today', () => {
      // 2030-01-14 is a Monday; set "now" to 10:30
      vi.setSystemTime(new Date('2030-01-14T10:30:00'));
      const horarios = makeHorarios(1, true, [{ horaInicio: '09:00', horaFim: '13:00' }]);
      const slots = generateTimeSlots(horarios, new Date('2030-01-14T00:00:00'), 60);
      expect(slots).not.toContain('09:00');
      expect(slots).not.toContain('10:00');
      expect(slots).toContain('11:00');
      expect(slots).toContain('12:00');
    });

    it('does not filter any slots for future days', () => {
      vi.setSystemTime(new Date('2030-01-14T23:59:00')); // very late today
      const futureTuesday = new Date('2030-01-15T00:00:00');
      const horarios = makeHorarios(2, true, [{ horaInicio: '09:00', horaFim: '11:00' }]);
      const slots = generateTimeSlots(horarios, futureTuesday, 60);
      expect(slots).toEqual(['09:00', '10:00']);
    });
  });
});

describe('timeToMinutes', () => {
  it('converts HH:MM to total minutes', () => {
    expect(timeToMinutes('00:00')).toBe(0);
    expect(timeToMinutes('01:00')).toBe(60);
    expect(timeToMinutes('09:30')).toBe(570);
    expect(timeToMinutes('23:59')).toBe(1439);
  });
});

describe('minutesToTime', () => {
  it('converts total minutes back to HH:MM string', () => {
    expect(minutesToTime(0)).toBe('00:00');
    expect(minutesToTime(60)).toBe('01:00');
    expect(minutesToTime(570)).toBe('09:30');
    expect(minutesToTime(1439)).toBe('23:59');
  });

  it('is the inverse of timeToMinutes', () => {
    const times = ['00:00', '08:00', '12:30', '17:45', '23:59'];
    for (const t of times) {
      expect(minutesToTime(timeToMinutes(t))).toBe(t);
    }
  });
});
